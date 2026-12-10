import { describe, expect, it } from 'vitest';
import { FOUNDERS } from '../../src/sim/founders';
import { EPILOGUE_MONTH, Simulation } from '../../src/sim/simulation';
import { MemoryStore, deleteSave, loadGame, peekSave, saveGame } from '../../src/core/save';
import { newSim, runMonths } from './helpers';

describe('simulation', () => {
  it('creates 30 companies and a welcome inbox', () => {
    const sim = newSim();
    expect(sim.companies.size).toBe(30);
    expect(sim.player.founderId).toBe('priya');
    expect(sim.inbox.length).toBeGreaterThan(1);
    expect(sim.inbox.some((m) => m.subject.startsWith('Welcome'))).toBe(true);
    expect(sim.focus).toBe(sim.focusPerMonth());
  });

  it('is deterministic for the same seed and actions', () => {
    const a = newSim({ seed: 'same' });
    const b = newSim({ seed: 'same' });
    runMonths(a, 18);
    runMonths(b, 18);
    expect(a.snapshot().companies).toEqual(b.snapshot().companies);
    expect(a.news.map((n) => n.headline)).toEqual(b.news.map((n) => n.headline));
  });

  it('different seeds produce different worlds', () => {
    const a = newSim({ seed: 'one' });
    const b = newSim({ seed: 'two' });
    runMonths(a, 18);
    runMonths(b, 18);
    expect(a.leaderboard().map((r) => r.founder.id)).not.toEqual(b.leaderboard().map((r) => r.founder.id));
  });

  it('focus is spent by actions and refilled each month', () => {
    const sim = newSim();
    const start = sim.focus;
    expect(sim.actBuild().ok).toBe(true);
    expect(sim.focus).toBe(start - 1);
    while (sim.actGrow().ok) {
      // drain
    }
    expect(sim.focus).toBe(0);
    expect(sim.actBuild().ok).toBe(false);
    sim.endMonth();
    expect(sim.focus).toBe(start);
    expect(sim.month).toBe(1);
  });

  it('cannot hire before raising', () => {
    expect(newSim().actHire().ok).toBe(false);
  });

  it('pitching costs focus and gives a definite outcome', () => {
    const sim = newSim();
    const focus = sim.focus;
    const result = sim.pitchInvestor('rays-syndicate');
    expect(['termSheet', 'pass', 'caught']).toContain(result.outcome);
    expect(sim.focus).toBe(focus - 2);
    expect(sim.pitchInvestor('rays-syndicate').outcome).toBe('cooldown');
    expect(sim.pitchInvestor('ampersand').outcome).toBe('wrongStage');
  });

  it('a signed term sheet moves the player up the ladder', () => {
    const sim = newSim({ founderId: 'chase', era: 'zirp' });
    let signed = false;
    for (let m = 0; m < 12 && !signed; m++) {
      for (const inv of sim.availableInvestors()) {
        if (sim.focus < 2) break;
        const r = sim.pitchInvestor(inv.id);
        if (r.termSheet) {
          expect(sim.acceptTermSheet(r.termSheet.id).ok).toBe(true);
          signed = true;
          break;
        }
      }
      sim.endMonth();
    }
    expect(signed).toBe(true);
    expect(sim.player.stage).not.toBe('idea');
    expect(sim.player.founderOwnership).toBeLessThan(1);
  });

  it('accepting a scheme inflates the deck and leaves a trail over time', () => {
    const sim = newSim();
    expect(sim.acceptScheme('fakeWaitlist').ok).toBe(true);
    expect(sim.deck.reported.users).toBeGreaterThan(sim.player.actual.users);
    expect(sim.deckInflation()).toBeGreaterThan(1.05);
    runMonths(sim, 3);
    expect(sim.player.exposure.evidence).toBeGreaterThan(0);
    expect(sim.stopScheme('fakeWaitlist').ok).toBe(true);
    expect(sim.player.activeSchemes).toHaveLength(0);
  });

  it('the world keeps turning after the player is out (spectator mode)', () => {
    const sim = newSim({ difficulty: 'hard' });
    let guard = 0;
    while (!sim.over && guard++ < 60) sim.endMonth(); // never build, never raise: dies
    expect(sim.over).toBe(true);
    expect(sim.player.stage).toBe('dead');
    const month = sim.month;
    const snapshotBefore = JSON.stringify([...sim.companies.values()].filter((c) => c.founderId !== 'priya'));
    sim.endMonth();
    expect(sim.month).toBe(month + 1);
    expect(JSON.stringify([...sim.companies.values()].filter((c) => c.founderId !== 'priya'))).not.toBe(snapshotBefore);
  });

  it('three years in, the class has winners, losers and at least one scandal across seeds', () => {
    let funded = 0;
    let dead = 0;
    let scandal = 0;
    for (let s = 0; s < 6; s++) {
      const sim = newSim({ seed: `class-${s}` });
      runMonths(sim, EPILOGUE_MONTH);
      for (const c of sim.companies.values()) {
        if (c.rounds.length > 0) funded++;
        if (c.stage === 'dead') dead++;
        if (c.exposure.level !== 'clean' || c.stage === 'indicted') scandal++;
      }
    }
    expect(funded).toBeGreaterThan(30);
    expect(dead).toBeGreaterThan(0);
    expect(scandal).toBeGreaterThan(0);
  });

  it('all founders are playable', () => {
    for (const f of FOUNDERS) {
      const sim = newSim({ founderId: f.id });
      expect(sim.playerFounder.id).toBe(f.id);
      expect(sim.deck.companyName).toBe(f.startupName);
    }
  });
});

describe('save and load', () => {
  it('round-trips a session exactly', () => {
    const store = new MemoryStore();
    const sim = newSim({ seed: 'save-me' });
    runMonths(sim, 7);
    sim.deck.slides.problem.body = 'A very specific problem.';
    saveGame(store, sim);
    const loaded = loadGame(store)!;
    expect(loaded).not.toBeNull();
    expect(loaded.snapshot()).toEqual(sim.snapshot());
    // And both continue identically.
    runMonths(sim, 5);
    runMonths(loaded, 5);
    expect(loaded.snapshot()).toEqual(sim.snapshot());
  });

  it('peeks, deletes and rejects garbage', () => {
    const store = new MemoryStore();
    expect(peekSave(store)).toBeNull();
    saveGame(store, newSim());
    expect(peekSave(store)?.founderId).toBe('priya');
    deleteSave(store);
    expect(loadGame(store)).toBeNull();
    store.setItem('dream-valley:save:auto', '{not json');
    expect(loadGame(store)).toBeNull();
  });

  it('refuses snapshots from another version', () => {
    const snap = newSim().snapshot();
    expect(() => Simulation.restore({ ...snap, version: 999 })).toThrow();
  });
});
