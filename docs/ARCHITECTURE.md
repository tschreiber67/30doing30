# Architecture

## Layers

```
            +-------------------+
            |   game/game.ts    |  flow, input routing, autosave
            +---+-----------+---+
                |           |
      +---------v--+     +--v-----------+
      |   ui/*     |     |   world/*    |  Three.js scene
      |   DOM      |     |              |
      +-----+------+     +------+-------+
            |                   |
            +---------+---------+
                      |  reads state, calls actions
              +-------v--------+
              |    sim/*       |  pure TypeScript, deterministic
              +-------+--------+
                      |
              +-------v--------+
              |    core/*      |  rng, events, types, save
              +----------------+
```

Rules:

- `sim/` and `core/` never import `world/`, `ui/` or `game/`, and never touch the DOM. They run in Node for tests and for the balance script.
- `world/` never imports `ui/`. It reports what the player could interact with (`Interaction`) and the game layer decides what happens.
- The simulation emits events (`monthEnded`, `news`, `inbox`, `changed`, `gameOver`) on a typed `EventBus`. The UI subscribes.

## Determinism

All randomness goes through `core/rng.ts` (mulberry32). The simulation owns one `Rng` seeded from the session seed. Each founder's monthly decisions use a child stream: `rng.fork(founderId + month)`. Same seed plus same player actions gives byte-identical snapshots; `tests/unit/replay.test.ts` checks this by replaying a recorded action log, including across a save/load round trip (replay targets R1-R3 in the README).

The 3D city has its own seeded stream (`city:<seed>`), so the same seed builds the same city.

## Simulation month

`Simulation.endMonth()` runs, for each of the 30 founders in a fixed order:

1. NPC brain (`sim/ai.ts`): fundraise if runway is short or momentum is strong, split focus between build and grow, hire or fire, answer the devil, maybe come clean.
2. Company tick (`sim/company.ts`): product quality, growth (with saturation and churn), users, revenue, burn, morale, hype, valuation drift, death on negative cash.
3. Milestones: unicorn, IPO, acquisition.
4. Exposure tick (`sim/exposure.ts`): evidence, heat, watchers, level changes, indictment.

Then the month advances, focus refills, term sheets expire, and the player may receive a devil offer, investor intros and runway warnings.

The player's company goes through the same steps, using the effort the player spent during the month.

## Reported vs actual

`CompanyState.actual` is the truth. `CompanyState.reported` is `applySchemes(actual, activeSchemes)`. The player's deck has its own `reported` numbers on the traction slide; the gap between those and `actual` is the deck's `inflation`. Pitching with inflation adds evidence, and investor diligence (`catchOdds`) scales with rigor times inflation.

## Rendering budget

Dream Valley should run on laptops without a dedicated GPU, where the browser renders WebGL in software. Choices that follow from that:

- Instanced meshes for buildings, roofs, trees, roads and cars (a handful of draw calls for the whole city).
- Lambert materials only; no shadows or point lights on the low tier.
- Characters are built from boxes and merged into six meshes each (body, head, four limbs) with vertex colors.
- Far NPCs are hidden and labels show only within 30 m.
- The flyover temporarily extends the camera's far plane and fog for wide shots.
- `FpsMeter` uses wall-clock time, and `World.timings` records JS update and render-submit time per frame.

## Saves

`core/save.ts` writes `Simulation.snapshot()` (a structured clone including the RNG state) to localStorage under `dream-valley:save:<slot>`, versioned by `SAVE_VERSION`. Autosave runs after every month and on page unload.

## Testing

- `tests/unit`: deterministic tests for every sim module, save/load, collision and camera math.
- `tests/e2e/opening.spec.ts`: the whole opening in Chrome with software WebGL.
- `tests/e2e/perf.spec.ts` (`npm run test:perf`): frame-rate target F1 and a probe that prints frame rates with parts of the scene disabled.
- `tests/targets/rates.test.ts` (`npm run test:targets`): outcome-rate bands per era, from `src/sim/balance.ts`.
- `scripts/simulate.ts` (`npm run sim`): outcome distribution over many seeds, printed next to the rate targets.
