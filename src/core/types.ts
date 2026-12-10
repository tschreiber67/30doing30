/**
 * Shared domain types. Kept free of any rendering or DOM concerns so the
 * simulation can run headless in tests and in scripts/simulate.ts.
 */

export type StatKey = 'hustle' | 'charisma' | 'tech' | 'ethics' | 'network';
export type Stats = Record<StatKey, number>;
export const STAT_KEYS: readonly StatKey[] = ['hustle', 'charisma', 'tech', 'ethics', 'network'];

export type Sector =
  | 'ai'
  | 'fintech'
  | 'saas'
  | 'consumer'
  | 'climate'
  | 'hardware'
  | 'crypto'
  | 'creator'
  | 'devtools'
  | 'proptech';

export const SECTOR_LABELS: Record<Sector, string> = {
  ai: 'AI',
  fintech: 'Fintech',
  saas: 'B2B SaaS',
  consumer: 'Consumer',
  climate: 'Climate',
  hardware: 'Hardware',
  crypto: 'Crypto',
  creator: 'Creator Economy',
  devtools: 'Dev Tools',
  proptech: 'Proptech',
};

export type TraitId =
  | 'realityDistortion'
  | 'shipIt'
  | 'connected'
  | 'frugal'
  | 'visionary'
  | 'grinder'
  | 'hypeMachine'
  | 'straightShooter'
  | 'technicalWizard'
  | 'serialFounder'
  | 'nepoBaby'
  | 'contrarian';

export type HairStyle = 'short' | 'long' | 'bun' | 'bald' | 'curly' | 'mohawk' | 'ponytail';
export type Accessory = 'none' | 'vest' | 'glasses' | 'hoodie' | 'beanie' | 'headphones' | 'turtleneck' | 'cap';

export interface Appearance {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  pants: string;
  accessory: Accessory;
  /** Height multiplier around 1.0. */
  height: number;
}

export type Pronoun = 'he' | 'she' | 'they';

export interface FounderProfile {
  id: string;
  name: string;
  age: number;
  pronoun: Pronoun;
  hometown: string;
  archetype: string;
  background: string;
  bio: string;
  startupName: string;
  oneLiner: string;
  sector: Sector;
  stats: Stats;
  trait: TraitId;
  /** Hidden 0..1 susceptibility to the devil's offers. Never shown in the UI. */
  temptation: number;
  appearance: Appearance;
  quote: string;
}

export type Stage =
  | 'idea'
  | 'preSeed'
  | 'seed'
  | 'seriesA'
  | 'seriesB'
  | 'growth'
  | 'unicorn'
  | 'acquired'
  | 'ipo'
  | 'dead'
  | 'indicted';

export const FUNDING_LADDER: readonly Stage[] = ['idea', 'preSeed', 'seed', 'seriesA', 'seriesB', 'growth'];

export const STAGE_LABELS: Record<Stage, string> = {
  idea: 'Idea / Deck',
  preSeed: 'Pre-Seed',
  seed: 'Seed',
  seriesA: 'Series A',
  seriesB: 'Series B',
  growth: 'Growth',
  unicorn: 'Unicorn',
  acquired: 'Acquired',
  ipo: 'IPO',
  dead: 'Shut Down',
  indicted: 'Indicted',
};

export function isTerminalStage(stage: Stage): boolean {
  return stage === 'acquired' || stage === 'ipo' || stage === 'dead' || stage === 'indicted';
}

export interface Metrics {
  /** Monthly recurring revenue in dollars. */
  mrr: number;
  users: number;
  /** Month-over-month growth as a fraction (0.15 = 15%). */
  growth: number;
}

export interface RoundRecord {
  stage: Stage;
  amount: number;
  preMoney: number;
  investorId: string;
  month: number;
}

export interface ActiveScheme {
  schemeId: string;
  startedMonth: number;
  /** How hard the scheme is being pushed, 0.5..2. */
  intensity: number;
}

export type ExposureLevel =
  | 'clean'
  | 'whispers'
  | 'rumors'
  | 'inquiry'
  | 'expose'
  | 'investigation'
  | 'indicted';

export interface ExposureState {
  /** Accumulated paper trail, 0..100+. Never decays on its own. */
  evidence: number;
  /** Public attention on the gap between story and reality, 0..100. */
  heat: number;
  level: ExposureLevel;
  /** Months spent at investigation level; indictment follows if it persists. */
  investigationMonths: number;
}

export interface CompanyState {
  founderId: string;
  name: string;
  sector: Sector;
  stage: Stage;
  cash: number;
  headcount: number;
  actual: Metrics;
  reported: Metrics;
  /** 0..100 */
  productQuality: number;
  /** 0..100 team morale; low morale breeds whistleblowers. */
  morale: number;
  /** 0..100 standing with investors and press. */
  reputation: number;
  /** 0..100 how loud the company is in Dream Valley. */
  hype: number;
  valuation: number;
  founderOwnership: number;
  monthsAlive: number;
  rounds: RoundRecord[];
  activeSchemes: ActiveScheme[];
  exposure: ExposureState;
  /** investorId -> months until that investor will take another meeting. */
  investorCooldowns: Record<string, number>;
  /** Month the company reached a terminal stage, if any. */
  endedMonth: number | null;
  /** Short reason string for the end state. */
  endReason: string | null;
}

export type EraId = 'zirp' | 'aiRush' | 'winter';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type TemptationSetting = 'low' | 'normal' | 'high';
export type GraphicsSetting = 'auto' | 'low' | 'medium' | 'high';

export interface SessionConfig {
  seed: string;
  era: EraId;
  difficulty: Difficulty;
  temptation: TemptationSetting;
  founderId: string;
  graphics: GraphicsSetting;
  playIntro: boolean;
}

export interface NewsItem {
  month: number;
  headline: string;
  founderId: string | null;
  tone: 'good' | 'bad' | 'neutral' | 'scandal';
}

export interface InboxMessage {
  id: string;
  month: number;
  from: string;
  subject: string;
  body: string;
  kind: 'investor' | 'temptation' | 'system' | 'press' | 'termSheet';
  read: boolean;
  /** Payload id used by actions (scheme id, investor id, term sheet id). */
  ref?: string;
  resolved?: boolean;
}

export interface TermSheet {
  id: string;
  investorId: string;
  stage: Stage;
  amount: number;
  preMoney: number;
  expiresMonth: number;
}
