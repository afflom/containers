import {signingTransport} from './signing-reconcile.mjs';
import {importBindings} from './identities.mjs';
import {releaseTransition,verifyTransition} from './principal-evidence.mjs';
import {readFileSync} from 'node:fs';
import {sorted,id} from './store.mjs';
import {verifyClosure} from './revision-closure.mjs';
import {resolveBlock} from './block-run.mjs';
import {principalAddress,localParticipant} from './participant-identity.mjs';
import {checkReview} from './proposal-evidence.mjs';
import {channelTarget,publishChannel} from './release-channel.mjs';
import {browserBinding} from './browser-binding.mjs';
import {checkedPacket as verifyPacket} from './proposal-evidence.mjs';
import {reviewOf} from './proposal-review.mjs';
import {publishDirectory,resolveDirectory,routingProfile} from './proposal-directory.mjs';
import {enrollmentProjection,managerDocument} from './enrollment.mjs';
import {identityState,identityTask,acceptIdentity,resolveApprover,identityEvidence} from './identities.mjs';
import {randomBytes,createHash} from 'node:crypto';
import {sequenceRoot,blockLink} from './blocks.mjs';
import {projection} from './projection.mjs';
import {prepareProposal,releaseCatalog} from './releases.mjs';
import {addReleaseImage,releaseBytes} from './candidate-image.mjs';
import sigstore from './vendor/release-sigstore.cjs';
import unixfs from './vendor/release-ipfs.cjs';

