import fs from 'node:fs/promises';
import {sequenceRoot} from './blocks.mjs';
import {checkReview} from './proposal-evidence.mjs';
import sigstore from './vendor/release-sigstore.cjs';
const read=async name=>JSON.parse(await fs.readFile(name,'utf8'));
const review=await read('distribution/signing-requests.json'),workspace=await read('workspace.json');
const policy=await read('namespaces/uor/containers/policy.json');
const bytes=v=>Buffer.from(JSON.stringify(v));
const policyAddress=sequenceRoot(await fs.readFile('namespaces/uor/containers/policy.json'));
const output=[];
for(const entry of review.entries){
  checkReview(policy,{releaseAuthority:{channels:review.channels}},entry,{bytes,address:sequenceRoot,policyAddress});
  if(entry.review.revision!==workspace.revision||entry.proposal.revision!==review.revisionKappa)throw Error('Submission is not for the projected revision');
  const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
  if(url.protocol!=='https:')throw Error('Expected workload credential service');
  url.searchParams.set('audience','sigstore');
  const reply=await fetch(url,{redirect:'error',headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}});
  if(!reply.ok)throw Error('Workload credential unavailable');
  const token=(await reply.json()).value;
  const statement=bytes({proposal:entry.key,type:'uor.release.propose.v1'});
  const bundle=await sigstore.sign(statement,token);
  sigstore.check(bundle,statement,{});
  output.push({key:entry.key,bundle});
}
if(!output.length)throw Error('No current proposal in the accepted projection');
await fs.writeFile('proposer-attestations.json',JSON.stringify(output));
