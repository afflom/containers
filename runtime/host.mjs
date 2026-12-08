import {verifyRevision} from './verify-revision.mjs';
import {localResolver} from './resolver.mjs';
import {documentsAt,evaluateModel,suiteApi} from './suite.mjs';
import http from 'node:http';
import {publishRepository,publishRelease} from './github.mjs';
import {projection} from './projection.mjs';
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
const boot=store.head(), root=store.part(boot,ROOT,'model');
const binding=root.specification.executable;
if(binding.component!=='run'||binding.mediaType!=='application/wasm')throw Error('Unsupported root executable');
const run=store.part(boot,binding.component,'model');

const versions=['2025-11-25','2025-06-18','2025-03-26'];
const allowedHost=(address.includes(':')?'['+address+']':address)+':'+port;
const credential=req=>{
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
function params(schema,args){
  if(!args||typeof args!=='object'||Array.isArray(args))throw Error('Invalid arguments');
  for(const k of schema.required??[])if(!Object.hasOwn(args,k))throw Error('Missing '+k);
  for(const [k,v] of Object.entries(args)){
    const f=schema.properties[k];if(!f)throw Error('Unknown argument '+k);
    if(f.type==='string'&&(typeof v!=='string'||!v.length||(f.enum && !f.enum.includes(v))))throw Error('Invalid '+k);
    if(f.type==='object'){
      if(!v || typeof v!=='object' || Array.isArray(v) || Object.keys(v).length<(f.minProperties??0))
        throw Error('Invalid '+k);
      if(f.additionalProperties?.type==='object' && Object.values(v).some(x=>!x||typeof x!=='object'||Array.isArray(x)))
        throw Error('Invalid member of '+k);
    }
  }
}
let active;
function contractAt(revision){
  if(active?.revision===revision)return active;
  const docs=documentsAt(store,revision), suite=suiteApi(docs);
  const bytes=store.executable(revision);
  const dispatch=revision===boot?instance:new WebAssembly.Instance(new WebAssembly.Module(bytes),{http:{listen(){}}});
  active={revision,docs,suite,dispatch,wasm_sha256:sha(bytes)};
  return active;
}
async function handle(req,res){
  if(req.headers.host!==allowedHost||req.headers.origin&&req.headers.origin!=='http://'+allowedHost){json(res,403,'Origin refused');return;}
  const grant=credential(req)?'operator':local?'reader':'none';
  if(grant==='none'){json(res,401,'Credential required');return;}
  const current=store.head();
  const context=contractAt(current);
  const {suite,docs,dispatch}=context, api=suite.inputs, change=suite.change;
  const run=docs.run;
  if(req.method==='GET'&&['/','/SPECIFICATION.md','/server.wasm'].includes(req.url)){
    const route=req.url==='/server.wasm'?'binary':'page';
    const act=decide(route,grant,run,dispatch);
    if(act==='wasm'){json(res,200,store.executable(current),'application/wasm');return;}
    if(act==='spec'){json(res,200,store.spec(current),'text/markdown; charset=utf-8');return;}
    json(res,403,'Refused');return;
  }
  if(req.url!=='/mcp'){json(res,404,'Unknown resource');return;}
  if(req.method!=='POST'){res.writeHead(405,{Allow:'POST'});res.end();return;}
  if(!(req.headers['content-type']??'').toLowerCase().startsWith('application/json')){json(res,415,'Expected application/json');return;}
  if(req.headers['mcp-protocol-version']&&!versions.includes(req.headers['mcp-protocol-version'])){json(res,400,'Unsupported protocol version');return;}
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>8*1024*1024){json(res,413,'Request too large');return;}chunks.push(chunk);}
  let q;try{q=JSON.parse(Buffer.concat(chunks));}catch{json(res,400,{jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}});return;}
  if(q?.jsonrpc!=='2.0'||typeof q.method!=='string'){json(res,400,{jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid request'}});return;}
  if(!Object.hasOwn(q,'id')){res.writeHead(202);res.end();return;}
  const send=result=>json(res,200,{jsonrpc:'2.0',id:q.id,result});
  const err=(code,message)=>json(res,200,{jsonrpc:'2.0',id:q.id,error:{code,message}});
  let route=({'initialize':'initialize','ping':'ping','tools/list':'list'})[q.method]??(q.method==='tools/call'?suite.tools[q.params?.name]?.route:undefined);
  if(route==='workspace' && current!==boot)route='advanced';
  const act=decide(route??'unknown',grant,run,dispatch);
  if(act==='refuse'){err(route?-32003:-32601,route?'Operation refused':'Unknown method or tool');return;}
  if(act==='hello'){const v=q.params?.protocolVersion;send({protocolVersion:versions.includes(v)?v:versions[0],serverInfo:{name:'afflom/containers',version:'draft'},capabilities:{tools:{}}});return;}
  if(act==='pong'){send({});return;}
  if(act==='catalog'){
    const tools=Object.entries(suite.tools).map(([name,{description,inputSchema,outputSchema}])=>({
      name,description,inputSchema,...(outputSchema && req.headers['mcp-protocol-version']!=='2025-03-26'?{outputSchema}:{})
    }));
    send({tools});return;
  }
  const a=q.params?.arguments??{};
  try{params(api[q.params.name],a);}catch(e){err(-32602,e.message);return;}
  try{
    const revision=a.revision??current;const m=store.readRevision(revision);let value;
    switch(act){
      case 'projection':value=projection(store,revision);break;
      case 'prismaddress':{
        const {name,address,media_type}=await resolver.verify(revision,a.name);
        value={revision,name,address,media_type};break;
      }
      case 'verifyrevision':value=await verifyRevision(store,revision);break;
      case 'resolveprism':value=await resolver.resolve(revision,a.address,docs['object-space-resolver'].app);break;
      case 'evaluate':value=evaluateModel(docs[suite.tools[q.params.name].owner],a);break;
      case 'recordpin':value=store.requestPin(a);break;
      case 'readpin':value=store.pinRecord(a.intent);break;
      case 'withdrawpin':value=store.withdrawPin(a.intent);break;
      case 'workspace':
      case 'advanced':value={revision,running,api:{revision:current,wasm_sha256:context.wasm_sha256,features:suite.features},root:ROOT,components:Object.keys(m.members).filter(n=>n!==ROOT).sort(),members:m.members,release:'pending'};break;
      case 'model':value={revision,document:store.part(revision,a.name,'model')};break;
      case 'spec':value={revision,media_type:'text/markdown',content:store.spec(revision),release:'pending'};break;
      case 'wasm':{const b=store.executable(revision);value={revision,media_type:'application/wasm',sha256:sha(b),base64:b.toString('base64')};break;}
      case 'mutate':value=await store.apply(a[change.roles.base],a[change.roles.changes]);break;
      case 'mirror':value=await publishRepository(projection(store,revision));break;
      case 'publish':value=await publishRelease({tag:a.tag,revision,wasm:m.members.run.wasm});break;
      default:throw Error('Unsupported run action');
    }
    send({structuredContent:value,content:[{type:'text',text:JSON.stringify(value)}]});
  }catch(e){send({isError:true,content:[{type:'text',text:e.message}]});}
}
const bytes=store.executable(boot);
const running=Object.freeze({revision:boot,wasm_sha256:sha(bytes)});
instance=await open(bytes,{http:{listen(){
  server=http.createServer((req,res)=>handle(req,res).catch(e=>{if(!res.headersSent)json(res,500,'Workspace request failed');else res.destroy();console.error(e.message);}));
  server.listen(port,address,()=>console.log('Serving '+boot+' at http://'+allowedHost+'/mcp'));
}}});
if(!server)throw Error('The rendered server did not start a listener');
