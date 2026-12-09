import packing from './vendor/enrollment-car.cjs';
import {CID} from './vendor/block-codecs.mjs';

export function routingProfile(policy){
  const name=policy.distribution.proposalName;
  if(!name)throw Error('Namespace proposal discovery has no IPNS name bound');
  // Use a canonical base32 CIDv1 libp2p-key, independent of the gateway.
  const cid=CID.parse(name);
  if(cid.version!==1||cid.code!==0x72||cid.toString()!==name)throw Error('Invalid namespace proposal IPNS name');
  const gateways=policy.distribution.gateways??[];
  if(gateways.some(g=>!g.operator||!g.origin.startsWith('https://')||new URL(g.origin).origin!==g.origin)||
    new Set(gateways.map(g=>g.operator)).size<2||new Set(gateways.map(g=>g.origin)).size!==gateways.length)throw Error('Proposal discovery requires two independent public gateways');
  return {name,gateways};
}
const limit=8*1024*1024;
async function readText(response){
  if(!response.ok){await response.body?.cancel();throw Error('Proposal directory unavailable');}
  const chunks=[];let size=0;
  for await(const chunk of response.body){size+=chunk.length;if(size>limit)throw Error('Proposal directory exceeds limit');chunks.push(chunk);}
  return Buffer.concat(chunks).toString('utf8');
}
export async function resolveDirectory(profile,expected){
  const observed=new Map();
  for(const g of profile.gateways){
    try{
      const text=await readText(await fetch(g.origin+'/ipns/'+profile.name+'/proposals.json',{redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)}));
      const {cid}=packing.packDocuments({'proposals.json':text});
      if(expected&&expected!==cid)continue;
      if(!observed.has(cid))observed.set(cid,{text,gateways:[]});
      const found=observed.get(cid);found.gateways.push(g);
      if(new Set(found.gateways.map(x=>x.operator)).size>=2)return {cid,...found};
    }catch{}
  }
  throw Error('Independent gateways have not resolved the same proposal directory');
}
export async function publishDirectory(policy,entries,pin){
  const profile=routingProfile(policy);
  const text=JSON.stringify({type:'uor.proposal.directory.v1',namespace:policy.namespace,entries});
  if(Buffer.byteLength(text)>limit)throw Error('Proposal directory exceeds limit');
  const {cid,car}=packing.packDocuments({'proposals.json':text});
  const endpoint=process.env.CONTAINERS_IPFS_NAME_PUBLISH_URL;
  if(!endpoint)throw Error('Namespace IPNS publishing capability unavailable');
  const url=new URL(endpoint),importUrl=new URL(process.env.CONTAINERS_IPFS_IMPORT_URL);
  if(url.origin!==importUrl.origin||url.protocol!=='https:'||url.username||url.password||url.pathname!=='/api/v0/name/publish'||url.search||url.hash)throw Error('Invalid provisioned IPNS publishing capability');
  await pin(policy,async()=>car,[cid],[{path:cid+'/proposals.json',data:Buffer.from(text)}]);
  url.search=new URLSearchParams({arg:'/ipfs/'+cid,key:profile.name,'allow-offline':'false','ipns-base':'base32'}).toString();
  const token=process.env.CONTAINERS_IPFS_IMPORT_TOKEN;
  const result=JSON.parse(await readText(await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(120000),headers:token?{Authorization:'Bearer '+token}:{}})));
  if(result.Name!==profile.name||result.Value!=='/ipfs/'+cid)throw Error('IPNS publisher receipt differs from the proposal directory');
  const observed=await resolveDirectory(profile,cid);
  return {name:profile.name,cid,gateways:observed.gateways,observedAt:new Date().toISOString()};
}
