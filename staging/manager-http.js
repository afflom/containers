self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(url.href!==new URL('.uor-browser/mcp',self.registration.scope).href)return;
 event.respondWith((async()=>{
  if(event.request.method!=='POST'||!event.clientId)return new Response(null,{status:405});
  const client=await self.clients.get(event.clientId);
  if(!client)return new Response(null,{status:503});
  const q=await event.request.json(),channel=new MessageChannel();
  return new Promise(resolve=>{
   const finish=res=>{clearTimeout(timer);channel.port1.close();resolve(res);};
   const timer=setTimeout(()=>finish(new Response(null,{status:504})),45000);
   channel.port1.onmessage=({data})=>finish(Response.json(data));
   client.postMessage({type:'uor.browser.mcp',q},[channel.port2]);
  });
 })());
});
