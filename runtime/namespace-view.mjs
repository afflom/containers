// Resolve only the pinned descriptor, its manifest and the members the caller needs.
export async function namespaceView(codec, read, args, hashDocument) {
  const label = bytes => 'blake3:' + Array.from(bytes, x=>x.toString(16).padStart(2,'0')).join('');
  function link(value) {
    const cid=codec.CID.asCID(value);
    if(cid?.version!==1 || cid.code!==codec.code || cid.multihash.code!==0x1e || cid.multihash.size!==32)throw Error('Invalid κ link');
    return label(cid.multihash.digest);
  }
  let budget=16*1024*1024;
  async function object(entry) {
    const pieces=[];let length=0;
    while(entry){
      const raw=await read(entry);
      if(!raw || raw.length>262272 || label(codec.blake3(raw))!==entry)throw Error('Block κ mismatch or unavailable');
      budget-=raw.length;if(budget<0)throw Error('Namespace read exceeds bound');
      const block=codec.decode(raw),part=block.data;
      if(!(part instanceof Uint8Array)||part.length>262144||Object.keys(block).some(k=>k!=='data'&&k!=='next')||
        (block.next&&!part.length)||(pieces.length>0&&part.length!==262144))throw Error('Invalid sequence');
      pieces.push(part);length+=part.length;entry=block.next===undefined?null:link(block.next);
    }
    const bytes=new Uint8Array(length);let off=0;
    for(const p of pieces){bytes.set(p,off);off+=p.length;}
    const value=codec.decode(bytes),encoded=codec.encode(value);
    if(encoded.length!==length || !encoded.every((v,i)=>v===bytes[i]))throw Error('Noncanonical namespace object');
    return value;
  }
  const root=await object(args.address),manifest=await object(link(root.manifest));
  if(!manifest.members||!root.members)throw Error('Invalid revision descriptor');
  async function member(name){
    if(!Object.hasOwn(root.members,name)||!Object.hasOwn(manifest.members,name))throw Error('Unknown Prism');
    const document=await object(link(root.members[name].model));
    if(document.app?.name!==name || await hashDocument(document)!==manifest.members[name].model)throw Error('Prism differs from revision manifest');
    return document;
  }
  const suite=await member('uor-containers');
  if(suite.specification.revisionClosure.layout.kind!==root.kind)throw Error('Invalid revision kind');
  const authority=await member(suite.specification.releaseAuthority.component);
  if(authority.specification.namespacePolicy.namespace!==args.namespace)throw Error('Namespace differs from pinned revision');
  const result={namespace:args.namespace,address:args.address,revision:await hashDocument(manifest),members:Object.keys(manifest.members).sort()};
  if(args.name)result.document=await member(args.name);
  return result;
}
