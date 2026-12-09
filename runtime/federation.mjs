import KBucket from './vendor/kbucket.cjs';
import {createHash} from 'node:crypto';
import {blockLink,fromEnvelope} from './blocks.mjs';
import {verifyClosure} from './revision-closure.mjs';
import {enforce} from './policy.mjs';
import {callPeer} from './mcp-peer.mjs';

const hash=bytes=>createHash('sha256').update(bytes).digest();
const keyFor=address=>hash(blockLink(address).multihash.bytes);
const limit=20;
const day=86400000;
function canonical(value){
  const u=new URL(value);
  if(u.username || u.password || u.search || u.hash || u.pathname!=='/mcp' || u.href!==value)
    throw Error('Invalid federation MCP endpoint');
  return u;
}
export function allowedEndpoint(value){
  const u=canonical(value), domain=process.env.CONTAINERS_FEDERATION_DOMAIN;
  const local=['127.0.0.1','[::1]','localhost'].includes(u.hostname);
  if(domain==='loopback' && local && u.protocol==='http:')return value;
  if(!domain || domain==='loopback' || u.protocol!=='https:' || u.port ||
     !(u.hostname===domain || u.hostname.endsWith('.'+domain)))throw Error('Federation destination outside configured scope');
  return value;
}
function compare(key,a,b){
  for(let i=0;i<key.length;i++){
    const n=(a.id[i]^key[i])-(b.id[i]^key[i]);if(n)return n;
  }
  return 0;
}
export function createFederation(store,currentContext){
  const self=process.env.CONTAINERS_FEDERATION_URL;
  const secret=process.env.CONTAINERS_FEDERATION_TOKEN;
  let table;
  if(self){
    allowedEndpoint(self);
    if(!secret || secret===process.env.CONTAINERS_API_TOKEN)throw Error('Federation requires its own credential');
    table=new KBucket({localNodeId:hash(self),numberOfNodesPerKBucket:limit});
    for(const endpoint of JSON.parse(process.env.CONTAINERS_FEDERATION_BOOTSTRAP??'[]'))remember(endpoint);
  }
  function ready(){if(!table)throw Error('Workspace federation is disabled');}
  function remember(endpoint){
    allowedEndpoint(endpoint);
    if(endpoint!==self)table.add({id:hash(endpoint),endpoint});
  }
  function permit(action,grant,endpoint){
    enforce(currentContext().suite.policy,action,grant,{destination:allowedEndpoint(endpoint),federation:true});
  }
  function rpc(endpoint,operation,args,grant,action,additional){
    return callPeer(endpoint,secret,operation,args,()=>{
      permit(action,grant,endpoint);
      if(additional)additional(endpoint);
    });
  }
  const contact=endpoint=>({id:hash(endpoint),endpoint});
  function localProviders(address){
    return store.providerRecords(address).filter(r=>r.expires>Date.now()).map(r=>r.provider);
  }
  function exchangeReply(address,providers){
    const key=keyFor(address);
    return {address,source:self,providers,closer:table.toArray().sort((a,b)=>compare(key,a,b)).slice(0,limit).map(c=>c.endpoint)};
  }
  async function exchange(request){
    ready();
    const {address,method,source}=request.args;
    const grant=request.authenticatedGrant;
    if(method==='SELF'){
      return exchangeReply(address,store.canConfirm(address,self)?[self]:[]);
    }
    if(method==='ADD_PROVIDER'){
      if(!source || source===self)throw Error('Invalid provider submission');
      // A member cannot register somebody else's unadvertised address. Verify at the named origin.
      const res=await rpc(source,'dht_exchange',{method:'SELF',address},grant,'routing.callback');
      if(res.source!==source || res.address!==address || !res.providers?.includes(source))
        throw Error('Provider did not confirm the advertised κ');
      permit('routing.callback',grant,source);
      store.keepProvider(address,source,Date.now()+2*day);
      remember(source);
      return exchangeReply(address,[source]);
    }
    return exchangeReply(address,method==='GET_PROVIDERS'?localProviders(address):[]);
  }
  async function walk(address,method,grant,action,additional){
    ready();
    const key=keyFor(address), candidates=new Map(table.toArray().map(c=>[c.endpoint,c]));
    const seen=new Set(), responsive=[], providers=new Set(localProviders(address));
    if(store.confirmedAdvertisement(address,self))providers.add(self);
    const attemptedNetwork=candidates.size>0;
    // Only successful respondents are eligible publication targets. Failed contacts do not occupy the frontier.
    while(seen.size<128){
      const next=[...candidates.values()].sort((a,b)=>compare(key,a,b)).slice(0,limit)
        .filter(c=>!seen.has(c.endpoint)).slice(0,3);
      if(!next.length)break;
      await Promise.all(next.map(async c=>{
        seen.add(c.endpoint);
        let reply;
        try{reply=await rpc(c.endpoint,'dht_exchange',{method,address},grant,action,additional);}
        catch(e){if(e.name==='AccessRefused' || e.constructor.name==='AccessRefused')throw e;candidates.delete(c.endpoint);return;}
        if(reply.source!==c.endpoint || reply.address!==address || !Array.isArray(reply.closer) ||
           reply.closer.length>limit || !Array.isArray(reply.providers))throw Error('Invalid DHT reply');
        remember(c.endpoint);responsive.push(c);
        for(const p of reply.providers){allowedEndpoint(p);providers.add(p);}
        for(const p of reply.closer){allowedEndpoint(p);if(!seen.has(p)&&p!==self)candidates.set(p,contact(p));}
      }));
    }
    if(attemptedNetwork && !responsive.length && !providers.size)throw Error('No routing participant responded');
    return {providers:[...providers].sort(),closest:responsive.sort((a,b)=>compare(key,a,b)).slice(0,limit)};
  }
  async function publish(request){
    ready();
    const address=request.args.address, grant=request.authenticatedGrant, blocks=new Set();
    const report=await verifyClosure({...request,args:{address,scope:'local'}},a=>blocks.add(a));
    const {closest}=await walk(address,'FIND_NODE',grant,'routing.publish');
    if(!closest.length)throw Error('No authorized routing participant acknowledged the lookup');
    permit('routing.publish',grant,self);
    const record={address,revision:report.revision,provider:self,blocks:[...blocks],expires:Date.now()+2*day};
    const finish=store.stageAdvertisement(record);
    try{
      const acknowledged=[];
      for(const {endpoint} of closest){
        try{
          const reply=await rpc(endpoint,'dht_exchange',{method:'ADD_PROVIDER',address,source:self},grant,'routing.publish');
          if(reply.source===endpoint && reply.address===address && reply.providers?.includes(self))acknowledged.push(endpoint);
        }catch(error){
          if(error.constructor.name==='AccessRefused')throw error;
        }
      }
      if(!acknowledged.length)throw Error('No matching provider acknowledgement');
      permit('routing.publish',grant,self);
      const receipt={address,provider:self,revision:report.revision,blocks:blocks.size,acknowledged,expires:record.expires};
      store.recordAdvertisement(receipt,record.blocks);
      return receipt;
    }finally{finish();}
  }
  async function discover(request){
    const address=request.args.address;
    const result=await walk(address,'GET_PROVIDERS',request.authenticatedGrant,'routing.lookup');
    return {address,providers:result.providers,local_advertisement:store.confirmedAdvertisement(address,self)};
  }
  async function read(address,request){
    ready();
    const grant=request.authenticatedGrant;
    const check=endpoint=>enforce(request.activePolicy(),'peer.lookup',grant,{destination:endpoint,federation:true});
    // A provider of the revision root also serves its verified closure. Keep these hints only for this traversal.
    const hints=request.providerHints??new Set();
    async function tryProviders(candidates){
      for(const endpoint of candidates){
        if(endpoint===self)continue;
        try{
          const reply=await rpc(endpoint,'read_block',{address},grant,'routing.lookup',check);
          if(reply.outcome==='use' && reply.address===address){
            store.blocks.keep(address,fromEnvelope(reply.bytes));hints.add(endpoint);
            return store.blocks.get(address,request.verification?.matches);
          }
        }catch(e){if(e.constructor.name==='AccessRefused')throw e;}
      }
    }
    const fromHint=await tryProviders(hints);if(fromHint)return fromHint;
    const {providers}=await walk(address,'GET_PROVIDERS',grant,'routing.lookup',check);
    const found=await tryProviders(providers.filter(p=>!hints.has(p)));
    if(!found)throw Error('No discovered provider supplied the requested κ');
    return found;
  }
  return {self,publish,discover,exchange,read};
}
