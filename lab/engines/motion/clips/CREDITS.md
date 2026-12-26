# Where the clips are from

`library.bin` is made by `../retarget.mjs` from animation files of **Mesh2Motion** (https://github.com/Mesh2Motion/mesh2motion-app,
folder `static/assets/animations`), whose README gives all its art (models, rigs, animations) as **CC0 1.0**, as does the
licence file of its source art (https://github.com/Mesh2Motion/mesh2motion-assets). Which file each clip is of, and who made
it, is in `list.json`: `Quaternius` are clips of the Universal Animation Library (https://quaternius.com, CC0 1.0) that
Mesh2Motion took in; `Mesh2Motion` were keyed for it.

Left out on purpose: every clip its catalogue tags `motion-capture`, because nothing there says whose recordings they are.
Nothing is from Mixamo, LAFAN1 or Bandai Namco.

CC0 asks for nothing; this note is here so that anyone can check.

What was changed: only the turns of eleven bones, the hips' way and the feet's places were kept, 10 to 12 a second, over
our own skeleton. To make the library again: each `<file>.glb` in a folder of its own name, `skeleton.glb` in
`skeleton/`, then `node lab/engines/motion/retarget.mjs <that folder> lab/engines/motion/clips/library.bin`.
