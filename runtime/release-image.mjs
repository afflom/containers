import {createHash} from 'node:crypto';
// The public mirror serves the immutable bootstrap until a namespace promotion is verified.
export function renderBootstrapMirror(store, files, registration) {
  for (const [path, root] of Object.entries(registration.bootstrapFiles)) {
    if (!/^distribution\/[A-Za-z0-9_.-]+$/.test(path)) throw Error('Invalid bootstrap mirror path');
    const data = [];
    for (let address = root; address;) {
      const block = store.blocks.get(address);
      if (!block) throw Error('Incomplete bootstrap mirror closure');
      const wire = {mode:'100644',encoding:'base64',content:block.bytes.toString('base64')};
      files['blocks/' + address.slice(7)] = wire;
      data.push(block.data);
      address = block.next;
    }
    const bytes = Buffer.concat(data);
    const encoding = path.endsWith('.json') ? 'utf-8' : 'base64';
    files[path] = {mode:'100644',encoding,content:bytes.toString(encoding==='base64'?'base64':'utf8')};
  }
  const index = JSON.parse(files['distribution/client.json'].content);
  const hash = createHash('sha256');
  let size = 0;
  for (const path of index.parts) {
    const part = files[path];
    if (!part || part.encoding !== 'base64') throw Error('Missing bootstrap image part');
    const bytes = Buffer.from(part.content, 'base64');
    size += bytes.length;
    hash.update(bytes);
  }
  if (index.revision!==registration.bootstrapRevision || size!==index.size ||
      hash.digest('hex')!==index.sha256 || index.sha256!==registration.bootstrapSha256)
    throw Error('Bootstrap mirror digest mismatch');
}
