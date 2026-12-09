import {participantIdentity,publicParticipant} from './participant-identity.mjs';
import {exportSubmission,receiveSubmission,exportApproval} from './lifecycle.mjs';
import {resolveNamespace} from './namespace-native.mjs';
import {submitProposal,discoverProposals,listProposals,publishEnrollment,publishedCatalog,buildCandidate,releaseStatus,beginSigning,finishSigning,acceptBundle,attemptDeployment} from './lifecycle.mjs';
import {identityState,prepareIdentity,acceptIdentity,exportBindings,importBindings} from './identities.mjs';
import {prepareProposal,releaseCatalog} from './releases.mjs';
import {observedSync,observedAsync} from './otel.mjs';
import {discoverPublic} from './public-routing.mjs';
import {verifyClosure} from './revision-closure.mjs';
import {enforce} from './policy.mjs';
import {executableRoot,fromEnvelope} from './blocks.mjs';
import {executeSequence} from './block-run.mjs';
import {judge} from './prism/builder/vendor/prism-code/src/journey/spec.mjs';
import {publishRepository} from './github.mjs';
import {projection} from './projection.mjs';
import {verifyRevision} from './verify-revision.mjs';
import {ROOT,sha} from './store.mjs';

// These are the host effects available to a generated Run program.
// Public names and schemas are contributed by their owning component Prisms.
function operation(action, parameters, execute, operator = false) {
  return {action, parameters, execute, operator};
}
function workspace({store,revision,current,context,running,status}) {
  const {members}=store.readRevision(revision);
  const root=store.part(revision,ROOT,'model').specification;
  const catalog=root.operationModel.release ? {releaseCatalog:publishedCatalog(store,releaseCatalog(root,store.part(revision,root.releaseAuthority.component,'model').specification))} : {};
  return {revision,revisionRequester:store.readRevision(revision).requester??null,address:store.currentAddress(revision),activation:status(),running,api:{revision:current,wasm_sha256:context.wasm_sha256,features:context.suite.features,implementation:context.suite.implementation},
    root:ROOT,components:Object.keys(members).filter(name=>name!==ROOT).sort(),members,...catalog,release:'pending'};
}
const specification = operation('spec',[],({store,revision})=>({
  revision,media_type:'text/markdown',content:store.spec(revision),release:'pending'}));
