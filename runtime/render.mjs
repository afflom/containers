import {sequenceRoot} from './blocks.mjs';
import {encode} from './vendor/block-codecs.mjs';
import {permittedRule} from './policy-model.mjs';
import {compile} from './vendor/watr.mjs';
import {buildApp} from './prism/builder/build.mjs';

// The resolver computes BLAKE3 over the canonical wire bytes. Run compares the
// full identities and checks the tail-aligned layout specified by sequenceRoot.
function membershipExports(profile) {
  if(!profile)return '';
  // Match and order four unsigned, big-endian digest lanes. Values represent
  // existing DAG-CBOR text blocks. No names are interned in the workspace.
  const lanes=[0,1,2,3];
  const params=name=>lanes.map(i=>'(param $'+name+i+' i64)').join(' ');
  const get=name=>lanes.map(i=>'(local.get $'+name+i+')').join(' ');
  const constants=text=>sequenceRoot(encode(text)).slice(7).match(/.{16}/g)
    .map(hex=>'(i64.const 0x'+hex+')').join(' ');
  const same=(a,b)=>'(call $equal256 '+a+' '+b+')';
  const isMember=name=>same(get('a'),constants(name));
  const less=lanes.reduceRight((tail,i)=>
    '(i32.or (i64.lt_u (local.get $p'+i+') (local.get $a'+i+')) '+
      '(i32.and (i64.eq (local.get $p'+i+') (local.get $a'+i+')) '+tail+'))','(i32.const 0)');
  return `
    (func (export "verify_member") (param $seen i32) ${params('p')} ${params('a')} ${params('b')} (result i32)
      (if (i32.or (i32.gt_u (local.get $seen) (i32.const 7))
                  (i32.eqz ${same(get('a'),get('b'))})) (then (return (i32.const -1))))
      (if (i32.and (i32.and (local.get $seen) (i32.const 1)) (i32.eqz ${less}))
          (then (return (i32.const -1))))
      (i32.or (i32.or (local.get $seen) (i32.const 1))
        (i32.or (i32.shl ${isMember(profile.root)} (i32.const 1))
                (i32.shl ${isMember(profile.component)} (i32.const 2)))))
    (func (export "verify_membership") (param $seen i32) (param $left i32) (param $right i32) (result i32)
      (i32.and (i32.eq (local.get $seen) (i32.const 7)) (i32.eq (local.get $left) (local.get $right))))
    (func (export "verify_executable_binding") ${params('a')} ${params('b')} (result i32)
      (i32.and ${isMember(profile.component)} ${same(get('b'),constants(profile.mediaType))}))
    (export "verify_manifest_digest" (func $equal256))`;
}

function verificationExports(profile) {
  if(!profile)return '';
  const limit=profile.payloadLimit;
  if(!Number.isSafeInteger(limit) || limit<1 || limit>0x7fffffff ||
     profile.algorithm!=='blake3' || profile.digestBytes!==32)
    throw Error('Invalid Run block verification profile');
  return `
  (func $equal256 (export "verify_kappa")
    (param $a0 i64) (param $a1 i64) (param $a2 i64) (param $a3 i64)
    (param $b0 i64) (param $b1 i64) (param $b2 i64) (param $b3 i64) (result i32)
    (i64.eqz (i64.or
      (i64.or (i64.xor (local.get $a0) (local.get $b0)) (i64.xor (local.get $a1) (local.get $b1)))
      (i64.or (i64.xor (local.get $a2) (local.get $b2)) (i64.xor (local.get $a3) (local.get $b3))))))
  (func (export "verify_sequence_part") (param $first i32) (param $length i32) (param $more i32) (result i32)
    (if (result i32) (local.get $first)
      (then (i32.and (i32.le_u (local.get $length) (i32.const ${limit}))
                     (i32.or (i32.gt_u (local.get $length) (i32.const 0)) (i32.eqz (local.get $more)))))
      (else (i32.eq (local.get $length) (i32.const ${limit})))))`;
}

function disclosureExport(profile,policy){
  if(!profile)return '';
  if(profile.operation!=='object-space-resolver/readblock' || profile.grant!=='public' ||
     profile.obligation!=='https://github.com/afflom/containers#DIST-12')throw Error('Invalid disclosure binding');
  const predicate='(func $disclosed (export "permit_disclosure") (param $expires i64) (param $now i64) (result i32) '+
    '(i32.and (i64.gt_s (local.get $expires) (i64.const 0)) (i64.gt_s (local.get $expires) (local.get $now))))';
  if(!profile.policy)return predicate;
  if(!policy || profile.policy.export!=='authorize_public_read' ||
     profile.policy.owner!=='access-control')throw Error('Missing selected public read policy');
  // Both target attributes are fixed by the binding. Preserve first-applicable
  // order, including an unfulfillable Permit before any subsequent rule.
  const rule=permittedRule(policy,profile.operation,profile.grant);
  const accepts=rule && rule.ids.includes(profile.obligation) && rule.ids.every(id=>id===profile.obligation);
  const decision=accepts
    ? '(i32.or (i32.eq (local.get $kind) (i32.const 1)) '+
        '(i32.and (i32.eqz (local.get $kind)) (call $disclosed (local.get $expires) (local.get $now))))'
    : '(i32.const 0)';
  return predicate+' (func (export "authorize_public_read") (param $kind i32) '+
    '(param $expires i64) (param $now i64) (result i32) '+decision+')';
}

function changeExport(profile, policy, app) {
  if (!profile) return '';
  const rule = permittedRule(policy, profile.operation, profile.grant);
  const grant = app.fields.find(field => field.name === 'grant').values.indexOf(profile.grant);
  if (grant < 0) throw Error('Unbound change grant');
  // UOR-07 also binds the root transition when the selected Permit has no obligations.
  const decision = rule && rule.ids.every(id => id === profile.obligation)
    ? `(i32.and (i32.eq (local.get $grant) (i32.const ${grant})) (i32.eq (local.get $current) (i32.const 1)))`
    : '(i32.const 0)';
  return '(func (export "authorize_change") (param $grant i32) (param $current i32) (result i32) ' + decision + ')';
}

export function renderServer(doc,policy) {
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
  const source='(module (import "http" "listen" (func $listen)) (start $listen) (func (export "dispatch") '+fields+' (result i32) '+rules.join(' ')+' (i32.const '+app.outcomes.indexOf(app.otherwise)+'))'+verificationExports(wasm.verification)+membershipExports(wasm.manifestVerification)+disclosureExport(wasm.publicRead,policy)+changeExport(wasm.change,policy,app)+')'; 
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
