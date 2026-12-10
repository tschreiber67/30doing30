import type { CompanyState, FounderProfile, Sector, Stage, TermSheet } from '../core/types';
import { SampleNamer } from '../core/sampleNames';
import { founderNamer } from './founders';
import { Rng, clamp, sigmoid } from '../core/rng';
import { type Era, sectorHeat } from './eras';
import { nextStage } from './company';
import { schemeAppeal } from './temptation';

/**
 * Sand Hill Row. Every investor here is fictional; their habits are not.
 */
export type InvestorKind = 'angel' | 'accelerator' | 'vc' | 'growth';

export interface Investor {
  id: string;
  firm: string;
  partner: string;
  kind: InvestorKind;
  stages: Stage[];
  checkRange: [number, number];
  /** null = invests in anything with a pulse. */
  sectors: Sector[] | null;
  /** 0..1 how hard they check your numbers. */
  rigor: number;
  /** 0..1 how much they chase whatever is hot. */
  herd: number;
  blurb: string;
}

// Partners are sample people: personas ("Uncle Ray") or generated sample names.
const partnerNamer = new SampleNamer('dream-valley:partners', founderNamer.usedSurnames());
const partnerName = (given: string): string => partnerNamer.full(given);

export const INVESTORS: readonly Investor[] = [
  {
    id: 'rays-syndicate',
    firm: "Ray's Angel Syndicate",
    partner: 'Uncle Ray',
    kind: 'angel',
    stages: ['preSeed'],
    checkRange: [50_000, 300_000],
    sectors: null,
    rigor: 0.05,
    herd: 0.3,
    blurb: 'Sold a dental software company in 2009. Has been "giving back" ever since.',
  },
  {
    id: 'the-accelerant',
    firm: 'The Accelerant',
    partner: 'Batch Director Kim',
    kind: 'accelerator',
    stages: ['preSeed'],
    checkRange: [500_000, 500_000],
    sectors: null,
    rigor: 0.2,
    herd: 0.5,
    blurb: 'Three months, one demo day, and a hoodie. Standard deal, no negotiation.',
  },
  {
    id: 'halo-effect',
    firm: 'Halo Effect Angels',
    partner: partnerName('Priyanka'),
    kind: 'angel',
    stages: ['preSeed', 'seed'],
    checkRange: [200_000, 1_000_000],
    sectors: null,
    rigor: 0.15,
    herd: 0.6,
    blurb: 'Forty operators who each wrote one check that went 100x and talk about it constantly.',
  },
  {
    id: 'fomo-fund',
    firm: 'FOMO Fund',
    partner: partnerName('Derek'),
    kind: 'vc',
    stages: ['seed', 'seriesA'],
    checkRange: [1_000_000, 12_000_000],
    sectors: null,
    rigor: 0.2,
    herd: 0.95,
    blurb: 'Will invest in anything another fund invested in last week.',
  },
  {
    id: 'lighthouse-seed',
    firm: 'Lighthouse Seed',
    partner: partnerName('Margaret'),
    kind: 'vc',
    stages: ['preSeed', 'seed'],
    checkRange: [500_000, 4_000_000],
    sectors: ['saas', 'devtools', 'fintech', 'ai'],
    rigor: 0.5,
    herd: 0.2,
    blurb: 'Reads your code before your deck. Has a spreadsheet for everything.',
  },
  {
    id: 'gilded-gate',
    firm: 'Gilded Gate Capital',
    partner: partnerName('Lance'),
    kind: 'vc',
    stages: ['seed', 'seriesA'],
    checkRange: [1_000_000, 10_000_000],
    sectors: ['crypto', 'fintech', 'consumer', 'creator'],
    rigor: 0.12,
    herd: 0.85,
    blurb: 'Their office has a ball pit. Their diligence has a vibe check.',
  },
  {
    id: 'greenshoots',
    firm: 'Greenshoots Capital',
    partner: `Dr. ${partnerName('Anaya')}`,
    kind: 'vc',
    stages: ['seed', 'seriesA', 'seriesB'],
    checkRange: [2_000_000, 30_000_000],
    sectors: ['climate', 'hardware', 'proptech'],
    rigor: 0.55,
    herd: 0.3,
    blurb: 'Patient capital for hard problems. Will ask about your supply chain twice.',
  },
  {
    id: 'redwood-pine',
    firm: 'Redwood & Pine Ventures',
    partner: `${partnerName('Charles')} III`,
    kind: 'vc',
    stages: ['seriesA', 'seriesB'],
    checkRange: [8_000_000, 40_000_000],
    sectors: null,
    rigor: 0.6,
    herd: 0.5,
    blurb: 'Fifty years on the Row. Their logo on your cap table opens every door.',
  },
  {
    id: 'monolith',
    firm: 'Monolith Partners',
    partner: partnerName('Ines'),
    kind: 'vc',
    stages: ['seriesA', 'seriesB'],
    checkRange: [10_000_000, 50_000_000],
    sectors: ['ai', 'devtools', 'saas'],
    rigor: 0.75,
    herd: 0.35,
    blurb: 'Technical partners who will ask to see the model weights. And the invoices.',
  },
  {
    id: 'ampersand',
    firm: 'Ampersand & Co.',
    partner: 'Victor Ampersand',
    kind: 'vc',
    stages: ['seriesA', 'seriesB', 'growth'],
    checkRange: [15_000_000, 120_000_000],
    sectors: null,
    rigor: 0.88,
    herd: 0.15,
    blurb: 'Forensic accountants on staff. Founders call the diligence "the colonoscopy".',
  },
  {
    id: 'thundercloud',
    firm: 'Thundercloud Growth',
    partner: partnerName('Masaru'),
    kind: 'growth',
    stages: ['seriesB', 'growth'],
    checkRange: [40_000_000, 400_000_000],
    sectors: null,
    rigor: 0.3,
    herd: 0.9,
    blurb: 'Wrote a $300M check after a 20-minute call. Has done it more than once.',
  },
];

