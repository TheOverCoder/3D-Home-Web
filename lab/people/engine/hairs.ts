import { cap, comb, flowTo, ground, hairline, hairPiece, onSkull, plait, type Lock } from '../hair'
import { fromHead, onNeck, skull, toHead } from '../head'
import type { Self } from '../person'
import { wash, type Piece } from '../piece'
import { along, clamp, cord, egg, lumps, mix, norm, path, ring, smax, smin, smooth, stack, type Path, type Sdf, type V3 } from '../sdf'
import { TWO, type Baked, type Spec } from './kit'

// Every head of hair and every beard. Hair here is a body with big clear locks cut into it: each place on it knows which
// lock it is on (across it, along it), locks lie a little over each other, grow from the parting or the crown the way hair
// does, and end in points of their own. Only what the outline needs is in the shape (every third lock's valley, the
// ends): the locks and the strands on them are drawn by the material from the numbers of `lockUv`, crisp at any distance.

export type Style = [id: string, name: string, make: (s: Self) => Piece | Piece[], colors?: string[]]
/** Across the hair and along it (metres). Where the numbers jump (at a parting), `side` says which side is meant. */
type Flow = { at: (x: number, y: number, z: number, side: number) => [across: number, along: number]; side: (x: number, y: number, z: number) => number }

// ── locks ──
const dot = (n: number, seed: number) => {
  const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453
  return v - Math.floor(v)
}
type Locks = {
  flow: Flow
  /** a lock's width, and how high it stands (metres) */ w: number
  deep: number
  seed?: number
  /** how far a lock swings to its sides, and how often down its length */ wave?: number
  turn?: number
}
type At = { h: number; id: number; /** −1 to 1 across it */ c: number; v: number; q: number }
/** Which lock a place is on, and how high the hair stands there. */
function lockAt(o: Locks, x: number, y: number, z: number, side = o.flow.side(x, y, z)): At {
  const [u, v] = o.flow.at(x, y, z, side)
  const seed = o.seed ?? 1
  const at = u + o.w * 0.24 * Math.sin(v * 13 + seed) + (o.wave ? o.wave * Math.sin(v * (o.turn ?? 46) + 0.7 * Math.sin(u * 26 + seed)) : 0)
  let q = at / o.w
  // (no two as wide)
  q += 0.27 * Math.sin(q * 1.9 + seed)
  const id = Math.floor(q)
  const n = Math.floor(q / 3)
  // (soft in its valleys too: a corner of the mesh that falls in one still faces outwards)
  const swell = 0.5 - 0.5 * Math.cos((q / 3 - n) * 2 * Math.PI)
  return { h: o.deep * (swell * (1 + 0.5 * (dot(n + 57, seed) - 0.5)) - 0.5), id, c: 2 * (q - id) - 1, v, q }
}
/** A lock's number and where across it a place is, as the material reads them: past four metres `u` counts locks (draw.ts). */
const LOCK = 0.02
/** To -1..1, never quite standing still at the sides. */
const bend = (v: number) => v / (1 + v ** 4) ** 0.25
const lockUv = (q: number, v: number): [number, number] => [6 + LOCK * clamp(q, -95, 105), v]
const seamless = (at: (x: number, y: number, z: number) => [number, number]): Flow => ({ at, side: () => 1 })
/** Round something: the numbers jump at its back, by a whole turn. */
const round = (at: (x: number, y: number, z: number) => [number, number], turn: number): Flow => ({
  at: (x, y, z, side) => {
    const [u, v] = at(x, y, z)
    return [side === 1 && u > turn / 4 ? u - turn : side === 2 && u < -turn / 4 ? u + turn : u, v]
  },
  side: (x, y, z) => (at(x, y, z)[0] < 0 ? 1 : 2),
})
/** Down from a parting (`part`, metres aside) and round from the crown behind it, as hair falls on a head; `back`: combed
 *  backwards as it goes. */
const fallFlow = (part = 0, crown = -0.036, back = 0): Flow => {
  const from = (x: number, y: number) => x - part * smooth(0.0, 0.09, y)
  return {
    at: (x, y, z, side) => {
      const xs = Math.max(0, from(x, y) * (side === 1 ? -1 : 1))
      const R = 0.088
      const u = z > crown ? R * 1.5708 + (z - crown) + back * xs : R * Math.atan2(xs, crown - z) + back * xs
      return [(side === 1 ? -1 : 1) * (u + 0.004), y + 0.4 * xs * smooth(0.05, 0.1, y)]
    },
    side: (x, y) => (from(x, y) < 0 ? 1 : 2),
  }
}
/** Round from the crown to all sides. */
const crownFlow = (z0 = -0.035, x0 = 0.012): Flow => round((x, y, z) => [Math.atan2(x - x0, z - z0) * 0.088, -Math.atan2(Math.hypot(x - x0, z - z0), y + 0.02) * 0.1], 6.2832 * 0.088)
/** How far a place is from the brow over the head's top to the nape (it only ever grows on the way). */
const over = (y: number, z: number) => Math.atan2(-z - 0.01, y + 0.02) * 0.1
/** Combed back from the brow, round the head's sides to the nape. */
const backFlow: Flow = seamless((x, y, z) => [Math.atan2(x, y + 0.055) * 0.1, over(y, z)])
/** To one place. */
const toFlow = (to: V3): Flow => round(flowTo(to), 6.2832 * 0.075)
/** One way here, another there. */
const both = (here: (x: number, y: number, z: number) => boolean, a: Flow, b: Flow): Flow => ({
  at: (x, y, z, side) => {
    const [u, v] = side > 10 ? a.at(x, y, z, side - 10) : b.at(x, y, z, side)
    return side > 10 ? [u + 1, v] : [u, v]
  },
  side: (x, y, z) => (here(x, y, z) ? 10 + a.side(x, y, z) : b.side(x, y, z)),
})

/** How much of the tips' colour is where. */
type Paint = (x: number, y: number, z: number) => number
type Lay = (x: number, y: number, z: number, side?: number) => At
/** A thing of hair beside the locks (a coil, a tail), which knows its own locks: [u, v, how far round to itself]. */
type Thing = Sdf & { uv?: (x: number, y: number, z: number) => [number, number, number?] }
type Made = Omit<Parameters<typeof hairPiece>[1], 'flow' | 'more'> & {
  flow?: Flow
  at?: Lay
  paint?: Paint
  more?: Thing[]
  /** each cord a big lock, drawn round (no: fine strands alone, as on a plait) */ whole?: boolean
}
/** The steps of a cord, by which a place finds how far along it is: of all the steps, the near ones most. (The nearest
 *  step alone stands still in the crook of a bend and past the ends, and hair with no direction there is drawn in patches.)
 *  Two steps more go on past each end. */
function stepsOf(line: Path): { p: V3; d: V3; t: number }[] {
  const out: { p: V3; d: V3; t: number }[] = []
  for (let k = -2; k < line.n + 2; k++) {
    const i = Math.max(0, Math.min(line.n - 2, k)) * 3
    const d = [0, 1, 2].map((a) => line.p[i + 3 + a] - line.p[i + a]) as V3
    const past = k - i / 3
    out.push({ p: [0, 1, 2].map((a) => line.p[i + a] + d[a] * past) as V3, d: norm(d), t: k / (line.n - 1) })
  }
  return out
}
/** How far along a cord a place is, 0 to 1, growing evenly. */
function goneAlong(line: Path): (x: number, y: number, z: number) => number {
  const steps = stepsOf(line)
  const soft = (0.6 * Math.max(...line.r, 0.004)) ** 2
  return (x, y, z) => {
    const far = steps.map((q) => (x - q.p[0]) ** 2 + (y - q.p[1]) ** 2 + (z - q.p[2]) ** 2)
    const least = Math.min(...far)
    let [all, t] = [0, 0]
    steps.forEach((q, k) => {
      const w = Math.exp((least - far[k]) / soft)
      all += w
      t += w * q.t
    })
    return t / all
  }
}
/** Hair as a piece. */
function hair(s: Self, o: Made): Piece {
  const { flow, at, paint, more = [], locks = [], whole, ...rest } = o
  const p = hairPiece(s, { tips: TWO, ...rest, locks, more })
  const [one, two]: V3[] = [
    [1, 0, 0],
    [0, 1, 0],
  ]
  const was = p.look as (x: number, y: number, z: number) => { c: V3 }
  const cap: Sdf = o.cap ?? (() => 1e3)
  const shapes = locks.map(cord)
  const gone: ReturnType<typeof goneAlong>[] = []
  // (which it is there: a lock 1.., a thing 1001.., or the body, by its side: below nothing)
  const part = (x: number, y: number, z: number) => {
    let best = cap(x, y, z) + 0.001
    let is = 0
    shapes.forEach((f, k) => {
      const d = f(x, y, z)
      if (d < best) [best, is] = [d, k + 1]
    })
    more.forEach((f, k) => {
      const d = f(x, y, z)
      if (d < best) [best, is] = [d, k + 1001]
    })
    return is || (flow ? -flow.side(x, y, z) : 0)
  }
  return {
    ...p,
    part: (px, py, pz) => part(...toHead(s.body, [px, py, pz])),
    uv: (px, py, pz, n) => {
      const [x, y, z] = toHead(s.body, [px, py, pz])
      if (n > 1000) return (more[n - 1001].uv?.(x, y, z) ?? [Math.atan2(x, z) * 0.08, y]) as [number, number]
      if (n > 0) {
        const l = locks[n - 1]
        const u = p.uv!(px, py, pz, n)[0] - n * 0.31
        const t = (gone[n - 1] ??= goneAlong(l))(x, y, z) * 0.3
        if (!whole) return [u + (n % 12) * 0.31, t]
        const q = along(l, x, y, z)
        return lockUv(20 + (n % 60) + 0.5 + 0.48 * bend(u / Math.max(0.002, q.r * Math.sqrt(l.flat))), t)
      }
      if (at) {
        const l = at(x, y, z, -n)
        return lockUv(l.q, l.v)
      }
      return flow ? flow.at(x, y, z, -n) : [Math.atan2(x, z) * 0.08, y]
    },
    look: (px, py, pz) => {
      const h = toHead(s.body, [px, py, pz])
      if (locks.length && part(...h) > 0 && part(...h) < 1001) return was(px, py, pz)
      return { c: paint ? wash(one, two, 0.8 * clamp(paint(...h))) : one }
    },
  }
}

