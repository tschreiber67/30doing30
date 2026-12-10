import type { CompanyState, FounderProfile, NewsItem, Stage } from '../core/types';
import { STAGE_LABELS, SECTOR_LABELS } from '../core/types';
import { Rng } from '../core/rng';
import { fmtMoney, getInvestor } from './funding';

/**
 * Valley News: the headline generator. The tone is the trade press on a
 * slow day: breathless about rounds, quiet about shutdowns, gleeful about
 * scandals.
 */

const RAISE_TEMPLATES = [
  '{company} raises ${amount} {stage} to build "{oneLiner}"',
  '{founder}, {age}, closes ${amount} {stage} led by {firm}',
  'Exclusive: {firm} bets ${amount} on {company}',
  '{company} is the hottest {sector} deal of the month at ${valuation}',
  'Why {firm} thinks {company} is the next big thing (${amount} {stage})',
];

const DEATH_TEMPLATES = [
  '{company} shuts down: "We are proud of what we built"',
  '{founder} announces {company} is "exploring strategic alternatives"',
  '{company} winds down after {months} months, returns remaining capital (there is none)',
];

const SCANDAL_TEMPLATES: Record<string, string[]> = {
  whistleblower: ['Ex-employees allege {company} numbers were "aspirational"', 'Inside {company}: the thread everyone is screenshotting'],
  journalist: ['Questions mount over {company} revenue claims', '{company} declines to comment on key metrics'],
  shortSeller: ['Short seller targets {company}: "a house of slides"', '{company} shares... wait, it is private. Investors are nervous anyway'],
  regulator: ['Regulators open inquiry into {company}', 'Valley Securities Commission subpoenas {company}'],
  indictment: [
    '{founder}, former Dream Valley 30 honoree, indicted',
    'From magazine cover to courtroom: the {company} story',
  ],
};

const FLAVOR = [
  'Rents in Dream Valley up 4% as three more "AI houses" open',
  'Survey: 62% of founders say they are "basically profitable"',
  'Burn Rate Coffee introduces a $14 oat latte "for runway-conscious founders"',
  'Local VC launches podcast about launching podcasts',
  'The 404 freeway closes for a robotaxi parade',
  'Accelerant demo day sells out; attendees report "vibes were immaculate"',
  'Dream Valley University adds a minor in Pitch Deck Studies',
  'Study finds founders mention "first principles" 11 times per hour',
  'Sand Hill Row parking lot now accepts payment in equity',
];

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? key);
}

function vars(company: CompanyState, founder: FounderProfile): Record<string, string> {
  return {
    company: company.name,
    founder: founder.name,
    age: String(founder.age),
    sector: SECTOR_LABELS[company.sector],
    oneLiner: founder.oneLiner.replace(/\.$/, ''),
    months: String(company.monthsAlive),
    valuation: fmtMoney(company.valuation),
  };
}

export function raiseHeadline(
  rng: Rng,
  company: CompanyState,
  founder: FounderProfile,
  amount: number,
  stage: Stage,
  investorId: string,
  month: number,
): NewsItem {
  const v = { ...vars(company, founder), amount: fmtMoney(amount), stage: STAGE_LABELS[stage], firm: getInvestor(investorId).firm };
  return { month, founderId: founder.id, tone: 'good', headline: fill(rng.pick(RAISE_TEMPLATES), v) };
}

export function deathHeadline(rng: Rng, company: CompanyState, founder: FounderProfile, month: number): NewsItem {
  return { month, founderId: founder.id, tone: 'bad', headline: fill(rng.pick(DEATH_TEMPLATES), vars(company, founder)) };
}

export function scandalHeadline(
  rng: Rng,
  kind: string,
  company: CompanyState,
  founder: FounderProfile,
  month: number,
): NewsItem | null {
  const templates = SCANDAL_TEMPLATES[kind];
  if (!templates) return null;
  return { month, founderId: founder.id, tone: 'scandal', headline: fill(rng.pick(templates), vars(company, founder)) };
}

export function milestoneHeadline(text: string, founderId: string, month: number): NewsItem {
  return { month, founderId, tone: 'good', headline: text };
}

export function flavorHeadline(rng: Rng, month: number): NewsItem {
  return { month, founderId: null, tone: 'neutral', headline: rng.pick(FLAVOR) };
}