const digest=b=>createHash('sha256').update(b).digest('hex');
const bytes=o=>Buffer.from(JSON.stringify(o));
const address=b=>sequenceRoot(b);
const asFile=f=>Buffer.from(f.content,f.encoding==='base64'?'base64':'utf8');
const sessions=new Map();
const locks=new Map(),deploymentStatus=new Map();
const oidc='https://oauth2.sigstore.dev/auth';
function save(store,b){return sequenceRoot(b,store.blocks.keep);}
function read(store,k,max=96*1024*1024) {
  const chunks=[];let size=0;
  while(k){const block=store.blocks.get(k);if(!block || (size+=block.data.length)>max)throw Error('Invalid release closure');chunks.push(block.data);k=block.next;}
  return Buffer.concat(chunks);
}
function load(store,k){return JSON.parse(read(store,k,256*1024));}
function record(store,kind,key){const k=store.releaseRecords.get(kind,key);return k?load(store,k):null;}
function write(store,kind,key,data){const k=save(store,bytes(data));return store.releaseRecords.put(kind,key,k);}
function policyAt(store,revision) {
  const root=store.part(revision,'uor-containers','model').specification;
  const policy=store.part(revision,root.releaseAuthority.component,'model').specification.namespacePolicy;
  return {root,policy,policyBytes:Buffer.from(JSON.stringify(policy,null,2)+'\n')};
}
function requireCurrent(req) {if(req.store.head()!==req.current || req.revision!==req.current)throw Error('Select the active release policy');}
function chain(store,namespace,channel){
  const publications=[];const seen=new Set();let head=null;
  for(;;){const p=record(store,'successor',[namespace,channel,head]);if(!p)return {head,publications};
    if(seen.has(p.promotion))throw Error('Channel history cycle');seen.add(p.promotion);head=p.promotion;publications.push(p);}
}
export function publishedCatalog(store,catalog){
  if(!store.releaseRecords)return catalog;
  const unique=new Map();
  for(const c of catalog.channels){
    const {head,publications}=chain(store,catalog.namespace,c.name);c.head=head;
    for(const p of publications)unique.set(p.promotion,{promotion:p.promotion,release:p.release,channelBinding:p.channelBinding,artifacts:p.artifacts.map(({name,cid})=>({name,cid})),gateways:p.gateways});
  }
  return {...catalog,releases:[...unique.values()]};
}
function releaseParts(store,revision,{root,policy,policyBytes}){
  const files=projection(store,revision).files;
  // A release cannot contain its own future proposal. Render its immutable console from revision inputs.
  const management=store.part(revision,'client','model').specification.managementConsole;
  const authority=store.part(revision,root.releaseAuthority.component,'model').specification;
  const releaseConsole=managerDocument(policy,management,releaseCatalog(root,authority),{browser:browserBinding(store,revision)});
  const platform=store.part(revision,'run','model').specification.platform;
  const client=store.part(revision,'client','model').specification.binary;
  const boot=JSON.parse(files['distribution/client.json'].content);
  const header=files[boot.parts[0]];
  if(header.encoding!=='base64')throw Error('Missing verified native loader');
  const image=addReleaseImage({...files},revision,store,platform,{...client,launcher:header.content});
  return [['SPECIFICATION.md','text/markdown',asFile(files['SPECIFICATION.md'])],['policy.json','application/json',policyBytes],['console.html','text/html',Buffer.from(releaseConsole)],['manager-http.js','text/javascript',Buffer.from(management.browserHttp)],[image.manifest.name,'application/octet-stream',image.binary]];
}
export async function buildCandidate(req){
  requireCurrent(req);const {store,revision,args}=req;
  const {root,policy,policyBytes}=policyAt(store,revision);
  if(args.namespace!==policy.namespace||!root.releaseAuthority.channels.includes(args.channel))throw Error('Unknown namespace or channel');
  const artifacts=[];
  for(const [name,type,data] of releaseParts(store,revision,{root,policy,policyBytes})){
    const file=await unixfs.file(data);
    artifacts.push({name,mediaType:type,size:data.length,sha256:digest(data),cid:file.root.toString(),address:save(store,data)});
  }
  const requester=localParticipant(store,policy.namespace);
  const manifest={type:'uor.release.manifest.v1',requester,namespace:policy.namespace,revision:store.currentAddress(revision),artifacts};
  if(args.request){
    const history=chain(store,policy.namespace,args.channel);
    const previous=history.publications.at(-1);
    const baseline=previous?record(store,'candidate',previous.proposal)?.revision:null;
    if(previous&&!baseline)throw Error('Published predecessor revision unavailable for review');
    const review=reviewOf(store,revision,baseline,args.request,args.comparisonBase);
    review.baselineKappa=review.baseline?store.currentAddress(review.baseline):null;
    review.ancestry=[];
    if(!previous){
      for(let parent=store.readRevision(revision).base;parent&&parent!==review.baseline;){
        const ancestor=store.readRevision(parent);review.ancestry.push(save(store,bytes(ancestor)));parent=ancestor.base;
      }
    }
    review.requesterPrincipal=requester.principal;
    review.revisionRequester=store.readRevision(revision).requester??null;
    const reviewBytes=bytes(review);if(reviewBytes.length>4*1024*1024)throw Error('Review exceeds publication bound');
    manifest.review=save(store,reviewBytes);
    const file=await unixfs.file(reviewBytes);
    artifacts.push({name:'review.json',mediaType:'application/json',size:reviewBytes.length,sha256:digest(reviewBytes),cid:file.root.toString(),address:manifest.review});
  }
  const release=save(store,bytes(manifest)),policyRoot=address(policyBytes);
  const prepared=prepareProposal({...req,args:{...args,namespaceRoot:policyRoot,release,expectedPredecessor:chain(store,policy.namespace,args.channel).head}});
  write(store,'candidate',prepared.proposal,{proposal:prepared.proposal,revision,release,namespace:policy.namespace,channel:args.channel});
  if(args.sharePrepared)write(store,'shared-candidate',prepared.proposal,{proposal:prepared.proposal});
  return inspect(req,prepared.proposal);
}
function inspect(req,key){
  const {store}=req,info=record(store,'candidate',key);if(!info)throw Error('Unknown release proposal');
  const proposal=load(store,key),manifest=load(store,proposal.release);
  const promotion=record(store,'promotion',key),approval=record(store,'approval',key),proposer=record(store,'proposer',key);
  const publication=record(store,'successor',[proposal.namespace,proposal.channel,proposal.expectedPredecessor]);
  const policy=policyAt(store,store.head());
  const state=publication?.proposal===key?'published':publication?'conflict':address(policy.policyBytes)!==proposal.policy?'superseded':promotion?'signed':approval?'approved':proposer?'proposed':'prepared';
  return {...(manifest.review?{reviewKappa:manifest.review,review:JSON.parse(read(store,manifest.review,4*1024*1024))}:{}),proposal:key,namespace:proposal.namespace,channel:proposal.channel,revision:info.revision,release:proposal.release,expectedPredecessor:proposal.expectedPredecessor,policy:proposal.policy,artifacts:manifest.artifacts.map(({name,sha256,size,cid})=>({name,sha256,size,cid})),requester:manifest.requester??null,submission:store.releaseRecords.get('change-submission',key)??null,state,pendingReason:['approved','signed'].includes(state)?deploymentStatus.get(key)??null:null,publication:publication?.proposal===key?publication.channelBinding:null,proposer:proposer?.identity??null,approver:approval?.identity??null};
}
export function releaseStatus(req){
  const key=req.args.proposal;
  if(!req.store.releaseRecords.get('candidate',key))return incoming(req.store,key);
  const status=inspect(req,key);
  if(status.state==='proposed' && identityState(req).head)status.transition=approvalFor(req,key);
  if(req.args.includeSigningEvidence && status.proposer && status.reviewKappa && !['conflict','superseded'].includes(status.state))
    return {...status,signingEvidence:packet(req,key)};
  return status;
}
function current(req,key) {
  const info=inspect(req,key);
  if(['conflict','superseded'].includes(info.state))throw Error('Proposal superseded or channel predecessor changed');
  const {policy,policyBytes,root}=policyAt(req.store,req.store.head());
  if(!root.releaseAuthority.channels.includes(info.channel)||info.namespace!==policy.namespace||address(policyBytes)!==info.policy||load(req.store,key).namespaceRoot!==info.policy)throw Error('Governing namespace policy changed');
  if(info.state!=='published' && chain(req.store,info.namespace,info.channel).head!==info.expectedPredecessor)
    throw Error('Channel predecessor changed');
  return {info,policy};
}
const roleStatement=(proposal,role)=>bytes({proposal,type:role==='approval'?'uor.release.approve.v1':'uor.release.propose.v1'});
function approvalFor(req,key){
  const {policy,info}=current(req,key),id=identityState(req),proposer=record(req.store,'proposer',key);
  if(policy.releaseAuthority.promotion.authorization!=='principal-channel-transition/v2'||!id.head||!proposer||
     !policy.releaseAuthority.approval.eligibleMaintainers.some(m=>m.principal===id.principal))throw Error('An enrolled principal and a verified proposer are required');
  return releaseTransition(key,load(req.store,key),proposer.bundle,id.principal,id.head);
}
function verifyRole(req,policy,key,role,bundle){
  if(!['approval','proposer'].includes(role))throw Error('Unknown signature purpose');
  const payload=role==='approval'?bytes(approvalFor(req,key)):roleStatement(key,role);
  const credential=sigstore.check(bundle,payload,{});
  return role==='approval'?resolveApprover(req,policy,credential):credential;
}
export async function acceptBundle(req,bundle=req.args.bundle) {
  const {proposal,role}=req.args,{store}=req;
  const {info,policy}=current(req,proposal);
  if(role==='approval'&&!record(store,'proposer',proposal))throw Error('Proposer signature required');
  const identity=verifyRole(req,policy,proposal,role,bundle);
  const value={identity,bundle:save(store,bytes(bundle)),...(role==="approval"?{statement:approvalFor(req,proposal)}:{})};
  write(store,role,proposal,value);
  if(!req.submitting && role==='proposer' && info.reviewKappa && profileName(policy))void submitProposal({...req,args:{proposal}}).catch(()=>{});
  if(role==='approval' && info.state!=='published')void attemptDeployment(req).catch(e=>console.error('Release reconciliation failed:',e.message));
  return inspect(req,proposal);
}
async function form(endpoint,params) {
  const res=await fetch(oidc+endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),body:new URLSearchParams(params)});
  const v=await res.json();
  if(!res.ok && !v.error)throw Error('Identity issuer unavailable');
  return v;
}
export async function beginSigning(req) {
  const {role,change}=req.args,proposal=req.args.proposal;
  if(change)identityTask(req,change,role);
  if(!change && role==='approval' && !identityState(req).head)throw Error('Enroll the namespace maintainer before signing');
  const info=change?null:current(req,proposal).info;
  if(info && (role==='approval' && info.state!=='proposed' || role==='proposer' && info.state!=='prepared'))throw Error('Signature unavailable in this proposal state');
  for(const [key,s] of sessions)if(s.until<=Date.now())sessions.delete(key);
  if(sessions.size>=64)throw Error('Too many active signing sessions');
  const transition=!change&&role==="approval"?approvalFor(req,proposal):null;
  const verifier=randomBytes(32).toString('base64url');
  const challenge=createHash('sha256').update(verifier).digest('base64url');
  const d=await form('/device/code',{client_id:'sigstore',scope:'openid email',code_challenge:challenge,code_challenge_method:'S256'});
  if(d.error||!d.device_code||!d.user_code || new URL(d.verification_uri).origin!==new URL(oidc).origin)throw Error('Sigstore device authorization unavailable');
  const id=randomBytes(32).toString('base64url'),interval=Math.max(5,Number(d.interval)||5);
  sessions.set(id,{proposal,change,role,transition,verifier,code:d.device_code,until:Date.now()+Math.min(900,Number(d.expires_in)||600)*1000,next:0,interval,busy:false});
  const session=sessions.get(id);
  async function poll(){
    if(!sessions.has(id)||Date.now()>=session.until){sessions.delete(id);return;}
    try{await finishSigning({...req,args:{session:id}});}catch{}
    if(!session.result && !session.failure && sessions.has(id))setTimeout(poll,session.interval*1000).unref();
  }
  setTimeout(poll,interval*1000).unref();
  return {session:id,userCode:d.user_code,verificationUri:d.verification_uri,interval,...(transition?{transition}:{})};
}
export async function finishSigning(req){
  const s=sessions.get(req.args.session);
  if(!s||s.until<=Date.now())throw Error('Signing session expired');
  if(s.result)return s.result;
  if(s.failure)throw Error(s.failure);
  if(s.busy||Date.now()<s.next)return {state:'waiting',interval:s.interval};
  s.next=Date.now()+s.interval*1000;s.busy=true;
  try{
    const payload=s.change?identityTask(req,s.change,s.role).payload:s.transition?bytes(s.transition):roleStatement(s.proposal,s.role);
    if(s.transition&&!bytes(approvalFor(req,s.proposal)).equals(payload))throw Error('Signing transition changed');
    if(!s.change)current(req,s.proposal);
    const v=await form('/token',{client_id:'sigstore',grant_type:'urn:ietf:params:oauth:grant-type:device_code',device_code:s.code,code_verifier:s.verifier});
    if(v.error==='authorization_pending'||v.error==='slow_down'){if(v.error==='slow_down')s.interval+=5;return {state:'waiting',interval:s.interval};}

    if(v.error||!v.id_token)throw Error('Identity authorization failed');
    let bundle;try{bundle=await sigstore.sign(payload,v.id_token);}catch{throw Error('Keyless signature issuance failed');}
    const result=s.change?acceptIdentity(req,s.change,s.role,bundle):await acceptBundle({...req,args:{proposal:s.proposal,role:s.role}},bundle);
    return s.result={state:'complete',result};
  }catch(e){s.failure=e.message;throw e;}finally{s.busy=false;if(s.result||s.failure){delete s.verifier;delete s.code;}}
}
function workloadCredential(role){
  const name='CONTAINERS_'+role+'_OIDC_TOKEN';
  const path=process.env[name+'_FILE'];
  if(!path)return process.env[name];
  const token=readFileSync(path,'utf8').trim();
  if(!token || token.length>65536)throw Error('Workload OIDC credential file is invalid');
  return token;
}
async function deploy(req) {
  const {store}=req,key=req.args.proposal,{policy,info}=current(req,key);
  if(info.state==='published')return info;
  const a=record(store,'approval',key),p=record(store,'proposer',key);
  if(!a||!p)throw Error('Verified proposer and maintainer signatures required');
  // An independently provisioned policy pin prevents a workspace edit from authorizing a new signer.
  if(process.env.CONTAINERS_RELEASE_POLICY!==info.policy)throw Error('Namespace policy requires an independently enrolled pin');
  if(!a.statement || !identityState(req).history.includes(a.identity.bindingHead))throw Error('Approval lacks admitted principal transition');
  const name=channelTarget(policy,info.channel);
  const evidence={identity:identityEvidence(req,a.identity.bindingHead,read),proposal:load(store,key),
    proposer:load(store,p.bundle),approval:load(store,a.bundle),promotion:a.statement};
  verifyTransition(policy,info.policy,info.channel,evidence,{address,bytes,check:sigstore.check});
  const manifest=load(store,info.release),files=[];
  async function add(name,data){
    const f=await unixfs.file(data);files.push({...f,data,name});return f.root.toString();
  }
  for(const a of manifest.artifacts){
    const data=read(store,a.address);
    if(data.length!==a.size||digest(data)!==a.sha256||await add(a.name,data)!==a.cid)throw Error('Release artifact differs from proposal');
  }
  const manifestCID=await add('release.json',bytes(manifest));
  const promotionCID=await add('promotion.json',bytes(evidence));
  const historyBlocks=new Map();
  const promotion=sequenceRoot(bytes(evidence),(key,wire)=>{
    const cid=blockLink(key);historyBlocks.set(cid.toString(),{cid,bytes:wire});store.blocks.keep(key,wire);
  });
  const evidenceRoot=blockLink(promotion);
  const archive=[...files,{root:evidenceRoot,blocks:historyBlocks}];
  const reads=[...files.map(f=>({path:f.root.toString(),data:f.data})),
    ...Array.from(historyBlocks,([cid,b])=>({path:cid+'?format=raw',data:b.bytes}))];
  const working=await pinAndVerify(policy,()=>unixfs.archive(archive),archive.map(f=>f.root.toString()),reads);
  current(req,key);
  const page=files.find(f=>f.name==='console.html'),worker=files.find(f=>f.name==='manager-http.js');
  if(!page||!worker)throw Error('Release manifest lacks the Manager or HTTP worker');
  const predecessor=[info.namespace,info.channel,info.expectedPredecessor];
  const deployed=await publishChannel(policy,name,{'index.html':page.data,'manager-http.js':worker.data,'release.json':bytes(manifest),'promotion.json':bytes(evidence)},pinAndVerify,directory=>{
    current(req,key);
    const intent={proposal:key,directory};write(store,'channel-deployment',predecessor,intent);
    const held=record(store,'channel-deployment',predecessor);
    if(held.proposal!==key||held.directory!==directory)throw Error('A different deployment holds the channel predecessor');
  });
  current(req,key);
  const publication={proposal:key,promotion,release:info.release,channelBinding:deployed,gateways:working,artifacts:[...info.artifacts,{name:'release.json',cid:manifestCID},{name:'promotion.json',cid:promotionCID}]};
  write(store,'successor',[info.namespace,info.channel,info.expectedPredecessor],publication);
  const result=inspect(req,key);if(result.state!=='published')throw Error('Channel predecessor changed');return result;
}
export async function attemptDeployment(req){
  const key=req.args.proposal;
  if(!locks.has(key))locks.set(key,deploy(req).then(value=>{deploymentStatus.delete(key);return value;}).catch(error=>{const reason=error.message;deploymentStatus.set(key,/^(Namespace |No IPNS |Two independent |IPFS |Awaiting |Waiting for independent |Channel |A different deployment |Invalid or reused channel)/.test(reason)?reason:'The release worker will retry deployment');return {...inspect(req,key),pendingReason:reason};}).finally(()=>locks.delete(key)));
  return locks.get(key);
}