// ── hair that hangs ──
type Fall = {
  /** how far down from the eyes' height it ends */
  long: number
  /** how wide it stands off the head (1) */
  wide?: number
  wave?: number
  turn?: number
  /** the height of a fringe's edge (none: open from a parting) */
  fringe?: number
  /** the fringe parted in the middle, open like a curtain */
  curtain?: boolean
  /** where the parting is, sideways (metres) */
  part?: number
  /** none of it before the shoulders; or all of it over one (1 the left) */
  behind?: boolean
  over?: 1 | -1
  /** shorter towards the face */
  layers?: number
  tris?: number
  high?: number
  w?: number
  deep?: number
  seed?: number
  /** its ends cut straight */
  blunt?: boolean
}
/** Long hair: a body round the head that comes to lie on the shoulders. */
export function fall(s: Self, o: Fall): { cap: Sdf; flow: Flow; at: Lay; paint: Paint; lo: V3; hi: V3 } {
  const L = -o.long
  const w = o.wide ?? 1
  const on = ground(s, s.body.trunk(0.3, 0.018))
  const part = o.part ?? 0
  const shell = stack([
    [Math.min(L, -0.3) - 0.25, 0.088 * w, 0.05, 0.088, -0.02],
    [-0.2, 0.094 * w, 0.055, 0.094, -0.018],
    [-0.08, 0.1 * w, 0.07, 0.102, -0.014],
    [0.0, 0.098 * w, 0.084, 0.106, -0.012],
    [0.05, 0.0925, 0.089, 0.103, -0.012],
    [0.085, 0.074, 0.075, 0.084, -0.012],
    [0.112, 0.042, 0.044, 0.05, -0.012],
  ])
  const side = fallFlow(part)
  const isFringe = (x: number, y: number, z: number) => o.fringe !== undefined && z > 0.02 && Math.abs(x) < 0.064 - 0.25 * Math.max(0, 0.08 - z) && y > o.fringe - 0.03
  const flow = both(
    isFringe,
    seamless((x, y, z) => [x * (o.curtain ? 1.25 : 0.96), y - 0.5 * z]),
    side,
  )
  const locks: Locks = { flow, w: o.w ?? 0.021, deep: o.deep ?? 0.0062, seed: o.seed ?? 2, wave: o.wave, turn: o.turn }
  // (the waves come slowly down it)
  const at: Lay = (x, y, z, k) => lockAt(o.wave && y > -0.02 ? { ...locks, wave: o.wave * smooth(0.06, -0.02, y) } : locks, x, y, z, k)
  const brow = (x: number, l: At) => {
    if (o.curtain) return o.fringe! + 0.026 * Math.exp(-(((x - part) / 0.02) ** 2)) - 6 * (x - part) ** 2 + 0.004 * Math.abs(l.c)
    return o.fringe! + 1.4 * x * x + (o.blunt ? 0.0015 : 0.0055) * Math.abs(l.c) ** 1.5 - 0.004 * (dot(l.id, 9) - 0.5)
  }
  const opening = (x: number, y: number, z: number, l: At) => {
    const q = x - part
    // (open from the parting: the edge falls away to both sides)
    const top = o.fringe !== undefined ? brow(x, l) : 0.0675 + (o.high ?? 0) - 6.3 * (q * (q > 0 ? 0.92 : 1.06)) ** 2 - 0.2 * Math.abs(part)
    const half = 0.0605 - 0.006 * smooth(-0.02, -0.09, y) + 0.004 * smooth(-0.1, -0.2, y)
    return Math.max(Math.abs(x) - half + 0.02 * smooth(top - 0.02, top + 0.006, y), y - top, 0.018 - z)
  }
  const ends = (x: number, z: number, l: At) => {
    const front = z > 0 ? (o.layers ?? 0) * (1 - 0.4 * smooth(0.06, 0.1, Math.abs(x))) : 0
    const k = o.blunt ? 0.25 : smooth(0.05, 0.2, o.long)
    return L + front + k * (0.03 * dot(l.id + 5, 4) + 0.03 * Math.abs(l.c) ** 1.7)
  }
  const f: Sdf = (x, y, z) => {
    let d = smin(shell(x, y, z), skull(x, y, z) - 0.0125, 0.02)
    if (d > 0.05 && y > -0.05) return d - 0.01
    const l = at(x, y, z)
    if (y < -0.05) {
      // on the shoulders: a layer over what is worn, before them and behind
      const ax = Math.abs(x)
      const gone = o.behind || (o.over && x * o.over < 0)
      const before = gone ? 1 : Math.max(ax - 0.098, 0.05 + 0.02 * smooth(-0.2, -0.4, y) - ax, -0.005 - z)
      const back = o.over && x * o.over < -0.03 ? 1 : Math.max(ax - 0.108, z - 0.01)
      const e = L + (z > 0 ? (o.layers ?? 0) : 0)
      const thick = 0.022 * (0.4 + 0.6 * smooth(e, e + 0.09, y))
      const layer = smax(on(x, y, z) - thick, Math.min(before, back), 0.02)
      // (the hanging body itself stays behind the shoulders' front; it comes in slowly under the jaw: no ledge there)
      d = smin(d + 0.45 * Math.max(0, -0.17 - y), layer + 0.05 * smooth(-0.13, -0.05, y), 0.022)
    }
    const end = ends(x, z, l)
    // (towards their ends the locks part)
    const split = smooth(end + 0.09, end, y) * smooth(0.05, 0.2, o.long)
    d -= l.h * (1 + 0.5 * split) - 0.003 * split * l.c * l.c
    if (o.fringe === undefined || o.curtain) d += 0.0055 * Math.exp(-(((x - part) / 0.0032) ** 2)) * smooth(0.06, 0.09, y) * smooth(-0.05, -0.02, z)
    d = smax(d, (end - y) * 0.75, 0.007)
    return smax(d, -opening(x, y, z, l), 0.005)
  }
  return { cap: f, flow, at, paint: (_x, y) => smooth(0.02, L + 0.03, y) * 0.95, lo: [-0.17, Math.max(L - 0.02, -0.5), -0.2], hi: [0.17, 0.15, 0.17] }
}
const falling = (o: Fall) => (s: Self) => hair(s, { ...fall(s, o), h: 0.004, tris: o.tris ?? 4600, hang: true })

// ── hair that lies on the head ──
type Close = {
  flow: Flow
  w?: number
  deep?: number
  seed?: number
  /** how thick it is there (metres) */
  thick: (x: number, y: number, z: number) => number
  line?: Parameters<typeof hairline>[0]
  /** how far its locks come down over the brow, and between where (metres from the middle) */
  fringe?: number
  from?: [number, number]
  /** and down the nape and over the ears */
  nape?: number
  soft?: number
  /** a parting: where */
  part?: number
  tip?: Paint
  tris?: number
  h?: number
  hi?: V3
  lo?: V3
  more?: Thing[]
  locks?: Lock[]
  melt?: number
  hang?: boolean
}
const close = (o: Close) => {
  const down = hairline(o.line)
  const locks: Locks = { flow: o.flow, w: o.w ?? 0.019, deep: o.deep ?? 0.0055, seed: o.seed }
  const at: Lay = (x, y, z, k) => lockAt(locks, x, y, z, k)
  const [a, b] = o.from ?? [-0.07, 0.07]
  const f: Sdf = (x, y, z) => {
    const on = skull(x, y, z)
    if (on > 0.075) return on - 0.05
    const l = at(x, y, z)
    // (each lock ends in a point of its own, further down than the hair's line)
    const point = (1 - 0.95 * Math.abs(l.c) ** 1.6) * (0.7 + 0.5 * dot(l.id + 3, 7))
    const brow = (o.fringe ?? 0) * smooth(0.015, 0.05, z) * smooth(a - 0.008, a + 0.012, x) * smooth(b + 0.008, b - 0.012, x)
    const neck = (o.nape ?? 0) * smooth(0.02, -0.02, z)
    const e = y - down(x, z) + brow * point + neck * (0.55 + 0.45 * point)
    const hung = Math.max(brow, neck)
    let t = o.thick(x, y, z) * mix(hung > 0.004 ? 0.55 : 0.3, 1, smooth(0.001, 0.022, e)) + l.h * mix(0.35, 1, smooth(0, 0.012, e))
    if (o.part !== undefined) t -= 0.006 * Math.exp(-(((x - o.part) / 0.0028) ** 2)) * smooth(0.055, 0.075, y) * smooth(-0.055, -0.03, z)
    return smax(on - Math.max(0.0022, t), -e * 0.75, o.soft ?? 0.0045)
  }
  const paint: Paint = o.tip ?? ((x, y, z) => 0.55 * smooth(0.02, 0, y - down(x, z)) + 0.35 * smooth(0.012, 0.03, o.thick(x, y, z)))
  return { cap: f, flow: o.flow, at, paint }
}
const lying = (o: Close) => (s: Self) => {
  const q = close(o)
  return hair(s, { ...q, more: o.more, locks: o.locks, melt: o.melt, tris: o.tris ?? 3800, h: o.h ?? 0.0032, lo: o.lo, hi: o.hi, hang: o.hang, whole: true })
}
/** The sides cut to nothing, darker to the top of the cut. */
const fade = (x: number, y: number, z: number, from = 0.028, to = 0.062) => smooth(from, to, y + 0.1 * Math.min(0, z) + 0.05 * Math.max(0, Math.abs(x) - 0.06))
const pulled = (to: V3, o: { burn?: number; high?: number; temple?: number; thick?: number; w?: number; deep?: number; seed?: number } = {}) =>
  close({
    flow: toFlow(to),
    w: o.w ?? 0.0165,
    deep: o.deep ?? 0.0036,
    seed: o.seed ?? 4,
    thick: () => o.thick ?? 0.0088,
    line: { high: o.high ?? 0.001, temple: o.temple ?? 0.004, burn: o.burn ?? 0.003 },
  })
const twoWays = (at: V3) => {
  const [l, r] = [toFlow(at), toFlow([-at[0], at[1], at[2]])]
  return close({
    flow: both((x) => x > 0, l, r),
    w: 0.0165,
    deep: 0.0034,
    thick: (x, y) => 0.0084 - 0.0066 * Math.exp(-((x / 0.0024) ** 2)) * smooth(-0.02, 0.03, y),
    line: { high: 0.002, temple: 0.004 },
  })
}

