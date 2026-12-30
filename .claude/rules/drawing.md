---
paths:
  - "src/lib/visibility/**/*"
  - "src/lib/sculpt/**/*"
  - "src/lib/{batch,boxProject,graphics,gpuProbe,lightLevels,proceduralTextures,programsFor,realTextures,profile,studio,textureBudget,world}.ts"
  - "src/scene/**/*"
  - "src/models/**/*"
  - "src/content/**/*"
  - "src/fx/**/*"
  - "src/film/**/*"
  - "src/debug/**/*"
  - "src/drive/**/*"
  - "src/farm/life/pose.ts"
  - "src/wilds/**/*"
  - "src/data/{sunBox,sunCheck,layout,buildings,lot}.ts"
  - "src/farm/{BedMarks,Chests,Chickens,Corner,Cows,Dealer,EditMode,Estate,Garden,GardenGate,Gates,Ground,Herd,Land,Mailbox,Market,MarketPlates,OrderYard,Park,Places,Plants,Sheep,Stroll,ToolStands,Visitors,Workshop,decorScene}.tsx"
  - "src/farm/{balloon,decor,decorModels,landGeometry,marketGoods,marketPeople,strollPeople,strollReach,useMachine,wander}.ts"
  - "src/farm/car/Car.tsx"
  - "src/home/**/*.tsx"
  - "src/home/shell.ts"
  - "tests/e2e/{05-budget-and-fallback,12-models,26-counting,27-far-copies}.spec.ts"
  - "tests/e2e/16-view*.ts"
  - "tests/e2e/nullgl.js"
---

# What is drawn: the budget, the drawing pass, models

## The budget

- Budget (`05-budget`): measured over a walk (the rooms, each doorway with the door shut and open, the garden door, the
  gate, the yard, third person, decorating) with the farm at its fullest, at 640×360 and at a phone's drawing buffers
  (487×1055 upright, 1055×487 sideways), on the drawing-free WebGL context (`tests/e2e/nullgl.js`: three.js counts on
  the CPU, the same as on a real one — `26-counting` holds them side by side — at full speed: the whole walk in about a
  minute, so locally after any drawing change too). The camera pass stays under 250,000
  triangles and 700 draws, and the sun's shadow pass, counted on its own, under 150,000 and 250. A view over it is a
  debt listed in 05 (and `tests/README.md`) with its reason and what it measured as its ceiling: a ceiling is never
  raised silently, a new feature may add a debt when paying it now would cost more than it is worth, and a paid one
  leaves the list. `BUDGET_MEASURE=1` prints the table without the checks; `?debug&stress=10` is ten times the farm,
  reported there. What counts draws into a picture of its own gives it the real picture's height
  (`src/debug/countingTarget.ts`): the far copies are chosen by it. The market is measured at its fullest that play can reach in its own views (`marketFill`: shelves
  full of the heaviest good, its most shoppers inside); elsewhere it stands quiet, so no view depends on when a
  shopper walks through its door.

## The graphics' switches (src/lib/graphics.ts, src/scene/useGfx.ts)

