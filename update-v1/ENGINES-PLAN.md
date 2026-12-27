# Plan: the engines (people, clothes, cloth, motion, buildings, nature), and a world that runs by itself

> The first part is built (history, with its decisions). **"The next wave" at the end is a proposal of 27.12.2026: nothing
> of it is built, and it waits for the user's yes.**

Written on 26.12.2026, after four research agents and three trials of our own. **Approved the same day, with a furniture
engine added**; built in `lab/engines` (its README says what each one is) beside the character engine (`lab/people`). An engine makes models from numbers, in the lab, ahead of time; the game downloads
what was chosen, so an engine adds nothing to a phone's work by itself.

## Is a clothes engine the right way?

Yes, as a layer over the garment makers we have, not as a foreign engine.

- **No ready engine fits.** The serious ones (GarmentCode, FreeSewing) give flat sewing patterns, which then need a cloth
  simulation, a lighter mesh and bones. Ours already gives a finished, light, moving garment. We take their lists of settings
  and their way of choosing at random (a weight for each setting, bad pairs refused and drawn again).
- **Trial 1, random garments:** 48 made by a short script over `wear.ts`, about 2.5 s each, on twelve bodies: all could be
  worn with no mending by hand. What looked poor was the cloth: few patterns, one size of each, colours that clash.
- **Trial 2, stitches:** five kinds (running, double, zigzag, blanket, cross) drawn by the material from the distance to the
  seam, kept as a signed number in each corner. Clean on bent knees; no picture files, no more triangles. From further
  off a stitch melts into a thin coloured line, so its kind is seen only near: the wardrobe, a talk, a film.
- **Trial 3, sitting in a skirt:** solved and in the engine (`Person.seat`).

## What the character engine lacked

All of it is built now but the last point. Done first: sitting in a skirt or a coat; cloth between the legs of wide trousers; ten sliders of the body's own proportions.

1. **Movements**: only standing, walking, waving, talking, sitting. Work, carrying, dancing: the motion engine.
2. **Holding things**: no fixed place for a tool, a basket, a bag.
3. **A light version** for people far away and crowds (one person is 20-28 thousand triangles).
4. **Fixed names** for parts and a version of the recipe, before any save holds one.
5. **Slots**: gloves, bag, watch, necklace. **Skin**: freckles, moles, make-up. **Hair**: its length and volume.
6. **Swing** of long hair and skirts, only for people near the camera.
7. A measure on a real phone: until now only software drawing was measured.

## Where it stands

All of them are built, each in two rounds, and joined on one page: people, clothes, cloth and colours, motion, buildings (with
lines and what stands outside), nature (with a patch of land), furniture (with whole rooms), hand tools, and whole places,
fifteen kinds of them and the inside of a house. Checked in the lab only, drawn in software: what they cost on a real phone
is not measured, and nothing of them is in the game yet. What to join to the game first is the user's to say.

## Five engines, built side by side

Each is a folder of its own, so no two agents write the same file. First, by one hand, the shared ground: a setting as a row
(range, usual value, weight, lock), dice from a number, a recipe with a version, a triangle ceiling, the page's tabs.

| Engine | What is set | From others | What it gives |
|---|---|---|---|
| **1. Clothes** | length, width, flare, sleeve, neck, collar, cuff, hem, opening; pockets, buttons and patches placed by x, y, z, turn and size | GarmentCode's and FreeSewing's settings (ideas) | New garments without modelling: shops, seasons, uniforms, prizes |
| **2. Cloth, stitches, colour** | pattern, its size and turn, prints, kind of stitch, thread colour; whole palettes with roles | palettes to pick from (MIT data); weave formulas from Material Maker (MIT) | The most variety for the least download; curtains, rugs and sofas too |
| **3. Motion** | which clip, pace, mood, what the hands hold | Mesh2Motion: some 250 human clips, CC0; each clip's origin is checked before use | People who dig, water, carry, sit, dance; feet on the ground, tools in the hand |
| **4. Buildings** | size, floors, roof, walls, windows, doors, porch, sign, wear; fences and paths along a line | none fits; the French town file for its settings (ideas) | Houses, barns, shops, stalls for the village and new maps |
| **5. Nature** | kind, age, thickness, crown, season; rocks, bushes, flowers; rules of where each stands | tree.js (MIT), tried first outside the game | Trees that are not copies, and a place filled in one press |

By the lead meanwhile: points 2-7 above, and the joining.

**Together:** one number makes a place: 4 and 5 build and plant it, the character engine peoples it, 1 and 2 dress everyone in
colours that belong there, 3 gives each their work.

