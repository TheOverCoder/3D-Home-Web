// The plans of the wild country's sights (./sights.ts): where the walls, trunks and stones of each stand about its middle,
// in metres, +z the side you come to it from. What is drawn (src/models/wildSights.ts), what you bump into
// (./worlds.ts, KINDS) and where its find lies (./sights.ts) are all made from these, so they cannot part. Pure numbers.

export interface At {
  x: number
  z: number
}

/** The hollow oak: the middle of its trunk's wall, the hollow's inside, half the way in (radians either side of +z, at
 *  the wall's middle, clear of what you bump into) and how high the cleft reaches. */
export const OAK = { wall: 1.98, hollow: 1.6, gap: 0.62, top: 3.3 } as const

/** The fallen mill: its four broken walls (the front one in two, the doorway between them), the plane its wheel turned in, and
 *  its pond, that much of the pool's size. */
export const MILL = {
  /** the outside of its house */
  house: { x0: -6, x1: -1.3, z0: -2, z1: 2 },
  thick: 0.45,
  door: { x0: -4.5, x1: -2.9 },
  walls: [
    [-5.78, 1.78, -4.74, 1.78],
    [-2.66, 1.78, -1.52, 1.78],
    [-1.52, 1.78, -1.52, -1.78],
    [-1.52, -1.78, -5.78, -1.78],
    [-5.78, -1.78, -5.78, 1.78],
  ] as readonly (readonly [number, number, number, number])[],
  /** its chimney, in the far wall: still up, and what shows of the mill over the hills from afar */
  chimney: { x0: -6.08, x1: -5.12, z0: -0.5, z1: 0.5, top: 8.6 },
  wheel: { x: -0.45, y: 1.35, z: 0.1, r: 2.15 },
  pond: { x: 2.35, z: 0.1, scale: 0.95 },
} as const

/** The stone ring's stones: how tall each stands (m; 0: it fell, and lies outward along its way), how broad, which way it leans. */
export const RING_OUT = 4.7
export const RING_STONES: readonly (At & { a: number; tall: number; broad: number; lean: number })[] = [4.9, 6.1, 4.4, 0, 5.3, 6.6, 4.7, 5.8, 5].map((tall, k) => {
  // (a gap on the side you come from, half a step either way of +z)
  const a = ((k + 0.5) / 9) * Math.PI * 2
  const out = RING_OUT + [0.1, -0.15, 0.05, 0, -0.1, 0.12, 0, -0.08, 0.1][k]
  return { a, x: Math.sin(a) * out, z: Math.cos(a) * out, tall, broad: [0.68, 0.8, 0.62, 0.7, 0.68, 0.86, 0.64, 0.76, 0.64][k], lean: [0.04, -0.03, 0.07, 0, -0.05, 0.02, -0.07, 0.03, 0.05][k] }
})
/** The one that fell: from its foot to its head, along the ground. */
const FELL = RING_STONES.find((s) => s.tall === 0)!
export const LYING_LONG = 3.2
export const LYING: readonly [number, number, number][] = [0.2, 0.5, 0.8].map((t) => [FELL.x + Math.sin(FELL.a) * LYING_LONG * t, FELL.z + Math.cos(FELL.a) * LYING_LONG * t, 0.45])

/** The bee tree: its trunk at the foot, and where its ladder stands and leans to. */
export const BEES = { trunk: 0.72, ladder: { foot: { x: 0, z: 1.45 }, top: { y: 3.35, z: 0.62 } } } as const
