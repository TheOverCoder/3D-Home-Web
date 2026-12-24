# Plan: the portals and the endless world ("The wilds")

Written on 22.12.2026 by a planning agent; **approved by the user the same day, with the three gates
as in the next section**, and built on 22 and 23.12 (`src/wilds`).
**The rules in force are `.claude/rules/wilds.md`**; this file is the design and its reasons. From "1. The player's side"
on it is the plan as first written, and the build differs in places. **Verified** means I read it in the code or on the npm registry / Context7. **Estimate** means my judgement. Every hour figure is an estimate.

## The three gates as built (the user's decisions of 22.12, completed by a design agent)

What this section says holds over anything below it. The user: the desert as recommended; the second gate an open world
that stays as it is, no missions, with a place to plant found now and then and a bag that is costly to upgrade (20
places, to 50; past 50 very costly, to 100); the third a village whose people ask for things from the farm; every gate
from level 30; whatever was missing, an agent was to add.

- **One engine** (`src/wilds`: `cells`, `worlds`, `generate`, `stream`): a gate is a row of `WORLDS`, with its own seed.
  Chunks of 32 m, seven by seven round you; sites (at most one in a cell of 96 m) wholly inside their cell; moods blend by
  dice. The same world for every player, never saved. What is found by name (`places.ts`) is held by a frozen test:
  farms have crops in those glades. No package: none met the bar of `REUSE.md`.
