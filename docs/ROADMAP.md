# Roadmap

The planned milestones for taking 30 Doing 30 from the opening build to a complete game, grouped into ten phases. Each milestone ends with something playable or checkable. Re-plan each one from what the previous milestone turned up; this roadmap is a direction, not a script.

Order within a phase is a suggestion. **Depends** lists what has to exist first.

## Starting scope

The first milestones to build, because everything after them is tested through them. They are marked **Start** in the table.

- **M01, funding ladder:** down rounds, bridge rounds and exits on the ladder from idea to IPO, tuned until the rate targets pass.
- **M04, action log:** every player action recorded and replayable, in the format the replay targets use.
- **M06, memory ledgers and opinion queries:** who remembers what about whom, starting with the 30 founders and 11 investors.

<!-- milestone-table:start -->
## Milestone table

| Phase | Milestone | Title | Depends on | Start | Status |
|---|---|---|---|---|---|
| 0. Harden the opening | M01 | Balance: failure and exits | - | Start | planned |
| 0. Harden the opening | M02 | Software rendering performance | - |  | planned |
| 0. Harden the opening | M03 | Saves, slots and settings | - |  | planned |
| 0. Harden the opening | M04 | Debug console and replay | - | Start | planned |
| 1. The Living Valley | M05 | The cast | M03 |  | planned |
| 1. The Living Valley | M06 | Relationships and memories | - | Start | planned |
| 1. The Living Valley | M07 | Headcount becomes people | M05 |  | planned |
| 1. The Living Valley | M08 | The job market | M06, M07 |  | planned |
| 1. The Living Valley | M09 | Secrets that travel | M06, M08 |  | planned |
| 1. The Living Valley | M10 | Valley Graph and gossip feed | M08 |  | planned |
| 1. The Living Valley | M11 | Co-founders | M06, M07 |  | planned |
| 2. Phone and scenes | M12 | The phone | M05 |  | planned |
| 2. Phone and scenes | M13 | Scene system | - |  | planned |
| 2. Phone and scenes | M14 | Interior sets | M13 |  | planned |
| 2. Phone and scenes | M15 | Story threads | M12, M13 |  | planned |
| 3. Ego and conduct | M16 | Ego and Judgment | M07 |  | planned |
| 3. Ego and conduct | M17 | Morale and culture | M07, M16 |  | planned |
| 3. Ego and conduct | M18 | Conduct storylines | M09, M14, M15 |  | planned |
| 3. Ego and conduct | M19 | NPC scandals | M18 |  | planned |
| 3. Ego and conduct | M20 | Lessons | M16 |  | planned |
| 4. Decks and VC meetings | M21 | Premade decks | - |  | planned |
| 4. Decks and VC meetings | M22 | Deck import and export | M21 |  | planned |
| 4. Decks and VC meetings | M23 | PDF deck import (optional) | M22 |  | planned |
| 4. Decks and VC meetings | M24 | Partner engine | M09, M21 |  | planned |
| 4. Decks and VC meetings | M25 | The partner meeting scene | M14, M24 |  | planned |
| 4. Decks and VC meetings | M26 | Follow-ups and diligence | M08, M24 |  | planned |
| 4. Decks and VC meetings | M27 | Term sheet negotiation | M28 |  | planned |
| 5. Company depth | M28 | Cap table | M11 |  | planned |
| 5. Company depth | M29 | Board of directors | M14, M27 |  | planned |
| 5. Company depth | M30 | Competitors and sector mechanics | - |  | planned |
| 5. Company depth | M31 | Market events | - |  | planned |
| 6. The world comes alive | M32 | Event calendar | M06 |  | planned |
| 6. The world comes alive | M33 | Demo Day | M25, M32 |  | planned |
| 6. The world comes alive | M34 | Playable landmarks | M14 |  | planned |
| 6. The world comes alive | M35 | Office progression | M07, M34 |  | planned |
| 6. The world comes alive | M36 | Street conversations | M06 |  | planned |
| 6. The world comes alive | M37 | Weather and seasons | - |  | planned |
| 7. Consequences and endings | M38 | Investigation and trial | M09, M14 |  | planned |
| 7. Consequences and endings | M39 | Second acts | M29 |  | planned |
| 7. Consequences and endings | M40 | Exits | M28, M27 |  | planned |
| 7. Consequences and endings | M41 | Three years later | M08, M38 |  | planned |
| 7. Consequences and endings | M42 | Founder arcs: founders 1-10 | M15, M18 |  | planned |
| 7. Consequences and endings | M43 | Founder arcs: founders 11-20 | M15, M18 |  | planned |
| 7. Consequences and endings | M44 | Founder arcs: founders 21-30 | M15, M18 |  | planned |
| 8. Player experience | M45 | Tutorial | M12 |  | planned |
| 8. Player experience | M46 | Settings and accessibility | M03 |  | planned |
| 8. Player experience | M47 | UI polish | - |  | planned |
| 8. Player experience | M48 | Custom founder | - |  | planned |
| 8. Player experience | M49 | Achievements and run history | M03 |  | planned |
| 8. Player experience | M50 | Audio (optional) | - |  | planned |
| 9. Release | M51 | Final balance and difficulty | - |  | planned |
| 9. Release | M52 | Long-run stability | - |  | planned |
| 9. Release | M53 | Full playthrough tests | M04 |  | planned |
| 9. Release | M54 | Release package | - |  | planned |
<!-- milestone-table:end -->

