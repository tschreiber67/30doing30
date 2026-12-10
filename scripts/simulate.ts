/**
 * Headless balance runner. Plays many seeded sessions with the player's
 * company on autopilot (the same AI the NPCs use) and prints how the
 * Dream Valley class turns out after three years.
 *
 *   npm run sim                 # 200 runs, AI Gold Rush era
 *   npm run sim -- 500 zirp     # 500 runs, Free Money Years
 */
import type { EraId, Stage } from '../src/core/types';
import { FOUNDERS } from '../src/sim/founders';
import { EPILOGUE_MONTH, Simulation } from '../src/sim/simulation';

const runs = Number(process.argv[2] ?? 200);
const era = (process.argv[3] ?? 'aiRush') as EraId;

const outcomes: Record<string, number> = {};
let totalSchemers = 0;
let schemersIndicted = 0;
let honestUnicorns = 0;
const started = Date.now();

for (let i = 0; i < runs; i++) {
  // Pick a player founder who is never driven by the player; all 30 act as NPCs
  // except the "player" slot, which simply idles with build effort.
  const sim = Simulation.create({
    seed: `balance-${i}`,
    era,
    difficulty: 'normal',
    temptation: 'normal',
    founderId: FOUNDERS[i % FOUNDERS.length].id,
    graphics: 'low',
    playIntro: false,
  });
  for (let m = 0; m < EPILOGUE_MONTH; m++) {
    while (!sim.over && sim.focus > 0 && sim.actBuild().ok) {
      /* autopilot: just build */
    }
    sim.endMonth();
  }
  for (const company of sim.companies.values()) {
    if (company.founderId === sim.config.founderId) continue;
    const bucket: Stage = company.stage;
    outcomes[bucket] = (outcomes[bucket] ?? 0) + 1;
    const schemed = company.exposure.evidence > 3;
    if (schemed) totalSchemers++;
    if (schemed && company.stage === 'indicted') schemersIndicted++;
    if (!schemed && (company.stage === 'unicorn' || company.stage === 'ipo')) honestUnicorns++;
  }
}

const npcTotal = runs * (FOUNDERS.length - 1);
console.log(`\nDream Valley balance report: ${runs} runs, era=${era}, ${EPILOGUE_MONTH} months each`);
console.log(`(${npcTotal} NPC companies, ${((Date.now() - started) / 1000).toFixed(1)}s)\n`);
const order: Stage[] = ['dead', 'idea', 'preSeed', 'seed', 'seriesA', 'seriesB', 'growth', 'unicorn', 'acquired', 'ipo', 'indicted'];
for (const stage of order) {
  const n = outcomes[stage] ?? 0;
  const pct = (100 * n) / npcTotal;
  console.log(`${stage.padEnd(10)} ${String(n).padStart(6)}  ${pct.toFixed(1).padStart(5)}%  ${'#'.repeat(Math.round(pct / 2))}`);
}
console.log(`\nSchemed at some point: ${((100 * totalSchemers) / npcTotal).toFixed(1)}%`);
console.log(`Of those, indicted:    ${totalSchemers ? ((100 * schemersIndicted) / totalSchemers).toFixed(1) : '0'}%`);
console.log(`Honest unicorns/IPOs:  ${honestUnicorns}`);
