import {CID} from './vendor/block-codecs.mjs';
import {sequenceRoot} from './blocks.mjs';

export function releaseCatalog(root, authority) {
  const namespace=authority.namespacePolicy.namespace;
  const names=root.releaseAuthority.channels;
  if (!Array.isArray(names) || !names.every(name=>typeof name==='string' && name.length>0 && name.length<=128) || new Set(names).size!==names.length)
    throw Error('Channel declarations must be distinct names');
  // Declarations configure channel names. Only the publication verifier may install their heads.
  return {namespace,releases:[],channels:names.map(name=>({name,head:null}))};
}

export function prepareProposal({store,revision,args}) {
  const root=store.part(revision,'uor-containers','model').specification;
  const authority=store.part(revision,root.releaseAuthority.component,'model').specification;
  const catalog=releaseCatalog(root,authority);
  if (args.namespace!==catalog.namespace) throw Error('Unknown proposal namespace');
  if (!catalog.channels.some(channel=>channel.name===args.channel)) throw Error('Undeclared release channel');
  if (!store.blocks.get(args.release)) throw Error('Missing proposed release manifest');
  const policy=Buffer.from(JSON.stringify(authority.namespacePolicy,null,2)+'\n');
  const value={channel:args.channel,expectedPredecessor:args.expectedPredecessor,namespace:args.namespace,
    namespaceRoot:args.namespaceRoot,policy:sequenceRoot(policy,store.blocks.keep),release:args.release,
    revision:store.currentAddress(revision),type:'uor.release.proposal.v1'};
  const bytes=Buffer.from(JSON.stringify(value));
  const proposal=sequenceRoot(bytes,store.blocks.keep);
  // The role is part of the signed bytes, even if one principal acts in both roles.
  const statement=type=>Buffer.from(JSON.stringify({proposal,type})).toString('base64');
  return {proposal,content:bytes.toString('base64'),proposerStatement:statement('uor.release.propose.v1'),
    approvalStatement:statement('uor.release.approve.v1'),status:'unsigned'};
}

export function renderReleasePage(catalog) {
  const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const namespace=escape(catalog.namespace);
  const entries=[];
  for(const channel of catalog.channels) {
    if(channel.head===null)continue;
    const publication=catalog.releases.find(entry=>entry.promotion===channel.head);
    if(!publication)throw Error('Unresolved channel promotion');
    const origins=new Map();
    for(const gateway of publication.gateways) {
      const url=new URL(gateway.origin);
      if(url.protocol!=='https:' || url.origin!==gateway.origin || !gateway.operator || origins.has(url.origin))
        throw Error('Invalid verified release gateway');
      origins.set(url.origin,gateway.operator);
    }
    if(new Set(origins.values()).size<2)throw Error('Insufficient verified release gateways');
    entries.push('<section><h2>'+escape(channel.name)+'</h2><ul>');
    for(const file of publication.artifacts) {
      const cid=CID.parse(file.cid);
      if(cid.version!==1 || cid.toString()!==file.cid || ![0x55,0x70].includes(cid.code))
        throw Error('Expected an IPFS file CID');
      const links=Array.from(origins.keys(),origin=>'<a href="'+escape(origin)+'/ipfs/'+cid+'">'+escape(new URL(origin).host)+'</a>');
      entries.push('<li>'+escape(file.name)+' · '+links.join(' · ')+'</li>');
    }
    entries.push('</ul></section>');
  }
  return ['<!doctype html>','<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>'+namespace+' releases</title>',
    '<style>body{font:18px/1.5 system-ui;max-width:42rem;margin:10vh auto;padding:0 1.2rem;color:#172924}h1{line-height:1.1}</style>',
    '</head><body><main><h1>'+namespace+' releases</h1>',
    ...(entries.length ? entries : ['<p>This mirror has no verified IPFS release to link to yet.</p>']),
    '</main></body></html>',''].join('\n');
}
