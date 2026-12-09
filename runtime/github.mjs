import {id,sha} from './store.mjs';
const repository='afflom/containers';
async function github(endpoint,method='GET',data,options={}){
  if(!process.env.GITHUB_TOKEN)throw Error('GitHub publication requires a configured credential');
  const r=await fetch('https://api.github.com/repos/'+repository+endpoint,{method,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+process.env.GITHUB_TOKEN,'Content-Type':'application/json','User-Agent':'afflom-containers'},body:data?JSON.stringify(data):undefined});
  if(r.status===404 && options.optional)return null;
  if(!r.ok)throw Error('GitHub '+method+' '+endpoint+' returned '+r.status);
  return r.json();
}
export async function publishRepository({revision,files}){
  const ref='/git/ref/heads/main';
  const parent=(await github(ref)).object.sha;
  const base=(await github('/git/commits/'+parent)).tree.sha;
  const tree=[];
  for(const [path,file] of Object.entries(files)){
    const item={path,mode:file.mode,type:'blob'};
    if(file.encoding==='base64')item.sha=(await github('/git/blobs','POST',{content:file.content,encoding:'base64'})).sha;
    else item.content=file.content;
    tree.push(item);
  }
  const target=(await github('/git/trees','POST',{tree})).sha;
  if(target===base)return {revision,commit:parent};
  const commit=(await github('/git/commits','POST',{message:'Publish workspace '+revision.slice(0,12),tree:target,parents:[parent]})).sha;
  await github('/git/refs/heads/main','PATCH',{sha:commit,force:false});
  if((await github(ref)).object.sha!==commit)throw Error('GitHub branch readback differs');
  return {revision,commit};
}


async function projectionAt(request,ref,revision,wasm){
  const file=await request('/contents/workspace.json?ref='+encodeURIComponent(ref));
  if(file.encoding!=='base64')throw Error('Invalid GitHub workspace manifest encoding');
  const snapshot=JSON.parse(Buffer.from(file.content,'base64'));
  if(snapshot.revision!==revision||id(snapshot.manifest)!==revision||snapshot.manifest.members?.run?.wasm!==wasm)
    throw Error('GitHub projection does not match the requested revision and executable');
  let artifact=await request('/contents/objects/'+wasm+'.wasm?ref='+encodeURIComponent(ref));
  if(artifact.encoding!=='base64' && artifact.type==='file' && /^[a-f0-9]{40}$/.test(artifact.sha))
    artifact=await request('/git/blobs/'+artifact.sha);
  if(artifact.encoding!=='base64' || typeof artifact.content!=='string' ||
     sha(Buffer.from(artifact.content,'base64'))!==wasm)
    throw Error('GitHub executable bytes differ from the requested artifact');
}

// Resolve an existing tag to a commit, including annotated tags.
async function taggedCommit(request,tag){
  const ref=await request('/git/ref/tags/'+encodeURIComponent(tag),'GET',undefined,{optional:true});
  if(!ref)return null;
  let object=ref.object;
  for(let i=0;object.type==='tag' && i<16;i++){
    object=(await request('/git/tags/'+object.sha)).object;
  }
  if(object.type!=='commit')throw Error('Release tag does not resolve to a commit');
  return object.sha;
}

export async function publishRelease({tag,revision,wasm},request=github){
  if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(tag)||tag.includes('..')||tag.endsWith('.')||tag.endsWith('.lock'))
    throw Error('Invalid release tag');
  const previous=await taggedCommit(request,tag);
  const commit=previous??(await request('/git/ref/heads/main')).object.sha;
  await projectionAt(request,commit,revision,wasm);
  const lookup='/releases/tags/'+encodeURIComponent(tag);
  let release=await request(lookup,'GET',undefined,{optional:true});
  if(!release){
    const body={tag_name:tag,target_commitish:commit,name:tag,
      body:'UOR Containers draft workspace revision '+revision+'\n\nRun WASM SHA-256: '+wasm,
      draft:false,prerelease:true};
    try{await request('/releases','POST',body);}
    catch(err){
      // A publisher can lose its response or race an identical request. Read back before deciding.
      release=await request(lookup,'GET',undefined,{optional:true});
      if(!release)throw err;
    }
  }
  release=await request(lookup);
  if(release.tag_name!==tag||release.draft||!release.prerelease||await taggedCommit(request,tag)!==commit)
    throw Error('Published release readback differs from the requested tag and commit');
  await projectionAt(request,commit,revision,wasm);
  return {revision,wasm_sha256:wasm,commit,tag,url:release.html_url};
}
