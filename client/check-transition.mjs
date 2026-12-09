// Exercise statement and binding semantics without contacting a provider or gateway.
// Production verification uses the separately pinned Sigstore trust material.
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,verify} from 'node:crypto';
import {sequenceRoot} from '../runtime/blocks.mjs';
import {releaseTransition,verifyTransition} from '../runtime/principal-evidence.mjs';
const bytes=x=>Buffer.from(JSON.stringify(x)),address=sequenceRoot,ref=x=>address(bytes(x));
const namespace='qualification/containers',channel='stable';
const accounts=new Map();
function account(subject){
  const identity={issuer:'qualification',subject},key=generateKeyPairSync('ed25519');
  accounts.set(subject,key.publicKey);
  return {identity,sign:x=>({identity,signature:sign(null,bytes(x),key.privateKey).toString('base64')})};
}
function check(bundle,message){
  if(bundle.identity.issuer!=='qualification'||!verify(null,message,accounts.get(bundle.identity.subject),Buffer.from(bundle.signature,'base64')))
    throw Error('Invalid qualification signature');
  return bundle.identity;
}
const a=account('original'),b=account('replacement'),agent=account('requester');
const genesis={bootstrapGrant:ref(a.identity),namespace},principal=ref(genesis);
const policy={namespace,identities:{genesis,bootstrap:a.identity,issuers:['qualification']},
  releaseAuthority:{approval:{threshold:1,eligibleMaintainers:[{principal}]},promotion:{authorization:'principal-channel-transition/v2'}}};
const policyRoot=ref(policy),history=[];let head=null,bindings=[];
function bind(action,actor,authorizers){
  const credential=actor.identity,change={type:'uor.identity.binding.v1',namespace,principal,previous:head,action,credential};
  const id=ref(change),proofs={},refs={};
  for(const [role,signer] of authorizers){
    proofs[role]=signer.sign({change:id,type:'uor.identity.'+role+'.v1'});refs[role]=ref(proofs[role]);
  }
  bindings=action==='remove'?bindings.filter(c=>c.subject!==credential.subject):[...bindings,credential];
  const value={principal,previous:head,change:id,bindings,proofs:refs};head=ref(value);
  history.push({head,change,value,proofs});
}
function release(signer,previous){
  const proposal={type:'uor.release.proposal.v1',namespace,namespaceRoot:policyRoot,policy:policyRoot,channel,
    release:ref('release'),revision:ref('revision'),expectedPredecessor:previous};
  const key=ref(proposal),proposer=agent.sign({proposal:key,type:'uor.release.propose.v1'});
  const promotion=releaseTransition(key,proposal,ref(proposer),principal,head);
  return {identity:{genesis,history:structuredClone(history)},proposal,proposer,promotion,approval:signer.sign(promotion)};
}
const replay=e=>verifyTransition(policy,policyRoot,channel,e,{address,bytes,check});
bind('enroll',a,[['possession',a]]);
const first=release(a,null);replay(first);
bind('link',b,[['authorize',a],['possession',b]]);
bind('remove',a,[['authorize',b]]);
const second=release(b,ref(first));replay(first);replay(second);
assert.throws(()=>replay(release(a,ref(first))));
for(const field of Object.keys(second.promotion)){
  const changed=structuredClone(second);changed.promotion[field]='substitution';assert.throws(()=>replay(changed));
}
for(const corrupt of [e=>e.identity.history.shift(),e=>e.identity.history[0].value.bindings.splice(0),
  e=>e.identity.history[1].proofs.authorize=e.identity.history[1].proofs.possession,
  e=>e.approval=agent.sign(e.promotion),e=>e.approval=b.sign({proposal:ref(e.proposal),type:'uor.release.approve.v1'})]){
  const changed=structuredClone(second);corrupt(changed);assert.throws(()=>replay(changed));
}
console.log('Principal enrollment, credential rotation, historical replay, and signed-field substitution checks passed.');
