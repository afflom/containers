export function checkReview(policy,root,entry,{address,bytes,policyAddress}){
  const {key,proposal:p,manifest:m,review:r,bundle}=entry;
  if(p.type!=='uor.release.proposal.v1'||m.type!=='uor.release.manifest.v1'||r.type!=='uor.proposal.review.v1'||
    address(bytes(p))!==key||address(bytes(m))!==p.release||address(bytes(r))!==m.review||
    p.namespace!==policy.namespace||m.namespace!==p.namespace||m.revision!==p.revision||r.revisionKappa!==p.revision||
    p.namespaceRoot!==p.policy||p.policy!==policyAddress||
    !root.releaseAuthority.channels.includes(p.channel))throw Error('Proposal or review differs from the namespace binding');
  if(m.requester && (m.requester.principal!==r.requesterPrincipal||m.requester.genesis?.namespace!==p.namespace||
    address(bytes({id:m.requester.genesis.id,namespace:p.namespace,type:m.requester.genesis.type}))!==m.requester.principal))throw Error('Requester identity differs from release manifest');
  if(typeof r.request?.requester!=='string'||!r.request.requester.trim()||typeof r.request.title!=='string'||typeof r.request.rationale!=='string'||
    !Array.isArray(r.facets)||!Array.isArray(r.groups)||!Array.isArray(m.artifacts)||!m.artifacts.every(a=>typeof a.name==='string'&&typeof a.cid==='string'&&Number.isSafeInteger(a.size)&&a.size>=0)||
    !r.facets.every(f=>typeof f.name==='string'&&Array.isArray(f.changes)&&f.changes.every(c=>typeof c.group==='string'&&typeof c.path==='string')&&Array.isArray(f.threats)))throw Error('Invalid proposal review format');

  return {proposal:key,namespace:p.namespace,channel:p.channel,revision:r.revision,release:p.release,expectedPredecessor:p.expectedPredecessor,
    policy:p.policy,artifacts:m.artifacts.map(({name,sha256,size,cid})=>({name,sha256,size,cid})),requester:m.requester??null,state:'prepared',review:r,reviewKappa:m.review,proposer:null,approver:null};
}

export function checkedPacket(policy,root,entry,tools){
  const reviewed=checkReview(policy,root,entry,tools);
  const proposer=tools.check(entry.bundle,tools.bytes({proposal:entry.key,type:'uor.release.propose.v1'}),{});
  return {...reviewed,state:'proposed',proposer};
}
