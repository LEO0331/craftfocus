export default {
  mutate: ['lib/focusRewards.ts', 'lib/validation.ts', 'lib/local/economy.ts', 'lib/local/backup.ts'],
  testRunner: 'command',
  commandRunner: { command: 'npm test -- tests/unit/focusRewards.test.ts tests/unit/validation.test.ts tests/unit/validation.fuzz.test.ts tests/unit/localEconomy.test.ts tests/unit/localBackup.test.ts' },
  coverageAnalysis: 'off',
  reporters: ['clear-text', 'progress', 'html'],
  thresholds: { high: 80, low: 60, break: 0 },
  concurrency: 2,
};
