# New content: a folder each

A new good with a recipe, a crop or a piece of decoration is **one folder here and one picture**. No other file is
edited by hand: the game's tables (`src/farm/data.ts`, `decor.ts`, `unlocks.ts`, the models, the tests) take the folders
in through two lists a script writes. So many agents can each add things at the same time.

| You write | What it is |
|---|---|
| `src/content/<id>/row.ts` | the thing's numbers and words, plain data (it may only `import type`) |
| `src/content/<id>/model.ts` | its model from the sculpting kit |

| A script writes | With |
|---|---|
| `src/content/rows.ts`, `src/content/models.ts`, a good's `kept.json` | `node scripts/content-index.mjs` |
| `src/assets/items/<id>.webp` (a good, a crop) or `src/assets/decor/<id>.webp` | `scripts/render-item-art.mjs` |

## The steps

1. Choose the id: the folder's name. A good or a crop is `plum_tart` (its unlock card then says "Plum tart"), a
   decoration `garden-bell`. An id is in players' saves for good: never rename one that was published.
2. Copy the template below into `src/content/<id>/`, change it.
3. `node scripts/content-index.mjs`
4. `npx vitest run src/content` says in words what is still wrong, with the number to write: the price, `maxAsk`, `weight`,
   levels with room, the feet. (The picture is missing until the next step.)
5. Its picture (this opens a browser: inside the lock, where your brief names one). Then look at the picture and at the
   sheet: does it read at 24 pixels, is it seen from its best side?
   `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium node scripts/render-item-art.mjs --serve --only <id> --shot /tmp/sheet.png`
6. `npx tsc --noEmit && npx oxlint && npx prettier --write src/content/<id>/*.ts` and
   `npx vitest run src/content src/models src/farm` (its `save.kept.test.ts` names what is new in the
   save: raise `SAVE_SHAPE`, list it there). Commit the folder, the two lists and the picture.

After a merge, or a conflict in `rows.ts` or `models.ts`: take either side and run step 3 again. If two agents took the
last room of one level, or one's good goes into another's, step 4 says so.

## A good with a recipe

`machine` is one that is there: `oven`, `dairy`, `kettle`, `salads`, `juicer`, `pickler`, `loom`, `sandwiches`, `cask`,
`starter`, `soups`, `pizzas`, `roaster`, `snacks` (not the `mill`: it only turns one good into another). `needs` takes any good's id, on **one line**. The price is
never yours to choose: it follows from what goes in and the time (`src/farm/economy.ts`), the test prints it.

`src/content/plum_tart/row.ts`

```ts
import type { GoodRow } from '../types'

export const row: GoodRow = {
  kind: 'good',
  name: 'plum tart', // "1 plum tart": lower case, 15 letters at most
  plural: 'plum tarts',
  machine: 'oven',
  needs: { cherry: 4, blueberry: 4, flour: 1, butter: 1 },
  seconds: 25 * 60,
  price: 227,
  maxAsk: 1,
  level: 34,
  cake: { top: '#8c3a5e', dots: '#5a1f3d', pie: true }, // only the oven's: how it looks in its mouth
  colour: '#8c3a5e', // its sparkles
  weight: 1272,
}
```

`src/content/plum_tart/model.ts`: about 0.25 m across, standing on y = 0 round the origin.

```ts
import { ellipsoid, lathe, merge, rgb } from '../../lib/sculpt'
import { grounded, PASTRY, pieDish } from '../../models/kit/goods'
import type { PictureView } from '../types'

export const make = () => {
  const dish = pieDish(0.11, PASTRY)
  const filling = lathe(
    [
      [0, 0.03],
      [0.108, 0.034],
      [0.104, 0.052],
      [0, 0.058],
    ],
    { seg: 28, steps: 1 },
  ).fill(rgb(0x6e2548), 0)
  // six half plums round one, each sunk into the filling
  const plums = Array.from({ length: 7 }, (_, k) => {
    const a = (k / 6) * Math.PI * 2
    const r = k === 6 ? 0 : 0.066
    return ellipsoid(0.026, 0.02, 0.026, 12, 6)
      .place([Math.cos(a) * r, 0.056, Math.sin(a) * r])
      .fill(rgb(0xa8476f), 0)
  })
  return grounded({
    crust: { shape: dish, material: { roughness: 0.8 } },
    fruit: { shape: merge(filling, ...plums), material: { roughness: 0.3 } },
  })
}

/** Where its picture is taken from: degrees round (none: -30) and up (none: 24). */
export const view: PictureView = { el: 38 }
```

A jam is one line: `export const make = jamJar(rgb(0x6e2548), rgb(0x8c3a5e), true)`; a cake `cake(sponge, icing, top)`.
What the goods share is in `src/models/kit/goods.ts` (cake, jam jar, preserving jar, bottle, salad bowl, pie dish, folded
cloth, berries, lemon slices). Use it before making your own.

## A crop

