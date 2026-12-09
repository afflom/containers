import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const repo=process.argv[2];
const {publishRelease}=await import(pathToFileURL(path.join(repo,'runtime/github.mjs')));
const snapshot=JSON.parse(fs.readFileSync(path.join(repo,'workspace.json')));
const revision=snapshot.revision, wasm=snapshot.manifest.members.run.wasm;
const tag='draft-'+revision.slice(0,12);
const bytes=fs.readFileSync(path.join(repo,'objects',wasm+'.wasm'));
const base64=content=>({encoding:'base64',content:content.toString('base64')});

async function exercise(mode){
  let release=null,creates=0;
  async function request(endpoint,method,body){
    if(endpoint==='/git/ref/heads/main')return {object:{sha:'selected'}};
    if(endpoint==='/git/ref/tags/'+tag)return release?{object:{sha:'selected',type:'commit'}}:null;
    if(endpoint==='/contents/workspace.json?ref=selected')return base64(Buffer.from(JSON.stringify(snapshot)));
    if(endpoint==='/contents/objects/'+wasm+'.wasm?ref=selected'){
      if(mode==='large')return {type:'file',encoding:'none',sha:'a'.repeat(40)};
      if(mode==='missing')throw Error('Missing object');
      return base64(mode==='damaged'?Buffer.from('damaged'):bytes);
    }
    if(endpoint==='/git/blobs/'+'a'.repeat(40))return base64(bytes);
    if(endpoint==='/releases/tags/'+tag)return release;
    if(endpoint==='/releases' && method==='POST'){
      assert.equal(body.target_commitish,'selected');
      creates++;release={tag_name:tag,draft:false,prerelease:true,html_url:'test'};return release;
    }
    throw Error('Unexpected provider operation '+endpoint);
  }
  const publish=()=>publishRelease({revision,wasm,tag},request);
  if(['missing','damaged'].includes(mode)){
    await assert.rejects(publish,/Missing object|executable bytes differ/);
    assert.equal(creates,0);
  }else{
    assert.equal((await publish()).commit,'selected');
    assert.equal((await publish()).wasm_sha256,wasm);
    assert.equal(creates,1);
  }
}
for(const mode of ['inline','large','missing','damaged'])await exercise(mode);
