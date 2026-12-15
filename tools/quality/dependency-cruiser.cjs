module.exports = {
  forbidden: [
    { name: 'no-cycles', severity: 'warn', from: {}, to: { circular: true } },
    { name: 'no-domain-to-screen', severity: 'error', from: { path: '^(lib|constants|types)/' }, to: { path: '^app/' } },
    { name: 'no-types-to-ui', severity: 'error', from: { path: '^types/' }, to: { path: '^(app|components|hooks)/' } },
  ],
  options: { tsConfig: { fileName: 'tsconfig.json' }, doNotFollow: { path: 'node_modules' } },
};
