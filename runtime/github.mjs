import {releaseBytes} from './release-image.mjs';
import {id,sha} from './store.mjs';
const repository='afflom/containers';
async function github(endpoint,method='GET',data,options={}){
  if(!process.env.GITHUB_TOKEN)throw Error('GitHub publication requires a configured credential');
  const r=await fetch('https://api.github.com/repos/'+repository+endpoint,{method,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+process.env.GITHUB_TOKEN,'Content-Type':'application/json','User-Agent':'afflom-containers'},body:data?JSON.stringify(data):undefined});
  if(r.status===404 && options.optional)return null;
  if(!r.ok)throw Error('GitHub '+method+' '+endpoint+' returned '+r.status);
  return r.json();
}
export async function publishRepository({revision,files},{review=false}={}){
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
  if(review){
    const name='prism/'+revision, ref='/git/ref/heads/'+name;
    const existing=await github(ref,'GET',undefined,{optional:true});
    if(existing){
      const commit=existing.object.sha;
      if((await github('/git/commits/'+commit)).tree.sha!==target)throw Error('Immutable Prism review differs');
      return {revision,commit};
    }
    const commit=(await github('/git/commits','POST',{message:'Review Prism '+revision.slice(0,12),tree:target,parents:[parent]})).sha;
    await github('/git/refs','POST',{ref:'refs/heads/'+name,sha:commit});
    if((await github(ref)).object.sha!==commit)throw Error('Prism review readback differs');
    return {revision,commit};
  }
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

export async function publishClientRelease({tag,revision,wasm,view},request=github){
  const intent=JSON.parse(view.files['distribution/request.json'].content);
  if(intent.tag!==tag || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(tag) || tag.includes('..') || tag.endsWith('.lock') || tag.endsWith('.'))throw Error('Release tag differs from modeled intent');
  const {bytes,manifest}=releaseBytes(view.files);
  if(manifest.revision!==revision)throw Error('Release client revision differs');
  if(process.env.CONTAINERS_RELEASE_PROVIDER==='github-actions'){
    const receipt=await publishRepository(view);
    return {...receipt,tag,wasm_sha256:wasm,url:'https://github.com/'+repository+'/releases/tag/'+encodeURIComponent(tag),state:'submitted',client_sha256:manifest.sha256};
  }
  const prev=await taggedCommit(request,tag);
  const commit=prev??process.env.GITHUB_SHA??(await request('/git/ref/heads/main')).object.sha;
  if(!/^[0-9a-f]{40}$/.test(commit))throw Error('Invalid release commit');
  await projectionAt(request,commit,revision,wasm);
  const index=await request('/contents/distribution/client.json?ref='+commit);
  if(index.encoding!=='base64'||Buffer.from(index.content,'base64').toString()!==view.files['distribution/client.json'].content)throw Error('Release manifest differs from mirror');
  const lookup='/releases/tags/'+encodeURIComponent(tag);
  let release=await request(lookup,'GET',undefined,{optional:true});
  if(!release){
    // GitHub lists drafts for a publisher even when the tag endpoint is not yet visible.
    const drafts=await request('/releases?per_page=100');
    release=drafts.find(r=>r.tag_name===tag);
  }
  if(!release)release=await request('/releases','POST',{tag_name:tag,target_commitish:commit,name:tag,draft:true,prerelease:true,
    body:'Containers client for Linux x86-64.\n\nWorkspace revision: '+revision+'\n\nClient SHA-256: '+manifest.sha256+'\n\nDownload the binary, make it executable and start it with the run command.'});
  if(release.draft && release.target_commitish!==commit)throw Error('Release draft targets another commit');
  const existing=release.assets?.find(a=>a.name===manifest.name);
  if(!existing){
    if(!release.draft)throw Error('Published release lacks its modeled client');
    const upload=await fetch('https://uploads.github.com/repos/'+repository+'/releases/'+release.id+'/assets?name='+encodeURIComponent(manifest.name),{
      method:'POST',redirect:'error',headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,'Content-Type':'application/octet-stream','User-Agent':'afflom-containers'},body:bytes});
    if(!upload.ok)throw Error('Release asset upload returned '+upload.status);
  }
  const check=record=>{
    const asset=record.assets.find(a=>a.name===manifest.name);
    if(asset?.size!==bytes.length||asset.state!=='uploaded'||asset.digest!=='sha256:'+manifest.sha256)throw Error('Published client identity differs');return asset;
  };
  release=await request('/releases/'+release.id);check(release);
  if(release.draft)await request('/releases/'+release.id,'PATCH',{draft:false,prerelease:true});
  release=await request(lookup);
  const asset=check(release);
  if(release.draft||release.tag_name!==tag||await taggedCommit(request,tag)!==commit)throw Error('Release tag readback failed');
  return {revision,commit,tag,wasm_sha256:wasm,url:release.html_url,state:'published',client_sha256:manifest.sha256,client_url:asset.browser_download_url};
}
