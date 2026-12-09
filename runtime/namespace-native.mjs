import * as codec from './vendor/block-codecs.mjs';
import {id} from './store.mjs';
import {resolveBlock} from './block-run.mjs';
import {namespaceView} from './namespace-view.mjs';
export function resolveNamespace(request){
  const {args,store,revision,authenticatedGrant}=request;
  const scope=args.scope??'local';
  if(authenticatedGrant!=='operator' && (scope!=='local'||args.address!==store.currentAddress(revision)))throw Error('Operator required to inspect another revision or use network resolution');
  const traversal={...request,verification:request.context.verification,providerHints:new Set()};
  return namespaceView(codec,async k=>(await resolveBlock(traversal,k,scope)).bytes,args,id);
}
