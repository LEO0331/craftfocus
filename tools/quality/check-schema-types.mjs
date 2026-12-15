// Compare critical RPC argument names against Supabase-generated types.
import ts from 'typescript';
import { readFileSync } from 'node:fs';
const generated = process.argv[2];
if (!generated) throw new Error('Usage: node tools/quality/check-schema-types.mjs <generated-types.ts>');
const rpcNames = ['start_focus_session', 'award_seeds_for_session', 'claim_official_inventory_item_v2', 'place_inventory_at_anchor', 'remove_room_placement'];
function members(path) {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  const alias = source.statements.find((s) => ts.isTypeAliasDeclaration(s) && s.name.text === 'Database');
  function field(node, name) {
    if (!node || !ts.isTypeLiteralNode(node)) return undefined;
    return node.members.find((m) => m.name?.getText(source).replace(/^['"]|['"]$/g, '') === name)?.type;
  }
  const functions = field(field(alias?.type, 'public'), 'Functions');
  return Object.fromEntries(rpcNames.map((name) => {
    const args = field(field(functions, name), 'Args');
    if (!args || !ts.isTypeLiteralNode(args)) throw new Error('Missing or overloaded RPC args: ' + name + ' in ' + path);
    return [name, args.members.map((m) => m.name.getText(source).replace(/^['"]|['"]$/g, '')).sort()];
  }));
}
const expected = members('types/database.ts');
const actual = members(generated);
if (JSON.stringify(expected) !== JSON.stringify(actual)) {
  console.error('RPC argument drift', { expected, actual });
  process.exitCode = 1;
}
