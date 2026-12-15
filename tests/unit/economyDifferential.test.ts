import 'fake-indexeddb/auto';
import { execFileSync } from 'node:child_process';
import { expect, it, vi } from 'vitest';
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
import { LOCAL_DATABASE_NAME, request } from '@/lib/local/database';
import { claimLocalOfficialItem, finishLocalFocusSession, getLocalWalletBalance, listLocalInventory, startLocalFocusSession } from '@/lib/local/economy';

const enabled = process.env.CRAFTFOCUS_DB_CONTRACT === '1' &&
  process.env.CRAFTFOCUS_DISPOSABLE_DB === '1' && ['localhost','127.0.0.1','::1'].includes(process.env.PGHOST ?? '');

it.skipIf(!enabled)('compares seeded local and PostgreSQL economy operations', async () => {
  await request(indexedDB.deleteDatabase(LOCAL_DATABASE_NAME));
  let now = Date.UTC(2026, 0, 1);
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
  const uid = '97000000-0000-4000-8000-000000000001';
  const sql = ['begin;', `insert into auth.users(id) values ('${uid}');`,
    `select set_config('request.jwt.claim.sub','${uid}',true);`,
    `select set_config('request.jwt.claims','{"iss":"https://test.supabase.co/auth/v1"}',true);`];
  const local: { balance: number; quantity: number }[] = [];
  try {
    let seed = 331;
    for (let i = 0; i < 12; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const duration = ([25,45,60] as const)[seed % 3];
      const id = await startLocalFocusSession(duration, 'general');
      now += duration * 60_000;
      await finishLocalFocusSession(id, 'completed');
      await finishLocalFocusSession(id, 'completed');
      sql.push('set local role authenticated;',
        `select public.start_focus_session(${duration},'general') as run_id \\gset`,
        'reset role;',
        `update public.focus_session_runs set started_at=clock_timestamp()-interval '${duration + 1} minutes' where id=:'run_id';`,
        'set local role authenticated;',
        "select * from public.award_seeds_for_session(:'run_id'::uuid,'completed');",
        "select * from public.award_seeds_for_session(:'run_id'::uuid,'completed');");
      if (seed % 2 === 0) {
        await claimLocalOfficialItem('bookshelf');
        sql.push("select * from public.claim_official_inventory_item_v2('bookshelf');");
      }
      sql.push('reset role;',
        `select 'CRAFTFOCUS:' || json_build_object('balance',(select seeds_balance from public.user_wallets where user_id='${uid}'),'quantity',coalesce((select quantity from public.user_inventory where user_id='${uid}' and item_id='bookshelf'),0))::text;`);
      local.push({ balance: await getLocalWalletBalance(), quantity: (await listLocalInventory()).find((x) => x.id === 'bookshelf')?.quantity ?? 0 });
    }
    sql.push('rollback;');
    const output = execFileSync('psql', ['-X','-qAt','-v','ON_ERROR_STOP=1'], { input: sql.join('\n'), encoding: 'utf8' });
    const remote = output.split('\n').filter((line) => line.startsWith('CRAFTFOCUS:')).map((line) => JSON.parse(line.slice('CRAFTFOCUS:'.length)));
    expect(remote).toEqual(local);
  } finally { clock.mockRestore(); }
}, 30_000);
