import {createHash} from 'node:crypto';
import {bootstrapEnrollment} from './identities.mjs';
import packing from './vendor/enrollment-car.cjs';

const html=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function enrollmentProjection(policy){
  const {change,principal,statement}=bootstrapEnrollment(policy);
  const {issuer,subject}=policy.identities.bootstrap;
  const sha256=createHash('sha256').update(statement).digest('hex');
  const section=[
    '<section id="enrollment"><h2>Enroll your signing identity</h2>',
    '<p>Bind <strong>'+html(subject)+'</strong> to the maintainer identity for <strong>'+html(policy.namespace)+'</strong>.</p>',
    '<p><a class="action" href="http://127.0.0.1:8765/management#enroll='+change+'">Review in your local Containers API</a></p>',
    '<p>The review opens the engine running on your device. Confirm the account there to start Google sign-in.</p>',
    '<details><summary>Sign the request without a running engine</summary>',
    '<p>Save the <a download="enrollment.json" href="data:application/json;base64,'+statement.toString('base64')+'">enrollment statement</a> and sign its exact bytes with Cosign.</p>',
    '<pre>cosign sign-blob enrollment.json --bundle enrollment.sigstore.json</pre>',
    '<p>Select the Google account shown above. Return the resulting bundle to the Containers API or attach it in the conversation that requested enrollment.</p></details>',
    '<details><summary>Signing details</summary><dl><dt>Purpose</dt><dd>First provider enrollment</dd><dt>Identity issuer</dt><dd>'+html(issuer)+'</dd><dt>Namespace principal κ</dt><dd>'+principal+'</dd><dt>Binding change κ</dt><dd>'+change+'</dd><dt>Statement SHA-256</dt><dd>'+sha256+'</dd></dl></details></section>'
  ].join('\n');
  const page='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+html(policy.namespace)+' enrollment</title><style>body{font:18px/1.5 system-ui;max-width:44rem;margin:8vh auto;padding:0 1rem;color:#172924}dd,pre{margin:0;overflow-wrap:anywhere;white-space:pre-wrap}dt,summary{font-weight:600}details{margin:1rem 0}a{color:#165338}</style></head><body><main><h1>'+html(policy.namespace)+'</h1>'+section+'</main></body></html>\n';
  const documents={'index.html':page,'enrollment.json':statement.toString('utf8')};
  const {cid,car}=packing.packDocuments(documents);
  return {section,documents,cid,car,request:{namespace:policy.namespace,principal,issuer,subject,change,sha256,directory:cid}};
}
