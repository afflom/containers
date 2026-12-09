"""Verify public closure disclosure through two generated workspaces with independent credentials."""
import asyncio
import base64
from contextlib import asynccontextmanager
import os
from pathlib import Path
import socket
import ssl
import subprocess
import sys
import tempfile

import httpx
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client
from client import Client, connect
from verify import expect_error, materialize


def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


@asynccontextmanager
async def serving(folder, port, settings):
    env = {k: v for k, v in os.environ.items() if not k.startswith('CONTAINERS_')
           and k not in ('GITHUB_TOKEN', 'NODE_OPTIONS')}
    process = subprocess.Popen([folder / 'run', '--port', str(port)], env={**env, **settings},
                               stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    try:
        for _ in range(150):
            if process.poll() is not None:
                raise RuntimeError(process.stderr.read().decode())
            try:
                with socket.create_connection(('127.0.0.1', port), timeout=0.1):
                    break
            except OSError:
                await asyncio.sleep(0.05)
        yield
    finally:
        process.terminate()
        process.wait(10)


@asynccontextmanager
async def session(url, trust, token=None):
    headers = {'Authorization': 'Bearer ' + token} if token else {}
    async with httpx.AsyncClient(verify=trust, headers=headers, trust_env=False) as http:
        async with streamable_http_client(url,http_client=http) as (rx,tx,_):
            async with ClientSession(rx,tx) as mcp:
                await mcp.initialize()
                yield mcp, Client(mcp)



async def verify_public_router(consumer, port, cert, key):
    import json
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
    from threading import Thread
    requests=[]
    peer='12D3KooWJpDJQs9HDBizLaMg7PbA8a13W1PrWEhLkBLud2RivGPA'
    replies=[(200,{'Providers':[{'Schema':'future'},{'Schema':'peer','ID':peer,'Protocols':['transport-bitswap'],'FutureField':1}]}),
             (404,{}),(503,{}),(200,{'Providers':'bad'})]
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            requests.append((self.path,self.headers.get('Authorization'),self.headers.get('Accept')))
            code,body=replies.pop(0)
            data=json.dumps(body).encode()
            self.send_response(code)
            self.send_header('Content-Type','application/json')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        def log_message(self,*args):
            pass
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as router:
        tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(cert,key)
        router.socket=tls.wrap_socket(router.socket,server_side=True)
        origin=f'https://127.0.0.1:{router.server_port}'
        worker=Thread(target=router.serve_forever,daemon=True)
        worker.start()
        try:
            async with serving(consumer,port,{'CONTAINERS_API_TOKEN':'consumer','CONTAINERS_PUBLIC_ROUTER':origin,
                                             'NODE_EXTRA_CA_CERTS':str(cert)}), connect(f'http://127.0.0.1:{port}/mcp','consumer') as api:
                root=(await api.call('get_workspace'))['address']
                cid='b'+base64.b32encode(bytes([1,0x71,0x1e,32])+bytes.fromhex(root.split(':')[1])).decode().lower().rstrip('=')
                lookup=lambda: api.call('discover_revision',scope='public',address=root)
                first=await lookup()
                assert first=={'scope':'public','router':origin,'address':root,'cid':cid,
                               'providers':[{'Schema':'peer','ID':peer,'Protocols':['transport-bitswap']}]}
                assert (await lookup())['providers']==[]
                await expect_error(lookup(),'unexpected response')
                await expect_error(lookup(),'Invalid public provider list')
                assert requests==[('/routing/v1/providers/'+cid,None,'application/json')]*4
                assert (await api.call('get_public_revision',address=root))['state']=='private'
                import xml.etree.ElementTree as ET
                ac=(await api.call('get_prism',name='access-control'))['document']
                policy=ET.fromstring(ac['specification']['policyDocument'])
                rule=next(x for x in policy if x.get('RuleId')=='routing.public.lookup')
                policy.remove(rule)
                ac['specification']['policyDocument']=ET.tostring(policy,encoding='unicode')
                await api.apply_change(root,{'access-control':ac})
                await expect_error(lookup(),'refused')
                assert len(requests)==4
        finally:
            router.shutdown()
            worker.join()


async def main():
    async with connect(sys.argv[1], os.environ.get('CONTAINERS_API_TOKEN')) as api:
        projection = await api.call('get_projection')
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        source, consumer = tmp/'source', tmp/'consumer'
        materialize(projection, source)
        materialize(projection, consumer)
        key, cert = tmp/'key', tmp/'cert'
        subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1',
                        '-keyout',key,'-out',cert,'-subj','/CN=localhost',
                        '-addext','subjectAltName=IP:127.0.0.1'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        sp, cp = free_port(), free_port()
        while cp==sp:
            cp=free_port()
        origin=f'https://127.0.0.1:{sp}'
        endpoint=origin+'/mcp'
        settings={'CONTAINERS_PUBLIC_ORIGIN':origin,'CONTAINERS_TLS_CERT':str(cert),
                  'CONTAINERS_TLS_KEY':str(key),'CONTAINERS_API_TOKEN':'publisher'}
        trust=ssl.create_default_context(cafile=str(cert))
        read=lambda api,address: api.call('read_block',address=address)
        async with serving(source,sp,settings), session(endpoint,trust,'publisher') as (_,owner), session(endpoint,trust) as (wire,guest):
            assert [t.name for t in (await wire.list_tools()).tools]==['read_block']
            await expect_error(guest.call('get_workspace'),'refused')
            base=(await owner.call('get_workspace'))['address']
            model=(await owner.call('get_prism',name='distribution'))['document']
            model['specification']['scope']+=' Independently published revision.'
            root=(await owner.apply_change(base,{'distribution':model}))['address']
            private=(await owner.call('put_block',data=base64.b64encode(b'undisclosed').decode()))['address']
            shared=(await owner.call('get_executable'))['address']
            report=await owner.call('verify_revision',address=root)
            assert (await read(guest,root))['outcome']=='unavailable'
            assert (await owner.call('get_public_revision',address=root))['version']==0
            run=(await owner.call('get_prism',name='run'))['document']
            deny=next(r for r in run['app']['rules'] if r['then']=='refuse' and r['when'][0]['value']=='public')
            run['app']['rules'].remove(deny)
            await expect_error(owner.apply_change(root,{'run':run}),'Public Run decision differs')
            import time
            expires=int(time.time()*1000)+3600000
            async def publish(addr,version=0):
                return await owner.call('set_public_revision',address=addr,mode='publish',version=version,expires=expires)
            await expect_error(publish(private),'CBOR')
            assert (await owner.call('get_public_revision',address=private))['version']==0
            await publish(base)
            await publish(root)
            assert (await read(guest,root))['outcome']=='use'
            assert (await read(guest,private))['outcome']=='unavailable'
            await expect_error(guest.call('set_public_revision',address=root,mode='withdraw',version=1),'refused')
            await expect_error(publish(root),'Stale')
            async with serving(consumer,cp,{'CONTAINERS_API_TOKEN':'consumer','CONTAINERS_BLOCK_PEER':endpoint,
                                            'NODE_EXTRA_CA_CERTS':str(cert)}):
                async with connect(f'http://127.0.0.1:{cp}/mcp','consumer') as client:
                    await expect_error(client.call('verify_revision',address=root,scope='local'),'Local block unavailable')
                    assert await client.call('verify_revision',address=root,scope='federated')==report
                    await owner.call('set_public_revision',address=root,mode='withdraw',version=1)
                    assert (await read(guest,root))['outcome']=='unavailable'
                    assert (await read(guest,shared))['outcome']=='use'
                    assert await client.call('verify_revision',address=root,scope='local')==report
                    assert (await client.call('get_workspace'))['address']==base
            async with httpx.AsyncClient(verify=trust,trust_env=False) as http:
                assert (await http.get(origin+'/')).status_code==403
                assert (await http.post(endpoint,headers={'Authorization':'Bearer invalid'})).status_code==401
        async with serving(source,sp,settings), session(endpoint,trust) as (_,guest):
            assert (await read(guest,base))['outcome']=='use'
            assert (await read(guest,root))['outcome']=='unavailable'
        clock={'NODE_OPTIONS':'--import=data:text/javascript,const%20now%3DDate.now.bind(Date)%3BDate.now%3D()%3D%3Enow()%2B7200000'}
        async with serving(source,sp,{**settings,**clock}), session(endpoint,trust) as (_,guest), session(endpoint,trust,'publisher') as (_,owner):
            assert (await owner.call('get_public_revision',address=base))['state']=='expired'
            assert (await read(guest,base))['outcome']=='unavailable'
            assert (await read(guest,shared))['outcome']=='unavailable'
        await verify_public_router(consumer,cp,cert,key)
    print('PASS public provider lookup, TLS MCP disclosure, independent retrieval, shared blocks, withdrawal, restart and expiry.')


if __name__=='__main__':
    asyncio.run(main())
