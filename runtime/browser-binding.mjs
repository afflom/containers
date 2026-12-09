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

function workerProgram(src){
  const codec=src['runtime/vendor/block-codecs.mjs'];
  const exports=codec.match(/export\{([^{}]+)\};/);
  if(!exports)throw Error('Block codec export table unavailable');
  const fields=exports[1].split(',').map(item=>{
    const pair=/^(\w+) as (\w+)$/.exec(item.trim());
    if(!pair)throw Error('Unknown block codec export');
    return pair[2]+':'+pair[1];
  });
  const codecProgram=codec.replace(exports[0],'return {'+fields.join(',')+'};');
  return ['const blockCodec=(()=>{'+codecProgram+'})();',src['runtime/vendor/browser-sigstore.mjs'],
    src['runtime/namespace-view.mjs'].replace('export async function namespaceView','async function namespaceView'),
    src['runtime/proposal-evidence.mjs'].replaceAll('export function ','function '),
    src['runtime/principal-evidence.mjs'].replaceAll('export function ','function '),src['runtime/browser-runtime.mjs']].join('\n');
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
  return {revision,revisionRequester:store.readRevision(revision).requester??null,blocks:packPrisms(store,revision),revisionKappa:store.currentAddress(revision),members:store.readRevision(revision).members,policy:docs['release-authority'].specification.namespacePolicy,
    app:{fields:run.app.fields,outcomes:run.app.outcomes},operations,specification:pack(store.spec(revision)),worker:pack(workerProgram(src)),
    executable:{revision,sha256:sha(bytes),address:sequenceRoot(bytes),base64:bytes.toString('base64'),media_type:'application/wasm'}};
}
