// The wilds' dice (src/wilds): everything of an endless world is worked out from where it is — a number for a cell of
// a grid, the same for every player and every visit, asked in any order. Nothing here keeps anything.

/** A chunk's side (m): the piece of the world made, kept and let go at once (./stream.ts). */
export const CHUNK = 32
/** A site's cell (m): at most one site (an oasis, a camp, a glade…) in each, wholly inside it, so a chunk — a whole
 *  number of them make a cell — asks one cell only. */
export const SITE = 96

/** Four whole numbers mixed into one (32 bits, unsigned): cells of any size and sign. */
export function hash(seed: number, x: number, z: number, salt: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b)
  h = Math.imul((h ^ (x | 0)) + (h >>> 13), 0xc2b2ae35)
  h = Math.imul((h ^ (z | 0)) + (h >>> 15), 0x27d4eb2f)
  h = Math.imul((h ^ (salt | 0)) + (h >>> 14), 0x165667b1)
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  return (h ^ (h >>> 16)) >>> 0
}

/** A cell's throw of the dice, 0 up to 1. */
export const roll = (seed: number, x: number, z: number, salt: number) => hash(seed, x, z, salt) / 4294967296

/** As many throws as one asks for, from one cell (a site's things). */
export function dice(seed: number, x: number, z: number, salt: number): () => number {
  let n = 0
  return () => roll(seed, x, z, salt * 1009 + n++)
}

const ease = (t: number) => t * t * (3 - 2 * t)

/** Slow, smooth ups and downs over the ground (0…1), `scale` metres across: where a wood thickens, where it is bare. */
export function field(seed: number, x: number, z: number, scale: number, salt: number): number {
  const at = (px: number, pz: number, s: number) => {
    const ix = Math.floor(px)
    const iz = Math.floor(pz)
    const u = ease(px - ix)
    const v = ease(pz - iz)
    const a = roll(seed, ix, iz, s) * (1 - u) + roll(seed, ix + 1, iz, s) * u
    const b = roll(seed, ix, iz + 1, s) * (1 - u) + roll(seed, ix + 1, iz + 1, s) * u
    return a * (1 - v) + b * v
  }
  return at(x / scale, z / scale, salt) * 0.68 + at((x / scale) * 2.3 + 11.7, (z / scale) * 2.3 - 5.1, salt + 1) * 0.32
}

/** The cell of side `size` a coordinate is in. */
export const cellOf = (v: number, size: number) => Math.floor(v / size)
