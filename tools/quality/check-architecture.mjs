import ts from 'typescript';
import { readdirSync, readFileSync } from 'node:fs';
import { posix as path } from 'node:path';

const roots = ['app', 'components', 'hooks', 'lib', 'constants', 'types'];
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const file = path.join(dir, e.name);
    return e.isDirectory() ? walk(file) : /\.tsx?$/.test(file) ? [file] : [];
  });
}
function internalTarget(file, target) {
  if (target.startsWith('@/')) return target.slice(2);
  if (target.startsWith('.')) return path.normalize(path.join(path.dirname(file), target));
  return '';
}
const failures = [];
// Actual baseline imports, verified in the original repository.
const directClientExceptions = new Set([
  'app/(tabs)/profile.tsx', 'app/(tabs)/home.tsx', 'app/crafts/new.tsx', 'app/exchanges.tsx',
]);
const protectedTables = new Set(['user_wallets', 'user_inventory', 'focus_session_runs',
  'focus_sessions', 'room_placements', 'listing_claims', 'custom_collectibles', 'user_items', 'room_items']);
const legacyTables = new Set(['user_items', 'room_items', 'exchange_requests']);
function stringValue(node) {
  return node && ts.isStringLiteralLike(node) ? node.text : undefined;
}
function propertyName(node) {
  return node && (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) ? node.text : undefined;
}
for (const file of roots.flatMap(walk)) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const presentation = /^(app|components)\//.test(file);
  const report = (node, message) => {
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    failures.push(file + ':' + line + ': ' + message);
  };
  function checkImport(node, spec, bindings) {
    const value = stringValue(spec);
    if (!value) return;
    const target = internalTarget(file, value);
    if (presentation && /^lib\/supabase(?:\.tsx?)?$/.test(target) && !directClientExceptions.has(file)) {
      const configOnly = file === 'app/_layout.tsx' && bindings &&
        !bindings.name && bindings.namedBindings && ts.isNamedImports(bindings.namedBindings) &&
        bindings.namedBindings.elements.every((e) => (e.propertyName ?? e.name).text === 'isSupabaseConfigured');
      if (!configOnly) report(node, 'direct Supabase client import');
    }
    if (/^(lib|constants|types)\//.test(file) && /^(app|components|hooks)\//.test(target)) {
      report(node, 'reverse dependency ' + value);
    }
  }
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      checkImport(node, node.moduleSpecifier, ts.isImportDeclaration(node) ? node.importClause : undefined);
    }
    if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) && node.expression.text === 'require')) {
        checkImport(node, node.arguments[0], undefined);
      }
      if (ts.isPropertyAccessExpression(node.expression)) {
        const method = node.expression.name.text;
        const first = stringValue(node.arguments[0]);
        if (method === 'rpc' && (first === 'claim_official_inventory_item' ||
            (first === 'award_seeds_for_session' && node.arguments[1] && ts.isObjectLiteralExpression(node.arguments[1]) &&
             node.arguments[1].properties.some((p) => propertyName(p.name) === 'p_duration_minutes')))) {
          report(node, 'legacy economy RPC');
        }
        if (method === 'from' && legacyTables.has(first)) report(node, 'legacy economy table');
        if (['insert', 'update', 'upsert', 'delete'].includes(method)) {
          let receiver = node.expression.expression;
          while (ts.isCallExpression(receiver) && ts.isPropertyAccessExpression(receiver.expression)) {
            if (receiver.expression.name.text === 'from') {
              const table = stringValue(receiver.arguments[0]);
              if (protectedTables.has(table)) {
                const payload = node.arguments[0];
                const balance = payload && ts.isObjectLiteralExpression(payload) &&
                  payload.properties.find((p) => ts.isPropertyAssignment(p) && propertyName(p.name) === 'seeds_balance');
                const zeroInitialization = table === 'user_wallets' && file === 'lib/wallet.ts' &&
                  method === 'insert' && balance && balance.initializer.getText(source) === '0';
                if (!zeroInitialization) report(node, 'direct mutation of ' + table + '; use an authoritative RPC');
              }
              break;
            }
            receiver = receiver.expression.expression;
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
