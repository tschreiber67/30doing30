import type { FounderProfile, Metrics, Stage } from '../core/types';
import { clamp } from '../core/rng';
import type { Era } from './eras';

/**
 * The pitch deck: ten slides, scored the way a tired partner on Sand Hill
 * Row scores them at 6pm on a Friday. The traction slide is where the
 * devil first gets a foot in the door: reported numbers can drift away
 * from the real ones, and the gap is tracked as "inflation".
 */

export type SlideKind =
  | 'title'
  | 'problem'
  | 'solution'
  | 'whyNow'
  | 'market'
  | 'product'
  | 'traction'
  | 'businessModel'
  | 'team'
  | 'ask';

export const SLIDE_ORDER: readonly SlideKind[] = [
  'title',
  'problem',
  'solution',
  'whyNow',
  'market',
  'product',
  'traction',
  'businessModel',
  'team',
  'ask',
];

export const SLIDE_META: Record<SlideKind, { label: string; hint: string }> = {
  title: { label: 'Title', hint: 'Company name and a one-line tagline. Under 12 words.' },
  problem: { label: 'Problem', hint: 'Who hurts, how much, and how you know.' },
  solution: { label: 'Solution', hint: 'What you built and why it fixes the pain.' },
  whyNow: { label: 'Why Now', hint: 'What changed in the world that makes this possible today.' },
  market: { label: 'Market', hint: 'Total addressable market. Investors can smell a made-up TAM.' },
  product: { label: 'Product', hint: 'How it works. Screenshots in spirit.' },
  traction: { label: 'Traction', hint: 'Revenue, users and growth. These numbers will be checked. Eventually.' },
  businessModel: { label: 'Business Model', hint: 'Who pays, how much, and how often.' },
  team: { label: 'Team', hint: 'Why you, specifically, will win.' },
  ask: { label: 'The Ask', hint: 'How much you are raising and what it buys.' },
};

export interface Slide {
  kind: SlideKind;
  body: string;
}

export interface Deck {
  companyName: string;
  tagline: string;
  slides: Record<SlideKind, Slide>;
  /** Total addressable market claimed on the market slide, in dollars. */
  tam: number;
  /** Numbers shown on the traction slide. */
  reported: Metrics;
  /** Amount requested on the ask slide, in dollars. */
  ask: number;
  version: number;
}

export interface DeckScore {
  total: number;
  components: {
    story: number;
    clarity: number;
    buzz: number;
    market: number;
    traction: number;
    ask: number;
  };
  /** Max ratio of reported to actual traction. 1 = honest. */
  inflation: number;
  notes: string[];
}

const FILLER = /\b(synergy|leverage|paradigm|revolutionary|world-class|best-in-class|seamless|cutting-edge)\b/gi;

export function createDeck(founder: FounderProfile): Deck {
  const slides = {} as Record<SlideKind, Slide>;
  for (const kind of SLIDE_ORDER) slides[kind] = { kind, body: '' };
  slides.title.body = founder.oneLiner;
  slides.team.body = `${founder.name}, ${founder.archetype.toLowerCase()}. ${founder.background}`;
  return {
    companyName: founder.startupName,
    tagline: founder.oneLiner,
    slides,
    tam: 5_000_000_000,
    reported: { mrr: 0, users: 0, growth: 0 },
    ask: 750_000,
    version: 1,
  };
}

export function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function countBuzzwords(text: string, buzzwords: readonly string[]): number {
  const lower = text.toLowerCase();
  let count = 0;
  for (const word of buzzwords) {
    let from = 0;
    const needle = word.toLowerCase();
    for (;;) {
      const at = lower.indexOf(needle, from);
      if (at < 0) break;
      count++;
      from = at + needle.length;
    }
  }
  return count;
}

/**
 * Ratio of what the deck claims to what is true. Small offsets keep
 * zero-revenue companies from dividing by zero while still punishing
 * "we have $40k MRR" when the real number is $0.
 */
export function computeInflation(reported: Metrics, actual: Metrics): number {
  const mrrRatio = (reported.mrr + 500) / (actual.mrr + 500);
  const userRatio = (reported.users + 50) / (actual.users + 50);
  const growthRatio = 1 + Math.max(0, reported.growth - actual.growth) * 4;
  return Math.max(1, mrrRatio, userRatio, growthRatio);
}

/** The range of check sizes that reads as "normal" for each stage. */
export const ASK_RANGES: Partial<Record<Stage, [number, number]>> = {
  preSeed: [250_000, 1_500_000],
  seed: [1_000_000, 5_000_000],
  seriesA: [8_000_000, 25_000_000],
  seriesB: [25_000_000, 80_000_000],
  growth: [60_000_000, 300_000_000],
};