## Definition of done (every milestone)

A milestone is done when all of these hold:

1. `npm run typecheck` and `npm test` pass, with new unit tests for every new sim rule. Any new person is generated with `SampleNamer`; no real or realistic personal data.
2. `npm run test:e2e` passes, with a new or extended spec for every new screen or interaction.
3. `npm run build` succeeds and the game runs from `npm run serve:dist` ("deploy").
4. `npm run test:targets` and `npm run sim` show no unintended balance regression. Paste the before and after numbers into the commit message when the milestone touches the sim.
5. Screenshots of the new feature have been reviewed (`SCREENSHOTS=1`).
6. Saves from the previous version still load: bump `SAVE_VERSION` and add a migration when state changes shape.
7. README and docs are updated, and the work is committed.

---

## Phase 0: Harden the opening

**M01. Balance: failure and exits**
- Goal: realistic outcomes. Targets after 36 months in the AI Gold Rush: 20-30% shut down, 2-5% exits (acquisition or IPO), 6-10% indicted.
- Build: the funding ladder from idea to IPO gains down rounds, bridge rounds and an acquisition market, plus stronger cash pressure.
- Starting scope: funding ladder.
- Done when: `npm run test:targets` passes for all three eras (the rate targets in the README).

**M02. Software rendering performance**
- Goal: playable frame rate on machines without a dedicated GPU.
- Build: measure first (`npm run test:perf`). Pause 3D rendering while the laptop is open, add frustum and distance culling for NPCs, an impostor or lower-detail rig for far characters, and an adaptive pixel ratio.
- Done when: frame-rate target F1 passes (`npm run test:perf`), and the F3 overlay shows the active tier.

**M03. Saves, slots and settings**
- Goal: robust persistence.
- Build: three save slots plus autosave, a migration chain for `SAVE_VERSION`, persisted settings (graphics, intro, controls), and export/import of a save file.
- Done when: a version-1 save loads after migration in a unit test, and slots work end to end.

**M04. Debug console and replay**
- Goal: a tool that makes every later milestone faster to test.
- Build: an action log that records every player action and replays a run deterministically, and a backtick console with commands (set cash, skip months, trigger event, teleport, spawn offer).
- Starting scope: action log.
- Done when: the console writes the same action log format the replay targets (R1-R3) use, and an e2e test reproduces a recorded run byte for byte from it.

## Phase 1: The Living Valley

**M05. The cast**
- Goal: 150 to 250 named people beyond the 30 founders: employees, partners, spouses, angels, reporters.
- Build: a seeded cast generator (roles, skills, traits, employer, ties) using `SampleNamer` from `core/sampleNames.ts` for every name, and a "Directory" laptop app. No contact details or realistic full names.
- Done when: the same seed produces the same cast, every name passes `isSampleName`, the sample data test still passes, and the directory is searchable.
- Depends: M03.

