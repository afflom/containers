"""Exercise Run on a disposable HTTP projection with outbound connections denied."""
import asyncio
import copy
import ctypes
import errno
import json
import os
from pathlib import Path
import socket
import sys
import tempfile
from client import connect
from verify import materialize

def offline():
    # Deny outbound sockets in the server and every descendant. Its listener remains usable.
    lib=ctypes.CDLL('libseccomp.so.2')
    lib.seccomp_init.restype=ctypes.c_void_p
    ctx=ctypes.c_void_p(lib.seccomp_init(0x7fff0000))
    if not ctx: raise RuntimeError('seccomp initialization failed')
    for name in (b'connect',b'io_uring_setup',b'execve'):
        nr=lib.seccomp_syscall_resolve_name(name)
        if nr>=0 and lib.seccomp_rule_add(ctx,0x50000|errno.EPERM,nr,0):raise RuntimeError('seccomp rule failed')
    if lib.seccomp_load(ctx):raise RuntimeError('offline profile unavailable')
    lib.seccomp_release(ctx)

def launch_offline(executable, argv, env):
    # The only filesystem executable opened by the harness is this projection's ELF.
    # The filter denies pathname exec, including Node at any absolute path.
    fd=os.open(executable,os.O_RDONLY)
    offline()
    os.execve(fd,argv,env)