async function pinAndVerify(policy,makeArchive,roots,files){
  const endpoints=policy.distribution.gateways??[];
  if(new Set(endpoints.map(x=>x.origin)).size!==endpoints.length||new Set(endpoints.map(x=>x.operator)).size<2||endpoints.some(x=>!x.operator||new URL(x.origin).origin!==x.origin||!x.origin.startsWith('https://')))throw Error('Two independent public gateways must be enrolled');
  const target=process.env.CONTAINERS_IPFS_IMPORT_URL;
  if(!target)throw Error('IPFS publishing capability unavailable');
  const url=new URL(target);
  if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))throw Error('Invalid IPFS publishing capability');
  url.searchParams.set('pin-roots','true');
  const form=new FormData();form.set('file',new Blob([await makeArchive()],{type:'application/vnd.ipld.car'}),'objects.car');
  const token=process.env.CONTAINERS_IPFS_IMPORT_TOKEN;
  const sent=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(120000),headers:token?{Authorization:'Bearer '+token}:{},body:form});
  if(!sent.ok)throw Error('IPFS pin import failed');
  const receipts=(await sent.text()).trim().split('\n').map(line=>JSON.parse(line));
  if(roots.some(root=>!receipts.some(r=>r.Root?.Cid?.['/']===root&&!r.Root.PinErrorMsg)))throw Error('Missing IPFS pin receipt');
  const working=[];
  for(const gateway of endpoints){
    try{for(const f of files){
      const response=await fetch(gateway.origin+'/ipfs/'+f.path,{redirect:'error',signal:AbortSignal.timeout(60000)});
      if(!response.ok)throw Error('Missing artifact');
      const hash=createHash('sha256');let count=0;for await(const data of response.body){count+=data.length;if(count>f.data.length)throw Error('Size differs');hash.update(data);}
      if(count!==f.data.length||hash.digest('hex')!==digest(f.data))throw Error('Release bytes differ');
    }working.push(gateway);}catch{}
    if(new Set(working.map(x=>x.operator)).size>=2)break;
  }
  if(new Set(working.map(x=>x.operator)).size<2)throw Error('Awaiting two independent gateways that serve the full publication');
  return working;
}

