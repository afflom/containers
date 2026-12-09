"""Exercise routing using only the single HTTP MCP endpoint of each generated workspace."""
import asyncio, base64, json, os, socket, subprocess, sys, tempfile
from contextlib import AsyncExitStack, asynccontextmanager
from pathlib import Path
import httpx
from verify import connect, expect_error, materialize

@asynccontextmanager
async def participant(repo,seeds):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
    url=f'http://127.0.0.1:{port}/mcp'
    env={k:v for k,v in os.environ.items() if not k.startswith('CONTAINERS_') and k not in ('NODE_OPTIONS','GITHUB_TOKEN')}
    env.update(CONTAINERS_API_TOKEN='test-operator',CONTAINERS_FEDERATION_URL=url,
               CONTAINERS_FEDERATION_DOMAIN='loopback',CONTAINERS_FEDERATION_TOKEN='test-federation',
               CONTAINERS_FEDERATION_BOOTSTRAP=json.dumps(seeds))
    p=subprocess.Popen([repo/'run','--port',str(port)],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
    try:
        async with httpx.AsyncClient(trust_env=False) as h:
            for _ in range(150):
                if p.poll() is not None:raise RuntimeError(p.stderr.read().decode())
                try:
                    (await h.get(url.removesuffix('/mcp')+'/')).raise_for_status();break
                except httpx.ConnectError:await asyncio.sleep(.05)
        async with connect(url,'test-operator') as client:yield url,client
    finally:
        p.terminate();p.wait(10)
async def main():
    async with connect(sys.argv[1],os.environ.get('CONTAINERS_API_TOKEN')) as live:
        projection=await live.call('get_projection')
        await expect_error(live.call('discover_revision',address=(await live.call('get_workspace'))['address']),'disabled')
    with tempfile.TemporaryDirectory() as tmp:
        async with AsyncExitStack() as stack:
            async def start(name,seeds):
                path=Path(tmp)/name;materialize(projection,path)
                return await stack.enter_async_context(participant(path,seeds))
            router,reg=await start('router',[])
            src,provider=await start('source',[router])
            intermediate,_=await start('intermediate',[router])
            _,consumer=await start('consumer',[intermediate])
            base=await provider.call('get_workspace')
            model=(await provider.call('get_prism',name='distribution'))['document']
            model['specification']['scope']+=' Federation test revision.'
            change=await provider.apply_change(base['address'],{'distribution':model})
            root=change['address'];report=await provider.call('verify_revision')
            assert (await consumer.call('discover_revision',address=root))['providers']==[]
            await expect_error(consumer.call('verify_revision',address=root,scope='local'),'Local block unavailable')
            receipt=await provider.call('advertise_revision',address=root)
            assert receipt['provider']==src and router in receipt['acknowledged'] and receipt['blocks']>7
            assert (await consumer.call('discover_revision',address=root))['providers']==[src]
            assert await consumer.call('verify_revision',address=root,scope='federated')==report
            assert await consumer.call('verify_revision',address=root,scope='local')==report
            assert (await consumer.call('get_workspace'))['address']==base['address']
            await expect_error(reg.call('dht_exchange',address=base['address'],method='ADD_PROVIDER',source=src),'did not confirm')
            async with httpx.AsyncClient(trust_env=False,headers={'Authorization':'Bearer test-federation'}) as http:
                async def call(tool,args):
                    response=await http.post(src,json={'jsonrpc':'2.0','id':1,'method':'tools/call','params':{'name':tool,'arguments':args}})
                    return response.json()
                unknown=await provider.call('put_block',data=base64.b64encode(b'private block').decode())
                assert (await call('read_block',unknown))['result']['structuredContent']['outcome']=='unavailable'
                denied=await call('get_workspace',{})
                assert 'error' in denied or denied['result'].get('isError')
    print('Verified API-owned publication, iterative discovery, closure transfer, offline lookup and federation grants.')
if __name__=='__main__':asyncio.run(main())
