"""Verify modeled OpenTelemetry evidence using the generated client and the OTLP protobuf schema."""
import asyncio
import base64
import copy
import json
import os
from pathlib import Path
import sys
import tempfile
import xml.etree.ElementTree as ET

from google.protobuf.json_format import ParseDict
from opentelemetry.proto.collector.trace.v1.trace_service_pb2 import ExportTraceServiceRequest
from client import connect
from verify import materialize, serving


def decode(payload):
    # OTLP/JSON specifies hex span IDs, whereas generic Protobuf JSON uses base64.
    normalized=copy.deepcopy(payload)
    for resource in normalized['resourceSpans']:
        for scoped in resource['scopeSpans']:
            for span in scoped['spans']:
                for field in ('traceId','spanId','parentSpanId'):
                    if span.get(field):
                        span[field]=base64.b64encode(bytes.fromhex(span[field])).decode()
    return ParseDict(normalized,ExportTraceServiceRequest())


def spans(payload):
    message=decode(payload)
    return {s.name:s for rs in message.resource_spans for scope in rs.scope_spans for s in scope.spans}


async def main():
    async with connect(sys.argv[1],os.environ['CONTAINERS_API_TOKEN']) as live:
        seed=await live.call('get_projection')
    with tempfile.TemporaryDirectory() as tmp:
        workspace=Path(tmp)/'otel'
        materialize(seed,workspace)
        async with serving(workspace) as url,connect(url,'acceptance-operator') as client:
            state=await client.call('get_workspace')
            assert 'otel' in state['members'] and state['api']['features']['otel']
            for sampling,expected in [('sampled','record'),('unsampled','drop')]:
                assert (await client.call('evaluate_otel',sampling=sampling))['outcome']==expected
            tid='0123456789abcdef0123456789abcdef'
            pid='0011223344556677'
            parent=f'00-{tid}-{pid}-01'
            result,receipt=await client.verify_with_trace(traceparent=parent,address=state['address'],scope='local')
            payload=await client.read_trace(receipt)
            observed=spans(payload)
            assert set(observed)=={'verify_revision','run.dispatch','access-control.enforce','revision.verify'}
            server=observed['verify_revision']
            assert server.kind==2 and server.parent_span_id.hex()==pid and server.trace_id.hex()==tid==receipt['trace_id']
            assert server.span_id.hex()==receipt['span_id'] and all(x.trace_id==server.trace_id for x in observed.values())
            assert all(x.parent_span_id==server.span_id and server.start_time_unix_nano<=x.start_time_unix_nano<=x.end_time_unix_nano<=server.end_time_unix_nano for x in observed.values() if x!=server)
            attrs={p.key:p.value.string_value for p in server.attributes}
            assert attrs['containers.workspace.revision']==state['revision']
            assert attrs['containers.verified.kappa']==result['address']
            assert attrs['containers.dispatch.executable.kappa']==result['executable']['address']
            import httpx
            headers={'Authorization':'Bearer acceptance-operator','traceparent':parent}
            async with httpx.AsyncClient(trust_env=False,headers=headers) as http:
                async def rpc(method,params):
                    r=await http.post(url,json={'jsonrpc':'2.0','id':1,'method':method,'params':params})
                    r.raise_for_status()
                    return r.json()
                assert (await rpc('unsupported/method',{}))['error']['code']==-32601
                params={'name':'verify_revision','arguments':{}}
                reply=(await rpc('tools/call',params))['result']['_meta']['afflom.github.io/otel']
                assert reply['trace_id']==tid
                alternate='1'*32
                params['_meta']={'traceparent':f'00-{alternate}-{pid}-01'}
                reply=(await rpc('tools/call',params))['result']['_meta']['afflom.github.io/otel']
                assert reply['trace_id']==alternate
            assert (await client.verify_with_trace(traceparent=parent[:-2]+'00'))[1] is None
            assert (await client.verify_with_trace(traceparent='invalid'))[1]['trace_id']!=tid
            parallel=await asyncio.gather(*(client.verify_with_trace(traceparent=parent) for _ in range(3)))
            assert len({r['span_id'] for _,r in parallel})==3
            for _,r in parallel:
                ss=spans(await client.read_trace(r))
                assert set(ss)==set(observed) and ss['verify_revision'].span_id.hex()==r['span_id']
            failed=await client.session.call_tool('verify_revision',{'address':'blake3:'+'11'*32},
                                                  meta={'traceparent':parent,'baggage':'test-no-export=secret-value'})
            assert failed.isError
            error_payload=await client.read_trace(failed.meta['afflom.github.io/otel'])
            assert 'secret-value' not in json.dumps(error_payload) and '11'*32 not in json.dumps(error_payload)
            ss=spans(error_payload)
            assert ss['revision.verify'].status.code==ss['verify_revision'].status.code==2
            async with connect(url) as reader:
                assert (await reader.verify_with_trace(traceparent=parent))[1] is None
            assert (await client.call('get_workspace'))['revision']==state['revision']
        async with serving(workspace) as url,connect(url,'acceptance-operator') as client:
            assert await client.read_trace(receipt)==payload
            doc=(await client.call('get_prism',name='access-control'))['document']
            old=state['revision']
            model=(await client.call('get_prism',name='otel'))['document']
            model['specification']['scope']+=' Trace acceptance fixture.'
            accepted=await client.apply_change(old,{'otel':model})
            historic,hreceipt=await client.verify_with_trace(revision=old)
            attrs={a.key:a.value.string_value for a in spans(await client.read_trace(hreceipt))['verify_revision'].attributes}
            assert attrs['containers.workspace.revision']==accepted['revision']
            assert historic['address']==attrs['containers.verified.kappa']==state['address']
            policy=ET.fromstring(doc['specification']['policyDocument'])
            check=next(x for x in policy if x.get('RuleId')=='uor-containers/verifyrevision')
            policy.remove(check);doc['specification']['policyDocument']=ET.tostring(policy,encoding='unicode')
            await client.apply_change(accepted['revision'],{'access-control':doc})
            denied=await client.session.call_tool('verify_revision',{})
            assert denied.isError
            ss=spans(await client.read_trace(denied.meta['afflom.github.io/otel']))
            assert ss['access-control.enforce'].status.code==2 and 'revision.verify' not in ss
    print('PASS OTel membership, SDK sampling, correlation, isolated concurrent requests, OTLP decode, access denial, κ readback and restart.')

if __name__=='__main__':
    asyncio.run(main())
