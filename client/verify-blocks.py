"""Exercise the κ block-sequence contract against two API-generated disposable workspaces."""
import asyncio
import base64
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

async def main():
    async with connect(sys.argv[1], os.environ.get('CONTAINERS_API_TOKEN')) as live:
        projection = await live.call('get_projection')
    token = 'acceptance-operator'
    with tempfile.TemporaryDirectory() as tmp:
        local, peer = (Path(tmp) / name for name in ('local', 'peer'))
        for target in (local, peer):
            materialize(projection, target)
        async with serving(peer) as endpoint, connect(endpoint, token) as remote:
            with patch.dict(os.environ, CONTAINERS_BLOCK_PEER=endpoint, CONTAINERS_BLOCK_PEER_TOKEN=token):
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
                    assert (await run(a, 'federated'))['outcome'] == 'mutate'
                    assert (await run(b))['outcome'] == 'mutate'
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
        async with serving(local) as url, connect(url,token) as api:
            assert (await api.call('execute_block_sequence',address=b,scope='local',route='change',grant='operator'))['outcome']=='mutate'
    print('Verified shared tails, federated resolution, offline restart, independent inputs, mutation and grants.')

if __name__ == '__main__':
    asyncio.run(main())
