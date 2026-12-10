import type { EraId, Stage } from '../core/types';
import { FOUNDERS } from './founders';
import { EPILOGUE_MONTH, Simulation } from './simulation';

/**
 * Headless balance runs: many seeded classes played for three years with
 * the player's company on autopilot, reduced to outcome rates. Used by
 * `npm run sim` and by the rate-target tests.
 */

export interface BalanceReport {
  runs: number;
  era: EraId;
  companies: number;
  /** Share of NPC companies in each stage after 36 months, 0..1. */
  stages: Partial<Record<Stage, number>>;
  rates: { dead: number; exits: number; indicted: number };
  schemers: number;
  schemersIndicted: number;
  honestUnicorns: number;
}

/** Outcome bands each era must land in after 36 months, in percent. */
export const RATE_TARGETS: Record<EraId, Record<keyof BalanceReport['rates'], [number, number]>> = {
  aiRush: { dead: [20, 30], exits: [2, 5], indicted: [6, 10] },
  zirp: { dead: [12, 22], exits: [3, 8], indicted: [6, 10] },
  winter: { dead: [28, 40], exits: [1, 4], indicted: [5, 10] },
};

export function runBalance(runs: number, era: EraId): BalanceReport {
  const counts: Partial<Record<Stage, number>> = {};
  let schemers = 0;
  let schemersIndicted = 0;
  let honestUnicorns = 0;

  for (let i = 0; i < runs; i++) {
    const sim = Simulation.create({
      seed: `balance-${i}`,
      era,
      difficulty: 'normal',
      temptation: 'normal',
      founderId: FOUNDERS[i % FOUNDERS.length].id,
      graphics: 'low',
      playIntro: false,
    });
    for (let m = 0; m < EPILOGUE_MONTH; m++) {
      while (!sim.over && sim.focus > 0 && sim.actBuild().ok) {
        /* autopilot: just build */
      }
      sim.endMonth();
    }
    for (const company of sim.companies.values()) {
      if (company.founderId === sim.config.founderId) continue;
      counts[company.stage] = (counts[company.stage] ?? 0) + 1;
      const schemed = company.exposure.evidence > 3;
      if (schemed) schemers++;
      if (schemed && company.stage === 'indicted') schemersIndicted++;
      if (!schemed && (company.stage === 'unicorn' || company.stage === 'ipo')) honestUnicorns++;
    }
  }

  const companies = runs * (FOUNDERS.length - 1);
  const share = (s: Stage): number => (counts[s] ?? 0) / companies;
  const stages: Partial<Record<Stage, number>> = {};
  for (const s of Object.keys(counts) as Stage[]) stages[s] = share(s);
  return {
    runs,
    era,
    companies,
    stages,
    rates: { dead: share('dead'), exits: share('acquired') + share('ipo'), indicted: share('indicted') },
    schemers,
    schemersIndicted,
    honestUnicorns,
  };
}
