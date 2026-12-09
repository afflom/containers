import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';

export const assetName='containers-client-linux-x86_64';
const sum=bytes=>createHash('sha256').update(bytes).digest('hex');
const raw=file=>Buffer.from(file.content,file.encoding==='base64'?'base64':'utf8');
const binary=bytes=>({mode:'100644',encoding:'base64',content:bytes.toString('base64')});

export function addReleaseImage(files,revision,store,platform,client) {
  const prefix='distribution/'+assetName;
  const blocks=[],enginePaths=new Set(),parts=[];
  const header=Buffer.from(client.launcher,'base64');
  files[prefix+'.elf']=binary(header);
  parts.push(prefix+'.elf');
  let offset=header.length,next=platform.engine.entry;
  while(next) {
    const path='blocks/'+next.slice(7),block=store.blocks.get(next);
    if(!block||!files[path]||enginePaths.has(path))throw Error('Incomplete release engine');
    blocks.push([path,block.bytes.length]);enginePaths.add(path);parts.push(path);
    offset+=block.bytes.length;next=block.next;
  }
  const seedFiles=Object.fromEntries(Object.entries(files).filter(([k])=>
    !enginePaths.has(k)&&(k==='run'||k==='workspace.json'||k==='client/contract.json'||
    ['runtime/','blocks/','objects/','media/','prisms/'].some(p=>k.startsWith(p)))));
  const seed=gzipSync(Buffer.from(JSON.stringify({files:seedFiles,blocks})),{level:9});
  const footer=Buffer.alloc(24);footer.writeBigUInt64LE(BigInt(header.length));footer.writeBigUInt64LE(BigInt(offset),8);footer.write('UORIMG01',16);
  parts.push(prefix+'.seed.gz',prefix+'.footer');
  files[prefix+'.seed.gz']=binary(seed); files[prefix+'.footer']=binary(footer);
  const hash=createHash('sha256');
  for(const path of parts)hash.update(raw(files[path]));
  const manifest={revision,name:assetName,platform:'linux-x86_64',size:offset+seed.length+footer.length,sha256:hash.digest('hex'),parts};
  files['distribution/client.json']={mode:'100644',encoding:'utf-8',content:JSON.stringify(manifest,null,2)+'\n'};
  files['index.html']={mode:'100644',encoding:'utf-8',content:client.page};
  return manifest;
}

export function releaseBytes(files) {
  const manifest=JSON.parse(files['distribution/client.json'].content);
  const bytes=Buffer.concat(manifest.parts.map(path=>raw(files[path])));
  if(bytes.length!==manifest.size || sum(bytes)!==manifest.sha256)throw Error('Release client digest mismatch');
  return {bytes,manifest};
}