const executable = operation('wasm',[],({store,revision})=>{
  const bytes=store.executable(revision);
  return {revision,address:executableRoot(bytes,store.blocks.keep),media_type:'application/wasm',sha256:sha(bytes),base64:bytes.toString('base64')};
});
const lifecycleOperations=new Map([
  ['resolve_namespace',resolveNamespace],
  ['get_participant_identity',participantIdentity],
  ['export_release_approval',exportApproval],
  ['export_namespace_submission',exportSubmission],
  ['receive_namespace_submission',receiveSubmission],
  ['submit_release_proposal',submitProposal],
  ['discover_release_proposals',discoverProposals],
  ['list_release_proposals',listProposals],
  ['publish_enrollment_request',publishEnrollment],
  ['export_identity_history',exportBindings],
  ['import_identity_history',importBindings],
  ['get_namespace_identity',req=>{const maintainer=identityState(req);return !req.args.principal||req.args.principal===maintainer.principal?maintainer:publicParticipant(req,req.args.principal);}],
  ['prepare_identity_change',prepareIdentity],
  ['begin_identity_signing',beginSigning],
  ['submit_identity_proof',r=>acceptIdentity(r,r.args.change,r.args.role,r.args.bundle)],
  ['build_release_candidate',buildCandidate],
  ['get_release_status',releaseStatus],
  ['begin_release_signing',beginSigning],
  ['finish_release_signing',finishSigning],
  ['submit_release_signature',acceptBundle],
  ['deploy_approved_release',attemptDeployment],
]);
const routes = Object.assign(Object.create(null), {
  lifecycle:operation('lifecycle',[],request=>{
    if(!['participant','reader','operator'].includes(request.authenticatedGrant))throw Error('Interactive or operator session required');
    const handle=lifecycleOperations.get(request.operationName);
    if(!handle)throw Error('Unknown lifecycle operation');
    return handle(request);
  }),
  prepareproposal:operation('prepareproposal',['namespace','channel','namespaceRoot','release'],prepareProposal,true),
  workspace:operation('workspace',[],workspace),
  advanced:operation('advanced',[],workspace),
  prism:operation('model',['name'],({store,revision,args})=>({revision,document:store.part(revision,args.name,'model')})),
  specification, executable,
  publicstate:operation('publicstate',['address'],({store,args,context})=>({...store.publicState(args.address),advertisement:context.publisher.status(args.address)}),true),
  disclosure:operation('disclosure',['address','mode'],async request=>{
    const {store,args,activePolicy,authenticatedGrant}=request;
    const {address,version}=args;
    if(store.publicState(address).version!==version)throw Error('Stale disclosure version');
    const members=new Set();
    if(args.mode==='publish'){
      if(args.expires<=Date.now())throw Error('Disclosure deadline has elapsed');
      await verifyClosure({...request,args:{address,scope:'local'}},block=>members.add(block));
    }
    enforce(activePolicy(),'distribution/disclosure',authenticatedGrant,request);
    return store.setPublicState(address,version,args.expires??0,members);
  },true),

  advertise:operation('advertise',['address'],request=>request.args.scope==='public'?request.context.publisher.advertise(request):request.context.federation.publish(request),true),
  discover:operation('discover',['address'],request=>request.args.scope==='public'?discoverPublic(request):request.context.federation.discover(request),true),
  exchange:operation('exchange',['address','method'],request=>request.context.federation.exchange(request)),
  putblock:operation('putblock',['data'],({store,args})=>({address:store.blocks.put(fromEnvelope(args.data),args.next)}),true),
  readblock:operation('readblock',['address'],({store,args,context,authenticatedGrant})=>{
    if(authenticatedGrant==='federation' && !store.canServe(args.address,context.federation.self))
      return {address:args.address,outcome:'unavailable'};
    const block=store.blocks.get(args.address);
    return block ? {address:args.address,outcome:'use',bytes:block.bytes.toString('base64')} :
      {address:args.address,outcome:'unavailable'};
  }),
  executeblocks:operation('executeblocks',['address','scope','route','grant'],executeSequence,true),
  export:operation('projection',[],({store,revision})=>projection(store,revision)),
  verifyrevision:operation('verifyrevision',[],request=>request.args.address ? verifyClosure(request) : verifyRevision(request.store,request.revision,request.context.verification)),
  prismaddress:operation('prismaddress',['name'],async({resolver,revision,args})=>{
    const {name,address,media_type}=await resolver.verify(revision,args.name);
    return {revision,name,address,media_type};
  }),
  resolveprism:operation('resolveprism',['address'],({resolver,revision,args,context})=>
    resolver.resolve(revision,args.address,context.docs['object-space-resolver'].app)),
  decision:operation('evaluate',[],({context,owner,args})=>{
    const result=judge(context.docs[owner].app,args);
    return {component:owner,outcome:result.outcome,...(result.rule?{rule:result.rule}:{})};
  }),
  change:operation('mutate',change=>[change.roles.base,change.roles.changes],({context,store,args,authorizeChange,authenticatedGrant})=>{
    const roles=context.suite.change.roles;
    const base=args[roles.base];
    return store.apply(base,args[roles.changes],()=>authorizeChange(authenticatedGrant,base));
  },true),
  pinrequest:operation('recordpin',['root','closure','scope','terms','intent'],({retention,args})=>retention.request(args),true),
  pinread:operation('readpin',['intent'],({retention,args})=>retention.get(args.intent),true),
  pinrelease:operation('withdrawpin',['intent'],({retention,args})=>retention.release(args.intent),true),
  mirror:operation('mirror',['revision'],({store,revision})=>publishRepository(projection(store,revision),store.part(revision,'distribution','model').specification.mirrorRegistration),true),
  release:operation('publish',['namespace'],req=>{
    if(!req.args.proposal)throw Error('Namespace publication requires a signed proposal and verified maintainer approval');
    if(releaseStatus(req).namespace!==req.args.namespace)throw Error('Unknown registry namespace');
    return attemptDeployment(req);
  },true),
});

export function bindOperation(tool, run, change) {
  const route=routes[tool.route];
  if(!route || tool.route==='advanced')throw Error('Unsupported workspace primitive '+tool.route);
  const required=typeof route.parameters==='function'?route.parameters(change):route.parameters;
  for(const field of required){
    const type=tool.route==='change' && field===change.roles.changes?'object':'string';
    if(!tool.inputSchema.required?.includes(field) || tool.inputSchema.properties?.[field]?.type!==type)
      throw Error('Missing host argument '+tool.route+'.'+field);
  }
  for(const grant of ['none','reader','operator']){
    const {outcome}=judge(run.app,{route:tool.route,grant});
    if(outcome==='refuse' && grant!=='operator')continue;
    if(outcome!==route.action || grant==='none' || (route.operator && grant!=='operator'))
      throw Error('Run decision disagrees with controller binding for '+tool.route);
  }
  return {action:route.action,operator:route.operator};
}

export function invoke(route, action, grant, request) {
  const handler=routes[route];
  if(!handler || action!==handler.action || grant==='none' || (handler.operator && grant!=='operator'))
    throw Error('Run refused controller binding for '+route);
  const perOperation=route==='lifecycle' && request.context.docs['access-control'].specification.lifecycleActions;
  const operation=request.owner+'/'+(perOperation ? request.operationName : route==='advanced'?'workspace':route);
  if(route==='readblock' && grant==='public'){
    if(!request.context.publicBlockAllowed(request.args.address))return {address:request.args.address,outcome:'unavailable'};
  }else if(route!=='change') observedSync(request.observation,'access-control.enforce',()=>enforce(request.context.suite.policy,operation,grant,request));
  const execute=()=>handler.execute({...request,authenticatedGrant:grant});
  return request.observation?observedAsync(request.observation,'revision.verify',execute):execute();
}
