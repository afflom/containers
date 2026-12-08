import {changeContract} from './contract.mjs';
import {judge} from './prism/builder/vendor/prism-code/src/journey/spec.mjs';

const own=(object,key)=>Object.hasOwn(object,key);
const bindingError=message=>{throw Error(message);};

export function documentsAt(store, revision) {
  return Object.fromEntries(Object.keys(store.readRevision(revision).members)
    .map(name=>[name,store.part(revision,name,'model')]));
}

function decisionSchema(app){
  const properties=Object.fromEntries(app.fields.map(field=>{
    if(field.kind!=='choice')bindingError('No decision input binding for '+app.name+'.'+field.name);
    return [field.name,{type:'string',enum:field.values}];
  }));
  return {type:'object',properties,required:Object.keys(properties),additionalProperties:false};
}

export function suiteApi(docs){
  const root=docs['uor-containers'], run=docs.run, change=changeContract(root,run);
  const tools=Object.create(null), features=Object.create(null);
  function add(name,tool){
    if(!/^[a-z][a-z0-9_]{0,127}$/.test(name)||own(tools,name))bindingError('Duplicate or invalid tool '+name);
    if(!run.app.fields.find(f=>f.name==='route').values.includes(tool.route))bindingError('Missing Run route '+tool.route);
    if(!tool.description||!tool.inputSchema)bindingError('Incomplete tool '+name);
    const supported = new Set(['workspace','prism','change','export','specification','executable','mirror','release','decision','pinrequest','pinread','pinrelease']);
    if(!supported.has(tool.route))bindingError('Unsupported workspace primitive '+tool.route);
    tools[name]=tool;
  }
  for(const [name,doc] of Object.entries(docs)){
    const spec=doc.specification, api=spec.api;
    if(!api || !Array.isArray(api.operations))bindingError('Missing API feature binding for '+name);
    const decision='evaluate_'+name.replaceAll('-','_');
    add(decision,{owner:name,route:'decision',description:'Evaluate the '+doc.app.title+' decision model against supplied inputs. This operation has no side effects.',inputSchema:decisionSchema(doc.app)});
    const exposed=[decision];
    for(const binding of api.operations){
      const {name:operation,route,description}=binding;
      const schema=operation==='apply_change'?change.schema:binding.inputSchema ?? spec.http_mcp_operations?.[operation];
      add(operation,{owner:name,route,description,inputSchema:schema,...(operation==='apply_change'?{outputSchema:change.output}:{})});
      exposed.push(operation);
    }
    for(const declared of Object.keys(spec.http_mcp_operations??{})){
      if(!exposed.includes(declared))bindingError('Unbound component operation '+name+'.'+declared);
    }
    features[name]={operations:exposed,requirements:(spec.clauses??[]).map(c=>c.id),imports:spec.imports,
      definition:{operation:'get_prism',arguments:{name}},coverage:spec.sourceCoverage?.status??'pending'};
  }
  for(const [name,route] of Object.entries(run.specification.tools)){
    if(tools[name]?.route!==route)bindingError('Missing or inconsistent Run operation '+name);
  }
  for(const [name,tool] of Object.entries(tools)){
    if(tool.route!=='decision' && run.specification.tools[name]!==tool.route)bindingError('Unimplemented host binding '+name);
  }
  for (const name of ['get_workspace','get_prism','apply_change','get_projection','get_specification','get_executable']) {
    if(!own(tools,name))bindingError('Missing required workspace capability '+name);
  }
  return {tools,features,inputs:Object.fromEntries(Object.entries(tools).map(([name,t])=>[name,t.inputSchema])),change};
}

export function evaluateModel(doc, args){
  const decision=judge(doc.app,args);
  return {component:doc.app.name,outcome:decision.outcome,...(decision.rule?{rule:decision.rule}:{})};
}