export function scoreDeck(deck: Deck, actual: Metrics, era: Era, targetStage: Stage): DeckScore {
  const notes: string[] = [];
  const narrativeKinds: SlideKind[] = ['problem', 'solution', 'whyNow', 'product', 'businessModel', 'team'];

  // Story: does each narrative slide say something?
  let story = 0;
  for (const kind of narrativeKinds) {
    const words = wordCount(deck.slides[kind].body);
    if (words >= 12) story += 100 / narrativeKinds.length;
    else if (words >= 5) story += 50 / narrativeKinds.length;
    else notes.push(`${SLIDE_META[kind].label} slide is nearly empty.`);
  }

  // Clarity: short slides, short tagline, little filler.
  let clarity = 100;
  const taglineWords = wordCount(deck.tagline);
  if (taglineWords === 0) {
    clarity -= 25;
    notes.push('No tagline. Partners decide in the first ten seconds.');
  } else if (taglineWords > 12) {
    clarity -= 15;
    notes.push('Tagline runs long. If it does not fit on a hoodie, cut it.');
  }
  let filler = 0;
  for (const kind of SLIDE_ORDER) {
    const body = deck.slides[kind].body;
    const words = wordCount(body);
    if (words > 80) {
      clarity -= 8;
      notes.push(`${SLIDE_META[kind].label} slide is a wall of text.`);
    }
    filler += (body.match(FILLER) ?? []).length;
  }
  if (filler > 2) {
    clarity -= Math.min(30, filler * 5);
    notes.push(`Filler words detected (${filler}). "Synergy" is not a feature.`);
  }
  clarity = clamp(clarity, 0, 100);

  // Buzz: era buzzwords have a sweet spot.
  const allText = [deck.tagline, ...SLIDE_ORDER.map((k) => deck.slides[k].body)].join(' ');
  const buzzCount = countBuzzwords(allText, era.buzzwords);
  let buzz: number;
  if (buzzCount === 0) {
    buzz = 35;
    notes.push(`Zero ${era.name.replace(/^The /, '')} buzzwords. Investors may not realize you are fundable.`);
  } else if (buzzCount <= 6) {
    buzz = 60 + buzzCount * 6;
  } else {
    buzz = clamp(96 - (buzzCount - 6) * 9, 10, 96);
    notes.push('Buzzword soup. Even this partner noticed.');
  }

  // Market: plausible TAMs score best.
  let market: number;
  const tam = deck.tam;
  if (tam < 100_000_000) {
    market = 30;
    notes.push('Market looks small. Venture needs venture-sized outcomes.');
  } else if (tam <= 100_000_000_000) {
    market = 70 + 30 * clamp(Math.log10(tam / 1e8) / 3, 0, 1);
  } else if (tam <= 1_000_000_000_000) {
    market = 70;
    notes.push('TAM is enormous. Bold. Possibly fictional.');
  } else {
    market = 25;
    notes.push('Your TAM is larger than the world economy slide you borrowed it from.');
  }
  if (wordCount(deck.slides.market.body) < 5) market -= 15;
  market = clamp(market, 0, 100);

  // Traction: judged on what is reported. That is the whole problem.
  const r = deck.reported;
  const traction = clamp(
    Math.log10(r.mrr + 1) * 14 + Math.log10(r.users + 1) * 6 + clamp(r.growth, 0, 1) * 60,
    0,
    100,
  );
  if (r.mrr === 0 && r.users === 0) notes.push('No traction yet. Pre-seed investors bet on founders; later ones bet on numbers.');

  // Ask: in-range for the stage reads as competent.
  let ask = 70;
  const range = ASK_RANGES[targetStage];
  if (range) {
    const [lo, hi] = range;
    if (deck.ask >= lo && deck.ask <= hi) ask = 100;
    else if (deck.ask < lo) {
      ask = 60;
      notes.push('Ask is small for this stage. Investors wonder what you know that they do not.');
    } else {
      ask = clamp(100 - (deck.ask / hi - 1) * 60, 15, 90);
      notes.push('Ask is large for this stage. Bold, or delusional.');
    }
  }

  const inflation = computeInflation(r, actual);
  if (inflation > 1.05) notes.push('Traction slide does not match your dashboard. Someone will notice. Eventually.');

  const components = {
    story: Math.round(story),
    clarity: Math.round(clarity),
    buzz: Math.round(buzz),
    market: Math.round(market),
    traction: Math.round(traction),
    ask: Math.round(ask),
  };
  const tractionWeight = targetStage === 'preSeed' || targetStage === 'idea' ? 0.1 : 0.3;
  const rest = 1 - tractionWeight;
  const total =
    tractionWeight * components.traction +
    rest *
      (0.32 * components.story +
        0.2 * components.clarity +
        0.14 * components.buzz +
        0.2 * components.market +
        0.14 * components.ask);

  return { total: Math.round(clamp(total, 0, 100)), components, inflation, notes };
}

/** AI founders do not type slides; their deck quality comes from their stats. */
export function npcDeckScore(founder: FounderProfile, tractionBoost: number): number {
  const s = founder.stats;
  const base = 0.35 * s.charisma + 0.25 * s.hustle + 0.2 * s.tech + 0.2 * s.network;
  return clamp(base * 0.85 + tractionBoost, 0, 100);
}
