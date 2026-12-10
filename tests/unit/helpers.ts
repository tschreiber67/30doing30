import type { SessionConfig } from '../../src/core/types';
import { Simulation } from '../../src/sim/simulation';

export function config(overrides: Partial<SessionConfig> = {}): SessionConfig {
  return {
    seed: 'test-seed',
    era: 'aiRush',
    difficulty: 'normal',
    temptation: 'normal',
    founderId: 'priya',
    graphics: 'low',
    playIntro: false,
    ...overrides,
  };
}

export function newSim(overrides: Partial<SessionConfig> = {}): Simulation {
  return Simulation.create(config(overrides));
}

/** Spend all focus on building, then end the month, n times. */
export function runMonths(sim: Simulation, n: number): void {
  for (let i = 0; i < n; i++) {
    while (!sim.over && sim.focus > 0 && sim.actBuild().ok) {
      // keep building
    }
    sim.endMonth();
  }
}
