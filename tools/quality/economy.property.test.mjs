import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { getFocusReward } from '../../lib/focusRewards.ts';
import { sanitizeText } from '../../lib/validation.ts';

const options = { seed: Number(process.env.CRAFTFOCUS_FUZZ_SEED ?? 331), numRuns: 500 };
describe('domain properties', () => {
  it('only supported durations mint their canonical reward', () => {
    fc.assert(fc.property(fc.oneof(fc.constantFrom(25, 45, 60), fc.integer({ min: -10000, max: 10000 })), (duration) => {
      const expected = new Map([[25, 25], [45, 50], [60, 75]]).get(duration);
      if (expected === undefined) expect(() => getFocusReward(duration, 'completed')).toThrow();
      else expect(getFocusReward(duration, 'completed').coins).toBe(expected);
    }), options);
  });
  it('abandonment has a single threshold and never yields a negative reward', () => {
    fc.assert(fc.property(fc.constantFrom(25, 45, 60), fc.integer({ min: 0, max: 3600 }), (duration, elapsed) => {
      expect(getFocusReward(duration, 'given_up', elapsed).coins).toBe(elapsed >= 60 ? 5 : 0);
    }), options);
  });
  it('sanitization is bounded and idempotent', () => {
    fc.assert(fc.property(fc.string(), fc.integer({ min: 0, max: 100 }), (text, max) => {
      const normalized = text.replace(/\s+/g, ' ').trim();
      if (normalized.length > max) expect(() => sanitizeText(text, max)).toThrow();
      else expect(sanitizeText(sanitizeText(text, max), max)).toBe(normalized);
    }), options);
  });
});
