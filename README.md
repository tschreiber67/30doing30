# 30 Doing 30

*Every founder has a dream. Not every founder makes bail.*

An open-world satire sim about startups. Thirty founders, all under thirty, arrive in Dream Valley, a lookalike of a certain bay-side tech region, with a deck, a dream and a few months of runway. Some build real companies. Most run out of money. A few take the shortcuts the devil offers, and the magazine list that celebrated them becomes Exhibit A.

You pick one of the 30, watch a flyover of the valley, and start the game seated at a laptop in a garage, ready to write your pitch deck.

![status](https://img.shields.io/badge/status-early%20prototype-orange)

## Quick start

```bash
npm install
npm run dev          # http://127.0.0.1:5173
```

Other scripts:

| Command | What it does |
|---|---|
| `npm test` | Unit tests (Vitest), simulation and world math, no browser needed |
| `npm run test:e2e` | End-to-end tests in Chrome via Playwright (starts the dev server) |
| `npm run typecheck` | Strict TypeScript check |
| `npm run build` | Typecheck and production build into `dist/` |
| `npm run serve:dist` | Serve `dist/` with a zero-dependency Node server |
| `npm run sim -- 500 zirp` | Headless balance report: 500 seeded runs in an era |
| `npm run test:targets` | Rate targets (balance outcome bands per era) |
| `npm run test:perf` | Frame-rate target and performance probe in Chrome |
| `npm run roadmap` | Regenerate the milestone tables from docs/ROADMAP.md |

E2E options: `PW_CHANNEL=chrome` uses an installed Chrome instead of Playwright's bundled one, `SCREENSHOTS=1` saves screenshots to `test-results/screens/`, and `PW_GPU=1` uses the real GPU instead of software WebGL.

## How it plays

1. **New session.** Pick an era (The Free Money Years, The AI Gold Rush, The Long Winter), a difficulty, a temptation level and a world seed.
2. **Pick a founder.** Thirty fictional founders, each with stats (Hustle, Charisma, Tech, Ethics, Network), a trait, a startup idea, a look and a hidden susceptibility to temptation.
3. **Flyover.** A scripted camera flight over the valley: the Golden Hour Bridge, Unicorn Tower, Sand Hill Row, the university, The Accelerant, Burn Rate Coffee, the courthouse, and down into your garage.
4. **The laptop.** A small in-game OS:
   - **Deck.** A 10-slide pitch deck editor with a live score from a tired partner. The traction slide shows your real dashboard numbers next to the ones you type.
   - **Inbox.** Investor intros, term sheets, and calls from an Unknown Number.
   - **Sand Hill.** Eleven fictional investors with stages, check sizes, theses and diligence styles from "vibes only" to "forensic".
   - **Dashboard.** Actual vs reported metrics, monthly actions (build, grow, network, hire, let go), and "The Other Books": running schemes, exposure and the option to come clean.
   - **Valley News** and **The List**, the live Dream Valley 30 ranking.
5. **End the month.** All 30 companies advance. The other 29 are run by the same rules you are.
6. **Walk around.** Stand up from the desk and explore on foot. Other founders walk the streets, choosing where to go based on how their companies are doing. Indicted founders wait on the courthouse steps.

### Controls

| Key | Action |
|---|---|
| W A S D | Walk (Shift to sprint) |
| Mouse drag, wheel | Orbit and zoom the camera |
| Q / Z | Rotate the camera |
| E | Interact, open the laptop |
| Space | Stand up from the desk, skip the flyover |
| Esc | Close the laptop or a panel |
| F3 | Performance overlay |

## The temptation system

Ten schemes, from "Round Up the MRR" to "Borrow From the Float". Each one boosts *reported* metrics or investor appeal and leaves *evidence* that never fully goes away. Evidence plus fame becomes *heat*; whistleblowers, journalists, short sellers and a regulator roll against it every month. Exposure climbs from Clean to Whispers, Rumors, Press Inquiry, Exposé and Investigation, and a sustained investigation with enough evidence ends in an indictment. Coming clean cuts the evidence but costs valuation and reputation.

## Targets as tests

The game's core promises are written as tests, so each one passes or fails rather than being a matter of opinion.

**Replay targets** (`npm test`, `tests/unit/replay.test.ts`). A run is fully defined by its seed and the player's action log.

| ID | Target | Status |
|---|---|---|
| R1 | Same seed + same action log reproduces a 36-month run byte for byte | passing |
| R2 | Save mid-run, load, replay the rest of the log: identical to the uninterrupted run | passing |
| R3 | Different seed + same action log produces a different run | passing |

**Rate targets** (`npm run test:targets`, `tests/targets/rates.test.ts`). Outcome rates for the 29 NPC companies after 36 months, over 80 seeded classes per era. The bands live in `src/sim/balance.ts`, and `npm run sim` prints them next to the results.

| Era | Shut down | Exits (acquired or IPO) | Indicted |
|---|---|---|---|
| The AI Gold Rush | 20-30% | 2-5% | 6-10% |
| The Free Money Years | 12-22% | 3-8% | 6-10% |
| The Long Winter | 28-40% | 1-4% | 5-10% |

Status: indicted passes in all three eras. **Shut down and exits fail today**: too few companies die and almost none exit. Milestone M01 makes them pass.

**Frame-rate target** (`npm run test:perf`, `tests/e2e/perf.spec.ts`).

| ID | Target | Status |
|---|---|---|
| F1 | In explore mode the game reaches 80% of the frame rate the same browser gets on an empty WebGL canvas | **failing** (about 40-70% under software WebGL); milestone M02 |

Measuring against the browser's own empty-canvas rate keeps F1 meaningful on any machine, fast or slow.

## Roadmap

This repo is the opening build: session setup, character select, the flyover, the garage laptop and the core simulation. The complete game is planned as **54 milestones in ten phases**. Each milestone ends with something playable or checkable, and the plan for each is revisited based on what the previous milestone turned up.

**Starting scope** (marked *Start*): M01 funding ladder, M04 action log, and M06 memory ledgers and opinion queries. Everything after them is tested through them.

<!-- readme-milestones:start -->
| Phase | Milestones | Count |
|---|---|---|
| 0. Harden the opening | M01-M04 | 4 |
| 1. The Living Valley | M05-M11 | 7 |
| 2. Phone and scenes | M12-M15 | 4 |
| 3. Ego and conduct | M16-M20 | 5 |
| 4. Decks and VC meetings | M21-M27 | 7 |
| 5. Company depth | M28-M31 | 4 |
| 6. The world comes alive | M32-M37 | 6 |
| 7. Consequences and endings | M38-M44 | 7 |
| 8. Player experience | M45-M50 | 6 |
| 9. Release | M51-M54 | 4 |

### Milestones by phase

| Phase | Milestone | Title | Depends on | Start |
|---|---|---|---|---|
| 0. Harden the opening | M01 | Balance: failure and exits | - | Start |
| 0. Harden the opening | M02 | Software rendering performance | - |  |
| 0. Harden the opening | M03 | Saves, slots and settings | - |  |
| 0. Harden the opening | M04 | Debug console and replay | - | Start |
| 1. The Living Valley | M05 | The cast | M03 |  |
| 1. The Living Valley | M06 | Relationships and memories | - | Start |
| 1. The Living Valley | M07 | Headcount becomes people | M05 |  |
| 1. The Living Valley | M08 | The job market | M06, M07 |  |
| 1. The Living Valley | M09 | Secrets that travel | M06, M08 |  |
| 1. The Living Valley | M10 | Valley Graph and gossip feed | M08 |  |
| 1. The Living Valley | M11 | Co-founders | M06, M07 |  |
| 2. Phone and scenes | M12 | The phone | M05 |  |
| 2. Phone and scenes | M13 | Scene system | - |  |
| 2. Phone and scenes | M14 | Interior sets | M13 |  |
| 2. Phone and scenes | M15 | Story threads | M12, M13 |  |
| 3. Ego and conduct | M16 | Ego and Judgment | M07 |  |
| 3. Ego and conduct | M17 | Morale and culture | M07, M16 |  |
| 3. Ego and conduct | M18 | Conduct storylines | M09, M14, M15 |  |
| 3. Ego and conduct | M19 | NPC scandals | M18 |  |
| 3. Ego and conduct | M20 | Lessons | M16 |  |
| 4. Decks and VC meetings | M21 | Premade decks | - |  |
| 4. Decks and VC meetings | M22 | Deck import and export | M21 |  |
| 4. Decks and VC meetings | M23 | PDF deck import (optional) | M22 |  |
| 4. Decks and VC meetings | M24 | Partner engine | M09, M21 |  |
| 4. Decks and VC meetings | M25 | The partner meeting scene | M14, M24 |  |
| 4. Decks and VC meetings | M26 | Follow-ups and diligence | M08, M24 |  |
| 4. Decks and VC meetings | M27 | Term sheet negotiation | M28 |  |
| 5. Company depth | M28 | Cap table | M11 |  |
| 5. Company depth | M29 | Board of directors | M14, M27 |  |
| 5. Company depth | M30 | Competitors and sector mechanics | - |  |
| 5. Company depth | M31 | Market events | - |  |
| 6. The world comes alive | M32 | Event calendar | M06 |  |
| 6. The world comes alive | M33 | Demo Day | M25, M32 |  |
| 6. The world comes alive | M34 | Playable landmarks | M14 |  |
| 6. The world comes alive | M35 | Office progression | M07, M34 |  |
| 6. The world comes alive | M36 | Street conversations | M06 |  |
| 6. The world comes alive | M37 | Weather and seasons | - |  |
| 7. Consequences and endings | M38 | Investigation and trial | M09, M14 |  |
| 7. Consequences and endings | M39 | Second acts | M29 |  |
| 7. Consequences and endings | M40 | Exits | M28, M27 |  |
| 7. Consequences and endings | M41 | Three years later | M08, M38 |  |
| 7. Consequences and endings | M42 | Founder arcs: founders 1-10 | M15, M18 |  |
| 7. Consequences and endings | M43 | Founder arcs: founders 11-20 | M15, M18 |  |
| 7. Consequences and endings | M44 | Founder arcs: founders 21-30 | M15, M18 |  |
| 8. Player experience | M45 | Tutorial | M12 |  |
| 8. Player experience | M46 | Settings and accessibility | M03 |  |
| 8. Player experience | M47 | UI polish | - |  |
| 8. Player experience | M48 | Custom founder | - |  |
| 8. Player experience | M49 | Achievements and run history | M03 |  |
| 8. Player experience | M50 | Audio (optional) | - |  |
| 9. Release | M51 | Final balance and difficulty | - |  |
| 9. Release | M52 | Long-run stability | - |  |
| 9. Release | M53 | Full playthrough tests | M04 |  |
| 9. Release | M54 | Release package | - |  |
<!-- readme-milestones:end -->

Goals, scope, "done when" checks and dependencies for every milestone are in [docs/ROADMAP.md](docs/ROADMAP.md). The same list is in [docs/milestones.csv](docs/milestones.csv) (opens in Excel) and [docs/milestones.json](docs/milestones.json), with a status column. `npm run roadmap` regenerates the tables from ROADMAP.md. Follow the "Depends on" column rather than strict numeric order.

## Project layout

```
src/
  core/    rng, event bus, shared types, save/load
  sim/     the rules: founders, eras, deck scoring, company economics,
           funding, temptation, exposure, NPC brains, news, simulation
  world/   Three.js: renderer tiers, procedural city, garage, characters,
           player controller, NPCs, flyover, world orchestration
  ui/      DOM UI: menus, HUD, laptop OS, deck editor, panels
  game/    input and the top-level game flow
tests/
  unit/    Vitest
  e2e/     Playwright (opening flow + performance probes)
scripts/   balance simulator, static server
docs/      design, architecture and roadmap
```

The simulation never imports the world or the UI, so it runs headless in tests and in `scripts/simulate.ts`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Design constraints

- Runs in the browser as a web app; `npm install` is the only setup.
- Runs on laptops without a dedicated GPU: everything is low-poly boxes built in code, materials are Lambert, characters are merged into 6 draw calls each, and "auto" graphics detects software WebGL and drops to the low tier.
- No art, audio or font files. No network access at runtime.
- Deterministic: a seed fully determines the world for a given sequence of player actions.

## Known gaps

- **Balance.** After 36 months most companies are still alive at Seed or Series A. Too few shut down, and growth rounds, IPOs and acquisitions almost never happen. `npm run sim` shows the distribution per era.
- **Software rendering performance.** On a real GPU the game runs at the display refresh rate. Under software WebGL it is bounded by how fast the browser can present any canvas at all; `npm run test:perf` compares the game with the empty-canvas rate (target F1).
- **Landmarks are information panels for now.** Pitch meetings, demo day and the courtroom happen in menus, not in the world.
- **No audio.**

## Sample data only

Every person in the game is sample data, and there is no real user data anywhere in the repo.

- **People** come from a seeded sample-name generator (`src/core/sampleNames.ts`): an ordinary given name plus a surname built from startup jargon, such as "Chase Scaleberg" or "Priyanka Pivotwell". No realistic full names. Any future cast members must use the same generator.
- **No contact details**: no emails, phone numbers, street addresses or ID numbers. In-game messages come from roles ("Your Bank", "Unknown Number") or sample people.
- **Saves** stay in the browser's localStorage and contain only game state.
- `tests/unit/sampleData.test.ts` enforces this. It fails if a founder or investor partner is not a generated sample name, or if anything resembling an email, phone number, SSN or street address appears in the source tree.

Companies, investors and places are fictional too. Resemblances to real archetypes are satire.

## License

MIT. See [LICENSE](LICENSE).