**M06. Relationships and memories**
- Goal: people remember what happened between them.
- Build: a memory ledger per relationship (events with weights), decay (grudges fade slower than gratitude), and opinion queries such as "how does Marco feel about Chase". It starts with the 30 founders and 11 investors; the M05 cast plugs in when it lands.
- Starting scope: memory ledgers and opinion queries.
- Done when: unit tests cover memory creation, decay and opinion scores, and the graph survives save/load.

**M07. Headcount becomes people**
- Goal: companies employ named people instead of a number.
- Build: hire and fire specific candidates, salaries per person, and a team roster on the dashboard. Migrate old saves from headcount to generated staff.
- Done when: every company's burn comes from its roster, and hiring shows real candidates.
- Depends: M05.

**M08. The job market**
- Goal: careers move across the valley every month.
- Build: quitting, poaching, layoffs, and choosing a next employer from memories. Wronged people go to rivals. Failed founders can merge into new companies.
- Done when: a 36-month sim shows people moving between companies, and a unit test confirms a wronged employee prefers a rival.
- Depends: M06, M07.

**M09. Secrets that travel**
- Goal: replace abstract evidence with who knows what.
- Build: secrets owned by people, gossip spreading along friendships, secrets moving with job changes, reporters working sources. Exposure reads from secrets.
- Done when: indictment rates stay within the M01 targets, and a test shows a secret leaving with a departing employee.
- Depends: M06, M08.

**M10. Valley Graph and gossip feed**
- Goal: let the player see the living valley.
- Build: a "Valley Graph" laptop app (who knows whom, where your alumni went) and career and gossip stories in Valley News.
- Done when: the graph renders for 200+ people without stalling, with an e2e test that filters it.
- Depends: M08.

**M11. Co-founders**
- Goal: start with a co-founder drawn from the cast.
- Build: co-founder pick at setup (or solo), equity split, co-founder conflict and breakup, and co-founder roles in the sim.
- Done when: a breakup can happen and changes equity, morale and focus; NPC founders have co-founders too.
- Depends: M06, M07.

## Phase 2: Phone and scenes

**M12. The phone**
- Goal: a phone overlay for personal drama.
- Build: contacts, text threads, reply choices, and notifications. Move devil offers, runway warnings and co-founder messages to texts.
- Done when: a reply choice changes sim state, and threads persist through save/load.
- Depends: M05.

**M13. Scene system**
- Goal: data-driven cutscenes.
- Build: scene scripts (shots, actors, poses, dialogue lines, choices, fades, title cards, sim effects) and a scene player reusing the flyover letterbox. A script validator.
- Done when: a sample scene plays from data in an e2e test, and invalid scripts fail validation in a unit test.

**M14. Interior sets**
- Goal: places for scenes to happen.
- Build: small box-built sets: rooftop bar, VC conference room, boardroom, courtroom, coffee shop interior.
- Done when: each set loads into a scene within the frame budget, with screenshots reviewed.
- Depends: M13.

**M15. Story threads**
- Goal: storylines that unfold over months.
- Build: a thread engine with hidden counters, triggers, branches and timeouts, a content format, and a lint script for story files.
- Done when: a sample three-beat thread runs across months in a unit test and survives save/load.
- Depends: M12, M13.

## Phase 3: Ego and conduct

**M16. Ego and Judgment**
- Goal: the second way to fall.
- Build: hidden Ego and Judgment stats for all 30 founders and ego actions (Unicorn Tower lease, credit-taking podcast, $400k salary, Chief Vibes Officer) with short-term payoffs and delayed costs.
- Done when: each action is unit tested for payoff and cost, and NPCs with high Ego take these actions more often in the sim.
- Depends: M07.

**M17. Morale and culture**
- Goal: the team reacts to how you lead.
- Build: per-person morale, attrition from morale, and "Valley Vent" anonymous reviews that affect hiring.
- Done when: bad leadership measurably raises attrition in the sim.
- Depends: M07, M16.

**M18. Conduct storylines**
- Goal: the third way to fall, told the classic-film way.
- Build: the affair thread (suggestive texts, rooftop scene, fade to black, "The next morning", 14 notifications), the undisclosed relationship, and favoritism. All built from phone, scenes, threads and secrets. Off-screen and consequence-focused; consenting adults only.
- Done when: each storyline plays to at least two different endings in e2e tests.
- Depends: M09, M14, M15.

