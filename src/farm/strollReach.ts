// What the haze hides is not drawn. The street and the brook's park lie where the farm's own views look out to the
// west, thirty to sixty metres off, and at that distance the haze (the scene's fog: FogExp2, e^−(density·d)²) leaves
// a few hundredths of a thing's own colour: a clump of flowers four pixels wide in the haze's colour, drawn for
// nothing. So each kind of thing there is drawn only as far as that much of it still comes through (`SHOWS`): the
// small things low on the ground go first, the trees last. It follows the fog as it is — thicker in the rain, and
// with the player's haze off (clear air) everything is drawn however far. Pure but for the eye kept here, which
// src/farm/Stroll.tsx sets each frame and src/farm/strollPeople.ts reads.

/** The share of a thing's own colour that must still come through the haze for it to be drawn. */
export const SHOWS = {
  /** flowers, reeds, lily pads, the banks' stones, the soft shadows on the ground */
  small: 0.2,
  bench: 0.1,
  people: 0.08,
  /** (their glass glows at night: seen further) */
  lamp: 0.04,
  /** the trees, the waterfall's rock, the decks: what stands against the sky */
  tall: 0.02,
} as const

/** How far (m) something still shows that share of itself through fog of this density; no fog: however far. */
export const hazeReach = (density: number, shows: number) => (density > 1e-9 ? Math.sqrt(-Math.log(shows)) / density : Infinity)

/** The eye and the fog now (`density`: the fog's, times `hazeRule.counts`). */
export const hazeEye = { x: 0, y: 0, z: 0, density: 0 }

/** How much of the fog the rule counts: 1 as it is, 0 none of it (everything is drawn however far: the specs and the
 *  pictures compare the two, `__home.stroll.haze`). */
export const hazeRule = { counts: 1 }

/** Whether a point on the ground still shows `shows` of itself to the eye (`r`: its size, counted towards it). */
export function showsNow(x: number, z: number, shows: number, r = 0, eye: { x: number; y: number; z: number; density: number } = hazeEye): boolean {
  const reach = hazeReach(eye.density, shows)
  if (reach === Infinity) return true
  return Math.hypot(x - eye.x, z - eye.z, eye.y) - r <= reach
}
