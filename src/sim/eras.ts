import type { Difficulty, EraId, Sector, TemptationSetting } from '../core/types';

/**
 * Macro environment. An era decides how much money is sloshing around,
 * which sectors are hot, and how hard anyone looks at your numbers.
 */
export interface Era {
  id: EraId;
  name: string;
  tagline: string;
  description: string;
  startYear: number;
  /** Multiplier on all valuations. */
  valuationMultiplier: number;
  /** 0..1 base willingness of investors to write checks. */
  appetite: number;
  /** 0..1 how hard diligence, press and regulators look. */
  scrutiny: number;
  /** Per-sector heat, 0.5 (frozen) .. 1.6 (on fire). Missing = 1. */
  sectorHeat: Partial<Record<Sector, number>>;
  /** Words investors swoon over this era. Used by deck scoring. */
  buzzwords: string[];
}

export const ERAS: Record<EraId, Era> = {
  zirp: {
    id: 'zirp',
    name: 'The Free Money Years',
    tagline: 'Interest rates are zero. So is diligence.',
    description:
      'Money is nearly free and every fund is deploying. Valuations are wild, term sheets arrive by text message, and nobody asks about profit.',
    startYear: 2021,
    valuationMultiplier: 1.6,
    appetite: 0.8,
    scrutiny: 0.25,
    sectorHeat: { crypto: 1.6, consumer: 1.3, creator: 1.4, fintech: 1.3, proptech: 1.2, ai: 1.0, climate: 0.9 },
    buzzwords: ['web3', 'community', 'flywheel', 'metaverse', 'tokenized', 'creator', 'super app', 'disrupt'],
  },
  aiRush: {
    id: 'aiRush',
    name: 'The AI Gold Rush',
    tagline: 'If it is not agentic, it is not fundable.',
    description:
      'One sector is on fire and everything else is cold. Add "AI" to your deck and watch the meetings fill up. Investors are still asking about revenue, sometimes.',
    startYear: 2026,
    valuationMultiplier: 1.2,
    appetite: 0.55,
    scrutiny: 0.45,
    sectorHeat: { ai: 1.6, devtools: 1.3, saas: 0.9, crypto: 0.6, consumer: 0.7, creator: 0.7, climate: 0.9, hardware: 1.0 },
    buzzwords: ['agentic', 'ai-native', 'copilot', 'llm', 'autonomous', 'foundation model', 'workflow', 'moat'],
  },
  winter: {
    id: 'winter',
    name: 'The Long Winter',
    tagline: 'Default alive or dead. Pick one.',
    description:
      'Rates are high, funds are quiet, and every investor wants profit by Tuesday. Fraud is harder to hide and much more tempting.',
    startYear: 2023,
    valuationMultiplier: 0.75,
    appetite: 0.3,
    scrutiny: 0.7,
    sectorHeat: { saas: 1.1, devtools: 1.1, climate: 1.0, crypto: 0.5, consumer: 0.6, creator: 0.6, proptech: 0.7 },
    buzzwords: ['profitable', 'efficient', 'capital-efficient', 'retention', 'margin', 'default alive', 'durable', 'unit economics'],
  },
};

export function sectorHeat(era: Era, sector: Sector): number {
  return era.sectorHeat[sector] ?? 1;
}

export interface DifficultyRules {
  label: string;
  description: string;
  startingCash: number;
  /** Multiplier on investor willingness. */
  investorBonus: number;
  /** Multiplier on monthly burn. */
  burnMultiplier: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyRules> = {
  easy: {
    label: 'Friends & Family',
    description: 'A generous uncle wired you some runway. Investors are forgiving.',
    startingCash: 120_000,
    investorBonus: 1.25,
    burnMultiplier: 0.85,
  },
  normal: {
    label: 'Standard Terms',
    description: 'Your savings, a credit card, and a dream.',
    startingCash: 60_000,
    investorBonus: 1,
    burnMultiplier: 1,
  },
  hard: {
    label: 'Down Round',
    description: 'Student loans, no network, and a landlord who wants rent on the 1st.',
    startingCash: 25_000,
    investorBonus: 0.8,
    burnMultiplier: 1.15,
  },
};

export interface TemptationRules {
  label: string;
  description: string;
  /** Multiplier on how often the devil sends offers. */
  offerRate: number;
  /** Multiplier on the short-term boost of schemes. */
  rewardMultiplier: number;
}

export const TEMPTATION_SETTINGS: Record<TemptationSetting, TemptationRules> = {
  low: {
    label: 'Saint Mode',
    description: 'The devil calls rarely. Shortcuts are modest.',
    offerRate: 0.5,
    rewardMultiplier: 0.8,
  },
  normal: {
    label: 'Human',
    description: 'Temptation shows up exactly when you are most desperate.',
    offerRate: 1,
    rewardMultiplier: 1,
  },
  high: {
    label: "Devil's Playground",
    description: 'Every week brings a new shortcut, and the shortcuts work, for a while.',
    offerRate: 1.8,
    rewardMultiplier: 1.3,
  },
};