It is also the good its harvest gives: it is kept in the silo, sold, asked for and in the album by itself. A price in whole
coins that nets what its time is worth: the test says about how much. A crop of twenty minutes or more has `water: 1`.

`src/content/beetroot/row.ts`

```ts
import type { CropRow } from '../types'

export const row: CropRow = {
  kind: 'crop',
  name: 'beetroot',
  plural: 'beetroots',
  seedCost: 6,
  growSeconds: 1800,
  yield: 3,
  price: 17,
  water: 1,
  season: 'autumn',
  bed: { cols: 4, rows: 2, dx: 0.38, dz: 0.36 }, // the bed is 1.7 by 0.85 m
  level: 15,
  colour: '#a02c58',
  weight: 608,
}
```

`src/content/beetroot/model.ts`: `make` is the good (for its picture and the market's shelf), `parts` what its plant is
made of (each named starting with the crop's id; `max` is how many 25 ripe beds put: here 25 × 8 plants × 1 root),
`grow` puts one plant's parts on the soil. `grow` may also put the garden's own parts (`KINDS` in `src/models/crops.ts`:
the melon's leaves are the pumpkin's) while their `max` is enough.

```ts
import { lathe, merge, rgb, tube } from '../../lib/sculpt'
import { around, LEAF, leaflet } from '../../models/kit/crops'
import { grounded } from '../../models/kit/goods'
import { c, easeOut, hash, smooth } from '../../models/kit/growers'
import type { CropPartDef } from '../../models/crops'
import type { Grower } from '../../models/plants'

/** A root 1 across, its middle at the origin, the stub of its stalks on top. */
const root = (seg: number) =>
  lathe(
    [
      [0, -0.75],
      [0.06, -0.55],
      [0.34, -0.36],
      [0.5, 0],
      [0.38, 0.34],
      [0, 0.42],
    ],
    { seg, steps: 2 },
  )

/** The good: one beetroot lying a little over, three leaves on it. */
export const make = () => {
  const leaves = Array.from({ length: 3 }, (_, k) => around(leaflet(0.13, 0.06, 0.02, 6).fill(rgb(0x4f8a34), 0), -1.1, (k / 3) * Math.PI * 2, [0, 0.035, 0]))
  const stub = tube(
    [
      [0, 0.03, 0],
      [0, 0.055, 0],
    ],
    0.014,
    { seg: 8, steps: 1, caps: [true, true] },
  ).fill(rgb(0x8a2a50), 0)
  const body = root(28).place([0, 0, 0], [0, 0, 0], [0.13, 0.13, 0.13]).fill(rgb(0x8a1f4a), 0)
  return grounded({ beetroot: { shape: merge(body, stub), material: { roughness: 0.6 } }, leaves: { shape: merge(...leaves), material: { roughness: 0.6 } } })
}

export const parts = {
  // (white with tint 1: the grower gives it its colour)
  beetrootRoot: { make: () => root(10).paint(() => [1, 1, 1], 1), max: 200, material: { roughness: 0.6 } },
  beetrootLeaf: { make: () => leaflet(1, 0.42, 0.25, 4).paint(() => [1, 1, 1], 1), max: 800, material: LEAF },
} satisfies Record<string, CropPartDef>

/** g: from 0 (just sown) to 1 (ripe); seed: 0 to 1, each plant its own. */
export const grow: Grower = (p, x, y, z, g, seed) => {
  const s = 0.2 + 0.8 * easeOut(g)
  for (let k = 0; k < 4; k++) p.put('beetrootLeaf', x, y, z, -1.15 + hash(seed, k) * 0.3, (k / 4) * Math.PI * 2 + seed * 5, 0, 0.15 * s, c(k % 2 ? 0x5fa040 : 0x7a3a4a))
  const r = 0.11 * smooth(0.3, 1, g)
  if (r > 0) p.put('beetrootRoot', x, y + r * 0.35, z, 0, seed * 6, 0, r, c(0x8a1f4a))
}
```

## A decoration

`set` is where the shop shows it: `lights`, `paths`, `yard`, `plants`, `straw`, `harvest`, `ribbons` or `year` (with a
`season`: sold only in it). `feet` is its ground, `body` what you bump into (leave it out for what is walked over or
under), both half sizes in metres. A tree says `tree: true`; a path tile, a fence or a flat piece says so in its `feet`
(`src/farm/layout.ts`, `DecorFoot`). Prices are 20 to 400. One that is given and never sold (a villager's last wish) says
`given: true` and `level: 1`.

`src/content/garden-bell/row.ts`

```ts
import type { DecorationRow } from '../types'

export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Garden bell', // sentence case
  set: 'yard',
  price: 170,
  level: 16,
  paint: 'wood', // the part the player may paint (leave it out: it is not painted)
  feet: { hx: 0.25, hz: 0.2 },
  body: { post: [0.7, 0.08] },
  weight: 196,
}
```

`src/content/garden-bell/model.ts`: metres, the ground under its middle at the origin, its front towards +z. A part for each
material, two or three in all (each is a draw).

```ts
import { lathe, merge, rgb, tube } from '../../lib/sculpt'
import { beam, IRON_MAT, WOOD } from '../../models/kit/decor'
import { slab, type Structure } from '../../models/structures'

export function make(): Structure<'wood' | 'bell'> {
  const post = slab(0.05, 0.05, -0.02, 1.4, 6, 8).place([-0.12, 0, 0])
  const arm = beam(-0.15, 0.22, 1.36, 0, 0.03, 0.03)
  const bell = lathe(
    [
      [0, 1.2],
      [0.05, 1.19],
      [0.07, 1.08],
      [0.11, 1.0],
      [0.09, 1.0],
      [0, 1.1],
    ],
    { seg: 14, steps: 1 },
  ).fill(rgb(0xc99a3a), 0)
  const hanger = tube(
    [
      [0.1, 1.35, 0],
      [0.1, 1.17, 0],
    ],
    0.012,
    { seg: 5, steps: 1, caps: [true, true] },
  ).fill(rgb(0x3b4a41), 0)
  return {
    // (tint 1 on the part that is painted, 0 elsewhere)
    wood: { shape: merge(post, arm).paint(() => WOOD, 1), material: { roughness: 0.8 } },
    bell: { shape: merge(bell.place([0.1, 0, 0]), hanger), material: IRON_MAT },
  }
}
```

### One that gives light

It is of the set `lights` and has a `light`; its glowing part is named `glass`, on `GLASS_MAT`, `FIRE_MAT` or `PAPER_MAT`,
with `castShadow: false`. `light.y` is the glass's middle (and `light.at` its middle along x, when it hangs to a side).

`src/content/stone-lantern/row.ts`

```ts
import type { DecorationRow } from '../types'

export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Stone lantern',
  set: 'lights',
  price: 220,
  level: 17,
  feet: { hx: 0.26, hz: 0.26 },
  body: { post: [0.4, 0.2] },
  // its height, how bright, how far (m), how much nearer it counts than it is, its colour, its painted pool (m); a flame
  // wavers: flicker: 0.2
  light: { y: 0.61, intensity: 6, distance: 5.5, weight: 0.6, colour: 0xffb86a, pool: 1.3 },
  weight: 288,
}
```

`src/content/stone-lantern/model.ts`

```ts
import { merge } from '../../lib/sculpt'
import { GLASS, GLASS_MAT, pyramid, STONE, STONE_DARK } from '../../models/kit/decor'
import { slab, type Structure } from '../../models/structures'

export function make(): Structure<'stone' | 'glass'> {
  const foot = slab(0.2, 0.2, -0.01, 0.12, 6, 12)
  const column = slab(0.09, 0.09, 0.1, 0.44, 6, 12)
  const table = slab(0.18, 0.18, 0.42, 0.5, 6, 12)
  const roof = pyramid(0.24, 0.7, 0.92)
  const stone = merge(foot, column, table, roof).paint((_x, y) => (y > 0.69 ? STONE_DARK : STONE), 0)
  const glass = slab(0.12, 0.12, 0.49, 0.73, 6, 12).fill(GLASS, 0)
  return { stone: { shape: stone, material: { roughness: 0.95 } }, glass: { shape: glass, material: GLASS_MAT, castShadow: false } }
}
```

## Making the model well

- The kit is `src/lib/sculpt` (`lathe`, `tube`, `loft`, `ellipsoid`, `blob`, `blade`, `merge`; `.place(at, rot, scale)`,
  `.fill(colour, tint)`, `.paint(fn, tint)`), with `mix`, `slab`, `grain` in `src/models/structures.ts`. Good examples: the
  folders here, `src/models/goods.ts`, `src/models/decor.ts`.
- Every piece sinks a little into the next (a loose piece fails), every open end is closed (`caps: [true, true]`) or
  buried, and the lowest point is on the ground.
- Triangles are counted: about 1,500 for a good, 600 for a decoration; the test's limits are 3,000 and 1,750.
- What a decoration draws is counted over the whole farm (`tests/e2e/05-budget-and-fallback.spec.ts` puts one of each
  kind down). The sun's map has room (what stands still casts as one mesh), the camera's view less: two parts, three at
  most. Only the part that makes its shape casts, every other part has `castShadow: false`. If that walk goes over, say
  so with its numbers in your report: never raise a ceiling and never leave your piece out of the walk.
- It must read as what it is at 24 pixels on a phone: one clear shape, two or three colours.

## What a folder cannot do

A new machine, an animal, a fruit tree, a piece that bears a good, a new season or set: these
are still rows of the tables (`.claude/rules/farm.md`, `.claude/rules/decor.md`). A recipe that players already have
does not just change its needs: `src/farm/recipes.kept.test.ts` says how (before its first merge, delete its
`kept.json` and run step 3 again).