**Later, not now:** animals (the game's own are good), terrain (small gain on small maps).

## What every engine owes

- Random inside named styles ("old barn", "Sunday clothes"), never every slider at once; a sheet of 200 for the eye.
- At most one strong colour and one bold pattern on a person; top and trousers apart in lightness, or clearly a set.
- Tests: any mix of settings gives a whole model under its ceiling; the same number gives the same model.
- No new package in the game; anything borrowed passes `REUSE.md`. Nothing enters the game before the user has seen it.

## Avoid

LYGIA (not for commercial use), ZzArt (all rights reserved), LAFAN1 and Bandai Namco motion (not for commercial use),
Mixamo (raw files may not be handed out; a web game does), Infinigen (heavy, realistic), wave function collapse (needs a
full tile set first).

Not verified: licences on sites closed to us (Quaternius, 100STYLE, CMU), the quality of the clips, anything's cost on a phone.

---

# The next wave: a world that runs by itself (proposal, 27.12.2026)

The aim: a place made from one number whose people live a day in it, by our rules, with nobody writing what happens. First in
the lab as a full simulation; into the game only after the user has seen it run and said yes.

## What was measured, and what it changed

Trials of 27.12 on the build machine, not on a phone; the scripts were thrown away.

| Measured | Found | So |
|---|---|---|
| Pieces inside one thing (furniture) that are near each other | 1034 of 1120 pairs go into each other, on purpose (a leg is rooted in its seat); in yard things 2048 of 3015 | "Whatever is not declared is forbidden" is wrong inside a thing: thousands of false alarms. `checkPieces` (loose, open, floating, sunk) already guards the inside |
| Hard things in 24 whole places (426 things: houses, trees, furniture, fences; leaves and small plants left out) | 6 pairs go into each other: a trunk and a house's edge (3), small furniture and pots (3) | A rule of placing, not an engine of repair |
| Leaves, grass and flowers (14 places) | nearly all of the 158 crossings | Soft in soft is nature: allowed |
| A person's movement, a frame | 0.14 ms walking, 0.19 ms at an act | The body is the dear part, deciding is nearly free: who is far is moved seldom or not at all |
| Our own way-finder (`src/lib/route/path.ts`) over 60 m with obstacles | 0.5 to 0.8 ms a way, 5 at worst | No new package for finding a way |
| Marks on made things in those 24 places | 415; 114 already say what is done there (`act`), 101 more are seats | Half of "things that can be used" exists |
| A place made | 0.17 s | It need not be saved: its number and what changed in it are enough |

## Does it work? A throwaway trial of the idea (27.12)

Four people, 11 places as the engines make them today, two weeks each, nothing drawn. What a thing offers was read off its
marks; the hours and the needs were a small table by hand.

| How they choose | Asleep at 3 at night | Ate at noon | Different acts a day | Same act twice running |
|---|---|---|---|---|
| needs alone | 37% | 67% | 10 | 2% |
| needs, weighed by the hour, and memory | 75% | 97% | 13 | 1% |
| **a plan of the day, needs in its free hours, and memory** | **100%** | **100%** | **13** | 6% |

- **Needs alone, as this plan had it first, do not make a day.** A plan of blocks (sleep, meals, work, free) does, and the
  needs choose inside the free ones. One is late for work only if a need is very strong.
- It is cheap: 10 ms for a day of four people, ways included.
- **It found a fault by itself:** in one place of the 11 all four were shut in and could reach nothing (on the trial's
  coarse grid; to be looked at in step 2). The last row's 100% has that place in it, its people standing where they slept.
- **What is short is offers, not a mechanism.** In 39 places not one thing answers fun or talk by itself, and in 26 none
  answers food (the places' own list of doings covers a part). So most of the work is rows, and rows are quick.
- It is crude: people went through one another, and hunger was not tuned. It shows the way, not the finished thing.

## What is not built after all

- **A big engine of matter that finds and mends.** In its place a small table (step 1).
- **navcat or another way-finder.** Ours is quick enough and needs no new package. Missing is what comes after the way:
  people who give way, doors, a queue, a seat that is taken.
- **An engine of goods and crops.** `src/content` already is one: a folder a good, held by its test.
- **Animals and vehicles, for now.** The game's own serve the simulation. They come once a day runs whole, if still wanted.
- **A second economy, calendar or events.** The farm's rules (`src/farm/state`), prices, seasons, the week's events, the
  story's chapters and the talk are rows already: the world asks them.

## The one idea that saves the most: whoever acts, acts through one door

Today buyers, shoppers and clerks, strollers, animals and the films' people each walk by code of their own (`state/buyers.ts`,
`script.ts`, `strollers.ts`, `wander.ts`, `film/solids.ts`). Every new person means new code, and every fault is mended five
times. So:

- **A person is a row:** who they are, their needs, their hours, their home and work.
- **A thing offers:** its mark says what can be done there, what need it answers, how long, what it takes and gives. A new
  bench, stall or well works at once for everyone, with no change to any person.
- **A day is a plan of blocks**, a row for each kind of life (farmer, baker, child, old person), a little different for each
  one. So where someone far away is at three o'clock is *read from the plan*, not simulated: a whole town costs nearly nothing.
- **One chooser** for the free hours, by need, distance, what one is like, what was done lately, and a little chance. It takes one of the best few, never always
  the very best, so people do not all do the same.
- **The world does not know that it is drawn.** Rules in plain data, in a file with no three.js, stepped by a number of
  seconds. So a month runs in a test, the same number gives the same month, and the picture is only a reader.

## The steps

**1. The shared ground** (the lead alone)
- `world/contract.ts`: person, offer, clock, event, what is saved. All others build on it, so one hand writes it.
- Matter, as a small table: hard, soft, leaves, cloth, flesh, earth, water. Each engine says its own once; leaves are known by
  their material (`foliage`). From it: what may go into what between two things, how heavy it is to carry, how a step sounds.
- The placing asks the table before it puts a thing down: another spot, a step aside, or another throw. Done once, when the
  place is made, on boxes; the exact look at meshes stays in the tests.
- W14 and W16 of `ISSUES.md` are closed here.

**2. A thin slice, whole** (the lead alone)
- One yard, four people, one day, with everything in it but little of each: a clock, plans, needs, offers, ways, giving way,
  one event. A place must answer every need and let everyone reach it: checked when it is made.
- On the engines' page, with a pace button and a tap on a person that says what they want and why they chose it.
- **Measured on the user's phone here**, before anything is made wider. What it says decides how many people are near and
  whole, how many are light, and how many are only a row.

**3. Wider, side by side** (three agents, each in a folder of its own)
- *Getting about:* doors, queues, narrow ways, two at one seat, in and out of houses.
- *Life:* many more offers first (fun, talk, food), then needs and habits; work and rest; friendships; what was yesterday is remembered.
- *Events:* a chooser over rows (when it may come, whom it needs, what it changes), over the week's events, the letters and
  the goals that exist; quiet days and lively days in turn.

**4. The full simulation** (one agent who builds, one who only hunts, and is not told what to expect)
- Hundreds of worlds, weeks each, with nothing drawn. Rules that must hold every minute: nobody stuck, inside a wall or in two
  places; nobody forever hungry; no goods or coins out of nothing; not everyone at one act; no two days the same.
- A fault names its world's number and minute, so it is seen again at once. This is the watcher that was asked for: it finds
  by itself, and mends by itself only where mending is safe (another spot, another throw, another way, a new choice).
  A fault in a rule is reported, not hidden.

**5. Into the game** (only after the user's yes)
- One kind of walker at a time, the old code taken out as each moves over: strollers first (nothing hangs on them), then
  buyers, shoppers and clerks, the village. The farm's numbers do not change: `src/sim` holds the pace before and after.
- Kept in the save: the world's number, its people's rows and what changed. Never the place itself.

## Why in this order

The thin slice is the change that saves the most: what does not fit together, or is too heavy for a phone, shows with four
people and one yard, not after five engines were made wide. Three agents and not more: the first two steps lean on each other,
and the build machine takes one heavy run at a time.

## Risks

- **A phone.** No engine was measured on one. Step 2 is there for this; if it is heavy, fewer whole bodies near, never fewer
  people.
- **Dull or mad days.** Rules alone may give either. The lines "not everyone at one act" and "no two days the same" are tests,
  and the user's eye on the slice decides.
- **"With no code"** has an edge: new people, things, offers and events are rows; a new *kind* of act (a movement no one has)
  is still made by hand.
- **Two worlds side by side.** Until step 5 is done the game has the old walkers and the new. A kind moves over whole or not
  at all.

## Ready-made, looked at

- **Rapier** (in the game, 0.19.2): how deep two shapes are in each other, weight, friction. Kept for what falls and rolls; it
  does not know what is allowed, and nothing of cloth was found in it.
- **navcat** 0.5.0 (MIT, three days old), **recast-navigation** 0.44: good, not needed at our sizes. Look again for a town of many
  floors.
- **fast-check** (in the game's tests): plays random moves and, when a rule breaks, shortens the story to the few moves that
  break it. This is the ready-made part that saves the most in step 4; the farm's rules are already held by it.
- **A language model writing while we build, never while one plays.** Rows of offers, plans, events and lines are written ahead in
  numbers, and the simulation throws out what breaks a rule. In play it is no: on a server each word costs money and needs a
  network (a retelling of the Stanford town was some $18 a day for 25 people); on the phone the smallest models are a
  download of 250 to 700 MB, and iPhones close a page that takes that much.
- **AI Town** (MIT): a town of talking agents, but it needs a server and a model for every talk. No.
- **VirtualHome, BEHAVIOR-1K** (MIT): lists for robots at home: what can be cut, filled, lit, and what is put on what. They
  do not say which need a thing answers or for how long, know little of a farm, and our marks already say what is done. No.
- **The American Time Use Survey** (free to use): how people really spend a day. Its site turns programs away and the open copy
  has no hours in it, so it was not tried; the small table by hand was enough. Only if days feel wrong.
- **yuka** 0.7.8 (2022): no release for four years. **koota**: the rules already are plain data.
- **S4R** (research, 2026): shrinks things that overlap and lets them grow apart. An idea for later, if places get crowded.
- **The Sims' way** (things offer, people choose by need) for the free hours, and **Skyrim's** (blocks of the day in order) for
  the rest: the two patterns taken here, as others have described them.
