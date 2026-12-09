import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {encode,decode,code,CID,digest,blake3} from './vendor/block-codecs.mjs';

const labelPattern = /^blake3:([0-9a-f]{64})$/;
const hashCode = 0x1e; // multicodec blake3
const maxPayload = 256 * 1024;
const maxWire = maxPayload + 128;
const labelOf = bytes => 'blake3:' + Buffer.from(bytes).toString('hex');
export const addressOf = bytes => labelOf(blake3(bytes));

function hexOf(address) {
  const match = labelPattern.exec(address);
  if (!match) throw Error('Invalid block κ');
  return match[1];
}
export function blockLink(address) {
  return CID.createV1(code,digest(hashCode,Buffer.from(hexOf(address),'hex')));
}
export function fromEnvelope(value, limit = maxWire) {
  if (typeof value !== 'string' || value.length > 4 * Math.ceil(limit/3)) throw Error('Block exceeds limit');
  const bytes = Buffer.from(value,'base64');
  if (bytes.length > limit || bytes.toString('base64') !== value) throw Error('Invalid base64 envelope');
  return bytes;
}
export function blockBytes(data, next) {
  if (data.length > maxPayload || (next && !data.length)) throw Error('Invalid block payload length');
  return Buffer.from(encode(next ? {data,next:blockLink(next)} : {data}));
}
function verified(address, bytes, matches) {
  if (bytes.length > maxWire) throw Error('Block exceeds limit');
  const actual=addressOf(bytes);
  if (!(matches ? matches(address,actual) : address===actual)) throw Error('Block κ mismatch');
  const record = decode(bytes);
  if (!record || !(record.data instanceof Uint8Array)) throw Error('Invalid block data');
  let next;
  if ('next' in record) {
    const cid = CID.asCID(record.next);
    if (!cid || cid.version !== 1 || cid.code !== code || cid.multihash.code !== hashCode ||
        cid.multihash.size !== 32) throw Error('Invalid continuation κ');
    next = labelOf(cid.multihash.digest);
  }
  if (!blockBytes(record.data,next).equals(bytes)) throw Error('Noncanonical block');
  return {data:record.data,next};
}
function localBytes(file) {
  try { return fs.readFileSync(file); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
export function blockStore(folder) {
  const seed = path.join(folder,'blocks');
  const local = path.join(folder,'.uor','blocks');
  const read = address => {
    const hex = hexOf(address);
    return localBytes(path.join(seed,hex)) ?? localBytes(path.join(local,hex));
  };
  function keep(address, bytes) {
    verified(address,bytes);
    const prior = read(address);
    if (prior) { verified(address,prior); return; }
    fs.mkdirSync(local,{recursive:true});
    const temp = path.join(local,randomUUID());
    fs.writeFileSync(temp,bytes,{flag:'wx'});
    try { fs.linkSync(temp,path.join(local,hexOf(address))); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      verified(address,read(address));
    } finally { fs.unlinkSync(temp); }
  }
  function put(data,next) {
    const bytes = blockBytes(data,next), address = addressOf(bytes);
    keep(address,bytes);
    return address;
  }
  function get(address,matches) {
    const bytes = read(address);
    if (!bytes) return null;
    return {bytes,...verified(address,bytes,matches)};
  }
  return {get,keep,put};
}

// Deterministic projection of a root-selected WASM executable into logical blocks.
export function sequenceRoot(bytes, emit) {
  let end = bytes.length, next;
  do {
    const start = Math.max(0,end-maxPayload);
    const block = blockBytes(bytes.subarray(start,end),next);
    next = addressOf(block);
    emit?.(next,block);
    end = start;
  } while (end);
  return next;
}

export {sequenceRoot as executableRoot};
