import { Rng } from './rng';

/**
 * Sample-name generator. Every person in Dream Valley is sample data.
 *
 * Names pair an ordinary given name with a generated surname built from
 * startup jargon (Hype + worth = "Hypeworth"). That keeps characters
 * readable while making it obvious that no name refers to a real person:
 * no realistic full names, emails, phone numbers or addresses are stored
 * anywhere in the game. `isSampleName` lets tests prove it.
 */

export const SURNAME_STEMS = [
  'Hype', 'Pivot', 'Burn', 'Seed', 'Stack', 'Scale', 'Churn', 'Vest',
  'Ramen', 'Blitz', 'Moat', 'Synergy', 'Vapor', 'Runway', 'Unicorn', 'Moonshot',
  'Growth', 'Exit', 'Equity', 'Hustle', 'Rocket', 'Deck', 'Pump', 'Disrupt',
] as const;

export const SURNAME_SUFFIXES = [
  'worth', 'well', 'ford', 'berg', 'ton', 'field', 'stein', 'wood', 'more', 'shire', 'croft', 'by',
] as const;

/** Compounds that happen to be real surnames; the generator never produces them. */
const BLOCKED = new Set(['Burnwood', 'Burnby', 'Stackwood', 'Seedwell']);

/** Ordinary given names for generated cast members. Given names alone identify no one. */
export const SAMPLE_GIVEN_NAMES = [
  'Alex', 'Ari', 'Bea', 'Cam', 'Dana', 'Dev', 'Eli', 'Emi', 'Finn', 'Gia', 'Hal', 'Ivy',
  'Jai', 'Jo', 'Kai', 'Lena', 'Leo', 'Mara', 'Milo', 'Nia', 'Oli', 'Pax', 'Quinn', 'Rae',
  'Remy', 'Sasha', 'Tae', 'Uma', 'Vic', 'Wren', 'Xan', 'Yara', 'Zed', 'Ada', 'Bo', 'Cleo',
] as const;

/** Name decorations that may surround a sample name: "Dr. Ada Hypeworth III". */
const TITLES = new Set(['Dr.', 'Prof.']);
const POSTFIXES = new Set(['Jr.', 'II', 'III', 'IV']);

export function isSampleSurname(surname: string): boolean {
  if (BLOCKED.has(surname)) return false;
  const stem = SURNAME_STEMS.find((s) => surname.startsWith(s));
  return stem !== undefined && (SURNAME_SUFFIXES as readonly string[]).includes(surname.slice(stem.length));
}

/** True when the last real token of a full name is a generated sample surname. */
export function isSampleName(fullName: string): boolean {
  const parts = fullName.split(/\s+/).filter((p) => !TITLES.has(p) && !POSTFIXES.has(p));
  return parts.length >= 2 && isSampleSurname(parts[parts.length - 1]);
}

/** Hands out unique sample names from a seeded stream. */
export class SampleNamer {
  private readonly rng: Rng;
  private readonly used = new Set<string>();

  constructor(seed: string, reserved: Iterable<string> = []) {
    this.rng = new Rng(seed);
    for (const s of reserved) this.used.add(s);
  }

  surname(): string {
    const capacity = SURNAME_STEMS.length * SURNAME_SUFFIXES.length - BLOCKED.size;
    if (this.used.size >= capacity) throw new Error('Sample surname space exhausted');
    for (;;) {
      const s = this.rng.pick(SURNAME_STEMS) + this.rng.pick(SURNAME_SUFFIXES);
      if (!BLOCKED.has(s) && !this.used.has(s)) {
        this.used.add(s);
        return s;
      }
    }
  }

  /** A full sample name; picks a given name too when none is supplied. */
  full(given?: string): string {
    return `${given ?? this.rng.pick(SAMPLE_GIVEN_NAMES)} ${this.surname()}`;
  }

  /** Surnames handed out so far, to keep another namer from reusing them. */
  usedSurnames(): ReadonlySet<string> {
    return this.used;
  }
}
