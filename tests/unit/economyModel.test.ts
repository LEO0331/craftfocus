import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
import { LOCAL_DATABASE_NAME, request } from '@/lib/local/database';
import { claimLocalOfficialItem, finishLocalFocusSession, getLocalWalletBalance, listLocalInventory, startLocalFocusSession } from '@/lib/local/economy';

afterEach(() => vi.restoreAllMocks());

it('replays a seeded sequence against a reference economy model', async () => {
  await request(indexedDB.deleteDatabase(LOCAL_DATABASE_NAME));
  let now = Date.UTC(2026, 0, 1);
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  let seed = 331;
  let expectedBalance = 0;
  let expectedInventory = 0;
  for (let i = 0; i < 30; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const duration = ([25, 45, 60] as const)[seed % 3];
    const reward = ({ 25: 25, 45: 50, 60: 75 } as const)[duration];
    const id = await startLocalFocusSession(duration, 'general');
    now += duration * 60_000;
    await finishLocalFocusSession(id, 'completed');
    await finishLocalFocusSession(id, 'completed');
    expectedBalance += reward;
    if (seed % 2 === 0) {
      await claimLocalOfficialItem('bookshelf');
      expectedBalance -= 25;
      expectedInventory++;
    }
    expect(await getLocalWalletBalance()).toBe(expectedBalance);
    const inventory = await listLocalInventory();
    expect(inventory.find((x) => x.id === 'bookshelf')?.quantity ?? 0).toBe(expectedInventory);
    expect(inventory.every((x) => Number.isInteger(x.quantity) && x.quantity >= 0)).toBe(true);
  }
});
