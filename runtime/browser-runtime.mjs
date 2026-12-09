// Each tab owns an API instance. Serving model-selected WASM starts its in-browser HTTP listener.
let handle,ready;
const te=new TextEncoder(),td=new TextDecoder();
const binary=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const sha=async b=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b)));
const data=o=>te.encode(JSON.stringify(o));
async function unpack(s){return new Response(new Blob([binary(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();}
async function boot(seed){
 const b=seed.browser,model=b.app;
 const codec=blockCodec,verifier=reviewVerifier;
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
  for(const [k,v] of Object.entries(args)){const rule=schema.properties[k];if(!rule||typeof v!==rule.type||(rule.enum&&!rule.enum.includes(v))||(rule.minLength&&v.length<rule.minLength)||(rule.maxLength&&v.length>rule.maxLength)||(rule.pattern&&!new RegExp(rule.pattern).test(v)))throw Error('Invalid '+k);}
  if(args.revision&&args.revision!==b.revision)throw Error('Revision unavailable in this browser');
  if(op.name!=='resolve_namespace'&&args.namespace&&args.namespace!==seed.namespace)throw Error('Unknown namespace');
 };
 const readDirectory=checkedPacket;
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
 const resolveView=namespaceView;
 const fetched=new Map();
 async function readRaw(k,scope){
  if(Object.hasOwn(b.blocks,k)){
   const raw=new Blob([binary(b.blocks[k])]).stream().pipeThrough(new DecompressionStream('gzip'));
   return new Uint8Array(await new Response(raw).arrayBuffer());
  }
  if(fetched.has(k))return fetched.get(k);
  if(scope!=='public')throw Error('Block unavailable in local browser store');
  const hash=Uint8Array.from(k.slice(7).match(/../g),v=>parseInt(v,16));
  const cid=codec.CID.createV1(codec.code,codec.digest(0x1e,hash));
  for(const gateway of b.policy.distribution.gateways??[]){
   try{
    const origin=new URL(gateway.origin);
    if(origin.origin!==gateway.origin||origin.protocol!=='https:'||!gateway.operator)continue;
    const reply=await fetch(origin.origin+'/ipfs/'+cid+'?format=raw',{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{accept:'application/vnd.ipld.raw'},signal:AbortSignal.timeout(10000)});
    if(!reply.ok||reply.headers.get('content-type')?.split(';')[0]!=='application/vnd.ipld.raw')continue;
    const reader=reply.body.getReader(),chunks=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262272){await reader.cancel();throw Error('Oversize block');}chunks.push(value);}
    const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());
    if('blake3:'+hex(codec.blake3(bytes))!==k)continue;
    if(fetched.size<256)fetched.set(k,bytes);
    return bytes;
   }catch{}
  }
  throw Error('No configured gateway supplied the requested κ');
 }
 const inspect=args=>resolveView(codec,k=>readRaw(k,args.scope??'local'),args,d=>sha(data(sorted(d))));

 const pinned={namespace:seed.namespace,address:b.revisionKappa};
 const clientModel=(await inspect({...pinned,name:'client'})).document;
 const authority=(await inspect({...pinned,name:'release-authority'})).document.specification.namespacePolicy;
 if(await sha(data(sorted(authority)))!==await sha(data(sorted(b.policy))))throw Error('Signing policy differs from revision');
 const manager=clientModel.specification.managementConsole,workflow=manager.signingWorkflow;
 const configured=manager.hostedApi?.endpoint??null;
 if(configured!==(seed.endpoint??null))throw Error('Signing participant differs from revision');
 const native=seed.servedByApi===true && seed.managementOrigin===self.location.origin && seed.managementOrigin!=='null';
 const peer=native?new URL(workflow.transport,seed.managementOrigin).href:configured&&new URL(configured).origin===self.location.origin?new URL(manager.hostedApi.browserTransport,configured).href:null;
 const verified=new Map(),sessions=new Set();
 async function participant(name,args={}){
  if(!peer)throw Error('The namespace has no public signing participant bound');
  const url=new URL(peer);
  if((url.protocol!=='https:'&&!(native&&url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)))||url.href!==url.origin+(native?workflow.transport:manager.hostedApi.browserTransport))throw Error('Invalid namespace participant');
  const res=await fetch(url,{method:'POST',credentials:'same-origin',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(45000),headers:{'Content-Type':'application/json','MCP-Protocol-Version':'2025-11-25'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args,_meta:{'uor/namespace':seed.namespace}}})});
  if(!res.ok)throw Error('Namespace participant returned HTTP '+res.status);
  const reply=await res.json();if(reply.error||reply.result?.isError)throw Error(reply.error?.message??reply.result?.content?.[0]?.text??'Operation refused');
  if(!reply.result?.structuredContent)throw Error('Missing namespace receipt');
  return reply.result.structuredContent;
 }
 async function identity(){
  if(!peer)return {...seed.identity,namespace:seed.namespace,source:'snapshot'};
  const current=await participant('get_namespace_identity');
  if(current.namespace!==seed.namespace||current.principal!==seed.principal)throw Error('Participant identity differs from the namespace');
  return current;
 }
 async function liveStatus(args){
  if(!peer)return verified.get(args.proposal)??state.get(args.proposal)??Promise.reject(Error('Unknown proposal'));
  const live=await participant(workflow.evidence,{proposal:args.proposal,includeSigningEvidence:true});
  if(live.namespace!==seed.namespace||live.proposal!==args.proposal)throw Error('Foreign proposal');
  if(!live.signingEvidence){verified.delete(args.proposal);return {...live,signable:false};}
  const packet=readDirectory(authority,{releaseAuthority:{channels:seed.catalog.channels.map(c=>c.name)}},live.signingEvidence,
    {address,bytes:data,policyAddress:address(te.encode(JSON.stringify(b.policy,null,2)+'\n')),check:(bundle,message)=>verifier.check(bundle,message,{})});
  for(const field of ['proposal','namespace','release','policy','reviewKappa','revision','channel','expectedPredecessor']){
    if(packet[field]!==live[field])throw Error('Namespace status differs from verified evidence');
  }
  if(live.transition){
    const id=await identity(),entry=live.signingEvidence;
    const wanted=releaseTransition(entry.key,entry.proposal,address(data(entry.bundle)),id.principal,id.head);
    if(!id.head||address(data(wanted))!==address(data(live.transition)))throw Error('Unbound release signing statement');
  }
  verified.set(args.proposal,packet);
  return {...packet,state:live.state,approver:live.approver,publication:live.publication,pendingReason:live.pendingReason,
    submission:live.submission,transition:live.transition,locallyResolved:true,signable:live.state==='proposed'&&!!live.transition,evidenceSource:'namespace'};
 }
 async function begin(name,args){
  const id=await identity();
  if(name==='begin_release_signing'){
   if(args.role!=='approval'||!id.head)throw Error('An enrolled maintainer identity is required');
   if(!(await liveStatus({proposal:args.proposal})).signable)throw Error('Verified signed proposal required');
  }else if(args.change!==seed.change||args.role!=='possession'||id.head)throw Error('Invalid first enrollment');
  if(![workflow.approval,workflow.enrollment].includes(name))throw Error('Unknown signing purpose');
  const offered=name===workflow.approval?await liveStatus({proposal:args.proposal}):null;
  const challenge=await participant(name,args);
  if(offered){
    const v=challenge.transition;
    if(!v||v.type!==workflow.purpose||v.principal!==id.principal||v.bindingHead!==id.head||
      address(data(v))!==address(data(offered.transition))||v.proposal!==offered.proposal||v.release!==offered.release||
      v.policy!==offered.policy||v.namespace!==seed.namespace||v.channel!==offered.channel||v.expectedPredecessor!==offered.expectedPredecessor)
      throw Error('Namespace signing statement differs from the review');
  }
  const provider=new URL(challenge.verificationUri);
  if(provider.protocol!=='https:'||provider.origin!=='https://oauth2.sigstore.dev'||provider.username||provider.password||
    typeof challenge.userCode!=='string'||!challenge.userCode||typeof challenge.session!=='string'||!challenge.session||
    !Number.isFinite(challenge.interval)||challenge.interval<1)throw Error('Invalid signing challenge');
  sessions.add(challenge.session);return challenge;
 }
 async function finish(args){
  if(!sessions.has(args.session))throw Error('Unknown browser signing session');
  const result=await participant(workflow.completion,args);
  if(result.state==='complete')sessions.delete(args.session);
  return result;
 }

 const channelObservations=new Map();
 async function jsonFile(url,max){
  const res=await fetch(url,{credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
  if(!res.ok){await res.body?.cancel();throw Error('Unavailable release document');}
  const r=res.body.getReader(),parts=[];let size=0;
  for(;;){const {done,value}=await r.read();if(done)break;size+=value.length;if(size>max){await r.cancel();throw Error('Oversize release document');}parts.push(value);}
  const raw=new Uint8Array(await new Blob(parts).arrayBuffer());
  return {raw,value:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))};
 }
 async function readChannel(channel,name){
  const key=codec.CID.parse(name);
  if(key.version!==1||key.code!==0x72||key.toString()!==name)throw Error('Invalid release channel name');
  const sources=authority.distribution.gateways??[],observations=await Promise.allSettled(sources.map(async g=>{
   const origin=new URL(g.origin);if(origin.protocol!=='https:'||origin.origin!==g.origin||!g.operator)throw Error('Invalid release gateway');
   const base=origin.origin+'/ipns/'+name+'/';
   const evidence=await jsonFile(base+'promotion.json',2*1024*1024),e=evidence.value,v=e.promotion;
   verifyTransition(authority,address(te.encode(JSON.stringify(b.policy,null,2)+'\n')),channel,e,{address,bytes:data,check:verifier.check});
   const retained=channelObservations.get(channel)?.promotion??authority.releaseAuthority.promotion.checkpoint?.[channel]??null;
   const observed=address(evidence.raw);
   let ancestor=v.expectedPredecessor;
   const seen=new Set([observed]);
   while(observed!==retained&&ancestor!==retained){
     if(!ancestor||seen.has(ancestor)||seen.size>1024)throw Error('Unresolved channel ancestry');
     seen.add(ancestor);
     const chunks=[];let size=0,link=ancestor;
     while(link){
       const raw=await readRaw(link,'public');
       if('blake3:'+hex(codec.blake3(raw))!==link)throw Error('Incorrect predecessor block');
       const block=codec.decode(raw);size+=block.data.length;
       if(size>2*1024*1024||!block.data.length)throw Error('Invalid predecessor evidence size');
       chunks.push(block.data);link=block.next?'blake3:'+hex(block.next.multihash.digest):null;
     }
     const wire=new Uint8Array(await new Blob(chunks).arrayBuffer());
     if(address(wire)!==ancestor)throw Error('Noncanonical predecessor evidence');
     const parent=JSON.parse(td.decode(wire));
     const validated=verifyTransition(authority,address(te.encode(JSON.stringify(b.policy,null,2)+'\n')),channel,parent,{address,bytes:data,check:verifier.check});
     ancestor=validated.expectedPredecessor;
   }
   const manifest=await jsonFile(base+'release.json',1024*1024);
   if(address(manifest.raw)!==v.release||manifest.value.namespace!==seed.namespace||manifest.value.revision!==e.proposal.revision||manifest.value.type!=='uor.release.manifest.v1')throw Error('Invalid release manifest');
   const artifacts=manifest.value.artifacts.map(a=>{if(typeof a.name!=='string'||codec.CID.parse(a.cid).toString()!==a.cid)throw Error('Invalid release artifact');return {name:a.name,cid:a.cid};});
   return {promotion:address(evidence.raw),release:v.release,artifacts,g};
  }));
  const groups=new Map();
  for(const obs of observations){
   if(obs.status!=='fulfilled')continue;
   const {promotion,release,artifacts,g}=obs.value;const witnessed=groups.get(promotion)??[];
   if(!witnessed.some(o=>o.operator===g.operator||o.origin===g.origin))witnessed.push(g);
   groups.set(promotion,witnessed);

  }
  const quorum=[...groups].filter(([,gateways])=>gateways.length>=2);
  if(quorum.length!==1)return false;
  const [promotion,gateways]=quorum[0];
  const retained=channelObservations.get(channel)?.promotion;
  if([...groups.keys()].some(head=>head!==promotion&&head!==retained))return false;
  const winner=observations.find(o=>o.status==='fulfilled'&&o.value.promotion===promotion).value;
  channelObservations.set(channel,{promotion,release:winner.release,artifacts:winner.artifacts,gateways,channelName:name});
  return true;
 }
 async function channels(){
  const catalog={namespace:seed.namespace,channels:seed.catalog.channels.map(c=>({name:c.name,head:null})),releases:[]};
  await Promise.all(catalog.channels.map(async c=>{
   const name=authority.distribution.channelNames?.[c.name];if(!name)return;
   let observed=false;try{observed=await readChannel(c.name,name);}catch{}
   const record=channelObservations.get(c.name);
   if(!record){c.observation='Awaiting verified IPNS promotion';return;}
   c.head=record.promotion;c.observation=observed?'Verified principal-signed release':'Last verified head; current gateway confirmation unavailable';
   if(!catalog.releases.some(r=>r.promotion===record.promotion))catalog.releases.push(record);
  }));
  return catalog;
 }

 const api={
  prepare_identity_change:async args=>{
   const id=await identity();
   if(id.head||args.namespace!==seed.namespace||args.action!=='enroll'||args.issuer!==id.bootstrap.issuer||args.subject!==id.bootstrap.subject)throw Error('Invalid first enrollment');
   const r=await participant('prepare_identity_change',args);if(r.change!==seed.change)throw Error('Enrollment statement differs');return r;
  },
  begin_identity_signing:args=>begin('begin_identity_signing',args),
  begin_release_signing:args=>begin('begin_release_signing',args),
  finish_release_signing:finish,
  resolve_namespace:args=>{if(args.scope==='federated')throw Error('Private federation transport is unavailable in this browser');return inspect(args);},
  get_executable:()=>b.executable,
  get_specification:()=>({revision:b.revision,content:spec,media_type:'text/markdown',release:'pending'}),
  get_namespace_identity:async args=>{
   if(!args.principal||args.principal===seed.principal)return identity();
   const model=(await inspect({...pinned,name:'namespace-identity'})).document;
   const entry=model.specification.participantRegistry.principals.find(p=>p.principal===args.principal);
   if(!entry||entry.role!=='requester'||entry.genesis?.namespace!==seed.namespace||address(data(sorted(entry.genesis)))!==entry.principal)throw Error('Unknown registered participant');
   return {...entry,namespace:seed.namespace,source:'namespace-identity'};
  },
  list_release_proposals:async()=>peer?participant('list_release_proposals',{namespace:seed.namespace}):({proposals:[...state.values()],catalog:await channels(),discoveryConfigured:!!b.policy.distribution.proposalName,source:'browser-preview'}),
  get_release_status:liveStatus,
  discover_release_proposals:async()=>{
   verified.clear();const directory=await discover();
   for(const p of directory.proposals)verified.set(p.proposal,p);
   return directory;
  },
  get_prism:async args=>{
   if(!Object.hasOwn(b.members,args.name))throw Error('Unknown Prism');
   const {document}=await inspect({namespace:seed.namespace,address:b.revisionKappa,name:args.name});
   return {revision:b.revision,document};
  },
  get_workspace:()=>({revision:b.revision,revisionRequester:b.revisionRequester,address:b.revisionKappa,root:'uor-containers',components:Object.keys(b.members).filter(n=>n!=='uor-containers'),members:b.members,release:'pending',releaseCatalog:seed.catalog,
    running:{revision:b.revision,wasm_sha256:b.executable.sha256},activation:{state:'active',accepted:b.revision,serving:{revision:b.revision,executable:b.executable.address}},
    api:{revision:b.revision,wasm_sha256:b.executable.sha256,implementation:'browser',operations:[...tools.keys()]}})
 };
 async function rpc(q){
  const result=v=>({jsonrpc:'2.0',id:q.id,result:v}),error=(code,message)=>({jsonrpc:'2.0',id:q?.id??null,error:{code,message}});
  if(!q||q.jsonrpc!=='2.0'||typeof q.method!=='string')return error(-32600,'Invalid request');
  const target=q.params?._meta?.['uor/namespace'];
  if(target!==undefined&&target!==(q.method==='tools/call'&&q.params.name==='resolve_namespace'?q.params.arguments?.namespace:seed.namespace))return error(-32602,'Namespace target mismatch');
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
