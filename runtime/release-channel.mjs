import {CID} from './vendor/block-codecs.mjs';
import packing from './vendor/enrollment-car.cjs';
export function channelTarget(policy,channel){
  const names=policy.distribution.channelNames??{},name=names[channel];
  if(!name)throw Error('No IPNS publishing name is bound to this release channel');
  const cid=CID.parse(name);
  if(cid.version!==1||cid.code!==0x72||cid.toString()!==name||name===policy.distribution.proposalName||
    Object.values(names).filter(x=>x===name).length!==1)throw Error('Invalid or reused channel IPNS name');
  return name;
}
export async function publishChannel(policy,name,documents,pin,claim){
  const target=process.env.CONTAINERS_IPFS_NAME_PUBLISH_URL;
  if(!target)throw Error('Namespace IPNS publishing capability unavailable');
  const endpoint=new URL(target),node=new URL(process.env.CONTAINERS_IPFS_IMPORT_URL);
  if(endpoint.protocol!=='https:'||endpoint.origin!==node.origin||endpoint.username||endpoint.password||endpoint.pathname!=='/api/v0/name/publish'||endpoint.search||endpoint.hash)throw Error('Invalid namespace IPNS publisher');
  const packed=packing.packDocuments(documents);
  const paths=Object.entries(documents).map(([path,data])=>({path:packed.cid+'/'+path,data:Buffer.from(data)}));
  const gateways=await pin(policy,async()=>packed.car,[packed.cid],paths);
  claim(packed.cid);
  endpoint.search=new URLSearchParams({arg:'/ipfs/'+packed.cid,key:name,'allow-offline':'false','ipns-base':'base32'}).toString();
  const token=process.env.CONTAINERS_IPFS_IMPORT_TOKEN;
  const res=await fetch(endpoint,{method:'POST',headers:token?{authorization:'Bearer '+token}:{},redirect:'error',signal:AbortSignal.timeout(120000)});
  if(!res.ok)throw Error('Channel IPNS publication failed');
  const ack=await res.json();
  if(ack.Name!==name||ack.Value!=='/ipfs/'+packed.cid)throw Error('Channel publisher returned a different binding');
  // Compare the exact promotion evidence at the mutable name after the immutable directory readback.
  const expected=Buffer.from(documents['promotion.json']);
  const witnessed=[];
  for(const gateway of gateways){
    try{
      const rr=await fetch(gateway.origin+'/ipns/'+name+'/promotion.json',{redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(30000)});
      if(!rr.ok){await rr.body?.cancel();continue;}
      let offset=0;
      for await(const chunk of rr.body){
        if(!expected.subarray(offset,offset+chunk.length).equals(Buffer.from(chunk)))throw Error('Channel evidence differs');
        offset+=chunk.length;
      }
      if(offset===expected.length)witnessed.push(gateway);
    }catch{}
  }
  if(new Set(witnessed.map(g=>g.operator)).size<2)throw Error('Waiting for independent gateways to serve the channel promotion');
  return {name,directory:packed.cid,gateways:witnessed};
}