// ── what is made of hair ──
/** A tail of hair from its tie: one soft body, fullest a third of the way down, its locks along it. */
export function switchOf(pts: V3[], fat: number, o: { wave?: number; seed?: number } = {}): { f: Thing; line: Path } {
  const n = pts.length
  const line = path(
    pts,
    pts.map((_, k) => {
      const t = k / (n - 1)
      return fat * (t < 0.3 ? mix(0.42, 1, smooth(0, 0.3, t)) : mix(1, 0.12, smooth(0.3, 1, t) ** 2.2))
    }),
    { steps: 5 },
  )
  const c = cord(line)
  const steps = stepsOf(line)
  const soft = (0.5 * fat) ** 2
  // (measured round from the axis it leans on least, so nothing jumps on the way)
  const lean = [0, 1, 2].map((a) => Math.max(...steps.map((q) => Math.abs(q.d[a]))))
  const ref = [0, 1, 2].map((a) => (a === lean.indexOf(Math.min(...lean)) ? 1 : 0))
  // (five locks round it, turning slowly)
  const lock = (x: number, y: number, z: number) => {
    const far = steps.map((q) => (x - q.p[0]) ** 2 + (y - q.p[1]) ** 2 + (z - q.p[2]) ** 2)
    const least = Math.min(...far)
    const m = [0, 0, 0]
    const e: V3 = [0, 0, 0]
    let [all, t] = [0, 0]
    steps.forEach((q, k) => {
      const w = Math.exp((least - far[k]) / soft)
      all += w
      t += w * q.t
      for (let a = 0; a < 3; a++) {
        m[a] += w * q.p[a]
        e[a] += w * q.d[a]
      }
    })
    t /= all
    const d = norm(e)
    const v = [x - m[0] / all, y - m[1] / all, z - m[2] / all]
    const on = ref[0] * d[0] + ref[1] * d[1] + ref[2] * d[2]
    const u1 = norm([0, 1, 2].map((a) => ref[a] - d[a] * on) as V3)
    const u2 = [d[1] * u1[2] - d[2] * u1[1], d[2] * u1[0] - d[0] * u1[2], d[0] * u1[1] - d[1] * u1[0]]
    const a = Math.atan2(v[0] * u1[0] + v[1] * u1[1] + v[2] * u1[2], v[0] * u2[0] + v[1] * u2[1] + v[2] * u2[2])
    return { q: (a / 6.2832) * 5 + t * 1.1 + (o.seed ?? 0) * 0.3, t, a }
  }
  const f: Thing = (x, y, z) => {
    const d = c(x, y, z)
    if (Math.abs(d) > 0.02) return d
    const { t, a } = lock(x, y, z)
    return d - (o.wave ?? 0) * Math.sin(t * 26 + a)
  }
  f.uv = (x, y, z) => {
    const { q, t } = lock(x, y, z)
    return [...lockUv(40 + q, t * 0.3), 5 * LOCK]
  }
  return { f, line }
}
/** A tie, a bow's knot, a ribbon round hair. */
const tie = (s: Self, f: Sdf, lo: V3, hi: V3, tris = 200): Piece => ({
  name: 'bows',
  f: onNeck(s.body, f),
  lo: fromHead(s.body, lo),
  hi: fromHead(s.body, hi),
  h: 0.0028,
  tris,
  kind: 'cloth',
  look: [0, 0, 1],
  bones: s.rigid('head'),
})
/** A coil of hair standing on the head: its middle, which way it looks, how big, how many times round. */
const coil = (c: V3, n: V3, R: number, high: number, o: { turns?: number; deep?: number; start?: number } = {}): Thing => {
  const m = norm(n)
  const a: V3 = Math.abs(m[0]) > 0.7 ? [0, 1, 0] : [1, 0, 0]
  const d0 = a[0] * m[0] + a[1] * m[1] + a[2] * m[2]
  const u = norm([a[0] - m[0] * d0, a[1] - m[1] * d0, a[2] - m[2] * d0])
  const v: V3 = [m[1] * u[2] - m[2] * u[1], m[2] * u[0] - m[0] * u[2], m[0] * u[1] - m[1] * u[0]]
  const far = Math.max(R, high) + 0.02
  const wind = (pu: number, pv: number) => (Math.atan2(pv, pu) * 0.5 + (o.start ?? 0)) / 3.1416 + (Math.hypot(pu, pv) / R) * (o.turns ?? 2.1)
  const own = (x: number, y: number, z: number) => {
    const p = [x - c[0], y - c[1], z - c[2]]
    return [p[0] * u[0] + p[1] * u[1] + p[2] * u[2], p[0] * v[0] + p[1] * v[1] + p[2] * v[2], p[0] * m[0] + p[1] * m[1] + p[2] * m[2]]
  }
  const f: Thing = (x, y, z) => {
    const away = Math.hypot(x - c[0], y - c[1], z - c[2])
    if (away > far) return away - far + 0.018
    const [pu, pv, pn] = own(x, y, z)
    return (Math.hypot(Math.hypot(pu, pv) / R, pn / high) - 1) * Math.min(R, high) - (o.deep ?? 0.0024) * (Math.abs(Math.sin(wind(pu, pv) * 3.1416)) - 0.45)
  }
  f.uv = (x, y, z) => {
    const [pu, pv] = own(x, y, z)
    return [...lockUv(40 + wind(pu, pv), Math.atan2(pv, pu) * 0.02), LOCK]
  }
  return f
}
/** Curls: fat snails of hair, packed over the head down to its line. */
const snails = (o: { count: number; r: number; off: number; seed?: number; line: ReturnType<typeof hairline>; more?: (a: number, b: number) => number; keep?: (p: V3) => boolean }): Thing[] => {
  const out: Thing[] = []
  const seed = o.seed ?? 5
  for (let k = 0; k < o.count; k++) {
    // (evenly over the ball, each a little out of place)
    const b = Math.asin(1 - (1.66 * (k + 0.5)) / o.count)
    const a = Math.atan2(Math.sin(k * 2.39996), Math.cos(k * 2.39996))
    const [i, j, l] = [dot(k, seed), dot(k, seed + 1), dot(k, seed + 2)]
    const p = onSkull(a + (i - 0.5) * 0.12, b, o.off + (o.more?.(a, b) ?? 0) + (j - 0.5) * o.r * 0.5)
    if (p[1] < o.line(p[0], p[2]) + o.r * 0.5 || (o.keep && !o.keep(p))) continue
    const n: V3 = [p[0] + (i - 0.5) * 0.09, p[1] - 0.03 + (j - 0.5) * 0.09, p[2] + 0.012 + (l - 0.5) * 0.09]
    const r = o.r * (0.82 + 0.4 * l)
    out.push(coil(p, n, r, r * 0.82, { turns: 1.35, deep: r * 0.3, start: i * 6 }))
  }
  return out
}
/** Corkscrews hanging from the head. */
const ringlets = (s: Self, rows: [b: number, count: number, long: number, from: number][], o: { r?: number; w?: number; free?: Sdf; seed?: number } = {}): Lock[] => {
  const on = ground(s, s.body.trunk(0.3, 0.02))
  const free = o.free ?? egg([0, -0.055, 0.1], [0.064, 0.115, 0.085])
  const g: Sdf = (x, y, z) => Math.min(on(x, y, z), free(x, y, z) + 0.004)
  const locks: Lock[] = []
  for (const [b, n, long, from] of rows)
    for (let k = 0; k < n; k++) {
      const a = mix(from, Math.PI * 2 - from, n > 1 ? k / (n - 1) : 0.5)
      const q = long * (0.88 + 0.24 * dot(k + n, o.seed ?? 3))
      const w = o.w ?? 0.0125
      // (once round in every five centimetres)
      locks.push(comb(onSkull(a, b, 0.006), [Math.sin(a) * 0.8, -0.35, Math.cos(a) * 0.8 - 0.2], { long: q, w, fall: 0.85, drag: 0.3, within: 0.105, off: [0.008, 0.012], wave: o.r ?? 0.0085, turns: q / 0.052, phase: k * 2.4 + b * 5, flat: 1.15, steps: Math.round(q / 0.0065), shape: [0.8, 1, 0.45] }, g)) // prettier-ignore
    }
  return locks
}
/** Short thick locks standing or lying where they are put: [round the head, up from the ears, way, how long]. */
const tufts = (l: [a: number, b: number, way: V3, long: number, w?: number][], o: { lift?: number; fall?: number; tip?: number } = {}): Lock[] =>
  l.map(([a, b, way, long, w]) =>
    comb(onSkull(a, b, 0.008), way, { long, w: w ?? 0.0155, off: [0.007, o.lift ?? 0.014], fall: o.fall ?? 0.35, flat: 1.7, steps: 9, shape: [0.8, 1, o.tip ?? 0.08] }, skull),
  )
const DARK = ['#241712', '#4a2f1e']
const RIBBON = ['#7a4520', '#a0642f', '#d23f36']
const FAIR = ['#b07a3c', '#dcae68']
const BLACK = ['#1b1411', '#3a2a22']
const fuzz = (x: number, y: number, z: number, k: number, seed = 3) => lumps(x * k, y * k, z * k, seed)

