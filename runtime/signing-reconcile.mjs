// This participant receives only verified public evidence. The private transport credential is bound to one origin.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
export function signingTransport(manager){
  const path=process.env.CONTAINERS_SIGNING_PEER_CREDENTIAL_FILE??(process.env.CONTAINERS_STATE_DIR&&join(process.env.CONTAINERS_STATE_DIR,'signing-service.json'));
  if(!manager.hostedApi?.endpoint||!path)return null;
  let credential;try{credential=JSON.parse(readFileSync(path,'utf8'));}catch(error){if(error.code==='ENOENT')return null;throw error;}
  const canonical=new URL(manager.hostedApi.endpoint);
  if(canonical.protocol!=='https:'||canonical.href!==canonical.origin+'/mcp'||credential.origin!==canonical.origin||!credential.token)return null;
  const dest=new URL(manager.hostedApi.browserTransport,canonical.origin);
  if(dest.origin!==canonical.origin||dest.pathname!=='/api/namespace/mcp'||dest.search||dest.hash)throw Error('Invalid signing participant route');
  return async function call(name,args){
    const response=await fetch(dest,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{
      'Content-Type':'application/json','OAI-Sites-Authorization':'Bearer '+credential.token},
      body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})});
    if(!response.ok)throw Error('Signing participant unavailable');
    const reader=response.body.getReader(),chunks=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4*1024*1024){await reader.cancel();throw Error('Signing evidence exceeds limit');}chunks.push(value);}
    const value=JSON.parse(Buffer.concat(chunks));
    if(value.error||value.result?.isError||!value.result?.structuredContent)throw Error('Signing participant has no applicable evidence');
    return value.result.structuredContent;
  };
}
