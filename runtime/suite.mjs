import {id} from './store.mjs';
import {checkIdentityProfile} from './resolver.mjs';
import {changeContract} from './contract.mjs';
import {bindOperation} from './controller.mjs';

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
  checkIdentityProfile(docs['object-space-resolver'].specification,root.specification.standardImports);
  const tools=Object.create(null), features=Object.create(null);
  function add(name,tool){
    if(!/^[a-z][a-z0-9_]{0,127}$/.test(name)||own(tools,name))bindingError('Duplicate or invalid tool '+name);
    if(!run.app.fields.find(f=>f.name==='route').values.includes(tool.route))bindingError('Missing Run route '+tool.route);
    if(!tool.description||!tool.inputSchema)bindingError('Incomplete tool '+name);
    tool.controller=bindOperation(tool,run,change);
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
    const requirements=(spec.clauses??[]).map(clause=>clause.id);
    if(requirements.some(id=>typeof id!=='string'||!id.length) || new Set(requirements).size!==requirements.length)
      bindingError('Invalid or duplicate requirement identifier in '+name);
    features[name]={operations:exposed,requirements,imports:spec.imports,
      definition:{operation:'get_prism',arguments:{name}},coverage:spec.sourceCoverage?.status??'pending'};
  }
  for (const name of ['get_workspace','get_prism','apply_change','get_projection','get_specification','get_executable']) {
    if(!own(tools,name))bindingError('Missing required workspace capability '+name);
  }
  for(const [name,doc] of Object.entries(docs)){
    const bindings=Object.create(null);
    for(const clause of doc.specification.clauses??[]){
      const {implementation,...requirement}=clause;
      if(!implementation || implementation.requirement!==id(requirement) ||
         !['bound','partial','open'].includes(implementation.status) ||
         typeof implementation.detail!=='string' || !implementation.detail.trim() ||
         !Array.isArray(implementation.operations) || implementation.operations.length===0)
        bindingError('Missing or stale implementation binding for '+name+'.'+clause.id);
      const operations=implementation.operations.map(operation=>{
        if(!own(tools,operation))bindingError('Unresolved operation '+operation+' for '+clause.id);
        const {owner,route,controller}=tools[operation];
        const expected=implementation.effects?.[operation];
        if(expected?.owner!==owner || expected?.action!==controller.action)
          bindingError('Controller effect differs for '+name+'.'+clause.id+' at '+operation);
        return {operation,owner,route,action:controller.action,operator:controller.operator};
      });
      bindings[clause.id]={status:implementation.status,detail:implementation.detail,operations};
    }
    features[name].implementation=bindings;
  }
  return {tools,features,inputs:Object.fromEntries(Object.entries(tools).map(([name,t])=>[name,t.inputSchema])),change};
}
