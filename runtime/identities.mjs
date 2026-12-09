import {decode} from './vendor/block-codecs.mjs';
import {sequenceRoot} from './blocks.mjs';
import sigstore from './vendor/release-sigstore.cjs';
const bytes=x=>Buffer.from(JSON.stringify(x));
const canonical=x=>Array.isArray(x)?x.map(canonical):x && typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const keyOf=x=>sequenceRoot(bytes(canonical(x)));
const equal=(a,b)=>a?.issuer===b?.issuer && a?.subject===b?.subject;
function object(store,key){const b=store.blocks.get(key);if(!b || b.next)throw Error('Missing identity record');return JSON.parse(Buffer.from(b.data).toString("utf8"));}
function cfg(request){
  const {store}=request;
  return store.part(store.head(),'release-authority','model').specification.namespacePolicy;
}
export function identityState(req){
  const p=cfg(req),store=req.store,genesis=p.identities.genesis;
  const principal=keyOf(genesis);
  if(genesis.namespace!==p.namespace||keyOf(p.identities.bootstrap)!==genesis.bootstrapGrant)throw Error('Invalid principal namespace');
  let head=null,bindings=[];const seen=new Set(),history=[];
  for(;;){
    const next=store.releaseRecords.get('identity-successor',[principal,head]);
    if(!next)break;
    const r=object(store,next);
    if(seen.has(next)||r.principal!==principal||r.previous!==head)throw Error('Invalid identity succession');
    seen.add(next);head=next;bindings=r.bindings;history.push(next);
  }
  return {namespace:p.namespace,principal,head,bindings,history,bootstrap:p.identities.bootstrap};
}
export function resolveApprover(req,policy,credential){
  const state=identityState(req);
  if(policy.releaseAuthority.approval.threshold!==1 || !policy.releaseAuthority.approval.eligibleMaintainers.some(x=>x.principal===state.principal) || !state.bindings.some(x=>equal(x,credential)))throw Error('Signing credential is not bound to an authorized namespace principal');
  return {principal:state.principal,bindingHead:state.head,credential};
}
function bindingChange(state,action,credential) {
  return {type:'uor.identity.binding.v1',namespace:state.namespace,principal:state.principal,previous:state.head,action,credential};
}
const bindingStatement=(change,role)=>bytes({change,type:'uor.identity.'+role+'.v1'});
export function bootstrapEnrollment(policy) {
  const principal=keyOf(policy.identities.genesis),grant=policy.identities.bootstrap;
  if(policy.identities.genesis.namespace!==policy.namespace || keyOf(grant)!==policy.identities.genesis.bootstrapGrant)throw Error('Invalid enrollment policy');
  const value=bindingChange({namespace:policy.namespace,principal,head:null},'enroll',{issuer:grant.issuer,subject:grant.subject});
  const change=sequenceRoot(bytes(value));
  return {principal,change,statement:bindingStatement(change,'possession')};
}
export function prepareIdentity(req){
  const {store,args}=req,s=identityState(req),p=cfg(req);
  const credential={issuer:args.issuer,subject:args.subject};
  if(args.namespace!==s.namespace || !p.identities.issuers.includes(credential.issuer))throw Error('Unknown namespace or issuer');
  const present=s.bindings.some(x=>equal(x,credential));
  if(args.action==='enroll' ? s.head!==null || !equal(credential,s.bootstrap) :
     args.action==='link' ? !s.head||present :
     args.action==='remove' ? !present||s.bindings.length<=1 : true)throw Error('Invalid identity transition');
  const val=bindingChange(s,args.action,credential);
  const change=sequenceRoot(bytes(val),store.blocks.keep);
  return {...val,change};
}
export function identityTask(req,change,role){
  const r=object(req.store,change),s=identityState(req);
  if(r.type!=='uor.identity.binding.v1'||r.principal!==s.principal||r.namespace!==s.namespace||r.previous!==s.head)throw Error('Stale identity change');
  const v=prepareIdentity({...req,args:{...r,...r.credential}});if(v.change!==change)throw Error('Identity statement mismatch');
  const valid=r.action==='enroll'?['possession']:r.action==='remove'?['authorize']:['authorize','possession'];
  if(!valid.includes(role))throw Error('Wrong identity signing purpose');
  return {r,s,valid,payload:bindingStatement(change,role)};
}
export function acceptIdentity(req,change,role,bundle){
  const {store}=req,{r,s,valid,payload}=identityTask(req,change,role);
  const actual=sigstore.check(bundle,payload,{});
  if(role==='possession'?!equal(actual,r.credential):!s.bindings.some(x=>equal(x,actual)&&!(r.action==='remove'&&equal(x,r.credential))))throw Error('Signature does not authorize this binding transition');
  const proof=sequenceRoot(bytes(bundle),store.blocks.keep);
  store.releaseRecords.put('identity-proof',[change,role],proof);
  const proofs=Object.fromEntries(valid.map(p=>[p,store.releaseRecords.get('identity-proof',[change,p])]));
  if(Object.values(proofs).some(p=>!p))return {state:'awaiting-proof',change};
  const bindings=r.action==='remove'?s.bindings.filter(v=>!equal(v,r.credential)):[...s.bindings,r.credential];
  const successor={principal:s.principal,previous:s.head,change,bindings,proofs};
  const head=sequenceRoot(bytes(successor),store.blocks.keep);
  if(!store.releaseRecords.put('identity-successor',[s.principal,s.head],head) && identityState(req).head!==head)throw Error('Identity predecessor changed');
  return {state:'bound',change,principal:s.principal,head};
}
export function identityEvidence(req,head,read){
  const policy=cfg(req),chain=[];const seen=new Set();
  while(head){
    if(seen.has(head))throw Error('Invalid identity history');seen.add(head);
    const value=object(req.store,head);chain.push({head,value,change:object(req.store,value.change),proofs:Object.fromEntries(Object.entries(value.proofs).map(([k,v])=>[k,JSON.parse(read(req.store,v))]))});
    head=value.previous;
  }
  return {genesis:policy.identities.genesis,history:chain.reverse()};
}

