import { arr, type Arr } from './math'

// What hangs from a person and swings: a ponytail, a skirt's hem, coat tails, a scarf's ends, earrings. Chains of points,
// each a set way from the one it hangs on; a point keeps its speed, is drawn to where it was sculpted, falls, and is
// kept out of the body. (The idea of three-vrm-springbone, MIT, written anew: places instead of bones, and the same swing
// at any frame rate.)

export type Swing = {
  /** where each point is at rest, in its own bone's space (3 a point) */ rest: Arr
  /** the point it hangs on (−1: it is fixed to its bone), before it in the list */ parent: Int16Array
  /** which bone each is carried by: an index into the matrices given to `step` */ bone: Int16Array
  /** how strongly it goes back to its sculpted place (0 a chain, 1 a stiff brush), a point */ stiff: Arr
  /** how soon it stops (0 swings long, 1 at once), how much it falls (0 none, 1 as things fall), how thick, a point */ drag: Arr
  fall: Arr
  thick: Arr
  /** how far along its chain each is held back by others beside it (a skirt's ring): pairs, and how far apart */ ties: { a: number; b: number; long: number }[]
}
/** Something it may not go into, in a bone's space: a ball, or a capsule from `a` to `b`. */
export type Bump = { bone: number; a: readonly [number, number, number]; b?: readonly [number, number, number]; r: number; r2?: number }

export type Strand = {
  points: readonly (readonly [number, number, number])[]
  bone: number
  stiff?: number
  drag?: number
  fall?: number
  thick?: number
  /** the tip against the root: softer (0.5 half as stiff) */ taper?: number
}
/** Strands (their first point is fixed) into one set of points. `ring`: each is tied to the one after it, as a skirt's
 *  folds are; `closed`: and the last to the first. */
