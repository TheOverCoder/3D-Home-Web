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
- `bake.ts`: makes the parts' files (Node); `assemble.ts`: a person out of them (browser); `alive.ts`: blinks, glances, talk.
- `creator/`: the page that sets it all by hand. `window.creator` drives it from a script (`get`, `set`, `anyone`, `portrait`).

`node lab/people/build.mjs <folder> [bake] [app] [pictures]` builds the whole page into `<folder>/page` (about two minutes; name a step to run
it alone). The tests: `npx vitest run lab/people`.

Seated, a skirt or a coat's tail is drawn in to the legs under it (`Person.seat`, 0 to 1: whoever poses a person calls it).

What is missing and the engines proposed beside it: `update-v1/ENGINES-PLAN.md`.

Not solved yet: long hair and skirts do not swing; very near, collars and beards have
rough edges; no light version of a person for a crowd; attachment points for tools. Before a save holds a recipe, the
parts' names must be fixed for good and the recipe given a version.

## The first sample

Twelve people designed only to see what our own tools can make.

- `cast.ts` holds the people: each one a body, a face, hair and what is worn. `body.ts`, `head.ts`, `hair.ts` and `wear.ts` are what they are made of.
- `bake.ts` turns a person into one `.bin` (one skinned mesh, one draw, no pictures): bundle it with rolldown and run it with node: `node bake.mjs <out> farmer teacher …`. `LIGHT=0.34` makes the lighter version (7–10 thousand triangles in place of 19–30), `PART=base` and `PART=hair` a person and their hair apart.
- `page/` is the page they are looked at on: bundle `app.ts` beside `index.html`, with the `.bin` files in `p/` and the small pictures in `t/`.

What was hard there: the face does not move; skirts and long coats do not fall right when seated; long hair does not swing;
very near, the edges of beards, collars and hems are not clean.
