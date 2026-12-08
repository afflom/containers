import fs from 'node:fs';
import {projection} from './projection.mjs';
const data=JSON.parse(fs.readFileSync(0,'utf8'));
const store={readRevision:()=>data.manifest,part:(_,n,k)=>data[k][n],executable:()=>Buffer.from(data.binary,'base64'),spec:()=>data.spec};
process.stdout.write(JSON.stringify(projection(store,data.revision)));