const BY_ID = new Map(INVESTORS.map((i) => [i.id, i]));

export function getInvestor(id: string): Investor {
  const inv = BY_ID.get(id);
  if (!inv) throw new Error(`Unknown investor: ${id}`);
  return inv;
}

export const BASE_PRE_MONEY: Partial<Record<Stage, number>> = {
  preSeed: 6_000_000,
  seed: 16_000_000,
  seriesA: 60_000_000,
  seriesB: 220_000_000,
  growth: 800_000_000,
};

/** ARR multiples investors will pay by era: free money buys expensive revenue. */
export const ARR_MULTIPLE: Record<Era['id'], number> = { zirp: 60, aiRush: 40, winter: 12 };

export interface PitchInput {
  company: CompanyState;
  founder: FounderProfile;
  investor: Investor;
  era: Era;
  deckScore: number;
  /** Ratio of what the pitch claims to what is real (1 = honest). */
  inflation: number;
  /** Requested amount; clamped into the investor's check range. */
  ask: number;
  investorBonus: number;
  scrutiny: number;
  month: number;
}

export type PitchOutcome = 'termSheet' | 'pass' | 'caught' | 'wrongStage' | 'cooldown';

export interface PitchResult {
  outcome: PitchOutcome;
  probability: number;
  message: string;
  termSheet?: TermSheet;
}

export function investorFits(investor: Investor, company: CompanyState): Stage | null {
  const target = nextStage(company.stage);
  if (!target || !investor.stages.includes(target)) return null;
  return target;
}

/** log10 of the monthly revenue investors expect to see at each stage. */
export const EXPECTED_LOG_MRR: Partial<Record<Stage, number>> = {
  preSeed: 0,
  seed: 3.4, // ~$2.5k MRR
  seriesA: 5.0, // ~$100k MRR, roughly $1.2M ARR
  seriesB: 5.6, // ~$400k MRR
  growth: 6.1, // ~$1.25M MRR
};

export function pitchOdds(input: PitchInput): number {
  const { company, founder, investor, era } = input;
  const heat = sectorHeat(era, company.sector);
  const thesisFit = investor.sectors === null || investor.sectors.includes(company.sector) ? 0 : -1.4;
  const target = nextStage(company.stage);
  // Traction gate: later investors buy numbers, not vibes. Reported numbers, that is.
  const expected = target ? (EXPECTED_LOG_MRR[target] ?? 0) : 0;
  const tractionGap = clamp(Math.log10(company.reported.mrr + 1) - expected, -3, 1.5);
  let z =
    -2.5 +
    tractionGap * (expected > 0 ? 1.1 : 0) +
    (input.deckScore - 60) / 11 +
    (founder.stats.charisma - 50) / 40 +
    (founder.stats.network - 50) / 70 +
    schemeAppeal(company.activeSchemes) / 14 +
    (company.reputation - 45) / 30 +
    (company.hype - 25) / 70 +
    Math.log(heat) * 1.3 +
    (era.appetite - 0.5) * 2.4 +
    thesisFit -
    company.exposure.heat / 22;
  if (founder.trait === 'realityDistortion') z += 0.5;
  if (founder.trait === 'connected') z += 0.35;
  if (founder.trait === 'straightShooter') z += 0.2;
  if (founder.trait === 'contrarian' && era.appetite < 0.4) z += 0.6;
  if (investor.herd > 0.6 && company.hype > 55) z += investor.herd * 0.8;
  return clamp(sigmoid(z) * input.investorBonus, 0, 0.95);
}

