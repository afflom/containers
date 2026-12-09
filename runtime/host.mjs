import {beginTrace,observedSync} from './otel.mjs';
import {createPublisher} from './ipni.mjs';
import https from 'node:https';
import {readFileSync} from 'node:fs';
import {createFederation} from './federation.mjs';
import {createRetention} from './retention.mjs';
import {AccessRefused,compilePolicy,enforce} from './policy.mjs';
import {executableRoot} from './blocks.mjs';
import {compileSequence} from './block-run.mjs';
import {requireValid} from './schema.mjs';
import {invoke} from './controller.mjs';
import {localResolver} from './resolver.mjs';
import {documentsAt,suiteApi} from './suite.mjs';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {timingSafeEqual} from 'node:crypto';
import {open} from './straight/open.mjs';
import {openStore,ROOT,sha} from './store.mjs';

const folder=fileURLToPath(new URL('../',import.meta.url));
const store=openStore(folder);
const resolver=localResolver(store);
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
const boot=store.head(), root=store.part(boot,ROOT,'model');
const binding=root.specification.executable;
if(binding.component!=='run'||binding.mediaType!=='application/wasm')throw Error('Unsupported root executable');
const run=store.part(boot,binding.component,'model');

const versions=['2025-11-25','2025-06-18','2025-03-26'];
const allowedHost=(address.includes(':')?'['+address+']':address)+':'+port;
const credential=(req,token)=>{
  if(!token)return false;
  const actual=Buffer.from(req.headers.authorization??''),expected=Buffer.from('Bearer '+token);
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
};
let server,instance;
function decide(route,grant,run,instance){
  const values={route,grant};
  const args=run.app.fields.map(f=>f.values.indexOf(values[f.name]));
  return run.app.outcomes[instance.exports.dispatch(...args)];
}
function json(res,code,body,type='application/json'){
  res.writeHead(code,{'content-type':type,'cache-control':'no-store'});
  res.end(type==='application/json'?JSON.stringify(body):body);
}
let active;
const publisher=createPublisher(store,()=>contractAt(store.head()));
const federation=createFederation(store,()=>contractAt(store.head()));
const retention=createRetention(store,()=>contractAt(store.head()));
function contractAt(revision){
  if(active?.revision===revision)return active;
  const docs=documentsAt(store,revision), suite=suiteApi(docs);
  const bytes=store.executable(revision);
  const dispatch=revision===boot?instance:new WebAssembly.Instance(new WebAssembly.Module(bytes),{http:{listen(){}}});
  active={revision,docs,suite,dispatch,publisher,federation,executableAddress:executableRoot(bytes),wasm_sha256:sha(bytes)};
  return active;
}
async function handle(req,res){
  const expectedOrigin=publicOrigin??('http://'+allowedHost);
  if(req.headers.host!==new URL(expectedOrigin).host || req.headers.origin && req.headers.origin!==expectedOrigin){json(res,403,'Origin refused');return;}
  const grant=credential(req,token)?'operator':
    federation.self && credential(req,process.env.CONTAINERS_FEDERATION_TOKEN)?'federation':
    req.headers.authorization?'none':publicOrigin?'public':local?'reader':'none';
  if(grant==='none'){json(res,401,'Credential required');return;}
  const current=store.head();
  const context=contractAt(current);
  const {suite,docs,dispatch}=context;
  const run=docs.run;
  const request={store,resolver,retention,current,revision:current,running,context,activePolicy:()=>contractAt(store.head()).suite.policy};
  if(publicOrigin && (req.url.startsWith('/ipfs/') || req.url.startsWith('/ipni/v1/ad/'))){
    const readPublicBlock=address=>{
      const act=decide('readblock','public',run,dispatch);
      return invoke('readblock',act,'public',{...request,owner:'object-space-resolver',args:{address}});
    };
    if(await publisher.media(req,res,{...request,readPublicBlock}))return;
  }
  if(req.method==='GET'&&['/','/SPECIFICATION.md','/server.wasm'].includes(req.url)){
    const route=req.url==='/server.wasm'?'binary':'page';
    const act=decide(route,grant,run,dispatch);
    if(route==='binary' && act==='wasm'){
      const value=await invoke('executable',act,grant,{...request,owner:suite.tools.get_executable.owner});
      json(res,200,Buffer.from(value.base64,'base64'),value.media_type);return;
    }
    if(route==='page' && act==='spec'){
      const value=await invoke('specification',act,grant,{...request,owner:suite.tools.get_specification.owner});
      json(res,200,value.content,'text/markdown; charset=utf-8');return;
    }
    json(res,403,'Refused');return;
  }
  if(req.url!=='/mcp'){json(res,404,'Unknown resource');return;}
  if(req.method!=='POST'){res.writeHead(405,{Allow:'POST'});res.end();return;}
  if(!(req.headers['content-type']??'').toLowerCase().startsWith('application/json')){json(res,415,'Expected application/json');return;}
  if(req.headers['mcp-protocol-version']&&!versions.includes(req.headers['mcp-protocol-version'])){json(res,400,'Unsupported protocol version');return;}
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>(grant==='public'?16384:8*1024*1024)){json(res,413,'Request too large');return;}chunks.push(chunk);}
  let q;try{q=JSON.parse(Buffer.concat(chunks));}catch{json(res,400,{jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}});return;}
  if(q?.jsonrpc!=='2.0'||typeof q.method!=='string'){json(res,400,{jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid request'}});return;}
  if(!Object.hasOwn(q,'id')){res.writeHead(202);res.end();return;}
  const send=result=>json(res,200,{jsonrpc:'2.0',id:q.id,result});
  const err=(code,message,data)=>json(res,200,{jsonrpc:'2.0',id:q.id,error:{code,message,...(data?{data}:{})}});
  let route=({'initialize':'initialize','ping':'ping','tools/list':'list'})[q.method]??(q.method==='tools/call'?suite.tools[q.params?.name]?.route:undefined);
  if(route==='workspace' && current!==boot)route='advanced';
  const observation=q.method==='tools/call'?beginTrace(request,q.params?.name,grant,
    q.params?._meta?.traceparent??req.headers.traceparent):undefined;
  const act=observedSync(observation,'run.dispatch',()=>decide(route??'unknown',grant,run,dispatch));
  if(act==='refuse'){err(route?-32003:-32601,route?'Operation refused':'Unknown method or tool',observation?.finish(false));return;}
  if(['hello','pong','catalog'].includes(act)){
    try{enforce(suite.policy,q.method,grant);}catch(e){if(!(e instanceof AccessRefused))throw e;err(-32003,e.message);return;}
  }
  if(act==='hello'){const v=q.params?.protocolVersion;send({protocolVersion:versions.includes(v)?v:versions[0],serverInfo:{name:'afflom/containers',version:'draft'},capabilities:{tools:{}}});return;}
  if(act==='pong'){send({});return;}
  if(act==='catalog'){
    const tools=Object.entries(suite.tools).filter(([,tool])=>grant!=='public' || decide(tool.route,grant,run,dispatch)!=='refuse').map(([name,{description,inputSchema,outputSchema}])=>({
      name,description,inputSchema,...(outputSchema && req.headers['mcp-protocol-version']!=='2025-03-26'?{outputSchema}:{})
    }));
    send({tools});return;
  }
  const tool=suite.tools[q.params.name];
  const a=Object.hasOwn(q.params,'arguments')?q.params.arguments:{};
  try{requireValid(tool.checkInput,a);}catch(e){err(-32602,e.message,observation?.finish(false));return;}
  try{
    const revision=a.revision??current;
    const value=await invoke(route,act,grant,{...request,observation,revision,args:a,owner:tool.owner});
    if(tool.checkOutput) requireValid(tool.checkOutput,value);
    send({...observation?.finish(true,value),structuredContent:value,content:[{type:'text',text:JSON.stringify(value)}]});
  }catch(e){send({...observation?.finish(false),isError:true,content:[{type:'text',text:e.message}]});}
}
const bootRoot=store.currentAddress(boot);
if(boot===store.seed.revision && store.seed.revision_block && bootRoot!==store.seed.revision_block)
  throw Error('Incorrect projected revision κ');
const bytes=store.executable(boot);
const running=Object.freeze({revision:boot,wasm_sha256:sha(bytes)});
const projected=(boot===store.seed.revision)?store.seed.executable_block:undefined;
const entry=executableRoot(bytes,projected?undefined:store.blocks.keep);
if(projected && entry!==projected) throw Error('Projected executable block κ mismatch');
const module=await compileSequence(entry,bytes,address=>store.blocks.get(address));
instance=await open(module,{http:{listen(){
  const access=store.part(boot,'access-control','model');
  enforce(compilePolicy(access.specification,access.app),'http.listen','host');
  const handler=(req,res)=>handle(req,res).catch(e=>{if(!res.headersSent)json(res,e instanceof AccessRefused?403:500,e instanceof AccessRefused?'Operation refused':'Workspace request failed');else res.destroy();console.error(e.message);});
  server=tls?https.createServer(tls,handler):http.createServer(handler);
  server.listen(port,address,()=>console.log('Serving '+boot+' at '+(publicOrigin??('http://'+allowedHost))+'/mcp'));
}}});
if(!server)throw Error('The rendered server did not start a listener');
retention.resume();
publisher.resume();
