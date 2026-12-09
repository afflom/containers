function lanes(address) {
  if(typeof address!=='string' || !/^blake3:[0-9a-f]{64}$/.test(address))
    throw Error('Invalid block κ');
  const b=Buffer.from(address.slice(7),'hex');
  return [b.readBigUInt64LE(0),b.readBigUInt64LE(8),b.readBigUInt64LE(16),b.readBigUInt64LE(24)];
}

export function blockVerification(instance) {
  const {verify_kappa,verify_sequence_part}=instance.exports;
  if(typeof verify_kappa!=='function' || typeof verify_sequence_part!=='function')
    throw Error('Selected Run WASM lacks block verification exports');
  return {
    matches(expected,actual){return verify_kappa(...lanes(expected),...lanes(actual))===1;},
    part(first,block){
      if(verify_sequence_part(Number(first),block.data.byteLength,Number(Boolean(block.next)))!==1)
        throw Error('Noncanonical revision sequence');
    }
  };
}