export async function publishEnrollment(req){
  requireCurrent(req);
  const {policy}=policyAt(req.store,req.current);
  if(req.args.namespace!==policy.namespace)throw Error('Unknown enrollment namespace');
  const docs=req.context.docs;
  const catalog=publishedCatalog(req.store,releaseCatalog(docs['uor-containers'].specification,docs['release-authority'].specification));
  const pkg=enrollmentProjection(policy,docs.client.specification.managementConsole,catalog,managerReview(req.store,policy.namespace,req.current));
  const files=Object.entries(pkg.documents).map(([name,text])=>({path:pkg.cid+'/'+name,data:Buffer.from(text)}));
  const gateways=await pinAndVerify(policy,async()=>pkg.car,[pkg.cid],files);
  const result={namespace:policy.namespace,directory:pkg.cid,gateways};
  return result;
}

export function listProposals(req){
  const {root,policy}=policyAt(req.store,req.current);
  if(req.args.namespace!==policy.namespace)throw Error('Unknown namespace');
  const proposals=reviewQueue(req.store,policy.namespace);
  const catalog=publishedCatalog(req.store,releaseCatalog(root,req.context.docs['release-authority'].specification));
  return {proposals,catalog,discoveryConfigured:!!policy.distribution.proposalName};
}
export function exportApproval(req){
  const key=req.args.proposal,{store}=req,approval=record(store,'approval',key),proposer=record(store,'proposer',key);
  if(!approval?.statement||!proposer)throw Error('No approval recorded');
  return {identity:identityEvidence(req,approval.identity.bindingHead,read),proposal:load(store,key),proposer:load(store,proposer.bundle),approval:load(store,approval.bundle),promotion:approval.statement};
}
async function collectSignedTransition(req,proposal,peer){
  const {store}=req,local=inspect(req,proposal);
  if(!['prepared','proposed'].includes(local.state))return;
  const {policy,policyBytes}=policyAt(store,req.current);
  const signed=record(store,'proposer',proposal);
  if(signed&&!store.releaseRecords.get('signer-received',[peer.origin,proposal,signed.bundle])){
    const envelope=exportSubmission({...req,args:{namespace:policy.namespace,proposal}});
    const receipt=await peer.call('receive_namespace_submission',envelope);
    if(receipt.proposal===proposal)write(store,'signer-received',[peer.origin,proposal,signed.bundle],{proposal});
  }
  const status=await peer.call('get_release_status',{proposal,includeSigningEvidence:true});
  if(!signed&&status.signingEvidence){
    const packet=checkedPacket(policy,policyAt(store,req.current).root,status.signingEvidence);
    if(packet.proposal!==proposal)throw Error('Foreign proposer evidence');
    await acceptBundle({...req,submitting:true,args:{proposal,role:'proposer'}},status.signingEvidence.bundle);
  }
  if(status.state!=='approved')return;
  const e=await peer.call('export_release_approval',{proposal});
  const t=verifyTransition(policy,address(policyBytes),local.channel,e,{address,bytes,check:sigstore.check});
  if(t.proposal!==proposal||t.release!==local.release||!bytes(t.expectedPredecessor).equals(bytes(local.expectedPredecessor)))throw Error('Foreign approval');
  const history={...e.identity,principal:t.principal,head:t.bindingHead};
  importBindings({...req,args:{evidence:history}});
  if(!record(store,'approval',proposal))await acceptBundle({...req,args:{proposal,role:'approval'}},e.approval);
}
export function releaseWorker(req){
  let stopped=true,timer;
  async function advance(){
    try{
      for(const key of req.store.releaseRecords.candidates('change-submission')){
        if(stopped||req.store.head()!==req.current)break;
        if(!record(req.store,'submission-proof',key)||record(req.store,'proposer',key))continue;
        try{await materializeReceived(req,key,'local');}catch{}
      }
      const manager=req.store.part(req.current,'client','model').specification.managementConsole;
      const transport=signingTransport(manager);
      for(const proposal of req.store.releaseRecords.candidates()){
        if(stopped||req.store.head()!==req.current)break;
        if(transport && record(req.store,'candidate',proposal)?.revision===req.current){
          try{await collectSignedTransition(req,proposal,{origin:manager.hostedApi.endpoint,call:transport});}catch{}
        }
        const status=inspect(req,proposal);
        const {policy}=policyAt(req.store,req.current);
        if(status.state==='prepared' && (process.env.CONTAINERS_PROPOSER_OIDC_TOKEN_FILE || process.env.CONTAINERS_PROPOSER_OIDC_TOKEN) && req.store.releaseRecords.get('submission-publication-intent',proposal)){
          try{await submitProposal({...req,args:{proposal}});}catch(e){console.error('Queued submission pending:',e.message);}
        }
        if(status.state==='proposed' && (!status.requester||req.store.releaseRecords.get('submission-publication-intent',proposal)) && status.reviewKappa && profileName(policy) && !record(req.store,'proposal-submission',[proposal,profileName(policy)])){
          try{await submitProposal({...req,args:{proposal}});}catch(e){console.error('Proposal publication pending:',e.message);}
        }
        if(['approved','signed'].includes(status.state))await attemptDeployment({...req,args:{proposal}});
      }
    }catch(e){console.error('Release reconciliation failed:',e.message);}
    finally{if(!stopped)timer=setTimeout(advance,60000);}
  }
  return {resume(){stopped=false;timer=setTimeout(advance,1000);},stop(){stopped=true;clearTimeout(timer);}};
}