async def proof(repo):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0)); port=sock.getsockname()[1]
    env={'PATH':'/nonexistent','HOME':str(repo.parent),'TMPDIR':str(repo.parent),'CONTAINERS_API_TOKEN':'test'}
    argv=[str(repo/'run'),'--port',str(port)]
    p=await asyncio.create_subprocess_exec(str(repo/'run'),'--port',str(port),cwd='/',env=env,
        preexec_fn=lambda:launch_offline(repo/'run',argv,env),stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.PIPE)
    async def line():
        value=await asyncio.wait_for(p.stdout.readline(),60)
        if not value:raise RuntimeError((await p.stderr.read()).decode())
        return value.decode().strip()
    try:
        assert (await line()).startswith('Serving ')
        assert 'memfd:containers-platform' in os.readlink(f'/proc/{p.pid}/exe')
        url=f'http://127.0.0.1:{port}/mcp'
        async with connect(url,'test') as c, connect(url,'test') as other:
            initial=await c.call('get_workspace'); target=initial['revision']
            # Two valid κ blocks may still be an invalid representation of a sequence.
            import base64
            import cbor2
            wire=(await c.call('read_block',address=initial['address']))['bytes']
            descriptor=cbor2.loads(base64.b64decode(wire))['data']
            async def put(data,continuation=None):
                args={'data':base64.b64encode(data).decode()}
                if continuation:args['next']=continuation
                return (await c.call('put_block',**args))['address']
            tail=await put(descriptor[1:])
            alternate=await put(descriptor[:1],tail)
            canonical,_=await c.verify_with_trace(address=initial['address'],scope='local')
            assert canonical['revision']==target
            try:await c.verify_with_trace(address=alternate,scope='local')
            except ValueError as error:
                assert 'Noncanonical revision sequence' in str(error) and error.trace_receipt
            else:raise AssertionError('Noncanonical segmentation was accepted')
            # Construct independently addressed targets through the API. The serving
            # workspace and its accepted head stay fixed throughout these checks.
            import hashlib
            def identity(obj):
                return hashlib.sha256(json.dumps(obj,sort_keys=True,ensure_ascii=False,
                    separators=(',',':')).encode()).hexdigest()
            def link(addr):
                return cbor2.CBORTag(42,b'\x00\x01\x71\x1e\x20'+bytes.fromhex(addr[7:]))
            def address(cid):
                return 'blake3:'+cid.value[5:].hex()
            async def save(obj):
                data=cbor2.dumps(obj,canonical=True)
                nxt=None
                for end in range(len(data),0,-262144):
                    nxt=await put(data[max(0,end-262144):end],nxt)
                return nxt
            async def obj_at(cid):
                stream=bytearray()
                while cid:
                    reply=await c.call('read_block',address=address(cid))
                    block=cbor2.loads(base64.b64decode(reply['bytes']))
                    stream.extend(block['data']);cid=block.get('next')
                return cbor2.loads(stream)
            async def refused(addr,message,**args):
                try:await c.verify_with_trace(address=addr,scope='local',**args)
                except ValueError as error:
                    assert message in str(error),str(error)
                    assert error.trace_receipt
                else:raise AssertionError('Expected refusal: '+message)
            original_descriptor=cbor2.loads(descriptor)
            manifest=await obj_at(original_descriptor['manifest'])
            root_name=initial['root']
            original_root=(await c.call('get_prism',name=root_name))['document']
            async def retarget(model,desc=None,record=None):
                desc=cbor2.loads(descriptor) if desc is None else desc
                record=copy.deepcopy(manifest) if record is None else record
                desc['members'][root_name]['model']=link(await save(model))
                record['members'][root_name]['model']=identity(model)
                record['members'][root_name].pop('kappa',None)  # Legacy entry, verified by its model digest.
                desc['manifest']=link(await save(record))
                return await save(desc)
            for action in ('missing','extra','duplicate'):
                modified=copy.deepcopy(original_root);names=modified['specification']['members']
                if action=='missing':names.remove('otel')
                elif action=='extra':names.append('unknown-member')
                else:names.append('otel')
                await refused(await retarget(modified),'Root and manifest membership differ')
            for action in ('extra','missing','no-root','no-run'):
                desc=cbor2.loads(descriptor);record=copy.deepcopy(manifest)
                if action=='extra':desc['members']['extra']=desc['members']['otel']
                elif action=='missing':del desc['members']['otel']
                else:
                    key=root_name if action=='no-root' else 'run'
                    del desc['members'][key];del record['members'][key]
                    desc['manifest']=link(await save(record))
                await refused(await save(desc),'descriptor and manifest membership differ')
            wrong=copy.deepcopy(original_root);wrong['specification']['executable']['mediaType']='text/plain'
            await refused(await retarget(wrong),'Unsupported root executable binding')
            wrong=copy.deepcopy(original_root);wrong['app']['name']='another-root'
            await refused(await retarget(wrong),'Member identity differs')
            bad_manifest=copy.deepcopy(manifest);bad_manifest['members'][root_name]['markdown']='0'*64
            desc=cbor2.loads(descriptor);desc['manifest']=link(await save(bad_manifest))
            await refused(await save(desc),'Member differs from revision manifest')
            await refused(initial['address'],'Expected revision differs from closure',revision='0'*64)
            # Reordering a declaration preserves membership. This fixture also
            # verifies a manifest entry that predates the optional JSON κ.
            reordered=copy.deepcopy(original_root)
            reordered['specification']['members'].reverse()
            alternate_order=await retarget(reordered)
            report,receipt=await c.verify_with_trace(address=alternate_order,scope='local')
            assert set(report['members'])==set(manifest['members']) and receipt
            assert (await c.call('get_workspace'))['revision']==target
            original=(await c.call('get_prism',name='run'))['document']
            a=copy.deepcopy(original)
            sources=a['specification']['hostSources']
            marker='export async function verifyRevision(store, revision, verification) {'
            assert sources['runtime/verify-revision.mjs'].count(marker)==1
            # A modeled fixture pauses inside the real verifier, after dispatch and authorization.
            # Exercise the bound WASM under revision A before allowing the verifier to proceed.
            checks="""
  const zero='blake3:'+'0'.repeat(64);
  if(!verification.matches(zero,zero))throw Error('Equal κ values differ');
  for(let bit=0n;bit<256n;bit++){
    const other='blake3:'+(1n<<bit).toString(16).padStart(64,'0');
    if(verification.matches(zero,other))throw Error('Different κ values match');
  }
"""
            sources['runtime/verify-revision.mjs']=sources['runtime/verify-revision.mjs'].replace(marker,
                marker+checks+"\n  console.log('verification entered'); await new Promise(resolve=>process.stdin.once('data',resolve));")
            # Accept a larger suite through the ordinary mutation operation.
            # Both live generations subsequently verify the smaller historical target.
            extra=(await c.call('get_prism',name='guest-network-authority'))['document']
            extra_name='verification-fixture'
            extra['app']['name']=extra_name
            extra['app']['title']='Verification fixture'
            for clause in extra['specification']['clauses']:
                binding=clause['implementation']
                effect=binding['effects'].pop('evaluate_guest_network_authority')
                effect['owner']=extra_name
                binding['operations']=['evaluate_verification_fixture']
                binding['effects']['evaluate_verification_fixture']=effect
            expanded=copy.deepcopy(original_root)
            expanded['specification']['members'].append(extra_name)
            ra=await c.apply_change(target,{'run':a,root_name:expanded,extra_name:extra})
            assert extra_name in (await c.call('get_workspace'))['members']
            historical,receipt=await c.verify_with_trace(address=initial['address'],scope='local')
            assert extra_name not in historical['members'] and historical['revision']==target and receipt
            sa=(await c.call('get_workspace'))['activation']['serving']
            assert sa['revision']==ra['revision']
            first=asyncio.create_task(other.verify_with_trace(revision=target))
            assert await line()=='verification entered'
            b=copy.deepcopy(original)
            # Reordering independent rules changes the selected WASM and preserves its decisions.
            rules=b['app']['rules']
            rules[1],rules[2]=rules[2],rules[1]
            rb=await c.apply_change(ra['revision'],{'run':b})
            state=await c.call('get_workspace');sb=state['activation']['serving']
            assert sb['revision']==rb['revision']==state['activation']['accepted']
            assert sa['implementation']!=sb['implementation'] and sa['executable']!=sb['executable']
            second=await c.verify_with_trace(revision=target)
            assert not first.done()
            p.stdin.write(b'finish\n');await p.stdin.drain()
            for (report,receipt),serving in [(await first,sa),(second,sb)]:
                trace=await c.read_trace(receipt)
                spans=[s for r in trace['resourceSpans'] for group in r['scopeSpans'] for s in group['spans']]
                root=next(s for s in spans if s['name']=='verify_revision')
                attrs={a['key']:a['value']['stringValue'] for a in root['attributes'] if 'stringValue' in a['value']}
                assert report['revision']==target and attrs['containers.verified.kappa']==initial['address']
                assert attrs['containers.workspace.revision']==serving['revision']
                assert attrs['containers.run.implementation.kappa']==serving['implementation']
                assert attrs['containers.run.host.kappa']==serving['host']
                assert attrs['containers.dispatch.executable.kappa']==serving['executable']
            bad=copy.deepcopy(b)
            bad['specification']['hostSources']['runtime/service.mjs']='export function prepare(){ throw Error("unavailable test implementation"); }'
            failure=await c.apply_change(rb['revision'],{'run':bad})
            failed=(await c.call('get_workspace'))['activation']
            assert failed['state']=='failed' and failed['accepted']==failed['failed']==failure['revision'] and failed['serving']==sb
            assert (await c.call('get_prism',name='run'))['document']==bad
            recovered=await c.apply_change(failure['revision'],{'run':b})
            restored=(await c.call('get_workspace'))['activation']
            assert restored['state']=='active' and restored['serving']['revision']==recovered['revision']
            print(json.dumps({'target':target,'A':sa,'B':sb,'failed':failed['failed'],'recovered':recovered['revision']}))
    finally:
        if p.returncode is None:p.kill()
        await p.wait()

async def main():
    async with connect(sys.argv[1],os.environ['CONTAINERS_API_TOKEN']) as external:
        projection=await external.call('get_projection')
    with tempfile.TemporaryDirectory() as temp:
        workspace=Path(temp)/'projection';materialize(projection,workspace)
        await proof(workspace)
if __name__=='__main__':asyncio.run(main())
