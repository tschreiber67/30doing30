import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { ERAS } from '../../src/sim/eras';
import { getFounder } from '../../src/sim/founders';
import { createCompany, monthlyBurn, nextStage, runwayMonths, tickCompany } from '../../src/sim/company';
import { INVESTORS, acceptTermSheet, catchOdds, fmtMoney, getInvestor, investorFits, pitch, pitchOdds, priceRound } from '../../src/sim/funding';
import { SCHEMES, applySchemes, desperation, eligibleSchemes, getScheme } from '../../src/sim/temptation';

const era = ERAS.aiRush;
const ctx = { era, burnMultiplier: 1, month: 0 };

describe('company economics', () => {
  it('starts at the idea stage with founder-specific bonuses', () => {
    const nepo = createCompany(getFounder('brayden'), 60_000);
    const plain = createCompany(getFounder('priya'), 60_000);
    expect(nepo.cash).toBeGreaterThan(plain.cash);
    expect(plain.stage).toBe('idea');
    expect(plain.founderOwnership).toBe(1);
  });

  it('frugal founders burn less', () => {
    const omar = createCompany(getFounder('omar'), 60_000);
    const priya = createCompany(getFounder('priya'), 60_000);
    omar.headcount = priya.headcount = 3;
    expect(monthlyBurn(omar, getFounder('omar'), 1)).toBeLessThan(monthlyBurn(priya, getFounder('priya'), 1));
  });

  it('runs out of money and dies', () => {
    const f = getFounder('priya');
    const c = createCompany(f, 5_000);
    c.headcount = 4;
    const rng = new Rng(1);
    let died = false;
    for (let m = 0; m < 6 && !died; m++) died = tickCompany(c, f, { build: 0, grow: 0 }, rng, { ...ctx, month: m }).died;
    expect(died).toBe(true);
    expect(c.stage).toBe('dead');
    expect(c.endReason).toBeTruthy();
  });

  it('building improves the product and eventually brings users', () => {
    const f = getFounder('diego');
    const c = createCompany(f, 200_000);
    const rng = new Rng(2);
    const q0 = c.productQuality;
    for (let m = 0; m < 6; m++) tickCompany(c, f, { build: 5, grow: 1 }, rng, { ...ctx, month: m });
    expect(c.productQuality).toBeGreaterThan(q0);
    expect(c.actual.users).toBeGreaterThan(0);
  });

  it('runway is infinite when revenue covers burn', () => {
    const c = createCompany(getFounder('priya'), 10_000);
    c.actual.mrr = 1_000_000;
    expect(runwayMonths(c, 50_000)).toBe(Infinity);
  });

  it('stage ladder advances', () => {
    expect(nextStage('idea')).toBe('preSeed');
    expect(nextStage('seriesA')).toBe('seriesB');
    expect(nextStage('dead')).toBeNull();
  });
});