export function reviewQueue(store,namespace){
  const keys=new Set([...store.releaseRecords.candidates(),...store.releaseRecords.candidates('change-submission')]);
  return [...keys].filter(k=>['proposer','shared-candidate','change-submission'].some(t=>store.releaseRecords.get(t,k)))
    .map(k=>releaseStatus({store,args:{proposal:k}})).filter(p=>p.namespace===namespace);
}
export function managerReview(store,namespace,revision){
  const {principal,head,bootstrap,bindings}=identityState({store});
  return {browser:browserBinding(store,revision),proposals:reviewQueue(store,namespace),identity:{principal,head,bootstrap,bindings}};
}
function packet(req,key){
  const {store}=req,status=inspect(req,key);
  const attestation=record(store,'proposer',key);
  if(!attestation)throw Error('DHT submission requires the requester’s verified proposer signature');
  const proposal=load(store,key),manifest=load(store,proposal.release);
  if(!manifest.review)throw Error('This proposal does not bind a requester and model review');
  return {key,proposal,manifest,review:JSON.parse(read(store,manifest.review,4*1024*1024)),bundle:load(store,attestation.bundle)};
}
function checkedPacket(policy,root,entry){
  return verifyPacket(policy,root,entry,{address,bytes,policyAddress:address(Buffer.from(JSON.stringify(policy,null,2)+'\n')),check:sigstore.check});
}
export async function discoverProposals(req){
  const {policy,root}=policyAt(req.store,req.current);
  if(req.args.namespace!==policy.namespace)throw Error('Unknown proposal namespace');
  const profile=routingProfile(policy),found=await resolveDirectory(profile);
  const directory=JSON.parse(found.text);
  if(directory.type!=='uor.proposal.directory.v1'||directory.namespace!==policy.namespace||!Array.isArray(directory.entries))throw Error('Foreign proposal directory');
  const proposals=directory.entries.map(e=>checkedPacket(policy,root,e));
  if(new Set(proposals.map(p=>p.proposal)).size!==proposals.length)throw Error('Duplicate proposal in directory');
  return {namespace:policy.namespace,source:'ipns',name:profile.name,cid:found.cid,gateways:found.gateways,proposals};
}
const directoryWrites=new Map();
export async function submitProposal(req){
  requireCurrent(req);
  const {info,policy}=current(req,req.args.proposal),{root}=policyAt(req.store,req.current);
  let intake;
  if(info.requester){
    const received=record(req.store,'candidate',info.proposal)?.origin==='received';
    if(received&&!info.proposer)throw Error('Source proposer attestation required');
    intake=putSubmission(req,envelopeFor(req,info),info.proposal,received?'received':'local');
    if(req.args.scope==='local')return {...intake,state:'received',attestation:info.proposer?'verified':'pending',distribution:'local'};
    write(req.store,'submission-publication-intent',info.proposal,{proposal:info.proposal,submission:intake.submission});
    const acknowledged=profileName(policy)&&record(req.store,'proposal-submission',[info.proposal,profileName(policy)]);
    if(acknowledged)return {...intake,...acknowledged,state:'submitted',attestation:'verified',distribution:'public'};
  }
  if(!intake&&req.args.scope==='local')throw Error('Legacy proposal does not contain a requester principal');
  if(!info.proposer){
    if(!info.reviewKappa || info.state!=='prepared')throw Error('A current prepared proposal with a review is required');
    const credential=workloadCredential('PROPOSER');
    if(!credential){
      if(!intake)throw Error('Proposer workload OIDC credential unavailable');
      return {...intake,state:'received',attestation:'pending',distribution:'local',pendingReason:'Proposer workload OIDC credential unavailable'};
    }
    const bundle=await sigstore.sign(roleStatement(info.proposal,'proposer'),credential);
    current(req,info.proposal);
    await acceptBundle({...req,args:{proposal:info.proposal,role:'proposer'},submitting:true},bundle);
  }
  if(intake&&!profileName(policy))return {...intake,state:'received',attestation:'verified',distribution:'local',pendingReason:'Namespace IPNS name unavailable'};
  if(directoryWrites.has(policy.namespace))return directoryWrites.get(policy.namespace).then(()=>submitProposal(req));
  const job=(async()=>{
    const list=reviewQueue(req.store,policy.namespace).filter(p=>p.proposer&&p.reviewKappa&&!['conflict','superseded'].includes(p.state));
    const entries=list.map(p=>packet(req,p.proposal));
    if(!entries.some(e=>e.key===info.proposal))throw Error('Proposal is ineligible for distribution');
    for(const e of entries)checkedPacket(policy,root,e);
    routingProfile(policy);
    const receipt=await publishDirectory(policy,entries,pinAndVerify);
    for(const e of entries)write(req.store,'proposal-submission',[e.key,profileName(policy)],receipt);
    return {...(intake??{}),proposal:info.proposal,...receipt,state:'submitted',attestation:'verified',distribution:'public'};
  })().finally(()=>directoryWrites.delete(policy.namespace));
  directoryWrites.set(policy.namespace,job);return job;
}
function profileName(policy){return policy.distribution.proposalName??null;}

