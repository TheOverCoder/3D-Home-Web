# Tests

Three layers, cheapest first:

1. **Unit tests** (Vitest, in Node: the rules, the saves, what the panels show, the models — about a minute for all,
   `npm run check`). Where every rule and number is checked. The **random player**
   (`src/farm/play.property.test.ts`) plays every action the farm has (`src/farm/state`, the very functions the action
   button and the panels call) in any order with whatever it is given, between ticks, times away and reloads, on a farm
   played a while, and after each move every rule a farm keeps must hold (`src/farm/rules.check.ts`: the save's rules
   number by number, where things stand), the coins whole and never below nothing, the XP never falling, nothing
   thrown; what only grows never falls, and at the game's end the farm saved and loaded is the same farm. It plays with
   everything open and nothing coming by itself, and once more as a player's page has it (the levels' locks, the
   neighbours, the season, the road, the mood, the week by the clock), on new farms and on played ones. Seeded, 60 runs on
   a push and 1500 at night (`FC_RUNS`; `FC_STEPS` the longest game, 30 moves; `FC_SEED` other games, the night's its run
   number, printed in its log), a failure printed as the shortest list of moves that breaks it; a new action of `src/farm/state` fails its last test until it is one of its moves (or named as no move,
   with why). Checked by breaking a sale's pay by half a coin: caught and shrunk to two moves. `scripts/unit-coverage.mjs`
   (CI's coverage job, Node's own V8 coverage) fails when an exported function of the rules, the action button's engine,
   the offers or the panels' views runs in no unit test, and prints what every file of `src` runs.
2. **End-to-end specs** (Playwright: the game itself in a browser, software WebGL): the wiring, the layout, real input
   (touch, keys, drags), the pictures and the counts — what only a browser shows. A push runs only the specs its
   changes reach (`tests/e2e/areas.json`, `scripts/affected-specs.mjs`; CI's plan) and two of every push (`push`: the
   boot, the action button on farms of every kind); the lab, the documents and the tools alone run none. Those that
   read no pixel of the game's canvas (the `fast` list of `tests/e2e/areas.json`, 29 of them; `src/ci.test.ts` holds
   that none looks at what is drawn) run first, in Playwright's `fast` project: their shared page is the drawing-free
   context, about twice as fast; the rest then run on a real one, and every night all of them do (`E2E_DRAW=real`). Before the
   push ran them this way, every red push since 13.11 was checked to have its failing spec chosen (`src/ci.test.ts`
   keeps the ones chosen by their area). A spec waits on what it waits for, never on a clock (`waitForTimeout` only
   falls: `src/ci.test.ts`). A test that opens a page of its own holds the shared page still meanwhile (`ownPages`,
   `tests/e2e/helpers.ts`: left drawing in software it took 350 % of a core, and the other page ran out of time); one
   that reads no pixel of the game's asks for the drawing-free context too (`undrawn`, at night a real one as the rest).
3. **The night** (`full.yml`): every spec, the `@full` ones too, and the property tests far deeper. What a push did not
   run, the night does; a red night is the next thing to fix, and a miss is a new row of the map.

## Unit tests

`npm test` (or `npm run test:watch`) runs `src/**/*.test.ts` in Node — no build, no browser, no WebGL
(`vitest.config.ts`; its `include` keeps the Playwright specs out). Each stands next to the code it tests.

What a test guards is said by the test itself: the comment over its first `describe` and its titles
(`npx vitest list src/farm/prices.test.ts` prints a file's). A new test file needs no row anywhere.

The farm's save tests start from `src/farm/testSaves.ts` (the saves written before the tables, a farm played to, and
the way the page starts from a save, a rich one). `src/farm/save.versions.test.ts` loads saves that older versions of the
game wrote (`src/farm/oldSaves`, named by their day and commit) and holds that nothing in them is lost; a new version's is
added by running `playedSave()` at its commit. A test that guards against a loop that never ends runs the code through
`src/lib/endsWithin.ts`, which stops it after a time limit, so the test fails instead of hanging the run. Neither is
part of the game.

## End-to-end tests

