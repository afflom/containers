import {compilePolicy,permittedRule} from './policy-model.mjs';
import {sequenceRoot} from './blocks.mjs';

const groups=['Object process model','System and interfaces','Security and access','Threats and controls','Other facet changes'];
const own=(v,k)=>Object.hasOwn(v,k);
const isObject=v=>v!==null && typeof v==='object' && !Array.isArray(v);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function group(path,component){
  if(/(^|\.)threats(\.|$)/.test(path))return groups[3];
  if(/(^|\.)(opl|opm)(\.|$)/i.test(path))return groups[0];
  if(/authoriz|policy|permission|binding|managerOperations|namespacePolicy/i.test(path)||component==='access-control')return groups[2];
  if(/^(app|machine)|api|composition|interface|hostSources|uml|platform|managementConsole|operationModel/i.test(path))return groups[1];
  return groups[4];
}
const key=v=>sequenceRoot(Buffer.from(JSON.stringify(v)));
function display(v,path){
  if(v===undefined)return null;
  if(/hostSources|managementConsole\.document|Adapter|verificationAdapter/i.test(path))return key(v);
  const s=typeof v==='string'?v:JSON.stringify(v);
  if(s.length<=460)return s;
  return s.slice(0,360)+'… ['+key(v)+']';
}
function changes(a,b,facet){
  const rows=[];
  function record(path,old,value){rows.push({group:group(path,facet),path,kind:old===undefined?'Added':value===undefined?'Removed':'Modified',before:display(old,path),after:display(value,path)});}
  function walk(path,old,value){
    if(same(old,value))return;
    // Opaque implementation objects are compared by file, never exposed as executable markup.
    if(path.startsWith('specification.hostSources.')||path==='specification.managementConsole.document'){record(path,old,value);return;}
    if(isObject(old)&&isObject(value)){
      for(const k of [...new Set([...Object.keys(old),...Object.keys(value)])].sort())walk(path?path+'.'+k:k,old[k],value[k]);
    }else if(Array.isArray(old)&&Array.isArray(value)){
      const all=[...old,...value];
      const field=['id','name'].find(k=>all.every(v=>isObject(v)&&typeof v[k]==='string')&&[old,value].every(x=>new Set(x.map(v=>v[k])).size===x.length));
      if(field){
        const l=new Map(old.map(v=>[v[field],v])),r=new Map(value.map(v=>[v[field],v]));
        for(const k of [...new Set([...l.keys(),...r.keys()])].sort())walk(path+'.'+k,l.get(k),r.get(k));
        if(same([...l.keys()].sort(),[...r.keys()].sort())&&!same([...l.keys()],[...r.keys()]))record(path+'.order',[...l.keys()],[...r.keys()]);
      }else if(all.every(v=>typeof v==='string') && [old,value].every(x=>new Set(x).size===x.length)){
        const l=new Set(old),r=new Set(value);
        for(const v of old)if(!r.has(v))record(path,v,undefined);
        for(const v of value)if(!l.has(v))record(path,undefined,v);
        if(!same(old.filter(v=>r.has(v)),value.filter(v=>l.has(v))))record(path+'.order',old,value);
      }else record(path,old,value);
    }else record(path,old,value);
  }
  walk('',a,b);return rows;
}
export function reviewOf(store,revision,previous,request,comparisonBase){
  const current=store.readRevision(revision);
  let ancestor=current.base;
  if(comparisonBase){while(ancestor&&ancestor!==comparisonBase)ancestor=store.readRevision(ancestor).base;if(!ancestor)throw Error('Review baseline must be an ancestor');}
  const base=previous??comparisonBase??current.base??null,old=base?store.readRevision(base):{members:{}};
  const facets=[];
  for(const name of [...new Set([...Object.keys(old.members),...Object.keys(current.members)])].sort()){
    const left=old.members[name],right=current.members[name];
    const before=left?store.part(base,name,'model'):undefined;
    const after=right?store.part(revision,name,'model'):undefined;
    const diff=left?.model===right?.model?[]:changes(before??{},after??{},name);
    if(name==='access-control'&&before&&after&&before.specification.policyDocument!==after.specification.policyDocument){
      const l=compilePolicy(before.specification,before.app),r=compilePolicy(after.specification,after.app);
      for(const operation of new Set([...l.rules,...r.rules].map(rule=>rule.id))){
        for(const grant of store.part(revision,'run','model').app.fields.find(f=>f.name==='grant').values){
          const describe=p=>{const rule=permittedRule(p,operation,grant);return rule?'Permit'+(rule.ids.length?' with '+rule.ids.join(', '):''):'Deny';};
          const from=describe(l),to=describe(r);
          if(from!==to)diff.push({group:groups[2],path:operation+' · '+grant,kind:'Modified',before:from,after:to});
        }
      }
    }
    const spec=(after??before).specification;
    const threats=((after??before).threats??[]).map(t=>({name:t.name,scenario:t.text,control:t.control?.text??null,evidence:t.control?.evidence??[]}));
    facets.push({name,state:!left?'Added':!right?'Removed':diff.length?'Modified':'Unchanged',
      before:left?.model??null,after:right?.model??null,scope:spec.scope??null,changes:diff,threats});
  }
  return {type:'uor.proposal.review.v1',request,revision,revisionKappa:store.currentAddress(revision),baseline:base,
    comparison:previous?'Published channel predecessor':comparisonBase?'Prior workspace revision; first channel release':base?'Workspace parent; first channel release':'Initial workspace',
    groups,facets};
}
