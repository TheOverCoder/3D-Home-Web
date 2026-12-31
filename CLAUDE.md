# Working on 3D HOME

A walkable 3D house and farm in the browser (Vite, React 19, TypeScript, three.js, R3F, rapier). Phones first:
whatever is added must work with the touch controls and stay inside the per-device budget (`src/lib/profile.ts`).
The README has the overview; `tests/README.md` how the tests run and what they owe.

## Before pushing

- `npm run check` (types — the specs' too —, oxlint, the Vitest unit tests, the format check: about a minute and a quarter) always. Then, locally, only the e2e
  spec of the area the change touches (`node scripts/affected-specs.mjs` names them from the change, by
  `tests/e2e/areas.json`; `--run` runs them), without the nightly tests:
  `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test --trace off --grep-invert @full <file>` (software
  WebGL, a few minutes a file; it builds and serves on :4185; `PW_GPU=1` on a computer with a graphics card draws on it
  instead, several times faster, and stops if it would draw in software — CI stays on software WebGL). `05` and `16` only when the change is to geometry,
  models, materials, lighting or `src/lib/visibility`, and only the group it touches (`-g`). All the specs in one
  command (each command pays the build and a boot, about a minute); while mending, `-x` stops at the first failure
  and `--last-failed --pass-with-no-tests` runs only what failed, and `npx vitest related --run <files>` only the unit
  tests a change reaches — the whole file and the whole check before the push. A small request is one agent, no team.
- Where a check goes (`tests/README.md`, the three layers): a rule, a number, a save change or what a panel shows → a
  unit test beside its code (`src/**/*.test.ts`, seconds); a player's action → the random player plays it
  (`src/farm/play.property.test.ts`: every action of `src/farm/state` in any order, every rule of `src/farm/rules.check.ts`
  after each move; a new action fails it until it is a move); wiring, layout, real input, pictures and counts → an e2e
  spec, run by its area. `scripts/unit-coverage.mjs` (CI's coverage job) fails when an exported function of the rules,
  the action button, the offers or the panels' views runs in no unit test. A test that might not reach its rule is
  checked by breaking the rule once (red, then put back) — only when in doubt. A spec waits on what it waits for, never
  on a clock: `src/ci.test.ts` holds the specs' `waitForTimeout` count, which only falls.
- A bug or problem found and not fixed in the same change goes into `ISSUES.md` (what is wrong, where, how to see it,
  the fix's idea and what it changes for a player, how to check it); fixed, it leaves the list for a line under *Fixed
  recently* with its commit.
- A new package goes on `src/deps.allowed.json` (held by `src/deps.test.ts`) only after the vetting in
  `update-v1/REUSE.md`, with its row there; `.npmrc` pins it exactly and runs none of its install scripts.
- A push runs on GitHub what it reaches (`ci.yml`'s plan: the files changed since the last commit CI passed on, read
  against `tests/e2e/areas.json`): the core specs of their areas and the push's own two (`push` in the map: the boot,
  the action button on farms of every kind), in as many shards as about five minutes of tests each takes
  (`scripts/ci-shards.mjs --count`, by `tests/e2e/times.json`); no browser test for the lab, the documents, the tools,
  the simulation, the pictures or unit tests alone; the whole core in twelve shards when the change reaches everything
  (the workflows, the specs' helpers, the packages) or a path is in no area. The quick checks always. The site is
  published only from a commit CI passed on (`deploy.yml` waits for it): a red push never reaches players. Every night
  (`full.yml`, and Run workflow by hand) runs every spec whatever changed, the `@full` tests too (stable ones that boot
  a page of their own, the budget walk at ten times the farm, the counting check (26), the long visit (51), two of 16's
  groups), and the property tests far deeper (`FC_RUNS=1500`, each night its own `FC_SEED`). A red CI, or a red night,
  is the next thing to fix; a night's failure the push did not run is also a row of the map (`src/ci.test.ts` keeps the
  specs that once failed reached from what broke them). A test that opens a page of its own holds the shared page still
  meanwhile (`ownPages` in `tests/e2e/helpers.ts`): left drawing in software it took the runner's CPU.
- Code style: Prettier (`.prettierrc.json`: width 200, no semicolons, single quotes; `npm run format`; the CSS keeps
  its compact one-line rules by hand). Comments say what and why, in plain words.
- Quality first. A fix for speed or the budget may not make the game hold less (fewer buyers, animals or pieces,
  smaller rooms, lower caps) or change anything a player notices in play. The way to it is how things are drawn: what
  cannot be seen is not drawn, and detail the screen cannot show is not drawn (a simpler model where its difference is
  under half a pixel at phone size). Judge "not noticed" by a screenshot at phone size, not by pixel equality. A limit
  that exists only for speed is a debt to remove, not a rule to keep.

## Two maps (src/scene/Maps.tsx, maps.ts, travel.ts, src/lib/world.ts, src/data/maps.ts)

- The farm and the house are two maps, each a world of its own round the origin; only the one you are on is in the
  scene (`useHome.map`, following `farm.place` in the save). The farm runs on while you are in the house (`FarmClock`
  is mounted on both). A new farm starts on the farm at `FARM_START`; the house is bought from the estate agent by the
  market (`buyApartment`, 4000 coins) and a farm from before the two maps owns it and starts in it.
- The car drives between them: `travel(to)` drops a curtain, plays the drive's film (`src/film`: a few seconds in the
  game's own canvas, its light and the dashboard's clock from the farm's hour, a tap skips it; `setDriveFilm`),
  moves the save, mounts the other map, compiles it, and puts you out at `ARRIVE`. A loaded or switched slot follows
  its own place. The track is a third map, where you only drive (`.claude/rules/drive.md`); a save keeps it as the farm.
- Every rule that differs by map asks `src/lib/world.ts` (rooms and outdoors, the action button's spaces, what is
  underfoot, the camera's limits, the route's area, the drawing pass's sources, the edit and decorate modes). Something
  new on one map is mounted in that map only; its interactables are then offered only there. Tests choose their map:
  `game.ready('farm' | 'home')` (`tests/e2e/helpers.ts`, `onMap`).

## The designers

- The designers (the interface designer, `.claude/agents/ui-designer.md`; the film director; the 3D designer,
  `.claude/agents/3d-designer.md`; the engines' emoji maker, `.claude/agents/emoji-maker.md`) work only when the user asks for one in so many words, never on their own or by
  default. Otherwise what the user asks for is built straight into the game in its own look (the tokens and classes
  below), with no lab round.

## The user's notes (`user files/`)

- The user's Hebrew reminders for the end of development. Never open, quote or raise them; write there only when asked.

## The rules of each area (`.claude/rules/`)

Each file below loads by itself when a file on its `paths` is read or edited. Read it yourself, with the Read tool, before
planning work in its area or writing a new file there (written before its rule loads), and name it in the brief of an agent
the work goes to. A rule for every file is above, never there. `src/instructions.test.ts` holds this table to the files.

| Working on | Read | It holds |
|---|---|---|
| a unit test, a spec, the fast list | `.claude/rules/tests.md` | what a spec may read and when; real time and dice in a test |
| anything drawn: a model, a mesh, a material, a light, a crowd, a film | `.claude/rules/drawing.md` | the budget (`05`), *What is drawn* (`16`, `27`), *Making models* |
| the action button, something to press, walking to a mark | `.claude/rules/actions.md` | *Farm actions* (`25-button`) |
| the farm's rules: a row, a good, an animal, a machine, XP, a price, a sale, an event, the save | `.claude/rules/farm.md` | *Animals and machines*, XP and unlocks, *The silo and the barn*, prices and sales, *The week's events* |
| the daily gift, the album, the season road, the first steps, levels, garments, the wardrobe | `.claude/rules/progress.md` | each one's rows, switches and spec |
| a character, what people say, a film, the neighbours and their letters | `.claude/rules/people.md` | `PEOPLE`, `src/talk`, `src/film`, the story |
| a building you walk into, the lane, the car park, the car dealer | `.claude/rules/buildings.md` | `WALK_INS`, the lot's rows |
| the old gates and the worlds behind them: desert, wild country, village | `.claude/rules/wilds.md` | the engine, a world's row, what may never change (`50-wilds`) |
| the track, a vehicle, the race, special orders, the garage | `.claude/rules/drive.md` | the seat, `src/drive`, `SPECIAL`, `RACE` (`46-drive`) |
| a season, the weather, snow, rain | `.claude/rules/seasons.md` | *Seasons and weather* |
| the farm's decoration, the edit mode, its shop | `.claude/rules/decor.md` | *The farm's decoration* |
| a panel, a card, CSS, motion, the top of the screen, touch controls, the design lab, a designer's round | `.claude/rules/interface.md` | *Interface*: the tokens and classes, panels, the top, touch; a designer's round |
| the house: furniture, walls and openings, its computer | `.claude/rules/house.md` | *The house's furniture*, the computer |
