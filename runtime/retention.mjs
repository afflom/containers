import {enforce} from './policy.mjs';
import {verifyClosure} from './revision-closure.mjs';

const label=/^blake3:[0-9a-f]{64}$/;
const profile='revision-closure';
export function retentionProfile(args){
  if(!args.root.startsWith('blake3:') && !args.closure.startsWith('blake3:'))return undefined;
  if(!label.test(args.root) || args.root!==args.closure)throw Error('Pin must bind the exact revision closure κ');
  if(!['local','federated'].includes(args.scope) || args.terms!=='until-release')
    throw Error('Unsupported revision retention scope or terms');
  return profile;
}

export function createRetention(store,currentContext){
  const jobs=new Map();
  function active(record){
    if(store.pinRecord(record.intent).withdrawn)throw Error('Pin was withdrawn');
    const policy=currentContext().suite.policy;
    enforce(policy,'distribution/pinrequest','operator');
    return policy;
  }
  function released(record){
    return {...record,withdrawn:true,retention:'released',evidence:[]};
  }
  async function observe(record,scope,maintaining=false){
    if(record.withdrawn)return released(record);
    const distinct=new Set();
    const context=currentContext();
    const request={store,context,authenticatedGrant:'operator',activePolicy:()=>active(record),
      args:{address:record.root,scope}};
    try{
      if(maintaining)active(record);
      const verified=await verifyClosure(request,address=>distinct.add(address));
      if(store.pinRecord(record.intent).withdrawn)return released(record);
      if(maintaining)active(record);
      const target={intent:record.intent,root:record.root,closure:record.closure,scope:record.scope,terms:record.terms};
      store.confirmRetention(target,verified.revision,distinct.size);
      return {...record,retention:'current',status:'pinned',evidence:[{...target,participant:'this-workspace',
        revision:verified.revision,blocks:distinct.size,observed_at:new Date().toISOString()}]};
    }catch(error){
      if(store.pinRecord(record.intent).withdrawn)return released(record);
      const previouslyHeld=store.confirmedRetention(record.intent);
      const pending=!previouslyHeld && error.message==='Local block unavailable';
      return {...record,retention:previouslyHeld?'degraded':pending?'pending':'unconfirmed',
        status:pending?'queued':'failed',evidence:[],detail:error.message};
    }
  }
  function cancel(intent){
    const job=jobs.get(intent);
    if(job?.timer)clearTimeout(job.timer);
    jobs.delete(intent);
  }
  function schedule(intent){
    if(jobs.has(intent))return;
    const job={timer:null,delay:1000};
    jobs.set(intent,job);
    async function attempt(){
      try{
        const record=store.pinRecord(intent);
        if(record.withdrawn || record.retentionProfile!==profile){cancel(intent);return;}
        const result=await observe(record,record.scope,true);
        if(jobs.get(intent)!==job)return;
        if(result.retention==='current' || result.withdrawn){cancel(intent);return;}
      }catch{/* A durable intent can be retried after a transient local failure. */}
      if(jobs.get(intent)!==job)return;
      job.timer=setTimeout(attempt,job.delay);
      job.timer.unref();
      job.delay=Math.min(job.delay*2,60000);
    }
    job.timer=setTimeout(attempt,0);
    job.timer.unref();
  }
  async function inspect(record){
    if(record.retentionProfile!==profile)return record;
    const result=await observe(record,'local');
    if(!result.withdrawn && result.status!=='pinned')schedule(record.intent);
    return result;
  }
  return {
    async request(args){
      const selected=retentionProfile(args);
      return inspect(store.requestPin(args,selected));
    },
    get(intent){return inspect(store.pinRecord(intent));},
    release(intent){
      const record=store.withdrawPin(intent);
      cancel(intent);
      return record.retentionProfile===profile?released(record):record;
    },
    resume(){
      for(const intent of store.retentionIntents())schedule(intent);
    }
  };
}