const HAIR: Style[] = [
  // ── long and loose ──
  ['long', 'שיער ארוך גלי', falling({ long: 0.29, wide: 1.03, wave: 0.0055, turn: 38, part: 0.026, layers: 0.03 })],
  ['straight', 'ארוך וחלק', falling({ long: 0.33, wide: 0.98, w: 0.024, deep: 0.0048, seed: 5 }), ['#2a1c14', '#4a2f1e']],
  ['waves', 'גלים ארוכים', falling({ long: 0.3, wide: 1.08, wave: 0.0105, turn: 52, part: -0.026, layers: 0.035, w: 0.026, deep: 0.0085, tris: 5800, seed: 8 }), FAIR],
  ['fringe-long', 'ארוך עם פוני', falling({ long: 0.27, fringe: 0.036, w: 0.02, seed: 3 }), ['#17131a', '#2c2632']],
  ['shoulder', 'עד הכתפיים', falling({ long: 0.175, wide: 1.03, wave: 0.0035, part: 0.024, tris: 4600, seed: 6 })],
  ['swept-behind', 'ארוך מאחור', falling({ long: 0.31, behind: true, wide: 0.95, high: 0.004, tris: 4800, seed: 7 }), DARK],
  ['side-waves', 'גלים על כתף אחת', falling({ long: 0.31, over: 1, wide: 1.04, wave: 0.0105, turn: 50, part: -0.03, w: 0.027, deep: 0.0085, tris: 5400, seed: 9 }), ['#8a3d1c', '#c06a34']],
  ['curtains', 'פוני פתוח', falling({ long: 0.235, fringe: 0.052, curtain: true, wide: 1.02, wave: 0.004, layers: 0.045, seed: 4 }), ['#6b4128', '#96643c']],
  ['lob', 'קארה ארוך', falling({ long: 0.135, wide: 1.02, part: 0.03, w: 0.026, deep: 0.0045, blunt: true, tris: 3800, seed: 11 }), ['#4a2c1a', '#7a4d2c']],
  ['tucked', 'חצי ארוך', falling({ long: 0.135, behind: true, wide: 0.96, wave: 0.0045, part: 0.02, high: 0.004, tris: 4000, seed: 12 }), ['#c08a42', '#ecc67c']],
  ['bob', 'קארה עם פוני', falling({ long: 0.086, fringe: 0.036, wide: 1.0, w: 0.024, deep: 0.0042, blunt: true, tris: 3600, seed: 13 }), ['#17131a', '#2c2632']],
  ['bob-open', 'קארה פתוח', falling({ long: 0.082, wide: 1.03, part: -0.022, wave: 0.0045, turn: 60, deep: 0.006, tris: 3800, seed: 14 })],
  [
    'half-up',
    'חצי אסוף',
    (s) => {
      const q = fall(s, { long: 0.28, wave: 0.005, high: 0.003, seed: 10 })
      const knot = coil([0, 0.108, -0.082], [0, 0.75, -0.66], 0.032, 0.025)
      return hair(s, { cap: q.cap, flow: q.flow, at: q.at, paint: q.paint, more: [knot], lo: q.lo, hi: [q.hi[0], 0.175, q.hi[2]], h: 0.004, tris: 5600, hang: true })
    },
  ],
  // ── tied ──
  [
    'high-pony',
    'קוקו גבוה',
    (s) => {
      const t = switchOf([[0, 0.094, -0.092], [0, 0.135, -0.128], [0, 0.125, -0.168], [0.006, 0.05, -0.186], [0.012, -0.05, -0.172], [0.016, -0.15, -0.156]], 0.036, { wave: 0.0012 }) // prettier-ignore
      return [
        hair(s, { ...pulled([0, 0.092, -0.09]), more: [t.f], tris: 4400, lo: [-0.12, -0.18, -0.24], hi: [0.12, 0.19, 0.12], h: 0.0036, melt: 0.003, hang: true }),
        tie(s, ring([0, 0.104, -0.1], 0.0165, 0.0055, [Math.PI / 2 - 0.9, 0, 0]), [-0.03, 0.07, -0.13], [0.03, 0.135, -0.065]),
      ]
    },
    ['#241712', '#4a2f1e', '#e0a63a'],
  ],
  [
    'ponytail',
    'קוקו',
    (s) => {
      const t = switchOf([[0, 0.06, -0.108], [0, 0.082, -0.142], [0, 0.05, -0.172], [0.005, -0.03, -0.172], [0.01, -0.12, -0.156]], 0.034, { seed: 3, wave: 0.0014 }) // prettier-ignore
      return [
        hair(s, { ...pulled([0, 0.06, -0.112], { burn: 0.004 }), more: [t.f], tris: 4300, lo: [-0.12, -0.16, -0.23], hi: [0.12, 0.17, 0.12], h: 0.0036, melt: 0.003, hang: true }),
        tie(s, ring([0, 0.0665, -0.119], 0.0165, 0.0055, [Math.PI / 2 - 0.6, 0, 0]), [-0.03, 0.03, -0.15], [0.03, 0.1, -0.09]),
      ]
    },
    ['#8a3d1c', '#c06a34', '#e0a63a'],
  ],
  [
    'low-pony',
    'קוקו נמוך',
    (s) => {
      const t = switchOf([[0, -0.036, -0.108], [0, -0.05, -0.135], [0.004, -0.1, -0.152], [0.008, -0.17, -0.158], [0.01, -0.26, -0.156]], 0.029, { seed: 2 }) // prettier-ignore
      return [
        hair(s, { ...pulled([0, -0.035, -0.108], { burn: 0.006 }), more: [t.f], tris: 4100, lo: [-0.12, -0.3, -0.21], hi: [0.12, 0.15, 0.12], h: 0.0036, melt: 0.003, hang: true }),
        tie(s, ring([0, -0.043, -0.12], 0.0145, 0.0055, [Math.PI / 2 + 0.9, 0, 0]), [-0.03, -0.075, -0.15], [0.03, -0.01, -0.09]),
      ]
    },
    ['#4a2c1a', '#7a4d2c', '#2f6f8f'],
  ],
  [
    'side-plait',
    'צמה על הכתף',
    (s) => {
      const line: V3[] = [[0.06, -0.07, -0.066], [0.098, -0.115, -0.022], [0.1, -0.165, 0.045], [0.086, -0.23, 0.088], [0.078, -0.31, 0.106]] // prettier-ignore
      return [
        hair(s, { ...pulled([0.062, -0.075, -0.066], { thick: 0.0095, deep: 0.0042 }), locks: plait(line, 0.0225, 4), tris: 4800, lo: [-0.13, -0.34, -0.14], hi: [0.15, 0.15, 0.16], h: 0.0036, melt: 0.002, hang: true }),
        tie(s, ring([0.077, -0.318, 0.107], 0.0088, 0.0052, [0.35, 0, 0]), [0.05, -0.34, 0.08], [0.1, -0.295, 0.135], 160),
      ]
    },
    ['#8a3d1c', '#c06a34', '#3f7a52'],
  ],
  [
    'back-plait',
    'צמה מאחור',
    (s) => {
      // (from high on the head, down over the nape)
      const line: V3[] = [[0, 0.085, -0.103], [0, 0.03, -0.121], [0, -0.03, -0.118], [0, -0.09, -0.118], [0, -0.17, -0.136], [0, -0.26, -0.143]] // prettier-ignore
      return [
        hair(s, { ...pulled([0, 0.02, -0.112], { deep: 0.0042 }), locks: plait(line, 0.026, 4.6), tris: 5000, lo: [-0.12, -0.29, -0.19], hi: [0.12, 0.15, 0.12], h: 0.0036, melt: 0.002, hang: true }),
        tie(s, ring([0, -0.268, -0.143], 0.0098, 0.0054, [0.1, 0, 0]), [-0.025, -0.29, -0.17], [0.025, -0.245, -0.115], 160),
      ]
    },
    ['#4a2c1a', '#7a4d2c', '#c8473f'],
  ],
  [
    'plaits',
    'שתי צמות',
    (s) => {
      const at: V3 = [0.079, -0.048, -0.032]
      const two = [1, -1].flatMap((k) => plait([[at[0] * k, at[1], at[2]], [0.098 * k, -0.085, -0.008], [0.1 * k, -0.135, 0.034], [0.092 * k, -0.19, 0.06]], 0.0175, 3.2)) // prettier-ignore
      return [
        hair(s, { ...twoWays(at), locks: two, tris: 4300, lo: [-0.14, -0.23, -0.13], hi: [0.14, 0.15, 0.12], h: 0.0034, melt: 0.002 }),
        tie(s, (x, y, z) => ring([0.092, -0.205, 0.0625], 0.0088, 0.0054, [0.5, 0, 0])(Math.abs(x), y, z), [-0.12, -0.23, 0.03], [0.12, -0.18, 0.1], 240),
      ]
    },
    RIBBON,
  ],
  [
    'pigtails',
    'שני קוקואים',
    (s) => {
      const at: V3 = [0.084, 0.035, -0.045]
      const tails = [1, -1].map((k) => switchOf([[0.084 * k, 0.035, -0.045], [0.118 * k, 0.05, -0.05], [0.146 * k, 0.015, -0.046], [0.15 * k, -0.05, -0.03], [0.136 * k, -0.115, -0.012]], 0.029, { seed: k + 2 }).f) // prettier-ignore
      return [
        hair(s, { ...twoWays(at), more: tails, tris: 4600, lo: [-0.19, -0.14, -0.13], hi: [0.19, 0.15, 0.12], h: 0.0036, melt: 0.003 }),
        tie(s, (x, y, z) => ring([0.097, 0.042, -0.047], 0.0135, 0.0055, [0, 0, 1.15])(Math.abs(x), y, z), [-0.12, 0.015, -0.075], [0.12, 0.07, -0.02], 320),
      ]
    },
    RIBBON,
  ],
  [
    'bunches',
    'שני קוקואים נמוכים',
    (s) => {
      const at: V3 = [0.074, -0.05, -0.045]
      const tails = [1, -1].map((k) => switchOf([[0.074 * k, -0.05, -0.045], [0.1 * k, -0.062, -0.042], [0.114 * k, -0.1, -0.02], [0.108 * k, -0.15, 0.012]], 0.0265, { seed: k + 5 }).f) // prettier-ignore
      const q = twoWays(at)
      // (a fringe of their own)
      const own = seamless((x, y) => [x, y])
      const fringe = close({ flow: own, w: 0.018, deep: 0.004, thick: () => 0.0105, line: {}, fringe: 0.031, from: [-0.052, 0.052] })
      const inside = (x: number, _y: number, z: number) => z > 0.045 && Math.abs(x) < 0.056
      return [
        hair(s, {
          cap: (x, y, z) => smin(q.cap(x, y, z), smax(fringe.cap(x, y, z), 0.028 - z, 0.004), 0.003),
          flow: both(inside, own, q.flow),
          at: (x, y, z, k) => {
            if (k === undefined ? inside(x, y, z) : k > 10) return fringe.at(x, y, z, 1)
            return q.at(x, y, z, k)
          },
          paint: (x, y, z) => (inside(x, y, z) ? fringe : q).paint(x, y, z), more: tails, tris: 4400, lo: [-0.15, -0.18, -0.13], hi: [0.15, 0.15, 0.13], h: 0.0035, melt: 0.003,
        }), // prettier-ignore
        tie(s, (x, y, z) => ring([0.086, -0.056, -0.044], 0.0135, 0.0055, [0, 0, 1.35])(Math.abs(x), y, z), [-0.11, -0.085, -0.07], [0.11, -0.03, -0.015], 320),
      ]
    },
    ['#6b4128', '#96643c', '#e0a63a'],
  ],
  [
    'space-buns',
    'שני גולגולים',
    (s) => {
      const buns = [1, -1].map((k) => coil([0.07 * k, 0.108, -0.032], [0.62 * k, 0.78, -0.05], 0.035, 0.029))
      return hair(s, { ...twoWays([0.062, 0.088, -0.03]), more: buns, tris: 4200, lo: [-0.14, -0.12, -0.13], hi: [0.14, 0.17, 0.12], h: 0.0035, melt: 0.004 })
    },
    RIBBON,
  ],
  [
    'puffs',
    'שני פונפונים',
    (s) => {
      const puff: Sdf = (x, y, z) => egg([0.087, 0.112, -0.042], [0.052, 0.05, 0.05])(Math.abs(x), y, z) - 0.0045 * fuzz(x, y, z, 80, 2) - 0.0024 * fuzz(x, y, z, 170, 5)
      return [
        hair(s, { ...twoWays([0.066, 0.078, -0.035]), more: [puff], tris: 4800, lo: [-0.17, -0.12, -0.13], hi: [0.17, 0.19, 0.12], h: 0.0036, melt: 0.004 }),
        tie(s, (x, y, z) => ring([0.064, 0.085, -0.036], 0.0205, 0.0055, [0, 0, 0.85])(Math.abs(x), y, z), [-0.1, 0.05, -0.07], [0.1, 0.125, 0.0], 320),
      ]
    },
    ['#1b1411', '#3a2a22', '#e0a63a'],
  ],
  [
    'crown-plait',
    'צמה מסביב',
    (s) => {
      const round: V3[] = Array.from({ length: 23 }, (_, k) => {
        const a = (k / 22) * Math.PI * 2 + 0.15
        return onSkull(a, 0.5 - 0.2 * Math.cos(a), 0.0085)
      })
      return hair(s, { ...pulled([0, 0.1, -0.05], { thick: 0.0075 }), locks: plait(round, 0.0175, 13), tris: 5800, lo: [-0.13, -0.12, -0.14], hi: [0.13, 0.16, 0.13], h: 0.0033, melt: 0.002 })
    },
    ['#d9b878', '#f0dca8'],
  ],
  [
    'bun',
    'גולגול',
    (s) => hair(s, { ...pulled([0, 0.085, -0.098], { high: 0, temple: 0.003 }), more: [coil([0, 0.112, -0.112], [0, 0.62, -0.78], 0.046, 0.034, { turns: 2.4, deep: 0.004 })], tris: 4000, lo: [-0.12, -0.12, -0.18], hi: [0.12, 0.18, 0.12], h: 0.0034, melt: 0.003 }),
    ['#cfcac2', '#e6e2da'],
  ],
  [
    'top-knot',
    'גולגול גבוה',
    (s) => {
      // (two locks left out before the ears)
      const loose = [1, -1].map((k) => comb([0.071 * k, 0.03, 0.03], [0.5 * k, -1, 0.35], { long: 0.105, w: 0.0075, off: [0.006, 0.01], fall: 0.9, wave: 0.005, turns: 1.6, flat: 1.6, steps: 14, shape: [0.6, 1, 0.1] }, (x, y, z) => s.head.plain(x, y, z)))
      return hair(s, { ...pulled([0, 0.118, -0.03], { burn: 0.002 }), more: [coil([0, 0.142, -0.036], [0, 1, -0.2], 0.043, 0.034, { turns: 2.3, deep: 0.004 })], locks: loose, tris: 4300, lo: [-0.12, -0.12, -0.13], hi: [0.12, 0.2, 0.13], h: 0.0034, melt: 0.003 })
    },
    ['#6b4128', '#96643c'],
  ],
  [
    'low-bun',
    'גולגול נמוך',
    (s) => hair(s, { ...close({ flow: fallFlow(0.02, -0.02), w: 0.019, deep: 0.0042, thick: (_x, y) => 0.0095 + 0.003 * smooth(0.02, -0.03, y), line: { high: 0.001, temple: 0.002, burn: 0.006 }, part: 0.02 }), more: [coil([0, -0.035, -0.121], [0, -0.1, -1], 0.041, 0.03, { turns: 2.3 })], tris: 3900, lo: [-0.12, -0.12, -0.17], hi: [0.12, 0.15, 0.12], h: 0.0034, melt: 0.004 }),
    DARK,
  ],
  [
    'man-bun',
    'גולגול גברי',
    (s) => hair(s, { ...pulled([0, 0.075, -0.1], { burn: 0.014, deep: 0.0042 }), more: [coil([0, 0.096, -0.108], [0, 0.55, -0.83], 0.029, 0.025)], tris: 3500, lo: [-0.12, -0.12, -0.17], hi: [0.12, 0.16, 0.12], h: 0.0033, melt: 0.004 }),
    DARK,
  ],
  // ── short ──
  ['pixie', 'קצר מאוד עם פוני צד', lying({ flow: fallFlow(0.036, -0.045, -0.35), part: 0.036, w: 0.018, deep: 0.0052, seed: 6, thick: (_x, y) => 0.0095 + 0.009 * smooth(0.03, 0.09, y), line: { burn: 0.012, nape: 0.008, temple: 0.001 }, fringe: 0.032, from: [-0.066, 0.03], nape: 0.012 }), ['#d9b878', '#f0dca8']],
  ['swept', 'סרוק לאחור', lying({ flow: backFlow, w: 0.0185, deep: 0.005, seed: 3, thick: (x, y, z) => 0.0055 + 0.0165 * smooth(0.045, 0.1, y) * smooth(-0.07, 0.06, z) * (1 - 0.35 * smooth(0.02, 0.07, Math.abs(x))), line: { high: 0.001, temple: 0.008, burn: 0.012 } }), ['#2a1c14', '#4a3220']],
  ['short', 'קצר', lying({ flow: crownFlow(-0.05, 0.016), w: 0.0175, deep: 0.0056, seed: 8, thick: (_x, y, z) => 0.0075 + 0.0085 * smooth(0.03, 0.085, y) + 0.003 * smooth(0, 0.06, z) * smooth(0.04, 0.07, y), line: { burn: 0.014, nape: 0.006, temple: 0.004 }, fringe: 0.017, nape: 0.006, locks: tufts([[0.35, 0.98, [0.25, 0.25, 1], 0.04], [-0.2, 1.02, [-0.15, 0.3, 1], 0.044], [-0.7, 0.95, [-0.6, 0.2, 0.7], 0.04], [0.05, 1.25, [0.1, 0.4, 0.8], 0.042], [2.9, 1.0, [0.1, -0.2, -1], 0.04]]) })],
  [
    'crop',
    'קצוץ',
    (s) => hairPiece(s, { cap: cap((x, y, z) => 0.0052 + 0.0009 * fuzz(x, y, z, 180), hairline({ burn: 0.012, temple: 0.003, nape: 0.004 }), 0.003), kind: 'fur', tris: 1700, h: 0.0032 }),
    BLACK,
  ],
  [
    'buzz',
    'מגולח',
    (s) => hairPiece(s, { cap: cap((x, y, z) => 0.0026 + 0.0003 * fuzz(x, y, z, 160), hairline({ burn: 0.004, temple: 0.012, high: 0.006, nape: 0.002 }), 0.002), kind: 'fur', tris: 1500, h: 0.0032 }),
    ['#4a3a30', '#5a483c'],
  ],
  ['quiff', 'בלורית', lying({ flow: seamless((x, y, z) => [Math.atan2(x, y + 0.04) * 0.105 + 0.012 * smooth(0.02, 0.07, z), over(y, z)]), w: 0.0195, deep: 0.007, seed: 5, thick: (x, y, z) => 0.0045 + fade(x, y, z, 0.034, 0.062) * mix(0.008, 0.037, smooth(-0.06, 0.055, z)) * (1 - 0.6 * smooth(0.02, 0.07, Math.abs(x))), line: { high: 0.001, temple: 0.006, burn: 0.012 }, tris: 4000, hi: [0.13, 0.18, 0.15] }), DARK],
  ['side-part', 'שביל בצד', lying({ flow: fallFlow(0.034, -0.05, 0.4), w: 0.019, deep: 0.0048, seed: 4, part: 0.034, thick: (x, y, z) => 0.0055 + fade(x, y, z, 0.03, 0.06) * mix(0.01, 0.018, smooth(-0.05, 0.05, z)), line: { high: 0.001, temple: 0.005, burn: 0.012, nape: 0.003 } }), ['#6b4128', '#96643c']],
  [
    'undercut',
    'צדדים מגולחים',
    (s) => {
      const top = (x: number, y: number, z: number) => y + 0.14 * Math.min(0, z) + 0.1 * x
      const flow = fallFlow(0.046, -0.05, 0.4)
      const q = close({ flow, w: 0.021, deep: 0.0056, seed: 9, thick: (x, y, z) => 0.0028 + smooth(0.054, 0.066, top(x, y, z)) * mix(0.008, 0.021, smooth(-0.06, 0.05, z)) * (1 - 0.55 * smooth(0.035, 0.075, Math.abs(x))), line: { burn: 0.004, temple: 0.004, nape: 0.002 }, soft: 0.003 }) // prettier-ignore
      const shaved = (x: number, y: number, z: number) => top(x, y, z) < 0.057
      // (the shaved sides are no locks: one flat one)
      const at: Lay = (x, y, z, k) => ((k === undefined ? shaved(x, y, z) : k > 10) ? { h: 0, id: 0, c: 0, v: y, q: 0.5 } : q.at(x, y, z, k))
      const locks = tufts([[-0.45, 0.98, [-1, -0.15, 0.5], 0.06, 0.016], [-0.1, 1.02, [-1, 0, 0.6], 0.062, 0.015]], { fall: 0.6, lift: 0.013 }) // prettier-ignore
      return hair(s, { ...q, at, flow: both(shaved, crownFlow(), flow), locks, whole: true, tris: 3900, h: 0.0032, hi: [0.13, 0.17, 0.15] })
    },
    ['#2a1c14', '#5a3a24'],
  ],
  ['wavy-back', 'גלי לאחור', lying({ flow: seamless((x, y, z) => [Math.atan2(x, y + 0.055) * 0.1 + 0.005 * Math.sin(over(y, z) * 75), over(y, z)]), w: 0.021, deep: 0.0078, seed: 12, thick: (x, y, z) => 0.009 + 0.0125 * smooth(0.03, 0.09, y) * smooth(-0.09, 0.05, z) + 0.006 * smooth(0, -0.07, z) - 0.002 * smooth(0.03, 0.07, Math.abs(x)), line: { temple: 0.006, burn: 0.012, nape: 0.01 }, nape: 0.014, tris: 4200 }), ['#8f8a84', '#b9b4ac']],
  ['receding', 'מפרצים', lying({ flow: backFlow, w: 0.0165, deep: 0.0036, seed: 7, thick: (_x, y, z) => 0.0062 + 0.0065 * smooth(0.05, 0.1, y) * smooth(-0.08, 0.02, z), line: { high: 0.011, temple: 0.03, burn: 0.01 } }), ['#4a3a30', '#6a584a']],
  [
    'thin-top',
    'דליל למעלה',
    (s) => {
      // (a few strands combed over what is bare)
      const q = close({ flow: backFlow, w: 0.014, deep: 0.0032, seed: 3, thick: (x, y, z) => 0.0095 * smooth(0.082, 0.05, y - 0.22 * Math.max(0, -z - 0.02) - 0.05 * Math.abs(x)), line: { burn: 0.012, temple: 0.012, high: 0.01, nape: 0.004 } })
      const bare: Sdf = (x, y, z) => smax(q.cap(x, y, z), y - 0.066 - 0.5 * Math.max(0, -z - 0.03), 0.006)
      const over = [0.05, 0.034, 0.017, -0.002, -0.022].map((z, k) =>
        path(
          Array.from({ length: 9 }, (_, i) => {
            const t = mix(0.95, -0.85, i / 8)
            const v: V3 = [Math.sin(t) * 0.085, Math.cos(t) * 0.075, z + 0.004 * Math.sin(i * 1.3 + k)]
            return onSkull(Math.atan2(v[0], v[2]), Math.atan2(v[1], Math.hypot(v[0], v[2])), 0.0032)
          }),
          [0.0045, 0.0052, 0.0054, 0.0054, 0.0052, 0.0048, 0.0043, 0.0036, 0.002],
          { steps: 3, side: [0, 0, 1], flat: 1.5 },
        ),
      )
      return hair(s, { ...q, cap: bare, locks: over, tris: 3000, h: 0.0026, melt: 0.002 })
    },
    ['#b9b4ac', '#dcd8d0'],
  ],
  [
    'spiky',
    'קוצים',
    (s) => {
      const locks: Lock[] = []
      for (const [b, n, long] of [[1.38, 5, 0.046], [1.1, 10, 0.05], [0.8, 13, 0.043]] as const) // prettier-ignore
        for (let k = 0; k < n; k++) {
          const a = ((k + 0.4 * dot(k, n)) / n) * Math.PI * 2
          const p = onSkull(a, b, 0.004)
          if (p[1] > 0.06) locks.push(comb(p, [Math.sin(a) * 0.5 + 0.12, 0.9 - 0.45 * (1.3 - b), Math.cos(a) * 0.42 + 0.4], { long: long * (0.85 + 0.3 * dot(k + 9, n)), w: 0.0165, off: [0.004, 0.036], fall: 0.02, flat: 1.35, steps: 7, shape: [1, 0.85, 0.05] }, skull))
        }
      return hair(s, { ...close({ flow: crownFlow(), w: 0.017, deep: 0.004, thick: (_x, y) => 0.006 + 0.006 * smooth(0.03, 0.07, y), line: { burn: 0.01, temple: 0.003, nape: 0.003 } }), locks, whole: true, tris: 4200, h: 0.0032, hi: [0.13, 0.18, 0.15], melt: 0.004 })
    },
    FAIR,
  ],
  [
    'crest',
    'רצועה באמצע',
    (s) => {
      // (locks one behind the other, over shaved sides)
      const f: Sdf = (x, y, z) => {
        const high = 0.03 * smooth(-0.115, -0.03, z) + 0.01 * smooth(0, 0.06, z)
        const lock = Math.abs(Math.sin(((z + 0.4 * y) / 0.026) * Math.PI))
        return smax(skull(x, y, z) - 0.008 - high * (0.86 + 0.26 * lock) * smooth(0.03, 0.006, Math.abs(x)), Math.abs(x) - 0.021 - 0.002 * lock, 0.008)
      }
      const shaved = cap(() => 0.0028, hairline({ burn: 0.004, temple: 0.004 }), 0.002)
      const line = hairline({ high: 0.001 })
      return hair(s, { cap: (x, y, z) => Math.min(shaved(x, y, z), smax(f(x, y, z), line(x, z) - y, 0.006)), flow: both((x, y, z) => Math.abs(x) < 0.028 && skull(x, y, z) > 0.0065, seamless((_x, y, z) => [z + 0.4 * y, y]), seamless((x, y) => [x, y])), at: (_x, y, z, k) => ({ h: 0, id: 0, c: 0, v: y, q: k! > 10 ? (z + 0.4 * y) / 0.013 : 0.5 }), paint: (x, y, z) => smooth(0.012, 0.045, skull(x, y, z)), tris: 3400, h: 0.0032, hi: [0.12, 0.185, 0.14] })
    },
    ['#8a3d1c', '#c06a34'],
  ],
  ['bowl', 'פוני מלא סביב', lying({ flow: crownFlow(-0.02, 0.0), w: 0.021, deep: 0.0044, seed: 10, thick: (_x, y) => 0.0125 + 0.0065 * smooth(0.1, 0.03, y), line: { high: -0.03, temple: -0.012, burn: -0.008, ears: -0.008, nape: -0.022 }, fringe: 0.006, nape: 0.004, soft: 0.003 }), ['#241712', '#4a2f1e']],
  [
    'messy',
    'פרוע',
    (s) => {
      const q = close({ flow: round((x, y, z) => [Math.atan2(x - 0.02, z + 0.045) * 0.088 + 0.006 * Math.sin(y * 60 + x * 40), y], 6.2832 * 0.088), w: 0.0215, deep: 0.0078, seed: 15, thick: (_x, y) => 0.0105 + 0.008 * smooth(0.02, 0.09, y), line: { burn: 0.008, nape: 0.008 }, fringe: 0.024, nape: 0.014 })
      const locks = tufts([[0.12, 1.0, [0.5, -0.25, 0.9], 0.07], [-0.4, 0.98, [-0.3, -0.2, 1], 0.072, 0.018], [0.8, 0.85, [0.9, -0.2, 0.5], 0.06], [-1.05, 0.82, [-0.9, -0.2, 0.35], 0.06], [2.7, 1.2, [0.5, 0.35, -0.7], 0.045, 0.012], [-2.4, 0.75, [-0.7, -0.25, -0.7], 0.055], [1.9, 0.55, [0.8, -0.4, -0.3], 0.052], [-1.7, 0.5, [-0.8, -0.4, -0.2], 0.052], [2.9, 0.3, [0.15, -0.6, -0.8], 0.05]], { lift: 0.015, fall: 0.5 }) // prettier-ignore
      return hair(s, { ...q, locks, whole: true, tris: 4600, h: 0.0033, hi: [0.14, 0.18, 0.15], lo: [-0.14, -0.13, -0.16], melt: 0.004 })
    },
    ['#6b4128', '#a0703f'],
  ],
  // ── curls ──
  [
    'curls',
    'תלתלים',
    (s) => {
      const line = hairline({ high: 0.002 })
      return hair(s, { cap: cap(() => 0.013, line), more: snails({ count: 124, r: 0.0205, off: 0.017, seed: 7, line, more: (a, b) => 0.012 * smooth(0.2, 1.1, b) + 0.004 * Math.cos(a) }), tris: 6000, h: 0.0036, melt: 0.0022, hi: [0.14, 0.2, 0.16], lo: [-0.14, -0.13, -0.16] })
    },
    ['#5a3418', '#8a5a2e'],
  ],
  [
    'top-curls',
    'תלתלים למעלה',
    (s) => {
      const line = hairline({ burn: 0.012, temple: 0.004, nape: 0.003 })
      const top = snails({ count: 124, r: 0.0195, off: 0.013, seed: 3, line, more: (_a, b) => 0.012 * smooth(0.5, 1.2, b), keep: (p) => p[1] > 0.06 + 0.1 * Math.max(0, -p[2]) })
      return hair(s, { cap: cap((_x, y) => 0.006 + 0.01 * smooth(0.045, 0.07, y), line, 0.004), more: top, tris: 5000, h: 0.0034, hi: [0.14, 0.19, 0.15], melt: 0.0025 })
    },
    DARK,
  ],
  [
    'fade-curls',
    'תלתלים וצדדים קצוצים',
    (s) => {
      const line = hairline({ burn: 0.005, temple: 0.005, nape: 0.002 })
      const top = snails({ count: 150, r: 0.0155, off: 0.008, seed: 9, line, keep: (p) => p[1] > 0.072 + 0.16 * Math.max(0, -p[2]) })
      return hair(s, { cap: cap((x, y, z) => 0.0026 + 0.0095 * fade(x, y, z, 0.05, 0.076), line, 0.002), more: top, tris: 4600, h: 0.0032, hi: [0.13, 0.17, 0.14], melt: 0.002 })
    },
    BLACK,
  ],
  [
    'soft-set',
    'תלתלים רכים קצרים',
    (s) => {
      const line = hairline({ high: 0.002, temple: 0.002, burn: 0.004, nape: 0.004 })
      return hair(s, { cap: cap(() => 0.013, line), more: snails({ count: 74, r: 0.027, off: 0.0115, seed: 4, line, more: (_a, b) => 0.007 * smooth(0.1, 1.1, b) }), tris: 5200, h: 0.0036, melt: 0.003, hi: [0.14, 0.18, 0.15], lo: [-0.14, -0.13, -0.16] })
    },
    ['#d8d3ca', '#efeae2'],
  ],
  [
    'curly-bob',
    'קארה מתולתל',
    (s) => hair(s, { ...close({ flow: fallFlow(0.02), w: 0.02, deep: 0.005, thick: () => 0.011, line: { high: 0.003 }, part: 0.02 }), locks: ringlets(s, [[1.05, 14, 0.115, 0.62], [0.72, 18, 0.115, 0.98], [0.36, 15, 0.1, 1.25], [0.0, 11, 0.08, 1.6]], { r: 0.0085, w: 0.0135 }), tris: 6000, lo: [-0.19, -0.15, -0.2], hi: [0.19, 0.17, 0.17], h: 0.004, melt: 0.0022 }),
    ['#4a2c1a', '#96643c'],
  ],
  [
    'long-curls',
    'תלתלים ארוכים',
    (s) => hair(s, { ...close({ flow: fallFlow(-0.02), w: 0.02, deep: 0.005, thick: () => 0.012, line: { high: 0.003 }, part: -0.02 }), locks: ringlets(s, [[1.08, 13, 0.235, 0.66], [0.75, 17, 0.225, 1.0], [0.35, 14, 0.2, 1.3], [-0.05, 11, 0.17, 1.65]], { r: 0.0095, w: 0.0145, seed: 8 }), tris: 6400, lo: [-0.2, -0.27, -0.21], hi: [0.2, 0.17, 0.18], h: 0.0043, melt: 0.0022, hang: true }),
    ['#4a2c1a', '#96643c'],
  ],
  [
    'afro',
    'אפרו',
    (s) => {
      const cloud: Sdf = (x, y, z) => egg([0, 0.072, -0.032], [0.142, 0.128, 0.132])(x, y, z) - 0.0062 * fuzz(x, y, z, 62, 2) - 0.0034 * fuzz(x, y, z, 135, 5)
      const face: Sdf = egg([0, -0.06, 0.11], [0.0725, 0.12, 0.1])
      return hairPiece(s, { cap: (x, y, z) => smax(Math.min(cloud(x, y, z), skull(x, y, z) - 0.016), -face(x, y, z), 0.005), kind: 'fur', tris: 4200, lo: [-0.2, -0.1, -0.22], hi: [0.2, 0.25, 0.19], h: 0.0046 })
    },
    ['#241712', '#3a2a22'],
  ],
  [
    'flat-top',
    'אפרו ישר למעלה',
    (s) => {
      const line = hairline({ burn: 0.008, temple: 0.004, nape: 0.002 })
      const box: Sdf = (x, y, z) => smax(Math.hypot(x / 0.083, (z + 0.012) / 0.099) * 0.09 - 0.09, Math.max(y - 0.15 - 0.08 * z, 0.045 - y), 0.014)
      const f = cap((x, y, z) => 0.003 + 0.004 * fade(x, y, z, 0.0, 0.05), line, 0.002)
      return hairPiece(s, { cap: (x, y, z) => Math.min(f(x, y, z), smax(box(x, y, z) - 0.0024 * fuzz(x, y, z, 110, 4), line(x, z) + 0.001 - y, 0.004)), kind: 'fur', tris: 2800, hi: [0.13, 0.2, 0.13], h: 0.0036 })
    },
    BLACK,
  ],
  [
    'locs',
    'ראסטות קצרות',
    (s) => {
      const locks = strings(s, [[1.3, 8, 0.1, 0.5], [1.0, 12, 0.105, 0.85], [0.66, 13, 0.1, 1.05], [0.3, 11, 0.085, 1.35], [-0.05, 9, 0.065, 1.75]], 0.0118, 7, -0.05) // prettier-ignore
      return hair(s, { cap: cap(() => 0.0055, hairline({ high: 0.003 }), 0.003), locks, whole: true, tris: 5000, h: 0.0036, melt: 0.001, lo: [-0.17, -0.16, -0.19], hi: [0.17, 0.18, 0.16] })
    },
    ['#1b1411', '#4a2f1e'],
  ],
  [
    'long-locs',
    'ראסטות ארוכות',
    (s) => hair(s, { cap: cap(() => 0.006, hairline({ high: 0.003 })), locks: strings(s, [[1.12, 10, 0.31, 0.7], [0.75, 14, 0.3, 0.95], [0.3, 11, 0.25, 1.3], [-0.2, 8, 0.19, 1.8]], 0.0125, 5), whole: true, tris: 6000, lo: [-0.2, -0.36, -0.21], hi: [0.2, 0.16, 0.18], h: 0.0038, melt: 0.001, hang: true }),
    ['#241712', '#6a4326'],
  ],
  [
    'thin-plaits',
    'צמות ארוכות דקות',
    (s) => hair(s, { cap: cap(() => 0.0055, hairline({ high: 0.003 })), locks: strings(s, [[1.15, 11, 0.4, 0.75], [0.78, 17, 0.36, 0.85], [0.4, 14, 0.31, 1.05], [0.0, 11, 0.25, 1.5], [-0.35, 8, 0.2, 2.0]], 0.0092, 2), tris: 6400, lo: [-0.19, -0.42, -0.2], hi: [0.19, 0.15, 0.17], h: 0.0036, melt: 0.0008, hang: true }),
    ['#1b1411', '#5a3a24'],
  ],
  [
    'rows',
    'צמות צמודות',
    (s) => {
      // rows from the brow to the nape, each a little plait of its own
      const across = (x: number, y: number, z: number): [number, number] => [Math.atan2(x, y + 0.04) * 0.095, Math.atan2(y - 0.01, z + 0.012) * 0.09]
      const row = (x: number, y: number, z: number) => {
        const [u, v] = across(x, y, z)
        const q = u / 0.0172
        const n = Math.round(q)
        return { c: Math.abs(q - n) * 2, bead: Math.abs(Math.sin((v / 0.0115) * Math.PI + (n % 2) * 1.2)) }
      }
      const f = cap((x, y, z) => {
        const { c, bead } = row(x, y, z)
        return 0.0014 + 0.0086 * Math.sqrt(Math.max(0, 1 - c * c * 1.25)) * (0.68 + 0.32 * bead)
      }, hairline({ high: 0.002, temple: 0.005 }), 0.003) // prettier-ignore
      const tails: Lock[] = []
      for (let k = -3; k <= 3; k++) {
        const x = k * 0.0165
        tails.push(...plait([[x * 0.9, -0.04, -0.078 + 1.8 * x * x], [x * 1.1, -0.09, -0.1], [x * 1.25, -0.14, -0.108], [x * 1.45, -0.175 - 0.03 * Math.abs(Math.cos(k * 1.3)), -0.112]], 0.0085, 4)) // prettier-ignore
      }
      return hair(s, { cap: f, flow: seamless(across), at: (x, y, z) => ({ h: 0, id: 0, c: 0, v: across(x, y, z)[1], q: across(x, y, z)[0] / 0.0172 + 0.5 }), locks: tails, paint: (x, y, z) => 0.2 * row(x, y, z).bead, tris: 6000, lo: [-0.12, -0.22, -0.16], hi: [0.12, 0.14, 0.12], h: 0.0028, melt: 0.0015, hang: true })
    },
    ['#1b1411', '#3a2a22'],
  ],
  [
    'ring',
    'קירח עם שיער בצדדים',
    (s) => {
      const q = close({ flow: crownFlow(), w: 0.018, deep: 0.0055, seed: 2, thick: () => 0.0135, line: { ears: 0 } })
      const f: Sdf = (x, y, z) => smax(q.cap(x, y, z), y - 0.05 + 0.35 * Math.max(0, z), 0.014)
      return hair(s, { ...q, cap: f, tris: 1900, h: 0.0034 })
    },
    ['#eeeae2', '#ffffff'],
  ],
] // prettier-ignore
/** Plaits and locs as cords: rows of them from the head down over the shoulders. */
function strings(s: Self, rows: [b: number, count: number, long: number, from: number][], w: number, seed: number, up = -0.1): Lock[] {
  const free = egg([0, -0.053, 0.1], [0.062, 0.115, 0.085])
  const on = ground(s, s.body.trunk(0.3, 0.02))
  const g: Sdf = (x, y, z) => Math.min(on(x, y, z), (y < -0.053 ? Math.max(Math.abs(x) - 0.062, 0.015 - z) : free(x, y, z)) + 0.004)
  return rows.flatMap(([b, n, long, from]) =>
    Array.from({ length: n }, (_, k) => {
      const a = mix(from, Math.PI * 2 - from, k / (n - 1))
      const q = dot(k + n, seed)
      return comb(onSkull(a, b, 0.005), [Math.sin(a), up, Math.cos(a) - 0.25], { long: long * (0.94 + 0.12 * q), w: w * (0.92 + 0.16 * q), fall: 0.95, drag: 0.35, within: 0.1, off: [0.007, 0.011 + 0.005 * dot(k, seed + 1)], flat: 1.1, steps: 22, shape: [0.85, 1, 0.78] }, g) // prettier-ignore
    }),
  )
}

