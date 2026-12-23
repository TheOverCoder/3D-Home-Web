---
paths:
  - "src/wilds/**/*"
  - "src/data/{gates,gates.test}.ts"
  - "src/farm/Gates.tsx"
  - "src/farm/wilds*.ts"
  - "src/farm/wildscards/**/*"
  - "src/farm/village/**/*"
  - "src/farm/state/wilds.ts"
  - "src/models/{desert,desertDecor,gate,wildwood,wildSights,wildsKit,wildsWeights,villageHouse,camel,callMark}*.ts"
  - "src/models/rooms/**/*"
  - "src/scene/{skyHere.ts,Lighting.tsx}"
  - "src/lib/route/walker.ts"
  - "update-v1/WILDS-PLAN.md"
  - "tests/e2e/50-wilds.spec.ts"
---

# The wilds: the worlds behind the old gates

- Three gates on the plaza past the street's south end (`src/data/gates.ts`, `src/farm/Gates.tsx`), open from level 30
  (`WILDS.opens`): the desert (a caravan's challenge once in five hours), the wild country (endless, no mission: glades
  to plant and small things to pick, carried in a bag), the village (villagers ask for goods and pay well, straight
  from the silo and the barn). The design and its reasons: `update-v1/WILDS-PLAN.md`.
- The caravan's challenges go round in turns (`RUN_KINDS`: the camels, the map, the lamps): a new one is a kind there
  with its size, clock and prizes, its places from the run's seed (`src/wilds/places.ts`, a salt of its own), its words
  (`src/farm/wildscards/view.ts`) and its trip for the simulated player (`desertTrip`). `DESERT_PIECES` only grows at its end.
- One engine, a row a world (`src/wilds/worlds.ts`: its moods, what is scattered in each, its sites, its ground, its
  haze). A world is worked out from its row and its place alone (`generate.ts`: a chunk of 32 m, a site to a cell of
  96), so it is the same for every player and every visit and nothing of it is saved. **What a place holds may never
  change once players have planted there**: `places.test.ts` holds the glades, the forage and the landmarks as they are;
  a new kind or layer takes a new `SALT`, never the dice of an old one.
- The wild country's **sights** (`sights.ts`: the hollow oak, the fallen mill, the stone ring, the bee tree; one in each
  cell of 160 m, all four kinds in every block of four cells) came into the finished world: `chunkOf` knows nothing of
  them, the scene's chunks are `chunkWithSights`, and `today.test.ts` holds what stood before. They too may never move
  now (`sights.test.ts`). Plans in `sightPlans.ts` (the walls, what you bump into, the find), models in
  `src/models/wildSights.ts`; a find is taken once in `WILDS.refind` (`farm.wilds.taken`, by the sight's cell).
- Only what is round you is made (`stream.ts`: 7 × 7 chunks, one a frame) and only what the haze shows is put
  (`kinds.ts`, by `SHOWS`), a crowd a kind (`Crowds.tsx`). A new kind is a row of `KINDS`, one of `KIND_MODELS` (its
  model, and `most`: how many can be put at once, held by `kinds.test.ts`), and a place in a world's layers. A view
  there stays under 250 draws and 120,000 triangles (`05`): a phone holds sixty frames under that.
- What is for the eye alone is no part of a world and may change at any time: the far ridges and the veil of haze under
  the sky (`ridges.ts`, `Horizon.tsx`: one draw round the eye, in the fog's own colour), the grass near you
  (`Cover.tsx`, `bare.ts`: where none grows), the air's colour (`air`, read by `src/scene/Lighting.tsx`). Small things
  are put to `SMALL_REACH` and grow out of the ground over its last metres.
- The scene is always near its own origin: a point of the world is the scene's plus `wilds.origin` (`here.ts`:
  `toScene`, `toWorld`); it moves under you past `RECENTRE`. Anything put in the scene is keyed by the origin or
  watches `useWildsRev`. Nothing out there casts into the sun's map: soft shadows.
- It is always a clear summer's day or night there (`src/scene/skyHere.ts`), at the farm's own hour.
- The farm's side is `src/farm/wilds.ts` (rules, pure) and `src/farm/state/wilds.ts`: a place is named by its cell
  (`CellId`), so the rules know nothing of the scene. The village asks on the farm's dice: quiet on a ?debug page
  unless `&wilds=on` (`quietWilds`). A run's clock is the scene's (`tickRun`), still under a card.
- The village's houses share one room (`COTTAGE`, `enterCottage`): going in is a change of place behind the curtain on
  the same map, not a walk-in building. Its walls stand only while you are inside: the ground there is
  open country otherwise. What stands in the square is `src/wilds/village.ts`, held by its test.
- A villager is two files of their own, by their id: one in `src/farm/village` (the goods they like, their lines, their **wishes**)
  and one in `src/models/rooms` (their room, from the pieces of `kit.ts`, with its solids and its weight). A wish comes
  after `WILDS.wishEvery` favours, once the farm knows its goods; it pays `WILDS.wishPay` (its goods
  counted as worth `WILDS.wishLeast` at least; a favour's are worth `WILDS.favour`) and gives its own thing (a
  piece of decoration only as a `given` row, one villager's alone); passed, it comes again after one more favour. The
  farm remembers only how many were granted (`farm.wilds.ties`): **never reorder a villager's wishes, add at the end**.
  Table, chair and door stand in the same place in every room, and the way from the door to the table stays clear.
- Walking to a mark goes in legs there (`legTo`, `src/lib/route/walker.ts`): the way is found over the ground there is.
- `__home.wild` (the scene: `stand`, `sites`, `enter`, `leave`) and `__home.wilds` (the farm's side) for the specs:
  `50-wilds`.
