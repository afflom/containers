import {allowedEndpoint} from './federation.mjs';
import {permittedRule} from './policy-model.mjs';
export {compilePolicy} from './policy-model.mjs';
export const peerObligation='https://github.com/afflom/containers#RES-03';
export class AccessRefused extends Error {}
export function enforce(policy,operation,grant,request={}){
  if(operation==='uor-containers/change')throw new AccessRefused('Changes require the selected Run decision');
  const rule=permittedRule(policy,operation,grant);
  if(!rule)throw new AccessRefused('Operation refused by selected policy');
  if(operation==='object-space-resolver/readblock' && grant==='public')
    throw new AccessRefused('Public block reads require the selected Run decision');
  for(const id of rule.ids){
    if(id==='https://github.com/afflom/containers#DIST-02' && ['routing.publish','routing.lookup','routing.callback'].includes(operation) ||
             id===peerObligation && operation==='peer.lookup' && request.federation){
      if(!request.federation || allowedEndpoint(request.destination)!==request.destination)
        throw new AccessRefused('Federation destination refused by policy');
    }else if(id==='https://github.com/afflom/containers#DIST-13' && operation==='routing.public.lookup'){
      if(!process.env.CONTAINERS_PUBLIC_ROUTER || request.destination!==process.env.CONTAINERS_PUBLIC_ROUTER)
        throw new AccessRefused('Public router destination refused by policy');
    }else if(id==='https://github.com/afflom/containers#DIST-14' && operation==='routing.public.announce'){
      if(!process.env.CONTAINERS_IPNI_INDEXER || request.destination!==process.env.CONTAINERS_IPNI_INDEXER)
        throw new AccessRefused('IPNI destination refused by policy');
    }else if(id==='https://github.com/afflom/containers#RES-07' && operation==='routing.public.retrieve'){
      const u=new URL(request.destination);
      if(!['internet','loopback'].includes(process.env.CONTAINERS_PUBLIC_RETRIEVAL) ||
         u.origin!==request.destination || u.protocol!=='https:')throw new AccessRefused('Public retrieval destination refused');
    }else if(id===peerObligation && operation==='peer.lookup'){
      if(!process.env.CONTAINERS_BLOCK_PEER || request.destination!==new URL(process.env.CONTAINERS_BLOCK_PEER).href)
        throw new AccessRefused('Peer destination refused by policy');
    }else throw new AccessRefused('Operation refused: unfulfilled policy obligation '+id);
  }
}