function envelopeFor(req,info){
  const proposal=load(req.store,info.proposal),manifest=load(req.store,info.release);
  if(!manifest.requester||!info.reviewKappa)throw Error('An attributed release manifest and change review are required');
  return {proposal,manifest,review:info.review};
}
function putSubmission(req,envelope,expectedKey,source){
  const {store}=req,{root,policy,policyBytes}=policyAt(store,req.current);
  const {proposal,manifest,review}=envelope;
  const key=address(bytes(proposal)),release=address(bytes(manifest)),reviewKey=address(bytes(review));
  const requester=manifest.requester;
  if(!requester||principalAddress(requester.genesis)!==requester.principal||requester.genesis.namespace!==policy.namespace||
     review.requesterPrincipal!==requester.principal)throw Error('Invalid submission requester');
  if(source==='local'&&localParticipant(store,policy.namespace).principal!==requester.principal)throw Error('Proposal belongs to another requester');
  checkReview(policy,root,{key,proposal,manifest,review},{address,bytes,policyAddress:address(policyBytes)});
  if(key!==expectedKey||!/^([0-9a-f]{64})$/.test(review.revision)||!/^blake3:[0-9a-f]{64}$/.test(proposal.revision))throw Error('Invalid submission revision or proposal');
  const prior=chain(store,policy.namespace,proposal.channel);
  const recordKey=store.releaseRecords.get('change-submission',key);
  if(!recordKey&&prior.head!==proposal.expectedPredecessor)throw Error('Submission channel predecessor changed');
  const body={type:'uor.namespace.submission.v1',namespace:policy.namespace,proposal:key,requester:requester.principal,revision:proposal.revision,channel:proposal.channel,release,review:reviewKey};
  const receipt=address(bytes(body));
  if(recordKey && recordKey!==receipt)throw Error('A different submission already exists');
  // References must exist before the write-once receipt becomes visible.
  const g=requester.genesis;save(store,bytes({id:g.id,namespace:g.namespace,type:g.type}));
  for(const value of [proposal,manifest,review,body])save(store,bytes(value));
  store.releaseRecords.put('change-submission',key,receipt);
  return {submission:receipt,...body};
}
export async function receiveSubmission(req){
  requireCurrent(req);if(req.args.namespace!==policyAt(req.store,req.current).policy.namespace)throw Error('Unknown submission namespace');
  const {store,args}=req,{envelope,proposal:key}=args;
  const bundle=envelope.proposerBundle;
  if(bundle)sigstore.check(bundle,roleStatement(key,'proposer'),{});
  const accepted=putSubmission(req,envelope,key,'received');
  if(!bundle)return {...accepted,state:'received',attestation:'pending'};
  const proof=save(store,bytes(bundle));write(store,'submission-proof',key,{bundle:proof});
  const existing=record(store,'candidate',key)&&record(store,'proposer',key);
  if(existing)return {...accepted,state:inspect(req,key).state,attestation:'verified',materialization:'complete'};
  try{const result=await materializeReceived(req,key,args.scope??'local');return {...accepted,state:result.state,attestation:'verified',materialization:'complete'};}
  catch(error){if(!/unavailable|not found|No authorized/i.test(error.message))throw error;return {...accepted,state:'received',attestation:'verified',materialization:'pending',pendingReason:error.message};}
}
export function exportSubmission(req){
  const key=req.args.proposal,store=req.store,receipt=record(store,'change-submission',key);
  if(!receipt||receipt.namespace!==req.args.namespace)throw Error('Unknown namespace submission');
  const proof=record(store,'proposer',key)??record(store,'submission-proof',key);
  return {namespace:receipt.namespace,proposal:key,envelope:{proposal:load(store,key),manifest:load(store,receipt.release),review:JSON.parse(read(store,receipt.review,4*1024*1024)),...(proof?{proposerBundle:load(store,proof.bundle)}:{})}};
}
function incoming(store,key){
  const receipt=record(store,'change-submission',key);if(!receipt)throw Error('Unknown release proposal');
  const p=load(store,key),m=load(store,receipt.release),review=JSON.parse(read(store,receipt.review,4*1024*1024));
  return {proposal:key,namespace:receipt.namespace,channel:p.channel,expectedPredecessor:p.expectedPredecessor,policy:p.policy,
    revision:review.revision,release:receipt.release,requester:m.requester,
    reviewKappa:receipt.review,review,artifacts:m.artifacts,
    submission:address(bytes(receipt)),state:'received',proposer:null,approver:null};
}