**M19. NPC scandals**
- Goal: the other 29 misbehave too.
- Build: NPC founders run ego and conduct threads, with news coverage and knock-on effects (their people join you, their investors get cautious).
- Done when: a 36-month sim produces NPC conduct scandals at a tuned rate, visible in Valley News.
- Depends: M18.

**M20. Lessons**
- Goal: real founder lessons behind the jokes.
- Build: "what a real investor would tell you" cards after key moments, a founder journal collecting them, and a setting for satire-only or lessons-on.
- Done when: every scheme, ego action and conduct thread has a lesson card, and the journal persists.
- Depends: M16.

## Phase 4: Decks and VC meetings

**M21. Premade decks**
- Goal: start from a ready deck.
- Build: a premade deck for each of the 30 founders, each showing a lesson, plus deck version history.
- Done when: every founder's deck loads, scores in an expected band, and passes a content lint.

**M22. Deck import and export**
- Goal: bring your own deck.
- Build: paste or upload text, Markdown or JSON, map content to slide kinds, and export a deck to Markdown.
- Done when: round trip (export then import) preserves the deck in a unit test, with an e2e upload test.
- Depends: M21.

**M23. PDF deck import (optional)**
- Goal: upload a real PDF deck.
- Build: text extraction with pdf.js or a similar library, and page-to-slide mapping.
- Done when: a fixture PDF imports correctly, and the bundle stays within budget.
- Depends: M22.

**M24. Partner engine**
- Goal: meetings that judge your deck like a partner would.
- Build: a rules-based `PartnerEngine` that turns deck scoring and each investor's personality into a structured verdict (score, red flags, questions, decision, lessons), with templated dialogue. Lying in answers creates secrets.
- Done when: each of the 11 investors gives distinct verdicts for the same deck in unit tests.
- Depends: M09, M21.

**M25. The partner meeting scene**
- Goal: the meeting plays out live.
- Build: walk into a Sand Hill office, slide-by-slide reactions, interruptions, two or three questions with typed or picked answers, and the outcome.
- Done when: a full meeting runs in an e2e test and the verdict drives funding.
- Depends: M14, M24.

**M26. Follow-ups and diligence**
- Goal: meetings have consequences.
- Build: pass emails with notes, advice that returns later, data room requests, and reference calls to your former employees (pulling from the Living Valley).
- Done when: a mistreated ex-employee can sink a reference check in an e2e scenario.
- Depends: M08, M24.

**M27. Term sheet negotiation**
- Goal: valuation is not the only term.
- Build: liquidation preference, board seats, pro rata, option pool shuffle, exploding offers and counteroffers.
- Done when: terms change later outcomes, such as exit payouts and board control, in unit tests.
- Depends: M28.

## Phase 5: Company depth

**M28. Cap table**
- Goal: ownership that dilutes.
- Build: SAFEs and priced rounds, an option pool, dilution per round, and a cap table view.
- Done when: the cap table always sums to 100% in property tests, and founder ownership is shown on The List.
- Depends: M11.

**M29. Board of directors**
- Goal: the people who can fire you.
- Build: board seats from rounds, quarterly board meetings (as scenes), a board confidence meter, and CEO removal.
- Done when: a CEO can be removed in a test scenario, and board meetings reflect metrics and scandals.
- Depends: M14, M27.

**M30. Competitors and sector mechanics**
- Goal: companies compete.
- Build: rivals in the same sector share a market, marketplace liquidity, enterprise sales cycles, and hardware inventory. Avoid biology and security sectors.
- Done when: two companies in one sector measurably affect each other's growth in the sim.

**M31. Market events**
- Goal: the world changes mid-run.
- Build: random macro events (a bank collapse, a crypto crash, an AI hype spike, a rate hike) with news and sim effects.
- Done when: each event has a seeded trigger, a unit test, and a news story.

## Phase 6: The world comes alive

**M32. Event calendar**
- Goal: things to show up for.
- Build: monthly mixers, conferences, hackathons and dinners; attending costs focus and builds relationships.
- Done when: attendance changes relationships and the calendar app lists events.
- Depends: M06.

**M33. Demo Day**
- Goal: the big pitch at The Accelerant.
- Build: a crowd scene, a timed pitch, an investor interest meter, and follow-up intros.
- Done when: Demo Day plays in e2e and its result feeds investor intros.
- Depends: M25, M32.

