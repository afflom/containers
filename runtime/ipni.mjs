import {readFileSync} from 'node:fs';
import {createPrivateKey,sign} from 'node:crypto';
import {isIP} from 'node:net';
import {CID,digest,blake3,encode} from './vendor/block-codecs.mjs';
import {addressOf,blockLink} from './blocks.mjs';
import {verifyClosure} from './revision-closure.mjs';
import {enforce} from './policy.mjs';

const topic='/indexer/ingest/mainnet';
const rawType='application/vnd.ipld.raw';
const jsonType='application/vnd.ipld.dag-json';
function ipniBlock(codec,value){
  const bytes=codec.jsonBytes(value);
  return {cid:CID.createV1(0x0129,digest(0x1e,blake3(bytes))).toString(),bytes};
}
function gatewayAddress(origin){
  const url=new URL(origin), hostname=url.hostname.replace(/^\[|\]$/g,'');
  const family=isIP(hostname);
  return '/'+(family===4?'ip4':family===6?'ip6':'dns')+'/'+hostname+'/tcp/'+(url.port||'443')+'/tls/http';
}
async function identity(){
  const codec=await import('./vendor/ipni-codecs.mjs');
  const key=createPrivateKey(readFileSync(process.env.CONTAINERS_IPNI_KEY));
  if(key.asymmetricKeyType!=='ed25519')throw Error('IPNI requires an Ed25519 provider key');
  const jwk=key.export({format:'jwk'}),raw=Buffer.from(jwk.x,'base64url');
  const pub=Buffer.concat([Buffer.from([8,1,18,32]),raw]);
  const priv=Buffer.concat([Buffer.from([8,1,18,64]),Buffer.from(jwk.d,'base64url'),raw]);
  const peer=await codec.peerIdFromKeys(pub,priv);
  const address=gatewayAddress(process.env.CONTAINERS_PUBLIC_ORIGIN);
  return {codec,key,pub,peer,address,provider:new codec.Provider({peerId:peer,addresses:[address],protocol:'http'})};
}
export function createPublisher(store,current){
  const indexer=process.env.CONTAINERS_IPNI_INDEXER;
  const db=store.advertisements;
  let signer,busy=false;
  if(indexer){
    const url=new URL(indexer);
    if(url.origin!==indexer || url.protocol!=='https:' || !process.env.CONTAINERS_PUBLIC_ORIGIN || !process.env.CONTAINERS_IPNI_KEY)
      throw Error('Public announcement requires an HTTPS indexer origin, public listener and provider key');
  }
  function permit(){
    if(!indexer || !current().docs.distribution.specification.clauses.some(c=>c.id==='DIST-14'))
      throw Error('Public announcement is disabled');
    enforce(current().suite.policy,'routing.public.announce','operator',{destination:indexer});
  }
  async function actor(){
    permit();
    signer??=identity();
    return signer;
  }
  async function append(address,version,members,remove){
    const who=await actor();
    for(let attempt=0;attempt<8;attempt++){
      const {head,contexts}=db.chain(), prior=contexts.get(address);
      if(head && (head.provider!==who.peer.toString() || head.origin!==process.env.CONTAINERS_PUBLIC_ORIGIN))
        throw Error('IPNI chain belongs to another provider identity or origin');
      if(remove && (!prior || prior.remove || prior.version!==version))return prior;
      const committed=store.publicState(address);
      if(!remove && (committed.state!=='public' || committed.version!==version))throw Error('Public disclosure changed');
      if(!remove && prior?.version===version && !prior.remove)return prior;
      const parts=[];
      let entries=null;
      for(let i=0;i<members.length;i+=1024){
        const chunk={Entries:members.slice(i,i+1024).map(k=>blockLink(k).multihash.bytes)};
        if(entries)chunk.Next=entries;
        const part=ipniBlock(who.codec,chunk);parts.push(part);entries=CID.parse(part.cid);
      }
      const ad=new who.codec.Advertisement({previous:head?CID.parse(head.cid):null,providers:who.provider,
        entries,context:blockLink(address).multihash.bytes,remove});
      const part=ipniBlock(who.codec,await ad.encodeAndSign());parts.push(part);
      permit();
      const state=store.publicState(address);
      if(!remove && (state.state!=='public' || state.version!==version))throw Error('Public disclosure changed');
      const record={address,version,remove,cid:part.cid,provider:who.peer.toString(),origin:process.env.CONTAINERS_PUBLIC_ORIGIN,
        previous:head?.cid??null,seq:(head?.seq??0)+1,links:parts.map(p=>p.cid)};
      if(db.append(record,parts))return record;
    }
    throw Error('IPNI chain advanced concurrently; retry');
  }
  async function deliver(){
    const who=await actor(),head=db.chain().head;
    if(!head)return;
    if(head.provider!==who.peer.toString() || head.origin!==process.env.CONTAINERS_PUBLIC_ORIGIN)throw Error('IPNI provider identity mismatch');
    const last=db.delivered(head.cid,indexer);
    if(last && Date.now()-last<current().docs.distribution.specification.publicDisclosure.publisher.reannounceIntervalMs)return {head:head.cid,status:'submitted'};
    const addr=who.codec.multiaddr(who.address+'/p2p/'+who.peer.toString());
    const body=encode([CID.parse(head.cid),[addr.bytes],new Uint8Array()]);
    permit();
    let response;
    try{
      response=await fetch(new URL('/announce',indexer),{method:'PUT',body,headers:{'content-type':'application/octet-stream'},
        credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000)});
      await response.body?.cancel();
    }catch{return {head:head.cid,status:'pending'};}
    if(!current().docs.distribution.specification.publicDisclosure.publisher.success.includes(response.status))return {head:head.cid,status:'pending'};
    db.acknowledge(head.cid,indexer);
    return {head:head.cid,status:'submitted'};
  }
  async function advertise(request){
    permit();
    const address=request.args.address,state=store.publicState(address);
    if(state.state!=='public')throw Error('An active public disclosure is required');
    const members=new Set();
    await verifyClosure({...request,args:{address,scope:'local'}},k=>members.add(k));
    const item=await append(address,state.version,[...members].sort(),false);
    return {address,scope:'public',advertisement:item.cid,provider:item.provider,indexer,...await deliver()};
  }
  async function reconcile(){
    if(!indexer || busy || !db.chain().head)return;
    busy=true;
    try{
      for(const item of db.chain().contexts.values()){
        const state=store.publicState(item.address);
        if(!item.remove && (state.state!=='public' || state.version!==item.version))
          await append(item.address,item.version,[],true);
      }
      await deliver();
    }finally{busy=false;}
  }
  let retry;
  function resume(){
    if(!indexer)return;
    const tick=()=>reconcile().catch(e=>console.error('IPNI maintenance:',e.message));
    tick();
    const schedule=()=>{
      const interval=current().docs.distribution.specification.publicDisclosure?.publisher?.retryIntervalMs??60000;
      retry=setTimeout(()=>{tick();schedule();},interval);retry.unref();
    };
    schedule();
  }
  async function media(req,res,request){
    const url=new URL(req.url,'https://localhost');
    const raw=url.pathname.startsWith('/ipfs/');
    if(!raw && !url.pathname.startsWith('/ipni/v1/ad/'))return false;
    const finish=(status,body=Buffer.alloc(0),type='application/octet-stream',tag)=>{
      res.writeHead(status,{'content-type':type,'content-length':body.length,'cache-control':'no-store',
        'x-content-type-options':'nosniff','vary':'Accept',...(tag?{etag:'"'+tag+'"'}:{})});
      res.end(req.method==='HEAD'?undefined:body);return true;
    };
    if(!indexer || !['GET','HEAD'].includes(req.method))return finish(404);
    const key=url.pathname.split('/').at(-1);
    if(raw){
      if(url.pathname!=='/ipfs/'+key)return finish(404);
      const format=url.searchParams.get('format');
      if(format ? format!=='raw' : !(req.headers.accept??'').split(',').some(v=>v.trim().split(';')[0]===rawType))
        return finish(406);
      if(key==='bafkqaaa')return request.mayRelease(key)?finish(200,Buffer.alloc(0),rawType,key):finish(404);
      let cid;try{cid=CID.parse(key);}catch{return finish(400);}
      if(cid.version!==1 || cid.code!==0x71 || cid.multihash.code!==0x1e || cid.multihash.size!==32)return finish(404);
      const address='blake3:'+Buffer.from(cid.multihash.digest).toString('hex');
      const block=await request.readPublicBlock(address);
      if(block.outcome!=='use')return finish(404);
      const bytes=Buffer.from(block.bytes,'base64');
      return request.mayRelease(address)?finish(200,bytes,rawType,key):finish(404);
    }
    enforce(current().suite.policy,'distribution/ipni-read','public',request);
    if(url.pathname!=='/ipni/v1/ad/'+key)return finish(404);
    if(key==='head'){
      const head=db.chain().head;if(!head)return finish(404);
      signer??=identity();const who=await signer;
      if(head.provider!==who.peer.toString() || head.origin!==process.env.CONTAINERS_PUBLIC_ORIGIN)return finish(503);
      const cid=CID.parse(head.cid);
      const sig=sign(null,Buffer.concat([cid.bytes,Buffer.from(topic)]),who.key);
      return finish(200,who.codec.jsonBytes({head:cid,topic,pubkey:who.pub,sig}),jsonType,head.cid);
    }
    if(!/^b[a-z2-7]{10,120}$/.test(key))return finish(404);
    const bytes=db.block(key);
    if(!bytes)return finish(404);
    const cid=CID.parse(key);
    if(cid.code!==0x0129 || addressOf(bytes)!=='blake3:'+Buffer.from(cid.multihash.digest).toString('hex'))throw Error('IPNI object integrity failure');
    return finish(200,bytes,jsonType,key);
  }
  function status(address){
    const {head,contexts}=db.chain(),item=contexts.get(address);
    if(!item)return null;
    const submittedAt=indexer?db.delivered(head.cid,indexer):0;
    return {advertisement:item.cid,head:head.cid,version:item.version,removed:item.remove,indexer:indexer??null,submittedAt};
  }
  return {advertise,reconcile,resume,stop(){clearTimeout(retry);},media,status};
}
