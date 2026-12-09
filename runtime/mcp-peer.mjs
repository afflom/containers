export async function callPeer(endpoint,token,operation,args,authorize){
  const headers={'content-type':'application/json',accept:'application/json, text/event-stream'};
  if(token)headers.authorization='Bearer '+token;
  async function post(message){
    authorize();
    const r=await fetch(endpoint,{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(10000),
      body:JSON.stringify({jsonrpc:'2.0',...message})});
    if(!r.ok){await r.body?.cancel();throw Error('Peer HTTP '+r.status);}
    if(!Object.hasOwn(message,'id')){await r.body?.cancel();return;}
    const session=r.headers.get('mcp-session-id');if(session)headers['mcp-session-id']=session;
    const chunks=[];let size=0;
    for await(const chunk of r.body){size+=chunk.length;if(size>1048576)throw Error('Peer response exceeds limit');chunks.push(chunk);}
    const response=JSON.parse(Buffer.concat(chunks));
    if(response.id!==message.id || response.jsonrpc!=='2.0' || response.error || !response.result)throw Error('Invalid MCP peer response');
    return response.result;
  }
  const hello=await post({id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'afflom/containers',version:'1'}}});
  if(hello.protocolVersion!=='2025-06-18' || !hello.capabilities?.tools)throw Error('Incompatible MCP peer');
  headers['mcp-protocol-version']=hello.protocolVersion;
  await post({method:'notifications/initialized'});
  const reply=await post({id:2,method:'tools/call',params:{name:operation,arguments:args}});
  if(reply.isError || !reply.structuredContent)throw Error('Peer did not fulfill '+operation);
  return reply.structuredContent;
}
