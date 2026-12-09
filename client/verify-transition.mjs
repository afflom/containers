// Verify an archived release against a policy κ obtained independently by the recipient.
import {readFileSync} from 'node:fs';
import {sequenceRoot} from '../runtime/blocks.mjs';
import {verifyTransition} from '../runtime/principal-evidence.mjs';
import sigstore from '../runtime/vendor/release-sigstore.cjs';
const [pin,policyPath,channel,evidencePath,manifestPath]=process.argv.slice(2);
if(process.argv.length!==7)throw Error('Usage: node client/verify-transition.mjs POLICY_KAPPA POLICY_JSON CHANNEL PROMOTION_JSON RELEASE_JSON');
const policyBytes=readFileSync(policyPath);
if(sequenceRoot(policyBytes)!==pin)throw Error('Policy does not match the independent trust pin');
const policy=JSON.parse(policyBytes),evidence=JSON.parse(readFileSync(evidencePath));
const bytes=value=>Buffer.from(JSON.stringify(value));
const signed=verifyTransition(policy,pin,channel,evidence,{address:sequenceRoot,bytes,check:sigstore.check});
const raw=readFileSync(manifestPath),release=JSON.parse(raw);
if(sequenceRoot(raw)!==signed.release||release.type!=='uor.release.manifest.v1'||release.namespace!==signed.namespace||release.revision!==signed.revision)throw Error('Release manifest differs from signed transition');
console.log(JSON.stringify({verified:'historical channel transition',principal:signed.principal,bindingHead:signed.bindingHead,
  channel:signed.channel,predecessor:signed.expectedPredecessor,proposal:signed.proposal,release:signed.release},null,2));
