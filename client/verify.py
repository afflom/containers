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
    p = subprocess.Popen([str(repo / 'run'), '--port', str(port)], cwd='/', env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    url = f'http://127.0.0.1:{port}'
    try:
        await wait_serving(p)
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

async def verify_access_policy(seed,tmp):
    import xml.etree.ElementTree as ET
    ns='{urn:oasis:names:tc:xacml:3.0:core:schema:wd-17}'
    target=tmp/'policy-snapshot'
    materialize(seed,target)
    from contextlib import AsyncExitStack
    from unittest.mock import patch
    contacts=[]
    async def observe(reader,writer):
        contacts.append(True)
        writer.close()
        await writer.wait_closed()
    async with AsyncExitStack() as stack:
        listener=await stack.enter_async_context(await asyncio.start_server(observe,'127.0.0.1',0))
        peer_port=listener.sockets[0].getsockname()[1]
        stack.enter_context(patch.dict(os.environ,CONTAINERS_BLOCK_PEER=f'http://127.0.0.1:{peer_port}/mcp'))
        url=await stack.enter_async_context(serving(target))
        api=await stack.enter_async_context(connect(url,'acceptance-operator'))
        old=seed['revision']
        state=await api.call('verify_revision')
        executable=await api.call('get_executable')
        assert state['executable']['address']==executable['address']
        assert (await api.call('read_block',address=executable['address']))['outcome']=='use'
        model=(await api.call('get_prism',name='access-control'))['document']
        mismatch=copy.deepcopy(model)
        mismatch['specification']['policyReference']['selected']['version']='999'
        await expect_error(api.apply_change(old,{'access-control':mismatch}),'unresolved workspace XACML policy')
        assert (await api.call('get_workspace'))['revision']==old
        document=ET.fromstring(model['specification']['policyDocument'])
        rules={r.get('RuleId'):r for r in document.findall(ns+'Rule')}
        # Refuse a write with a valid operator credential and a historical read through both interfaces.
        rules['distribution/pinrequest'].set('Effect','Deny')
        rules['run/executable'].set('Effect','Deny')
        # Withhold authority from a nested peer effect independently of the outer execution tool.
        rules['peer.lookup'].set('Effect','Deny')
        rules['peer.lookup'].remove(rules['peer.lookup'].find(ns+'ObligationExpressions'))
        # Absence of a matching rule and unfulfilled obligations both refuse an otherwise permitted operation.
        document.remove(rules['distribution/pinrelease'])
        obligations=ET.SubElement(rules['object-space-resolver/putblock'],ns+'ObligationExpressions')
        ET.SubElement(obligations,ns+'ObligationExpression',{'FulfillOn':'Permit','ObligationId':'urn:test:unavailable'})
        model['specification']['policyDocument']=ET.tostring(document,encoding='unicode')
        changed=await api.apply_change(old,{'access-control':model})
        cur=changed['revision']
        assert cur!=old
        await expect_error(api.call('execute_block_sequence',address='blake3:'+'0'*64,scope='federated',route='change',grant='operator'),'refused by selected policy')
        assert not contacts
        await expect_error(api.call('put_block',data='YWJj'),'unfulfilled policy obligation')
        assert (await api.call('read_block',address='blake3:7185648956a1a98ca6e20bafe13ef6733880347cb22be31f107ec662ba1af553'))['outcome']=='unavailable'
        await expect_error(api.call('get_executable',revision=old),'refused by selected policy')
        async with httpx.AsyncClient(trust_env=False) as browser:
            assert (await browser.get(url.removesuffix('/mcp')+'/server.wasm')).status_code==403
        await expect_error(api.call('release_pin',intent='test-policy-absent'),'refused by selected policy')
        args={'root':'r','closure':'c','intent':'test-policy-no-write','scope':'local','terms':'t'}
        await expect_error(api.call('request_pin',**args),'refused by selected policy')
        await expect_error(api.call('get_pin',intent=args['intent']),'ENOENT')
        assert (await api.call('get_workspace'))['revision']==cur

async def verify_change_policy(seed, tmp):
    import xml.etree.ElementTree as ET
    ns = '{urn:oasis:names:tc:xacml:3.0:core:schema:wd-17}'
    repo = tmp / 'mutation-policy'
    materialize(seed, repo)
    async with serving(repo) as url, connect(url,'acceptance-operator') as api:
        run = (await api.call('get_prism', name='run'))['document']
        access = (await api.call('get_prism', name='access-control'))['document']
        # In this disposable projection only, signal when the handler begins
        # reading the request. The client owns the remainder of the body.
        marker = tmp / 'admitted'
        sources = run['specification']['hostSources']
        before = '  const chunks=[];let size=0;'
        assert sources['runtime/service.mjs'].count(before) == 1
        signal = "  if(req.headers['x-test-admission']) (await import('node:fs')).writeFileSync(" + json.dumps(str(marker)) + ",revision);\n"
        sources['runtime/service.mjs'] = sources['runtime/service.mjs'].replace(before,signal+before)
        admitted = await api.apply_change(seed['revision'], {'run':run})
        previous = (await api.call('get_executable'))['address']
        body = asyncio.Future()
        async def stream():
            yield b' '
            yield await body
        headers = {'content-type':'application/json','authorization':'Bearer acceptance-operator','x-test-admission':'1'}
        async with httpx.AsyncClient(trust_env=False, timeout=60) as http:
            pending = asyncio.create_task(http.post(url, headers=headers, content=stream()))
            try:
                async with asyncio.timeout(15):
                    while not marker.exists():
                        await asyncio.sleep(.02)
                assert marker.read_text() == admitted['revision']
                document = ET.fromstring(access['specification']['policyDocument'])
                permit = next(r for r in document.findall(ns+'Rule') if r.get('RuleId')=='uor-containers/change')
                deny = copy.deepcopy(permit)
                deny.set('RuleId','deny-mutation-first')
                deny.set('Effect','Deny')
                deny.remove(deny.find(ns+'ObligationExpressions'))
                document.insert(list(document).index(permit), deny)
                access['specification']['policyDocument'] = ET.tostring(document,encoding='unicode')
                revoked = await api.apply_change(admitted['address'], {'access-control':access})
                assert revoked['revision'] == (await api.call('get_workspace'))['activation']['serving']['revision']
                assert previous != (await api.call('get_executable'))['address']
                # A current base eliminates stale-head rejection as an explanation.
                roles = seed['files']['client/contract.json']['content']
                roles = json.loads(roles)['mutation']
                arguments = {roles['base']:revoked['address'], roles['changes']:{'access-control':access}}
                body.set_result(json.dumps({'jsonrpc':'2.0','id':1,'method':'tools/call','params':{'name':'apply_change','arguments':arguments}}).encode())
                result = (await pending).json()['result']
                assert result['isError'] and 'refused by selected change policy' in result['content'][0]['text']
                await expect_error(api.apply_change(revoked['revision'],{'run':run}), 'refused by selected change policy')
                assert (await api.call('get_workspace'))['revision'] == revoked['revision']
            finally:
                if not pending.done():
                    pending.cancel()
                    await asyncio.gather(pending,return_exceptions=True)
    print('PASS mutation revocation across admitted and serving revisions with a current κ base.')



async def main(tmp):
    async with connect(sys.argv[1], os.environ.get('CONTAINERS_API_TOKEN')) as source:
        status = await source.call('get_workspace')
        seed = await source.call('get_projection', revision=status['api']['revision'])
    await verify_access_policy(seed,tmp)
    await verify_change_policy(seed,tmp)
    repo = tmp / 'snapshot-a'
    materialize(seed, repo)
    subprocess.run(['node',str(repo/'client'/'verify-release.mjs'),str(repo)],check=True)
    external = tmp / 'external-a'
    shutil.copytree(repo / 'client', external)
    a = sdk(external)
    token = 'acceptance-operator'
    async with serving(repo) as url:
        async with a.connect(url, token, timeout=30.0) as c:
            state = await c.call('get_workspace')
            base = state['revision']
            assert seed['revision'] == base == state['running']['revision']
            report = await c.call('verify_revision', revision=base)
            assert set(report['members']) == set(state['members'])
            for name, member in report['members'].items():
                assert member['model'] == state['members'][name]['model']
                assert member['markdown'] == state['members'][name]['markdown']
                assert member['kappa'] == (await c.call('get_prism_address', name=name))['address']
            assert report['executable']['sha256'] == state['running']['wasm_sha256']
            assert report['declared_imports']['uor.addr.json']['sha256']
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
            for member, feature in state['api']['features'].items():
                definition = await c.call('get_prism', name=member, revision=base)
                doc = definition['document']
                assert feature['requirements'] == [row['id'] for row in doc['specification']['clauses']]
                name = 'evaluate_' + member.replace('-', '_')
                inputs = {field['name']: field['values'][0] for field in doc['app']['fields']}
                outcome = await c.call(name, **inputs)
                assert outcome['outcome'] in doc['app']['outcomes']
            intent = dict(intent='verification', root=base, closure=base, terms='local', scope='local')
            assert not (await c.call('request_pin', **intent))['withdrawn']
            assert (await c.call('get_pin', intent='verification'))['network'] == 'offline'
            assert (await c.call('release_pin', intent='verification'))['withdrawn']
            assert (await c.call('request_pin', **intent))['withdrawn']
            assert (await c.call('get_workspace'))['revision'] == base
            distribution = (await c.call('get_prism', name='distribution', revision=base))['document']
            incomplete = copy.deepcopy(distribution)
            incomplete['specification']['api']['operations'] = [op for op in incomplete['specification']['api']['operations'] if op['name']!='request_pin']
            await expect_error(c.apply_change(base, {'distribution':incomplete}), 'Unbound component operation')
            client_doc = (await c.call('get_prism', name='client', revision=base))['document']
            invalid_client = copy.deepcopy(client_doc)
            invalid_client['specification']['contract']['transport']='unbound'
            await expect_error(c.apply_change(base, {'client':invalid_client}), 'Unsupported client binding')
            resolver_doc = (await c.call('get_prism', name='object-space-resolver', revision=base))['document']
            divergent = copy.deepcopy(resolver_doc)
            divergent['specification']['identity']['reference']['version'] = 'unbound'
            await expect_error(c.apply_change(base, {'object-space-resolver':divergent}), 'Unsupported Prism JSON identity profile')
            identity = await c.call('get_prism_address', name='object-space-resolver', revision=base)
            hit = await c.call('resolve_prism', address=identity['address'], revision=base)
            assert hit['document'] == resolver_doc and hit['outcome'] == 'use'
            miss = await c.call('resolve_prism', address='blake3:'+'0'*64, revision=base)
            assert miss['outcome'] == 'unavailable' and 'document' not in miss
            await expect_error(c.call('resolve_prism', address='invalid'), 'Invalid UOR-ADDR')
            features = state['api']['features']
            advertised={tool.name:tool for tool in (await c.session.list_tools()).tools}
            assert set(a.CONTRACT['results'])==set(advertised)
            assert all(tool.outputSchema==a.CONTRACT['results'][name] for name,tool in advertised.items())
            counts={'bound':0,'partial':0,'open':0}
            for member in features.values():
                for binding in member['implementation'].values():counts[binding['status']]+=1
            assert state['api']['implementation']==counts
            async with httpx.AsyncClient(trust_env=False) as browser:
                assert (await browser.get(url.removesuffix('/mcp')+'/SPECIFICATION.md')).text==(await c.call('get_specification'))['content']
                binary=(await browser.get(url.removesuffix('/mcp')+'/server.wasm')).content
                assert hashlib.sha256(binary).hexdigest()==(await c.call('get_executable'))['sha256']
            for owner, feature in features.items():
                assert set(feature['implementation']) == set(feature['requirements'])
                for requirement in feature['implementation'].values():
                    assert requirement['status'] in ('bound','partial','open')
                    for effect in requirement['operations']:
                        assert effect['operation'] in features[effect['owner']]['operations']
            rewritten=copy.deepcopy(root)
            rewritten['specification']['clauses'][0]['statement']+=' Changed condition.'
            await expect_error(c.apply_change(base,{'uor-containers':rewritten}), 'stale implementation binding')
            moved=copy.deepcopy(root)
            next(item for item in moved['specification']['api']['operations'] if item['name']=='get_prism')['route']='specification'
            await expect_error(c.apply_change(base,{'uor-containers':moved}), 'Controller effect differs')
            run_doc=(await c.call('get_prism',name='run'))['document']
            misbound=copy.deepcopy(run_doc)
            next(rule for rule in misbound['app']['rules'] if rule['then']=='projection')['then']='spec'
            await expect_error(c.apply_change(base,{'run':misbound}), 'Run decision disagrees with controller')
            rendered=(await c.call('get_specification'))['content']
            assert rendered.count('## Controller implementation') == len(features)
            assert (await c.call('get_workspace'))['revision']==base
            duplicate = copy.deepcopy(root)
            duplicate['specification']['clauses'].append(duplicate['specification']['clauses'][0].copy())
            await expect_error(c.apply_change(base, {'uor-containers':duplicate}), 'duplicate requirement identifier')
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
            assert await c.call('verify_revision',revision=base) == report
            newer = await c.call('verify_revision',revision=nextrev)
            assert newer['members']['uor-containers']['kappa'] != report['members']['uor-containers']['kappa']
            future = await c.call('get_projection', revision=nextrev)
            assert (await c.call('get_workspace'))['api']['revision'] == nextrev
            active_sdk = tmp / 'active-client'
            active_sdk.mkdir()
            for name in ('client.py', 'contract.json'):
                (active_sdk/name).write_text(future['files']['client/'+name]['content'])
            async with sdk(active_sdk).connect(url, token) as updated_client:
                assert (await updated_client.apply_change(nextrev, {'uor-containers':updated}))['revision'] == nextrev
                resolver = (await updated_client.call('get_prism',name='object-space-resolver'))['document']
                changed = copy.deepcopy(resolver)
                field = changed['app']['fields'][0]
                field['values'].append('unobserved')
                distribution=(await updated_client.call('get_prism',name='distribution'))['document']
                extra=copy.deepcopy(next(op for op in distribution['specification']['api']['operations'] if op['name']=='get_pin'))
                extra['name']='read_retention_intent'
                extra['inputSchema']=distribution['specification']['http_mcp_operations']['get_pin']
                extra['inputSchema']=copy.deepcopy(extra['inputSchema'])
                extra['inputSchema']['properties']['intent']['maxLength']=12
                distribution['specification']['api']['operations'].append(extra)
                receipt = await updated_client.apply_change(nextrev,{'object-space-resolver':changed,'distribution':distribution})
                live = await updated_client.call('get_workspace')
                assert live['api']['revision']==receipt['revision'] and live['running']==state['running']
                advertised={t.name:t.inputSchema for t in (await updated_client.session.list_tools()).tools}
                assert 'read_retention_intent' in advertised
                try:
                    rejected=await updated_client.session.call_tool('read_retention_intent',{'intent':'x'*13})
                except Exception as exc:
                    assert 'Schema validation failed' in str(exc),exc
                else:
                    assert rejected.isError and 'Schema validation failed' in str(rejected.content)
                answer=await updated_client.session.call_tool('read_retention_intent',{'intent':'verification'})
                assert answer.structuredContent['withdrawn']
                latest = await updated_client.call('get_prism_address', name='object-space-resolver', revision=receipt['revision'])
                assert latest['address'] != identity['address']
                assert (await updated_client.call('resolve_prism', address=identity['address'], revision=receipt['revision']))['outcome']=='unavailable'
                assert (await updated_client.call('resolve_prism', address=identity['address'], revision=base))['document']==resolver_doc
                assert 'unobserved' in advertised['evaluate_object_space_resolver']['properties'][field['name']]['enum']
    async with serving(repo) as url:
        # Pin withdrawal is independent of the suite revision and survives a restart.
        async with httpx.AsyncClient(trust_env=False,headers={'Authorization':'Bearer '+token}) as http:
            from mcp import ClientSession
            from mcp.client.streamable_http import streamable_http_client
            async with streamable_http_client(url,http_client=http) as (reader,writer,_):
                async with ClientSession(reader,writer) as session:
                    await session.initialize()
                    receipt=await session.call_tool('get_pin',{'intent':'verification'})
                    assert receipt.structuredContent['withdrawn']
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
    # Change only the pin metadata for the policy source on a disposable branch.
    # The policy model and all transitive consumers must get fresh evidence.
    dependent = tmp / 'dependent'
    materialize(seed, dependent)
    async with serving(dependent) as url:
        async with a.connect(url, token) as cli:
            before=await cli.call('get_workspace')
            root_doc=(await cli.call('get_prism',name='uor-containers'))['document']
            root_doc['specification']['standardImports']['xacml.core']['edition'] += ' verification fixture'
            result=await cli.apply_change(before['revision'],{'uor-containers':root_doc})
            for name in before['members']:
                if name!='uor-containers':
                    assert before['members'][name]['model']==result['members'][name]['model']
                assert before['members'][name]['inputs']!=result['members'][name]['inputs']
            assert set(result['built'])==set(before['members'])
            dist=(await cli.call('get_prism',name='distribution'))['document']
            dist['specification']['scope']+=' Local verification fixture.'
            local=await cli.apply_change(result['revision'],{'distribution':dist})
            assert set(local['built'])=={'distribution','uor-containers'}
            root_doc['specification']['standardImports']['xacml.core']['edition'] += ' second change'
            affected=await cli.apply_change(local['revision'],{'uor-containers':root_doc})
            assert set(affected['built'])==set(before['members'])

    # Exercise corruption only on a disposable copy, after the live contract has been loaded.
    async with serving(repo2) as url:
        async with b.connect(url, token) as c:
            # Change only disposable snapshot media, then demand a fresh check of its contents.
            media = repo2 / 'media' / 'distribution.md'
            original = media.read_bytes()
            media.unlink()
            await expect_error(c.call('verify_revision'), 'ENOENT')
            media.write_bytes(original + b' changed')
            await expect_error(c.call('verify_revision'), 'integrity')
            media.write_bytes(original)
            verified = await c.call('verify_revision')
            wasm = repo2 / 'objects' / (verified['executable']['sha256'] + '.wasm')
            original = wasm.read_bytes()
            wasm.write_bytes(original + b'x')
            await expect_error(c.call('verify_revision'), 'WASM integrity')
            wasm.write_bytes(original)
            member = 'object-space-resolver'
            label = (await c.call('get_prism_address', name=member))['address']
            file = repo2 / 'prisms' / (member+'.json')
            damaged = json.loads(file.read_text())
            damaged['goal'] += ' Damaged local fixture.'
            file.write_text(json.dumps(damaged))
            answer = await c.call('resolve_prism',address=label)
            assert answer['outcome']=='refuse' and 'document' not in answer
            await expect_error(c.call('verify_revision'), 'integrity')
    print('PASS complete member catalog, live API regeneration, pin intent persistence, mutation refusals, concurrent commit and fresh startup', base, nextrev)
def fixture_clock(directory, offset_ms):
    """Advance only a disposable platform process clock for lease and record expiry tests."""
    path=Path(directory).resolve()/('clock-'+str(int(offset_ms))+'.mjs')
    path.write_text('const now=Date.now.bind(Date);Date.now=()=>now()+'+str(int(offset_ms))+';')
    return {'BUN_OPTIONS':'--preload '+path.as_uri()}

async def wait_serving(p):
    ready=await asyncio.wait_for(asyncio.to_thread(p.stdout.readline),60)
    if not ready.startswith(b'Serving '):
        raise RuntimeError(p.stderr.read().decode() or 'Run exited before serving')

if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python client/verify.py HTTP_MCP_URL')
    with tempfile.TemporaryDirectory() as d:
        asyncio.run(main(Path(d)))