- **No weather or seasons there in v1**, the sun's shadows over the gate and the village's square only (the farm's box),
  soft shadows elsewhere, no real lamp lights.
- **The desert.** Free walking; a challenge once in 5 hours of the farm's clock (away too), the camel train, the
  buried map and the caravan's lamps by turns. Nothing can be lost: time up, leaving or closing the page pays what was found; the wait starts at
  the first find. About ten minutes of a level-30 income, no XP. Finishing whole gives the next of five desert
  decorations (clay jar, potted palm, tent canopy, camel statue, brass lantern).
  - *Camel train:* five camels 60–200 m out, 4 minutes (the clock stops under a card). `sized(0.5)` and a chest's roll each.
  - *Buried map:* a sketch map, no mark; a warm hint after 60 s, a mark after 3 minutes; `sized(3)` and four rolls.
  - *The caravan's lamps:* seven lamps on a ring of some 390 m out of the camp and back, each a little farther than the
    last (about 26 to 77 m); only the next one shows, by a glow and a tall beam the haze does not hide. 60 seconds and 15
    more for each lit (150 in all; a runner needs about 115); `sized(0.4)` each, a chest's roll for every second and the last.
- **The wild country.** Glades (about 40% of the cells, one always straight out of the gate) with four places to plant:
  one press plants one crop in all four at the farm's seed price; it grows `max(2 h, growSeconds)`, no watering, stays
  ripe for ever; at most 12 glades planted at once. Small things to pick in one chunk of five (mushrooms, a new good at
  12 coins; blueberries, raspberries, a log), back after 8 hours.
  - *The sights* (23.12): four places worth walking to, one in each cell of 160 m (one about every 230 m of a walk, all
    four kinds round the gate): the hollow oak you walk into (8 mushrooms), the fallen mill by its pond (4 planks), the
    stone ring with flowers in its middle (3 sunflowers), the bee tree with its hives and ladder (3 jars of honey). Each
    find is one press, whole into the bag, there again after 5 hours. They stand only where the world had clear ground.
  - *The bag:* one good a place; 20 to 50 in six steps of 5 (2,500 · 4,000 · 5,500 · 7,000 · 8,500 · 10,000), 50 to 100
    in five of 10 (20,000 · 30,000 · 40,000 · 50,000 · 60,000). Back on the farm it empties into the silo and the barn by
    itself as room comes; what does not fit stays in it.
- **The village.** Six cottages round a square; the first is open, the rest bought (4,000 · 7,000 · 10,000 · 13,000 ·
  16,000). A cottage whose villager asks has a "!" over it, and so has the villager; behind every door one room (a short
  curtain). A request: up to three goods, twice an order's pay, 20 XP over the sale's own, and one thing (materials,
  goods or a decoration), shown before you agree; paid from the silo and the barn at once. It stands 2 h, bought up to
  4, 6, 8, 12 (3,000 · 6,000 · 9,000 · 12,000); then the house is quiet 45–120 minutes, and one time in four stays quiet
  for as long again.

## The user's decisions so far (22.12)

- **One engine for all three gates.** The streaming engine and the region generator are built once and serve every
  gate: a gate is only a row (its region, its level, the cell it lets you out at). No gate gets code of its own.
- **A new package is allowed** for any of the three parts (the streaming engine, the region generator, the challenge)
  **where it is really safe and really saves work**: it passes the vetting of `update-v1/REUSE.md` (licence, no
  install scripts, size, how alive it is, exact version in `.npmrc`, its row on `src/deps.allowed.json`) and what it
  saves is days, not hours. This replaces the agent's "no new package" below, which stays as its own finding: nothing
  it looked at met that bar yet.
- **Where the gates stand does not matter to the user:** the street's south end, as planned, unless the build finds a
  better spot.
- **The challenge is not chosen.** The agent's research looked for packages for the engine only; for the challenge it
  put three ideas together from what the game already has and looked for nothing outside. A second research round,
  on the challenge alone, is owed before one is built (stage 6).

## 1. The player's side

- **Where.** A round stone plaza, "The old gates", at the south end of the street on the farm map (about x −36…−24, z 40…52): one new row of `LOT_ROWS` plus a data file. You walk there, or tap its compass mark. The exact spot must be held by a test like `stroll.test.ts` (off buyable land and the tractor's track).
- **Cost to farm views.** It is 48 m or more from the garden, so the existing haze rule (`strollReach.ts`, tall things reach 49 m at `HAZE` 0.04, verified) puts nothing of it in views from inside the farm. From the lane's west end it adds about 4k triangles (estimate). Views from the plaza back at the farm add to debt D9 unless D9 is paid first (stage 0).
- **Three arches, each a row** (region, level, exit cell). The desert opens at level 30; the other two stand sealed until their regions exist.
- **Before level 30.** The plaza is walkable and the arches are dark, with a `LockTag` "30". A new `world:desert` row in `UNLOCKS` (the `DRIVE_OPENS` pattern, verified) gives the "Unlocked!" card, the level card's line and *what is next*.
- **Entering.** Action button at the lit arch → `changeMap` curtain (verified: it compiles the new map behind the curtain) → an optional 3 s portal film, tap to skip → you stand in a desert camp beside the return gate.
- **The save.** A fourth `Place`, `'wilds'`, saved as `'farm'` exactly like the track (verified). Closing the game there reopens you on the plaza, and the world adds nothing to the save.
- **With no challenge on.** Free walking, photos, camels, nomads and villages. Deeds there fill a new album page "The desert" (first oasis, 1 km walked, …), which gives a garment by the album's existing rule.
- **The 5-hour rule.** `farm.wilds.wait` is 18,000 s, counted in `grow()` like the chests' wait (verified: `growChests` in `tick.ts`). So it runs while away, up to the 24 h cap, and never reads the wall clock.
- **While waiting** the player sees:
  - a chip on the arch and on the caravan leader ("in 3 h 12 min");
  - a compass mark when it is ready;
  - a welcome-back row;
  - a pinned "Always: The wilds" row on top of Farm news.
- **Beside the week's events.** It is not a row of `EVENTS` (those are weekday boosts the admin page edits). A week event could boost it later.

**Challenge ideas**

| | Idea | Uses | Verdict |
|---|---|---|---|
| A | **The lost caravan.** Five crates fell off the camels within about 250 m. The compass leads to each, one press picks it up, 4 minutes. Each crate is one prize roll; all five add a bonus. Time up: you keep what you found. | Walking, compass walk-to, one button, the chest model, `rollChest`, `give` | **Recommended.** Most reuse, no way to lose, and it makes you cross about 8 chunks. |
| B | Oasis delivery by car through flag gates | `src/drive` vehicle and `run.ts` | Later: a vehicle on streamed ground is the riskiest part. |
| C | Round up strayed camels that follow you to a pen | `wander.ts` plus new follow code | Later: charming, needs new AI. |

**Rewards (estimate, to tune with `npm run sim`).** About 10 minutes of level-30 income per challenge: coins `sized`, goods, materials, and desert-only decoration pieces as `given` rows (clay jar, potted palm, camel statue, tent canopy). The five-crate bonus is always a piece not yet owned. No XP, as with chests.

## 2. The streaming engine

**One engine for every gate.** What follows is built once; the three gates differ only by their rows (section 3).

**Core idea: a chunk is data, not meshes.** Every kind (house, tent, palm, camel…) is one `Parts` crowd mounted once when the map comes in. A chunk is only a list of placements. This gives:
- pooling for free (fixed `max` per kind);
- no geometry or material made in play, so no compile hitch;
- a chunk that costs well under 1 ms (estimate), so **no worker**.

**Numbers**
- **Chunk:** 32 m.
- **Alive at once:** 5×5 = 25 chunks of data on every tier and device; colliders only for the inner 3×3.
- **Why not by tier:** tier changes mid-play would pop the world in and out, and "Quality first" forbids holding less. A desktop 7×7 ring with thinner haze can come later as a `profile` row.
- **Draw distance:** the haze. Each kind is put only within `hazeReach` (reused as is). With the player's haze off, this map keeps a haze floor (as `hazeShare()` does for the track) so the ring's edge never shows.
- **Making chunks:** `chunkOf(seed, cx, cz)` is pure and deterministic, at most one a frame from a nearest-first queue. An LRU keeps 64 chunks of data (under 1 MB). A chunk is let go one ring late so a border walk does not thrash.

**Endless, honestly.** Cells are integers and generation runs in JS doubles. The scene is re-centred every 1,024 m at a chunk border, in one frame (root group, body, 9 collider bodies), so float32 never sees more than about 1.1 km (0.1 mm steps). The hash repeats only after 2³² chunks.

**Ground.** Flat: one cuboid as on the farm (verified: `Ground.tsx`). Dunes are scenery ridges you walk round. I do not recommend a heightfield for v1, although `HeightfieldCollider` exists in the installed rapier wrapper (verified): the body is a floating capsule that a 9 cm step already throws (W10), and walk-to and soft shadows assume flat ground.

**Shadows.** Soft blobs (`shadowPart`), as in the park, because the sun's box is fixed at the origin (verified). A sun box that follows you is a later stage.

**Way home.** A return gate at the camp, a permanent "Home gate" compass mark with distance, and a Return button that works anywhere. `groundRects()` becomes a window round the player, so the camera clamp, safety net and walk-to keep working (verified readers: `Player.tsx`, `route/walker.ts`).

**Budget.** Target is 120k triangles and 250 draws for the camera or less, with a sun pass of 0 (estimate). It is held two ways:
- **By construction:** each kind has a weight, each chunk a cap, and a property test runs over thousands of cells.
- **By poses from fixed seeds** (`__home.wilds.stand(seed, cell, pose)` plus `settle()`): the camp, the densest village a unit test finds, a region border and open dunes. These go into `05`'s walk, `16-view` and `27`, at the three sizes. This avoids repeating the track's debt D7.

**Reused as is:** `changeMap`/`travel`, `Parts` (view test, far copies, idle LOD queue), `strollReach`, the kit's `noise3`/`fbm3`/`random` (verified in `sculpt/core.ts`), `surface()`, the people engine and strollers' scripts, `Herd`/`wander`, the chest model, `rollChest`, `give`, the compass and walk-to, `LockTag`.

## 3. The region generator

- **A region is a row:** ground tint and surface, haze share and colour, kinds with density, clump and minimum gap, village rule, animals, people, ambience, weather (the desert never rains).
- **Choosing a region:** two slow noise fields (heat and wet, about 600 m wavelength) index a small table. Regions come out 400–800 m across. A radial mask makes each portal's exit its own region.
- **Borders:** over a 48 m band the ground's vertex colours blend. Each scattered point picks its region by dithered weight, so kinds interleave. Villages appear only where a region's weight is above 0.8.
- **Same seed, same world:** everything comes from `hash(seed, cell, salt)`.
  - Small things use a jittered grid per kind. A point depends only on its own grid cell, so chunk borders are seamless with no neighbour lookups.
  - Big things (village, oasis, camp) use a 128 m feature grid, at most one per cell and kept off its border. Scatter stays out of their footprints.
- **Shared or per farm:** one world for every player (a constant seed). Challenge sites are rolled on each farm's own dice.

**Desert: new sculpt models** (triangles at full detail are estimates; far copies are automatic)

| Model | Triangles |
|---|---|
| Mud-brick house ×3 (flat, domed, two-room) | ~900 each |
| Tent | ~500 |
| Camel (parts like the cow) | ~1,400 |
| Date palm | ~700 |
| Acacia | ~600 |
| Dune ridge ×2 | ~250 |
| Dry tuft | ~40 |
| Clay jar | ~120 |
| Gate arch | ~1,200 |

Reused: the well (`decor.ts`), bank rocks, the fire pit, the chest.

**Next regions:** steppe (grass, yurts, horses); pine highlands (the existing pines, cabins, snow patches); salt lake shore (the park's water material, reeds, flamingos).

## 4. Reuse

| Candidate | Licence · size · last release | Would save | Cost / fit | Verdict |
|---|---|---|---|---|
| The kit's `noise3`/`fbm3`/`random` (in the repo) | — | The noise and the dice | 0 KB | **Use** |
| three 0.186.1 `examples/jsm/math/SimplexNoise.js` / `ImprovedNoise.js` (installed, verified) | MIT · 15 KB / 3 KB source | A smoother noise if wanted | 0 new packages | Fallback |
| [simplex-noise](https://www.npmjs.com/package/simplex-noise) 4.0.3 | MIT · 0 deps · no install scripts · 109 KB unpacked · 2024-07-26 | ~0.5 h | Passes vetting on paper; seeded by the kit's `random` | Only if dunes show grid artefacts |
| [poisson-disk-sampling](https://www.npmjs.com/package/poisson-disk-sampling) 2.3.1 / [fast-2d-…](https://www.npmjs.com/package/fast-2d-poisson-disk-sampling) 1.0.3 | MIT · 42 KB (1 dep) / 16 KB · 2022 | ~1 h | Sequential, so not seamless across chunks; 4 years stale | No: a jittered grid is 30 lines |
| [procedural-terrains](https://www.npmjs.com/package/procedural-terrains) 2.1.0 | MIT · 6.1 MB · dep fflate · peer three ~0.185.1 · 2026-11-24 (project 2 months old) | Looks like days | Its own terrain, water, clouds and workers, outside the kit, haze rule, far copies and budget counts; hills the body cannot walk; peer excludes 0.186 | No |
| [three.terrain.js](https://www.npmjs.com/package/three.terrain.js) 3.1.1 | MIT · 325 KB · 2026-08-27 | 0 | One heightmap mesh, no streaming | No |
| [@three.ez/instanced-mesh](https://www.npmjs.com/package/@three.ez/instanced-mesh) 0.3.16 | MIT · 873 KB · dep bvh.js | 0 | Duplicates `Parts`; would break what 16 and 27 count | No |
| [wavefunctioncollapse](https://www.npmjs.com/package/wavefunctioncollapse) 2.1.0 | MIT · 34 KB · 2021 | 0 | Needs authored tiles and rules; a village is 4–9 houses round a well, about 60 lines | No |
| [workerpool](https://www.npmjs.com/package/workerpool) 10.0.3 / [comlink](https://www.npmjs.com/package/comlink) 4.4.2 | Apache-2.0 · 619 KB / not read | 0 | No worker needed; Vite has native workers if ever | No |

**The agent's recommendation (replaced by the user's decision above: a package is allowed where it is really safe and really saves work): no new package.** About 300 lines of our own (cells and stream ~150, regions and scatter ~150) on engines the game already has. A terrain repo would not save time here: the hard parts (per-model culling, far copies, haze reach, counted budgets, the map change) are already the game's, and a repo would bypass them.

**Not verified:** advisories, tarball contents and gzip sizes (no `npm pack` allowed); comlink's latest fields; the three.js forum ("Eternal Ride" post), because `discourse.threejs.org` is blocked in this session.

**Marked option (an idea, not a repo):** the world's seed could turn every Monday by the date alone, as the market mood does. A new world each week, the same for everyone, home gate always at the origin. That is one constant to change later.

## 5. The build

| # | Stage (each playable or testable alone) | Hours | Files | Checks |
|---|---|---|---|---|
| 0 | Pay D9: haze reach for the farm's own crowds | 4–6 | `parts.ts`, `strollReach.ts`, farm crowds | 05 walk, 16, 27 |
| 1 | Pure engine: `src/wilds/{cells,regions,generate,stream}.ts` | 6–8 | new | Unit and fast-check: determinism, seamless borders, chunk cap, far cells |
| 2 | The map with placeholder boxes: `Place 'wilds'`, lazy `Wilds.tsx`, ground, re-centre, colliders, way home, `__home.wilds` | 8–10 | `core.ts`, `data/maps.ts`, `Maps.tsx`, `maps.ts`, `travel.ts`, `world.ts`, `sunBox.ts`, `saveKeys.ts`, `useGameFree.ts` (24 files name `'track'` today, verified) | New `50-wilds` and its area row; `29-maps` |
| 3 | Desert models | 10–14 | `src/models/desert.ts`, gallery, checks, weights | `12-models`, weights |
| 4 | Desert region live: rows, camels, nomads, sound, haze | 8–10 | `src/wilds/*`, `audio` | Poses in 05, 16, 27 |
| 5 | Plaza, level 30, entering | 6–8 | `lot.ts`, `data/gates.ts`, model, `unlocks.ts`, interactable | Lot unit test, `36`, `25`, `48`, plaza poses |
| 6 | Challenge, 5 h rule, rewards, news row, away row, album page | 10–12 | `farm/wilds.ts`, `state/wilds.ts`, `rules.check.ts`, news, away, `album.ts`, `decor.ts` | Unit, random-player moves, unit coverage, sim tuning, `50-wilds` |

**Total:** about 50–65 hours.

**In parallel, no shared files:** stages 0, 1, 3 and the data and model half of 5. Then 2 → 4 → 6 in order.

**Also owed:** a `.claude/rules/wilds.md` and its row in CLAUDE.md's table (`src/instructions.test.ts` holds it).

## 6. Risks and open questions

| Risk | How it is held |
|---|---|
| Phone memory | No per-chunk meshes or textures; fixed crowd capacities; data LRU under 1 MB |
| Compile hitch in a new region | Every kind a portal can reach is mounted and compiled behind the curtain (as its frames draw: `forPlay`, `src/lib/programsFor.ts`); v1 has no real lamp lights there, so one set of programs |
| Save size | About 60 bytes (`wait`, counts, pieces found); the world is never saved |
| Budget and D9 | Chunk cap by property test, fixed-seed poses, stage 0 first |
| Collider churn, walk-to grid rebuilt at each chunk crossing, Rapier D6 | Inner 3×3 only; anchors stay; time it at 4× CPU throttle as 05 does for weather |
| The re-centre frame | At a chunk border; a pose compares the picture before and after |

Your phone check (Balanced 58 fps at about 69k triangles and 286 draws) is in the same class as the wilds' target. That is an estimate, to be measured with a `?check` step for the wilds.

**Questions for the user** (each default lets work start without waiting)
1. Approve "no new package"? **Answered 22.12: a package is allowed where it is really safe and really saves work.**
2. The plaza at the street's south end, reached on foot? **Answered 22.12: the place does not matter; as planned.**
3. First challenge "The lost caravan", worth about 10 minutes of income per 5 hours? **Open: the challenge is being
   researched again (see the decisions above).**
4. One shared world for all players? *Default: yes; the weekly-world option stays open.*
5. v1 look: flat ground with dune scenery and soft shadows, with real hills and following sun shadows as a later stage? *Default: yes.*

## 7. The challenge: second research round (22.12, a research agent; not approved, nothing built)

**Its recommendation: no package, and a rotation instead of one challenge.** One small framework, "the caravan's
errands", carries several challenge kinds; each 5-hour entry rolls a different kind on the farm's dice (never the same
twice running, as the chests' `last` does). Launch with two kinds (*the camel train*, *the buried map*); *photo
safari* next. If only one is wanted: the camel train.

**Packages for the challenge: nothing meets the bar** (registry facts read on registry.npmjs.org; tarballs, gzip sizes
and advisories not checked).

| Candidate | Facts | Would save | Verdict |
|---|---|---|---|
| yuka 0.7.8 (game AI steering) | MIT, 0 deps, no install scripts, 1.03 MB, last release 2022-09-17 | 4–6 h (estimate) | No: four years without a release, its own vector classes beside `wander.ts`, hours not days |
| `ecctrl/vehicle` (ecctrl 2.0.2, already installed) | MIT, fits three 0.186 / R3F 9 / rapier 2.2 | 0 | No: `src/drive/vehicle.ts` is already tested |
| three-boids 0.0.7 | MIT, three ^0.165, all releases in three days of 2024 | 0 | No: hobby project |
| rot-js 2.2.1 / maze-generation 4.0.0 | BSD-3 2.56 MB / MIT | 1–2 h | No: a maze is about 40 lines |
| three-pathfinding, navcat, recast-navigation | MIT | 0 | No: `src/lib/route` finds ways |
| enable3d 0.26.1 | LGPL-3.0, own physics | 0 | No |
| Sheepdog Sim (an R3F herding game) | AGPL-3.0-or-later | — | Licence off the list |
| SnowGlider, pmndrs/racing-game, Cuberun, ZigZag | whole games, licences not all confirmed | — | Reference only |

No open-source camel or horse riding, sandboarding, fishing, metal-detector or photo-scoring mechanic for three.js
turned up.

**What loved short activities share** (from search summaries only: the agent opened none of the pages): long timers
bring players back; small finds keep travel alive; no fail state; movement itself as a reward; photos scored by pose,
size and placement, or not scored at all. A new place alone wears thin (the criticism of random islands), several
short activities paying one currency hold better.

**Six concepts** (hours are estimates; the shared framework is about 8 h on top of which each comes: the 5-hour wait,
sites from the world's feature grid, the timer chip, the end card, prizes through `give`, the news and welcome-back
rows, the album page, the random player's moves).

| # | Concept | What you do | New | Hours | Risk |
|---|---|---|---|---|---|
| 1 | **The camel train** (launch) | Five loaded camels strayed about 250 m out; the compass leads to each, one press takes its rope and it falls in line behind you; walk the line home in 4 minutes. One prize roll a camel, all five add a piece not yet owned; at time up the camels in your line count | Trail-following (about 80 lines: camels step where you stepped) | 8–10 | The re-centre must shift the trail; five camels are about 7k triangles |
| 2 | **The buried map** (launch) | No compass mark: a sketch map drawn from the chunk's data (well, houses, palms, an X); within 7 m the chest's glint and tink take over; three digs | A 2D canvas map (about 150 lines), a dig press | 8–10 | Reading it on a phone; a "warm" mark after 60 s |
| 3 | **Photo safari** (bold, next) | Four desert animals (fennec, oryx, hoopoe, lizard); running scares them; the action button is the shutter; 1–3 stars for size, facing and centring; album tiles, sharing | Four models, a scoring function, shy behaviour | 14–18 | Model hours; scoring must feel fair |
| 4 | **The gallop** (bold, later) | Ride a camel through flag gates between landmarks for a medal | Open-ground gates (`run.ts` is bound to the track's loop) | 14–18 | The highest: a vehicle over streamed colliders |
| 5 | **The dune sled** (boldest, later) | Slide down a great dune, steering through palms, collecting jars; no crash | Real hills (20–28 h) or a scripted rail (14–18 h) | 14–28 | Reopens the flat-ground decision |
| 6 | **The casbah maze** | A roofless mud-brick maze, new each time; prizes in dead ends, the big one at the heart | A wall kind and its colliders | 10–14 | Collider churn, the walk-to grid |

Rewards for all six as planned: about 10 minutes of level-30 income an entry, desert-only pieces, no XP. Against the
plan: stage 6 was 10–12 h for the lost caravan alone; the framework with concepts 1 and 2 is about 24–28 h.

**Its questions** (default yes): launch with the rotation of two; photo safari as the next kind; nothing can be lost
(at time up you keep what you brought); safari photos get 1–3 stars, never a fail.
