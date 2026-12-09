import {localParticipant} from './participant-identity.mjs';
import {describeRevision} from './revision-closure.mjs';
import {blockStore} from './blocks.mjs';
import {jsonAddress} from './resolver.mjs';
import {suiteApi} from './suite.mjs';
import {renderClient} from './contract.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {markdown,renderServer} from './render.mjs';

export const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const id=v=>sha(JSON.stringify(sorted(v)));
export const ROOT='uor-containers';
function check(condition,msg){if(!condition)throw Error(msg);}
function safeHash(x){check(typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),'Invalid object reference');return x;}
function readJSON(file){return JSON.parse(fs.readFileSync(file));}
export function openStore(folder,sources){
  const file=(...s)=>path.join(folder,...s);
  const seed=readJSON(file('workspace.json'));
  const objDir=file('.uor','objects'), nextDir=file('.uor','successors');
  const generatorFiles=['runtime/render.mjs','runtime/vendor/watr.mjs','runtime/policy-model.mjs','runtime/vendor/policy-xml.mjs',
    ...(sources?Object.keys(sources).filter(n=>n.startsWith('runtime/prism/')).map(n=>n.slice(14)):fs.readdirSync(file('runtime','prism'),{recursive:true}))
      .filter(name=>name.endsWith('.mjs')).sort().map(name=>'runtime/prism/'+name)];
  const renderer=id(generatorFiles.map(name=>[name,sha(sources?sources[name]:fs.readFileSync(file(name)))]));
  const validName=n=>/^[a-z][a-z0-9-]*$/.test(n);
  const equal=(a,b)=>a===b;
  function readRevision(rev,matches=equal){
    safeHash(rev);
    const m=rev===seed.revision?seed.manifest:readJSON(path.join(objDir,rev));
    check(matches(rev,id(m)),'Revision integrity check failed');return m;
  }
  function head(){
    let rev=seed.revision;
    const seen=new Set();
    for(;;){
      check(!seen.has(rev),'Revision cycle');seen.add(rev);
      let next;try{next=fs.readFileSync(path.join(nextDir,safeHash(rev)),'utf8');}catch(e){if(e.code==='ENOENT')return rev;throw e;}
      check(readRevision(next).base===rev,'Invalid successor');rev=next;
    }
  }
  function memberPart(manifest,n,k,matches=equal){
    check(validName(n),'Invalid Prism name');
    const hash=manifest.members[n]?.[k];safeHash(hash);
    let v;
    if(seed.manifest.members[n]?.[k]===hash){
      v=k==='model'?readJSON(file('prisms',n+'.json')):fs.readFileSync(file('media',n+'.md'),'utf8');
    }else v=readJSON(path.join(objDir,hash));
    check(matches(hash,id(v)),'Object integrity check failed for '+n);return v;
  }
  function executableBytes(manifest,matches=equal){
    const key=manifest.members.run?.wasm; safeHash(key);
    const f=key===seed.manifest.members.run.wasm?file('objects',key+'.wasm'):path.join(objDir,key+'.wasm');
    const b=fs.readFileSync(f);check(matches(key,sha(b)),'WASM integrity check failed');return b;
  }
  function snapshot(revision,matches=equal) {
    const manifest = readRevision(revision,matches);
    return {manifest, part:(name,kind)=>memberPart(manifest,name,kind,matches), executable:()=>executableBytes(manifest,matches)};
  }
  const part = (revision,name,kind) => memberPart(readRevision(revision),name,kind);
  const executable = revision => executableBytes(readRevision(revision));
  function spec(rev){
    const m=readRevision(rev);
    return [ROOT,...Object.keys(m.members).filter(n=>n!==ROOT).sort()].map(n=>part(rev,n,'markdown')).join('\n\n');
  }
  function syncDirectory(dir){
    const fd=fs.openSync(dir,'r');
    try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  }
  function writeOnce(dir,key,bytes,durable=false){
    const created=fs.mkdirSync(dir,{recursive:true});
    if(created && durable){
      for(let child=dir;;child=path.dirname(child)){
        syncDirectory(path.dirname(child));
        if(child===created)break;
      }
    }
    const tmp=path.join(dir,'.'+randomUUID());
    fs.writeFileSync(tmp,bytes,{flag:'wx',flush:durable});
    try{fs.linkSync(tmp,path.join(dir,key));return true;}
    catch(e){if(e.code==='EEXIST')return false;throw e;}
    finally{fs.unlinkSync(tmp);if(durable)syncDirectory(dir);}
  }
  let accepted;
  function currentAddress(revision=head()){
    if(accepted?.revision!==revision){
      accepted={revision,...describeRevision(snapshot(revision),blocks.keep)};
    }
    return accepted.address;
  }
  function matchesHead(key){
    const current=head();
    return key===current || (typeof key==='string' && key.startsWith('blake3:') && key===currentAddress(current));
  }
  async function apply(expected,changes,authorize){
    authorize();
    check(matchesHead(expected),'Stale base revision');
    const base=head();
    const base_address=currentAddress(base);
    const prior=accepted;
    check(changes && typeof changes==='object'&&!Array.isArray(changes)&&Object.keys(changes).length,'Missing Prism changes');
    const before=readRevision(base);
    const docs=Object.fromEntries(Object.keys(before.members).map(n=>[n,part(base,n,'model')]));
    for(const [n,d] of Object.entries(changes)){check(validName(n)&&d.app?.name===n,'Invalid member');docs[n]=d;}
    const root=docs[ROOT].specification;
    check(JSON.stringify([ROOT,...root.members].sort())===JSON.stringify(Object.keys(docs).sort()),'Incomplete suite');
    const candidateApi=suiteApi(docs);
    if(!candidateApi.policy) throw Error('Missing selected workspace access policy');
    renderClient(docs[ROOT],docs.run,docs.client,base,candidateApi);
    check(root.executable?.component==='run'&&root.executable?.mediaType==='application/wasm','Invalid executable binding');
    const ids=Object.fromEntries(Object.entries(docs).map(([n,d])=>[n,id(d)]));
    if(Object.keys(before.members).length===Object.keys(docs).length &&
       Object.entries(ids).every(([name,identity])=>before.members[name]?.model===identity))
      return {revision:base,base,base_address,address:base_address,built:[],members:before.members,release:'pending'};
    // Containment points from the root to its members. Authorization consumes the
    // referenced policy model and its own imports. Parent names identify scope.
    const dependencies=new Map();
    function inputsFor(name,visiting=new Set()){
      if(dependencies.has(name))return dependencies.get(name);
      if(visiting.has(name))throw Error('Cyclic render dependency at '+name);
      visiting.add(name);
      const spec=docs[name].specification;
      const imports=Object.fromEntries(spec.imports.map(key=>{
        if(!Object.hasOwn(root.standardImports,key))throw Error('Unknown imported source '+key);
        return [key,id(root.standardImports[key])];
      }));
      const references=new Set(name===ROOT ? root.members : []);
      if(spec.authorization)references.add(spec.authorization.owner);
      const bound=Object.create(null);
      for(const dependency of references){
        if(!Object.hasOwn(docs,dependency))throw Error('Unresolved component dependency '+dependency);
        bound[dependency]=inputsFor(dependency,visiting);
      }
      visiting.delete(name);
      const inputs=id([ids[name],imports,bound,renderer]);
      dependencies.set(name,inputs);
      return inputs;
    }
    const entries={},built=[];
    for(const [n,d] of Object.entries(docs)){
      const s=d.specification;
      for(const k of s.imports)check(Object.hasOwn(root.standardImports,k),'Unknown imported source');
      if(n!=='access-control')check(s.authorization?.owner==='access-control'&&s.authorization.binding==='policyReference'&&Object.hasOwn(docs['access-control'].specification,'policyReference'),'Unresolved authorization');
      if(s.renewal)check(s.renewal.permission==='access-control.policyReference'&&id(s.renewal.effects.republished)===id(['discovery'])&&['routingSource','pinningSource'].every(k=>s.imports.includes(s.renewal[k].import)),'Invalid renewal binding');
      const prev=before.members[n];
      const inputs=inputsFor(n);
      if(prev?.inputs===inputs){entries[n]=prev;continue;}
      const md=await markdown(d);
      entries[n]={model:ids[n],markdown:id(md),inputs};
      writeOnce(objDir,ids[n],JSON.stringify(sorted(d)));writeOnce(objDir,id(md),JSON.stringify(md));built.push(n);
      if(n==='run'){const bytes=renderServer(d,candidateApi.policy);entries[n].wasm=sha(bytes);writeOnce(objDir,sha(bytes)+'.wasm',bytes);}
    }
    if(!built.length)return {revision:base,base,base_address,address:base_address,built,members:entries,release:'pending'};
    for(const [name, entry] of Object.entries(entries)) {
      const previous=before.members[name];
      if (entry.kappa === undefined) {
        const kappa = previous?.model === entry.model && previous.kappa ? previous.kappa : await jsonAddress(docs[name]);
        entries[name] = {...entry,kappa};
      }
    }
    const governing=part(base,ROOT,'model').specification.releaseAuthority;
    const namespace=governing&&part(base,governing.component,'model').specification.namespacePolicy?.namespace;
    const requester=namespace?localParticipant({releaseRecords,blocks},namespace):null;
    const manifest={base,members:entries,...(requester?{requester}:{})};const revision=id(manifest);
    writeOnce(objDir,revision,JSON.stringify(sorted(manifest)));
    const next=describeRevision(snapshot(revision),blocks.keep,prior);
    authorize();
    check(writeOnce(nextDir,base,revision),'Stale base revision');
    accepted={revision,...next};
    return {revision,base,requester,address:next.address,base_address,members:entries,built,release:'pending'};
  }
  // Intent records survive client disconnects and do not advance the specification root.
  const marker=(kind,intent)=>file('.uor','distribution',id([kind,intent]));
  function pinRecord(intent){
    const stored=readJSON(marker('record',intent));
    check(stored.intent===intent,'Intent identity mismatch');
    return {...stored,withdrawn:fs.existsSync(marker('withdraw',intent)),network:'offline',evidence:[]};
  }
  function requestPin(record,retentionProfile){
    const dir=file('.uor','distribution');
    const value=retentionProfile?{...record,retentionProfile}:record;
    const written=writeOnce(dir,id(['record',record.intent]),JSON.stringify(sorted(value)),true);
    if(!written){
      const {retentionProfile:existing,...prior}=readJSON(marker('record',record.intent));
      check(id(prior)===id(record),'Intent already identifies a different request');
    }
    return pinRecord(record.intent);
  }
  function withdrawPin(intent){
    pinRecord(intent);
    writeOnce(file('.uor','distribution'),id(['withdraw',intent]),JSON.stringify({intent}),true);
    return pinRecord(intent);
  }
  function retentionIntents(){
    const dir=file('.uor','distribution');
    if(!fs.existsSync(dir))return [];
    return fs.readdirSync(dir).filter(name=>/^[a-f0-9]{64}$/.test(name)).flatMap(name=>{
      let value;
      try{value=readJSON(path.join(dir,name));}
      catch(error){if(error instanceof SyntaxError || error.code==='ENOENT')return [];throw error;}
      return value.retentionProfile==='revision-closure' && id(['record',value.intent])===name &&
        !fs.existsSync(marker('withdraw',value.intent))?[value.intent]:[];
    });
  }
  function confirmRetention(target,revision,blocks){
    const key=id(['confirmed',target.intent]), dir=file('.uor','distribution');
    const confirmation={...target,revision,blocks};
    if(fs.existsSync(path.join(dir,key)) || !writeOnce(dir,key,JSON.stringify(confirmation),true))
      check(id(readJSON(path.join(dir,key)))===id(confirmation),'Pin confirmation binding differs');
  }
  const confirmedRetention=intent=>fs.existsSync(marker('confirmed',intent));
  // Routing observations and pin commitments have separate lifetimes.
  const routing=file('.uor','distribution','routing');
  const servable=new Map();
  function replaceRecord(dir,name,value){
    fs.mkdirSync(dir,{recursive:true});
    const tmp=path.join(dir,'.'+randomUUID());
    try{
      fs.writeFileSync(tmp,JSON.stringify(value),{flag:'wx',flush:true});
      fs.renameSync(tmp,path.join(dir,name));syncDirectory(dir);
    }finally{fs.rmSync(tmp,{force:true});}
  }
  function records(dir){
    if(!fs.existsSync(dir))return [];
    return fs.readdirSync(dir).filter(n=>/^[0-9a-f]{64}$/.test(n)).map(n=>readJSON(path.join(dir,n)));
  }
  const keyOf=address=>{
    if(!/^blake3:[a-f0-9]{64}$/.test(address))throw Error('Invalid routing address');
    return address.slice(7);
  };
  function providerRecords(address){return records(path.join(routing,'providers',keyOf(address)));}
  function keepProvider(address,provider,expires){
    replaceRecord(path.join(routing,'providers',keyOf(address)),sha(provider),{address,provider,expires});
  }
  const pending=new Map();
  function storedRecord(kind,address){
    try{return readJSON(path.join(routing,kind,keyOf(address)));}
    catch(error){if(error.code==='ENOENT')return null;throw error;}
  }
  function confirmedAdvertisement(address,provider){
    const entry=storedRecord('confirmed',address),receipt=entry?.receipt??entry;
    if(receipt?.address!==address || receipt.provider!==provider ||
       !(receipt.expires>Date.now()) || !receipt.acknowledged?.length)return null;
    return receipt;
  }
  function stageAdvertisement(record){
    let attempts=pending.get(record.address);
    if(!attempts){attempts=new Set();pending.set(record.address,attempts);}
    attempts.add(record);
    return ()=>{
      attempts.delete(record);
      if(!attempts.size)pending.delete(record.address);
    };
  }
  function canConfirm(address,provider){
    for(const record of pending.get(address)??[]){
      if(record.provider===provider && record.expires>Date.now())return true;
    }
    return !!confirmedAdvertisement(address,provider);
  }
  function rememberBlocks(receipt,blocks){
    if(!(receipt.expires>Date.now()))return;
    for(const address of blocks){
      const key=receipt.provider+' '+address;
      servable.set(key,Math.max(servable.get(key)??0,receipt.expires));
    }
  }
  function recordAdvertisement(receipt,blocks){
    replaceRecord(path.join(routing,'confirmed'),keyOf(receipt.address),{receipt,blocks});
    rememberBlocks(receipt,blocks);
  }
  function canServe(address,provider){
    const key=provider+' '+address;
    if((servable.get(key)??0)>Date.now())return true;
    servable.delete(key);return false;
  }
  for(const entry of records(path.join(routing,'confirmed'))){
    if(entry.receipt){
      rememberBlocks(entry.receipt,entry.blocks);
    }else if(entry.expires>Date.now() && entry.acknowledged?.length){
      // Older receipts kept the verified block manifest in the local record.
      const manifest=storedRecord('local',entry.address);
      if(manifest?.provider===entry.provider && manifest.revision===entry.revision &&
         manifest.blocks.length===entry.blocks)rememberBlocks(entry,manifest.blocks);
    }
  }
  const disclosure=file('.uor','distribution','public');
  function names(dir){
    try{return fs.readdirSync(dir);}
    catch(error){if(error.code==='ENOENT')return [];throw error;}
  }
  function latestDisclosure(address){
    const dir=path.join(disclosure,'roots',keyOf(address));
    const exists=version=>fs.existsSync(path.join(dir,String(version).padStart(12,'0')));
    let version=0, upper=1;
    while(exists(upper)){version=upper;upper*=2;}
    while(upper-version>1){
      const mid=Math.floor((upper+version)/2);
      if(exists(mid))version=mid;else upper=mid;
    }
    if(!version)return {address,version,state:'private',expires:0,blocks:0};
    return readJSON(path.join(dir,String(version).padStart(12,'0')));
  }
  function publicState(address){
    const record=latestDisclosure(address);
    if(record.state==='public' && record.expires<=Date.now())return {...record,state:'expired'};
    return record;
  }
  function setPublicState(address,expected,expires,members){
    const version=expected+1;
    if(publicState(address).version!==expected)throw Error('Stale disclosure version');
    if(expires && expires<=Date.now())throw Error('Disclosure deadline has elapsed');
    // Index immutable membership first. Incomplete changes can never authorize a read.
    for(const member of members){
      writeOnce(path.join(disclosure,'members',keyOf(member)),keyOf(address),'',true);
    }
    const record={address,version,state:expires?'public':'private',expires,blocks:members.size};
    if(!writeOnce(path.join(disclosure,'roots',keyOf(address)),String(version).padStart(12,'0'),JSON.stringify(record),true))
      throw Error('Stale disclosure version');
    return record;
  }
  function coveringDeadline(address){
    let deadline=0;
    for(const root of names(path.join(disclosure,'members',keyOf(address)))){
      if(!/^[0-9a-f]{64}$/.test(root))continue;
      const record=latestDisclosure('blake3:'+root);
      if(record.state==='public')deadline=Math.max(deadline,record.expires);
    }
    return deadline;
  }
  // Only blocks referenced by a committed chain entry are public IPNI representations.
  const adDir=file('.uor','distribution','ipni');
  const contexts=new Map(), committed=new Set();
  let lastAd=null;
  function advertisementChain(){
    for(;;){
      const seq=(lastAd?.seq??0)+1;
      let item;
      try{item=readJSON(path.join(adDir,'chain',String(seq)));}
      catch(e){if(e.code==='ENOENT')break;throw e;}
      if(item.seq!==seq || item.previous!==(lastAd?.cid??null))throw Error('Broken IPNI chain');
      for(const cid of item.links)committed.add(cid);
      contexts.set(item.address,item);
      lastAd=item;
    }
    return {head:lastAd,contexts};
  }
  const advertisements={
    chain:advertisementChain,
    append(record,parts){
      for(const {cid,bytes} of parts)writeOnce(path.join(adDir,'blocks'),cid,bytes,true);
      return writeOnce(path.join(adDir,'chain'),String(record.seq),JSON.stringify(record),true);
    },
    block(cid){
      advertisementChain();
      return committed.has(cid)?fs.readFileSync(path.join(adDir,'blocks',cid)):null;
    },
    delivered(cid,indexer){
      try{return readJSON(path.join(adDir,'delivery',id([cid,indexer]))).at;}
      catch(e){if(e.code==='ENOENT')return 0;throw e;}
    },
    acknowledge(cid,indexer){replaceRecord(path.join(adDir,'delivery'),id([cid,indexer]),{at:Date.now()});}
  };
  const blocks=blockStore(folder);
  const releaseDir=file('.uor','release-records');
  const releaseRecords={
    candidates(kind='candidate'){
      if(!['candidate','change-submission'].includes(kind))throw Error('Unknown release index');
      let names;try{names=fs.readdirSync(releaseDir);}catch(e){if(e.code==='ENOENT')return [];throw e;}
      const keys=[];
      for(const name of names){
        if(!/^[0-9a-f]{64}$/.test(name))continue;
        const address=fs.readFileSync(path.join(releaseDir,name),'utf8');
        const block=blocks.get(address);
        if(!block||block.next)continue;
        const row=JSON.parse(Buffer.from(block.data).toString('utf8'));
        if(typeof row.proposal==='string' && name===id([kind,row.proposal]))keys.push(row.proposal);
      }
      return keys.sort();
    },
    get(kind,key){
      try{const value=fs.readFileSync(path.join(releaseDir,id([kind,key])),'utf8');if(!/^blake3:[0-9a-f]{64}$/.test(value))throw Error('Invalid release record');return value;}
      catch(error){if(error.code==='ENOENT')return null;throw error;}
    },
    put(kind,key,address){if(!blocks.get(address))throw Error('Missing release record block');return writeOnce(releaseDir,id([kind,key]),address,true);}
  };
  return {releaseRecords,advertisements,blocks,seed,head,publicState,setPublicState,coveringDeadline,providerRecords,keepProvider,stageAdvertisement,confirmedAdvertisement,canConfirm,recordAdvertisement,canServe,currentAddress,matchesHead,readRevision,snapshot,part,executable,spec,apply,requestPin,pinRecord,withdrawPin,retentionIntents,confirmRetention,confirmedRetention};
}
