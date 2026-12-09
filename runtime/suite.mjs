import {releaseCatalog} from './releases.mjs';
import {judge} from './prism/builder/vendor/prism-code/src/journey/spec.mjs';
import {compilePolicy} from './policy.mjs';
import {compileSchema} from './schema.mjs';
import {id} from './store.mjs';
import {checkIdentityProfile} from './resolver.mjs';
import {changeContract} from './contract.mjs';
import {bindOperation} from './controller.mjs';

const own=(object,key)=>Object.hasOwn(object,key);
const bindingError=message=>{throw Error(message);};

export function documentsAt(store, revision) {
  return Object.fromEntries(Object.keys(store.readRevision(revision).members)
    .map(name=>[name,store.part(revision,name,'model')]));
}

function decisionSchema(app){
  const properties=Object.fromEntries(app.fields.map(field=>{
    if(field.kind!=='choice')bindingError('No decision input binding for '+app.name+'.'+field.name);
    return [field.name,{type:'string',enum:field.values}];
  }));
  return {type:'object',properties,required:Object.keys(properties),additionalProperties:false};
}

export function suiteApi(docs){
  const root=docs['uor-containers'], run=docs.run, change=changeContract(root,run);
  if(root.specification.operationModel.release)releaseCatalog(root.specification,docs[root.specification.releaseAuthority.component].specification);
  const mutation = root.specification.operationModel.apply_change;
  const auth = mutation.authorization, program = run.specification.wasm.change;
  if (auth?.owner !== 'access-control' || auth.policy !== 'policyReference.selected' ||
      auth.program !== 'run.wasm.change' || program?.export !== 'authorize_change' ||
      program.operation !== mutation.owner + '/' + change.route || program.grant !== mutation.dispatch.grant ||
      program.obligation !== auth.obligation || auth.obligation!=='urn:uor:containers:UOR-07')
    bindingError('Unresolved apply_change policy program');
  checkIdentityProfile(docs['object-space-resolver'].specification,root.specification.standardImports);
  if(run.specification.api.validation?.dialect !== 'https://json-schema.org/draft/2020-12/schema')
    bindingError('Unsupported controller schema dialect');
  const block=docs['object-space-resolver'].specification.blockSequence;
  const manifestVerification=run.specification.wasm.manifestVerification;
  const selected=root.specification.executable;
  if(!manifestVerification || manifestVerification.root!==root.app.name ||
     manifestVerification.component!==selected.component || manifestVerification.mediaType!==selected.mediaType ||
     manifestVerification.source!=='uor-containers.revisionClosure' ||
     JSON.stringify(manifestVerification.exports)!=='["verify_member","verify_membership","verify_manifest_digest","verify_executable_binding"]')
    bindingError('Run manifest verification differs from the root binding');
  const verification=docs.run.specification.wasm.verification;
  if(!verification || verification.algorithm!=='blake3' || verification.digestBytes!==32 ||
     verification.payloadLimit!==block?.payloadLimit || verification.source!=='object-space-resolver.blockSequence' ||
     JSON.stringify(verification.exports)!=='["verify_kappa","verify_sequence_part"]')
    bindingError('Run verification must bind the resolver block profile');
  if (block && (block.codec!=='DAG-CBOR' || block.hash!=='blake3-256' ||
      block.link!=='CIDv1 dag-cbor blake3-256' || block.payloadLimit!==262144 ||
      !docs['object-space-resolver'].specification.imports.includes('ipld.dag-cbor')))
    bindingError('Unsupported block sequence identity profile');
  const distribution=docs.distribution.specification;
  const disclosure=distribution.publicDisclosure;
  if(disclosure || distribution.clauses.some(c=>c.id==='DIST-12')){
    const profile=run.specification.wasm.publicRead?.policy,access=docs['access-control'].specification;
    if(profile?.owner!=='access-control' || profile.reference!=='policyReference.selected' ||
       profile.export!=='authorize_public_read' || access.publicRead?.operation!==run.specification.wasm.publicRead.operation ||
       access.publicRead.grant!=='public' || access.publicRead.obligation!==disclosure.obligation ||
       access.publicRead.combining!=='first-applicable' || run.specification.authorization.owner!==profile.owner)
      bindingError('Unresolved public read policy program');
    const gate=run.specification.wasm.publicRead;
    if(disclosure?.obligation!=='urn:uor:containers:DIST-12' || gate?.obligation!==disclosure.obligation ||
       gate.operation!=='object-space-resolver/readblock' || gate.grant!=='public' || gate.export!=='permit_disclosure')
      bindingError('Unbound public read obligation');
    if(disclosure?.grant!=='public' || !run.app.fields.find(f=>f.name==='grant')?.values.includes('public'))
      bindingError('Missing public grant');
    const required={initialize:'hello',list:'catalog',ping:'pong',readblock:'readblock'};
    if(id(disclosure.routes)!==id(required))bindingError('Unsupported public operation set');
    for(const route of run.app.fields.find(f=>f.name==='route').values){
      if(judge(run.app,{route,grant:'public'}).outcome!==(required[route]??'refuse'))
        bindingError('Public Run decision differs for '+route);
    }
  }
  if(distribution.clauses.some(c=>c.id==='DIST-13') &&
     (!distribution.imports.includes('ipfs.http-routing') ||
      root.specification.standardImports['ipfs.http-routing']?.source!=='https://specs.ipfs.tech/routing/http-routing-v1/'))
    bindingError('Missing public provider lookup standard');
  const pub=distribution.publicDisclosure?.publisher;
  if(distribution.clauses.some(c=>c.id==='DIST-14')){
    if(pub?.transport!=='IPNI HTTP' || pub.metadata!=='transport-ipfs-gateway-http' ||
       !Number.isSafeInteger(pub.retryIntervalMs) || !Number.isSafeInteger(pub.reannounceIntervalMs) ||
       pub.retryIntervalMs<1000 || pub.retryIntervalMs>2147483647 || pub.reannounceIntervalMs<=pub.retryIntervalMs ||
       JSON.stringify(pub.success)!=='[200,204]' ||
       !['ipni.advertisement','ipni.http-provider','ipfs.gateway.raw'].every(x=>distribution.imports.includes(x)))
      bindingError('Unsupported IPNI publisher profile');
  }
  if(docs.otel || root.specification.composition.telemetry){
    const signal=docs.otel?.specification, profile=signal?.tracing;
    if(root.specification.composition.telemetry!=='otel' ||
       !['otel.trace','otel.otlp','w3c.trace-context','mcp.trace-context'].every(key=>signal?.imports.includes(key)) ||
       profile?.encoding!=='OTLP/HTTP JSON' || JSON.stringify(profile.operations)!=='["verify_revision"]' ||
       profile.receipt!=='uor/containers/otel' || profile.storage!=='block' ||
       id(profile.attributes)!==id(['containers.workspace.revision','containers.dispatch.executable.kappa','containers.verified.kappa']) ||
       id(profile.spans)!==id(['verify_revision','run.dispatch','access-control.enforce','revision.verify']) ||
       !['sampled','unsampled'].every(s=>judge(docs.otel.app,{sampling:s}).outcome===(s==='sampled'?'record':'drop')))
      bindingError('Unsupported OpenTelemetry tracing profile');
  }
  const routing=distribution.routingProfile;
  const declaresRouting=distribution.clauses.some(c=>c.id==='DIST-11') ||
    distribution.api.operations.some(op=>op.route==='exchange');
  if(declaresRouting || routing){
    if(!routing || routing.transport!=='mcp.http' || routing.endpoint!=='/mcp' ||
       routing.routing!=='Kademlia XOR' || routing.bucketSize!==20 || routing.parallelism!==3 ||
       routing.providerValidityHours!==48 || !distribution.imports.includes('dht.routing'))
      bindingError('Unsupported distribution routing profile');
  }
  if(distribution.retentionProfile && (
     distribution.retentionProfile.terms!=='until-release' ||
     JSON.stringify(distribution.retentionProfile.scopes)!==JSON.stringify(['local','federated']) ||
     !distribution.imports.includes('pinning') ||
     !['queued','pinning','pinned','failed'].every(status=>distribution.importedPinStates.includes(status))))
    bindingError('Unsupported revision retention profile');
  const tools=Object.create(null), features=Object.create(null);
  function add(name,tool){
    if(!/^[a-z][a-z0-9_]{0,127}$/.test(name)||own(tools,name))bindingError('Duplicate or invalid tool '+name);
    if(!run.app.fields.find(f=>f.name==='route').values.includes(tool.route))bindingError('Missing Run route '+tool.route);
    if(!tool.description||!tool.inputSchema)bindingError('Incomplete tool '+name);
    tool.controller=bindOperation(tool,run,change);
    try {
      tool.checkInput=compileSchema(tool.inputSchema);
      if(!tool.outputSchema)throw Error('Missing result schema');
      tool.checkOutput=compileSchema(tool.outputSchema);
    } catch(error) {
      bindingError('Invalid schema for '+name+': '+error.message);
    }
    tools[name]=tool;
  }
  for(const [name,doc] of Object.entries(docs)){
    const spec=doc.specification, api=spec.api;
    if(!api || !Array.isArray(api.operations))bindingError('Missing API feature binding for '+name);
    const decision='evaluate_'+name.replaceAll('-','_');
    add(decision,{owner:name,route:'decision',description:'Evaluate the '+doc.app.title+' decision model against supplied inputs. This operation has no side effects.',inputSchema:decisionSchema(doc.app),
      outputSchema:{type:'object',required:['component','outcome'],properties:{
        component:{type:'string',const:name},outcome:{type:'string',enum:doc.app.outcomes},rule:{type:'string'}}}});
    const exposed=[decision];
    for(const binding of api.operations){
      const {name:operation,route,description}=binding;
      const schema=operation==='apply_change'?change.schema:binding.inputSchema ?? spec.http_mcp_operations?.[operation];
      add(operation,{owner:name,route,description,inputSchema:schema,...(operation==='apply_change'?{outputSchema:change.output}:binding.outputSchema?{outputSchema:binding.outputSchema}:{})});
      exposed.push(operation);
    }
    for(const declared of Object.keys(spec.http_mcp_operations??{})){
      if(!exposed.includes(declared))bindingError('Unbound component operation '+name+'.'+declared);
    }
    const requirements=(spec.clauses??[]).map(clause=>clause.id);
    if(requirements.some(id=>typeof id!=='string'||!id.length) || new Set(requirements).size!==requirements.length)
      bindingError('Invalid or duplicate requirement identifier in '+name);
    features[name]={operations:exposed,requirements,imports:spec.imports,
      definition:{operation:'get_prism',arguments:{name}},coverage:spec.sourceCoverage?.status??'pending'};
  }
  for (const name of ['get_workspace','get_prism','apply_change','get_projection','get_specification','get_executable']) {
    if(!own(tools,name))bindingError('Missing required workspace capability '+name);
  }
  for(const [name,doc] of Object.entries(docs)){
    const bindings=Object.create(null);
    for(const clause of doc.specification.clauses??[]){
      const {implementation,...requirement}=clause;
      if(!implementation || implementation.requirement!==id(requirement) ||
         !['bound','partial','open'].includes(implementation.status) ||
         typeof implementation.detail!=='string' || !implementation.detail.trim() ||
         !Array.isArray(implementation.operations) || implementation.operations.length===0)
        bindingError('Missing or stale implementation binding for '+name+'.'+clause.id);
      const operations=implementation.operations.map(operation=>{
        if(!own(tools,operation))bindingError('Unresolved operation '+operation+' for '+clause.id);
        const {owner,route,controller}=tools[operation];
        const expected=implementation.effects?.[operation];
        if(expected?.owner!==owner || expected?.action!==controller.action)
          bindingError('Controller effect differs for '+name+'.'+clause.id+' at '+operation);
        return {operation,owner,route,action:controller.action,operator:controller.operator};
      });
      bindings[clause.id]={status:implementation.status,detail:implementation.detail,operations};
    }
    features[name].implementation=bindings;
  }
  const implementation={bound:0,partial:0,open:0};
  for(const member of Object.values(features)){
    for(const requirement of Object.values(member.implementation))implementation[requirement.status]++;
  }
  const policySpec=docs['access-control'].specification;
  const policy=policySpec.policyDocument===undefined && policySpec.policyReference?.status==='unresolved' ? null : compilePolicy(policySpec,docs['access-control'].app);
  return {policy,tools,features,implementation,inputs:Object.fromEntries(Object.entries(tools).map(([name,t])=>[name,t.inputSchema])),change};
}
