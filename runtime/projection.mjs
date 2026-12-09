import {enrollmentProjection} from './enrollment.mjs';
import {publishedCatalog,managerReview,exportSubmission} from './lifecycle.mjs';
import {renderReleasePage,releaseCatalog} from './releases.mjs';
import {renderBootstrapMirror} from './release-image.mjs';
import {blockLink,sequenceRoot} from './blocks.mjs';
import {revisionRoot} from './revision-closure.mjs';
import {executableRoot} from './blocks.mjs';
import {documentsAt,suiteApi} from './suite.mjs';
import {renderClient,umlFiles} from './contract.mjs';
import {ROOT,sha} from './store.mjs';
export function projection(store,revision){
  const manifest=store.readRevision(revision),run=store.part(revision,'run','model');
  const files={};
  const add=(p,text,mode='100644')=>{files[p]={mode,encoding:'utf-8',content:text};};
  const pretty=x=>JSON.stringify(x,null,2)+'\n';
  const sources=run.specification.hostSources;
  for(const [p,text] of Object.entries(sources)){
    if(!(p==='run'||/^runtime\/(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]+$/.test(p))||p.split('/').includes('..'))throw Error('Invalid host source path');
    add(p,text,p==='run'?'100755':'100644');
  }
  const platform=run.specification.platform;
  if(platform){
    files.run={mode:'100755',encoding:'base64',content:platform.bootstrap};
    for(const [name,source] of Object.entries(platform.sources)){
      if(!/^[a-zA-Z0-9_.-]+$/.test(name)||name==='..')throw Error('Invalid bootstrap source');
      add('platform/'+name,source);
    }
    let next=platform.engine.entry,total=0,count=0;
    while(next){
      const block=store.blocks.get(next);
      if(!block || ++count>platform.engine.blocks)throw Error('Missing platform closure');
      files['blocks/'+next.slice(7)]={mode:'100644',encoding:'base64',content:block.bytes.toString('base64')};
      total+=block.data.length;next=block.next;
    }
    if(count!==platform.engine.blocks||total!==platform.engine.bytes)throw Error('Incomplete platform closure');
    for(const [file,source] of Object.entries(umlFiles(run.specification.activation.uml)))add('models/run/'+file,source);
  }
  for(const n of Object.keys(manifest.members)){
    add('prisms/'+n+'.json',pretty(store.part(revision,n,'model')));
    add('media/'+n+'.md',store.part(revision,n,'markdown'));
  }
  const root=store.part(revision,ROOT,'model');
  const client=store.part(revision,'client','model');
  const access=store.part(revision,'access-control','model').specification;
  if(access.policyDocument) add('models/access-control/policy.xml',access.policyDocument);
  const authority=root.specification.releaseAuthority?.component;
  if(authority){
    const model=store.part(revision,authority,'model').specification;
    if(model.proposerAttestationWorkflow){
      add('.github/workflows/attest-namespace-proposal.yml',model.proposerAttestationWorkflow);
      const ns=model.namespacePolicy.namespace,entries=[];
      for(const key of store.releaseRecords?.candidates('change-submission')??[]){
        try{
          const submitted=exportSubmission({store,args:{namespace:ns,proposal:key}});
          const e=submitted.envelope;
          if(e.review.revision===revision)entries.push({key,proposal:e.proposal,manifest:e.manifest,review:e.review,...(e.proposerBundle?{bundle:e.proposerBundle}:{})});
        }catch{}
      }
      add('distribution/signing-requests.json',pretty({revisionKappa:store.currentAddress(revision),channels:root.specification.releaseAuthority.channels,entries}));
    }
    for(const [name,source] of Object.entries(umlFiles(model.uml)))add('models/release-authority/'+name,source);
  }
  const imageModel = root.specification.operationModel?.image;
  if (imageModel) {
    for (const [name, source] of Object.entries(umlFiles(imageModel.uml)))
      add('models/image/' + name, source);
  }
  const revisionModel=root.specification.revisionClosure?.uml;
  if(revisionModel){
    const diagrams=umlFiles(revisionModel);
    for(const name of ['classes.puml','sequence.puml'])add('models/revision/'+name,diagrams[name]);
  }
  const retention=store.part(revision,'distribution','model').specification.retentionProfile;
  if(retention?.uml){
    const diagrams=umlFiles(retention.uml);
    for(const name of ['classes.puml','sequence.puml'])add('models/retention/'+name,diagrams[name]);
  }
  const op=root.specification.operationModel.apply_change;
  const suite=suiteApi(documentsAt(store,revision));
  const contract=renderClient(root,run,client,revision,suite);
  contract.members=Object.fromEntries(Object.entries(manifest.members).map(([name,m])=>[name,m.model]));
  add('client/contract.json',pretty(contract));
  add('client/client.py',client.specification.adapter);
  add('client/verify.py',client.specification.verificationAdapter);
  const otel=manifest.members.otel && store.part(revision,'otel','model').specification;
  if(otel){
    for(const [name,source] of Object.entries(umlFiles(otel.uml)))add('models/otel/'+name,source);
    add('client/verify-otel.py',client.specification.telemetryVerification);
    add('client/requirements-otel.txt','-r requirements.txt\nopentelemetry-proto>=1,<2\n');
  }
  const disclosure=store.part(revision,'distribution','model').specification.publicDisclosure;
  if(disclosure){
    add('client/verify-public.py',client.specification.publicVerification);
    if(client.specification.advertisementVerification){
      add('client/verify-advertisement.py',client.specification.advertisementVerification);
      if(client.specification.advertisementTestRequirements)add('client/requirements-advertisement.txt',client.specification.advertisementTestRequirements);
    }
    const diagrams=umlFiles(disclosure.uml);
    for(const name of ['classes.puml','sequence.puml','states.puml'])add('models/public-distribution/'+name,diagrams[name]);
  }
  const routing=store.part(revision,'distribution','model').specification.routingProfile;
  if(routing){
    add('client/verify-routing.py',client.specification.routingVerification);
    const diagrams=umlFiles(routing.uml);
    for(const name of ['classes.puml','sequence.puml'])add('models/routing/'+name,diagrams[name]);
  }
  add('client/verify-release.mjs',client.specification.releaseVerificationAdapter);
  add('client/verify-transition.mjs',client.specification.transitionVerifier);
  add('client/check-transition.mjs',client.specification.transitionQualification);
  add('client/requirements.txt','mcp>=1.12,<2\nhttpx>=0.27,<1\njsonschema>=4,<5\n');
  for(const [file,source] of Object.entries(umlFiles(op))) add('models/apply_change/'+file,source);
  const bin=store.executable(revision),name='objects/'+sha(bin)+'.wasm';
  files[name]={mode:'100644',encoding:'base64',content:bin.toString('base64')};
  const executable_block=executableRoot(bin,(address,bytes)=>{
    files['blocks/'+address.slice(7)]={mode:'100644',encoding:'base64',content:bytes.toString('base64')};
  });
  const profile=store.part(revision,'object-space-resolver','model').specification.blockSequence;
  if(profile){
    add('models/block-sequence/classes.puml',['@startuml',...profile.uml,'@enduml',''].join('\n'));
    add('client/verify-blocks.py',client.specification.blockVerification);
  }
  add('workspace.json',pretty({revision,manifest,revision_block:revisionRoot(store.snapshot(revision)),executable_block,renderer:sha(sources['runtime/render.mjs'])}));
  add('SPECIFICATION.md',store.spec(revision));
  add('README.md',['# UOR Containers','','Draft workspace revision `'+revision+'`.','','With Node.js 22 or newer on PATH, start the checked-in executable from this clone.','','```sh','./run --address 127.0.0.1 --port 8765','```','','Open http://127.0.0.1:8765/ for the specification. Connect an MCP client using Streamable HTTP at http://127.0.0.1:8765/mcp. The clone starts offline. Set CONTAINERS_API_TOKEN before startup to enable authenticated workspace mutations. A non-loopback listener requires a token.','','To reproduce the binary offline, pipe prisms/run.json into node runtime/compile-cli.mjs and compare the output with the tracked WASM file. The root selects the Run Prism. Its stored rules render the [executable WASM]('+name+'). Instantiation starts the listener through the host socket capability. WASM selects the operation for each request. The host supplies HTTP framing and object I/O.','','[Specification](SPECIFICATION.md) · [Root Prism](prisms/uor-containers.json) · [Run Prism](prisms/run.json)','','Changes accepted by this clone are written under .uor/. Release publication requires a verified proposer attestation, the eligible principal’s keyless signature on the exact channel transition, and matching independent public IPFS gateway observations. Mirror publication does not advance a release channel. get_workspace reports the accepted revision and the running revision and WASM digest.',''].join('\n'));
  files['README.md'].content += '\n## External client and revision model\n\nCopy the generated client directory outside the checkout, install its requirements, and import connect from client.py. Use async with connect(endpoint, token) and await client.apply_change(expected_revision, documents). contract.json identifies the generating revision and pins the root and client models.\n\n[Client Prism](prisms/client.json) · [Operation contract](client/contract.json) · [UML classes](models/apply_change/classes.puml) · [UML states](models/apply_change/states.puml) · [UML sequence](models/apply_change/sequence.puml)\n';
  files['README.md'].content += '\nWith the workspace running locally, use `python client/verify.py http://127.0.0.1:8765/mcp` to reproduce the API migration check. This reads the live projection and applies its test changes only to disposable local copies.\n';
  if(profile) files['README.md'].content+='\nThe object-space resolver defines κ-addressed block sequences. Use put_block and read_block through MCP. execute_block_sequence evaluates the selected Run decision. The host may grant a peer by setting CONTAINERS_BLOCK_PEER to its MCP endpoint and CONTAINERS_BLOCK_PEER_TOKEN to its independent credential. Run python client/verify-blocks.py against the MCP URL to exercise offline and federated traversal.\n';
  if(disclosure)files['README.md'].content+='\n## Public distribution\n\n'+disclosure.binding+'\n\n'+disclosure.terms+'\n';
  if(otel){
    files['client/requirements.txt'].content=files['client/requirements.txt'].content.replace('mcp>=1.12','mcp>=1.29')+'blake3>=1,<2\ncbor2>=5,<7\n';
    files['README.md'].content+='\n## OpenTelemetry\n\n'+otel.scope+' Use the generated client’s verify_with_trace and read_trace methods to retrieve the verified OTLP/JSON document.\n';
  }
  if(platform) {
    files['README.md'].content=files['README.md'].content.replace('With Node.js 22 or newer on PATH, start the checked-in executable from this clone.','On Linux x86-64 with glibc, /proc, memfd execution and liblzma.so.5, run the checked-in native bootstrap. The verified engine and Run WASM ship in this clone. Startup works offline.').replace(/To reproduce the binary offline,[^.]+\. /,'');
    files['README.md'].content+='\n'+run.specification.activation.contract+' See [Run states](models/run/states.puml) and [startup and activation](models/run/sequence.puml).\n';
    if(client.specification.activationVerification)add('client/verify-activation.py',client.specification.activationVerification);
  }
  add('.gitignore','.uor/\n');
  if(client.specification.binary && root.specification.operationModel?.image){
    const registration=store.part(revision,'distribution','model').specification.mirrorRegistration;
    const authority=store.part(revision,root.specification.releaseAuthority.component,'model').specification;
    if(root.specification.operationModel.release) {
      const catalog=publishedCatalog(store,releaseCatalog(root.specification,authority));
      add('distribution/releases.json',pretty(catalog));
      for(const [name,diagram] of Object.entries(umlFiles(root.specification.operationModel.release.uml)))
        add('models/release/'+name,diagram);
    }
    if(client.specification.managementConsole) {
      add('platform/console.html',client.specification.managementConsole.document);
      const identity=store.part(revision,'namespace-identity','model').specification;
      for(const [name,diagram] of Object.entries(umlFiles(identity.uml)))add('models/identity/'+name,diagram);
    }
    const policy=pretty(authority.namespacePolicy);
    const address=sequenceRoot(Buffer.from(policy),(k,b)=>{
      store.blocks.keep(k,b);
      files['blocks/'+k.slice(7)]={mode:'100644',encoding:'base64',content:b.toString('base64')};
    });
    const policyPath='namespaces/'+authority.namespacePolicy.namespace+'/policy.json';
    add(policyPath,policy);
    add('distribution/mirror.json',pretty({namespace:authority.namespacePolicy.namespace,policy:address,cid:blockLink(address).toString(),role:'mirror',bootstrapRevision:registration.bootstrapRevision}));
    renderBootstrapMirror(store,files,registration);
    const landing=publishedCatalog(store,releaseCatalog(root.specification,authority));
    let landingPage=renderReleasePage(landing);
    if(authority.namespacePolicy.identities && client.specification.managementConsole?.publicEnrollment) {
      const review=managerReview(store,landing.namespace,revision);
      add('distribution/proposals.json',pretty({namespace:landing.namespace,revision,proposals:review.proposals}));
      const enrollment=enrollmentProjection(authority.namespacePolicy,client.specification.managementConsole,landing,review);
      for(const [name,body] of Object.entries(enrollment.documents)){
        add('enrollment/'+name,body);
        add('ipfs/'+enrollment.cid+'/'+name,body);
      }
      add('enrollment/request.json',pretty(enrollment.request));
      files['enrollment/request.car']={mode:'100644',encoding:'base64',content:enrollment.car.toString('base64')};
      landingPage=enrollment.documents['index.html'];
      add('platform/console.html',landingPage);
      add('manager-http.js',client.specification.managementConsole.browserHttp);
      add('platform/manager-http.js',client.specification.managementConsole.browserHttp);
    }
    add('index.html',landingPage);
    add('.nojekyll','');

  }
  return {revision,files};
}
