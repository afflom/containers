import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const read=name=>fs.readFileSync(path.join(process.argv[2],name));
const index=JSON.parse(read('distribution/client.json')),mirror=JSON.parse(read('distribution/mirror.json'));
assert.equal(index.revision,mirror.bootstrapRevision);
const policy=JSON.parse(read('namespaces/'+mirror.namespace+'/policy.json'));
assert.equal(policy.namespace,mirror.namespace);
const catalog=JSON.parse(read('distribution/releases.json'));
assert.equal(catalog.namespace,mirror.namespace);
const page=read('index.html').toString();
const request=JSON.parse(read('enrollment/request.json'));
const statement=read('enrollment/enrollment.json');
assert.equal(createHash('sha256').update(statement).digest('hex'),request.sha256);
assert.deepEqual(JSON.parse(statement),{change:request.change,type:'uor.identity.possession.v1'});
const section=page.match(/<section id="enrollment">[\s\S]*?<\/section>/)?.[0];assert.ok(section);
assert.ok(section.includes('data:application/json;base64,'+statement.toString('base64')));
assert.ok(section.includes('/management#enroll='+request.change));
const links=Array.from(page.replace(section,'').matchAll(/<a\s+href="([^"]+)"/g),match=>match[1]);
const expected=[];
for(const channel of catalog.channels) {
  if(channel.head===null)continue;
  const publication=catalog.releases.find(release=>release.promotion===channel.head);
  assert.ok(publication,'Channel promotion must resolve');
  for(const artifact of publication.artifacts)
    for(const gateway of publication.gateways)
      expected.push(gateway.origin+'/ipfs/'+artifact.cid);
}
assert.deepEqual(links,expected);
assert.doesNotMatch(page,/<(?:area|base|script|form|button|iframe|link)\b|\b(?:src|action|http-equiv)\s*=/i);
if(links.length===0)assert.match(page,/no verified IPFS release/);
assert.equal(policy.distribution.primary,'public IPFS gateways');
const hash=createHash('sha256');
for(const file of index.parts)hash.update(read(file));
assert.equal(index.sha256,hash.digest('hex'));
console.log('Verified the mirror bootstrap and canonical namespace policy.');
