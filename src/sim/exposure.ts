import type { CompanyState, ExposureLevel, ExposureState } from '../core/types';
import { Rng, clamp } from '../core/rng';
import { getScheme } from './temptation';

/**
 * Exposure: the slow machinery that turns a paper trail into a headline
 * and a headline into an indictment.
 *
 * - Evidence accumulates from every active scheme and never fully decays.
 * - Heat is public attention; it rises with evidence, hype and valuation
 *   (nobody investigates a company nobody has heard of) and cools slowly.
 * - Watchers (whistleblowers, journalists, short sellers, regulators) roll
 *   each month and can spike heat suddenly.
 * - Sustained investigation with enough evidence ends in indictment.
 */

export const LEVEL_THRESHOLDS: readonly [ExposureLevel, number][] = [
  ['investigation', 80],
  ['expose', 65],
  ['inquiry', 45],
  ['rumors', 25],
  ['whispers', 10],
  ['clean', 0],
];

export const LEVEL_LABELS: Record<ExposureLevel, string> = {
  clean: 'Clean',
  whispers: 'Whispers',
  rumors: 'Rumors',
  inquiry: 'Press Inquiry',
  expose: 'Exposé',
  investigation: 'Investigation',
  indicted: 'Indicted',
};

export function createExposure(): ExposureState {
  return { evidence: 0, heat: 0, level: 'clean', investigationMonths: 0 };
}

export function levelForHeat(heat: number): ExposureLevel {
  for (const [level, threshold] of LEVEL_THRESHOLDS) {
    if (heat >= threshold) return level;
  }
  return 'clean';
}

export interface ExposureEvent {
  kind: 'whistleblower' | 'journalist' | 'shortSeller' | 'regulator' | 'levelChange' | 'indictment';
  text: string;
}

export interface ExposureContext {
  scrutiny: number;
  month: number;
}

export function monthlyEvidence(company: CompanyState): number {
  const sizeFactor = 1 + company.headcount / 40;
  return company.activeSchemes.reduce(
    (sum, a) => sum + getScheme(a.schemeId).evidencePerMonth * a.intensity * sizeFactor,
    0,
  );
}

/**
 * Advance exposure one month. Mutates company.exposure and returns the
 * notable events so the simulation can turn them into news.
 */
export function tickExposure(company: CompanyState, rng: Rng, ctx: ExposureContext): ExposureEvent[] {
  const ex = company.exposure;
  const events: ExposureEvent[] = [];
  if (ex.level === 'indicted') return events;

  const gained = monthlyEvidence(company);
  ex.evidence = ex.evidence * 0.995 + gained;

  // Attention scales with how famous you are. Unicorns get audited by Twitter.
  const fame = clamp(company.hype / 100 + Math.log10(company.valuation + 1) / 12, 0, 1.6);
  const target = clamp(ex.evidence * 0.9 * (0.4 + ctx.scrutiny) * (0.5 + fame), 0, 100);
  // Heat chases its target: quickly up, slowly down.
  const rate = target > ex.heat ? 0.25 : 0.06;
  ex.heat += (target - ex.heat) * rate;

  if (ex.evidence > 5) {
    const whistle = (ex.evidence / 220) * (1 - company.morale / 110) * clamp(company.headcount / 8, 0.3, 2);
    if (rng.chance(whistle)) {
      ex.heat += 15;
      events.push({ kind: 'whistleblower', text: 'A former employee posted a long thread. It has screenshots.' });
    }
    const journalist = (company.hype / 260) * (0.5 + ctx.scrutiny) * (ex.evidence / 40);
    if (rng.chance(clamp(journalist, 0, 0.5))) {
      ex.heat += 12;
      events.push({ kind: 'journalist', text: 'A reporter emailed asking to "confirm a few numbers" by Friday.' });
    }
    const late = company.stage === 'seriesB' || company.stage === 'growth' || company.stage === 'unicorn';
    if (late && rng.chance(clamp((ex.evidence / 100) * 0.3, 0, 0.35))) {
      ex.heat += 18;
      events.push({ kind: 'shortSeller', text: 'A short seller published a 90-page report titled "Vapor".' });
    }
  }
  ex.heat = clamp(ex.heat, 0, 100);

  const previous = ex.level;
  ex.level = levelForHeat(ex.heat);
  if (ex.level !== previous) {
    events.push({ kind: 'levelChange', text: `Exposure is now: ${LEVEL_LABELS[ex.level]}.` });
  }

  if (ex.level === 'investigation') {
    ex.investigationMonths++;
    if (ex.investigationMonths === 1) {
      events.push({ kind: 'regulator', text: 'The Valley Securities Commission requested documents. All of them.' });
    }
    const indictChance = clamp(((ex.investigationMonths - 1) / 4) * (ex.evidence / 70) * (0.6 + ctx.scrutiny), 0, 0.9);
    if (ex.evidence > 30 && rng.chance(indictChance)) {
      ex.level = 'indicted';
      events.push({ kind: 'indictment', text: 'A grand jury returned an indictment. The Dream Valley 30 cover photo is now an exhibit.' });
    }
  } else {
    ex.investigationMonths = Math.max(0, ex.investigationMonths - 1);
  }
  return events;
}

/**
 * Come clean: restate the numbers, end every scheme, eat the down round.
 * Evidence does not vanish, but a voluntary restatement takes most of the
 * prosecutorial wind out of it.
 */
export function comeClean(company: CompanyState): void {
  company.activeSchemes = [];
  company.reported = { ...company.actual };
  company.exposure.evidence *= 0.35;
  company.exposure.heat = clamp(company.exposure.heat - 20, 0, 100);
  company.exposure.level = levelForHeat(company.exposure.heat);
  company.reputation = clamp(company.reputation - 25, 0, 100);
  company.valuation = Math.round(company.valuation * 0.55);
  company.hype = clamp(company.hype - 20, 0, 100);
  company.morale = clamp(company.morale + 10, 0, 100);
}
