import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import {fileURLToPath} from 'node:url';
import {generations} from './activation.mjs';
import {openStore,sha} from './store.mjs';
const readFileSync=fs.readFileSync;
const folder=fileURLToPath(new URL('../',import.meta.url));
const store=openStore(folder);

let address='127.0.0.1',port=8765;
for(let i=2;i<process.argv.length;i+=2){
  const [key,value]=process.argv.slice(i,i+2);
  if(key==='--address'&&value)address=value;
  else if(key==='--port'&&/^\d+$/.test(value))port=Number(value);
  else throw Error('Usage: ./run [--address ADDRESS] [--port PORT]');
}
if(port<1||port>65535)throw Error('Invalid port');
const local=['127.0.0.1','::1','localhost'].includes(address);
const token=process.env.CONTAINERS_API_TOKEN??'';
if(!local&&!token)throw Error('A non-loopback listener requires CONTAINERS_API_TOKEN.');
const publicOrigin=process.env.CONTAINERS_PUBLIC_ORIGIN;
let tls;
if(publicOrigin){
  const url=new URL(publicOrigin);
  if(url.protocol!=='https:' || url.origin!==publicOrigin || !token)
    throw Error('Public service requires a canonical HTTPS origin and an operator credential');
  tls={cert:readFileSync(process.env.CONTAINERS_TLS_CERT),key:readFileSync(process.env.CONTAINERS_TLS_KEY),minVersion:'TLSv1.2'};
}

const boot=store.seed.revision;
if(store.currentAddress(boot)!==store.seed.revision_block)throw Error('Projected revision κ mismatch');
const allowedHost=(address.includes(':')?'['+address+']':address)+':'+port;
const platform={folder,address,port,local,token,publicOrigin,allowedHost};
const running={revision:boot,wasm_sha256:sha(store.executable(boot))};
const deployment=generations(store,folder,platform,running);
const initial=await deployment.refresh();
Object.assign(running,{revision:initial.context.revision,wasm_sha256:initial.context.wasm_sha256});
Object.freeze(running);
async function handle(req,res){
  try{
    const service=await deployment.refresh();
    await service.handle(req,res);
    if(store.head()!==service.context.revision)await deployment.refresh();
  }catch(error){
    if(!res.headersSent){res.writeHead(error.name==='AccessRefused'?403:500);res.end('Workspace request failed');}
    else res.destroy();
    console.error(error.message);
  }
}
const server=tls?https.createServer(tls,handle):http.createServer(handle);
server.listen(port,address,()=>console.log('Serving '+initial.context.revision+' at '+(publicOrigin??('http://'+allowedHost))+'/mcp'));

for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>process.exit(0));
