import ts from 'typescript';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const roots = ['app', 'components', 'hooks', 'lib', 'constants', 'types'];
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    return e.isDirectory() ? walk(path) : /\.tsx?$/.test(path) ? [path] : [];
  });
}
const failures = [];
// Existing screen imports may be retained until the next scoped refactor.
// The baseline is intentionally explicit, not a wildcard.
const directClientExceptions = new Set([
  'app/(tabs)/profile.tsx', 'app/crafts/new.tsx',
  'app/(tabs)/friends.tsx', 'app/(tabs)/home.tsx', 'app/(tabs)/crafts.tsx',
  'app/(tabs)/room.tsx', 'app/(tabs)/focus.tsx', 'app/crafts/[id].tsx',
  'app/users/[id]/room.tsx', 'app/exchanges.tsx', 'app/auth/login.tsx',
  'app/auth/signup.tsx', 'app/_layout.tsx', 'app/index.tsx',
]);
for (const file of roots.flatMap(walk)) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const presentation = /^(app|components)\//.test(file);
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const spec = node.moduleSpecifier;
      if (spec && ts.isStringLiteral(spec)) {
        const target = spec.text;
        if (presentation && /(^|\/)lib\/supabase$/.test(target) && !directClientExceptions.has(file)) {
          failures.push(file + ': direct Supabase client import');
        }
        if (/^(lib|constants|types)\//.test(file) && /^@\/(app|components|hooks)\//.test(target)) {
          // Infrastructure may import React hooks today; baseline is checked separately.
          if (!file.startsWith('lib/')) failures.push(file + ': reverse dependency ' + target);
        }
      }
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text;
      const first = node.arguments[0];
      if (method === 'rpc' && first && ts.isStringLiteral(first) &&
          first.text === 'award_seeds_for_session' && node.arguments[1] && ts.isObjectLiteralExpression(node.arguments[1]) &&
          node.arguments[1].properties.some((p) => p.name && p.name.getText(source) === 'p_duration_minutes')) {
        failures.push(file + ': legacy reward RPC payload');
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
