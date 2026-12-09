// Wire order is part of the signed v2 statement.
export function releaseTransition(proposalKey,p,attestation,principal,bindingHead){
  return {type:'uor.release.channel-transition.v2',namespace:p.namespace,policy:p.policy,
    channel:p.channel,expectedPredecessor:p.expectedPredecessor,proposal:proposalKey,
    release:p.release,revision:p.revision,proposerAttestation:attestation,principal,bindingHead};
}

// Replay public binding evidence from the independently selected policy. A credential
// authenticates a transition only after an authorized binding event admits it.
export function verifyTransition(policy,policyRoot,channel,e,tools){
  const {address,bytes,check}=tools;
  const hash=value=>address(bytes(value));
  const sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;
  const equal=(a,b)=>a?.issuer===b?.issuer && a?.subject===b?.subject;
  const fail=reason=>{throw Error(reason);};
  const {genesis,history}=e.identity, principal=hash(sort(genesis)), grant=policy.identities.bootstrap;
  const rule=policy.releaseAuthority;
  if(rule.promotion.authorization!=='principal-channel-transition/v2'||rule.approval.threshold!==1||
    !rule.approval.eligibleMaintainers.some(m=>m.principal===principal)||genesis.namespace!==policy.namespace||
    principal!==hash(sort(policy.identities.genesis))||genesis.bootstrapGrant!==hash(sort(grant))||
    !Array.isArray(history)||!history.length)fail('Untrusted principal or identity genesis');
  let head=null,bindings=[];
  for(const step of history){
    const {action,credential}=step.change, present=bindings.some(b=>equal(b,credential));
    if(!policy.identities.issuers.includes(credential.issuer)||typeof credential.subject!=='string'||!credential.subject)fail('Unknown credential');
    const change={type:'uor.identity.binding.v1',namespace:policy.namespace,principal,previous:head,action,credential:{issuer:credential.issuer,subject:credential.subject}};
    const changeKey=hash(change);
    if(hash(step.change)!==changeKey || step.value.change!==changeKey)fail('Identity change differs');
    let roles;
    if(action==='enroll' && !head && equal(credential,grant))roles=['possession'];
    else if(action==='link' && head && !present)roles=['authorize','possession'];
    else if(action==='remove' && head && present && bindings.length>1)roles=['authorize'];
    else fail('Invalid identity succession');
    const proofs={};
    for(const role of roles){
      const bundle=step.proofs[role];
      const identity=check(bundle,bytes({change:changeKey,type:'uor.identity.'+role+'.v1'}),{});
      if(role==='possession'?!equal(identity,credential):
        !bindings.some(b=>equal(identity,b)&&(action!=='remove'||!equal(identity,credential))))fail('Unauthorized binding proof');
      proofs[role]=hash(bundle);
    }
    bindings=action==='remove'?bindings.filter(b=>!equal(b,credential)):[...bindings,credential];
    const successor={principal,previous:head,change:changeKey,bindings,proofs};
    head=hash(successor);
    if(step.head!==head||hash(step.value)!==head)fail('Binding history differs');
  }
  const p=e.proposal,key=hash(p);
  if(p.type!=='uor.release.proposal.v1'||p.namespace!==policy.namespace||p.policy!==policyRoot||
    p.namespaceRoot!==policyRoot||p.channel!==channel)fail('Foreign release transition');
  check(e.proposer,bytes({proposal:key,type:'uor.release.propose.v1'}),{});
  const statement=releaseTransition(key,p,hash(e.proposer),principal,head);
  if(hash(statement)!==hash(e.promotion))fail('Signed channel transition differs');
  const signer=check(e.approval,bytes(statement),{});
  if(!bindings.some(b=>equal(b,signer)))fail('Release signer is not bound to this principal');
  return statement;
}
