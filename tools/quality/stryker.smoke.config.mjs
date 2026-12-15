import full from './stryker.config.mjs';
export default {
  ...full,
  mutate: ['lib/focusRewards.ts'],
  commandRunner: { command: 'npm test -- tests/unit/focusRewards.test.ts' },
};