export function exportBindings(req){
  function readProof(store,key){
    const parts=[];let size=0;
    while(key){const b=store.blocks.get(key);if(!b||(size+=b.data.length)>262144)throw Error('Invalid identity proof closure');parts.push(b.data);key=b.next;}
    return Buffer.concat(parts);
  }
  const state=identityState(req);
  return {principal:state.principal,head:state.head,...identityEvidence(req,state.head,readProof)};
}
// Verify the complete supplied history in an isolated index before committing a successor.
export function importBindings(req){
  const {evidence}=req.args,local=identityState(req),store=req.store;
  if(evidence.principal!==local.principal||keyOf(evidence.genesis)!==local.principal||!Array.isArray(evidence.history))throw Error('Foreign identity history');
  const index=new Map(),transitions=[],cache=new Map();
  const shadow={...store,blocks:{get:k=>cache.get(k)??store.blocks.get(k),keep:(k,wire)=>{const decoded=decode(wire);cache.set(k,{data:decoded.data,next:decoded.next?'blake3:'+Buffer.from(decoded.next.multihash.digest).toString('hex'):undefined});}},
    releaseRecords:{get:(kind,key)=>index.get(JSON.stringify([kind,key])),put:(kind,key,value)=>{const id=JSON.stringify([kind,key]);if(index.has(id))return false;index.set(id,value);return true;}}};
  const view={...req,store:shadow};
  for(const step of evidence.history){
    const r=step.change;
    const p=prepareIdentity({...view,args:{namespace:r.namespace,action:r.action,...r.credential}});
    if(p.change!==step.value.change)throw Error('Binding history differs');
    const roles=r.action==='enroll'?['possession']:r.action==='remove'?['authorize']:['authorize','possession'];
    for(const role of roles)acceptIdentity(view,p.change,role,step.proofs[role]);
    if(identityState(view).head!==step.head)throw Error('Identity head mismatch');
    transitions.push([p,roles,step]);
  }
  if((transitions.at(-1)?.[2].head??null)!==evidence.head||!local.history.every((h,i)=>transitions[i]?.[2].head===h))throw Error('Stale or forked identity history');
  for(const [r,roles,step] of transitions.slice(local.history.length)){
    const p=prepareIdentity({...req,args:{namespace:r.namespace,action:r.action,...r.credential}});
    if(p.change!==r.change)throw Error('Identity predecessor changed');
    for(const role of roles)acceptIdentity(req,p.change,role,step.proofs[role]);
  }
  return identityState(req);
}
