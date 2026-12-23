---
paths:
  - "src/farm/{decor,layout,edit,charm,decorModels,lampLight}.ts"
  - "src/farm/{decor,layout,edit,charm,lampLight}*.test.ts"
  - "src/farm/{decorScene,DecorShop,EditMode,EditPanel,Places}.tsx"
  - "src/farm/state/{decor,charm}.ts"
  - "src/content/**/*"
  - "src/models/decor{,.test}.ts"
  - "src/assets/decor/**/*"
  - "tests/e2e/{13-layout,33-farm-decor}.spec.ts"
---

# The farm's decoration and the edit mode

## The farm's decoration (src/farm/decor.ts, layout.ts, decorScene.tsx, DecorShop.tsx)

- The edit mode's shop (the bag on its card) sells decoration and, on tabs of their own, fruit trees and bushes, and the
  machines (once each, a `price` on its MACHINES row: `machineShopView`, its card `BuyMachine`; above): a kind is a row
  each in `decor.ts` (name, first price; `nextPrice`: each one dearer than the last, counted from what the farm owns,
  standing and in its store). Its card asks before anything is spent; bought, it stands at the nearest free spot in
  view, picked, to be dragged, moved by the card's arrows (`step`, `src/farm/edit.ts`: half a metre, over what is in the
  way; the keyboard's arrows too), turned or put away into the farm's store (`layout.stored`, put down again for nothing).
- What stands is `layout.decor` (kind, middle, quarter turn, id); each kind's ground is `DECOR_FEET` (fence and hedge
  sections whose ends meet, path tiles that join edge to edge). Places, beds and pieces share one set of rules
  (`canPlaceThing`). A new kind (a light too) is a folder in `src/content`, its row and its model, by the
  steps of its `README.md`; the tables here (`DECOR`, `DECOR_FEET`, `SOLID`, `LAMP_LIGHT`) take it in by themselves.
  A piece given and never sold is a folder too (`given`); one that bears a good or is a fruit plant is still a row of each table, its model in `src/models/decor.ts`.
- Each kind is one crowd and casts into the sun's map (all but the flat ones), from its copies for the sun; a piece
  the sun's map does not reach (`inSunShadow`) has a soft shadow on the ground instead. The lamps' glass glows from the evening (`setSculptGlow`).
- What gives light gives real light from the evening (`src/farm/lampLight.ts`, `Lights` in `decorScene.tsx`): the
  shop's lights (the yard lamp, the path lantern, the string lights, the garden torch, the fire pit, the paper lantern),
  the pumpkin scarecrow's face, and a fire at work (the oven's hearth, the jam kettle's embers: `HEARTHS`). A pool of
  point lights without shadows, as many as the graphics give (`useGfx().lamps`: 2 to 8, 0 is off), moved every third of
  a second onto the lights nearest the eye and faded in and out; hidden by day, so the day's programs and pictures
  are as they were. Each kind's light is its row of `LAMP_LIGHT` (height, how far along the piece its glass hangs,
  strength, reach, colour, a flame's `flicker`, its painted `pool`), a piece's kind its row of `DECOR_LIGHT`: a new
  lamp of the shop says both in its folder's row (`light`), its glowing part named `glass` in its model, the
  row's height and offset the glass's (`src/models/decor.test.ts`). A paper lantern's light is its paint's
  (`lightTint`). A light stands most of a metre from anything pale (over the fire pit, before the oven's mouth): nearer,
  it bleaches it; what glows takes almost none of the light that falls on it (the kit's glow). A light with no real light of its own keeps the pool painted on the ground (an additive disc, in its
  colour), which fades as its real light comes in (`litLamps`); with lamp light off all keep theirs. `24-day` holds
  which are lit.
- A fruit tree or bush is a `PRODUCERS` row whose plants are its kind's pieces standing, in the layout's order; its fruit
  a good of the silo. A piece that gives and is no plant (the beehive) is a `DECOR` row with `bears` (its good, the
  building that keeps it, the most the farm may own) and a `PRODUCERS` row the same way (`BEARER_KINDS`).
- Each kind is in one set of the shop (`set` on its row, `SETS`: the shop groups and counts them). A piece may wear a
  look (`DecorPiece.look`, one of its row's `tints`; kept in the store when put away: `layout.storedLooks`), drawn as
  its parts' instance colour (`lookTints`: no new draw): a painted kind (`paint`, the part a paint covers, tint 1 in its
  model) has a *Paint* chip on its edit card (`paintDecor`: free, no XP, Undo); the season banner (`given`: never sold)
  comes from the season road in its season's two colours. The farm's charm (`src/farm/charm.ts`, `CHARM` rows capped,
  `RANKS`) is words and stars in the news, a rank first reached told once (`farm.charm.told`): never a prize.
- The mill, the loom and the oven are places of the layout, and a built bed moves (`layout.beds`): where one stands now
  is `machinePoint` and `bedSpot`, never the `x`/`z` of `MACHINES` or `BEDS` (where they start).
