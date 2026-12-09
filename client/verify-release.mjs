import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const read=name=>fs.readFileSync(path.join(process.argv[2],name));
const index=JSON.parse(read('distribution/client.json')),mirror=JSON.parse(read('distribution/mirror.json'));
assert.equal(index.revision,mirror.bootstrapRevision);
const policy=JSON.parse(read('namespaces/'+mirror.namespace+'/policy.json'));
assert.equal(policy.namespace,mirror.namespace);
const page=read('index.html').toString();
const links=Array.from(page.matchAll(/<a\s+href="([^"]+)"/g),match=>match[1]);
assert.ok(links.includes('namespaces/'+mirror.namespace+'/policy.json'));
for(const link of links) {
  assert.ok(link.split('/').every(part=>/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(part)), 'Expected a mirror-relative document link');
  assert.ok(read(link).length);
}
assert.equal(policy.distribution.primary,'public IPFS gateways');
const hash=createHash('sha256');
for(const file of index.parts)hash.update(read(file));
assert.equal(index.sha256,hash.digest('hex'));
console.log('Verified the mirror bootstrap and canonical namespace policy.');
