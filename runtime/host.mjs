import http from 'node:http';
import {publishRepository} from './github.mjs';
import {projection} from './projection.mjs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {timingSafeEqual} from 'node:crypto';
import {open} from './straight/open.mjs';
import {openStore,ROOT,sha} from './store.mjs';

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
const boot=store.head(), root=store.part(boot,ROOT,'model');
const binding=root.specification.executable;
if(binding.component!=='run'||binding.mediaType!=='application/wasm')throw Error('Unsupported root executable');
const run=store.part(boot,binding.component,'model');
const api=root.specification.access.httpMcpModelOperations;
const versions=['2025-11-25','2025-06-18','2025-03-26'];
const allowedHost=(address.includes(':')?'['+address+']':address)+':'+port;
const credential=req=>{
  if(!token)return false;
  const actual=Buffer.from(req.headers.authorization??''),expected=Buffer.from('Bearer '+token);
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
};
let server,instance;
function decide(route,grant){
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
    if(f.type==='string'&&(typeof v!=='string'||!v.length))throw Error('Invalid '+k);
    if(f.type==='object'&&(!v||typeof v!=='object'||Array.isArray(v)))throw Error('Invalid '+k);
  }
}
async function release(tag,rev){
  if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(tag))throw Error('Invalid release tag');
  if(!process.env.GITHUB_TOKEN)throw Error('Release publication requires a configured GitHub credential');
  const base='https://api.github.com/repos/afflom/containers';
  const headers={'Accept':'application/vnd.github+json','Authorization':'Bearer '+process.env.GITHUB_TOKEN,'User-Agent':'afflom-containers'};
  const source=await fetch(base+'/contents/workspace.json?ref='+encodeURIComponent(tag),{headers});
  if(!source.ok)throw Error('Cannot read the tagged projection: HTTP '+source.status);
  const entry=await source.json();
  if(JSON.parse(Buffer.from(entry.content,'base64')).revision!==rev)throw Error('Tag does not contain the requested workspace revision');
  const at=base+'/releases/tags/'+encodeURIComponent(tag);
  let reply=await fetch(at,{headers});
  if(reply.status===404)reply=await fetch(base+'/releases',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({tag_name:tag,name:tag,body:'UOR Containers draft workspace revision '+rev+'.',prerelease:true})});
  if(!reply.ok)throw Error('GitHub release request returned HTTP '+reply.status);
  const published=await reply.json();
  if(published.tag_name!==tag||published.draft)throw Error('Release readback differs');
  return {revision:rev,tag,url:published.html_url};
}
async function handle(req,res){
  if(req.headers.host!==allowedHost||req.headers.origin&&req.headers.origin!=='http://'+allowedHost){json(res,403,'Origin refused');return;}
  const grant=credential(req)?'operator':local?'reader':'none';
  if(grant==='none'){json(res,401,'Credential required');return;}
  const current=store.head();
  if(req.method==='GET'&&['/','/SPECIFICATION.md','/server.wasm'].includes(req.url)){
    const route=req.url==='/server.wasm'?'binary':'page';
    const act=decide(route,grant);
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
  const route=({'initialize':'initialize','ping':'ping','tools/list':'list'})[q.method]??(q.method==='tools/call'?run.specification.tools[q.params?.name]:undefined);
  const act=decide(route??'unknown',grant);
  if(act==='refuse'){err(route?-32003:-32601,route?'Operation refused':'Unknown method or tool');return;}
  if(act==='hello'){const v=q.params?.protocolVersion;send({protocolVersion:versions.includes(v)?v:versions[0],serverInfo:{name:'afflom/containers',version:'draft'},capabilities:{tools:{}}});return;}
  if(act==='pong'){send({});return;}
  if(act==='catalog'){send({tools:Object.entries(api).map(([name,inputSchema])=>({name,inputSchema}))});return;}
  const a=q.params?.arguments??{};
  try{params(api[q.params.name],a);}catch(e){err(-32602,e.message);return;}
  try{
    const revision=a.revision??current;const m=store.readRevision(revision);let value;
    switch(act){
      case 'projection':value=projection(store,revision);break;
      case 'workspace':value={revision,root:ROOT,components:Object.keys(m.members).filter(n=>n!==ROOT).sort(),members:m.members,release:'pending'};break;
      case 'model':value={revision,document:store.part(revision,a.name,'model')};break;
      case 'spec':value={revision,media_type:'text/markdown',content:store.spec(revision),release:'pending'};break;
      case 'wasm':{const b=store.executable(revision);value={revision,media_type:'application/wasm',sha256:sha(b),base64:b.toString('base64')};break;}
      case 'mutate':value=await store.apply(a.expected_revision,a.documents);break;
      case 'mirror':value=await publishRepository(projection(store,revision));break;
      case 'publish':value=await release(a.tag,revision);break;
      default:throw Error('Unsupported run action');
    }
    send({structuredContent:value,content:[{type:'text',text:JSON.stringify(value)}]});
  }catch(e){send({isError:true,content:[{type:'text',text:e.message}]});}
}
const bytes=store.executable(boot);
instance=await open(bytes,{http:{listen(){
  server=http.createServer((req,res)=>handle(req,res).catch(e=>{if(!res.headersSent)json(res,500,'Workspace request failed');else res.destroy();console.error(e.message);}));
  server.listen(port,address,()=>console.log('Serving '+boot+' at http://'+allowedHost+'/mcp'));
}}});
if(!server)throw Error('The rendered server did not start a listener');