describe('funding', () => {
  const founder = getFounder('chase');
  const input = (overrides: Partial<Parameters<typeof pitchOdds>[0]> = {}) => {
    const company = createCompany(founder, 60_000);
    return {
      company,
      founder,
      investor: getInvestor('halo-effect'),
      era,
      deckScore: 70,
      inflation: 1,
      ask: 750_000,
      investorBonus: 1,
      scrutiny: era.scrutiny,
      month: 0,
      ...overrides,
    };
  };

  it('investors only take meetings at their stage', () => {
    const c = createCompany(founder, 60_000);
    expect(investorFits(getInvestor('rays-syndicate'), c)).toBe('preSeed');
    expect(investorFits(getInvestor('ampersand'), c)).toBeNull();
  });

  it('a better deck means better odds', () => {
    expect(pitchOdds(input({ deckScore: 85 }))).toBeGreaterThan(pitchOdds(input({ deckScore: 40 })));
  });

  it('exposure heat scares investors off', () => {
    const hot = input();
    hot.company.exposure.heat = 70;
    expect(pitchOdds(hot)).toBeLessThan(pitchOdds(input()));
  });

  it('diligent investors catch inflated numbers more often', () => {
    const lax = catchOdds(input({ investor: getInvestor('gilded-gate'), inflation: 3 }));
    const strict = catchOdds(input({ investor: getInvestor('ampersand'), inflation: 3 }));
    expect(strict).toBeGreaterThan(lax * 3);
    expect(catchOdds(input({ inflation: 1 }))).toBe(0);
  });

  it('the accelerator always offers its standard deal', () => {
    const r = priceRound(input({ investor: getInvestor('the-accelerant'), ask: 2_000_000 }), 'preSeed');
    expect(r.amount).toBe(500_000);
    expect(r.amount / (r.preMoney + r.amount)).toBeCloseTo(0.07, 2);
  });

  it('accepting a term sheet dilutes the founder and adds cash', () => {
    const c = createCompany(founder, 60_000);
    acceptTermSheet(c, { id: 't', investorId: 'halo-effect', stage: 'preSeed', amount: 1_000_000, preMoney: 9_000_000, expiresMonth: 2 }, 1);
    expect(c.cash).toBe(1_060_000);
    expect(c.founderOwnership).toBeCloseTo(0.9);
    expect(c.valuation).toBe(10_000_000);
    expect(c.stage).toBe('preSeed');
    expect(c.rounds).toHaveLength(1);
  });

  it('pitching puts investors on cooldown and respects it', () => {
    const i = input();
    pitch(i, new Rng(3));
    expect(i.company.investorCooldowns['halo-effect']).toBeGreaterThan(0);
    expect(pitch(i, new Rng(4)).outcome).toBe('cooldown');
  });

  it('every investor has a sane check range', () => {
    for (const inv of INVESTORS) {
      expect(inv.checkRange[0]).toBeLessThanOrEqual(inv.checkRange[1]);
      expect(inv.rigor).toBeGreaterThanOrEqual(0);
      expect(inv.rigor).toBeLessThanOrEqual(1);
    }
  });

  it('formats money', () => {
    expect(fmtMoney(1_500_000)).toBe('1.5M');
    expect(fmtMoney(2_000_000_000)).toBe('2.0B');
    expect(fmtMoney(950)).toBe('950');
  });
});

describe('temptation', () => {
  it('schemes inflate reported numbers without touching actual ones', () => {
    const actual = { mrr: 10_000, users: 1_000, growth: 0.05 };
    const reported = applySchemes(actual, [{ schemeId: 'pilotsAsRevenue', startedMonth: 0, intensity: 1 }]);
    expect(reported.mrr).toBe(18_000);
    expect(actual.mrr).toBe(10_000);
  });

  it('fabrication works even when the truth is zero', () => {
    const reported = applySchemes({ mrr: 0, users: 0, growth: 0 }, [{ schemeId: 'fakeWaitlist', startedMonth: 0, intensity: 1 }]);
    expect(reported.users).toBeGreaterThan(0);
  });

  it('later-stage schemes are not offered early', () => {
    const c = createCompany(getFounder('ravi'), 60_000);
    const ids = eligibleSchemes(c).map((s) => s.id);
    expect(ids).toContain('roundUp');
    expect(ids).not.toContain('customerFunds');
    c.stage = 'seriesA';
    expect(eligibleSchemes(c).map((s) => s.id)).toContain('customerFunds');
  });

  it('desperation rises as runway shrinks', () => {
    const c = createCompany(getFounder('priya'), 1_000_000);
    const calm = desperation(c, 20_000);
    c.cash = 30_000;
    expect(desperation(c, 20_000)).toBeGreaterThan(calm);
  });

  it('every scheme leaves a paper trail', () => {
    for (const s of SCHEMES) expect(s.evidencePerMonth).toBeGreaterThan(0);
    expect(() => getScheme('nope')).toThrow();
  });
});
