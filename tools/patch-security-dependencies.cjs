const { readFileSync, writeFileSync } = require('node:fs');

// Expo SDK 54's consumers predate the patched dependencies' API changes.
// Remove these patches only when upstream consumers support those versions.
const patches = [
  {
    file: require.resolve('query-string'),
    before: "const decodeComponent = require('decode-uri-component');",
    after: "const decodeComponent = require('decode-uri-component').default;",
  },
  {
    file: require.resolve('metro/private/Assets'),
    before: 'const isImageInput = assetInfo.files[0].includes(".zip/")\n'
      + '    ? _fs.default.readFileSync(assetInfo.files[0])\n'
      + '    : assetInfo.files[0];',
    after: 'const isImageInput = isImage\n'
      + '    ? await _fs.default.promises.readFile(assetInfo.files[0])\n'
      + '    : null;',
  },
];

// Glob 14 retains named Promise, sync and stream APIs, but its CommonJS
// export is no longer callable. SDK 54's legacy consumers (including rimraf
// and test-exclude) still use the callback API. Keep the patched glob engine
// and expose the old call signature without changing its named exports.
const globFile = require.resolve('glob');
const globSource = readFileSync(globFile, 'utf8');
const globMarker = '// craftfocus: glob 7 callback compatibility';
const globApi = require('glob');
if (require('glob/package.json').version !== '14.0.7'
    || typeof globApi.glob !== 'function'
    || typeof globApi.globSync !== 'function'
    || typeof globApi.globStream !== 'function'
    || typeof globApi.sync !== 'function') {
  throw new Error('Glob security compatibility patch needs review');
}
const alreadyPatched = globSource.includes(globMarker);
if (alreadyPatched !== (typeof globApi === 'function')) {
  throw new Error('Unexpected glob CommonJS export shape');
}
const globUpdate = alreadyPatched ? null : {
  file: globFile,
  source: globSource + '\n' + globMarker + '\n' + [
    '(() => {',
    '  const modern = module.exports;',
    '  function legacyGlob(pattern, options, callback) {',
    "    if (typeof options === 'function') { callback = options; options = {}; }",
    '    options = options || {};',
    '    const matches = modern.glob(pattern, options).then(files =>',
    '      options.nosort ? files : files.sort((a, b) => a.localeCompare(b, "en")));',
    "    if (typeof callback !== 'function') return matches;",
    '    matches.then(files => callback(null, files), error => callback(error));',
    '  }',
    '  module.exports = Object.assign(legacyGlob, modern);',
    '})();',
    '',
  ].join('\n'),
};

// Validate every source before writing, and fail on unexpected upstream changes.
const updates = patches.map(({ file, before, after }) => {
  const source = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const originals = source.split(before).length - 1;
  const patched = source.split(after).length - 1;
  if (originals === 0 && patched === 1) return null;
  if (originals !== 1 || patched !== 0) {
    throw new Error(`Security compatibility patch needs review: ${file}`);
  }
  return { file, source: source.replace(before, after) };
});

for (const update of [...updates, globUpdate]) {
  if (update) writeFileSync(update.file, update.source);
}
