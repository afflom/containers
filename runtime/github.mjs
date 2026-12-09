export async function publishRepository({revision,files},registration){
  const {repository,branch}=registration;
  if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)||branch!=='main')throw Error('Invalid mirror registration');
async function github(endpoint,method='GET',data,options={}){
  if(!process.env.GITHUB_TOKEN)throw Error('GitHub publication requires a configured credential');
  const r=await fetch('https://api.github.com/repos/'+repository+endpoint,{method,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+process.env.GITHUB_TOKEN,'Content-Type':'application/json','User-Agent':'afflom-containers'},body:data?JSON.stringify(data):undefined});
  if(r.status===404 && options.optional)return null;
  if(!r.ok)throw Error('GitHub '+method+' '+endpoint+' returned '+r.status);
  return r.json();
}

  const ref='/git/ref/heads/'+branch;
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
  await github('/git/refs/heads/'+branch,'PATCH',{sha:commit,force:false});
  if((await github(ref)).object.sha!==commit)throw Error('GitHub branch readback differs');
  return {revision,commit};
}


