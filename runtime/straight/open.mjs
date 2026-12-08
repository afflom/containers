/** Instantiate a fresh copy. Core Wasm runs its declared start function. */
export async function open(source, imports = {}) {
  const result = await WebAssembly.instantiate(source, imports);
  return result.instance ?? result;
}

/** Copy the response computed when a linkRequest program was opened. */
export function readResponse(instance) {
  const { memory } = instance.exports;
  const packed = BigInt.asUintN(64, instance.exports["straight-wasm.response"].value);
  const offset = Number(packed >> 32n);
  const size = Number(packed & 0xffffffffn);
  return new Uint8Array(new Uint8Array(memory.buffer, offset, size));
}
