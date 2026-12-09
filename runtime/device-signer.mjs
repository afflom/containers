// The namespace HTTPS participant owns the OIDC exchange and ephemeral signing key.
export function createDeviceSigner() {
  const profile={oidc:'https://oauth2.sigstore.dev/auth',clientId:'sigstore',fulcio:'https://fulcio.sigstore.dev',rekor:'https://rekor.sigstore.dev'};
  const binary=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
  const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
  const utf8 = value => new TextEncoder().encode(value);
  const b64 = bytes => btoa(Array.from(new Uint8Array(bytes), v => String.fromCharCode(v)).join(''));
  const url64 = bytes => b64(bytes).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  const digest = bytes => crypto.subtle.digest('SHA-256', bytes);
  const timeout = 25000;
  async function request(url, options) {
    return fetch(url, {...options, credentials:'omit', cache:'no-store', redirect:'error',
      referrerPolicy:'no-referrer', signal:AbortSignal.timeout(timeout)});
  }
  async function form(path, args) {
    const r = await request(profile.oidc + path, {method:'POST', body:new URLSearchParams(args)});
    const body = await r.json();
    if (!r.ok && !body.error) throw Error('OIDC request failed (' + r.status + ')');
    return body;
  }
  async function begin() {
    const verifier = url64(crypto.getRandomValues(new Uint8Array(32)));
    const challenge = url64(await digest(utf8(verifier)));
    const d = await form('/device/code', {client_id:profile.clientId,scope:'openid email',
      code_challenge_method:'S256',code_challenge:challenge});
    const url = new URL(d.verification_uri);
    if (d.error || url.origin !== new URL(profile.oidc).origin || url.username || url.password ||
        !d.device_code || !d.user_code || !Number.isFinite(d.expires_in) || d.expires_in <= 0)
      throw Error('Invalid OIDC device authorization');
    return {verifier, device:d.device_code, userCode:d.user_code, verificationUri:url.href,
      interval:Math.max(5, Number(d.interval)||5), expires:Date.now()+Math.min(900,d.expires_in)*1000};
  }
  async function sign(key, message) {
    const raw = new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,message));
    // WebCrypto encodes r || s. Fulcio and Rekor consume ASN.1 DER.
    function integer(bytes) {
      let i=0;
      while (i<bytes.length-1 && bytes[i]===0) i++;
      const data=Array.from(bytes.subarray(i));
      if (data[0]&128) data.unshift(0);
      return [2,data.length,...data];
    }
    const rs=[...integer(raw.subarray(0,32)),...integer(raw.subarray(32))];
    return new Uint8Array([48,rs.length,...rs]);
  }
  async function post(url, value) {
    return request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});
  }
  const fromHex = text => {
    if (!/^[0-9a-f]{64}$/i.test(text)) throw Error('Invalid transparency log digest');
    return b64(Uint8Array.from(text.match(/../g),x=>parseInt(x,16)));
  };
  async function issue(session, statement) {
    const v=await form('/token',{client_id:profile.clientId, grant_type:'urn:ietf:params:oauth:grant-type:device_code',
      device_code:session.device,code_verifier:session.verifier});
    if (v.error==='authorization_pending' || v.error==='slow_down') {
      if (v.error==='slow_down') session.interval+=5;
      return null;
    }
    if (v.error || !v.id_token) throw Error('Identity authorization failed');
    const parts=v.id_token.split('.');
    if(parts.length!==3) throw Error('Invalid OIDC token');
    const claim=JSON.parse(new TextDecoder().decode(binary(parts[1].replaceAll('-','+').replaceAll('_','/'))));
    if (claim.iss!==profile.oidc || ![claim.aud].flat().includes(profile.clientId) ||
        !Number.isFinite(claim.exp) || claim.exp<=Date.now()/1000 || (claim.email && claim.email_verified!==true))
      throw Error('Unexpected OIDC issuer, audience, expiry, or unverified email');
    const subject=claim.email||claim.sub;
    if(typeof subject!=='string'||!subject) throw Error('OIDC identity is missing');
    const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
    const spki=b64(await crypto.subtle.exportKey('spki',keys.publicKey));
    const publicPem='-----BEGIN PUBLIC KEY-----\n'+spki.match(/.{1,64}/g).join('\n')+'\n-----END PUBLIC KEY-----\n';
    const cert=await post(profile.fulcio+'/api/v2/signingCert',{credentials:{oidcIdentityToken:v.id_token},
      publicKeyRequest:{publicKey:{algorithm:'ECDSA',content:publicPem},proofOfPossession:b64(await sign(keys.privateKey,utf8(subject)))}});
    if (!cert.ok) throw Error('Fulcio refused the certificate ('+cert.status+')');
    const leaf=(await cert.json()).signedCertificateEmbeddedSct?.chain?.certificates?.[0];
    if (typeof leaf!=='string'||!leaf.startsWith('-----BEGIN CERTIFICATE-----')) throw Error('Expected a certificate with embedded SCT');
    const signature=b64(await sign(keys.privateKey,statement)), hash=new Uint8Array(await digest(statement));
    const entries=profile.rekor+'/api/v1/log/entries';
    let result=await post(entries,{apiVersion:'0.0.1',kind:'hashedrekord',spec:{data:{hash:{algorithm:'sha256',value:hex(hash)}},
      signature:{content:signature,publicKey:{content:b64(utf8(leaf))}}}});
    if(result.status===409){
      const id=(result.headers.get('Location')||'').split('/').pop();
      if(!/^[0-9a-f]{64,96}$/.test(id))throw Error('Rekor did not identify the existing entry');
      result=await request(entries+'/'+id,{});
    }
    if(!result.ok)throw Error('Rekor refused the signed entry ('+result.status+')');
    const records=Object.values(await result.json());
    if(records.length!==1)throw Error('Expected one transparency log entry');
    const e=records[0], p=e.verification?.inclusionProof;
    if(!p?.checkpoint || !Number.isSafeInteger(e.integratedTime))throw Error('Missing Rekor inclusion proof');
    const log={logIndex:String(e.logIndex),logId:{keyId:fromHex(e.logID)},kindVersion:{kind:'hashedrekord',version:'0.0.1'},
      integratedTime:String(e.integratedTime),canonicalizedBody:e.body,
      inclusionProof:{logIndex:String(p.logIndex),treeSize:String(p.treeSize),rootHash:fromHex(p.rootHash),
        hashes:p.hashes.map(fromHex),checkpoint:{envelope:p.checkpoint}}};
    if(e.verification.signedEntryTimestamp)log.inclusionPromise={signedEntryTimestamp:e.verification.signedEntryTimestamp};
    return {mediaType:'application/vnd.dev.sigstore.bundle.v0.3+json',messageSignature:{messageDigest:{algorithm:'SHA2_256',digest:b64(hash)},signature},
      verificationMaterial:{certificate:{rawBytes:leaf.replace(/-----[^-]+-----|\s/g,'')},tlogEntries:[log]}};
  }
  return {begin,issue};
}
