# People, a sample

Twelve people designed only to see what our own tools can make. Nothing here is in the game or in the lab's build.

- `cast.ts` holds the people: each one a body, a face, hair and what is worn. `body.ts`, `head.ts`, `hair.ts` and `wear.ts` are what they are made of.
- `bake.ts` turns a person into one `.bin` (one skinned mesh, one draw, no pictures): bundle it with rolldown and run it with node: `node bake.mjs <out> farmer teacher …`. `LIGHT=0.34` makes the lighter version (7–10 thousand triangles in place of 19–30), `PART=base` and `PART=hair` a person and their hair apart.
- `page/` is the page they are looked at on: bundle `app.ts` beside `index.html`, with the `.bin` files in `p/` and the small pictures in `t/`.

What is still hard: the face does not move; skirts and long coats do not fall right when seated; long hair does not swing;
very near, the edges of beards, collars and hems are not clean.