// ── beards ──
type Beard = {
  /** how thick at the cheeks and at the chin (metres) */
  thick: [number, number]
  /** how far under the chin it hangs, how wide it is there, and whether in two points */
  long?: number
  wide?: number
  fork?: boolean
  /** only so far from the middle (metres), or only the sides */
  only?: number
  sides?: boolean
  /** its upper edge on the cheek, higher or lower (metres) */
  up?: number
  tris?: number
  w?: number
  deep?: number
  lip?: number
  curl?: number
  bare?: boolean
}
function beard(s: Self, o: Beard): Piece[] {
  const { head } = s
  const my = head.mouthY
  const long = o.long ?? 0
  const flow = seamless((x, y, z) => [Math.atan2(x, Math.max(0.004, z + 0.012)) * mix(0.07, 0.05, smooth(-0.09, -0.16, y)), y])
  const locks: Locks = { flow, w: o.w ?? 0.0085, deep: o.deep ?? 0.0022, seed: 4 }
  const at: Lay = (x, y, z, k) => lockAt(locks, x, y, z, k)
  const tip = -0.108 - long
  const hanging = (x: number, y: number, z: number) => {
    if (!long) return 1
    const one = (cx: number, w: number): Sdf => {
      const c = path([[cx * 0.4, -0.088, 0.062], [cx * 0.75, mix(-0.1, tip, 0.45), 0.071], [cx, tip + 0.006, 0.066]], [0.031 * w, 0.0265 * w, 0.005], { steps: 6 }) // prettier-ignore
      return cord(c)
    }
    hung ??= o.fork ? [one(0.021, 0.86), one(-0.021, 0.86)] : [one(0, o.wide ?? 1)]
    return Math.min(...hung.map((f) => f(x, y, z)))
  }
  let hung: Sdf[] | null = null
  const edge = (x: number, y: number, z: number) => {
    const ax = Math.abs(x)
    if (o.sides) return Math.max((0.05 - ax) * 0.9, 0.012 - z, z - 0.03 - 0.25 * Math.max(0, -y - 0.02), y - 0.012, -0.058 + 0.3 * (0.075 - ax) - y)
    // down from the sideburn, across the cheek to the mouth's corner
    const top = mix(my + 0.012, -0.034 + (o.up ?? 0), smooth(0.022, 0.052, ax)) + 0.004 * smooth(0.02, 0.028, ax) * smooth(0.042, 0.034, ax) + 0.036 * smooth(0.05, 0.014, z)
    // bare round the lips
    const lips = 1 - Math.hypot(x / 0.0268, (y - my + 0.0012) / 0.0128)
    const soul = o.only ? Math.max((ax - o.only - 0.004 * smooth(-0.08, -0.1, y)) * 0.9, y - my + 0.006) : -1
    return Math.max((y - top) * 0.8, z > 0.045 ? lips * 0.013 : -1, (o.only ? 0.052 : 0.014) - z, soul)
  }
  const shell: Sdf = (x, y, z) => {
    const on = head.plain(x, y, z)
    if (on > 0.09) return on - 0.05
    const e = edge(x, y, z)
    const l = at(x, y, z)
    const th = mix(o.thick[0], o.thick[1], smooth(-0.035, -0.095, y) * smooth(0.075, 0.03, Math.abs(x)))
    // (never thinner than the grid it is made on, or its edge comes out in crumbs)
    let d = smax(on - Math.max(0.003, th * mix(0.3, 1, smooth(0, -0.02, e))) - l.h * smooth(0.002, -0.006, e), e, 0.003)
    if (long) d = smin(d, smax(hanging(x, y, z) - l.h * 1.4 - 0.0035 * (1 - Math.abs(l.c)) * smooth(tip + 0.03, tip, y), y + 0.076, 0.006), 0.012)
    return d
  }
  const out = [
    hair(s, {
      name: 'beard',
      cap: shell,
      flow,
      at,
      paint: (_x, y) => smooth(-0.07, tip, y) * (long ? 0.9 : 0.4),
      lo: [-0.09, tip - 0.015, -0.03],
      hi: [0.09, 0.025, 0.14],
      h: 0.0025,
      tris: o.tris ?? 1900,
      mirror: true,
    }),
  ]
  if (o.lip !== 0) out.push(moustache(s, { big: o.lip ?? 0.8, curl: o.curl }))
  return out
}
function moustache(s: Self, o: { big: number; curl?: number; wide?: number }): Piece {
  const my = s.head.mouthY
  const [c, b, w] = [o.curl ?? 0, o.big, o.wide ?? 1]
  const on = (x: number, y: number, out: number) => s.head.on(x, y, out)
  const arm = path(
    [
      on(0.001, my + 0.0145, 0.002),
      on(0.0095 * w, my + 0.0122, 0.0045 * b),
      on(0.02 * w, my + 0.0065, 0.005 * b),
      on(0.03 * w, my - 0.004 + 0.006 * c, 0.003),
      on((0.036 + 0.006 * c) * w, my - 0.012 * b + 0.028 * c, 0.002 + 0.004 * c),
    ],
    [0.0036 * b, 0.0066 * b, 0.0072 * b, 0.005 * b, 0.0012],
    { steps: 5 },
  )
  const other: Path = { ...arm, p: arm.p.map((v, k) => (k % 3 ? v : -v)), c: [-arm.c[0], arm.c[1], arm.c[2]] }
  return hairPiece(s, { name: 'moustache', locks: [arm, other], tips: TWO, lo: [-0.066, my - 0.045, 0.04], hi: [0.066, my + 0.04, 0.135], h: 0.0019, tris: 420, melt: 0.002 })
}
const BEARDS_MADE: [id: string, name: string, make: (s: Self) => Piece[]][] = [
  ['moustache', 'שפם', (s) => [moustache(s, { big: 1.1, curl: 0.25 })]],
  ['handlebar', 'שפם מסולסל', (s) => [moustache(s, { big: 1.05, curl: 0.85, wide: 1.12 })]],
  ['beard-short', 'זקן קצר', (s) => beard(s, { thick: [0.0024, 0.0048], tris: 1700, lip: 0.72 })],
  ['beard-boxed', 'זקן מעוצב', (s) => beard(s, { thick: [0.0022, 0.0076], up: -0.006, tris: 1800, lip: 0.8, w: 0.0078 })],
  ['beard-full', 'זקן מלא', (s) => beard(s, { thick: [0.0046, 0.011], long: 0.05, tris: 2300, lip: 1, w: 0.0105, deep: 0.0034 })],
  ['beard-long', 'זקן ארוך', (s) => beard(s, { thick: [0.006, 0.0135], long: 0.115, wide: 1.12, tris: 2600, lip: 1.15, w: 0.0115, deep: 0.0038 })],
  ['beard-forked', 'זקן בשני קצוות', (s) => beard(s, { thick: [0.0055, 0.012], long: 0.095, fork: true, tris: 2600, lip: 1.1, curl: 0.3, w: 0.011, deep: 0.0036 })],
  ['goatee', 'זקן תיש', (s) => beard(s, { thick: [0.004, 0.0082], only: 0.019, long: 0.022, wide: 0.6, tris: 900, lip: 0.72 })],
  ['circle', 'זקן עגול', (s) => beard(s, { thick: [0.0038, 0.0078], only: 0.0335, tris: 1100, lip: 0.85 })],
  ['sideburns', 'פאות לחיים', (s) => beard(s, { thick: [0.0058, 0.0058], sides: true, tris: 700, lip: 0, w: 0.0075 })],
]

