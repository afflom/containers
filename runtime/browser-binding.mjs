import {gzipSync} from 'node:zlib';
import {sha} from './store.mjs';
import {sequenceRoot} from './blocks.mjs';
import {documentsAt,suiteApi} from './suite.mjs';
import {permittedRule} from './policy-model.mjs';
const pack=s=>gzipSync(Buffer.from(s)).toString('base64');
export function browserBinding(store,revision){
  const docs=documentsAt(store,revision),run=docs.run,src=run.specification.hostSources,bytes=store.executable(revision);
  const suite=suiteApi(docs),profile=docs.client.specification.browserPlatform;
  const operations=profile.operations.map(({name,action,grant})=>{
    const op=suite.tools[name];const route=op.route;
    const rule=permittedRule(suite.policy,op.owner+'/'+(route==='lifecycle'?name:route),grant);
    if(!rule||rule.ids.length)throw Error('Unresolved browser access decision or obligation for '+name);
    return {name,route,action,grant,inputSchema:op.inputSchema,description:op.description};
  });
  return {revision,revisionKappa:store.currentAddress(revision),members:store.readRevision(revision).members,policy:docs['release-authority'].specification.namespacePolicy,
    app:{fields:run.app.fields,outcomes:run.app.outcomes},operations,specification:pack(store.spec(revision)),worker:pack(src['runtime/browser-runtime.mjs']),
    codec:pack(src['runtime/vendor/block-codecs.mjs']),verifier:pack(src['runtime/vendor/browser-sigstore.mjs']),evidence:src['runtime/proposal-evidence.mjs'],
    executable:{revision,sha256:sha(bytes),address:sequenceRoot(bytes),base64:bytes.toString('base64'),media_type:'application/wasm'}};
}