export function catchOdds(input: PitchInput): number {
  const gap = clamp((input.inflation - 1) * 1.4 + input.company.exposure.evidence / 70, 0, 1.2);
  return clamp(input.investor.rigor * gap * (0.55 + input.scrutiny), 0, 0.95);
}

export function priceRound(input: PitchInput, target: Stage): { amount: number; preMoney: number } {
  const { investor, era, company } = input;
  const [lo, hi] = investor.checkRange;
  const amount = Math.round(clamp(input.ask, lo, hi) / 10_000) * 10_000;
  if (investor.kind === 'accelerator') return { amount: lo, preMoney: Math.round(lo / 0.07 - lo) };
  const base = BASE_PRE_MONEY[target] ?? 10_000_000;
  let pre = base * era.valuationMultiplier * (0.6 + input.deckScore / 125) * sectorHeat(era, company.sector);
  const arrBased = company.reported.mrr * 12 * ARR_MULTIPLE[era.id];
  if (target !== 'preSeed' && target !== 'seed') pre = Math.max(pre * 0.6, arrBased);
  else pre = Math.max(pre, arrBased * 0.8);
  // Investors want ~15-25% per round; a tiny pre-money for a huge ask gets renegotiated.
  pre = Math.max(pre, amount * 3);
  return { amount, preMoney: Math.round(pre / 100_000) * 100_000 };
}

export function pitch(input: PitchInput, rng: Rng): PitchResult {
  const { company, investor } = input;
  const cooldown = company.investorCooldowns[investor.id] ?? 0;
  if (cooldown > 0) {
    return {
      outcome: 'cooldown',
      probability: 0,
      message: `${investor.partner} is "heads down this quarter". Try again in ${cooldown} month(s).`,
    };
  }
  const target = investorFits(investor, company);
  if (!target) {
    return { outcome: 'wrongStage', probability: 0, message: `${investor.firm} does not invest at your stage.` };
  }

  const probability = pitchOdds(input);
  company.investorCooldowns[investor.id] = 6;
  if (!rng.chance(probability)) {
    return { outcome: 'pass', probability, message: passLine(rng, investor) };
  }

  // Diligence: the moment the deck meets the data room.
  if (rng.chance(catchOdds(input))) {
    company.investorCooldowns[investor.id] = 18;
    company.reputation = clamp(company.reputation - 15, 0, 100);
    company.exposure.heat = clamp(company.exposure.heat + 10, 0, 100);
    company.exposure.evidence += 4;
    return {
      outcome: 'caught',
      probability,
      message: `${investor.partner}'s team found that your numbers do not reconcile. They passed, and they talk to other investors.`,
    };
  }

  const { amount, preMoney } = priceRound(input, target);
  return {
    outcome: 'termSheet',
    probability,
    message: `${investor.firm} sent a term sheet: $${fmtMoney(amount)} at a $${fmtMoney(preMoney)} pre-money valuation.`,
    termSheet: {
      id: `ts-${investor.id}-${input.month}`,
      investorId: investor.id,
      stage: target,
      amount,
      preMoney,
      expiresMonth: input.month + 2,
    },
  };
}

export function acceptTermSheet(company: CompanyState, sheet: TermSheet, month: number): void {
  const post = sheet.preMoney + sheet.amount;
  company.cash += sheet.amount;
  company.founderOwnership *= sheet.preMoney / post;
  company.valuation = post;
  if (company.stage !== 'unicorn') company.stage = sheet.stage;
  company.rounds.push({ stage: sheet.stage, amount: sheet.amount, preMoney: sheet.preMoney, investorId: sheet.investorId, month });
  company.reputation = clamp(company.reputation + 6, 0, 100);
  company.hype = clamp(company.hype + 15, 0, 100);
  company.investorCooldowns = {};
}

const PASS_LINES = [
  'Love the energy. Not a fit for the fund right now.',
  'We would love to see a bit more traction. Keep us posted!',
  'The team is great, but we are worried about the market size.',
  'We have a portfolio company that is adjacent. Wishing you the best.',
  'Too early for us. Let us reconnect when you have a lead.',
  'We are going to pass, but please send monthly updates forever.',
];

function passLine(rng: Rng, investor: Investor): string {
  return `${investor.partner} (${investor.firm}): "${rng.pick(PASS_LINES)}"`;
}

export function fmtMoney(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(abs >= 1e10 ? 0 : 1)}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(abs >= 1e7 ? 0 : 1)}M`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(abs >= 1e4 ? 0 : 1)}k`;
  return `${sign}${Math.round(abs)}`;
}
