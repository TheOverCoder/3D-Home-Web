# People: the engine, and the first sample

Nothing here is in the game or in the lab's build.

## The engine (`engine/`)

One body, made once; every garment, hairstyle and accessory is a part made once for that body. A person is a **recipe**:
numbers for the figure and the face, and the parts worn with their colours. The engine bends the parts to the figure, leaves
out what is covered, colours it and joins it all into one skinned mesh (one draw, about 20–28 thousand triangles).

- `parts.ts`: the catalogue. A new garment is a row here; `people.ts`: the twelve, as recipes, and `person()`.
- `shape.ts`: how height, age, build and weight move the body and whatever lies on it, so no garment is ever fitted again.
  `faceFields.ts`: the face's sliders and its movements. `head.ts`: the head itself.
- `rules.ts`: what goes over what and what does not go together; `dress.ts`: putting on and taking off (nobody is ever left
  undressed), a random person from a number, and reading a person from text (junk is refused or mended).
- `looks.ts`: the dice of a random person: which features, skin, hair, build and age go together. Children under 14 have a head
  of their own (`head-child`) and narrower limits (`CHILD` in `people.ts`).
- `touches.ts`: what people of today have done to themselves, over the natural: a list for women, another for men, none in both,
  all from 18 up, and by the dice only some have any. `person()` leaves out whatever is not theirs, wherever it came from (a
  slider, a text, the dice): a new addition is a row there and needs no other rule.
- `people.ts`: what a body of an age is (`ROWS`). Up to 18 a girl's and a boy's are their age's and nothing of them is set by hand or
  added to; a grown woman has a build of her own from there on (`full` in `shape.ts`), and `FORMS` are whole builds in one press.
- `adorn.ts`: nails, great lashes, piercings, small earrings, and a man without a shirt (`bare-torso`, worn as a shirt is; nothing
  chooses it by itself but the dice, for some men at the beach or at sport).
- What is on a skin (freckles, moles, pimples, a scar, a birthmark, vitiligo, make-up, tattoos, hair) and in a mouth is `Marks` and
  `Teeth` in `recipe.ts`: `assemble.ts` packs it in the corners' spare bytes and `draw.ts` (`SKIN`) draws it, with no picture and
  no triangle more. Who has what: `quirksBy` in `looks.ts`, with dice of its own.
- `bake.ts`: makes the parts' files (Node); `assemble.ts`: a person out of them (browser); `alive.ts`: blinks, glances, talk.
- `extras.ts`: gloves, watches, necklaces, bags; `hairs.ts`: most heads of hair. `hold.ts`: a tool of `lab/engines/tools` in the
  hand (`Holding.step()` after every pose), `hands.ts`: all that an act asks for, in both hands and under them; `light.ts`: lighter versions of a person by distance (`levels(person).at(metres)`).
- A part's name is for good: `engine.test.ts` keeps the list. One that must change goes into `RENAMED` (`dress.ts`).
- `creator/`: the people's panels on the engines' page (`lab/engines/page`), where all is set by hand. `window.creator` drives it from a script (`get`, `set`, `anyone`, `portrait`).

`node lab/people/build.mjs <folder> [bake] [join] [app] [pictures]` builds the engines' page into `<folder>/page` (a few minutes; name a step to run
it alone). The tests: `npx vitest run lab/people`.

Seated, a skirt or a coat's tail is drawn in to the legs under it (`Person.seat`, 0 to 1: whoever poses a person calls it).

**Cloth has a weight.** What hangs (a skirt, a dress, a coat's tail) is a net of a few dozen bones (`cage.ts`) that falls, swings,
and lies on the legs, the seat and the ground; wide trouser legs and sleeves fall at their open ends (`cuff.ts`); `sway.ts` is the
hair. Whoever poses a person brings its world matrices up to date, then calls `sway.step`. Far away a net takes one step a frame.
What it weighs a square metre is by its cloth (`lab/physics/cloths.ts`): the wind (`sway.wind`, metres a second) takes satin far and denim little.

Cloth gives way under the person's own arms (`engine/press.ts`): a corner of a sleeve or of a waistcoat that an arm or a hand is in goes
in under it, as far as the body there. It is worked out in the shader from six rods (forearm, palm and fingers of each arm); `aG` is each
corner's room. What is worn under another garment is pressed in under it once, and moves with it (`cling` in `engine/assemble.ts`).
From above one sees in between a kerchief and the neck, so the skin there is kept (`openTo` in `engine/making.ts`).

**Hair is of single hairs.** `grow.ts` roots them in the scalp by the cut and lays them out; `strands.ts` moves a guide for each
group by the law of one hair (`lab/physics/strand.ts`) and lets it lie on the head and on what is worn (`solid.ts`); `tress.ts` draws them:
a band is many hairs side by side, told apart by its dots. The broad dark ones close the head and are whole only there. Where a hair's two guides part it goes with the nearer, and it lies on the
face that guide is by (`PART`, `CLOSE` in `strands.ts`).
Curls, wetness (`sway.hairs.wet`) and white hairs are numbers of that law. Locs, rows, thin plaits and beards are still sculpted (`hairs.ts`).

What is missing and the engines proposed beside it: `update-v1/ENGINES-PLAN.md`.

Not solved yet: very near, collars and beards have rough edges; nothing here was measured on a real phone.

## The first sample

Twelve people designed only to see what our own tools can make.

- `cast.ts` holds the people: each one a body, a face, hair and what is worn. `body.ts`, `head.ts`, `hair.ts` and `wear.ts` are what they are made of.
- `bake.ts` turns a person into one `.bin` (one skinned mesh, one draw, no pictures): bundle it with rolldown and run it with node: `node bake.mjs <out> farmer teacher …`. `LIGHT=0.34` makes the lighter version (7–10 thousand triangles in place of 19–30), `PART=base` and `PART=hair` a person and their hair apart.
- `page/` is the page they are looked at on: bundle `app.ts` beside `index.html`, with the `.bin` files in `p/` and the small pictures in `t/`.

What was hard there (the engine has since solved the first three): the face does not move; skirts and long coats do not fall right when seated; long hair does not swing;
very near, the edges of beards, collars and hems are not clean.
