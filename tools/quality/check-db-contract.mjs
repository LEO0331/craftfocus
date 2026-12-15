import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const names = ['start_focus_session','award_seeds_for_session','claim_official_inventory_item_v2','place_inventory_at_anchor','remove_room_placement'];
if (process.env.CRAFTFOCUS_DISPOSABLE_DB !== '1' || !['localhost','127.0.0.1','::1'].includes(process.env.PGHOST)) {
  throw new Error('Use a disposable local database only.');
}
const src = ts.createSourceFile('types/database.ts', readFileSync('types/database.ts','utf8'), ts.ScriptTarget.Latest, true);
const database = src.statements.find((s) => ts.isTypeAliasDeclaration(s) && s.name.text === 'Database');
function field(node, name) {
  if (!node || !ts.isTypeLiteralNode(node)) throw new Error('Missing type for ' + name);
  return node.members.find((m) => m.name?.getText(src) === name)?.type;
}
const functions = field(field(database.type,'public'),'Functions');
const expected = Object.fromEntries(names.map((name) => {
  const args = field(field(functions,name),'Args');
  return [name,args.members.map((m) => m.name.getText(src)).sort()];
}));
const sql = `select coalesce(json_agg(json_build_object('name',p.proname,'args',
  coalesce((select json_agg(a.arg order by a.arg) from unnest(p.proargnames) with ordinality a(arg,i)
  where a.i <= p.pronargs and (p.proargmodes is null or p.proargmodes[a.i] in ('i','b','v'))),'[]'::json))), '[]'::json)
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname in (${names.map((n)=>"'" + n + "'").join(',')})
  and has_function_privilege('authenticated',p.oid,'EXECUTE');`;
const rows = JSON.parse(execFileSync('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c',sql],{encoding:'utf8'}));
for (const name of names) {
  const actual = rows.filter((r)=>r.name===name);
  if (actual.length!==1 || JSON.stringify(actual[0].args)!==JSON.stringify(expected[name])) {
    throw new Error('Callable RPC argument drift: '+name+' expected '+JSON.stringify(expected[name])+' actual '+JSON.stringify(actual));
  }
}
console.log('Callable RPC argument names match client types.');
