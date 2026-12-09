import {principalAddress} from './participant-identity.mjs';
import {revisionRoot} from './revision-closure.mjs';
import {executableRoot} from './blocks.mjs';
import {jsonAddress} from './resolver.mjs';
import {ROOT} from './store.mjs';

function requireValue(condition, message) {
  if (!condition) throw Error(message);
}

export async function verifyRevision(store, revision, verification) {
  const snapshot=store.snapshot(revision,verification.digest);
  const report=await inspectSnapshot(snapshot,revision,verification);
  const seed=revision===store.seed.revision;
  const entry=report.executable.address;
  if(seed && store.seed.executable_block && !verification.matches(store.seed.executable_block,entry))
    throw Error('Incorrect projected executable κ');
  let next=entry,remaining=report.executable.bytes,first=true;
  while(next){
    const block=store.blocks.get(next,verification.matches);
    if(!block)throw Error('Projected executable block is missing or corrupt');
    verification.part(first,block);
    remaining-=block.data.byteLength;
    if(remaining<0)throw Error('Executable exceeds selected length');
    first=false;next=block.next;
  }
  if(remaining!==0)throw Error('Incomplete executable sequence');
  const root=revisionRoot(snapshot,store.blocks.keep);
  if(revision===store.seed.revision && store.seed.revision_block && !verification.matches(store.seed.revision_block,root))
    throw Error('Incorrect projected revision κ');
  return {...report,address:root};
}

export function inspectManifest(manifest,root,verification) {
  if(manifest.requester)requireValue(principalAddress(manifest.requester.genesis)===manifest.requester.principal,'Invalid revision requester');
  const spec = root.specification;
  const names = Object.keys(manifest.members).sort();
  requireValue(Array.isArray(spec.members) && verification.members(names,[ROOT,...spec.members]),
    'Root and manifest membership differ');
  const selected = spec.executable;
  requireValue(verification.executable(selected),
    'Unsupported root executable binding');
  return {root,names,selected};
}

export async function inspectSnapshot({manifest,part,executable},revision,verification,
    target=inspectManifest(manifest,part(ROOT,'model'),verification)) {
  const {root,names,selected}=target;
  const spec=root.specification;

  const members = Object.create(null);
  const imports = Object.create(null);
  for (const name of names) {
    const entry = manifest.members[name];
    const document = name === ROOT ? root : part(name, 'model');
    requireValue(verification.named(name,document.app?.name), 'Member identity differs for '+name);
    requireValue(typeof part(name, 'markdown') === 'string', 'Invalid specification media for '+name);
    const kappa = await jsonAddress(document);
    if (Object.hasOwn(entry,'kappa'))
      requireValue(verification.matches(entry.kappa,kappa), 'JSON address differs for '+name);
    for (const key of document.specification.imports) {
      const source = Object.hasOwn(spec.standardImports,key) && spec.standardImports[key];
      requireValue(typeof source?.source === 'string' && /^[0-9a-f]{64}$/.test(source.sha256),
        'Unresolved imported source for '+name+': '+key);
      imports[key] = {source:source.source,sha256:source.sha256};
    }
    members[name] = {model:entry.model,markdown:entry.markdown,kappa};
  }
  const bytes = executable();
  requireValue(WebAssembly.validate(bytes), 'Selected executable is invalid WebAssembly');
  const address=executableRoot(bytes);
  return {revision, members, executable:{address,component:selected.component,media_type:selected.mediaType,
    sha256:manifest.members[selected.component].wasm,bytes:bytes.byteLength}, declared_imports:imports};
}
