import {compile} from './vendor/watr.mjs';
import {buildApp} from './prism/builder/build.mjs';

export function renderServer(doc) {
  const {app, specification: {wasm}}=doc;
  const index=(field,value)=>app.fields.find(f=>f.name===field).values.indexOf(value);
  const rules=app.rules.map(rule=>{
    const tests=rule.when.map(c=>{
      if(c.op!=='is'||index(c.field,c.value)<0)throw Error('Unsupported run predicate');
      return '(i32.eq (local.get $'+c.field+') (i32.const '+index(c.field,c.value)+'))';
    });
    const match=tests.reduce((a,b)=>'(i32.and '+a+' '+b+')');
    return '(if '+match+' (then (return (i32.const '+app.outcomes.indexOf(rule.then)+'))))';
  });
  const fields=app.fields.map(f=>'(param $'+f.name+' i32)').join(' ');
  const source='(module (import "http" "listen" (func $listen)) (start $listen) (func (export "dispatch") '+fields+' (result i32) '+rules.join(' ')+' (i32.const '+app.outcomes.indexOf(app.otherwise)+')))'; 
  if(wasm.mediaType!=='application/wasm')throw Error('Invalid executable representation');
  return Buffer.from(compile(source));
}
export async function markdown(doc){
  const build=await buildApp(doc,{lastModified:'2026-12-08T00:00:00Z'});
  const s=doc.specification;
  let text='# '+doc.app.title+'\n\n'+doc.app.purpose+'\n\n';
  for(const row of s.clauses??[])text+='**'+row.id+'** '+row.statement+'\n\n';
  if(s.clauses?.some(c=>c.implementation)){
    text+='## Controller implementation\n\n';
    for(const c of s.clauses){
      const binding=c.implementation;
      if(binding)text+='- '+c.id+' ('+binding.status+') · '+binding.operations.map(n=>'`'+n+'`').join(', ')+'. '+binding.detail+'\n';
    }
    text+='\n';
  }
  if(s.api?.operations?.length){
    text+='## API operations\n\n';
    for(const op of s.api.operations)text+='- `'+op.name+'` · '+op.description+'\n';
    text+='\n';
  }
  if(s.policyDocument && s.policyReference?.selected){
    const ref=s.policyReference.selected;
    text+='## Applicable policy\n\nThe accepted revision selects ['+ref.id+'](models/access-control/policy.xml), version '+ref.version+', with '+s.policyReference.enforcement+' enforcement.\n\n';
  }
  if(s.opl)text+='## Object–Process Model\n\n'+s.opl.map(x=>'- '+x).join('\n')+'\n\n';
  if(s.blockSequence){
    const b=s.blockSequence;
    text+='## Block sequences\n\nA '+b.codec+' block carries payload bytes and may carry its continuation as a '+b.link+' link. Its address covers both fields. The maximum payload is '+b.payloadLimit+' octets.\n\n[UML class model](models/block-sequence/classes.puml)\n\n';
  }
  if(s.operationModel?.apply_change){
    const op=s.operationModel.apply_change;
    text+='## Changing an accepted revision\n\n';
    for(const t of op.transitions) text+='- '+t.from+' → '+t.to+' when '+t.event+'. Effect: '+t.effect+'.\n';
    text+='\n[Class model](models/apply_change/classes.puml) · [State model](models/apply_change/states.puml) · [Sequence model](models/apply_change/sequence.puml)\n\n';
  }
  if(s.revisionClosure?.layout){
    const layout=s.revisionClosure.layout;
    text+='## Revision identity and closure\n\n'+s.revisionClosure.root+'\n\n';
    for(const [field,definition] of Object.entries(layout))text+='- '+field+' — '+definition+'\n';
    text+='\n'+s.revisionClosure.externalReferences+'\n\n';
    if(s.revisionClosure.uml)text+='[Revision class model](models/revision/classes.puml) · [Verification sequence](models/revision/sequence.puml)\n\n';
  }
  if(s.coverage)text+='## Specification coverage\n\n'+Object.entries(s.coverage).map(([facet,coverage])=>'- '+facet+' — '+coverage).join('\n')+'\n\n';
  if(s.publicDisclosure){
    text+='## Public distribution\n\n'+s.publicDisclosure.binding+'\n\n'+s.publicDisclosure.terms+'\n\n';
  }
  if(s.tracing){
    text+='## Verification traces\n\n'+s.tracing.binding+'\n\n'+s.tracing.propagation+'\n\n';
    text+='[Class model](../models/otel/classes.puml) · [State model](../models/otel/states.puml) · [Sequence model](../models/otel/sequence.puml)\n\n';
  }
  if(s.routingProfile){
    const p=s.routingProfile;
    text+='## Routing federation\n\n'+p.protocol+'\n\n'+p.identity+'\n\n'+p.scope+'\n\n';
  }
  if(s.retentionProfile){
    const profile=s.retentionProfile;
    text+='## Revision retention\n\nSubmit the revision κ as both root and closure with terms until-release. Local scope verifies resident content. Federated scope permits authorized repair.\n\n'+profile.verification+' '+profile.release+' '+profile.discovery+'\n\n';
  }
  if(s.renewal)text+='## Pin renewal\n\n'+s.renewal.retentionTerms+'\n\n'+s.events.republished+'\n\n';
  if(s.standardImports)text+='## Imported publications\n\n'+Object.entries(s.standardImports).map(([k,x])=>'- ['+k+']('+x.source+') · '+x.edition).join('\n')+'\n\n';
  return text+build.files['openspec/specs/'+doc.app.name+'/spec.md'];
}
