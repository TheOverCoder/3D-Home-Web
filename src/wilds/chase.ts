// What the desert's challenges work out in the scene, pure (./Desert.tsx draws it): the camels following you in a line
// along the way you walked, and how warm you are on the search for the old map's cross.

/** The first camel walks this far behind you, each next one this far behind the last (m). */
const FIRST = 3.2
const GAP = 3
/** The way remembered, a point every this many metres. */
const STEP = 0.4
const KEPT = 80
/** A camel's fastest walk to catch up (m/s): a little over your run. */
const PACE = 5.4

export interface Follower {
  x: number
  z: number
  turn: number
  /** its legs' phase, from the ground covered, and how far they swing (0 standing … 1) */
  gait: number
  stride: number
}

/** The way you walked, newest first, and the camels on it (world metres). */
export function trail() {
  let points: { x: number; z: number }[] = []
  const on = new Map<number, Follower>()
  /** the point `d` metres back along the way */
  const back = (d: number) => points[Math.min(points.length - 1, Math.round(d / STEP))]
  return {
    clear() {
      points = []
      on.clear()
    },
    walk(x: number, z: number) {
      const p = points[0]
      if (p && Math.hypot(p.x - x, p.z - z) < STEP) return
      points.unshift({ x, z })
      if (points.length > KEPT) points.pop()
    },
    /** Camel `k`, the `order`-th found, after `dt` more seconds, from where it stood when you found it. */
    follower(k: number, order: number, from: { x: number; z: number }, dt: number): Follower {
      let c = on.get(k)
      if (!c) on.set(k, (c = { x: from.x, z: from.z, turn: k * 1.7, gait: 0, stride: 0 }))
      const to = back(FIRST + order * GAP)
      const far = to ? Math.hypot(to.x - c.x, to.z - c.z) : 0
      const step = far > 0.05 ? Math.min(far, PACE * dt, far * 3 * dt + 0.2 * dt) : 0
      if (to && step > 0) {
        const heading = Math.atan2(to.x - c.x, to.z - c.z)
        c.x += ((to.x - c.x) / far) * step
        c.z += ((to.z - c.z) / far) * step
        const turn = Math.atan2(Math.sin(heading - c.turn), Math.cos(heading - c.turn))
        if (far > 0.3) c.turn += turn * Math.min(1, dt * 5)
      }
      c.gait += step * 3
      const want = dt > 0 ? Math.min(1, step / dt / 1.6) : 0
      c.stride += (want - c.stride) * Math.min(1, dt * 6)
      return c
    },
  }
}

/** How warm you are on the search: nothing is said in the first minute, then each time you come nearer than before;
 *  after three minutes the compass marks the cross. `gone`: the seconds of the search so far; `d`: metres to it. */
export function warmth(d: number, gone: number): { level: 0 | 1 | 2 | 3; say: string; marked: boolean } {
  const level = gone < 60 ? 0 : d < 18 ? 3 : d < 40 ? 2 : d < 70 ? 1 : 0
  return { level, say: ['', 'Getting warm…', 'Warmer!', 'So warm! It is right here.'][level], marked: gone >= 180 }
}
