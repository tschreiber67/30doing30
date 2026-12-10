import { describe, expect, it } from 'vitest';
import type { EraId } from '../../src/core/types';
import { RATE_TARGETS, runBalance } from '../../src/sim/balance';

/**
 * Rate targets (see README, "Targets as tests"). Outcome rates for the
 * class after 36 months must land inside each era's band.
 * Run with: npm run test:targets
 */
const RUNS = 80;

describe.each(Object.keys(RATE_TARGETS) as EraId[])('rate targets: %s', (era) => {
  const report = runBalance(RUNS, era);
  for (const [key, [lo, hi]] of Object.entries(RATE_TARGETS[era])) {
    it(`${key} rate is ${lo}-${hi}%`, () => {
      const pct = 100 * report.rates[key as keyof typeof report.rates];
      expect(pct, `${era} ${key} = ${pct.toFixed(1)}%`).toBeGreaterThanOrEqual(lo);
      expect(pct, `${era} ${key} = ${pct.toFixed(1)}%`).toBeLessThanOrEqual(hi);
    });
  }
});
