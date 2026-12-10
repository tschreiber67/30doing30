import type { ActiveScheme, CompanyState, Metrics, Stage } from '../core/types';
import { FUNDING_LADDER } from '../core/types';
import { Rng, clamp } from '../core/rng';

/**
 * The devil's catalogue. Each scheme makes the story look better right now
 * and leaves a paper trail that never quite goes away. Boosts apply to the
 * *reported* metrics; the actual business is unchanged (or worse).
 */
export interface Scheme {
  id: string;
  name: string;
  tier: 1 | 2 | 3;
  /** What the voice on the other end of the line says. */
  whisper: string;
  /** Plain description of what it really is. */
  reality: string;
  minStage: Stage;
  mrrMultiplier: number;
  usersMultiplier: number;
  /** Added to reported month-over-month growth. */
  growthBonus: number;
  /** Bonus to investor pitch odds, in score points. */
  appealBonus: number;
  /** Fraction of actual MRR quietly moved into cash each month (customer money). */
  cashSkim: number;
  evidencePerMonth: number;
  moralePerMonth: number;
}

export const SCHEMES: readonly Scheme[] = [
  {
    id: 'roundUp',
    name: 'Round Up the MRR',
    tier: 1,
    whisper: 'Everyone rounds. $8k is basically $10k. Basically.',
    reality: 'Reporting revenue you do not have, one generous rounding at a time.',
    minStage: 'idea',
    mrrMultiplier: 1.3,
    usersMultiplier: 1,
    growthBonus: 0.02,
    appealBonus: 2,
    cashSkim: 0,
    evidencePerMonth: 1.2,
    moralePerMonth: 0,
  },
  {
    id: 'fakeWaitlist',
    name: 'Buy a Waitlist',
    tier: 1,
    whisper: 'A guy on a forum sells 20,000 waitlist signups for the price of a laptop.',
    reality: 'Paying for fake signups and calling them demand.',
    minStage: 'idea',
    mrrMultiplier: 1,
    usersMultiplier: 3,
    growthBonus: 0.05,
    appealBonus: 3,
    cashSkim: 0,
    evidencePerMonth: 1.8,
    moralePerMonth: 0,
  },
  {
    id: 'vanityGrowth',
    name: 'Annualize Your Best Week',
    tier: 1,
    whisper: 'Take your best week, multiply by 52. That is your run rate now.',
    reality: 'Cherry-picking a spike and presenting it as the trend.',
    minStage: 'idea',
    mrrMultiplier: 1.15,
    usersMultiplier: 1.1,
    growthBonus: 0.12,
    appealBonus: 3,
    cashSkim: 0,
    evidencePerMonth: 1.5,
    moralePerMonth: 0,
  },
  {
    id: 'wizardOfOz',
    name: 'Humans Behind the AI',
    tier: 2,
    whisper: 'The model is almost ready. Until then, forty contractors can type really fast.',
    reality: 'Selling a manual service as automated AI and telling investors the margins are software margins.',
    minStage: 'idea',
    mrrMultiplier: 1,
    usersMultiplier: 1,
    growthBonus: 0,
    appealBonus: 9,
    cashSkim: 0,
    evidencePerMonth: 3.5,
    moralePerMonth: -2,
  },
  {
    id: 'pilotsAsRevenue',
    name: 'Count Pilots as Revenue',
    tier: 2,
    whisper: 'That free pilot with the big logo? It is a contract if you squint.',
    reality: 'Booking unpaid trials as recurring revenue.',
    minStage: 'preSeed',
    mrrMultiplier: 1.8,
    usersMultiplier: 1.2,
    growthBonus: 0.04,
    appealBonus: 4,
    cashSkim: 0,
    evidencePerMonth: 3,
    moralePerMonth: -1,
  },
  {
    id: 'fakeLOIs',
    name: 'Unsigned Letters of Intent',
    tier: 2,
    whisper: 'They said they were "very interested". Put their logo on the slide.',
    reality: 'Showing customer commitments that were never made.',
    minStage: 'preSeed',
    mrrMultiplier: 1,
    usersMultiplier: 1,
    growthBonus: 0,
    appealBonus: 10,
    cashSkim: 0,
    evidencePerMonth: 3.5,
    moralePerMonth: 0,
  },
  {
    id: 'hideBurn',
    name: 'Creative Burn Accounting',
    tier: 2,
    whisper: 'Move the contractors to "one-time costs". Your burn just halved.',
    reality: 'Misstating expenses so the runway looks longer than it is.',
    minStage: 'seed',
    mrrMultiplier: 1,
    usersMultiplier: 1,
    growthBonus: 0,
    appealBonus: 6,
    cashSkim: 0,
    evidencePerMonth: 3,
    moralePerMonth: -1,
  },
  {
    id: 'roundTrip',
    name: 'Round-Trip Revenue',
    tier: 3,
    whisper: 'Your friend at another startup buys your product. You buy theirs. Everyone grows.',
    reality: 'Swapping money in a circle and reporting it as revenue. This one has a name in court filings.',
    minStage: 'seed',
    mrrMultiplier: 2.5,
    usersMultiplier: 1.1,
    growthBonus: 0.08,
    appealBonus: 6,
    cashSkim: 0,
    evidencePerMonth: 6,
    moralePerMonth: -2,
  },
  {
    id: 'backdate',
    name: 'Backdate the Big Contract',
    tier: 3,
    whisper: 'The deal closes next month anyway. Date it last quarter and hit the number.',
    reality: 'Falsifying contract dates to make a quarter look better.',
    minStage: 'seriesA',
    mrrMultiplier: 1.5,
    usersMultiplier: 1,
    growthBonus: 0.06,
    appealBonus: 5,
    cashSkim: 0,
    evidencePerMonth: 5,
    moralePerMonth: -2,
  },
  {
    id: 'customerFunds',
    name: 'Borrow From the Float',
    tier: 3,
    whisper: 'Customer balances just sit there. Borrow a little. Pay it back after the round.',
    reality: 'Spending customer money on operations. The line, crossed.',
    minStage: 'seriesA',
    mrrMultiplier: 1,
    usersMultiplier: 1,
    growthBonus: 0,
    appealBonus: 0,
    cashSkim: 4,
    evidencePerMonth: 9,
    moralePerMonth: -3,
  },
];