- A quality (Fast, Balanced, Best: the tiers low, medium, high; Auto is the governor's) gives every switch its value
  for this device (`profile`, `tierGfx`); a switch the player set by hand in Settings → Graphics stays over it
  (`settings.gfx`, `gfxOf`), and picking a quality lets them go. The scene reads `useGfx()` only, never the tier for
  one of these: sharpness (the drawing buffer's pixels a CSS pixel, held under the tier's pixel count: `dprFor`),
  shadows (off, or the sun map's size), soft shading (the AO), lamp light (how many real lights), smooth edges (MSAA
  on a computer; on a phone SMAA or FXAA in a pass of its own, the last: `Effects.tsx`'s `EffectGroup`) and glow. Each
  row says what it costs in speed (`GFX_ROWS`, `COST_WORD`), heaviest first. A new thing that costs a phone frames is a
  row there, with its value on every tier of `profile`.
- A phone draws sharp (1.25 to 2 buffer pixels a CSS pixel) and smooths its edges in a pass; the governor sheds
  sharpness first (`squeezeSteps`) and never a switch set by hand. The far copies are chosen as at the size the budget
  is measured (`profile.copiesAt`, 1.25 on a phone; `pass.ts`), so a sharper screen draws the same triangles.
- A first visit asks the browser's WebGPU adapter what the device is (`gpuProbe.ts`: `classOf`, `startFor`) and moves
  Auto's start a tier, once, before play; the game itself draws with WebGL (the materials' `onBeforeCompile` chunks and
  the effects have no WebGPU form yet).
- A thing that changes which lights shine (the farm's lamp lights) changes every lit program: both sets are compiled
  at the warm-up (`addWarmVariant`, `src/scene/Warmup.tsx`) and one made in play is compiled before it shows
  (`warmVariantNow`), never at the first frame that needs it. Switching the sun's shadows changes every program at
  once: the new set is made a program at a time while the old picture stays, and the switch waits for it
  (`warmAllNow`, `Lighting.tsx`).
- A shader is compiled for where its picture goes (the screen, or a buffer: another program for the same material).
  Whatever compiles ahead does it as its frames will draw: `forPlay` for the game's (into the effects' buffer),
  `forFilm` for a film's (to the screen, tone-mapped) — `src/lib/programsFor.ts`; a bare `compile` makes programs no
  frame uses, and the real ones stall the first frame that draws them (seconds on a phone). `24-day` holds that
  nothing lit is compiled as night falls; the phone check (`?check`) counts the shaders each change compiled.
- All of a set compiled at once belongs behind the loading screen or a curtain (`compileScene`). In play a set is made
  a program at a time, the next begun when the last is made, one set after another (`warmVariantNow`, by
  `compileGently` in `src/lib/programsFor.ts`): a phone works through whatever it is handed before it draws the next
  frame. (A device under ten frames a second, a test's software drawing too, is handed the rest at once: judged by the
  shortest of a few frames, `frameNow`, never by the change's own long one.)

## What is drawn (src/lib/visibility)

- A drawing pass leaves out of each frame what cannot be seen, and never changes the picture. First person: the four
  rooms and the outside are cells seen only through the doorways, windows and garden door where the house's shell has
  them (`src/home/shell.ts`, the save's; as built: `src/data/layout.ts`)
  (the kitchen's door shut closes its doorway); every `Parts` crowd draws only its models in view; the sun's shadow
  map leaves out the casters under the ceilings that no window lets sunlight reach, and is kept between frames while
  everything that moved is out of it (`src/scene/Lighting.tsx`). Third person, decorating, the edit mode and first
  person outdoors: the crowds' view test, and the house's walls hide what lies wholly behind one opaque piece of them
  (`walls.ts`; a wall fading hides nothing). A thing drawn without the depth test (the aim marker) shows through
  walls, so neither the walls nor the rooms' portals ever hide it: only the camera's own view test. In first person in
  the house the walls still judge what is outdoors (what the portals let in through a window). The rooms, portals and
  the sun's culling are the house's map's; on the farm only the walk-ins' walls hide things. A walk-in building adds
  its walls as another source, and while its doors are shut it hides everything wholly inside its rooms from an eye
  outside (its `enclosure`). The walk-ins' shells cast into the sun's map through one mesh (`castAsOne`, `LotShells` in
  `src/scene/WalkIn.tsx`): a new walk-in joins it by being a row.
- The frames a second are the player's (Settings → Graphics → Frame rate: 60 by default, or a steady 30 that saves the
  battery: `src/scene/frameRate.tsx`, the loop on demand and a pacer). Whatever holds the frames still (a change of map,
  the warm-up, a film) lets them go with `runFrames`, never `setFrameloop('always')`. `?fps` (any page) shows the
  frames drawn.
- The house's shell (walls, floors, ceilings, doors) is drawn always: it is under `userData.cell = 'always'`
  (`House.tsx`), as is your own body for the camera (the sun judges it like anything in a room: `userData.sun =
  'room'`). What is outdoors is under `cell: 'outside'` (the farm on its map; the house's own garden and
  countryside on the house's). Anything else stands in a room and is judged each frame by where it is now: a new thing in the house needs
  nothing. A new opening is a row in `layout.ts` (where it is built; where it is now is the save's, `shell.ts`); a new
  door that shuts must close its portal.
- A crowd's model is everything put after one `at`: each animal, person or plant gets its own. A part that casts is
  left out like the rest: its shadow is drawn by meshes of its own (below), every model put.
- Far parts of a crowd are drawn as lighter copies (`src/lib/sculpt/lod.ts`, meshoptimizer's simplifier): every part
  gets copies from nearly whole to a few triangles (steps a share of its own size), each moving its surfaces at most a
  known error in which light and colour weigh (every attribute but the position: where a copy is drawn, a change Δ
  across n pixels only where Δ·n < ½). A copy is drawn only where its error is under half a pixel for the game's camera
  (`farEnough`), and only where it saves a draw's worth (`A_DRAW`) across the crowd's instances in view
  (`worthDrawing`). Each copy is measured against the whole part (the simplifier's estimate can run short), and they
  are made in a worker (`src/lib/sculpt/lodWorker.ts`; with none to be had, a step at a time in the page's idle time: the same makings,
  `lodMake.ts`) once a map has loaded (until then a part is drawn whole), once per model:
  what was found is kept by the content it was made from, so a crowd built again (a map gone to again, the market's
  goods) has the same copies at once. Tests make what is pending now (`copiesMade`: a page drawn in software has
  little idle time). Not the pass's: the
  same with it on or off, so `16-view` still compares equal; `27-far-copies` bounds what they change on screen
  (`__home.view.lod` switches them). A new crowd part needs nothing.
- What the haze hides is not drawn: a crowd's model past `hazeEnd` of the fog there is (`lod.ts`: less than one of the
  screen's 255 steps is left of it; 59 m in the player's haze), if its top is under the eye, so that hazed ground is
  behind it (against the sky a shape still shows). It goes with the far copies: the same with the pass on or off, their
  switch, their spec (`27`). A crowd with a part the fog does not touch (`fog: false`) is always drawn.
- Where the simplifier's copies stay heavy (many small pieces: a person's fingers, ears, lids), a part gets a simpler
  one made by hand (`giveSimpler`, `lod.ts`, with the most the two differ by; several in a line, each measured against
  the part itself; a good's or a structure's: `plain`): its copies join the far ones by the same rule. `lod.test.ts`
  measures them both ways against what they say (the people's, the shelves' corn, the beds' stalk and grass blade).
- A part is built near the size it is drawn at: made 1 wide and put at a hundredth of that, it is never far enough
  for a copy (the crops' stalk was).
- You from outside are one of the people (`wearRig` in `src/models/person.ts`, a mesh a part on the rig's joints:
  `src/scene/Avatar.tsx`); first person draws only the arms and hands its camera sees.
- Shadow copies: what casts is drawn into the sun's map by a mesh no camera draws (`src/lib/sculpt/sun.ts`), from a
  copy of its shape measured within half a texel of the sun's sharpest map (`sunLodsOf`, `sunEnough`: well inside the
  shadow's bias), chosen by the sun alone, so the map kept between frames holds. A crowd part that casts needs nothing;
  a model loaded from a file (the furniture, `GlbProp`) casts as one mesh a piece (`castAsOne`), and is drawn by the
  game's camera from its far copies by the crowds' rule (`farFromCopies`, the crowds' eye `farEye`, switched with
  `__home.view.lod`). A softly rounded box (`B`) has no copy of the simplifier's: where one stands on its own, its
  plain box is given by hand (`giveLods`, `plainBox`: the bevel's radius its error; the mill's frame and the oven's
  table, `StillBoxes`). `27` bounds what they change (`__home.view.sunLod`). Something new that stands still casts through one such mesh for all its parts and looks
  (`castAsOne`: the same triangles from the same sides, one draw), as the farm's merged static meshes do (`batchStatic`'s
  `sunAsOne`: one a side; the house keeps its looks apart, as its sun leaves them out room by room).
- On every map but the house's, whatever has stood still for a second casts through **one mesh by itself**
  (`src/lib/sculpt/still.ts`): nothing to register; what moves leaves it at once. A change of
  map takes in what stands there behind the curtain (`settle`; `05` reads the first second); what is put down in play
  casts on its own until it has stood, so a new thing still casts from few triangles.
- The sun's shadow box is the map's (`src/data/sunBox.ts`): the house's ±12 m, the farm's 16⅛ m to the south-west and
  south-east over the lot, its map's texels as many more (`texelsFor`), so a texel is the same size on both. Outside it
  nothing casts there (`inSunShadow`: a soft shadow instead).
- Each good's model has a weight, the triangles it may draw (`src/models/weights.test.ts`): one grown past it fails in
  the unit tests, in seconds; the heaviest good is the one the budget fills the market's shelves with.
- A big thing is built from pieces a few metres across, never one mesh round the farm: one mesh is always partly in
  view, so it is always drawn whole (the hedge and the woods' crowns, `src/farm/Land.tsx`). Each piece is made from
  the same data the one mesh had, with a material of its own made in the one mesh's drawing order (three draws a
  material's meshes nearest first, materials in the order they were made), so not a pixel changes: `16-view`
  compares them (`window.__home.land.whole`). A light thing (the fence, the trunks: a few hundred triangles) stays
  one mesh, a draw costs more than it saves (the trunks one per bark: the birches' is white).
- `16-view` draws the same frames with the pass on and off and requires every pixel, depth and shadow-map texel to
  match (a difference there is a culling bug): a new room or kind of view gets a pose there; the house's doorways,
  windows and garden door are posed from its openings as the save has them (`openingViews`), a changed house too
  (`changeHouse`, also measured in `05`); a walk-in gets
  its poses from its row. `window.__home.view` (?debug) turns the
  pass and its parts off and counts what it left out.

## Making models (src/lib/sculpt, examples in src/models)

- Build from the kit's shapes; close every end that is not buried in another piece (radius 0 at tips, `round`,
  or `caps`). Leaves and other two-sided parts are open by design.
- Surfaces (stone, brick, boards, shingle, bark, clay) come from the material's `surface`, not from extra rings.
- Openings and joins: `subtract` / `union` / `intersect` (manifold-3d) on closed shapes; a model that uses them is
  built after `loadSolids()`.
- Add every model to `src/models/gallery.ts` (`?gallery`) and `src/models/checks.ts`. The checks (loose pieces,
  holes that show, floating or sunk) must find nothing; the e2e suite fails otherwise.
