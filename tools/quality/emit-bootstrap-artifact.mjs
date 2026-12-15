// Temporary bootstrap helper: public dependency metadata and synthetic demo screenshots only.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
const [kind, path] = process.argv.slice(2);
if (!['LOCK','VISUAL'].includes(kind)) throw new Error('Invalid bootstrap artifact kind');
if (kind === 'LOCK' && path !== 'tools/quality/package-lock.json') throw new Error('Unexpected lock path');
if (kind === 'VISUAL' && !/^tests\/e2e\/visual-regression\.spec\.ts-snapshots\/[a-zA-Z0-9._-]+\.png$/.test(path)) throw new Error('Unexpected snapshot path');
const data = readFileSync(path).toString('base64');
const chunks = data.match(/.{1,1600}/g);
for (let i=0;i<chunks.length;i++) console.log('CF_BOOTSTRAP_'+kind+' '+basename(path)+' '+i+'/'+chunks.length+' '+chunks[i]);
