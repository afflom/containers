// HTTP MCP participant projected from the Run Prism. The host supplies durable SQL and a release snapshot.
import {sequenceRoot} from './blocks.mjs';
import {bootstrapEnrollment,identityState,prepareIdentity,acceptIdentity,exportBindings,importBindings} from './identities.mjs';
import {checkReview,checkedPacket} from './proposal-evidence.mjs';
import {releaseTransition,verifyTransition} from './principal-evidence.mjs';
import {decode} from './vendor/block-codecs.mjs';
import {createDeviceSigner} from './device-signer.mjs';
import {Buffer} from 'node:buffer';

const bytes=value=>Buffer.from(JSON.stringify(value));
const address=sequenceRoot;
const fail=message=>{throw Error(message);};
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
const supported=['get_namespace_identity','export_identity_history','prepare_identity_change','begin_identity_signing','begin_release_signing','finish_release_signing','get_release_status','list_release_proposals','export_release_approval','receive_namespace_submission'];
const json=value=>Response.json(value,{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function replay(policy,history){
  const records=new Map(),blocks=new Map();
  const store={head:()=>null,part:()=>({specification:{namespacePolicy:policy}}),blocks:{
    get:key=>blocks.get(key),keep:(key,wire)=>{const block=decode(wire);blocks.set(key,{data:block.data,next:block.next?'blake3:'+Buffer.from(block.next.multihash.digest).toString('hex'):undefined});}},
    releaseRecords:{get:(kind,key)=>records.get(JSON.stringify([kind,key])),put:(kind,key,value)=>{
      const label=JSON.stringify([kind,key]);if(records.has(label))return false;records.set(label,value);return true;
    }}};
  const req={store,args:{}};if(history)importBindings({...req,args:{evidence:history}});return req;
}
export function signingParticipant(seed,verifier){
  const {policy,catalog}=seed,ns=policy.namespace,root={releaseAuthority:{channels:catalog.channels.map(c=>c.name)}};
  const pin=address(Buffer.from(JSON.stringify(policy,null,2)+'\n'));
  const tools={address,bytes,policyAddress:pin,check:verifier.check},bootstrap=bootstrapEnrollment(policy);
  const device=createDeviceSigner();
  async function dispatch(db,name,a){
    const read=(sql,...args)=>db.prepare(sql).bind(...args).first();
    const run=(sql,...args)=>db.prepare(sql).bind(...args).run();
    const row=await read('SELECT evidence FROM binding WHERE principal=?',bootstrap.principal);
    const req=replay(policy,row&&JSON.parse(row.evidence)),identity=identityState(req);
    async function item(key){
      const row=await read('SELECT packet FROM submission WHERE proposal=?',key);
      return row?JSON.parse(row.packet):seed.proposals.find(e=>e.key===key)??fail('Unknown release proposal');
    }
    if(name==='receive_namespace_submission'){
      const e={key:a.proposal,proposal:a.envelope?.proposal,manifest:a.envelope?.manifest,review:a.envelope?.review,bundle:a.envelope?.proposerBundle};
      const info=checkedPacket(policy,root,e,tools);
      if(!e.bundle||!catalog.channels.some(c=>c.name===info.channel&&c.head===info.expectedPredecessor))fail('Unverified proposer or predecessor');
      await run('INSERT OR IGNORE INTO submission(proposal,packet) VALUES(?,?)',e.key,JSON.stringify(e));
      return {state:'proposed',proposal:e.key};
    }
    async function status(key){
      const e=await item(key),rule=catalog.channels.find(c=>c.name===e.proposal.channel);
      if(!rule||rule.head!==e.proposal.expectedPredecessor)fail('Channel predecessor has changed');
      const info=e.bundle?checkedPacket(policy,root,e,tools):checkReview(policy,root,e,tools);
      const saved=await read('SELECT evidence FROM approval WHERE proposal=?',key);
      if(saved){const evidence=JSON.parse(saved.evidence);verifyTransition(policy,pin,info.channel,evidence,tools);
        return {...info,state:'approved',approver:{principal:evidence.promotion.principal,bindingHead:evidence.promotion.bindingHead},pendingReason:'Signature recorded. Awaiting verified namespace publication.',publication:null};}
      return {...info,pendingReason:e.bundle?null:'Awaiting the requester’s proposer attestation.',
        ...(e.bundle&&identity.head?{transition:releaseTransition(key,e.proposal,address(bytes(e.bundle)),identity.principal,identity.head)}:{})};
    }
    if(a.namespace&&a.namespace!==ns)fail('Unknown namespace');
    if(name==='get_namespace_identity')return identity;
    if(name==='export_identity_history')return exportBindings(req);
    if(name==='list_release_proposals'){
      const {results}=await db.prepare('SELECT proposal FROM submission ORDER BY rowid DESC LIMIT 100').all();
      const keys=new Set([...seed.proposals.map(e=>e.key),...results.map(r=>r.proposal)]);
      return {catalog,discoveryConfigured:!!policy.distribution.proposalName,proposals:await Promise.all(Array.from(keys,status))};
    }
    if(name==='get_release_status'){const info=await status(a.proposal),entry=await item(a.proposal);return {...info,...(a.includeSigningEvidence&&entry.bundle?{signingEvidence:entry}:{})};}
    if(name==='export_release_approval'){const row=await read('SELECT evidence FROM approval WHERE proposal=?',a.proposal);if(!row)fail('No approval recorded');return JSON.parse(row.evidence);}
    function enrollment(){
      if(identity.head)fail('Namespace principal is already enrolled');
      return prepareIdentity({...req,args:{namespace:ns,action:'enroll',...policy.identities.bootstrap}});
    }
    if(name==='prepare_identity_change'){
      if(a.action!=='enroll'||a.issuer!==identity.bootstrap.issuer||a.subject!==identity.bootstrap.subject)fail('Invalid bootstrap credential');
      return enrollment();
    }
    async function target(args){
      if(args.role==='possession'&&args.change===bootstrap.change&&!args.proposal){
        enrollment();return {change:args.change,type:'uor.identity.possession.v1'};
      }
      if(args.role!=='approval'||args.change||!identity.head)fail('An enrolled principal and approval purpose are required');
      const proposal=await status(args.proposal);
      if(proposal.state!=='proposed'||!proposal.transition)fail('A verified proposer attestation is required');
      return proposal.transition;
    }
    if(name==='begin_release_signing'||name==='begin_identity_signing'){
      if(name==='begin_release_signing'?a.role!=='approval':a.role!=='possession')fail('Wrong signing purpose');
      const statement=await target(a),session=id(),now=Date.now();
      await run('DELETE FROM session WHERE expires<=?',now);
      const reserve=await run('INSERT INTO session(id,expires,next,state) SELECT ?,?,0,? WHERE (SELECT COUNT(*) FROM session)<64',session,now+60000,'starting');
      if(!reserve.meta.changes)fail('Too many pending sessions');
      try{
        const d=await device.begin();
        await run('UPDATE session SET expires=?,next=?,state=?,task=?,device=? WHERE id=?',d.expires,now+d.interval*1000,'waiting',JSON.stringify({args:a,statement}),JSON.stringify(d),session);
        return {session,verificationUri:d.verificationUri,userCode:d.userCode,interval:d.interval,...(a.proposal?{transition:statement}:{})};
      }catch(error){await run('DELETE FROM session WHERE id=?',session);throw error;}
    }
    if(name!=='finish_release_signing'||!a.session?.match(/^[0-9a-f]{64}$/))fail('Unknown signing session');
    const now=Date.now(),s=await read('SELECT * FROM session WHERE id=? AND expires>?',a.session,now);
    if(!s)fail('Signing session expired');
    if(s.state==='complete')return JSON.parse(s.receipt);
    if(s.state==='failed')fail('Signing session ended. Start a new signing request.');
    if(s.state!=='waiting'||now<s.next)return {state:'waiting',interval:5};
    const lock=await run("UPDATE session SET state='issuing' WHERE id=? AND state='waiting' AND next<=?",a.session,now);
    if(!lock.meta.changes)return {state:'waiting',interval:5};
    try{
      const d=JSON.parse(s.device),task=JSON.parse(s.task),statement=await target(task.args);
      if(address(bytes(statement))!==address(bytes(task.statement)))fail('Signing statement changed');
      const bundle=await device.issue(d,bytes(statement));
      if(!bundle){await run("UPDATE session SET state='waiting',device=?,next=? WHERE id=?",JSON.stringify(d),Date.now()+d.interval*1000,a.session);return {state:'waiting',interval:d.interval};}
      let result,commit;
      if(task.args.change){
        result=acceptIdentity(req,bootstrap.change,'possession',bundle);
        commit=db.prepare('INSERT INTO binding(principal,head,evidence) VALUES(?,?,?)').bind(identity.principal,result.head,JSON.stringify(exportBindings(req)));
      }else{
        const e=await item(task.args.proposal);
        const proof={identity:exportBindings(req),proposal:e.proposal,proposer:e.bundle,approval:bundle,promotion:statement};
        verifyTransition(policy,pin,statement.channel,proof,tools);
        commit=db.prepare('INSERT INTO approval(proposal,channel,previous,evidence) VALUES(?,?,?,?)').bind(e.key,statement.channel,statement.expectedPredecessor??'',JSON.stringify(proof));
        result={state:'approved',proposal:e.key,principal:identity.principal,bindingHead:identity.head};
      }
      const receipt={state:'complete',result};
      await db.batch([commit,db.prepare("UPDATE session SET state='complete',device=NULL,task=NULL,receipt=? WHERE id=?").bind(JSON.stringify(receipt),a.session)]);
      return receipt;
    }catch(error){await run("UPDATE session SET state='failed',device=NULL,task=NULL WHERE id=? AND state='issuing'",a.session);throw error;}
  }
  return async function mcp(request,db){
    let q;
    try{
      if(request.method!=='POST')return new Response(null,{status:405});
      if(!request.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:415});
      const reader=request.body.getReader();let size=0;const chunks=[];
      for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2*1024*1024){await reader.cancel();return new Response(null,{status:413});}chunks.push(value);}
      q=JSON.parse(Buffer.concat(chunks).toString());
      if(q.jsonrpc!=='2.0')fail('Invalid JSON-RPC message');
      if(q.method==='server/discover')return json({jsonrpc:'2.0',id:q.id,result:{supportedVersions:['2026-07-28'],capabilities:{tools:{}}}});
      if(q.method==='initialize')return json({jsonrpc:'2.0',id:q.id,result:{protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:ns,version:'2'}}});
      if(q.method==='notifications/initialized')return new Response(null,{status:202});
      if(q.method==='tools/list')return json({jsonrpc:'2.0',id:q.id,result:{tools:seed.operations}});
      if(q.method!=='tools/call'||!supported.includes(q.params?.name)||q.params?._meta?.['uor/namespace']&&q.params._meta['uor/namespace']!==ns)fail('Unsupported namespace operation');
      const value=await dispatch(db,q.params.name,q.params.arguments??{});
      return json({jsonrpc:'2.0',id:q.id,result:{content:[{type:'text',text:'Namespace operation completed.'}],structuredContent:value}});
    }catch(error){const detail=String(error.message).slice(0,240);return json({jsonrpc:'2.0',id:q?.id??null,error:{code:-32000,message:/SQL|D1|constraint|UNIQUE/i.test(detail)?'Signing state changed. Refresh the Console.':detail}});}
  };
}
