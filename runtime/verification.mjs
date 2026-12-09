import {encode} from './vendor/block-codecs.mjs';
import {sequenceRoot} from './blocks.mjs';

// These κ values exist only during verification. The input remains the text
// already present in the target manifest, root declaration or descriptor.
const textBlock=value=>sequenceRoot(encode(value));
const lanes=hex=>{
  const b=Buffer.from(hex,'hex');
  return [0,8,16,24].map(i=>b.readBigUInt64BE(i));
};
function addressLanes(address) {
  if(typeof address!=='string' || !/^blake3:[0-9a-f]{64}$/.test(address))throw Error('Invalid block κ');
  return lanes(address.slice(7));
}
const digestPattern=/^[0-9a-f]{64}$/;
const validName=name=>typeof name==='string' && /^[a-z][a-z0-9-]*$/.test(name);

export function blockVerification(instance) {
  const wasm=instance.exports;
  for(const name of ['verify_kappa','verify_sequence_part','verify_member','verify_membership',
                      'verify_manifest_digest','verify_executable_binding']){
    if(typeof wasm[name]!=='function')throw Error('Selected Run WASM lacks '+name);
  }
  const matches=(a,b)=>wasm.verify_kappa(...addressLanes(a),...addressLanes(b))===1;
  return {
    matches,
    part(first,block){
      if(wasm.verify_sequence_part(Number(first),block.data.byteLength,Number(Boolean(block.next)))!==1)
        throw Error('Noncanonical revision sequence');
    },
    members(left,right){
      if(!Array.isArray(left)||!Array.isArray(right)||!left.every(validName)||!right.every(validName))return false;
      const a=left.map(textBlock).sort(),b=right.map(textBlock).sort();
      let seen=0,previous=[0n,0n,0n,0n];
      for(let i=0;i<Math.min(a.length,b.length);i++){
        const current=addressLanes(a[i]);
        seen=wasm.verify_member(seen,...previous,...current,...addressLanes(b[i]));
        if(seen<0)return false;
        previous=current;
      }
      return wasm.verify_membership(seen,a.length,b.length)===1;
    },
    named(expected,observed){
      return validName(observed) && matches(textBlock(expected),textBlock(observed));
    },
    executable(selected){
      return typeof selected?.component==='string' && typeof selected.mediaType==='string' &&
        wasm.verify_executable_binding(...addressLanes(textBlock(selected.component)),
          ...addressLanes(textBlock(selected.mediaType)))===1;
    },
    digest(expected,observed){
      return typeof expected==='string' && typeof observed==='string' &&
        digestPattern.test(expected) && digestPattern.test(observed) &&
        wasm.verify_manifest_digest(...lanes(expected),...lanes(observed))===1;
    }
  };
}
