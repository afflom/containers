import fs from 'node:fs';
import {compilePolicy} from './policy-model.mjs';
import {renderServer} from './render.mjs';
import {judge,validateSpec} from './prism/builder/vendor/prism-code/src/journey/spec.mjs';
const doc=JSON.parse(fs.readFileSync(0,'utf8')),spec=validateSpec(doc.app);
let policy;
if(doc.specification.wasm.publicRead?.policy){
  const source=process.argv[2]??new URL('../prisms/access-control.json',import.meta.url);
  const access=JSON.parse(fs.readFileSync(source,'utf8'));
  policy=compilePolicy(access.specification,access.app);
}
const wasm=renderServer(doc,policy);let starts=0;
const {instance}=await WebAssembly.instantiate(wasm,{http:{listen(){starts++;}}});
if(starts!==1)throw Error('Module start function must request exactly one listener');
for(const [i,route] of spec.fields[0].values.entries())for(const [j,grant] of spec.fields[1].values.entries()){
  if(spec.outcomes[instance.exports.dispatch(i,j)]!==judge(spec,{route,grant}).outcome)throw Error('WASM dispatch differs from the Prism');
}
process.stdout.write(wasm);
