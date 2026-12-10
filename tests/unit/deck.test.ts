import { describe, expect, it } from 'vitest';
import { ERAS } from '../../src/sim/eras';
import { getFounder } from '../../src/sim/founders';
import { computeInflation, countBuzzwords, createDeck, scoreDeck, wordCount } from '../../src/sim/deck';

const era = ERAS.aiRush;
const zero = { mrr: 0, users: 0, growth: 0 };

function filledDeck() {
  const deck = createDeck(getFounder('priya'));
  deck.slides.problem.body = 'Product teams waste two days every sprint rewriting roadmaps that went stale the moment they were shared with the company.';
  deck.slides.solution.body = 'Roadmapr connects to your issue tracker and rewrites the roadmap automatically whenever scope, staffing or dates change.';
  deck.slides.whyNow.body = 'Agentic AI can finally read tickets and planning docs reliably enough to keep a living roadmap honest without manual edits.';
  deck.slides.market.body = 'There are about four million product managers worldwide and every one of them owns at least one roadmap.';
  deck.slides.product.body = 'A web app with a timeline view, change alerts, and a copilot that answers when-will-it-ship questions for executives.';
  deck.slides.businessModel.body = 'Per-seat SaaS at forty dollars a month, sold bottom-up to product teams and expanded to whole engineering orgs.';
  deck.slides.team.body = 'Priya spent six years shipping roadmaps at a giant tech company and has lived through four reorganizations of the same team.';
  return deck;
}

describe('deck scoring', () => {
  it('counts words and buzzwords', () => {
    expect(wordCount('  one two   three ')).toBe(3);
    expect(wordCount('')).toBe(0);
    expect(countBuzzwords('An agentic, AI-native copilot. Very agentic.', era.buzzwords)).toBe(4);
  });

  it('an empty deck scores worse than a filled one', () => {
    const empty = createDeck(getFounder('priya'));
    const a = scoreDeck(empty, zero, era, 'preSeed');
    const b = scoreDeck(filledDeck(), zero, era, 'preSeed');
    expect(b.total).toBeGreaterThan(a.total + 15);
    expect(a.notes.some((n) => n.includes('nearly empty'))).toBe(true);
  });

  it('flags absurd TAMs and buzzword soup', () => {
    const deck = filledDeck();
    deck.tam = 5e13;
    deck.slides.product.body += ' agentic agentic agentic agentic agentic agentic agentic agentic agentic';
    const s = scoreDeck(deck, zero, era, 'preSeed');
    expect(s.notes.some((n) => n.includes('larger than the world economy'))).toBe(true);
    expect(s.notes.some((n) => n.includes('Buzzword soup'))).toBe(true);
  });

  it('flags asks that do not fit the stage', () => {
    const deck = filledDeck();
    deck.ask = 50_000_000;
    const s = scoreDeck(deck, zero, era, 'preSeed');
    expect(s.components.ask).toBeLessThan(60);
  });

  it('inflation is 1 for honest numbers and grows with lies', () => {
    const actual = { mrr: 10_000, users: 500, growth: 0.1 };
    expect(computeInflation(actual, actual)).toBe(1);
    expect(computeInflation({ ...actual, mrr: 30_000 }, actual)).toBeGreaterThan(2.5);
    expect(computeInflation({ mrr: 40_000, users: 0, growth: 0 }, zero)).toBeGreaterThan(50);
    expect(computeInflation({ ...actual, growth: 0.4 }, actual)).toBeGreaterThan(2);
  });

  it('inflated traction raises the traction score and the inflation warning', () => {
    const deck = filledDeck();
    const honest = scoreDeck(deck, zero, era, 'seed');
    deck.reported = { mrr: 50_000, users: 4_000, growth: 0.3 };
    const lying = scoreDeck(deck, zero, era, 'seed');
    expect(lying.components.traction).toBeGreaterThan(honest.components.traction);
    expect(lying.total).toBeGreaterThan(honest.total);
    expect(lying.inflation).toBeGreaterThan(1.05);
    expect(lying.notes.some((n) => n.includes('does not match your dashboard'))).toBe(true);
  });
});
