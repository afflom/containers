import {decode} from './vendor/block-codecs.mjs';
import {gzipSync} from 'node:zlib';
import {sha} from './store.mjs';
import {sequenceRoot} from './blocks.mjs';
import {documentsAt,suiteApi} from './suite.mjs';
import {permittedRule} from './policy-model.mjs';
const pack=s=>gzipSync(Buffer.from(s)).toString('base64');
function packPrisms(store,revision){
  const root=store.currentAddress(revision),blocks=Object.create(null);
  function sequence(entry){
    const parts=[];
    while(entry){
      const b=store.blocks.get(entry);
      if(!b)throw Error('Missing projected object at '+entry);
      blocks[entry]??=gzipSync(b.bytes).toString('base64');
      parts.push(b.data);entry=b.next;
    }
    return Buffer.concat(parts);
  }
  const descriptor=decode(sequence(root));
  const key=cid=>'blake3:'+Buffer.from(cid.multihash.digest).toString('hex');
  sequence(key(descriptor.manifest));
  for(const entry of Object.values(descriptor.members))sequence(key(entry.model));
  return blocks;
}

export function browserBinding(store,revision){
  const docs=documentsAt(store,revision),run=docs.run,src=run.specification.hostSources,bytes=store.executable(revision);
  const suite=suiteApi(docs),profile=docs.client.specification.browserPlatform;
  const operations=profile.operations.map(({name,action,grant})=>{
    const op=suite.tools[name];const route=op.route;
    const rule=permittedRule(suite.policy,op.owner+'/'+(route==='lifecycle'?name:route),grant);
    if(!rule||rule.ids.length)throw Error('Unresolved browser access decision or obligation for '+name);
    return {name,route,action,grant,inputSchema:op.inputSchema,description:op.description};
  });
  return {revision,blocks:packPrisms(store,revision),namespaceView:src['runtime/namespace-view.mjs'],revisionKappa:store.currentAddress(revision),members:store.readRevision(revision).members,policy:docs['release-authority'].specification.namespacePolicy,
    app:{fields:run.app.fields,outcomes:run.app.outcomes},operations,specification:pack(store.spec(revision)),worker:pack(src['runtime/browser-runtime.mjs']),
    codec:pack(src['runtime/vendor/block-codecs.mjs']),verifier:pack(src['runtime/vendor/browser-sigstore.mjs']),evidence:src['runtime/proposal-evidence.mjs'],
    executable:{revision,sha256:sha(bytes),address:sequenceRoot(bytes),base64:bytes.toString('base64'),media_type:'application/wasm'}};
}