export function strands(list: readonly Strand[], o: { ring?: boolean; closed?: boolean } = {}): Swing {
  const n = list.reduce((s, l) => s + l.points.length, 0)
  const s: Swing = { rest: arr(n * 3), parent: new Int16Array(n), bone: new Int16Array(n), stiff: arr(n), drag: arr(n), fall: arr(n), thick: arr(n), ties: [] }
  const starts: number[] = []
  let i = 0
  for (const l of list) {
    starts.push(i)
    for (const [k, p] of l.points.entries()) {
      const far = l.points.length > 1 ? k / (l.points.length - 1) : 0
      s.rest.set(p, i * 3)
      s.parent[i] = k ? i - 1 : -1
      s.bone[i] = l.bone
      s.stiff[i] = (l.stiff ?? 0.3) * (1 - (1 - (l.taper ?? 0.6)) * far)
      s.drag[i] = l.drag ?? 0.35
      s.fall[i] = l.fall ?? 0.5
      s.thick[i] = l.thick ?? 0.012
      i++
    }
  }
  if (o.ring)
    for (let a = 0; a < list.length - (o.closed ? 0 : 1); a++) {
      const b = (a + 1) % list.length
      for (let k = 1; k < Math.min(list[a].points.length, list[b].points.length); k++) {
        const [p, q] = [list[a].points[k], list[b].points[k]]
        s.ties.push({ a: starts[a] + k, b: starts[b] + k, long: Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) })
      }
    }
  return s
}
/** A bone's place: a matrix of 16 (columns, as three has it). */
export type Place = ArrayLike<number>
const put = (m: Place, x: number, y: number, z: number, o: Arr, i: number) => {
  o[i] = m[0] * x + m[4] * y + m[8] * z + m[12]
  o[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]
  o[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
}
/** its own small step (seconds): whatever the frames are, the swing is made of these */
export const STEP = 1 / 120
const T = arr(9)

export class Swinging {
  /** where each point is now (the world's), and was a step ago */
  readonly at: Arr
  private was: Arr
  /** its sculpted place now, a frame ago, and in the small step */
  private home: Arr
  private last: Arr
  private long: Arr
  private left = 0
  private fresh = true
  private readonly balls: Arr
  private readonly ballsWas: Arr

  constructor(
    readonly swing: Swing,
    readonly bumps: readonly Bump[] = [],
    /** wind (metres a second each second), and how strongly things fall */ readonly wind: [number, number, number] = [0, 0, 0],
    readonly gravity = 9.8,
  ) {
    const n = swing.parent.length
    this.at = arr(n * 3)
    this.was = arr(n * 3)
    this.home = arr(n * 3)
    this.last = arr(n * 3)
    this.long = arr(n)
    this.balls = arr(bumps.length * 8)
    this.ballsWas = arr(bumps.length * 8)
  }
  /** Back to how it was sculpted, still (after a jump to another place). */
  reset() {
    this.fresh = true
  }
  /** One frame: where the bones are now, and how much time went by. */
  step(bones: readonly Place[], dt: number) {
    const { swing: s, at, was, home, last, long, balls, ballsWas, bumps } = this
    const n = s.parent.length
    last.set(home)
    ballsWas.set(balls)
    for (let i = 0; i < n; i++) put(bones[s.bone[i]], s.rest[i * 3], s.rest[i * 3 + 1], s.rest[i * 3 + 2], home, i * 3)
    for (let i = 0; i < bumps.length; i++) {
      const b = bumps[i]
      const m = bones[b.bone]
      const e = b.b ?? b.a
      put(m, b.a[0], b.a[1], b.a[2], balls, i * 8)
      put(m, e[0], e[1], e[2], balls, i * 8 + 4)
      const size = Math.hypot(m[0], m[1], m[2])
      balls[i * 8 + 3] = b.r * size
      balls[i * 8 + 7] = (b.r2 ?? b.r) * size
    }
    let far = 0
    for (let i = 0; i < n * 3; i++) far = Math.max(far, Math.abs(home[i] - last[i]))
    // (the size of who wears it; and a leap is no wind)
    for (let i = 0; i < n; i++) {
      const p = s.parent[i]
      if (p >= 0) long[i] = Math.hypot(home[i * 3] - home[p * 3], home[i * 3 + 1] - home[p * 3 + 1], home[i * 3 + 2] - home[p * 3 + 2])
    }
    if (this.fresh || far > 0.6) {
      at.set(home)
      was.set(home)
      last.set(home)
      ballsWas.set(balls)
      this.fresh = false
      this.left = 0
    }
    this.left = Math.min(0.1, this.left + Math.max(0, dt))
    const steps = Math.floor(this.left / STEP + 1e-6)
    this.left -= steps * STEP
    for (let k = 1; k <= steps; k++) this.small(k / steps)
  }
  private small(k: number) {
    const { swing: s, at, was, home, last, long } = this
    const n = s.parent.length
    const h = STEP
    for (let i = 0; i < n; i++) {
      const o = i * 3
      const x = last[o] + (home[o] - last[o]) * k
      const y = last[o + 1] + (home[o + 1] - last[o + 1]) * k
      const z = last[o + 2] + (home[o + 2] - last[o + 2]) * k
      const p = s.parent[i]
      if (p < 0) {
        was[o] = at[o] = x
        was[o + 1] = at[o + 1] = y
        was[o + 2] = at[o + 2] = z
        continue
      }
      const q = p * 3
      // the way it was sculpted from its parent, as the bone has it now
      const wx = x - (last[q] + (home[q] - last[q]) * k)
      const wy = y - (last[q + 1] + (home[q + 1] - last[q + 1]) * k)
      const wz = z - (last[q + 2] + (home[q + 2] - last[q + 2]) * k)
      const keep = Math.exp(-(0.6 + s.drag[i] * 14) * h)
      const back = 1 - Math.exp(-(s.stiff[i] * s.stiff[i] * 260) * h * h * 60)
      const vx = (at[o] - was[o]) * keep
      const vy = (at[o + 1] - was[o + 1]) * keep
      const vz = (at[o + 2] - was[o + 2]) * keep
      was[o] = at[o]
      was[o + 1] = at[o + 1]
      was[o + 2] = at[o + 2]
      at[o] += vx + this.wind[0] * h * h
      at[o + 1] += vy + (this.wind[1] - this.gravity * s.fall[i]) * h * h
      at[o + 2] += vz + this.wind[2] * h * h
      at[o] += (at[q] + wx - at[o]) * back
      at[o + 1] += (at[q + 1] + wy - at[o + 1]) * back
      at[o + 2] += (at[q + 2] + wz - at[o + 2]) * back
    }
    // held together, out of the body, and as long as it is: twice round, so that all of them hold
    for (let round = 0; round < 2; round++) {
      for (const t of s.ties) {
        const [a, b] = [t.a * 3, t.b * 3]
        const [x, y, z] = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]]
        const d = Math.hypot(x, y, z) || 1e-6
        // (cloth folds, it does not stretch)
        const by = d > t.long * 1.12 ? (d - t.long * 1.12) / d / 2 : d < t.long * 0.35 ? (d - t.long * 0.35) / d / 2 : 0
        if (!by) continue
        at[a] += x * by
        at[a + 1] += y * by
        at[a + 2] += z * by
        at[b] -= x * by
        at[b + 1] -= y * by
        at[b + 2] -= z * by
      }
      for (let i = 0; i < n; i++) {
        const p = s.parent[i]
        if (p < 0) continue
        this.out(i, k)
        const [o, q] = [i * 3, p * 3]
        const [x, y, z] = [at[o] - at[q], at[o + 1] - at[q + 1], at[o + 2] - at[q + 2]]
        const by = long[i] / (Math.hypot(x, y, z) || 1e-6)
        at[o] = at[q] + x * by
        at[o + 1] = at[q + 1] + y * by
        at[o + 2] = at[q + 2] + z * by
      }
    }
  }
  /** A point out of every ball and capsule. */
  private out(i: number, k: number) {
    const { at, balls: B, ballsWas: A, swing: s } = this
    const o = i * 3
    for (let c = 0; c < B.length; c += 8) {
      for (let q = 0; q < 8; q++) T[q] = A[c + q] + (B[c + q] - A[c + q]) * k
      const [lx, ly, lz] = [T[4] - T[0], T[5] - T[1], T[6] - T[2]]
      const l2 = lx * lx + ly * ly + lz * lz
      const u = l2 > 1e-9 ? Math.max(0, Math.min(1, ((at[o] - T[0]) * lx + (at[o + 1] - T[1]) * ly + (at[o + 2] - T[2]) * lz) / l2)) : 0
      const [x, y, z] = [at[o] - T[0] - lx * u, at[o + 1] - T[1] - ly * u, at[o + 2] - T[2] - lz * u]
      const r = T[3] + (T[7] - T[3]) * u + s.thick[i]
      const d2 = x * x + y * y + z * z
      if (d2 >= r * r) continue
      const d = Math.sqrt(d2)
      if (d < 1e-6) {
        at[o + 2] += r
        continue
      }
      const by = r / d - 1
      at[o] += x * by
      at[o + 1] += y * by
      at[o + 2] += z * by
      // (it slides along the body, and is not thrown off it)
      const w = this.was
      w[o] += x * by * 0.9
      w[o + 1] += y * by * 0.9
      w[o + 2] += z * by * 0.9
    }
  }
}