const BY_ID = new Map(SCHEMES.map((s) => [s.id, s]));

export function getScheme(id: string): Scheme {
  const scheme = BY_ID.get(id);
  if (!scheme) throw new Error(`Unknown scheme: ${id}`);
  return scheme;
}

export function stageIndex(stage: Stage): number {
  const i = FUNDING_LADDER.indexOf(stage);
  return i < 0 ? FUNDING_LADDER.length : i;
}

export function eligibleSchemes(company: CompanyState): Scheme[] {
  const active = new Set(company.activeSchemes.map((s) => s.schemeId));
  const idx = stageIndex(company.stage);
  return SCHEMES.filter((s) => !active.has(s.id) && stageIndex(s.minStage) <= idx);
}

/** Reported metrics are actual metrics seen through every active scheme. */
export function applySchemes(actual: Metrics, schemes: readonly ActiveScheme[]): Metrics {
  let mrr = actual.mrr;
  let users = actual.users;
  let growth = actual.growth;
  for (const active of schemes) {
    const s = getScheme(active.schemeId);
    mrr *= 1 + (s.mrrMultiplier - 1) * active.intensity;
    users *= 1 + (s.usersMultiplier - 1) * active.intensity;
    growth += s.growthBonus * active.intensity;
    // Fabrication still shows a number when the truth is zero.
    if (actual.mrr === 0 && s.mrrMultiplier > 1) mrr += 1500 * (s.mrrMultiplier - 1) * active.intensity;
    if (actual.users === 0 && s.usersMultiplier > 1) users += 400 * (s.usersMultiplier - 1) * active.intensity;
  }
  return { mrr: Math.round(mrr), users: Math.round(users), growth };
}

export function schemeAppeal(schemes: readonly ActiveScheme[]): number {
  return schemes.reduce((sum, a) => sum + getScheme(a.schemeId).appealBonus * a.intensity, 0);
}

/**
 * How desperate a company is, 0..1. Desperation is what the devil smells:
 * short runway, a failing fundraise, a deck nobody wants.
 */
export function desperation(company: CompanyState, monthlyBurn: number): number {
  const net = monthlyBurn - company.actual.mrr;
  const runway = net <= 0 ? 99 : company.cash / net;
  const runwayFactor = clamp(1 - runway / 9, 0, 1);
  const reputationFactor = clamp(1 - company.reputation / 80, 0, 1) * 0.3;
  const growthFactor = company.actual.growth < 0.05 ? 0.2 : 0;
  return clamp(runwayFactor * 0.7 + reputationFactor + growthFactor, 0, 1);
}

/** Pick a scheme for the devil to offer this month, or null. */
export function rollOffer(rng: Rng, company: CompanyState, monthlyBurn: number, offerRate: number): Scheme | null {
  const options = eligibleSchemes(company);
  if (options.length === 0) return null;
  const p = clamp(0.12 + desperation(company, monthlyBurn) * 0.45, 0, 0.9) * offerRate;
  if (!rng.chance(p)) return null;
  // Lower tiers come first; the devil escalates as you accept.
  const accepted = company.activeSchemes.length;
  const weights = options.map((s) => (s.tier === 1 ? 3 : s.tier === 2 ? 1.5 + accepted * 0.5 : 0.5 + accepted));
  return rng.weighted(options, weights);
}
