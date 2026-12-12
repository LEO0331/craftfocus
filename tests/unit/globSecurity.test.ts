import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Keep potentially expensive advisory payloads out of the Vitest process.
function probe(source: string, directory: string) {
  return JSON.parse(execFileSync(process.execPath, ['-e', source, directory], {
    cwd: process.cwd(), encoding: 'utf8', timeout: 5000,
  }));
}

describe('glob security updates and consumer compatibility', () => {
  let directory: string;
  let temporaryRoot: string;

  beforeAll(() => {
    temporaryRoot = realpathSync(tmpdir());
    directory = mkdtempSync(path.join(temporaryRoot, 'craftfocus-glob-'));
    mkdirSync(path.join(directory, 'keep', 'nested'), { recursive: true });
    mkdirSync(path.join(directory, 'skip'), { recursive: true });
    writeFileSync(path.join(directory, 'keep', 'entry.ts'), 'export {};');
    writeFileSync(path.join(directory, 'keep', 'nested', 'other.ts'), 'export {};');
    writeFileSync(path.join(directory, 'skip', 'ignored.ts'), 'export {};');
    for (const folder of ['packages/valid', 'packages/invalid', 'packages/valid/Pods/dependency']) {
      mkdirSync(path.join(directory, folder), { recursive: true });
      writeFileSync(path.join(directory, folder, 'package.json'), folder.endsWith('invalid') ? 'invalid JSON' : '{}');
    }
  });

  afterAll(() => {
    // Delete only this suite's newly created temporary fixture.
    if (directory && path.dirname(directory) === temporaryRoot
      && path.basename(directory).startsWith('craftfocus-glob-')) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('stops recursive directory reads after cancellation (#47)', () => {
    const result = probe(`
      const fs = require('node:fs');
      const { glob } = require('glob');
      const controller = new AbortController();
      let reads = 0;
      let readsAfterAbort = 0;
      const filesystem = {
        readdir(directory, options, callback) {
          reads++;
          if (controller.signal.aborted) readsAfterAbort++;
          // Deterministic callbacks let all traversal settle in one event-loop turn.
          queueMicrotask(() => {
            const entries = fs.readdirSync(directory, options);
            if (!controller.signal.aborted) controller.abort(new Error('probe-abort'));
            callback(null, entries);
          });
        },
      };
      (async () => {
        let rejection;
        try { await glob('**/*.ts', { cwd: process.argv[1], fs: filesystem, signal: controller.signal }); }
        catch (error) { rejection = error.message; }
        await new Promise(setImmediate);
        console.log(JSON.stringify({ reads, readsAfterAbort, rejection }));
      })().catch(error => { console.error(error); process.exitCode = 1; });
    `, directory);
    expect(result.rejection).toBe('probe-abort');
    expect(result.reads).toBeGreaterThan(0);
    expect(result.readsAfterAbort).toBe(0);
  });

  it('rejects amplified ignore patterns using the same bound as patterns (#48)', () => {
    const result = probe(`
      const { globSync } = require('glob');
      const payload = Array.from({ length: 14 }, (_, i) => '**/../x' + i + '/y' + i).join('/');
      const options = { cwd: process.argv[1], platform: 'posix' };
      function rejected(operation) {
        try { operation(); return false; }
        catch (error) { return error instanceof RangeError && /too many patterns/.test(error.message); }
      }
      console.log(JSON.stringify({
        pattern: rejected(() => globSync(payload, options)),
        ignore: rejected(() => globSync('**/*.ts', { ...options, ignore: [payload] })),
      }));
    `, directory);
    expect(result).toEqual({ pattern: true, ignore: true });
  });

  it('preserves Expo first-match streams, async matching, and legacy callbacks', () => {
    const result = probe(`
      const { createRequire } = require('node:module');
      const path = require('node:path');
      const expoRequire = createRequire(require.resolve('expo/package.json'));
      const cliRoot = path.dirname(expoRequire.resolve('@expo/cli/package.json'));
      const { anyMatchAsync, everyMatchAsync } = require(path.join(cliRoot, 'build/src/utils/glob.js'));
      const reactNativeRequire = createRequire(require.resolve('react-native/package.json'));
      const legacy = reactNativeRequire('glob');
      const options = { cwd: process.argv[1], ignore: ['skip/**'], posix: true };
      (async () => {
        const first = await anyMatchAsync('**/*.ts', options);
        const missing = await anyMatchAsync('**/*.missing', options);
        const all = (await everyMatchAsync('**/*.ts', options)).sort();
        const callback = await new Promise((resolve, reject) => legacy('**/*.ts', options,
          (error, matches) => error ? reject(error) : resolve(matches.sort())));
        console.log(JSON.stringify({ first, missing, all, callback, legacyCallable: typeof legacy === 'function' }));
      })().catch(error => { console.error(error); process.exitCode = 1; });
    `, directory);
    const expected = ['keep/entry.ts', 'keep/nested/other.ts'];
    expect(result.first).toHaveLength(1);
    expect(expected).toContain(result.first[0]);
    expect(result.missing).toEqual([]);
    expect(result.all).toEqual(expected);
    expect(result.callback).toEqual(expected);
    expect(result.legacyCallable).toBe(true);
  });

  it('keeps Metro workspace discovery scoped to valid, non-vendor packages', () => {
    const result = probe(`
      const { globAllPackageJsonPaths } = require('@expo/metro-config/build/getWatchFolders');
      const path = require('node:path');
      const matches = globAllPackageJsonPaths(process.argv[1], ['packages/**']);
      console.log(JSON.stringify(matches.map(file => path.relative(process.argv[1], file).split(path.sep).join('/'))));
    `, directory);
    expect(result).toEqual(['packages/valid/package.json']);
  });
  it('resolves every legacy consumer to the patched glob and preserves actual consumer APIs', () => {
    const result = probe(`
      const { createRequire } = require('node:module');
      const fs = require('node:fs');
      const path = require('node:path');
      const root = process.argv[1];
      const consumers = ['react-native', '@react-native/codegen', 'rimraf', 'test-exclude'];
      const resolutions = consumers.map(name => {
        const localRequire = createRequire(require.resolve(name + '/package.json'));
        return { version: localRequire('glob/package.json').version, same: localRequire.resolve('glob') === require.resolve('glob') };
      });
      const TestExclude = require('test-exclude');
      const filter = new TestExclude({ cwd: root, include: ['keep/**'], exclude: [], extension: ['.ts'] });
      const rimraf = require('rimraf');
      const disposable = fs.mkdtempSync(path.join(root, 'rimraf-'));
      (async () => {
        try {
          fs.writeFileSync(path.join(disposable, 'async.tmp'), '');
          fs.writeFileSync(path.join(disposable, 'sync.tmp'), '');
          fs.writeFileSync(path.join(disposable, 'keep.txt'), '');
          await new Promise((resolve, reject) => rimraf(path.join(disposable, 'async.*'), error => error ? reject(error) : resolve()));
          rimraf.sync(path.join(disposable, 'sync.*'));
          console.log(JSON.stringify({ resolutions, sync: filter.globSync().sort(), async: (await filter.glob()).sort(), remaining: fs.readdirSync(disposable) }));
        } finally { fs.rmSync(disposable, { recursive: true, force: true }); }
      })().catch(error => { console.error(error); process.exitCode = 1; });
    `, directory);
    expect(result.resolutions).toEqual(Array.from({ length: 4 }, () => ({ version: '14.0.7', same: true })));
    expect(result.sync).toEqual(['keep/entry.ts', 'keep/nested/other.ts']);
    expect(result.async).toEqual(result.sync);
    expect(result.remaining).toEqual(['keep.txt']);
  });

});
