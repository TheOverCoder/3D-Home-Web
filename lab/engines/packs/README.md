# Packs: ten new things people do, a folder each

A pack is written in its own folder and nowhere else, so ten can be written at once. The indexes join them; an empty pack
changes nothing.

| File | It says |
|---|---|
| `<pack>/acts.ts` | `PACK`: the movements, each an `act(id, Hebrew, group, seconds, {…})` of `../motion/act.ts`, and what they add to the shared tables: `also` (other ways to do an act there is), `suit`, `carried`, `used`, `grips`, `families`, `faces` (`pack.ts` says what each is) |
| `<pack>/rows.ts` | `ROWS`: who does it, where and why: `row(…)` of `../life/offers.ts`, or of `../life/scenes.ts` for several together, with its words. What no row names nobody does |
| `<pack>/shots.ts` | `SHOTS`: by the act's name, the one to four moments that tell what it is |

`acts.ts` may import from `../motion` only `act`, `math`, `pose` and `pieces`: the rest reads the packs.

## Parts that are made already (`../motion/pieces.ts`)

`joined(…)` makes one row of several of these and your own keys; of two that say one number, the later has it.

- `toMouth({ at: [0.3, 0.5], how: 'thin' | 'cup' | 'bite' })`: what the right hand has, to the lips from 0.3 to 0.5 of the
  round, and down. It is the key `R: ['lips', …]` with its timing, and says its own `meets`.
- `atBasin()`: before a sink, both hands under its tap. In that act a `['room', x, y, z]` place is told from the middle of the
  front edge: aside, over it, on into it. It is right at any height and for a child. It does not move by itself.
- `watching(from, to)`: the eyes stay on the screen whatever the body does. `needs: { fam: 'tv', at: 'stand', far: 2.2 }`.
- `unsteady(1)`: a glass too many over feet that stay. The arms and the story are yours: alone it is too like standing.

What the row says about itself: `meets: [{ u, hand, what }]` (a hand really at a `mouth`, `ear`, `neck`, the other hand's
`thing`, the `piece` it needs), `still: true` (meant to be nearly without movement), `from: 18` (smoking, drink, tipsy: on
the act **and** on every row that names it; `who: 'grown'` is not enough).

A place by the `chest` is in the person's own arm lengths, by the `head` in head sizes: a child's arms are short and their
head is large, so a far `head` place is out of a child's reach.

## What is checked (`pack.test.ts`; the numbers are `LIMIT` and `LEAST` in `look.check.ts`)

On a child, a slim, a strong and a heavy one, the whole round and its seam; what has `upper` also seated and walking:

- a standing foot slides 1 cm at most and is 6 mm under the ground at most; no joint jumps; no arm 3 cm in the body
- a hand is within 6 cm of where it is sent, a thing within 2 cm of the palm, and neither is in the head
- what goes to the lips is within 1 cm of them; every moment of `meets` comes, and is within 1 cm (mouth) or 2.5 (the rest)
- the eyes are on what is watched; some joint turns 0.1 rad, unless `still`
- it is unlike every other act by 0.35 rad (the joint that differs most, over the round; 0.15 for a way of it, in `also`)
- a name of its own, a row that names it, and the age wall

Nothing is let off: no pack adds itself to a list of exceptions here, in `../motion/apart.test.ts` or `touch.test.ts`. Mend the act.

## Learnt by those who wrote one

- An empty hand sent to `lips` stops short of the mouth: a `head` place with `Rtip` about 1.6 reaches it.
- A hand's key set to 0 is said again in the later keys, or it blends towards the next one.
- With one thing in both hands, hands that go up and down apart open a gap: lean the trunk instead.
- On the belly is `rest: 'lie'` with `px` about π; shins bent less than 80°, or the knees turn over.
- An act that waits before it does its thing: `touch.test.ts` reads its first 3.25 s only, so look at the rest in the sheet.
- `odds` on an offer is not "less often": it makes the row one of the rare ones, of which each person throws one a day. What is
  simply done now and then has no `odds`: hours, `gives` and few sorts of spot keep it apart.
- A row at many sorts of spot makes everybody's day alike (`life/hunt.property.test.ts`, "taken for another's"): two or three will do.
- A thing that leaves the hands has a path of its own: `flies(u, figure, r)` (`sport/acts.ts`, the ball). A thing in `both` hands
  that `hangs` goes right round them with `p.Ttl` (the rope).
- Sitting down takes the first two seconds: a bite before 0.3 of a round of 7 s is not at the mouth yet.
- `Rthumb`, `Rpalm`, `Rinto` are ways in the room and not of the head: a turned head (`ny`, `nz`) takes a spoon off the lips. One
  of the three steers a hand; if a thing lies wrong in it, its `grip` in the tool is what to change. `hangs: true` keeps a thing
  level whatever `Rinto` says.
- A door that an act opens: `opens(u)` (`food/acts.ts`, the fridge); the page and the pictures stand the piece by its handle.
- A row does not say its act's tags again.
- `chest` places turn with the chest: a hand that goes straight ahead from a turned trunk needs x outward.
- The blind sheet has other people in it: look at it too, it shows what the named one hides.
- A thing that is missing is made in a file of `../tools/` (see `screen.ts`), with its line in `engine.ts` and `heft.ts`.
- A sort of spot that no row had yet: `../life/rows.test.ts` says in three lines which sorts exist. Never let an act off there.

## How to look

```
npx vitest run lab/engines/packs/pack.test.ts -t smoke      one pack's checks
node lab/engines/shoot/pack.mjs smoke --numbers             the same in numbers, an act a line, and what to mend
node lab/engines/shoot/pack.mjs smoke --out smoke.png       and a sheet: near, and 90 pixels high as on a phone
node lab/engines/shoot/pack.mjs smoke --blind --out b.png   numbers for names, in another order; the key is b.png.key.txt
```

`BAKED` is the folder of baked people (`lab/people/build.mjs` makes one), `BROWSER_LOCK` the lock file that keeps it to one
browser at a time. The numbers do not see whether it is funny, or whether anyone can tell what it is: look at the sheet, first at
its small half. A judge who names each act from the blind sheet has not seen this pack before, and does not get the key.

For whoever puts people in a place: `pieceFor(act)` and `seatFor(act)` of `../motion/needs.ts` say what stands before them and
under them; tell the mover (`before(rim, front)`, `rest('chair', height)`, `look(at)` for the screen).
