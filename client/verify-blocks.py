"""Exercise the κ block-sequence contract against two API-generated disposable workspaces."""
import asyncio
import base64
import json
import httpx
from contextlib import asynccontextmanager
import os
import sys
import tempfile

from pathlib import Path
from unittest.mock import patch
from verify import connect, expect_error, materialize, serving

def envelope(data):
    return base64.b64encode(data).decode()

async def put(api, data, next_address=None):
    args = {'data': envelope(data)}
    if next_address is not None:
        args['next'] = next_address
    return (await api.call('put_block', **args))['address']

@asynccontextmanager
async def framed_peer(peer):
    """Forward the peer's MCP messages with controllable HTTP chunk boundaries."""
    state = {'width': 7, 'corrupt': False, 'reads': 0}
    async with httpx.AsyncClient(trust_env=False) as upstream:
        async def forward(reader, writer):
            try:
                try:
                    header = (await reader.readuntil(b'\r\n\r\n')).decode('ascii')
                except asyncio.IncompleteReadError as error:
                    if error.partial:
                        raise
                    return
                headers = dict(row.lower().split(': ', 1) for row in header.split('\r\n')[1:] if row)
                message = json.loads(await reader.readexactly(int(headers['content-length'])))
                response = await upstream.post(peer, json=message, headers={'Authorization':'Bearer acceptance-operator'})
                data = response.content
                if message.get('params', {}).get('name') == 'read_block':
                    state['reads'] += 1
                    selected=message['params']['arguments']['address']
                    if selected==state.get('hold'):
                        state['arrived'].set()
                        await asyncio.wait_for(state['resume'].wait(),10)
                    if state['corrupt'] or (state.get('except_root') and selected!=state['except_root']):
                        reply = response.json()
                        reply['result']['structuredContent']['bytes'] = envelope(b'wrong block')
                        data = json.dumps(reply).encode()
                writer.write(f'HTTP/1.1 {response.status_code} Reply\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n'.encode())
                width = state['width']
                for pos in range(0,len(data),width):
                    chunk = data[pos:pos+width]
                    writer.write(f'{len(chunk):x}\r\n'.encode()+chunk+b'\r\n')
                writer.write(b'0\r\n\r\n')
                await writer.drain()
            finally:
                writer.close()
                await writer.wait_closed()
        async with await asyncio.start_server(forward,'127.0.0.1',0) as server:
            port = server.sockets[0].getsockname()[1]
            yield f'http://127.0.0.1:{port}/mcp', state

