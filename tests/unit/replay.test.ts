import { describe, expect, it } from 'vitest';
import { MemoryStore, loadGame, saveGame } from '../../src/core/save';
import { INVESTORS } from '../../src/sim/funding';
import { EPILOGUE_MONTH, Simulation } from '../../src/sim/simulation';
import { nextStage } from '../../src/sim/company';
import { config } from './helpers';

/**
 * Replay targets (see README, "Targets as tests"). A run is fully defined
 * by its seed plus the player's action log: replaying the log must
 * reproduce the run exactly, including across save and load.
 */

type Action =
  | { t: 'build' }
  | { t: 'grow' }
  | { t: 'network' }
  | { t: 'hire' }
  | { t: 'pitch'; id: string }
  | { t: 'sign'; id: string }
  | { t: 'scheme'; id: string }
  | { t: 'end' };

function apply(sim: Simulation, a: Action): void {
  switch (a.t) {
    case 'build': sim.actBuild(); break;
    case 'grow': sim.actGrow(); break;
    case 'network': sim.actNetwork(); break;
    case 'hire': sim.actHire(); break;
    case 'pitch': sim.pitchInvestor(a.id); break;
    case 'sign': sim.acceptTermSheet(a.id); break;
    case 'scheme': sim.acceptScheme(a.id); break;
    case 'end': sim.endMonth(); break;
  }
}

/** A scripted player that uses every kind of action, recording what it does. */
function playAndRecord(sim: Simulation, months: number): Action[] {
  const log: Action[] = [];
  const act = (a: Action): void => {
    log.push(a);
    apply(sim, a);
  };
  for (let m = 0; m < months; m++) {
    const sheet = sim.termSheets.find((t) => t.stage === nextStage(sim.player.stage));
    if (sheet) act({ t: 'sign', id: sheet.id });
    const offer = sim.inbox.find((msg) => msg.kind === 'temptation' && !msg.resolved && msg.ref);
    if (offer && m % 2 === 0) act({ t: 'scheme', id: offer.ref! });
    if (m % 3 === 0) {
      const next = nextStage(sim.player.stage);
      const target = next && INVESTORS.find((i) => i.stages.includes(next));
      if (target) act({ t: 'pitch', id: target.id });
    }
    if (m % 4 === 1) act({ t: 'hire' });
    if (m % 5 === 2) act({ t: 'network' });
    for (let guard = 0; !sim.over && sim.focus > 0 && guard < 20; guard++) act(m % 2 ? { t: 'grow' } : { t: 'build' });
    act({ t: 'end' });
  }
  return log;
}

const fingerprint = (sim: Simulation): string => JSON.stringify(sim.snapshot());

describe('replay targets', () => {
  it('R1: same seed + same action log reproduces the run byte for byte', () => {
    const original = Simulation.create(config({ seed: 'replay-r1' }));
    const log = playAndRecord(original, EPILOGUE_MONTH);
    expect(log.some((a) => a.t === 'pitch')).toBe(true);

    const replayed = Simulation.create(config({ seed: 'replay-r1' }));
    for (const a of log) apply(replayed, a);
    expect(fingerprint(replayed)).toBe(fingerprint(original));
  });

  it('R2: saving mid-run, loading and replaying the rest matches the uninterrupted run', () => {
    const full = Simulation.create(config({ seed: 'replay-r2' }));
    const log = playAndRecord(full, 24);
    const half = log.findIndex((_, i) => log.slice(0, i + 1).filter((a) => a.t === 'end').length === 12);

    const first = Simulation.create(config({ seed: 'replay-r2' }));
    for (const a of log.slice(0, half + 1)) apply(first, a);
    const store = new MemoryStore();
    saveGame(store, first);
    const resumed = loadGame(store)!;
    for (const a of log.slice(half + 1)) apply(resumed, a);
    expect(fingerprint(resumed)).toBe(fingerprint(full));
  });

  it('R3: a different seed with the same action log produces a different run', () => {
    const a = Simulation.create(config({ seed: 'replay-r3-a' }));
    const log = playAndRecord(a, 18);
    const b = Simulation.create(config({ seed: 'replay-r3-b' }));
    for (const act of log) apply(b, act);
    expect(fingerprint(b)).not.toBe(fingerprint(a));
  });
});
