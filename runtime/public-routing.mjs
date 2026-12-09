import {blockLink} from './blocks.mjs';
import {enforce} from './policy.mjs';

const responseLimit=1024*1024;
export async function discoverPublic({args,activePolicy,authenticatedGrant}){
  const configured=process.env.CONTAINERS_PUBLIC_ROUTER;
  if(!configured)throw Error('Public routing is disabled');
  const origin=new URL(configured);
  if(origin.protocol!=='https:' || origin.origin!==configured)throw Error('Expected a canonical HTTPS router origin');
  const cid=blockLink(args.address).toString();
  enforce(activePolicy(),'routing.public.lookup',authenticatedGrant,{destination:origin.origin});
  const response=await fetch(new URL('/routing/v1/providers/'+cid,origin),{
    headers:{accept:'application/json'},credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000)
  });
  const result={address:args.address,scope:'public',cid,router:origin.origin,providers:[]};
  if(response.status===404){await response.body?.cancel();return result;}
  if(response.status!==200 || response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'){
    await response.body?.cancel();throw Error('Public router returned an unexpected response');
  }
  const chunks=[];
  let size=0;
  for await(const chunk of response.body){
    size+=chunk.length;
    if(size>responseLimit)throw Error('Public routing response exceeds limit');
    chunks.push(chunk);
  }
  const entries=JSON.parse(Buffer.concat(chunks)).Providers;
  if(!Array.isArray(entries) || entries.length>100)throw Error('Invalid public provider list');
  // Records are observations. Their contents are never treated as an authorized destination.
  for(const entry of entries){
    if(entry?.Schema!=='peer')continue;
    if(typeof entry.ID!=='string' || !entry.ID || entry.ID.length>256)throw Error('Invalid public provider ID');
    const record={Schema:'peer',ID:entry.ID};
    for(const field of ['Addrs','Protocols']){
      if(entry[field]===undefined || entry[field]===null)continue;
      if(!Array.isArray(entry[field]) || !entry[field].every(x=>typeof x==='string' && x.length<=2048))
        throw Error('Invalid public provider field');
      record[field]=entry[field];
    }
    result.providers.push(record);
  }
  return result;
}