async def main():
    async with connect(sys.argv[1], os.environ.get('CONTAINERS_API_TOKEN')) as live:
        projection = await live.call('get_projection')
    assert {'models/revision/classes.puml','models/revision/sequence.puml'} <= projection['files'].keys()
    token = 'acceptance-operator'
    with tempfile.TemporaryDirectory() as tmp:
        local, peer = (Path(tmp) / name for name in ('local', 'peer'))
        for target in (local, peer):
            materialize(projection, target)
        async with serving(peer) as endpoint, connect(endpoint, token) as remote, framed_peer(endpoint) as (transport, wire):
            with patch.dict(os.environ, CONTAINERS_BLOCK_PEER=transport, CONTAINERS_BLOCK_PEER_TOKEN=token):
                async with serving(local) as url, connect(url, token) as api:
                    vector=await put(api,b'abc')
                    assert vector=='blake3:7185648956a1a98ca6e20bafe13ef6733880347cb22be31f107ec662ba1af553'
                    assert base64.b64decode((await api.call('read_block',address=vector))['bytes']).hex()=='a1646461746143616263'
                    executable = await api.call('get_executable')
                    wasm = base64.b64decode(executable['base64'])
                    async def run(entry, scope='local', grant='operator'):
                        return await api.call('execute_block_sequence', address=entry, scope=scope, route='change', grant=grant)
                    assert (await run(executable['address']))['outcome'] == 'mutate'
                    tail = await put(remote, wasm[16:])
                    a = await put(api, wasm[:16], tail)
                    middle = await put(api, wasm[8:16], tail)
                    b = await put(api, wasm[:8], middle)
                    assert a != b and a == await put(api, wasm[:16], tail)
                    await expect_error(run(a), 'Local block unavailable')
                    assert (await api.call('read_block', address=tail))['outcome'] == 'unavailable'
                    assert wire['reads'] == 0
                    wire['corrupt'] = True
                    await expect_error(run(a, 'federated'), 'Block κ mismatch')
                    assert (await api.call('read_block', address=tail))['outcome']=='unavailable'
                    wire['corrupt'] = False
                    assert (await run(a, 'federated'))['outcome'] == 'mutate'
                    assert (await run(b))['outcome'] == 'mutate'
                    assert wire['reads']==2
                    # Another cold store receives the identical peer block in differently sized frames.
                    cold=Path(tmp)/'cold'
                    materialize(projection,cold)
                    wire['width']=29
                    async with serving(cold) as cold_url, connect(cold_url,token) as other:
                        assert await put(other,wasm[:16],tail)==a
                        assert (await other.call('execute_block_sequence',address=a,scope='federated',route='change',grant='operator'))==await run(a)
                        assert await other.call('read_block',address=tail)==await api.call('read_block',address=tail)
                    assert wire['reads']==3
                    local_head=(await api.call('get_workspace'))['revision']
                    # Advance only the peer. Local verification cannot rely on its own revision files.
                    remote_model=(await remote.call('get_prism',name='distribution'))['document']
                    remote_model['specification']['scope']+=' Peer-only closure fixture.'
                    base_kappa=(await remote.call('get_workspace'))['address']
                    changed=await remote.apply_change(base_kappa,{'distribution':remote_model})
                    assert changed['base_address']==base_kappa and changed['base']==local_head
                    peer_revision=changed['revision']
                    await expect_error(remote.apply_change(base_kappa,{'distribution':remote_model}), 'Stale base')
                    same=await remote.apply_change(changed['address'],{'distribution':remote_model})
                    assert same['built']==[] and same['address']==same['base_address']==changed['address']
                    certificate=await remote.call('verify_revision',revision=peer_revision)
                    root=certificate['address']
                    assert root==changed['address'] and root!=(await api.call('verify_revision'))['address']
                    before=wire['reads']
                    await expect_error(api.call('verify_revision',address=root),'Local block unavailable')
                    assert wire['reads']==before
                    wire['corrupt']=True
                    await expect_error(api.call('verify_revision',address=root,scope='federated'),'Block κ mismatch')
                    wire['corrupt']=False
                    wire['except_root']=root
                    await expect_error(api.call('verify_revision',address=root,scope='federated'),'Block κ mismatch')
                    del wire['except_root']
                    assert (await api.call('read_block',address=root))['outcome']=='use'
                    await expect_error(api.call('verify_revision',address=root),'Local block unavailable')
                    verified=await api.call('verify_revision',address=root,scope='federated',revision=peer_revision)
                    assert verified==certificate
                    await expect_error(api.call('verify_revision',address=root,revision=local_head),'Expected revision differs')
                    assert (await api.call('get_workspace'))['revision']==local_head
                    before=wire['reads']
                    assert await api.call('verify_revision',address=root)==verified
                    assert wire['reads']==before
                    def intent(name,scope):
                        return dict(root=root,closure=root,terms='until-release',scope=scope,intent=name)
                    first=intent('retained-copy','federated')
                    second=intent('released-copy','local')
                    held=await api.call('request_pin',**first)
                    assert held['status']=='pinned' and held['evidence'][0]['revision']==peer_revision
                    assert held['evidence'][0]['blocks']>len(verified['members'])
                    assert {k:held['evidence'][0][k] for k in first}==first
                    assert (await api.call('request_pin',**second))['retention']=='current'
                    await expect_error(api.call('request_pin',**{**first,'terms':'2 hours'}),'Unsupported revision retention')
                    await expect_error(api.call('request_pin',**{**first,'closure':base_kappa}),'exact revision closure')
                    await expect_error(api.call('request_pin',**{**first,'scope':'local'}),'different request')
                    assert (await api.call('release_pin',intent=second['intent']))['retention']=='released'
                    assert (await api.call('request_pin',**second))['withdrawn']
                    # Lose a peer-only block in the disposable retaining workspace.
                    lost=local/'.uor'/'blocks'/root.split(':')[1]
                    lost.unlink()
                    damaged=await api.call('get_pin',intent=first['intent'])
                    assert damaged['retention']=='degraded' and not damaged['evidence']
                    for _ in range(100):
                        recovered=await api.call('get_pin',intent=first['intent'])
                        if recovered['status']=='pinned':break
                        await asyncio.sleep(.1)
                    assert recovered['status']=='pinned' and recovered['evidence'][0]['blocks']==held['evidence'][0]['blocks']
                    assert (await api.call('get_workspace'))['address']==base_kappa

                    assert (await run(b,grant='reader'))['outcome'] == 'refuse'
                    assert await api.call('read_block',address=tail) == await remote.call('read_block',address=tail)
                    revised_tail = await put(api, wasm[16:-1])
                    revised = await put(api, wasm[:16], revised_tail)
                    assert revised != a
                    await expect_error(run(revised), 'Sequence differs')
                    assert (await run(b))['outcome'] == 'mutate'
                    async with connect(url) as reader:
                        await expect_error(put(reader, b'x'), 'refused')
                        await expect_error(reader.call('execute_block_sequence',address=a,scope='federated',route='change',grant='operator'), 'refused')
                # Startup restores the lost block before any pin/status request is made.
                lost.unlink()
                before=wire['reads']
                async with serving(local) as restarted:
                    for _ in range(200):
                        if lost.exists():break
                        await asyncio.sleep(.05)
                    assert lost.exists() and wire['reads']>before
                # A withdrawal arriving while a provider read is pending is terminal for that intent.
                fresh=Path(tmp)/'pending-withdraw'
                materialize(projection,fresh)
                async with serving(fresh) as another, connect(another,token) as operator:
                    job=intent('withdraw-in-flight','federated')
                    wire.update(hold=root,arrived=asyncio.Event(),resume=asyncio.Event())
                    accepted=await operator.call('request_pin',**job)
                    assert accepted['status']=='queued' and not accepted['evidence']
                    try:
                        await asyncio.wait_for(wire['arrived'].wait(),10)
                        terminal=await operator.call('release_pin',intent=job['intent'])
                        assert terminal['retention']=='released' and not terminal['evidence']
                    finally:
                        wire['resume'].set()
                        wire.pop('hold',None)
                    assert (await operator.call('request_pin',**job))['withdrawn']
                async with serving(fresh) as another, connect(another,token) as operator:
                    terminal=await operator.call('get_pin',intent=job['intent'])
                    assert terminal['withdrawn'] and not terminal['evidence']
        async with serving(local) as url, connect(url,token) as api:
            assert (await api.call('get_pin',intent='retained-copy'))['status']=='pinned'
            assert (await api.call('get_pin',intent='released-copy'))['withdrawn']
            assert await api.call('verify_revision',address=root,scope='local')==certificate
            assert (await api.call('get_workspace'))['address']==base_kappa
            assert (await api.call('execute_block_sequence',address=b,scope='local',route='change',grant='operator'))['outcome']=='mutate'
    print('Verified revision closure, participant pin evidence, autonomous restart repair, concurrent withdrawal and grants.')

if __name__ == '__main__':
    asyncio.run(main())
