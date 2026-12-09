import Ajv2020 from './vendor/ajv2020.cjs';
import {id} from './store.mjs';

const compiler=new Ajv2020({strict:false,strictSchema:true,ownProperties:true,
  validateFormats:false,addUsedSchema:false});
const cache=new Map();

export function compileSchema(schema){
  if(!schema || schema.type!=='object') throw Error('MCP tool schemas must describe an object');
  const key=id(schema);
  if(cache.has(key)) return cache.get(key);
  const check=compiler.compile(schema);
  compiler.removeSchema(schema);
  if(check.$async) throw Error('Asynchronous schema evaluation is unsupported');
  // Validators referenced by a running revision remain live independently of this reuse cache.
  if(cache.size>=128)cache.delete(cache.keys().next().value);
  cache.set(key,check);
  return check;
}

export function requireValid(check,value){
  if(!check(value)){
    const issue=check.errors?.[0];
    throw Error('Schema validation failed '+(issue?.instancePath || '/')+' '+(issue?.message || ''));
  }
}