/** The body as balls and capsules, by the bones' order given here: for hair, scarves, skirts. In a body's own metres. */
export const BUMP_BONES = ['head', 'chest', 'hips', 'armL', 'armR', 'thighL', 'thighR', 'kneeL', 'kneeR'] as const
/** `size`: of the head; `ring`: half the trunk's width at the shoulders and at the hips; `leg`: a thigh's and a shin's length. */
export function bodyBumps(o: { head?: number; chest?: number; hips?: number; thigh?: number; shin?: number } = {}): Bump[] {
  const { head = 1, chest = 0.15, hips = 0.16, thigh = 0.41, shin = 0.4 } = o
  const arms = (s: 1 | -1): Bump => ({ bone: s > 0 ? 3 : 4, a: [0, 0, 0], b: [s * 0.13, -0.15, 0], r: 0.06, r2: 0.05 })
  const leg = (i: 5 | 6): Bump[] => [
    { bone: i, a: [0, 0, 0], b: [0, -thigh, 0], r: 0.088, r2: 0.062 },
    { bone: i + 2, a: [0, 0, 0], b: [0, -shin * 0.8, 0], r: 0.062, r2: 0.045 },
  ]
  return [
    { bone: 0, a: [0, 0.1 * head, 0.002], b: [0, 0.13 * head, -0.005], r: 0.098 * head },
    { bone: 0, a: [0, -0.05, -0.005], b: [0, 0.03, 0], r: 0.056 },
    { bone: 1, a: [-(chest - 0.1), 0.05, 0], b: [chest - 0.1, 0.05, 0], r: 0.115 },
    { bone: 1, a: [-(chest - 0.06), 0.15, -0.01], b: [chest - 0.06, 0.15, -0.01], r: 0.075 },
    { bone: 2, a: [-(hips - 0.11), 0, 0], b: [hips - 0.11, 0, 0], r: 0.12 },
    arms(1),
    arms(-1),
    ...leg(5),
    ...leg(6),
  ]
}
