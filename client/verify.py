"""Verify the model-to-API revision transition on disposable snapshots."""
import asyncio, base64, copy, hashlib, importlib.util, json, os, shutil, socket, subprocess, tempfile
from contextlib import asynccontextmanager
from pathlib import Path
import httpx
import sys
from client import connect

def materialize(snapshot, destination):
    destination.mkdir()
    for name, item in snapshot['files'].items():
        target = (destination / name).resolve()
        if not target.is_relative_to(destination.resolve()):
            raise ValueError('Invalid projection path')
        target.parent.mkdir(parents=True, exist_ok=True)
        data = base64.b64decode(item['content']) if item['encoding'] == 'base64' else item['content'].encode()
        target.write_bytes(data)
        target.chmod(int(item['mode'], 8) & 511)

def sdk(folder):
    spec = importlib.util.spec_from_file_location('pinned_client', folder / 'client.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

@asynccontextmanager
async def serving(repo):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    env = {k: v for k, v in os.environ.items() if k not in ('GITHUB_TOKEN', 'GH_TOKEN', 'NODE_OPTIONS')}
    env.update(CONTAINERS_API_TOKEN='acceptance-operator', HTTP_PROXY='http://127.0.0.1:1', HTTPS_PROXY='http://127.0.0.1:1')
    p = subprocess.Popen([str(repo / 'run'), '--port', str(port)], cwd='/', env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    url = f'http://127.0.0.1:{port}'
    try:
        async with httpx.AsyncClient(trust_env=False) as h:
            for _ in range(80):
                if p.poll() is not None:
                    raise RuntimeError(p.stderr.read().decode())
                try:
                    (await h.get(url + '/')).raise_for_status()
                    break
                except httpx.ConnectError:
                    await asyncio.sleep(0.05)
        yield (url + '/mcp')
    finally:
        p.terminate()
        p.wait(5)

async def expect_error(action, fragment):
    try:
        await action
    except Exception as e:

        def messages(x):
            return ' '.join([str(x), *(messages(y) for y in getattr(x, 'exceptions', []))])
        assert fragment.lower() in messages(e).lower(), messages(e)
    else:
        raise AssertionError('Expected refusal ' + fragment)

async def main(tmp):
    async with connect(sys.argv[1], os.environ.get('CONTAINERS_API_TOKEN')) as source:
        status = await source.call('get_workspace')
        seed = await source.call('get_projection', revision=status['running']['revision'])
    repo = tmp / 'snapshot-a'
    materialize(seed, repo)
    external = tmp / 'external-a'
    shutil.copytree(repo / 'client', external)
    a = sdk(external)
    token = 'acceptance-operator'
    async with serving(repo) as url:
        async with a.connect(url, token) as c:
            state = await c.call('get_workspace')
            base = state['revision']
            assert seed['revision'] == base == state['running']['revision']
            root = (await c.call('get_prism', name='uor-containers', revision=base))['document']
            assert await c.call('get_projection', revision=base) == seed
            assert '## Changing an accepted revision' in (await c.call('get_specification'))['content']
            assert (await c.apply_change(base, {'uor-containers': root}))['revision'] == base
            await expect_error(c.apply_change('outdated', {'uor-containers': root}), 'Stale base')
            bad = copy.deepcopy(root)
            bad['specification']['operationModel']['apply_change']['parameters'][0]['role'] = 'unknown'
            await expect_error(c.apply_change(base, {'uor-containers': bad}), 'Unresolved apply_change')
            async with a.connect(url) as reader:
                await expect_error(reader.apply_change(base, {'uor-containers': root}), 'refused')
            assert (await c.call('get_workspace'))['revision'] == base
            updated = copy.deepcopy(root)
            op = updated['specification']['operationModel']['apply_change']
            scenario = op['verification']
            base_parameter = next((p for p in op['parameters'] if p['role'] == scenario['parameterRole']))
            alternate = scenario['alternateName'] if base_parameter['name'] != scenario['alternateName'] else 'expected_revision'
            base_parameter['name'] = alternate
            results = await asyncio.gather(*[c.apply_change(base, {'uor-containers': updated}) for _ in range(2)], return_exceptions=True)
            receipts = [r for r in results if isinstance(r, dict)]
            assert len(receipts) == 1 and any(('Stale base' in str(r) for r in results)), results
            nextrev = receipts[0]['revision']
            assert nextrev != base
            assert (await c.call('get_workspace'))['running'] == state['running']
            future = await c.call('get_projection', revision=nextrev)
    repo2 = tmp / 'snapshot-b'
    materialize(future, repo2)
    external2 = tmp / 'external-b'
    shutil.copytree(repo2 / 'client', external2)
    b = sdk(external2)
    async with serving(repo2) as url:

        async def old():
            async with a.connect(url, token):
                pass
        await expect_error(old(), 'differs from generated client pin')
        async with b.connect(url, token) as c:
            state = await c.call('get_workspace')
            assert state['running']['revision'] == nextrev
            exe = await c.call('get_executable')
            assert hashlib.sha256(base64.b64decode(exe['base64'])).hexdigest() == state['running']['wasm_sha256']
            assert b.CONTRACT['mutation']['base'] == alternate
            assert (await c.apply_change(nextrev, {'uor-containers': updated}))['revision'] == nextrev
    print('PASS reproducible projection, external client pins, refusals, no-op, concurrent compare-and-swap, running identity and generated API rename on fresh startup', base, nextrev)
if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python client/verify.py HTTP_MCP_URL')
    with tempfile.TemporaryDirectory() as d:
        asyncio.run(main(Path(d)))
