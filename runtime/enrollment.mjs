import {createHash} from 'node:crypto';
import {bootstrapEnrollment} from './identities.mjs';
import packing from './vendor/enrollment-car.cjs';

export function managerDocument(policy,console,catalog,review,servedByApi=false){
  const {principal,change}=bootstrapEnrollment(policy);
  const endpoint=console.hostedApi?.endpoint??null;
  if(endpoint){const u=new URL(endpoint);if(u.protocol!=='https:'||u.href!==u.origin+'/mcp')throw Error('Invalid hosted MCP endpoint');}
  const config={servedByApi,browser:review?.browser,endpoint,namespace:policy.namespace,principal,change,catalog,
    proposals:review?.proposals??[],identity:review?.identity??{principal,head:null,bindings:[],bootstrap:policy.identities.bootstrap}};
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const rows=config.proposals.map(p=>'<article><details><summary>'+esc(p.namespace)+' / '+esc(p.channel)+' · '+esc(p.state)+'</summary><p>Proposal κ <code>'+esc(p.proposal)+'</code></p><p>Release κ <code>'+esc(p.release)+'</code></p><ul>'+p.artifacts.map(a=>'<li>'+esc(a.name)+' · '+esc(a.size)+' bytes</li>').join('')+'</ul></details></article>').join('');

  return console.document.replace('<!--PUBLIC_QUEUE-->',()=>rows).replace('/*MODEL*/null',()=>JSON.stringify(config).replaceAll('<','\\u003c'));
}
export function enrollmentProjection(policy,console,catalog,review){
  const {change,principal,statement}=bootstrapEnrollment(policy);
  const {issuer,subject}=policy.identities.bootstrap;
  const sha256=createHash('sha256').update(statement).digest('hex');
  const documents={'index.html':managerDocument(policy,console,catalog,review),'enrollment.json':statement.toString('utf8')};
  documents['manager-http.js']=console.browserHttp;
  const {cid,car}=packing.packDocuments(documents);
  return {documents,cid,car,request:{namespace:policy.namespace,principal,issuer,subject,change,sha256,directory:cid}};
}
