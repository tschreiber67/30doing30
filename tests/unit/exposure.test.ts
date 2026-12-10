import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { getFounder } from '../../src/sim/founders';
import { createCompany } from '../../src/sim/company';
import { comeClean, levelForHeat, monthlyEvidence, tickExposure } from '../../src/sim/exposure';

function schemer() {
  const c = createCompany(getFounder('grant'), 1_000_000);
  c.stage = 'seriesA';
  c.headcount = 30;
  c.hype = 80;
  c.valuation = 300_000_000;
  c.morale = 30;
  c.activeSchemes = [
    { schemeId: 'roundTrip', startedMonth: 0, intensity: 1.2 },
    { schemeId: 'fakeLOIs', startedMonth: 0, intensity: 1 },
  ];
  return c;
}

describe('exposure', () => {
  it('maps heat to levels', () => {
    expect(levelForHeat(0)).toBe('clean');
    expect(levelForHeat(12)).toBe('whispers');
    expect(levelForHeat(50)).toBe('inquiry');
    expect(levelForHeat(90)).toBe('investigation');
  });

  it('a clean company stays clean', () => {
    const c = createCompany(getFounder('nadia'), 100_000);
    const rng = new Rng(1);
    for (let m = 0; m < 36; m++) tickExposure(c, rng, { scrutiny: 0.7, month: m });
    expect(c.exposure.level).toBe('clean');
    expect(c.exposure.evidence).toBe(0);
  });

  it('evidence grows with schemes and company size', () => {
    const big = schemer();
    const small = schemer();
    small.headcount = 0;
    expect(monthlyEvidence(big)).toBeGreaterThan(monthlyEvidence(small));
  });

  it('a famous schemer is eventually indicted under high scrutiny', () => {
    let indicted = 0;
    for (let seed = 0; seed < 20; seed++) {
      const c = schemer();
      const rng = new Rng(seed);
      for (let m = 0; m < 36 && c.exposure.level !== 'indicted'; m++) tickExposure(c, rng, { scrutiny: 0.7, month: m });
      if (c.exposure.level === 'indicted') indicted++;
    }
    expect(indicted).toBeGreaterThan(14);
  });

  it('stopping schemes stops new evidence but the trail remains', () => {
    const c = schemer();
    const rng = new Rng(5);
    for (let m = 0; m < 3; m++) tickExposure(c, rng, { scrutiny: 0.3, month: m });
    const trail = c.exposure.evidence;
    c.activeSchemes = [];
    tickExposure(c, rng, { scrutiny: 0.3, month: 4 });
    expect(c.exposure.evidence).toBeLessThanOrEqual(trail);
    expect(c.exposure.evidence).toBeGreaterThan(trail * 0.9);
  });

  it('coming clean cuts evidence and valuation, restores the truth', () => {
    const c = schemer();
    c.exposure.evidence = 50;
    c.exposure.heat = 60;
    c.reported = { mrr: 999_999, users: 1, growth: 1 };
    comeClean(c);
    expect(c.activeSchemes).toHaveLength(0);
    expect(c.exposure.evidence).toBeLessThan(20);
    expect(c.valuation).toBeLessThan(300_000_000);
    expect(c.reported).toEqual(c.actual);
  });
});