async function checkedView(req,entry,revision,scope){
  let snap;
  await verifyClosure({...req,args:{address:entry,revision,scope}},undefined,s=>{snap=s;});
  const manifest=sorted(snap.manifest),parts=new Map();
  for(const n of Object.keys(manifest.members))parts.set(n,{model:sorted(snap.part(n,'model')),markdown:snap.part(n,'markdown')});
  const part=(n,k)=>parts.get(n)[k],executable=snap.executable,normal={manifest,part,executable};
  return {...req.store,head:()=>revision,readRevision:()=>manifest,part:(_,n,k)=>part(n,k),snapshot:()=>normal,executable,
    spec:()=>['uor-containers',...Object.keys(manifest.members).filter(n=>n!=='uor-containers').sort()].map(n=>part(n,'markdown')).join('\n\n'),
    currentAddress:()=>entry,releaseRecords:{get:()=>null,candidates:()=>[]}};
}
async function readManifestBlock(req,k,scope){
  const pieces=[];let size=0;
  const traversal={...req,args:{address:k},providerHints:new Set()};
  while(k){
    const b=await resolveBlock(traversal,k,scope);size+=b.data.length;
    if(size>4*1024*1024)throw Error('Review ancestry manifest exceeds review bound');
    pieces.push(b.data);k=b.next;
  }
  return JSON.parse(Buffer.concat(pieces).toString('utf8'));
}
async function reproduceSubmission(req,envelope,scope){
  const {proposal:p,manifest,review}=envelope,view=await checkedView(req,p.revision,review.revision,scope);
  const candidatePolicy=policyAt(view,review.revision);
  if(candidatePolicy.policy.namespace!==p.namespace)throw Error('Foreign revision namespace');
  const tip=view.readRevision();
  const baselines=new Map([[review.revision,tip]]);let baseView=null;
  if(review.baseline){
    if(!review.baselineKappa)throw Error('Missing verified review baseline');
    baseView=await checkedView(req,review.baselineKappa,review.baseline,scope);baselines.set(review.baseline,baseView.readRevision());
  }
  if(!Array.isArray(review.ancestry))throw Error('Missing review ancestry');
  let previous=tip.base;
  for(const k of review.ancestry){
    if(!previous||previous===review.baseline||baselines.has(previous))throw Error('Invalid review ancestry');
    const ancestor=await readManifestBlock(req,k,scope);
    if(id(ancestor)!==previous)throw Error('Review ancestry differs from revision');
    baselines.set(previous,ancestor);previous=ancestor.base;
  }
  const channel=chain(req.store,p.namespace,p.channel),publication=channel.publications.at(-1);
  const prior=publication?record(req.store,'candidate',publication.proposal)?.revision:null;
  if(publication&&!prior)throw Error('Published review baseline unavailable');
  if(!prior&&previous!==review.baseline)throw Error('Review baseline differs from ancestry');
  const history={readRevision:r=>{if(!baselines.has(r))throw Error('Unknown review revision');return baselines.get(r);},
    currentAddress:()=>p.revision,part:(r,n,k)=>(r===review.revision?view:baseView).part(r,n,k)};
  const comparison=!prior&&review.comparison==='Prior workspace revision; first channel release'?review.baseline:undefined;
  const expected=reviewOf(history,review.revision,prior,review.request,comparison);
  Object.assign(expected,{revisionRequester:tip.requester??null,requesterPrincipal:manifest.requester.principal,baselineKappa:review.baselineKappa,ancestry:review.ancestry});
  if(id(expected)!==id(review))throw Error('Review differs from the verified revision models');
  const files=releaseParts(view,review.revision,candidatePolicy);
  files.push(['review.json','application/json',bytes(review)]);
  if(files.length!==manifest.artifacts.length)throw Error('Release artifact membership differs');
  for(let i=0;i<files.length;i++){
    const [name,type,data]=files[i],a=manifest.artifacts[i];
    if(a.name!==name||a.mediaType!==type||a.size!==data.length||a.sha256!==digest(data)||a.address!==address(data)||(await unixfs.file(data)).root.toString()!==a.cid)
      throw Error('Release artifact differs from object-store rendering: '+name);
    save(req.store,data);
  }
}

