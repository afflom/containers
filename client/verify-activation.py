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
            ra=await c.apply_change(target,{'run':a})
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