const COLORS = ['#6b4128', '#8f5e3a']
export const HAIRS_MADE: Spec[] = HAIR.map(([id, name, make, colors]) => ({
  id,
  slot: 'hair',
  name,
  colors: colors ?? COLORS,
  make: (s) => {
    const q = make(s)
    const list = Array.isArray(q) ? q : [q]
    // (the skin well under it is not drawn)
    return {
      pieces: list.map((p): Baked => ({ ...p, way: { of: 'hair' } })),
      cover: list
        .filter((p) => p.name === 'hair')
        .map((p) => (x, y, z) => {
          // (only what is under it on the skull: a neck between long locks is seen from the side; by the face a little less, for a face changes)
          const h = toHead(s.body, [x, y, z])
          return Math.max(p.f(x, y, z) + 0.0045 + 0.004 * smooth(0, 0.03, h[2]), -0.045 - h[1])
        }),
    }
  },
}))
export const BEARDS: Spec[] = BEARDS_MADE.map(([id, name, make]) => ({
  id,
  slot: 'beard',
  name,
  colors: COLORS,
  make: (s) => ({ pieces: make(s).map((p): Baked => ({ ...p, way: { of: 'skin' } })), cover: [] }),
}))
/** Whom chance gives a style: how often to her and to him, from what age to what age, and which hair it suits (first
 *  letters: straight, wavy, curly, tight). */
