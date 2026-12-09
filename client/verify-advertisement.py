"""Independent IPNI wire test. Install cbor2, blake3, base58 and multiaddr alongside the client."""
import asyncio
import base64
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import json
import os
from pathlib import Path
import ssl
import subprocess
import sys
import tempfile
from threading import Thread
import time

import base58
from blake3 import blake3
import cbor2
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
import httpx
from multiaddr import Multiaddr
from client import connect
from verify import materialize, expect_error

module=importlib.util.spec_from_file_location('public_transport',Path(__file__).with_name('verify-public.py'))
transport=importlib.util.module_from_spec(module)
module.loader.exec_module(transport)

def cid_bytes(text):
    assert text.startswith('b')
    data=text[1:].upper()
    return base64.b32decode(data+'='*(-len(data)%8))

def dag_bytes(field):
    encoded=field['/']['bytes']
    return base64.b64decode(encoded+'='*(-len(encoded)%4))

def envelope_fields(data):
    fields={}
    offset=0
    def varint():
        nonlocal offset
        result=0
        for shift in range(0,64,7):
            byte=data[offset];offset+=1
            result|=(byte & 127)<<shift
            if byte<128:return result
        raise ValueError('Invalid envelope field')
    while offset<len(data):
        tag=varint()
        assert tag%8==2
        length=varint();fields[tag//8]=data[offset:offset+length];offset+=length
    return fields

async def main():
    async with connect(sys.argv[1],os.environ['CONTAINERS_API_TOKEN']) as live:
        projection=await live.call('get_projection')
    with tempfile.TemporaryDirectory() as folder:
        work=Path(folder);source=work/'source';materialize(projection,source)
        cert,key,signing=(work/n for n in ('cert','tls-key','provider-key'))
        subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1',
                        '-keyout',key,'-out',cert,'-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1'],
                       check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        subprocess.run(['openssl','genpkey','-algorithm','Ed25519','-out',signing],check=True)
        trust=ssl.create_default_context(cafile=str(cert));port=transport.free_port()
        notices=[]
        class Indexer(BaseHTTPRequestHandler):
            def do_PUT(self):
                assert self.path=='/announce' and self.headers.get('Authorization') is None
                body=self.rfile.read(int(self.headers['Content-Length']))
                notices.append(cbor2.loads(body))
                self.send_response(503 if len(notices)==1 else 204)
                self.end_headers()
            def log_message(self,*args):
                pass
        with ThreadingHTTPServer(('127.0.0.1',0),Indexer) as index:
            tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);tls.load_cert_chain(cert,key)
            index.socket=tls.wrap_socket(index.socket,server_side=True)
            thread=Thread(target=index.serve_forever,daemon=True);thread.start()
            origin=f'https://127.0.0.1:{port}'
            settings={'CONTAINERS_PUBLIC_ORIGIN':origin,'CONTAINERS_API_TOKEN':'publisher',
                      'CONTAINERS_TLS_CERT':str(cert),'CONTAINERS_TLS_KEY':str(key),'CONTAINERS_IPNI_KEY':str(signing),
                      'CONTAINERS_IPNI_INDEXER':f'https://127.0.0.1:{index.server_port}','NODE_EXTRA_CA_CERTS':str(cert)}
            async with httpx.AsyncClient(verify=trust,trust_env=False) as reader:
                async with transport.serving(source,port,settings),transport.session(origin+'/mcp',trust,'publisher') as (_,owner):
                    root=(await owner.call('get_workspace'))['address']
                    publish=lambda:owner.call('advertise_revision',scope='public',address=root)
                    await expect_error(publish(),'active public disclosure')
                    assert not notices
                    until=int(time.time()*1000)+3600000
                    disclosure=await owner.call('set_public_revision',address=root,version=0,mode='publish',expires=until)
                    first=await publish()
                    assert first['status']=='pending'
                    sent=await publish()
                    assert sent['status']=='submitted' and first['advertisement']==sent['advertisement']==sent['head']
                    link,addrs,extra=notices[-1]
                    assert link.tag==42 and link.value==b'\0'+cid_bytes(sent['head']) and not extra
                    endpoint=Multiaddr(addrs[0])
                    peer=endpoint.value_for_protocol('p2p')
                    location='https://'+endpoint.value_for_protocol('ip4')+':'+endpoint.value_for_protocol('tcp')
                    assert peer==sent['provider']
                    async def get_block(cid):
                        response=await reader.get(location+'/ipni/v1/ad/'+cid)
                        response.raise_for_status()
                        assert cid_bytes(cid)[-32:]==blake3(response.content).digest()
                        return response.json()
                    head=(await reader.get(location+'/ipni/v1/ad/head')).json()
                    pub=dag_bytes(head['pubkey'])
                    assert base58.b58encode(bytes([0,len(pub)])+pub).decode()==peer
                    keycheck=Ed25519PublicKey.from_public_bytes(pub[4:])
                    keycheck.verify(dag_bytes(head['sig']),cid_bytes(head['head']['/'])+head['topic'].encode())
                    ad=await get_block(head['head']['/'])
                    assert ad['Provider']==peer and not ad['IsRm'] and 'PreviousID' not in ad
                    metadata=dag_bytes(ad['Metadata']); assert metadata==bytes.fromhex('a01200')
                    expected=cid_bytes(ad['Entries']['/'])+peer.encode()+''.join(ad['Addresses']).encode()+metadata+b'\0'
                    fields=envelope_fields(dag_bytes(ad['Signature']))
                    assert fields[1]==pub and fields[2]==b'/indexer/ingest/adSignature'
                    assert fields[3]==bytes.fromhex('1220')+sha256(expected).digest()
                    keycheck.verify(fields[5],b''.join(bytes([len(v)])+v for v in (b'indexer',fields[2],fields[3])))
                    listed=[]
                    next_cid=ad['Entries']['/']
                    while next_cid:
                        chunk=await get_block(next_cid)
                        listed.extend(dag_bytes(x) for x in chunk['Entries'])
                        next_cid=chunk.get('Next',{}).get('/')
                    assert len(set(listed))==disclosure['blocks']
                    assert bytes.fromhex('1e20'+root.split(':')[1]) in listed
                    assert (await reader.get(location+'/ipfs/bafkqaaa?format=raw')).content==b''
                    for multihash in listed:
                        text='b'+base64.b32encode(b'\x01\x71'+multihash).decode().lower().rstrip('=')
                        raw=await reader.get(location+'/ipfs/'+text,headers={'Accept':'application/vnd.ipld.raw'})
                        raw.raise_for_status()
                        assert blake3(raw.content).digest()==multihash[2:]
                    await owner.call('set_public_revision',address=root,mode='withdraw',version=1)
                    assert (await reader.get(location+'/ipfs/'+text+'?format=raw')).status_code==404
                async with transport.serving(source,port,settings):
                    for _ in range(150):
                        head=(await reader.get(location+'/ipni/v1/ad/head')).json()
                        if head['head']['/']!=sent['head'] and len(notices)>=3:break
                        await asyncio.sleep(.1)
                    removed=await get_block(head['head']['/'])
                    assert removed['IsRm'] and removed['PreviousID']['/']==sent['head']
                    assert removed['ContextID']==ad['ContextID']
                    assert notices[-1][0].value==b'\0'+cid_bytes(head['head']['/'])
            index.shutdown();thread.join()
    print('PASS independent IPNI signatures, announcement replay, discovery of transfer origin, complete raw closure and restart removal.')

if __name__=='__main__':asyncio.run(main())
