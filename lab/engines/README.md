# The engines

Things made out of numbers: a list of settings, named styles, dice, and one function that makes the thing. What is kept or
sent is a recipe of a few words; the thing is made from it in the page, in the game's own parts and materials.

| Folder | What it makes |
|---|---|
| `../people` | people: body, face, hair, how all of it is put together (its own README) |
| `clothes/` | garments no one made before, baked in the page |
| `cloth/` | cloth, stitches, colours that go together, whole outfits |
| `motion/` | how people move |
| `buildings/` | houses, sheds, shops, towers, and what stands round them (walls, fences, bridges) |
| `nature/` | trees, bushes, flowers, grasses, rocks, water's edge, and a patch of land with them on it |
| `furniture/` | what stands in rooms, and a room set with it |
| `tools/` | what is held in a hand: hoe, can, basket, crate, cup, umbrella |
| `base/` | what all of them share |
| `page/` | the one page with all of them |
| `shoot/` | pictures of what the dice make |

## An engine

`<engine>/engine.ts`, its default export an `Engine<Thing>` (`base/engine.ts`):

- `rows`: what it can be told (`base/rows.ts`): a range, a choice, a yes or no, a colour. Labels and headings in Hebrew, short
  and plain. `when` hides a row that means nothing now.
- `styles`: named looks. The dice choose a style and move it a little: they never throw every slider at once.
- `settle`: what does not go together, put right for a hand and the dice alike.
- `make(values, seed)`: the thing. No clock, no `Math.random`: chance only from `dice(seed).of('name')`, so what is added to
  one part later does not change the rest. Milliseconds, not seconds.
- `most`: the most triangles, whatever is asked.

A `Thing` (`base/thing.ts`) is a `Structure` of the game's kit (`src/lib/sculpt`, `src/models/structures.ts`): one part a
material, few of them. Metres, the ground at y 0, the front towards +z, its middle at the origin. It says its `size`, its
`solids`, and `marks`: where one sits, what may stand on it, where the door is.

What every engine owes: `trial(engine, n)` in its own test finds nothing: any mix a hand can reach is whole (no loose piece,
no hole, nothing floating: the game's own model checks), under its ceiling, the same recipe the same thing.

`subtract`, `union` and `intersect` need WebAssembly that the page may not have: an opening is built round, not cut out.

## Looking at it

`node lab/engines/shoot/shoot.mjs <engine> <picture.png> 24` (its options are at its head); people with
`shoot/people.mjs`. Pictures decide, not the code.