const SUITS: Record<string, [her: number, his: number, from: number, to: number, grows: string]> = {
  long: [2, 0, 7, 60, 'w'], straight: [2.2, 0, 7, 50, 's'], waves: [2, 0, 14, 60, 'w'], 'fringe-long': [1.6, 0, 7, 45, 'sw'], shoulder: [2, 0, 9, 80, 'sw'], 'swept-behind': [1.2, 0, 16, 60, 'sw'],
  'half-up': [1.2, 0, 7, 45, 'sw'], 'high-pony': [1.2, 0, 7, 40, 'swct'], 'low-pony': [1.2, 0, 14, 80, 'swc'], 'side-plait': [1.1, 0, 9, 60, 'sw'], pigtails: [1.6, 0, 7, 12, 'swc'], 'space-buns': [1, 0, 7, 24, 'swct'],
  puffs: [3, 0, 7, 26, 'ct'], 'crown-plait': [0.8, 0, 9, 80, 'sw'], 'low-bun': [1.6, 0, 18, 80, 'swct'], pixie: [1.1, 0, 16, 80, 'sw'], rows: [2, 1.6, 7, 50, 't'], 'thin-plaits': [2.4, 0.7, 9, 55, 't'],
  'long-curls': [3, 0, 7, 60, 'c'], bob: [1.6, 0, 7, 80, 's'], 'bob-open': [1.8, 0, 14, 80, 'sw'], plaits: [1.8, 0, 7, 16, 'swc'], bun: [1.2, 0, 30, 80, 'swc'], ponytail: [1.2, 0.35, 7, 60, 'swc'],
  curls: [1.6, 2, 7, 80, 'c'], afro: [2, 1.6, 7, 70, 't'], short: [0.6, 2.6, 9, 80, 'sw'], swept: [0, 1.8, 24, 80, 'sw'], crop: [0.3, 0.9, 7, 80, 'swct'], locs: [0.8, 2, 14, 55, 't'],
  quiff: [0, 1.6, 15, 50, 'sw'], 'side-part': [0, 2, 9, 80, 'sw'], spiky: [0, 1.1, 8, 30, 's'], crest: [0.1, 0.3, 16, 32, 'swct'], 'man-bun': [0, 0.7, 19, 48, 'swc'], tucked: [0, 1.1, 14, 60, 'sw'],
  'top-curls': [0, 1.6, 12, 55, 'ct'], ring: [0, 2.2, 50, 80, 'swct'], 'side-waves': [1.3, 0, 17, 60, 'w'], curtains: [1.4, 0, 12, 45, 'sw'], lob: [1.6, 0, 18, 75, 's'], 'back-plait': [1.3, 0, 7, 60, 'swc'],
  bunches: [2, 0, 7, 13, 'sw'], 'top-knot': [1, 0, 16, 45, 'swct'], buzz: [0.1, 0.6, 16, 80, 'swct'], undercut: [0.3, 1.2, 16, 40, 'sw'], 'wavy-back': [0, 1.8, 30, 80, 'wc'], receding: [0, 1.6, 36, 75, 'swct'],
  'thin-top': [0, 1.5, 56, 80, 'sw'], bowl: [0.4, 1.8, 7, 13, 's'], messy: [0.2, 3, 7, 25, 'sw'], 'fade-curls': [0.2, 2.4, 9, 45, 'ct'], 'soft-set': [3, 0, 58, 80, 'swct'], 'curly-bob': [2.4, 0, 9, 75, 'c'],
  'flat-top': [0.1, 1.2, 9, 45, 't'], 'long-locs': [1.4, 0.8, 18, 60, 't'],
} // prettier-ignore
type Who = { woman: boolean; age: number; grows: 'straight' | 'wavy' | 'curly' | 'tight' }
type Of = { of: <T>(l: readonly (readonly [T, number])[]) => T }
/** A style for somebody. `has`: those that are made. */
export function hairBy(d: Of, o: Who, has: (id: string) => boolean): string {
  const l = Object.entries(SUITS)
    .filter(([id, q]) => has(id) && q[o.woman ? 0 : 1] > 0 && o.age >= q[2] && o.age <= q[3] && q[4].includes(o.grows[0]))
    .map(([id, q]) => [id, q[o.woman ? 0 : 1]] as const)
  return l.length ? d.of(l) : 'crop'
}
const GROWN: [id: string, often: number, from: number, to: number][] = [
  ['moustache', 1.2, 28, 80], ['handlebar', 0.7, 30, 80], ['beard-short', 2, 20, 80], ['beard-boxed', 1.8, 22, 60], ['beard-full', 1.4, 28, 80], ['beard-long', 0.8, 45, 80], ['beard-forked', 0.4, 40, 80],
  ['goatee', 0.9, 22, 70], ['circle', 1, 22, 65], ['sideburns', 0.4, 25, 80],
] // prettier-ignore
export const beardBy = (d: Of, age: number, has: (id: string) => boolean): string => d.of(GROWN.filter((b) => has(b[0]) && age >= b[2] && age <= b[3]).map((b) => [b[0], b[1]] as const))
/** the drawers a player looks for a style in */
export const HAIR_KINDS: [string, string[]][] = [
  ['ארוך', 'long straight waves side-waves curtains fringe-long shoulder swept-behind half-up long-curls long-locs thin-plaits tucked'.split(' ')],
  ['אסוף', 'ponytail high-pony low-pony side-plait back-plait plaits pigtails bunches space-buns puffs crown-plait bun top-knot low-bun man-bun rows'.split(' ')],
  ['קצר', 'bob bob-open lob pixie short messy bowl swept wavy-back crop buzz quiff side-part undercut spiky crest receding thin-top ring'.split(' ')],
  ['מתולתל', 'curls curly-bob afro flat-top locs long-locs top-curls fade-curls soft-set long-curls puffs thin-plaits rows'.split(' ')],
]
