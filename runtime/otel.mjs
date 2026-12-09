import {TracerProvider,JsonTraceSerializer,W3CTraceContextPropagator,resourceFromAttributes,
  ROOT_CONTEXT,SpanKind,SpanStatusCode,trace} from './vendor/otel-sdk.mjs';
import {judge} from './prism/builder/vendor/prism-code/src/journey/spec.mjs';
import {enforce} from './policy.mjs';

const scope='afflom/containers';
const owners=new WeakMap();
const provider=new TracerProvider({
  resource:resourceFromAttributes({'service.name':scope}),
  spanProcessors:[{onStart(){},onEnd(span){owners.get(span)?.push(span);},
    forceFlush:async()=>{},shutdown:async()=>{}}]
});
const tracer=provider.getTracer(scope);
const propagator=new W3CTraceContextPropagator();
const getter={keys:carrier=>Object.keys(carrier),get:(carrier,key)=>carrier[key]};

export function beginTrace(request,operation,grant,traceparent){
  const component=request.context.docs.otel;
  if(!component || !component.specification.tracing.operations.includes(operation))return;
  try{
    enforce(request.activePolicy(),'otel/record',grant,request);
    const parent=typeof traceparent==='string'?propagator.extract(ROOT_CONTEXT,{traceparent},getter):ROOT_CONTEXT;
    const inherited=trace.getSpanContext(parent);
    const sampling=inherited && !(inherited.traceFlags&1)?'unsampled':'sampled';
    if(judge(component.app,{sampling}).outcome!=='record')return;
    const spans=[];
    const root=tracer.startSpan(operation,{kind:SpanKind.SERVER,attributes:{
      'containers.workspace.revision':request.current,
      'containers.run.implementation.kappa':request.context.implementationAddress,
      'containers.run.host.kappa':request.context.hostAddress,'containers.dispatch.executable.kappa':request.context.executableAddress
    }},parent);
    if(!root.isRecording()){root.end();return;}
    owners.set(root,spans);
    const operationContext=trace.setSpan(parent,root);
    let ended=false;
    return {
      start(name){
        try{
          const child=tracer.startSpan(name,{kind:SpanKind.INTERNAL},operationContext);
          owners.set(child,spans);
          return child;
        }catch{return undefined;}
      },
      finish(ok,verified){
        if(ended)return {};
        ended=true;
        try{
          if(!ok)root.setStatus({code:SpanStatusCode.ERROR});
          if(ok && verified?.address)root.setAttribute('containers.verified.kappa',verified.address);
          root.end();
          enforce(request.activePolicy(),'otel/record',grant,request);
          const bytes=JsonTraceSerializer.serializeRequest(spans);
          if(!bytes?.length || !spans.includes(root))return {};
          const address=request.store.blocks.put(bytes);
          const {traceId,spanId}=root.spanContext();
          return {_meta:{'afflom.github.io/otel':{trace_id:traceId,span_id:spanId,address,media_type:'application/json'}}};
        }catch{return {};}
      }
    };
  }catch{return;}
}
export function observedSync(observation,name,work){
  if(!observation)return work();
  const span=observation.start(name);
  if(!span)return work();
  try{return work();}catch(error){span.setStatus({code:SpanStatusCode.ERROR});throw error;}finally{span.end();}
}
export async function observedAsync(observation,name,work){
  if(!observation)return work();
  const span=observation.start(name);
  if(!span)return work();
  try{return await work();}catch(error){span.setStatus({code:SpanStatusCode.ERROR});throw error;}finally{span.end();}
}
