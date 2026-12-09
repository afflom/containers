import {createHash} from 'node:crypto';
import {bootstrapEnrollment} from './identities.mjs';
import packing from './vendor/enrollment-car.cjs';

export function managerDocument(policy,console,catalog){
  const {principal,change}=bootstrapEnrollment(policy);
  const endpoint=console.hostedApi?.endpoint??null;
  if(endpoint){const u=new URL(endpoint);if(u.protocol!=='https:'||u.href!==u.origin+'/mcp')throw Error('Invalid hosted MCP endpoint');}
  const config={endpoint,namespace:policy.namespace,principal,change,catalog};
  return console.document.replace('/*MODEL*/null',()=>JSON.stringify(config).replaceAll('<','\\u003c'));
}
export function enrollmentProjection(policy,console,catalog){
  const {change,principal,statement}=bootstrapEnrollment(policy);
  const {issuer,subject}=policy.identities.bootstrap;
  const sha256=createHash('sha256').update(statement).digest('hex');
  const documents={'index.html':managerDocument(policy,console,catalog),'enrollment.json':statement.toString('utf8')};
  const {cid,car}=packing.packDocuments(documents);
  return {documents,cid,car,request:{namespace:policy.namespace,principal,issuer,subject,change,sha256,directory:cid}};
}
