/**
 * Headless balance report. Plays many seeded classes with the player's
 * company on autopilot and prints how the Dream Valley class turns out
 * after three years, next to the rate targets.
 *
 *   npm run sim                 # 200 runs, AI Gold Rush era
 *   npm run sim -- 500 zirp     # 500 runs, Free Money Years
 */
import type { EraId, Stage } from '../src/core/types';
import { RATE_TARGETS, runBalance } from '../src/sim/balance';
import { EPILOGUE_MONTH } from '../src/sim/simulation';

const runs = Number(process.argv[2] ?? 200);
const era = (process.argv[3] ?? 'aiRush') as EraId;
const started = Date.now();
const report = runBalance(runs, era);

console.log(`\nDream Valley balance report: ${runs} runs, era=${era}, ${EPILOGUE_MONTH} months each`);
console.log(`(${report.companies} NPC companies, ${((Date.now() - started) / 1000).toFixed(1)}s)\n`);
const order: Stage[] = ['dead', 'idea', 'preSeed', 'seed', 'seriesA', 'seriesB', 'growth', 'unicorn', 'acquired', 'ipo', 'indicted'];
for (const stage of order) {
  const pct = 100 * (report.stages[stage] ?? 0);
  const n = Math.round((report.stages[stage] ?? 0) * report.companies);
  console.log(`${stage.padEnd(10)} ${String(n).padStart(6)}  ${pct.toFixed(1).padStart(5)}%  ${'#'.repeat(Math.round(pct / 2))}`);
}

console.log('\nRate targets:');
for (const [key, [lo, hi]] of Object.entries(RATE_TARGETS[era])) {
  const pct = 100 * report.rates[key as keyof typeof report.rates];
  const ok = pct >= lo && pct <= hi;
  console.log(`  ${key.padEnd(9)} ${pct.toFixed(1).padStart(5)}%  target ${lo}-${hi}%  ${ok ? 'PASS' : 'MISS'}`);
}

const schemerPct = (100 * report.schemers) / report.companies;
console.log(`\nSchemed at some point: ${schemerPct.toFixed(1)}%`);
console.log(`Of those, indicted:    ${report.schemers ? ((100 * report.schemersIndicted) / report.schemers).toFixed(1) : '0'}%`);
console.log(`Honest unicorns/IPOs:  ${report.honestUnicorns}`);
