import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {brotliDecompressSync} from 'node:zlib';
import {judge} from './prism/builder/vendor/prism-code/src/journey/spec.mjs';

const moduleSha256 = 'f9028f8888fc2a1ab5a7aa688af641729b8bda161aae2e8a8935eecd1db50486';
let binding;
class RepresentationMismatch extends Error {}

export function checkIdentityProfile(spec, imports) {
  const profile = spec.identity;
  if (profile?.mediaType !== 'application/json' || profile.axis !== 'blake3' ||
      profile.operation !== 'jsonAddress' || profile.realization !== 'uor.addr.json' ||
      profile.reference?.package !== '@uor-foundation/uor-addr' ||
      profile.reference?.version !== '0.4.0' ||
      profile.reference?.integrity !== 'sha512-9N0WKd4JFojZfDclXEhZaz4zvgtkQzsnvZjX+WORHwJJ4sqYeunU+n5xqJcgn1S9LG5TlIIa0OufvFckP6oA5w==' ||
      profile.reference?.moduleSha256 !== moduleSha256 ||
      !spec.imports.includes('json.jcs') ||
      imports['json.jcs']?.sha256 !== '63d52294eb0e3f0014174288186d388b4ddbf2c67d1ce8af1d9726eb0c3ab240' ||
      !spec.imports.includes(profile.realization) ||
      imports[profile.realization]?.sha256 !== 'd093eb853e38fe53c3c8b23685068a04fe29051ddb9a258d5e260a4b0f89be8f')
    throw Error('Unsupported Prism JSON identity profile');
}

async function loadBinding() {
  const packed = fs.readFileSync(new URL('./vendor/uor-addr.br64', import.meta.url), 'utf8');
  const source = brotliDecompressSync(Buffer.from(packed, 'base64'));
  if (createHash('sha256').update(source).digest('hex') !== moduleSha256)
    throw Error('UOR-ADDR module integrity check failed');
  const {kappa} = await import('data:text/javascript;base64,' + source.toString('base64'));
  return kappa;
}

export async function jsonAddress(document) {
  binding ??= loadBinding();
  return (await binding).jsonAddress(Buffer.from(JSON.stringify(document)));
}

// Legacy snapshots have no derived label in the manifest. Keep only one revision's lookup index.
export function localResolver(store) {
  let cached;
  async function verify(revision, name) {
    const member = store.readRevision(revision).members[name];
    if (!member) throw Error('Unknown member at the requested revision');
    let document;
    try {
      document = store.part(revision, name, 'model');
    } catch (cause) {
      if (cause.code !== 'ENOENT' && !(cause instanceof SyntaxError) && !cause.message.startsWith('Object integrity check failed')) throw cause;
      throw new RepresentationMismatch('Stored member failed integrity verification', {cause});
    }
    const address = await jsonAddress(document);
    if (member.kappa !== undefined && member.kappa !== address)
      throw new RepresentationMismatch('Stored JSON address differs from the verified document');
    return {name, address, revision, media_type:'application/json', document};
  }
  async function makeIndex(revision) {
    const lookup = new Map();
    const manifest = store.readRevision(revision);
    for (const [name, member] of Object.entries(manifest.members)) {
      const label = member.kappa ?? (await verify(revision, name)).address;
      if (lookup.has(label)) throw Error('Multiple members have the same JSON address');
      lookup.set(label, name);
    }
    return lookup;
  }
  async function resolve(revision, address, app) {
    if (!/^blake3:[a-f0-9]{64}$/.test(address)) throw Error('Invalid UOR-ADDR JSON label');
    if (cached?.revision !== revision) cached = {revision,index:makeIndex(revision)};
    const decision = local => judge(app, {local,scope:'local'}).outcome;
    try {
      const name = (await cached.index).get(address);
      if (name === undefined) return {revision,address,outcome:decision('absent')};
      const verified = await verify(revision, name);
      const outcome = decision(verified.address === address ? 'match' : 'mismatch');
      return outcome === 'use' ? {...verified,outcome} : {revision,address,outcome};
    } catch (error) {
      if (!(error instanceof RepresentationMismatch)) throw error;
      return {revision,address,outcome:decision('mismatch')};
    }
  }
  return {resolve,verify};
}
