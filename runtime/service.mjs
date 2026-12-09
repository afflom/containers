import {managerDocument} from './enrollment.mjs';
import {releaseWorker,publishedCatalog,managerReview} from './lifecycle.mjs';
import {releaseCatalog} from './releases.mjs';
import {renderServer} from './render.mjs';
import {blockVerification} from './verification.mjs';
import {beginTrace,observedSync} from './otel.mjs';
import {createPublisher} from './ipni.mjs';
import {createFederation} from './federation.mjs';
import {createRetention} from './retention.mjs';
import {AccessRefused,enforce} from './policy.mjs';
import {executableRoot} from './blocks.mjs';
import {compileSequence} from './block-run.mjs';
import {requireValid} from './schema.mjs';
import {invoke} from './controller.mjs';
import {localResolver} from './resolver.mjs';
import {documentsAt,suiteApi} from './suite.mjs';
import {timingSafeEqual} from 'node:crypto';
import {open} from './straight/open.mjs';
import {openStore,sha} from './store.mjs';


// This module belongs to one verified host implementation. Reuse one verified
// model/binary binding when a new revision changes other components.
let verifiedBinding;
export async function prepare(store,revision,platform,live,status,running) {
  const {address,port,local,token,publicOrigin,allowedHost}=platform;
  store=openStore(platform.folder,store.part(revision,'run','model').specification.hostSources);
  const resolver=localResolver(store);
const versions=['2025-11-25','2025-06-18','2025-03-26'];

const credential=(req,token)=>{
  if(!token)return false;
  const actual=Buffer.from(req.headers.authorization??''),expected=Buffer.from('Bearer '+token);
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
};

function decide(route,grant,run,instance){
  const values={route,grant};
  const args=run.app.fields.map(f=>f.values.indexOf(values[f.name]));
  return run.app.outcomes[instance.exports.dispatch(...args)];
}
function json(res,code,body,type='application/json',release){
  const bytes=type==='application/json'?JSON.stringify(body):body;
  if(release && !release())return false;
  res.writeHead(code,{'content-type':type,'cache-control':'no-store'});
  res.end(bytes);
  return true;
}

  const publisher=createPublisher(store,live);
  const federation=createFederation(store,live);
  const retention=createRetention(store,live);
  const docs=documentsAt(store,revision),suite=suiteApi(docs);
  const binding=docs['uor-containers'].specification.executable;
  if(binding.component!=='run'||binding.mediaType!=='application/wasm')throw Error('Unsupported executable binding');
  const bytes=store.executable(revision),entry=executableRoot(bytes,store.blocks.keep);
  if(revision===store.seed.revision && entry!==store.seed.executable_block)throw Error('Projected executable κ mismatch');
  const members=store.readRevision(revision).members;
  const runModel=members.run.model,accessModel=members['access-control'].model,wasm=members.run.wasm;
  if(verifiedBinding?.runModel!==runModel || verifiedBinding.accessModel!==accessModel || verifiedBinding.wasm!==wasm){
    if(!renderServer(docs.run,suite.policy).equals(bytes))
      throw Error('Run executable differs from selected models and policy');
    verifiedBinding={runModel,accessModel,wasm};
  }
  const module=await compileSequence(entry,bytes,k=>store.blocks.get(k));
  let listens=0;
  const dispatch=await open(module,{http:{listen(){
    enforce(suite.policy,'http.listen','host');listens++;
  }}});
  if(listens!==1 || typeof dispatch.exports.dispatch!=='function')throw Error('Invalid Run ABI');
  const authorize=dispatch.exports.authorize_public_read;
  if(typeof authorize!=='function')throw Error('Missing Run public read decision');
  function publicBlockAllowed(address){
    const probe=address==='bafkqaaa';
    const deadline=probe?0:store.coveringDeadline(address);
    return authorize(Number(probe),BigInt(deadline),BigInt(Date.now()))===1;
  }
  const changeProgram = dispatch.exports.authorize_change;
  if (typeof changeProgram !== 'function') throw Error('Missing Run change decision');
  const grants = docs.run.app.fields.find(field => field.name === 'grant').values;
  function changeAllowed(grant, matches) {
    return changeProgram(grants.indexOf(grant), Number(matches)) === 1;
  }
  const context={revision,docs,suite,dispatch,changeAllowed,publicBlockAllowed,verification:blockVerification(dispatch),publisher,federation,executableAddress:entry,wasm_sha256:sha(bytes)};
  const manager=docs.client.specification.managementConsole;
  const origins=manager?.hostedApi?.origins??[];
  if(origins.some(o=>!o.startsWith('https://') || new URL(o).origin!==o))throw Error('Invalid Manager origin');
  const operations=docs['access-control'].specification.managerOperations??[];
  const worker=releaseWorker({store,current:revision,revision,context});
async function handle(req,res){
  const expectedOrigin=publicOrigin??('http://'+allowedHost);
  const origin=req.headers.origin;
  const detached=!!publicOrigin && req.url==='/mcp' && !!origin && origin!==expectedOrigin && !origins.includes(origin) && !!context.docs['access-control'].specification.publicManagerOperations;
  const mirror=publicOrigin && req.url==='/mcp' && (origins.includes(origin)||detached);
  if(req.headers.host!==new URL(expectedOrigin).host || origin && origin!==expectedOrigin && !mirror){json(res,403,'Origin refused');return;}
  if(mirror){
    res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Origin',origin);
    if(req.headers.authorization||req.headers.cookie){json(res,403,'Browser credentials refused');return;}
    if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type, MCP-Protocol-Version'});res.end();return;}
  }
  let grant=credential(req,token)?'operator':
    federation.self && credential(req,process.env.CONTAINERS_FEDERATION_TOKEN)?'federation':
    req.headers.authorization?'none':publicOrigin?'public':local?'reader':'none';
  if(grant==='none'){json(res,401,'Credential required');return;}
  const current=revision;
  const {suite,docs,dispatch}=context;
  const run=docs.run;
  function mayRelease(address){
    const active=live();
    return context.publicBlockAllowed(address) && (active===context || active.publicBlockAllowed(address));
  }
  function authorizeChange(grant, base) {
    const matches = store.matchesHead(base);
    const active = live();
    if (!context.changeAllowed(grant, matches) || (active !== context && !active.changeAllowed(grant, matches)))
      throw new AccessRefused(matches ? 'Operation refused by selected change policy' : 'Stale base revision');
  }
  const request={store,resolver,retention,mayRelease,authorizeChange,current,revision:current,running,status,context,activePolicy:()=>live().suite.policy};
  if(publicOrigin && (req.url.startsWith('/ipfs/') || req.url.startsWith('/ipni/v1/ad/'))){
    const readPublicBlock=address=>{
      const act=decide('readblock','public',run,dispatch);
      return invoke('readblock',act,'public',{...request,owner:'object-space-resolver',args:{address}});
    };
    if(await publisher.media(req,res,{...request,readPublicBlock}))return;
  }
  if(req.method==='GET' && req.url==='/management' && docs.client.specification.managementConsole) {
    if(!local && !publicOrigin){json(res,403,'HTTPS or loopback required');return;}
    res.setHeader('referrer-policy','no-referrer');res.setHeader('x-frame-options','DENY');
    res.setHeader('x-content-type-options','nosniff');
    json(res,200,managerDocument(docs['release-authority'].specification.namespacePolicy,manager,publishedCatalog(store,releaseCatalog(docs['uor-containers'].specification,docs['release-authority'].specification)),managerReview(store,docs['release-authority'].specification.namespacePolicy.namespace,revision),true),'text/html; charset=utf-8');return;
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
  const send=(result,release)=>json(res,200,{jsonrpc:'2.0',id:q.id,result},'application/json',release);
  const err=(code,message,data)=>json(res,200,{jsonrpc:'2.0',id:q.id,error:{code,message,...(data?{data}:{})}});
  const target=q.params?._meta?.['uor/namespace'];
  if(target!==undefined){
    const selected=q.method==='tools/call'&&q.params.name==='resolve_namespace'?q.params.arguments?.namespace:docs['release-authority'].specification.namespacePolicy.namespace;
    if(typeof target!=='string'||target!==selected){err(-32602,'Namespace target mismatch');return;}
  }
  if(detached && (q.method!=='tools/call'||!context.docs['access-control'].specification.publicManagerOperations.includes(q.params?.name)||
     target!==docs['release-authority'].specification.namespacePolicy.namespace||
     (q.params.name==='begin_release_signing'&&q.params.arguments?.role!=='approval'))){err(-32003,'Operation unavailable on public Manager transport');return;}
  if(grant==='public' && q.params?.name==='begin_release_signing' && q.params?.arguments?.role!=='approval'){
    err(-32003,'Public signing sessions require maintainer approval purpose');return;
  }
  let route=({'initialize':'initialize','ping':'ping','tools/list':'list'})[q.method]??(q.method==='tools/call'?suite.tools[q.params?.name]?.route:undefined);
  if(route==='workspace' && current!==running.revision)route='advanced';
  if(grant==='public' && route==='lifecycle' && operations.includes(q.params?.name))grant='participant';
  const observation=q.method==='tools/call'?beginTrace(request,q.params?.name,grant,
    q.params?._meta?.traceparent??req.headers.traceparent):undefined;
  const act=observedSync(observation,'run.dispatch',()=>decide(route??'unknown',grant,run,dispatch));
  if(act==='refuse'){err(route?-32003:-32601,route?'Operation refused':'Unknown method or tool',observation?.finish(false));return;}
  if(['hello','pong','catalog'].includes(act)){
    try{enforce(suite.policy,q.method,grant);}catch(e){if(!(e instanceof AccessRefused))throw e;err(-32003,e.message);return;}
  }
  if(act==='hello'){const v=q.params?.protocolVersion;send({protocolVersion:versions.includes(v)?v:versions[0],serverInfo:{name:'uor/containers',version:'draft'},capabilities:{tools:{}}});return;}
  if(act==='pong'){send({});return;}
  if(act==='catalog'){
    const tools=Object.entries(suite.tools).filter(([name,tool])=>grant!=='public' || (tool.route==='lifecycle' && operations.includes(name) || decide(tool.route,grant,run,dispatch)!=='refuse')).map(([name,{description,inputSchema,outputSchema}])=>({
      name,description,inputSchema,...(outputSchema && req.headers['mcp-protocol-version']!=='2025-03-26'?{outputSchema}:{})
    }));
    send({tools});return;
  }
  const tool=suite.tools[q.params.name];
  const a=Object.hasOwn(q.params,'arguments')?q.params.arguments:{};
  try{requireValid(tool.checkInput,a);}catch(e){err(-32602,e.message,observation?.finish(false));return;}
  try{
    const inspect=['workspace','advanced','prism','specification','export','executable'].includes(route);
    const revision=a.revision??(inspect?store.head():current);
    const value=await invoke(route,act,grant,{...request,observation,revision,args:a,owner:tool.owner,operationName:q.params.name});
    if(tool.checkOutput) requireValid(tool.checkOutput,value);
    const result=data=>({structuredContent:data,content:[{type:'text',text:JSON.stringify(data)}]});
    const release=grant==='public' && route==='readblock' && value.outcome==='use' ? ()=>mayRelease(a.address) : undefined;
    if(!send({...observation?.finish(true,value),...result(value)},release))
      send(result({address:a.address,outcome:'unavailable'}));
  }catch(e){send({...observation?.finish(false),isError:true,content:[{type:'text',text:e.message}]});}
}

  return {context,async handle(req,res){
    try{await handle(req,res);}
    catch(error){if(!(error instanceof AccessRefused))throw error;json(res,403,'Operation refused');}
  },resume(){worker.resume();retention.resume();publisher.resume();},stop(){worker.stop();retention.stop();publisher.stop();}};
}
