// Each tab owns an API instance. Serving model-selected WASM starts its in-browser HTTP listener.
let handle,ready;
const te=new TextEncoder(),td=new TextDecoder();
const binary=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const sha=async b=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b)));
const data=o=>te.encode(JSON.stringify(o));
async function unpack(s){return new Response(new Blob([binary(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();}
async function mod(source){
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
 try{return await import(url);}finally{URL.revokeObjectURL(url);}
}
async function boot(seed){
 const b=seed.browser,model=b.app;
 const codec=await mod(await unpack(b.codec));
 const verifier=(await mod((await unpack(b.verifier))+'\nexport default reviewVerifier;')).default;
 function address(bytes){
  let end=bytes.length,next;
  do{const start=Math.max(0,end-262144);const block=codec.encode(next?{data:bytes.subarray(start,end),next}:{data:bytes.subarray(start,end)});
   next=codec.CID.createV1(codec.code,codec.digest(0x1e,codec.blake3(block)));end=start;
  }while(end);return 'blake3:'+hex(next.multihash.digest);
 }
 const wasm=binary(b.executable.base64);
 if(await sha(wasm)!==b.executable.sha256||address(wasm)!==b.executable.address)throw Error('Projected executable differs from its revision');
 let started=0;
 const {instance}=await WebAssembly.instantiate(wasm,{http:{listen(){started++;}}});
 if(started!==1||typeof instance.exports.dispatch!=='function')throw Error('Invalid browser Run ABI');
 const state=new Map(seed.proposals.map(p=>[p.proposal,{...p,discovered:false,locallyResolved:false}]));
 const tools=new Map(b.operations.map(op=>[op.name,op]));
 const judge=(route,grant)=>model.outcomes[instance.exports.dispatch(...model.fields.map(f=>f.values.indexOf(f.name==='route'?route:grant)))];
 const sorted=o=>Array.isArray(o)?o.map(sorted):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).sort().map(k=>[k,sorted(o[k])])):o;
 const spec=await unpack(b.specification);
 const validate=(op,args)=>{
  if(!args||typeof args!=='object'||Array.isArray(args))throw Error('Expected operation arguments');
  const schema=op.inputSchema;
  if((schema.required??[]).some(k=>!Object.hasOwn(args,k)))throw Error('Required argument missing');
  for(const [k,v] of Object.entries(args)){const rule=schema.properties[k];if(!rule||typeof v!==rule.type||(rule.pattern&&!new RegExp(rule.pattern).test(v)))throw Error('Invalid '+k);}
  if(args.revision&&args.revision!==b.revision)throw Error('Revision unavailable in this browser');
  if(args.namespace&&args.namespace!==seed.namespace)throw Error('Unknown namespace');
 };
 const readDirectory=(await mod(b.evidence)).checkedPacket;
 async function discover(){
  const name=b.policy.distribution.proposalName;if(!name)throw Error('Namespace proposal discovery has no IPNS name bound');
  const cid=codec.CID.parse(name);
  if(cid.version!==1||cid.code!==0x72||cid.toString()!==name)throw Error('Invalid namespace proposal name');
  const seen=new Map(),origins=new Set();
  for(const g of b.policy.distribution.gateways??[]){
   if(!g.operator||typeof g.origin!=='string'||!g.origin.startsWith('https://')||new URL(g.origin).origin!==g.origin||origins.has(g.origin))continue;
   origins.add(g.origin);
   try{
    const res=await fetch(g.origin+'/ipns/'+name+'/proposals.json',{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});if(!res.ok)continue;
    const reader=res.body.getReader(),chunks=[];let size=0;
    for(;;){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>8*1024*1024){await reader.cancel();throw Error('Proposal index too large');}chunks.push(part.value);}
    const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer()),root=address(bytes);
    if(!seen.has(root))seen.set(root,new Map());const witnesses=seen.get(root);witnesses.set(g.operator,g);if(witnesses.size<2)continue;
    const directory=JSON.parse(td.decode(bytes));if(directory.type!=='uor.proposal.directory.v1'||directory.namespace!==seed.namespace||!Array.isArray(directory.entries))throw Error('Foreign proposal index');
    const proposals=directory.entries.map(e=>readDirectory(b.policy,{releaseAuthority:{channels:seed.catalog.channels.map(c=>c.name)}},e,{address,bytes:data,policyAddress:address(te.encode(JSON.stringify(b.policy,null,2)+'\n')),check:(bundle,bytes)=>verifier.check(bundle,bytes,{})}));
    if(new Set(proposals.map(p=>p.proposal)).size!==proposals.length)throw Error('Duplicate proposal');
    return {namespace:seed.namespace,source:'ipns',name,indexKappa:root,gateways:[...witnesses.values()],proposals};
   }catch{}
  }throw Error('No verified proposal index from two independent gateways');
 }
 const api={
  get_executable:()=>b.executable,
  get_specification:()=>({revision:b.revision,content:spec,media_type:'text/markdown',release:'pending'}),
  get_namespace_identity:()=>({namespace:seed.namespace,principal:seed.principal,bootstrap:seed.identity.bootstrap,bindings:[],head:null,source:'bootstrap-preview'}),
  list_release_proposals:()=>({proposals:[...state.values()],catalog:seed.catalog,discoveryConfigured:!!b.policy.distribution.proposalName,source:'browser-preview'}),
  get_release_status:args=>{const p=state.get(args.proposal);if(!p)throw Error('Unknown proposal');return p;},
  discover_release_proposals:discover,
  get_prism:async args=>{
   if(!Object.hasOwn(b.members,args.name))throw Error('Unknown Prism');
   const url=new URL('prisms/'+encodeURIComponent(args.name)+'.json',seed.projectionBase);
   const response=await fetch(url,{credentials:'omit',redirect:'error'});if(!response.ok)throw Error('Prism projection unavailable');
   const document=await response.json();if(await sha(data(sorted(document)))!==b.members[args.name].model)throw Error('Prism differs from the selected revision');
   return {revision:b.revision,document};
  },
  get_workspace:()=>({revision:b.revision,address:b.revisionKappa,root:'uor-containers',components:Object.keys(b.members).filter(n=>n!=='uor-containers'),members:b.members,release:'pending',releaseCatalog:seed.catalog,
    running:{revision:b.revision,wasm_sha256:b.executable.sha256},activation:{state:'active',accepted:b.revision,serving:{revision:b.revision,executable:b.executable.address}},
    api:{revision:b.revision,wasm_sha256:b.executable.sha256,implementation:'browser',operations:[...tools.keys()]}})
 };
 async function rpc(q){
  const result=v=>({jsonrpc:'2.0',id:q.id,result:v}),error=(code,message)=>({jsonrpc:'2.0',id:q?.id??null,error:{code,message}});
  if(!q||q.jsonrpc!=='2.0'||typeof q.method!=='string')return error(-32600,'Invalid request');
  if(q.method==='initialize'&&judge('initialize','reader')==='hello')return result({protocolVersion:'2025-11-25',serverInfo:{name:'uor/containers',version:b.revision},capabilities:{tools:{}}});
  if(q.method==='tools/list'&&judge('list','reader')==='catalog')return result({tools:[...tools.values()].map(({name,description,inputSchema})=>({name,description,inputSchema}))});
  if(q.method!=='tools/call')return error(-32601,'Unknown method');
  const op=tools.get(q.params?.name);if(!op||judge(op.route,op.grant)!==op.action||!Object.hasOwn(api,op.name))return error(-32003,'Operation unavailable to this browser session');
  try{const args=q.params.arguments??{};validate(op,args);const value=await api[op.name](args);return result({structuredContent:value,content:[{type:'text',text:JSON.stringify(value)}]});}catch(e){return result({isError:true,content:[{type:'text',text:e.message}]});}
 }
 handle=async req=>{if(req.method!=='POST')return new Response(null,{status:405});return Response.json(await rpc(await req.json()));};
 return {revision:b.revision,executable:b.executable.address};
}
self.onmessage=async({data:q,ports})=>{
 const port=ports[0];if(!port)return;
 try{
  if(q.boot){ready??=boot(q.boot);port.postMessage({value:await ready});}
  else{await ready;if(!handle)throw Error('API is not running');const response=await handle(new Request('https://browser.invalid/mcp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(q)}));port.postMessage({value:await response.json()});}
 }catch(e){port.postMessage({error:e.message});}finally{port.close();}
};
