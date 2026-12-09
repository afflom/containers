import {id} from './store.mjs';

function requireBinding(test, message) {
  if (!test) throw Error(message);
}

// A parameter name belongs to the wire contract. Its role belongs to the host primitive.
export function changeContract(root, run) {
  const op = root.specification.operationModel?.apply_change;
  if (!op) throw Error('Missing apply_change model');
  const route = root.specification.api.operations.find(binding=>binding.name==='apply_change')?.route;
  const dispatchRule = run.app.rules.find(rule => rule.then === op.dispatch.action &&
    rule.when.some(p => p.field === 'route' && p.op === 'is' && p.value === route));
  requireBinding(op.owner === 'uor-containers' && op.dispatch.component === 'run' &&
    route === op.dispatch.route && op.dispatch.action === 'mutate' && op.dispatch.grant === 'operator' &&
    dispatchRule?.when.some(p => p.field === 'grant' && p.op === 'is' && p.value === op.dispatch.grant),
    'Unresolved apply_change dispatch or authorization');
  const properties = Object.create(null), roles = Object.create(null), required = [];
  for (const parameter of op.parameters) {
    const {name, type, role} = parameter;
    requireBinding(/^[a-z][a-z_0-9]*$/.test(name) && !Object.hasOwn(properties, name) &&
      !Object.hasOwn(roles, role) && parameter.required === true &&
      ((role === 'base' && type === 'RevisionIdentity') || (role === 'changes' && type === 'PrismDocuments')),
      'Unresolved apply_change parameter');
    const field = op.types[type];
    requireBinding(role === 'base' ? field?.type === 'string' && field.minLength === 1 :
      field?.type === 'object' && field.minProperties === 1 && field.additionalProperties?.type === 'object',
      'Unsupported apply_change type');
    properties[name] = field;
    roles[role] = name;
    required.push(name);
  }
  requireBinding(Object.hasOwn(roles,'base') && Object.hasOwn(roles,'changes'), 'Incomplete apply_change binding');
  const output = op.types[op.result];
  requireBinding(output?.type === 'object' && ['base','revision','built','members','release'].every(name =>
    output.required?.includes(name) && Object.hasOwn(output.properties ?? {}, name)), 'Unresolved change receipt type');
  return {output, schema:{type:'object', additionalProperties:false, properties, required}, roles, route};
}

export function renderClient(root, run, client, revision, suite) {
  const spec = client.specification;
  requireBinding(spec.contract.root === root.app.name && spec.contract.transport === 'mcp.http' &&
    spec.contract.interface === 'tools/call', 'Unsupported client binding');
  return {root:root.app.name, revision, root_model:id(root), client_model:id(client),
    operations:suite.inputs, features:suite.features, mutation:suite.change.roles,
    decisions:client.app.rules.map(rule => ({when:rule.when, then:rule.then})),
    results:Object.fromEntries(Object.entries(suite.tools).filter(([,tool])=>tool.outputSchema).map(([name,tool])=>[name,tool.outputSchema])), otherwise:client.app.otherwise};
}

export function umlFiles(op) {
  const diagram = lines => ['@startuml',...lines,'@enduml',''].join('\n');
  return {
    'classes.puml': diagram(op.associations.map(([a,label,b]) => a+' --> '+b+' : '+label)),
    'states.puml': diagram(['[*] --> '+(op.initial??'proposed'),...op.transitions.map(t =>
      t.from+' --> '+t.to+' : '+t.event+' / '+t.effect),...(op.terminal??['accepted','refused']).map(state=>state+' --> [*]')]),
    'sequence.puml': diagram(op.sequence.map(([a,b,event]) => a+' -> '+b+' : '+event)),
  };
}