async function materializeReceived(req,key,scope){
  const {store}=req,{namespace}=policyAt(store,req.current).policy,proof=record(store,'submission-proof',key);
  if(!proof)throw Error('No release proposer proof');
  const envelope=exportSubmission({...req,args:{namespace,proposal:key}}).envelope;
  const {proposal,manifest,review}=envelope;
  const {policy,root,policyBytes}=policyAt(store,req.current);
  checkReview(policy,root,{key,proposal,manifest,review},{address,bytes,policyAddress:address(policyBytes)});
  const identity=sigstore.check(load(store,proof.bundle),roleStatement(key,'proposer'),{});
  if(chain(store,namespace,proposal.channel).head!==proposal.expectedPredecessor)throw Error('Submission channel predecessor changed');
  // Verify the signed revision and all named release bytes before making it eligible for signing.
  await reproduceSubmission(req,envelope,scope);
  requireCurrent(req);
  if(chain(store,namespace,proposal.channel).head!==proposal.expectedPredecessor)throw Error('Submission channel predecessor changed');
  write(store,'candidate',key,{proposal:key,revision:review.revision,release:proposal.release,namespace,channel:proposal.channel,origin:'received'});
  write(store,'proposer',key,{identity,bundle:proof.bundle});
  return inspect(req,key);
}
