import {randomUUID} from 'node:crypto';
import {sequenceRoot} from './blocks.mjs';

// The namespace and installation select the local operator binding. Only the public genesis travels.
export function principalAddress(genesis){
  if(genesis?.type!=='uor.namespace.principal.v1'||typeof genesis.namespace!=='string'||!genesis.namespace||
     !/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(genesis.id)||
     Object.keys(genesis).sort().join(',')!=='id,namespace,type')throw Error('Invalid participant genesis');
  return sequenceRoot(Buffer.from(JSON.stringify({id:genesis.id,namespace:genesis.namespace,type:genesis.type})));
}
export function localParticipant(store,namespace){
  if(typeof namespace!=='string'||!namespace)throw Error('Select a namespace');
  const index=store.releaseRecords;
  let principal=index.get('local-participant',namespace);
  if(!principal){
    const genesis={id:'urn:uuid:'+randomUUID(),namespace,type:'uor.namespace.principal.v1'};
    const key=sequenceRoot(Buffer.from(JSON.stringify(genesis)),store.blocks.keep);
    index.put('local-participant',namespace,key);
    principal=index.get('local-participant',namespace);
  }
  const block=store.blocks.get(principal);
  if(!block||block.next)throw Error('Missing participant genesis');
  const genesis=JSON.parse(Buffer.from(block.data).toString('utf8'));
  if(genesis.namespace!==namespace||principalAddress(genesis)!==principal)throw Error('Participant binding differs');
  return {principal,genesis};
}
export function participantIdentity(req){
  const policy=req.context.docs['release-authority'].specification.namespacePolicy;
  if(req.args.namespace!==policy.namespace)throw Error('Unknown participant namespace');
  return localParticipant(req.store,policy.namespace);
}

export function publicParticipant(req,principal){
  const docs=req.context.docs,ns=docs['release-authority'].specification.namespacePolicy.namespace;
  const list=docs['namespace-identity'].specification.participantRegistry.principals;
  const entry=list.find(p=>p.principal===principal);
  if(!entry||entry.genesis.namespace!==ns||principalAddress(entry.genesis)!==principal||entry.role!=='requester')throw Error('Unknown registered participant');
  return {...entry,namespace:ns,source:'namespace-identity'};
}
