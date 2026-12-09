import {CID,code,decode,encode} from './vendor/block-codecs.mjs';
import {blockLink,sequenceRoot} from './blocks.mjs';
import {resolveBlock} from './block-run.mjs';
import {id,ROOT,sha} from './store.mjs';
import {inspectManifest,inspectSnapshot} from './verify-revision.mjs';

function descriptorKind(root) {
  const kind=root.specification.revisionClosure.layout.kind;
  if(typeof kind!=='string' || !/^[a-z0-9_-]+\/[a-z0-9_-]+\/revision\/1$/.test(kind))throw Error('Invalid revision descriptor');
  return kind;
}
function requireValue(condition,message){if(!condition)throw Error(message);}
function address(link){
  const cid=CID.asCID(link);
  requireValue(cid?.version===1 && cid.code===code && cid.multihash.code===0x1e &&
    cid.multihash.size===32,'Invalid revision closure link');
  return 'blake3:'+Buffer.from(cid.multihash.digest).toString('hex');
}
function canonical(bytes){
  const value=decode(bytes);
  requireValue(bytes.equals(encode(value)),'Noncanonical revision closure encoding');
  return value;
}
function sameKeys(a,b){
  return JSON.stringify(Object.keys(a).sort())===JSON.stringify(Object.keys(b).sort());
}
function memberKeys(members){
  requireValue(members && typeof members==='object' && !Array.isArray(members),'Invalid closure membership');
  return Object.keys(members);
}

// The manifest preserves the accepted revision's provenance. Traversal uses only CID links.
export function revisionRoot(snapshot,emit){
  return describeRevision(snapshot,emit).address;
}
export function describeRevision(snapshot,emit,previous){
  const {manifest,part,executable}=snapshot;
  const kind=descriptorKind(part(ROOT,'model'));
  const put=bytes=>blockLink(sequenceRoot(bytes,emit));
  const members=Object.create(null);
  for(const name of Object.keys(manifest.members)){
    const entry=manifest.members[name], prior=previous?.manifest.members[name];
    members[name]={
      model:prior?.model===entry.model ? previous.members[name].model : put(encode(part(name,'model'))),
      markdown:prior?.markdown===entry.markdown ? previous.members[name].markdown : put(Buffer.from(part(name,'markdown')))
    };
  }
  const wasm=previous?.manifest.members.run.wasm===manifest.members.run.wasm ?
    previous.wasm : put(executable());
  const address=sequenceRoot(encode({kind,manifest:put(encode(manifest)),members,executable:wasm}),emit);
  return {address,members,manifest,wasm};
}

function readBudget(){
  const raw=process.env.CONTAINERS_VERIFY_MAX_BYTES ?? String(64*1024*1024);
  const maximum=Number(raw);
  requireValue(Number.isSafeInteger(maximum) && maximum>0,'Invalid closure verification budget');
  return maximum;
}
export async function verifyClosure(request,observeBlock,verifiedSnapshot){
  request={...request,verification:request.context.verification,providerHints:new Set()};
  const {args}=request;
  let remaining=readBudget();
  async function walk(entry,consume){
    let next=entry,first=true,size=0;
    while(next){
      requireValue(remaining>0,'Closure verification budget exceeded');
      const block=await resolveBlock(request,next,args.scope??'local');
      remaining-=block.bytes.length;
      requireValue(remaining>=0,'Closure verification budget exceeded');
      request.verification.part(first,block);
      first=false;
      observeBlock?.(next);
      size+=block.data.byteLength;
      consume?.(block.data);
      next=block.next;
    }
    return size;
  }
  async function read(entry){
    const chunks=[];
    const size=await walk(entry,data=>chunks.push(data));
    return Buffer.concat(chunks,size);
  }
  const root=canonical(await read(args.address));
  requireValue(typeof root?.kind==='string' && sameKeys(root,{kind:0,manifest:0,members:0,executable:0}),'Invalid revision descriptor');
  const manifest=canonical(await read(address(root.manifest)));
  const verification=request.verification;
  requireValue(verification.members(memberKeys(root.members),memberKeys(manifest.members)),'Revision descriptor and manifest membership differ');
  const revision=id(manifest);
  requireValue(!Object.hasOwn(args,'revision') || verification.digest(args.revision,revision),'Expected revision differs from closure');
  const parts=Object.create(null);
  async function readMember(name){
    const links=root.members[name];
    requireValue(sameKeys(links,{model:0,markdown:0}),'Invalid member links');
    const model=canonical(await read(address(links.model)));
    const markdown=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await read(address(links.markdown)));
    const entry=manifest.members[name];
    requireValue(verification.digest(entry.model,id(model)) && verification.digest(entry.markdown,id(markdown)),'Member differs from revision manifest');
    return {model,markdown};
  }
  parts[ROOT]=await readMember(ROOT);
  requireValue(root.kind===descriptorKind(parts[ROOT].model),'Invalid revision descriptor');
  const target=inspectManifest(manifest,parts[ROOT].model,verification);
  for(const name of target.names)if(name!==ROOT)parts[name]=await readMember(name);
  const platform=parts.run.model.specification.platform;
  if(platform){
    const size=await walk(platform.engine.entry);
    requireValue(size===platform.engine.bytes,'Invalid platform closure size');
  }
  const bytes=await read(address(root.executable));
  requireValue(verification.digest(manifest.members.run.wasm,sha(bytes)),'Executable differs from revision manifest');
  const snapshot={manifest,part:(name,field)=>parts[name][field],executable:()=>bytes};
  const report=await inspectSnapshot(snapshot,revision,verification,target);verifiedSnapshot?.(snapshot);
  return {...report,address:args.address};
}
