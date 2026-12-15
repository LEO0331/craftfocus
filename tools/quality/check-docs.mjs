import { existsSync, readFileSync } from 'node:fs';
const source = readFileSync('AGENTS.md', 'utf8');
const matches = [...source.matchAll(/`((?:app|hooks|lib|components|docs|types)\/[^\s`*]+\.(?:tsx?|md))`/g)];
const missing = [...new Set(matches.map((m) => m[1]).filter((p) => !existsSync(p)))];
if (missing.length) { console.error('Stale agent references:', missing); process.exitCode = 1; }