**M34. Playable landmarks**
- Goal: walk into the buildings.
- Build: enterable coffee shop, Accelerant, Unicorn Tower lobby and courthouse, each with an interaction.
- Done when: the player can enter and leave each one, with e2e coverage.
- Depends: M14.

**M35. Office progression**
- Goal: your workplace shows your success.
- Build: garage, then co-working space, then office, then a Unicorn Tower floor, with employees visible at desks.
- Done when: moving offices changes the set and burn, and the roster appears at desks.
- Depends: M07, M34.

**M36. Street conversations**
- Goal: talk to anyone you meet.
- Build: dialogue driven by relationship state: gossip, recruiting, grudges.
- Done when: the same NPC says different things depending on memories, in unit and e2e tests.
- Depends: M06.

**M37. Weather and seasons**
- Goal: time feels real.
- Build: seasons by month, fog days, rain, and traffic density by era.
- Done when: weather is deterministic by seed, and costs stay within the frame budget.

## Phase 7: Consequences and endings

**M38. Investigation and trial**
- Goal: the courthouse pays off.
- Build: subpoenas, lawyer choice, plea or trial, a courtroom scene, witnesses drawn from people holding your secrets, and the verdict.
- Done when: trials play to at least three outcomes in e2e tests.
- Depends: M09, M14.

**M39. Second acts**
- Goal: life after the fall or the exit.
- Build: after removal, failure or exit: start again, join another of the 30, become an angel, or launch a podcast.
- Done when: the run continues after a game-ending event in each path.
- Depends: M29.

**M40. Exits**
- Goal: winning looks like something.
- Build: acquisition negotiations, acqui-hires, an IPO roadshow, and a bell-ringing scene. Payouts follow the cap table and terms.
- Done when: payouts match the cap table in tests, and each exit type has a scene.
- Depends: M28, M27.

**M41. Three years later**
- Goal: the payoff of the premise.
- Build: a "30 Under 30, three years later" magazine spread with all 30 fates, where their people ended up, and a shareable recap image.
- Done when: the epilogue renders for any run, with screenshots reviewed.
- Depends: M08, M38.

**M42-M44. Founder arcs (founders 1-10, 11-20, 21-30)**
- Goal: every founder has a personal storyline.
- Build: per-founder threads tied to their trait, idea and temptations.
- Done when: each arc can be completed in a scripted e2e run and passes the story lint.
- Depends: M15, M18.

## Phase 8: Player experience

**M45. Tutorial**
- Goal: a guided first month with a mentor character and contextual hints.
- Done when: a new player completes month one guided, with e2e coverage.
- Depends: M12.

**M46. Settings and accessibility**
- Goal: key remapping, text size, colorblind-safe meters, reduced motion and pause.
- Done when: each setting persists and an accessibility check passes on the main screens.
- Depends: M03.

**M47. UI polish**
- Goal: a consistent laptop OS: a notification center, transitions and shared components.
- Done when: all apps use the shared components and screenshots are reviewed.

**M48. Custom founder**
- Goal: edit your founder's look and name, or create a 31st founder.
- Done when: the custom founder works through the whole opening.

**M49. Achievements and run history**
- Goal: "Honest Unicorn", "Indicted at 29", stats across runs.
- Done when: achievements unlock from sim events and persist.
- Depends: M03.

**M50. Audio (optional)**
- Goal: procedural WebAudio sound effects and music, muted by default.
- Done when: audio is unit tested through the WebAudio graph and checked by ear.

## Phase 9: Release

**M51. Final balance and difficulty**
- Goal: tuned difficulty curves and a sim report covering every system.
- Done when: targets for every era and difficulty are met and locked in tests.

**M52. Long-run stability**
- Goal: no leaks or slowdowns over a full 36-month run.
- Done when: memory and frame time stay flat across a full automated run.

**M53. Full playthrough tests**
- Goal: an automated 36-month playthrough with screenshot regression.
- Done when: it runs in CI-style headless mode in under 15 minutes.
- Depends: M04.

**M54. Release package**
- Goal: production build, offline bundle, release notes, and an installable PWA for a desktop feel.
- Done when: the zip runs from `serve:dist` on a clean machine.

---

