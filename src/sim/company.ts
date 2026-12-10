import type { CompanyState, FounderProfile, Sector, Stage } from '../core/types';
import { isTerminalStage } from '../core/types';
import { Rng, clamp } from '../core/rng';
import { createExposure } from './exposure';
import { applySchemes, getScheme } from './temptation';
import { type Era, sectorHeat } from './eras';

/**
 * The business underneath the story. These are the *actual* numbers;
 * the reported ones are derived from them through active schemes.
 */

/** Average monthly revenue per active user, by sector. */
export const ARPU: Record<Sector, number> = {
  ai: 30,
  fintech: 9,
  saas: 45,
  consumer: 2.5,
  climate: 55,
  hardware: 70,
  crypto: 6,
  creator: 3.5,
  devtools: 28,
  proptech: 18,
};

export const SALARY_PER_HEAD = 15_000;
export const BASE_COSTS = 2_500;

export function createCompany(founder: FounderProfile, startingCash: number): CompanyState {
  let cash = startingCash;
  let reputation = 40 + (founder.stats.network - 50) * 0.2;
  let quality = 10 + founder.stats.tech * 0.15;
  if (founder.trait === 'nepoBaby') cash += 150_000;
  if (founder.trait === 'serialFounder') reputation += 15;
  if (founder.trait === 'technicalWizard') quality += 12;
  return {
    founderId: founder.id,
    name: founder.startupName,
    sector: founder.sector,
    stage: 'idea',
    cash,
    headcount: 0,
    actual: { mrr: 0, users: 0, growth: 0 },
    reported: { mrr: 0, users: 0, growth: 0 },
    productQuality: clamp(quality, 0, 100),
    morale: 70,
    reputation: clamp(reputation, 0, 100),
    hype: founder.trait === 'hypeMachine' ? 25 : 10,
    valuation: 0,
    founderOwnership: 1,
    monthsAlive: 0,
    rounds: [],
    activeSchemes: [],
    exposure: createExposure(),
    investorCooldowns: {},
    endedMonth: null,
    endReason: null,
  };
}

export function monthlyBurn(company: CompanyState, founder: FounderProfile, burnMultiplier: number): number {
  let burn = BASE_COSTS + company.headcount * SALARY_PER_HEAD;
  // Founders pay themselves once someone else's money is in the bank.
  if (company.stage !== 'idea') burn += 6_000;
  if (founder.trait === 'frugal') burn *= 0.8;
  return Math.round(burn * burnMultiplier);
}

export function runwayMonths(company: CompanyState, burn: number): number {
  const net = burn - company.actual.mrr;
  if (net <= 0) return Infinity;
  return Math.max(0, company.cash / net);
}

/** Effort the player (or an NPC brain) put in this month, in focus points. */
export interface MonthEffort {
  build: number;
  grow: number;
}

export interface TickContext {
  era: Era;
  burnMultiplier: number;
  month: number;
}

export interface TickResult {
  burn: number;
  died: boolean;
  notes: string[];
}

