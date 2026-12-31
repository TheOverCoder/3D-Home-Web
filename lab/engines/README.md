# The engines

Things made out of numbers: a list of settings, named styles, dice, and one function that makes the thing. What is kept or
sent is a recipe of a few words; the thing is made from it in the page, in the game's own parts and materials.

| Folder | What it makes |
|---|---|
| `../people` | people: body, face, hair, how all of it is put together (its own README) |
| `clothes/` | garments no one made before, sewn in the page (`tailor.ts`: in a Worker, so the picture never stops), and the kept ones (`library.ts`) |
| `cloth/` | cloth, stitches, colours that go together, whole outfits |
| `motion/` | how people move |
| `buildings/` | houses, shops, barns, castles, stations, a house in a mushroom; what stands in lines (`line.ts`: walls, fences, paths, bridges) and what stands outside (`yard.ts`: wells, stalls, carts, swings, boats) |
| `nature/` | trees, bushes, flowers, grasses, rocks, water's edge, in their seasons and ages (`crown.ts`: leaves), and a patch of land with them on it |
| `furniture/` | what stands in rooms, and a room set with it |
| `tools/` | what is held in a hand: hoe, can, basket, crate, cup, umbrella |
| `place/` | a whole place from one number: ground, houses, trees, paths, people at their work, or a room and who is in it. It makes nothing of its own: it asks the others |
| `life/` | who lives in a place: what may be done, by whom and why, as rows; who plays a written day (`play.ts`) and tells it (`tell.ts`). What writes and judges it is the game's own, `src/life`: the contract (`rows.ts`), the writer (`write.ts`), the reader (`read.ts`), the judge (`rules.ts`), how heavy a thing is for whom (`load.ts`), who looks at the player, greets or steps aside (`notice.ts`) |
| `base/` | what all of them share |
| `page/` | the one page with all of them. Its "i" (`info.ts`) reads every row and recipe as it is: a new act, tag or kind is in it by itself, with whoever speaks of it; only a field with no Hebrew name shows its own (`WORDS`) |
| `checks/` | what looks at the others and says what is wrong, for the page's tab "בדיקות" and the terminal (its own README: how one is added) |
| `sim/` | the simulator behind the page's tab "סימולטור": acts that a hand chose, on whom, each judged by the tests' own judge (`acts.ts`), and a place that lives a few days, asked when they did it and why not (`world.ts`) |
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

**From afar.** Buildings, lines, yard things and nature have `grow(values, seed, fine)`: 1 is the whole thing, 0.3 the same
one for 40 m and more. A building there has about a third of its triangles; a jetty or a stone wall saves little.
`stageLand` (`nature/land.ts`) chooses it for each plant by how far it stands from the eye.

**A new kind of place** is a row in `place/themes.ts`: the looks of the other engines that go together there, what may stand in
its yard's middle (`heart`), who is a guest among its houses (`guest`), what people do. Where a yard thing stands (by a wall,
beside a way, over it, at the water) is `WHERE_OUT` in `place/engine.ts`; the grass between is `place/cover.ts`.

**How people move** (`motion/`). `gait.ts` walks and runs, `rests.ts` stands and sits, `acts/` are what they do. `ways.ts`: every
one of these has several ways, and each person has some of them for good, by their number, age and build (`waysFor`), or by hand
(`Wish.moves` in `../people/engine/people.ts`); `actOf` gives an act the way of whoever does it. A new way is a row there and needs
no other change. Who they are goes over all of it (`Wish.moves.temper`: a whole character, or four numbers out of the traits,
`src/life/temper.ts`): `howOf` there says how a temper does anything, `temper.ts` here puts it on any act, and `like` and `SUIT` in
`ways.ts` say whom a way suits. `apart.ts` keeps arms, body, legs and what is held out of each other after every pose; `apart.test.ts` tries it on
every act and four bodies.

**Weight, hands and doors.** `tools/heft.ts` says how heavy and how thick everything held is; `src/life/load.ts` turns kilos and someone's
strength into one share, which the writer (who may, how fast) and the body (`motion/load.ts`: the lean, the lift, the arms) both read.
What is too heavy for one is a scene's `haul`: two come, lift together and walk its way (`life/bear.ts`, `motion/two.ts`). A hand closes by the
thickness (`grasp` in `../people/engine/hold.ts`). What opens has a `handle` mark, and `motion/open.ts` moves the leaf and the hand together.
Who looks at whom, greets and makes way is `src/life/notice.ts`, the same in the game.

**A living place** (`life/`). `place.make({ ...values, life: true }, seed)` has what the five need; `worldIn` (`of-place.ts`) makes a
world of it, `begin` and `write` write timed moves on from any moment, `stir` cuts the day where the player or the weather does
something. Everyone else only reads: `read.ts` is the one place that knows how a way is walked. A new thing to do, scene, life or
event is a row; `faults` (`rules.ts`) says what is wrong with a written day, whose and when. In every test of them. `hunt.property.test.ts`
throws anything at many towns for two weeks, with a judge of its own; what fails prints the line that shows it again. `src/life/care.ts` keeps how
neglected each thing is by who looked after it (`World.left`, `caresOf`), and `place/tended.ts` tells that to the place that is drawn.
Where many come together (`privy` in `place/themes.ts`: how often) a booth stands in the yard (`buildings/yard-privy.ts`); a thing's `door`
(`base/thing.ts`) is its leaf by itself, which `PlaceStage` swings for whoever goes through. What somebody keeps to by their number (a kind to
smoke) is `keeps` in `motion/needs.ts`; an act that is not done with that kind gives way to its `instead`.

**Years and neglect** (`base/wear.ts`, `src/lib/sculpt/matter.ts`). Every part says what it is made of (`is`), and `AGEING` how that
ages: the shader does the look, `wear(thing, years, neglect, seed)` what leans, hangs or falls. 0 and 0 is the thing itself.
Mending is the same numbers going down.

**A place is made as new and kept afterwards** (`place/keep.ts`): `keep(plan, { all, own }, seed)` makes again only the things whose state
changed, and `PlaceStage.stand` draws it in the old one's stead. What is left undone is one number or one of six (`STEPS` in `base/keep.ts`:
clear, wash, roof, boards, paint, plant), and each step takes back only its own (`base/restore.ts`; an entry of `later()` says its `step`).
`place/neglect.ts` grows what takes over, `base/joins.ts` puts irons and knees where parts meet, `place/wealth.ts` makes the same place poor or
rich, `place/weather.ts` is its rain, snow and season.

## Looking at it

`node lab/engines/shoot/shoot.mjs <engine> <picture.png> 24` (its options are at its head; `night=1` lights what glows);
people with `shoot/people.mjs`, whole places with the same tool and `shoot/place.ts`. Pictures decide, not the code.

The page: `node lab/people/build.mjs <folder>` builds it, with all it needs beside it. On it `window.engines` goes from a
script to any tab.
