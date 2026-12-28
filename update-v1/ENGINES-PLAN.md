# Plan: the engines (people, clothes, cloth, motion, buildings, nature), and a world that runs by itself

> The first part is built (history, with its decisions). What comes after it, a world that runs by itself, is
> planned in `WORLD-PLAN.md` and not built.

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

# The next wave: a world that runs by itself

**The plan is `WORLD-PLAN.md`** (28.12.2026, waits for the user's yes). Here is only what was measured and looked at for it.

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

## Ready-made, looked at

- **Rapier** (in the game, 0.19.2): how deep two shapes are in each other, weight, friction. Kept for what falls and rolls; it
  does not know what is allowed, and nothing of cloth was found in it.
- **navcat** 0.5.0 (MIT, three days old), **recast-navigation** 0.44: good, not needed at our sizes. Look again for a town of many
  floors.
- **fast-check** (in the game's tests): plays random moves and, when a rule breaks, shortens the story to the few moves that
  break it. This is the ready-made part that saves the most in finding faults; the farm's rules are already held by it.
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
