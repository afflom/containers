import https from 'node:https';
import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import ipaddr from './vendor/ipaddr.cjs';
import {blockLink} from './blocks.mjs';
import {AccessRefused,enforce} from './policy.mjs';
import {discoverPublic} from './public-routing.mjs';

export function publicTransferMode(){
  const mode=process.env.CONTAINERS_PUBLIC_RETRIEVAL;
  if(!['internet','loopback'].includes(mode))throw new AccessRefused('Public retrieval is disabled');
  return mode;
}
function allowedIP(address,mode){
  if(!ipaddr.isValid(address))return false;
  const ip=ipaddr.process(address);
  if(mode==='loopback')return ip.range()==='loopback';
  if(ip.kind()==='ipv6' && !ip.match(ipaddr.parse('2000::'),3))return false;
  return ip.range()==='unicast';
}
async function origins(records){
  const {multiaddr}=await import('./vendor/ipni-codecs.mjs');
  const result=new Set();
  for(const record of records){
    if(!record.Protocols?.includes('transport-ipfs-gateway-http'))continue;
    for(const encoded of record.Addrs??[]){
      try{
        const parts=multiaddr(encoded).getComponents();
        if(parts.at(-1)?.name==='p2p' && parts.pop().value!==record.ID)continue;
        const [host,tcp,...transport]=parts;
        if(!['ip4','ip6','dns','dns4','dns6'].includes(host?.name) || tcp?.name!=='tcp' ||
           !['tls/http','https'].includes(transport.map(p=>p.name).join('/')))continue;
        if(host.name!=='ip6' && !/^[a-zA-Z0-9.-]+$/.test(host.value))continue;
        const origin=new URL('https://'+(host.name==='ip6'?'['+host.value+']':host.value)+':'+tcp.value);
        result.add(origin.origin);
        if(result.size===16)return [...result];
      }catch{continue;}
    }
  }
  return [...result];
}
async function gatewayBlock(origin,address,request){
  const url=new URL('/ipfs/'+blockLink(address).toString()+'?format=raw',origin);
  const mode=publicTransferMode(),host=url.hostname.replace(/^\[|\]$/g,'');
  const permit=()=>enforce(request.activePolicy(),'routing.public.retrieve',request.authenticatedGrant,{destination:origin});
  permit();
  const lookupResult=isIP(host)?[{address:host,family:isIP(host)}]:await lookup(host,{all:true});
  if(!lookupResult.length || lookupResult.some(r=>!allowedIP(r.address,mode)))throw Error('Provider outside permitted network');
  const peer=lookupResult[0];
  permit();
  // Use the authorized DNS result for this connection while TLS authenticates the advertised origin.
  const select=(_name,options,done)=>options.all?done(null,[peer]):done(null,peer.address,peer.family);
  const res=await new Promise((resolve,reject)=>{
    const req=https.get(url,{agent:false,lookup:select,signal:AbortSignal.timeout(10000),headers:{accept:'application/vnd.ipld.raw'}},resolve);
    req.on('error',reject);
  });
  if(res.statusCode!==200 || res.headers['content-type']?.split(';')[0]!=='application/vnd.ipld.raw'){
    res.destroy();throw Error('Gateway did not return a raw block');
  }
  const buffers=[];let length=0;
  for await(const chunk of res){
    length+=chunk.length;
    if(length>262272)throw Error('Raw block exceeds wire limit');
    buffers.push(chunk);
  }
  return Buffer.concat(buffers);
}
export async function publicBlock(request,address){
  publicTransferMode();
  if(!request.publicOrigins){
    const observation=await discoverPublic({...request,args:{address:request.args.address}});
    request.publicOrigins=await origins(observation.providers);
  }
  for(const origin of request.publicOrigins){
    try{
      const bytes=await gatewayBlock(origin,address,request);
      request.store.blocks.keep(address,bytes);
      return request.store.blocks.get(address,request.verification?.matches);
    }catch(error){if(error instanceof AccessRefused)throw error;}
  }
  throw Error('No authorized public provider supplied a verified block');
}
