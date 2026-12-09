import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {sequenceRoot} from './blocks.mjs';
import {encode} from './vendor/block-codecs.mjs';

export function generations(store,folder,platform,bootRunning) {
  const seed=store.part(store.seed.revision,'run','model').specification;
  const native=fs.readFileSync(path.join(folder,'run'));
  if(!native.equals(Buffer.from(seed.platform.bootstrap,'base64')))throw Error('Projected bootstrap differs from Run');
  const engine=process.versions.bun;
  if(process.env.CONTAINERS_LOADED_ENGINE!==seed.platform.engine.entry || engine!==seed.platform.version)throw Error('Loaded platform differs from Run');
  const bootstrap=sequenceRoot(native,store.blocks.keep);
  const stable=['runtime/host.mjs','runtime/activation.mjs'];
  for(const name of stable)if(fs.readFileSync(path.join(folder,name),'utf8')!==seed.hostSources[name])throw Error('Projected host differs: '+name);
  const cache=new Map();
  process.once('exit',()=>{for(const service of cache.values())fs.rmSync(service.dir,{recursive:true,force:true});});
  let serving,attempt,pending;
  const live=()=>serving.context;
  async function load(revision) {
    const run=store.part(revision,'run','model').specification;
    if(run.platform.bootstrap!==seed.platform.bootstrap || JSON.stringify(run.platform.engine)!==JSON.stringify(seed.platform.engine) ||
       run.platform.version!==engine || stable.some(n=>run.hostSources[n]!==seed.hostSources[n]))
      throw Error('Revision requires its projected native bootstrap');
    const files=Object.entries(run.hostSources).filter(([name])=>name!=='run').sort(([a],[b])=>a<b?-1:1);
    const components=[];
    for(const [name,text] of files){
      if(!/^runtime\/(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(name))throw Error('Invalid implementation path');
      components.push([name,sequenceRoot(Buffer.from(text),store.blocks.keep)]);
    }
    const host=sequenceRoot(encode({modules:components,bootstrap,engine:run.platform.engine.entry}),store.blocks.keep);
    let service=cache.get(host);
    if(!service){
      const dir=fs.mkdtempSync(path.join(os.tmpdir(),'containers-'));
      try {
        for(const [name,text] of files){
          const target=path.join(dir,name);
          fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,text,{flag:'wx',mode:0o400});
        }
        const module=await import(pathToFileURL(path.join(dir,'runtime/service.mjs')).href);
        service={module,dir,refs:0};
      }catch(error){fs.rmSync(dir,{recursive:true,force:true});throw error;}
      cache.set(host,service);
    }
    service.refs++;
    function release(){
      if(--service.refs===0){cache.delete(host);fs.rmSync(service.dir,{recursive:true,force:true});}
    }
    let result;
    try{result=await service.module.prepare(store,revision,platform,live,status,bootRunning);}
    catch(error){release();throw error;}
    const implementation=sequenceRoot(encode({host,dispatch:result.context.executableAddress}),store.blocks.keep);
    Object.assign(result.context,{hostAddress:host,implementationAddress:implementation});
    return {context:result.context,resume:result.resume,stop(){result.stop();release();},
      async handle(req,res){service.refs++;try{return await result.handle(req,res);}finally{release();}}};
  }
  function identity(gen){
    const c=gen.context;
    return {revision:c.revision,executable:c.executableAddress,implementation:c.implementationAddress,host:c.hostAddress,bootstrap,engine:seed.platform.engine.entry};
  }
  function status(){
    return {accepted:store.head(),serving:identity(serving),state:attempt?.error?'failed':pending?'activating':'active',
      ...(attempt?.error?{failed:attempt.revision,reason:attempt.error}:{})};
  }
  async function refresh(){
    for(;;){
      const wanted=store.head();
      if(attempt?.revision===wanted && serving)return serving;
      if(!pending){
        pending=(async()=>{
          let candidate=wanted;
          for(;;){
            let next;
            try{next=await load(candidate);}
            catch(error){
              if(candidate===wanted)attempt={revision:wanted,error:error.message};
              if(serving)return;
              if(candidate===store.seed.revision)throw error;
              candidate=store.readRevision(candidate).base;
              continue;
            }
            if(store.head()!==wanted){next.stop();return;}
            const previous=serving;
            serving=next;
            if(candidate===wanted)attempt={revision:wanted};
            previous?.stop();
            next.resume();
            return;
          }
        })().finally(()=>{pending=undefined;});
      }
      await pending;
    }
  }
  return {refresh,status};
}
