import {enforce} from './policy.mjs';
import {judge} from './prism/builder/vendor/prism-code/src/journey/spec.mjs';
import {blake3} from './vendor/block-codecs.mjs';
import {fromEnvelope,addressOf} from './blocks.mjs';

// The operator configures one peer and its independent credential on the host.
// A continuation can select only a κ within that grant.
function peerEndpoint() {
  if (!process.env.CONTAINERS_BLOCK_PEER) throw Error('No authorized block peer');
  const url = new URL(process.env.CONTAINERS_BLOCK_PEER);
  const loopback = ['127.0.0.1','[::1]','localhost'].includes(url.hostname);
  if (url.username || url.password || url.hash || url.search || url.pathname !== '/mcp' ||
      !(url.protocol === 'https:' || (loopback && url.protocol === 'http:')))
    throw Error('Invalid configured block peer');
  return url;
}
async function peerBlock(address, activePolicy, grant) {
  const url = peerEndpoint();
  const destination=url.href;
  const headers = {'content-type':'application/json',accept:'application/json, text/event-stream'};
  if (process.env.CONTAINERS_BLOCK_PEER_TOKEN) headers.authorization = 'Bearer '+process.env.CONTAINERS_BLOCK_PEER_TOKEN;
  async function post(message) {
    enforce(activePolicy(),'peer.lookup',grant,{destination});
    const reply = await fetch(url,{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(10000),
      body:JSON.stringify({jsonrpc:'2.0',...message})});
    if (!reply.ok) throw Error('Block peer HTTP '+reply.status);
    if (!Object.hasOwn(message,'id')) { await reply.body?.cancel(); return; }
    const session = reply.headers.get('mcp-session-id');
    if (session) headers['mcp-session-id'] = session;
    const chunks=[]; let size=0;
    for await (const chunk of reply.body) {
      size+=chunk.length;
      if (size>1024*1024) throw Error('Block peer response exceeds limit');
      chunks.push(chunk);
    }
    const response=JSON.parse(Buffer.concat(chunks));
    if (response.id!==message.id || response.jsonrpc!=='2.0' || response.error || !response.result)
      throw Error('Invalid block peer response');
    return response.result;
  }
  const hello=await post({id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'uor-containers',version:'1'}}});
  if (hello.protocolVersion!=='2025-06-18' || !hello.capabilities?.tools) throw Error('Incompatible block peer');
  headers['mcp-protocol-version']=hello.protocolVersion;
  await post({method:'notifications/initialized'});
  const reply=await post({id:2,method:'tools/call',params:{name:'read_block',arguments:{address}}});
  const record=reply.structuredContent;
  if (reply.isError || record?.address!==address || record.outcome!=='use') throw Error('Requested block unavailable from peer');
  return fromEnvelope(record.bytes);
}
export async function executeSequence({store,revision,args,context,activePolicy,authenticatedGrant}) {
  const expected=store.executable(revision);
  const run=store.part(revision,'run','model');
  const request={route:args.route,grant:args.grant};
  const inputs=run.app.fields.map(field=>field.values.indexOf(request[field.name]));
  if (inputs.includes(-1)) throw Error('Unknown Run dispatch input');
  const module=await compileSequence(args.address,expected,async address=>{
    return resolveBlock({store,context,activePolicy,authenticatedGrant},address,args.scope);
  });
  // Evaluate the modeled decision without granting the guest a listener or dispatching the selected effect.
  const guest=new WebAssembly.Instance(module,{http:{listen(){}}});
  const outcome=run.app.outcomes[guest.exports.dispatch(...inputs)];
  return {address:args.address,revision,outcome};
}

export async function compileSequence(entry, expected, resolve) {
  const hash=blake3.create();
  const expectedAddress=addressOf(expected);
  let size=0, address=entry;
  const stream=new ReadableStream({async pull(controller) {
    if (!address) {
      if (size!==expected.length || 'blake3:'+Buffer.from(hash.digest()).toString('hex')!==expectedAddress)
        throw Error('Sequence differs from selected executable');
      controller.close(); return;
    }
    const block=await resolve(address);
    if (!block) throw Error('Local block unavailable');
    size+=block.data.length;
    if (size>expected.length) throw Error('Sequence exceeds selected executable');
    hash.update(block.data);
    controller.enqueue(block.data);
    address=block.next;
  }});
  return WebAssembly.compileStreaming(new Response(stream,{headers:{'Content-Type':'application/wasm'}}));
}

export async function resolveBlock({store,context,activePolicy,authenticatedGrant},address,scope){
  const resolver=context.docs['object-space-resolver'].app;
    let block=store.blocks.get(address);
    if (!block) {
      if (judge(resolver,{local:'absent',scope}).outcome!=='querypeer') throw Error('Local block unavailable');
      store.blocks.keep(address,await peerBlock(address,activePolicy,authenticatedGrant));
      block=store.blocks.get(address);
    }
    return block;
}
