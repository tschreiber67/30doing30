import type { CompanyState, FounderProfile, Stage } from '../core/types';
import { isTerminalStage } from '../core/types';
import { Rng, clamp } from '../core/rng';
import { type MonthEffort, monthlyBurn, runwayMonths } from './company';
import { npcDeckScore, computeInflation } from './deck';
import { comeClean } from './exposure';
import { INVESTORS, type Investor, type PitchResult, acceptTermSheet, investorFits, pitch } from './funding';
import { desperation, rollOffer } from './temptation';
import type { Era } from './eras';

/**
 * The brains of the other 29 founders. Utility-ish heuristics, seeded
 * per founder, with personality coming from stats and the hidden
 * temptation score. They play the same game the player does, by the same
 * rules, which is what makes the leaderboard (and the indictments) fair.
 */

export interface NpcContext {
  era: Era;
  month: number;
  burnMultiplier: number;
  investorBonus: number;
  offerRate: number;
  rewardMultiplier: number;
}

export interface NpcDecision {
  effort: MonthEffort;
  hired: number;
  fired: number;
  pitches: { investor: Investor; result: PitchResult }[];
  acceptedSchemeId: string | null;
  cameClean: boolean;
}

const HEADCOUNT_TARGET: Partial<Record<Stage, number>> = {
  idea: 0,
  preSeed: 3,
  seed: 10,
  seriesA: 32,
  seriesB: 80,
  growth: 180,
  unicorn: 260,
};

export function focusFor(founder: FounderProfile): number {
  return 5 + Math.round(founder.stats.hustle / 40) + (founder.trait === 'grinder' ? 2 : 0);
}

export function decideNpcMonth(company: CompanyState, founder: FounderProfile, rng: Rng, ctx: NpcContext): NpcDecision {
  const decision: NpcDecision = {
    effort: { build: 0, grow: 0 },
    hired: 0,
    fired: 0,
    pitches: [],
    acceptedSchemeId: null,
    cameClean: false,
  };
  if (isTerminalStage(company.stage)) return decision;

  let focus = focusFor(founder);
  const burn = monthlyBurn(company, founder, ctx.burnMultiplier);
  const runway = runwayMonths(company, burn);

  // Fundraise when runway is getting short, or right away at the idea stage.
  // Winners raise to grow faster: a strong story 14+ months after the last round
  // sends founders back to Sand Hill Row even when they are not desperate.
  const lastRound = company.rounds[company.rounds.length - 1];
  const monthsSinceRound = lastRound ? ctx.month - lastRound.month : company.monthsAlive;
  const momentum = monthsSinceRound >= 14 && company.reported.growth > 0.07;
  const wantsMoney = company.stage === 'idea' ? company.monthsAlive >= 1 : runway < 9 || momentum;
  if (wantsMoney) {
    const options = INVESTORS.filter((inv) => investorFits(inv, company) && !(company.investorCooldowns[inv.id] > 0));
    rng.shuffle(options);
    const attempts = Math.min(options.length, runway < 4 ? 2 : 1);
    for (let i = 0; i < attempts && focus >= 2; i++) {
      focus -= 2;
      const investor = options[i];
      const tractionBoost = Math.log10(company.reported.mrr + 1) * 4 + company.reported.growth * 40;
      const result = pitch(
        {
          company,
          founder,
          investor,
          era: ctx.era,
          deckScore: npcDeckScore(founder, tractionBoost),
          inflation: computeInflation(company.reported, company.actual),
          ask: askFor(company),
          investorBonus: 1,
          scrutiny: ctx.era.scrutiny,
          month: ctx.month,
        },
        rng,
      );
      decision.pitches.push({ investor, result });
      if (result.outcome === 'termSheet' && result.termSheet) {
        acceptTermSheet(company, result.termSheet, ctx.month);
        break;
      }
    }
  }

  // Split the remaining focus between building and growing.
  const buildShare = company.productQuality < 45 ? 0.7 : founder.stats.tech > founder.stats.charisma ? 0.55 : 0.4;
  decision.effort.build = Math.round(focus * buildShare);
  decision.effort.grow = focus - decision.effort.build;

  // Hiring and firing.
  const target = HEADCOUNT_TARGET[company.stage] ?? 0;
  const runwayAfter = runwayMonths(company, monthlyBurn(company, founder, ctx.burnMultiplier));
  if (company.headcount < target && runwayAfter > 12) {
    decision.hired = Math.min(target - company.headcount, 1 + Math.floor(target / 8));
    company.headcount += decision.hired;
  } else if (company.headcount > 0 && runwayAfter < 4) {
    decision.fired = Math.max(1, Math.ceil(company.headcount * 0.25));
    company.headcount -= decision.fired;
    company.morale = clamp(company.morale - 10, 0, 100);
  }

  // The devil calls. Whether they pick up depends on who they are.
  const offer = rollOffer(rng, company, burn, ctx.offerRate);
  if (offer) {
    const d = desperation(company, burn);
    const willingness = founder.temptation * (0.35 + d * 0.9) * (1.2 - founder.stats.ethics / 100) * ctx.rewardMultiplier;
    if (rng.chance(clamp(willingness, 0, 0.95))) {
      company.activeSchemes.push({ schemeId: offer.id, startedMonth: ctx.month, intensity: 0.8 + rng.next() * 0.6 });
      decision.acceptedSchemeId = offer.id;
    }
  }

  // Some people blink when the reporters call.
  const lvl = company.exposure.level;
  if ((lvl === 'inquiry' || lvl === 'expose') && company.activeSchemes.length > 0) {
    const blink = (founder.stats.ethics / 100) * 0.5 + (1 - founder.temptation) * 0.3;
    if (rng.chance(blink)) {
      comeClean(company);
      decision.cameClean = true;
    }
  }
  return decision;
}

export function askFor(company: CompanyState): number {
  switch (company.stage) {
    case 'idea':
      return 750_000;
    case 'preSeed':
      return 3_000_000;
    case 'seed':
      return 15_000_000;
    case 'seriesA':
      return 45_000_000;
    default:
      return 150_000_000;
  }
}