export function tickCompany(
  company: CompanyState,
  founder: FounderProfile,
  effort: MonthEffort,
  rng: Rng,
  ctx: TickContext,
): TickResult {
  const notes: string[] = [];
  if (isTerminalStage(company.stage)) return { burn: 0, died: false, notes };
  company.monthsAlive++;

  // Product: effort and engineering talent ship features; neglect rots them.
  const shipRate = founder.trait === 'shipIt' ? 1.5 : 1;
  const teamBuild = company.headcount * 0.9;
  // Diminishing returns: the last 20 points of polish are the hardest.
  const headroom = 1 - company.productQuality / 115;
  company.productQuality +=
    ((founder.stats.tech / 100) * 1.5 + effort.build * 2.6 * shipRate + teamBuild) * headroom - (1 + company.productQuality * 0.04);
  if (founder.trait === 'technicalWizard') company.productQuality = Math.max(company.productQuality, 35);
  company.productQuality = clamp(company.productQuality, 0, 100);

  // Growth: quality pulls, hustle pushes, the market decides.
  const heat = sectorHeat(ctx.era, company.sector);
  let growth =
    (company.productQuality / 100) * 0.09 +
    effort.grow * 0.022 +
    Math.sqrt(company.headcount) * 0.008 +
    company.hype * 0.0006 +
    (founder.stats.hustle - 50) * 0.0006;
  // Saturation: the next million users are harder than the first thousand.
  const saturation = 1 - clamp(Math.log10(company.actual.users + 10) / 7.5, 0, 0.92);
  // Churn: users leave products that are not good enough.
  const churn = 0.045 * (1 - company.productQuality / 140);
  growth = growth * (0.6 + heat * 0.4) * saturation - churn + rng.gaussian(0, 0.03);
  company.actual.growth = clamp(growth, -0.25, 0.6);

  // Users: the first ones show up once there is something to use.
  if (company.actual.users === 0 && company.productQuality > 22) {
    company.actual.users = Math.round(15 + founder.stats.hustle * 0.6 + effort.grow * 25);
    notes.push('First users signed up. Some of them are not your mom.');
  } else if (company.actual.users > 0) {
    company.actual.users = Math.max(0, Math.round(company.actual.users * (1 + company.actual.growth)));
  }

  // Revenue: monetization only works once the product is decent.
  const monetization = clamp((company.productQuality - 30) / 70, 0, 1);
  company.actual.mrr = Math.round(company.actual.users * ARPU[company.sector] * monetization);

  // Cash.
  const burn = monthlyBurn(company, founder, ctx.burnMultiplier);
  let skim = 0;
  for (const a of company.activeSchemes) skim += getScheme(a.schemeId).cashSkim * a.intensity;
  company.cash += company.actual.mrr - burn + Math.round(company.actual.mrr * skim);

  // Morale: runway anxiety and schemes wear people down.
  const runway = runwayMonths(company, burn);
  let moraleDrift = (62 + (founder.stats.ethics - 50) * 0.2 - company.morale) * 0.15;
  if (runway < 3) moraleDrift -= 6;
  for (const a of company.activeSchemes) moraleDrift += getScheme(a.schemeId).moralePerMonth * a.intensity;
  company.morale = clamp(company.morale + moraleDrift, 0, 100);

  // Hype decays unless fed.
  const hypeGain = company.actual.growth > 0.15 ? 4 : 0;
  company.hype = clamp(company.hype * 0.94 + hypeGain + (founder.trait === 'hypeMachine' ? 2 : 0), 0, 100);
  company.reputation = clamp(company.reputation + (50 - company.reputation) * 0.02, 0, 100);

  company.reported = applySchemes(company.actual, company.activeSchemes);

  // Valuation marks drift with the *reported* story between rounds.
  if (company.valuation > 0) {
    const drift = clamp((company.reported.growth - 0.06) * 0.6, -0.15, 0.25);
    company.valuation = Math.max(0, Math.round(company.valuation * (1 + drift)));
  }

  for (const id of Object.keys(company.investorCooldowns)) {
    company.investorCooldowns[id] = Math.max(0, company.investorCooldowns[id] - 1);
  }

  let died = false;
  if (company.cash < 0) {
    died = true;
    company.stage = 'dead';
    company.endedMonth = ctx.month;
    company.endReason = company.rounds.length === 0 ? 'Ran out of ramen money before raising.' : 'Ran out of runway.';
    notes.push(company.endReason);
  }
  return { burn, died, notes };
}

/** Check for exits and unicorn status. Mutates and returns an event note or null. */
export function checkMilestones(company: CompanyState, rng: Rng, ctx: TickContext): string | null {
  if (isTerminalStage(company.stage)) return null;
  const lateStages: Stage[] = ['seriesB', 'growth'];
  if (company.valuation >= 1_000_000_000 && lateStages.includes(company.stage)) {
    company.stage = 'unicorn';
    company.hype = clamp(company.hype + 25, 0, 100);
    return `${company.name} is now valued at over $1B. A unicorn is born.`;
  }
  if (company.stage === 'unicorn') {
    const ipoChance = ctx.era.appetite * 0.06 * (company.reported.growth > 0.05 ? 1.5 : 0.5);
    if (rng.chance(ipoChance)) {
      company.stage = 'ipo';
      company.endedMonth = ctx.month;
      company.endReason = 'Rang the bell.';
      return `${company.name} went public. The ticker is three letters and one emoji.`;
    }
  }
  if ((company.stage === 'seriesA' || company.stage === 'seriesB') && company.cash < 200_000) {
    if (rng.chance(0.08 + company.productQuality / 1000)) {
      company.stage = 'acquired';
      company.endedMonth = ctx.month;
      company.endReason = 'Acqui-hired.';
      return `${company.name} was acquired. The blog post says "our incredible journey".`;
    }
  }
  return null;
}

export function nextStage(stage: Stage): Stage | null {
  switch (stage) {
    case 'idea':
      return 'preSeed';
    case 'preSeed':
      return 'seed';
    case 'seed':
      return 'seriesA';
    case 'seriesA':
      return 'seriesB';
    case 'seriesB':
      return 'growth';
    case 'growth':
    case 'unicorn':
      return 'growth';
    default:
      return null;
  }
}
