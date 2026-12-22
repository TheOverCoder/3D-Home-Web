import { WORLDS, type WorldId } from './worlds'

// The far country round a world, pure: three ridges one behind the other, drawn as rings of hills round the eye
// (./Horizon.tsx), so no world ends at a bare line. Each is a height for every way you can look; it goes round without
// a seam, and is the same for every player.

/** The ways looked at, and the ridges, nearest last. */
export const WAYS = 240
export const RIDGES = 3

/** A wave that goes round a whole number of times. */
const wave = (a: number, times: number, phase: number) => Math.sin(a * times + phase)

/** How high ridge `r` (0 the farthest) stands on the way `a`, as the slope to its top (its height over how far off). */
export function ridgeAt(world: WorldId, r: number, a: number): number {
  const s = (WORLDS[world].seed % 97) + r * 41.3
  const broad = 0.5 + 0.28 * wave(a, 3 + r, s) + 0.22 * wave(a, 5 + r * 2, s * 1.7)
  const fine = 0.6 * wave(a, 13 + r * 4, s * 2.3) + 0.4 * wave(a, 29 + r * 3, s * 3.1)
  // the farther, the higher
  const tall = [0.115, 0.075, 0.04][r]
  if (world === 'desert') {
    // table mountains far off, dunes before them
    if (r === 0) return tall * (0.25 + 0.75 * Math.min(0.72, Math.max(0, (broad - 0.42) * 3.2)) + 0.04 * fine)
    return tall * (0.35 + 0.55 * broad + 0.1 * Math.abs(wave(a, 9 + r * 4, s)))
  }
  if (world === 'nature') {
    // wooded hills: the nearest edged with the tips of trees
    const tips = r === 0 ? 0 : 0.16 * Math.abs(wave(a, 97, s)) * (0.5 + 0.5 * wave(a, 61, s * 1.3))
    return tall * (0.3 + 0.75 * broad + 0.1 * fine + tips)
  }
  // round green hills
  return tall * (0.22 + 0.8 * broad + 0.06 * fine)
}

/** The land's own colour on each ridge, and how much of it still comes through the air (the rest is the air's). */
export const RIDGE_LOOK: Record<WorldId, { land: string; through: readonly [number, number, number] }> = {
  desert: { land: '#a5764c', through: [0.3, 0.42, 0.5] },
  nature: { land: '#4c6b4a', through: [0.3, 0.48, 0.6] },
  village: { land: '#6f8250', through: [0.28, 0.42, 0.52] },
}