Playwright (Chromium, software WebGL) drives the production build through the `?debug` hooks
(`window.__home`: the zustand store, `playerState`, `teleport`, `look`, `camera`, `scene`, `gl`, `physics`, `view` (the drawing pass's switches and counters), `walk` (walking to a compass mark: start and stop one, how it ended, what it cost, a way found at once), `market` (the supermarket's interior casters, for `16`), `story` (a moment's film: its step, second and shot, `hold`, `skip`, `close`, `ask` to play it again, what each shot cost), `talk` (the lines the characters said, and the world a line would find now), and `fx`: the
effects' counts — bursts started and alive, coin flights, XP crystals — a clock to slow them for a screenshot, and `play` to start one).
Tests assert behaviour via the store and the player state, never exact copy, and pixels only twice: the bad-pixel test in `06` measures the share of pure-black pixels, because that bug was purely visual, and `24` the night's mean brightness (never black).

### Run

```bash
npm ci
npx playwright install chromium          # once (CI does this with --with-deps)
npm run test:e2e                         # builds, serves on :4185, runs everything sequentially
```

Offline / sandbox with a preinstalled browser:

```bash
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e
```

If something is already serving the build on port 4185 it is reused (outside CI). Software rendering is slow
(1-5 fps), so timeouts are generous: by CI's own times (`tests/e2e/times.json`) the core is about 85 minutes on one
machine and everything about two hours. One worker, one browser: don't parallelise.

Tests that start a page of their own (a fresh boot, the lost context, a phone, a farm closed and opened again, the
measuring tool) take much of that time; they are tagged `@boot` (`npx playwright test --list --grep @boot` lists them).
While iterating, `npm run test:e2e:quick` runs everything else.

Twelve tests are tagged `@full` as well: stable ones that boot a page of their own (High and Medium in `06`, the lost
context, the loader and the graphics lost while starting in `11`, the phone walking to a mark in `19`, the farm closed
an hour in `20`), the budget walk at ten times the farm in `05`, the counting check `26`, in `16` the phone held
upright and the sun's map kept, and the long visit `51`. `05` runs on the drawing-free WebGL
context (`nullgl.js`, `countingTest` in `helpers.ts`): the counts are three.js's own, on the CPU, and `26` checks them
against a real context view by view; the frames come at full speed, so its three walks take about a minute. A push runs on GitHub
the core specs its changes reach, without them (`ci.yml`: its plan job reads the files changed since the last commit CI
passed on against `areas.json` — `git diff --name-only <base> | node scripts/affected-specs.mjs --json` — and adds the
push's own two, `push` in the map; the whole core when the change reaches everything or a path is in no area; none for
the lab, the documents, the tools, the simulation, the pictures or unit tests alone; `npm run test:e2e:core` runs the
whole core locally) in as many shards side by side as about five minutes of tests each takes (`scripts/ci-shards.mjs
--count --only …`, twelve at most), each given whole spec files by their measured time (`scripts/ci-shards.mjs` from
`tests/e2e/times.json`, the longest first, each to the shard with the least so far; `node scripts/ci-shards.mjs --plan 12`
shows the whole core's, and the `check` job fails when a spec has no time or a shard would pass 13 minutes); what each
failed attempt saw (Playwright's error context) is printed into the job's log; each shard prints its
files' seconds and any flaky test in its summary (`tests/e2e/fileTimes.ts`), the times to copy into `times.json`, and
names a file that ran well over the table's time (refresh it then). A push
that changes only words (`.md` files: `update-v1/`'s notes, `plans/`) runs no CI. The `@full` tests run every night and by hand
(`full.yml`, Run workflow, which asks how many times to run each test and for the property tests' seed; with `--fail-on-flaky-tests`: a test that passes only on its retry turns the night red; eight
shards dealt by the night's own times, `times.json`'s `full`: `ci-shards.mjs --full`), and
a red night is the next thing to fix. Locally, run only the file of the area a change touches; `E2E_FRESH=1` never
reuses a server already answering on the port (a run killed half way can leave an old build's there).

One browser page is shared by the whole run (`helpers.ts`, the worker-scoped `game` fixture) because booting
the scene takes a minute or more. `game.ready(map)` resets the world before each test on a map (`src/scene/Maps.tsx`: the
house by default, in its living room where it always started; `'farm'` at a new farm's start — the map changed when
needed, the test farm owning the house; nothing open or carried, every pickup where it started, lamps on, door shut,
the farm's clock at noon and stopped: the light never changes between two frames compared; the daily gift put out of
the way and the week's events off, as `bootApp` puts them: the gift would open over a test by itself once a day, and the
events follow the device's date), so tests are independent in effect. The page's clock and its animations' timeline
stay in step there: Motion starts each animation on the clock (`performance.now`) and the browser plays it on the
timeline, so with the two apart every animation of the interface starts that much late (each sheet's way out waited as
long). Neither can be put back once moved (the game would see time go backwards; a timeline slowed through DevTools
never catches up), so a test that moves the clock (`20-away`) has a page of its own, `22-xp` slows each animation on its
own instead of the timeline, and `ready()` refuses a page whose two are more than 5 s apart. A new farm
(`farm.reset()`) starts on the farm: a test in the house puts it back there (`place: 'home'`, the house owned) in the
same call. The files run in order: `01-boot` boots the page (a new farm: on the farm).
A level reached by play pays its coins by itself (and brings a few building materials): a test that counts what an
action cost or paid reads the farm's `xp.paid` with the coins and leaves out what the levels reached since brought
(`levelPay` in `helpers.ts`; `levelPay` in `src/farm/testSaves.ts` for the unit tests), and a count of a building
material leaves out the levels' gifts (`gifts.came`): exact still, and never broken by a level its XP happens to reach.
A target the farm draws again or moves (an order's buttons, a compass mark) is pressed with `press()` (`helpers.ts`): a
real click, and the click sent to the element itself if it is replaced, moves or is covered at every try; a number that
runs on in real time is read in the same call as what shows it (the board's wait and its words, through `clock()`).

### What each test guards

What a spec guards is said by the spec itself: its own comments and its tests' titles
(`npx playwright test --list tests/e2e/23-market.spec.ts` prints a file's). Which specs a change reaches is the map's
answer (`node scripts/affected-specs.mjs`, from `tests/e2e/areas.json`); a new spec needs its row there and its time
(`src/ci.test.ts` holds both), and none here.

Worth knowing, said by no spec:

- `27-far-copies`: its bounds (at most a thousandth of the pixels changed by more than 24 of 255, a hundredth at all)
  stand close over what the far copies measured when they were set: 4.6k and 117 at the market sideways (the corn's
  kernels shimmering a little differently inside a pixel), 2.3k and 17 upright, at most 1.3k and 69 elsewhere.

### The budget's debts

Views over the budget today, with the drawing pass on and the hedge and the woods in pieces (`DEBTS` in `05`). Each
may draw no more than its ceiling — the most it measured, and 5 % more, for what wanders in and out of a view — so a
debt only goes down; once it measures 5 % under the budget it is paid, and must leave the list (and this table). They
are paid by how things are drawn, never by what the game holds (CLAUDE.md): **batches** — the house's merged looks
drawn into the sun's map as one mesh a quarter and side where its ceilings are gone (`src/lib/batch.ts`, `sunAsOne`, as
on the farm). Each piece of furniture loaded from a file already casts as one mesh from its lighter copy for the sun
(`src/lib/sculpt/sun.ts`, `castAsOne`), measured within half a texel.

| View | Size | Pass | Measured | Ceiling | Why | Paid by |
|---|---|---|---|---|---|---|
| Decorating the living room | every size | shadow | 248–250 draws (139.6k) | 263 draws | The ceilings go, so the sun reaches every room: the house's merged looks (114 draws, one a look and a quarter), each piece from a file (one each) and the rest are drawn into its map (first person: 57k, 83 draws) | batches |
| Yard, over the farm | 1055×487 | camera | 264.1k triangles on 23.12 (the hedge and the merged boards from lighter copies far off, looks that differ only in colour as one mesh, a copy kept where it saves a fifth; 280.4k just before) | 277.3k | Update v1's farm in view: the dairy, the jam kettle, three beehives, the west meadow's beds and the mailbox, with the herds at their most; and the car park's cars (the line's buyers who came by car, five in their bays 30 m off), each drawn from its first far copy under half a pixel (2608 of its 3976 triangles, 2.2 cm off, past 15 m; a finer one nearer; the next, 1796 at 5.7 cm, only past 38 m, the cars standing 30 m off). What holds the car is the light-and-colour rule on its curved panels, not its paint's edges (measured 02.12: no flag of meshoptimizer 1.3.0's simplifier gives a lighter copy at the same error) | update v1's new models drawn lighter under half a pixel (P3-budget); a finer far copy of the car (its windows and arches without the rings that make their edges crisp) |
| The street, back along the lane | 1055×487 | camera | 263.3k on 23.12 (305.4k just before) | 276.5k | The street and the brook's park (`src/farm/Stroll.tsx`) gave two places to stand that look back over the whole of the fullest farm from outside it, as no view could while the map ended at the hedge: what stands nearer than the haze's end is drawn (upright, at 640×360 and from the meadow it is under the budget) | far copies of the crops' leaves (the corn's stalk, the grass: they have none), a lighter fence |

What paid the debts that are gone, and holds them paid:

- **The lighter copies** (`src/lib/sculpt/lod.ts`, `sun.ts`): every crowd's parts get copies from nearly whole to a few
  triangles, each measured, drawn where its error is under half a pixel (in the sun's map, half a texel) and where it
  saves a draw's worth across the crowd. The leafy crowns are too coarse already to give any.
- **The furniture loaded from files** (`src/scene/Furnishings.tsx`): each piece cast as one mesh from its copy for the
  sun, and drawn by the camera from its far copies.
- **You as one of the people** (`wearRig`, `src/models/person.ts`): from outside your body is a mesh a part, where it was
  dozens of small ones: third person in the living room 255 → 215 of the sun's draws.
- **The two maps** (`src/scene/Maps.tsx`): the farm's casters are not in the house's map, nor the house's in the farm's.
- **The house's walls** (`src/lib/visibility/walls.ts`): what lies wholly behind one opaque piece of them is not drawn,
  in every view but first person in the house.
- **The hedge and the woods in pieces**: fewer triangles in every view that looks out, for up to 15 more draws outdoors
  and 6 more in the sun's pass.

### The long visit

`51-soak` goes round one page again and again: every panel opened and closed, the house, the track, the three worlds
behind the old gates, the farm. After each round it collects the garbage and prints what the page holds (three.js's
geometries, textures and programs, the document's nodes, its listeners, the script's memory). Past the first rounds none
may go on rising, nor the memory by more than 1 MB a round.
A few rounds every night; a long one by hand:
`SOAK_CYCLES=100 PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test --trace off tests/e2e/51-soak.spec.ts`.
It runs on the drawing-free context, so it counts what the page's own code keeps, not what a graphics card does.

### The panels' debts

What `39-panels` finds today (`DEBTS` in `tests/e2e/39-places.ts`, by place: a kind of panel, the top at rest, the top with a toast, the
edit mode, decorating, Settings, the house's screens (every section of each, a screenful at a time); each the most found at any of its three sizes: 390×844, 844×390, and a 390 px phone with the
interface at Larger, 320 px of design, the least room the game leaves). A place may have no more of a check than it
has today, so a debt only goes down; one with nothing left is paid, and must leave the list (and this table). Mission
07's later changes pay them, and its last one empties the list and makes the checks hard. `PANELS_MEASURE=1` prints
the table and the list as they measure now; `PANELS_SHOTS=1` saves a still of each place at each size
(`test-results/panels`), `PANELS_ONLY=queue,manager` and `PANELS_SIZES=320` measure a part.
It is three files, `39-panels-a`, `-b` and `-c`, each a third of the places dealt in turn (`placesOf`;
`src/panelPlaces.test.ts` holds that every place is in one), so that a push runs them side by side.

The four fit checks (since 08.12) have no debt, so they are hard: words under another thing (`covered`), words cut
short by an ellipsis or their box (`cut`), a button's words on two lines (`wrapped`; one meant so says
`data-two-lines`), a thing past its sheet's edge (`wide`). They found the breakages of 07.12's review by themselves
(the manager's and the shop's rows past the sheet, the buyers' names cut to a letter, price buttons on two lines,
*Done* over the level's road, the level chip's words, titles) before those were mended.

| Check | Found | Where | Paid by |
|---|---|---|---|
| Words under 15 px | 29 | the coop's *Full* 9, the buyers' moods in the line (`.farm-tag`, 13 px) 5, decorating's room tabs 4 (14 px), the level's lines 3, the shop 2, the news 2, the welcome back's *Next*, the daily gift, the goals, the machine and its slot, the edit mode's line of help (13.5 px) | 07 change 10 (the designed cards' words: a design's call) |
| Hit area under 48 px (touch) | 4 | one compass mark covered by its neighbour on the strip, at rest and with a toast; the shop's button of the edit mode and of decorating (44 px tall) | 07 change 10 (an `::after` to 48 px, from outside the border) |
| A good's picture not a `GoodPic` | 9 | the contractor's 6 (`ItemPic` outside a button), the place's head 1, the goals' and the level's prizes, the coop's line | 07 change 7 |

Paid on 23.11 (34 hit areas): an `::after` is placed from inside its box's border, so the bordered ones (the top's tanks,
the wardrobe's tabs, the paint swatches) grow by their border's width more; the goods' pictures, the shop's dots, the
order board's *Put in* and the compass's marks got one; the decoration shop's tabs got their top margin back; the
machine's level and the tool's good came above what lay over them.

Paid in v1's last steps (the panel-debts' fixes: the order board's and the wardrobe's tabs, the
order card's ✕, every panel's ✕, the coop's good and the machine's level grown to 48 px; the buyers' moods at 13 px,
no longer under 13): every sheet's ✕ and back (`.mp-round`, a 48 px hit area under a
finger like `.btn.small`), an owned row's words (its picture faded, not the row: the car's *You are here* and the
dealer's *On your car* read at full contrast), the baskets' names at 15 px (the silo's goods, the welcome back, a
season's arrival), the season's goods as `GoodPic`, and the top's second loop (the attention budget, `src/ui/calls.ts`).

### When the layout changes

Coordinates of the TV, notebook, lamp, door and island come from `src/data/layout.ts` / `screens.ts`; if furniture
moves, adjust the teleport positions in `02-interactions` and `04-physics`. Failures keep a trace and screenshot in
`test-results/` (`npx playwright show-trace <trace.zip>`); CI uploads them as an artifact.
