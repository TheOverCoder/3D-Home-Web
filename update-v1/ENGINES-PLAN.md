# Plan: the engines (people, clothes, cloth, motion, buildings, nature)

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
