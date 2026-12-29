// What a part of a thing is made of. It says how it ages and what weather does to it, by a row each (the shader reads the
// table: material.ts). A part says it with `is` (src/models/structures.ts); one that does not is `none` and looks as made.

export const MATTERS = ['none', 'wood', 'paint', 'bark', 'iron', 'brass', 'stone', 'brick', 'plaster', 'clay', 'glaze', 'thatch', 'glass', 'cloth', 'rope', 'paper', 'leaf', 'earth', 'food'] as const // prettier-ignore
export type Matter = (typeof MATTERS)[number]
