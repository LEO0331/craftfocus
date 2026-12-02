// Exercise the exact tar API used by Expo SDK 54's CLI fallback.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');

async function main() {
  const expoRequire = createRequire(require.resolve('expo/package.json'));
  const cliRequire = createRequire(expoRequire.resolve('@expo/cli/package.json'));
  assert.equal(cliRequire('tar/package.json').version, '8.0.4');
  const { create, extract } = cliRequire('tar');
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'craftfocus-tar-'));
  try {
    const source = path.join(tmp, 'source');
    const target = path.join(tmp, 'target');
    const archive = path.join(tmp, 'fixture.tar.gz');
    await fs.mkdir(source);
    await fs.mkdir(target);
    await fs.writeFile(path.join(source, 'fixture.txt'), 'CraftFocus tar compatibility');
    await create({ cwd: source, file: archive, gzip: true }, ['fixture.txt']);
    await extract({ file: archive, cwd: target });
    assert.equal(await fs.readFile(path.join(target, 'fixture.txt'), 'utf8'), 'CraftFocus tar compatibility');
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
  console.log('Expo CLI tar compatibility check passed.');
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
