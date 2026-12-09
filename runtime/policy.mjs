import {allowedEndpoint} from './federation.mjs';
import {judge} from './prism/builder/vendor/prism-code/src/journey/spec.mjs';
import {DOMParser} from './vendor/policy-xml.mjs';

const ns='urn:oasis:names:tc:xacml:3.0:core:schema:wd-17';
const first='urn:oasis:names:tc:xacml:1.0:rule-combining-algorithm:first-applicable';
const equal='urn:oasis:names:tc:xacml:1.0:function:string-equal';
const string='http://www.w3.org/2001/XMLSchema#string';
const attributes=new Map([
  ['urn:oasis:names:tc:xacml:3.0:attribute-category:action|urn:oasis:names:tc:xacml:1.0:action:action-id','operation'],
  ['urn:oasis:names:tc:xacml:1.0:subject-category:access-subject|urn:oasis:names:tc:xacml:2.0:subject:role','grant']
]);
export const baseObligation='https://github.com/afflom/containers#UOR-07';
export const peerObligation='https://github.com/afflom/containers#RES-03';
function check(value) { if(!value)throw Error('Unsupported or unresolved workspace XACML policy'); }
function element(node,name,attrs=[],text=false){
  check(node?.namespaceURI===ns && node.localName===name);
  for(const a of Array.from(node.attributes)){
    if(a.namespaceURI==='http://www.w3.org/2000/xmlns/')continue;
    check(!a.namespaceURI && attrs.includes(a.name));
  }
  check(attrs.every(key=>node.hasAttribute(key) && node.getAttribute(key).length));
  const children=[];
  for(const child of Array.from(node.childNodes)){
    if(child.nodeType===1)children.push(child);
    else if(child.nodeType!==8)check(child.nodeType===3 && (text || !child.data.trim()));
  }
  return children;
}
function parseMatch(node){
  const children=element(node,'Match',['MatchId']);
  check(node.getAttribute('MatchId')===equal && children.length===2);
  const [value,designator]=children;
  check(!element(value,'AttributeValue',['DataType'],true).length && value.getAttribute('DataType')===string);
  check(!element(designator,'AttributeDesignator',['Category','AttributeId','DataType','MustBePresent']).length &&
    designator.getAttribute('DataType')===string && designator.getAttribute('MustBePresent')==='true');
  const field=attributes.get(designator.getAttribute('Category')+'|'+designator.getAttribute('AttributeId'));
  check(field);
  return {field,value:value.textContent};
}
function childrenOf(node,type,parse){
  const children=element(node,type);check(children.length);return children.map(parse);
}
function parseTarget(node){
  return element(node,'Target').map(any=>childrenOf(any,'AnyOf',all=>childrenOf(all,'AllOf',parseMatch)));
}
function parseRule(node){
  const [target,obligations,...extra]=element(node,'Rule',['RuleId','Effect']);
  const effect=node.getAttribute('Effect');
  check(!extra.length && ['Permit','Deny'].includes(effect));
  const ids=obligations?childrenOf(obligations,'ObligationExpressions',item=>{
    check(!element(item,'ObligationExpression',['FulfillOn','ObligationId']).length &&
      item.getAttribute('FulfillOn')===effect);
    return item.getAttribute('ObligationId');
  }):[];
  return {id:node.getAttribute('RuleId'),target:parseTarget(target),effect,ids};
}
export function compilePolicy(spec,model){
  const ref=spec.policyReference, source=spec.policyDocument;
  check(ref?.selected?.type==='PolicyIdReference' && ref.enforcement==='deny-biased' &&
    spec.imports.includes('xacml.core') && typeof source==='string' && !source.includes('<!'));
  const doc=new DOMParser({onError(){throw Error('Invalid workspace XACML XML');}}).parseFromString(source,'application/xml');
  const policy=doc.documentElement;
  const [target,...ruleNodes]=element(policy,'Policy',['PolicyId','Version','RuleCombiningAlgId']);
  check(policy.getAttribute('PolicyId')===ref.selected.id && policy.getAttribute('Version')===ref.selected.version &&
    policy.getAttribute('RuleCombiningAlgId')===first && parseTarget(target).length===0);
  const rules=ruleNodes.map(parseRule);
  check(rules.length && new Set(rules.map(r=>r.id)).size===rules.length);
  return {rules,model};
}
export class AccessRefused extends Error {}
const disclosureObligation='https://github.com/afflom/containers#DIST-12';
export function enforce(policy,operation,grant,request={}){
  const input={operation,grant};
  const rule=policy.rules.find(r=>r.target.every(any=>any.some(all=>all.every(m=>input[m.field]===m.value))));
  const decision=rule?.effect ?? 'NotApplicable';
  const modeled=judge(policy.model,{decision:'xacml-'+decision.toLowerCase()}).outcome;
  if(decision!=='Permit' || modeled!=='permit')throw new AccessRefused('Operation refused by selected policy');
  const publicRead=operation==='object-space-resolver/readblock' && grant==='public';
  if(publicRead && !rule.ids.includes(disclosureObligation))throw new AccessRefused('Missing public disclosure obligation');
  for(const id of rule.ids){
    if(id===disclosureObligation && publicRead){
      if(!request.disclosureAllowed?.())throw new AccessRefused('Block unavailable');
      continue;
    }
    if(id===baseObligation && operation==='uor-containers/change'){
      const base=request.context.suite.change.roles.base;
      if(!request.store.matchesHead(request.args[base]))throw new AccessRefused('Stale base revision');
    }else if(id==='https://github.com/afflom/containers#DIST-02' && ['routing.publish','routing.lookup','routing.callback'].includes(operation) ||
             id===peerObligation && operation==='peer.lookup' && request.federation){
      if(!request.federation || allowedEndpoint(request.destination)!==request.destination)
        throw new AccessRefused('Federation destination refused by policy');
    }else if(id==='https://github.com/afflom/containers#DIST-13' && operation==='routing.public.lookup'){
      if(!process.env.CONTAINERS_PUBLIC_ROUTER || request.destination!==process.env.CONTAINERS_PUBLIC_ROUTER)
        throw new AccessRefused('Public router destination refused by policy');
    }else if(id==='https://github.com/afflom/containers#DIST-14' && operation==='routing.public.announce'){
      if(!process.env.CONTAINERS_IPNI_INDEXER || request.destination!==process.env.CONTAINERS_IPNI_INDEXER)
        throw new AccessRefused('IPNI destination refused by policy');
    }else if(id==='https://github.com/afflom/containers#RES-07' && operation==='routing.public.retrieve'){
      const u=new URL(request.destination);
      if(!['internet','loopback'].includes(process.env.CONTAINERS_PUBLIC_RETRIEVAL) ||
         u.origin!==request.destination || u.protocol!=='https:')throw new AccessRefused('Public retrieval destination refused');
    }else if(id===peerObligation && operation==='peer.lookup'){
      if(!process.env.CONTAINERS_BLOCK_PEER || request.destination!==new URL(process.env.CONTAINERS_BLOCK_PEER).href)
        throw new AccessRefused('Peer destination refused by policy');
    }else throw new AccessRefused('Operation refused: unfulfilled policy obligation '+id);
  }
}
