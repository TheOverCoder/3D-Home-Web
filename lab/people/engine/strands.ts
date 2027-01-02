import { Matrix4, Quaternion, Vector3, type Skeleton } from 'three'
import { BONES, type Bone as BoneName } from '../bones'
import { hairline, onSkull } from '../hair'
import { mix, norm, smooth, type V3 } from '../sdf'
import { bendOf, HAIR, Strand, twistOf, weighs } from '../../physics/strand'
import { dries, wetHair } from '../../physics/water'
import { G } from '../../physics/formulas'
import { much, on } from '../../physics/switch'
import { Moving, Solid, type Raw } from './solid'

// Loose hair of single hairs. Each leaves the scalp at a place of its own; a few of them, the guides, are hairs by the book
// (physics/strand.ts: stiff, heavy, never longer, in nothing, held by what they lie on), and the drawn ones go with the two
// guides nearest to them. How it lies is not sculpted: the guides are combed from the parting and let fall on the head, the neck
// and whatever is worn, as those are drawn (solid.ts). Drawing them: tress.ts.

/** What a style says of its hair; lengths in metres on the middle head. */
export type Style = {
  /** how far under the head's middle it comes down */
  low: number
  /** how far to the side it parts */
  part?: number
  /** a wave or a curl: how round, and how far down it one round of it goes */
  curl?: [round: number, turn: number]
  /** a fringe: how far over the head's middle it ends; `open`: parted */
  fringe?: number
  open?: boolean
  /** combed back from the face */
  behind?: boolean
  /** all of it over one shoulder */
  over?: 1 | -1
  /** how much shorter the front is, and how evenly it is cut (0: each where it ends) */
  layers?: number
  blunt?: boolean
}
export const LOOSE: Record<string, Style> = {
  long: { low: 0.29, part: 0.026, curl: [0.005, 0.13], layers: 0.03 },
  straight: { low: 0.33 },
  waves: { low: 0.3, part: -0.026, curl: [0.0095, 0.1], layers: 0.035 },
  'fringe-long': { low: 0.27, fringe: 0.036 },
  shoulder: { low: 0.175, part: 0.024, curl: [0.0035, 0.13] },
  'swept-behind': { low: 0.31, behind: true },
  'side-waves': { low: 0.31, part: -0.03, curl: [0.0095, 0.1], over: 1 },
  curtains: { low: 0.235, fringe: 0.052, open: true, curl: [0.0035, 0.14], layers: 0.045 },
  lob: { low: 0.135, part: 0.03, blunt: true },
  tucked: { low: 0.135, part: 0.02, curl: [0.004, 0.12], behind: true },
  bob: { low: 0.086, fringe: 0.036, blunt: true },
  'bob-open': { low: 0.082, part: -0.022, curl: [0.004, 0.09] },
  'long-curls': { low: 0.24, part: 0.02, curl: [0.0095, 0.05], layers: 0.03 },
}
/** hairs in all: the fine ones over, the broad dark ones under them, and the guides; pieces a guide has */
const [FINE, UNDER, GUIDES, N] = [1150, 300, 36, 12]
/** and how long a piece is at the least (metres) */
const PIECE = 0.025
/** how thick the hair is that a guide lies on, on the head and on what is worn (metres) */
const [PILE, LIES] = [0.0045, 0.0035]
/** how hair is held by what it lies on, towards its tip and back (ours: for hair on skin or cloth no measured number was found;
 *  hair on hair is 0.1 to 0.3, and more against its scales) */
const GRIP: [number, number] = [0.25, 0.4]
/** and over the brow, where it lies in the hair that grows there and not only on it, so many times more (ours too: without it all
 *  the hair of the brow slides into the face, which combed hair does not) */
const AMONG = 6
/** how much of its swing a lock loses a second, and how hard the air drags at it (ours: one hair alone is dragged some twenty times
 *  more, but in a lock it is behind the others) */
const [RUB, AIR] = [2.2, 1.1]
/** seconds for a head of hair to lose its water in a room (one to four hours) */
export const DRIES = 2 * 3600

/** All of a head of hair, as plain numbers, made with the rest of the person. Places are the body's, as it was made. */
export type Grown = {
  /** points a drawn hair has, and how many hairs: first those under, then the fine ones, in no order */
  k: number
  under: number
  fine: number
  /** each point: where it is, and how much light comes there (0 to 1) */
  at: Float32Array<ArrayBuffer>
  /** each hair: how wide, its shade (0 to 1), how much of it is white, where it ends (0 to 1 of its points) */
  look: Float32Array<ArrayBuffer>
  /** and its two guides, with the second's share */
  of: Float32Array<ArrayBuffer>
  /** the guides' points, where they came to lie, and each one's place before the root */
  guides: Float32Array<ArrayBuffer>
  from: Float32Array<ArrayBuffer>
  long: Float32Array<ArrayBuffer>
  /** how many pieces each has: a short hair of many would swing too quickly to be gone after */
  pieces: Uint8Array<ArrayBuffer>
  curl: [number, number] | null
  solids: { bone: BoneName; raw: Raw }[]
  /** the head's middle */
  mid: V3
}

const dice = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
/** Places all over the scalp, as far from each other everywhere, down to the hair's line: in the middle head's room. */
function roots(n: number, line: (x: number, z: number) => number, r: () => number, rough: number): V3[] {
  const out: V3[] = []
  const all = Math.round(n * 1.75)
  for (let k = 0; k < all; k++) {
    const p = onSkull(k * 2.39996 + (r() - 0.5) * rough, Math.max(-1.3, Math.asin(1 - (1.9 * (k + 0.5)) / all) + (r() - 0.5) * rough), 0)
    if (p[1] > line(p[0], p[2]) + 0.004 * r()) out.push(p)
  }
  return out
}
/** the solids hair meets, by the bone each goes with */
const SOLIDS: [BoneName, number][] = [['head', 0.008], ['neck', 0.01], ['chest', 0.012], ['armL', 0.012], ['armR', 0.012]] // prettier-ignore
/** Of a drawn person: `mine`: the corners hair may lie on. */
export function solidsOf(P: Float32Array, NN: Float32Array, I: ArrayLike<number>, BI: Uint8Array, BW: Uint8Array, mine: (v: number) => boolean, lowest: number) {
  return SOLIDS.flatMap(([bone, cell]) => {
    const b = BONES.indexOf(bone)
    const has = (v: number) => {
      if (P[v * 3 + 1] < lowest || !mine(v)) return false
      let w = 0
      for (let t = 0; t < 4; t++) if (BI[v * 4 + t] === b) w += BW[v * 4 + t]
      return w > 85
    }
    // (the inside of a collar looks inwards: what looks at the limb's own middle is not its outside)
    const c = [0, 0, 0, 0]
    for (let v = 0; v < P.length / 3; v++) if (has(v)) for (let t = 0; t < 4; t++) c[t] += t < 3 ? P[v * 3 + t] : 1
    const looks = (v: number) => bone === 'head' || (P[v * 3] - c[0] / c[3]) * NN[v * 3] + (P[v * 3 + 1] - c[1] / c[3]) * NN[v * 3 + 1] + (P[v * 3 + 2] - c[2] / c[3]) * NN[v * 3 + 2] > -0.01
    const s = Solid.of(P, NN, I, (v) => has(v) && looks(v), cell)
    return s ? [{ bone, solid: s }] : []
  })
}

/** Grows the hair of a style on a made person. `mid`: the head's middle, `size`: metres of it to one of the middle head. */
export function grow(q: Style, solids: { bone: BoneName; solid: Solid }[], mid: V3, size: number, seed: number, o: { long?: number; full?: number; white?: number } = {}): Grown {
  const r = dice(seed * 7919 + 13)
  const line = hairline({ high: 0.002 })
  const out = (p: V3): V3 => [mid[0] + p[0] * size, mid[1] + p[1] * size, mid[2] + p[2] * size]
  const [part, full] = [q.part ?? 0, 1 + 0.8 * (o.full ?? 0)]
  const long = o.long ?? 0
  const low = q.low * (1 + long * (long > 0 ? 0.32 : 0.45))
  const split = (p: V3) => (q.over && p[2] < 0 ? q.over : p[0] - part * smooth(-0.05, 0.02, p[2]) > 0 ? 1 : -1)
  const fringed = (p: V3) => q.fringe !== undefined && p[2] > 0.028 && Math.abs(p[0]) < 0.05
  // what it all lies on, as it was made
  const at: V3 = [0, 0, 0]
  const off = (x: number, y: number, z: number) => {
    let least = 9
    for (const { solid } of solids) {
      const d = solid.off(x, y, z)
      if (d >= least) continue
      least = d
      ;[at[0], at[1], at[2]] = [solid.out.x, solid.out.y, solid.out.z]
    }
    return least
  }
  /** a root on the head as it is drawn, and the way out of it there */
  const rooted = (p: V3): { p: V3; n: V3 } => {
    const head = solids[0].solid
    const w = out(p)
    for (let t = 0; t < 4; t++) {
      const d = head.off(w[0], w[1], w[2])
      if (d === 9) break
      for (let a = 0; a < 3; a++) w[a] -= head.out.getComponent(a) * d
    }
    return { p: w, n: [head.out.x, head.out.y, head.out.z] }
  }
  const solid = (x: number, y: number, z: number, w: Float64Array, i: number) => {
    const d = off(x, y, z)
    w[0] = at[0]
    w[1] = at[1]
    w[2] = at[2]
    w[3] = w[4] = w[5] = 0
    w[6] = among(y, mid[1], size)
    return d - pileAt(i, y, mid[1], size, full)
  }
  // ── the guides: combed away from the parting, and let fall ──
  const places = roots(GUIDES, line, r, 0.1)
  const ends = new Float32Array(places.length)
  const pieces = new Uint8Array(places.length)
  const guides = new Float32Array(places.length * (N + 1) * 3)
  const from = new Float32Array(places.length * 3)
  for (const [g, p] of places.entries()) {
    const sd = split(p)
    const back = smooth(0.03, -0.05, p[2])
    const brow = fringed(p)
    let way: V3 = brow ? [q.open ? 0.8 * sd : 0.1 * p[0], 0.1, 1] : q.behind ? [0.35 * sd * (1 - back), 0.2 - 0.4 * back, -1] : [sd * mix(1, 0.3, back), 0.15 - 0.5 * back, mix(-0.55, -0.7, back)]
    const front = smooth(0, 0.06, p[2])
    const length = brow ? 0.045 + p[1] - q.fringe! + 0.35 * Math.max(0, 0.085 - p[2]) : low + p[1] + 0.055 * smooth(0, 0.08, p[1]) - (q.layers ?? 0) * front + (q.behind ? 0.05 * front : 0)
    const L = Math.max(0.03, length) * size
    const { p: w, n } = rooted(p)
    const n0 = (pieces[g] = Math.max(3, Math.min(N, Math.round(L / PIECE))))
    const s = strand(n0, L, q.curl ?? null, 0)
    const up = way[0] * n[0] + way[1] * n[1] + way[2] * n[2]
    const flat = norm([way[0] - up * n[0], way[1] - up * n[1], way[2] - up * n[2]])
    for (let a = 0; a < 3; a++) {
      s.root[a] = w[a]
      // (a hair comes out of the scalp leaning: some 20 degrees from it)
      const lean = norm([0.36 * n[0] + flat[0], 0.36 * n[1] + flat[1], 0.36 * n[2] + flat[2]])
      s.from[a] = w[a] - lean[a] * s.l
      from[g * 3 + a] = s.from[a]
    }
    const pts: V3[] = [[w[0], w[1], w[2]]]
    for (let k = 1; k <= n0; k++) {
      const c = pts[k - 1]
      way = norm([way[0], way[1] - (8 * s.l) / size, way[2]])
      let u: V3 = [c[0] + way[0] * s.l * s.rest, c[1] + way[1] * s.l * s.rest, c[2] + way[2] * s.l * s.rest]
      for (let t = 0; t < 3; t++) {
        const d = off(u[0], u[1], u[2]) - pileAt(k, u[1], mid[1], size, full)
        if (d >= 0) break
        u = [u[0] - at[0] * d, u[1] - at[1] * d, u[2] - at[2] * d]
      }
      way = norm(sub(u, c))
      pts.push([c[0] + way[0] * s.l * s.rest, c[1] + way[1] * s.l * s.rest, c[2] + way[2] * s.l * s.rest])
    }
    s.put((i) => pts[i])
    s.rub = 9
    for (let t = 0; t < 110; t++) s.step(1 / 50, solid)
    guides.set(s.x, g * (N + 1) * 3)
    ends[g] = L
  }
  // ── the hairs: each from its own place, along the two guides nearest to it ──
  const K = q.curl ? Math.min(60, Math.max(17, Math.round((Math.max(...ends) / size / q.curl[1]) * 10))) : 17
  // (a coil has more points, and so fewer hairs)
  const fine0 = Math.round((FINE * 16) / Math.max(16, (K - 1) * 0.7))
  const first = (list: V3[], n: number) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
    return list.slice(0, n)
  }
  const [under, fine] = [
    first(
      roots(UNDER, (x, z) => line(x, z) + 0.01, r, 0.05),
      UNDER,
    ),
    first(roots(fine0, line, r, 0.05), fine0),
  ]
  const all = [...under, ...fine]
  const grown: Grown = {
    k: K,
    under: under.length,
    fine: fine.length,
    at: new Float32Array(all.length * K * 4),
    look: new Float32Array(all.length * 4),
    of: new Float32Array(all.length * 3),
    guides,
    from,
    long: ends,
    pieces,
    curl: q.curl ?? null,
    solids: solids.map((s) => ({ bone: s.bone, raw: s.solid.raw() })),
    mid,
  }
  const G3 = (g: number, t: number, a: number) => {
    const u = t * pieces[g]
    const i = Math.min(pieces[g] - 1, Math.floor(u))
    const o = (g * (N + 1) + i) * 3 + a
    // (round its points, not in corners: Catmull and Rom's curve)
    const [p0, p1, p2, p3, f] = [guides[i ? o - 3 : o], guides[o], guides[o + 3], guides[i + 2 <= pieces[g] ? o + 6 : o + 3], u - i]
    return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)))
  }
  /** out from the head's middle, and under it from the neck */
  const outOf = (c: V3): V3 => norm([c[0] - mid[0], c[1] - Math.max(mid[1] - 0.4 * size, Math.min(mid[1], c[1])), c[2] - mid[2] + 0.02 * size])
  // (hairs gather in locks, and a lock waves as one)
  const locks = roots(150, line, r, 0.06).map((c) => ({ c, side: split(c), brow: fringed(c), ph: r() * 6.283, by: 0.75 + 0.5 * r() }))
  const two = (p: V3) => {
    const [sd, brow] = [split(p), fringed(p)]
    let [a, b, da, db] = [0, 0, 9, 9]
    for (const [g, u] of places.entries()) {
      if (split(u) !== sd || fringed(u) !== brow) continue
      const d = far(u, p)
      if (d < da) [b, db, a, da] = [a, da, g, d]
      else if (d < db) [b, db] = [g, d]
    }
    if (db > 8) b = a
    return { a, b, w: db > 8 || da + db < 1e-9 ? 0 : da ** 4 / (da ** 4 + db ** 4) }
  }
  const middles = locks.map((l) => ({ ...l, ...two(l.c), root: rooted(l.c).p }))
  for (const [i, p] of all.entries()) {
    const over = i >= under.length
    const { p: w } = rooted(p)
    const { a, b, w: wb } = two(p)
    const [sd, brow] = [split(p), fringed(p)]
    let mine = middles[0]
    let best = 9
    for (const m of middles) {
      const d = far(m.c, p) + (m.side === sd && m.brow === brow ? 0 : 1)
      if (d < best) [best, mine] = [d, m]
    }
    const [lift, j, blunt] = [r() ** 1.5, r(), q.blunt ? 0.03 : 0.16]
    const end = 1 - blunt * r() * (over ? 1 : 1.4)
    const pts: V3[] = []
    for (let k = 0; k < K; k++) {
      const t = k / (K - 1)
      let c: V3 = [0, 0, 0]
      const hold = 0.4 * smooth(0.04, 0.7, t)
      for (let e = 0; e < 3; e++) {
        const own = w[e] + (G3(a, t, e) - G3(a, 0, e)) * (1 - wb) + (G3(b, t, e) - G3(b, 0, e)) * wb
        const lock = mine.root[e] + (G3(mine.a, t, e) - G3(mine.a, 0, e)) * (1 - mine.w) + (G3(mine.b, t, e) - G3(mine.b, 0, e)) * mine.w
        c[e] = mix(own, lock, hold)
      }
      pts.push(c)
    }
    // the fine ones lie over the dark ones, one over the other: out from what they lie on, and where they hang free, out from the neck
    const length = mix(ends[a], ends[b], wb)
    const lay = (c: V3, t: number): V3 => {
      const want = (over ? 0.0028 + 0.0065 * full * lift : 0.001) * size * smooth(0, 0.015 * size, t * length)
      // (and between its points it is straight: on the round of a head its middle is nearer)
      const sunk = c[1] > mid[1] - 0.05 * size ? (length / (K - 1)) ** 2 / (0.72 * size) : 0
      for (let e = 0; e < 2; e++) {
        const d = off(c[0], c[1], c[2]) - sunk * smooth(0, 0.015 * size, t * length)
        if (d >= want) break
        c = [c[0] + at[0] * (want - d), c[1] + at[1] * (want - d), c[2] + at[2] * (want - d)]
      }
      return c
    }
    for (let k = 1; k < K; k++) {
      const t = k / (K - 1)
      const o = outOf(pts[k])
      const by = (over ? 0.0045 * full * lift + 0.0015 : -0.0015) * smooth(0.02, 0.1, t * length) * size
      pts[k] = lay([pts[k][0] + o[0] * by, pts[k][1] + o[1] * by, pts[k][2] + o[2] * by], t)
    }
    // (no hair bends at a corner)
    for (let e = 0; e < 2; e++) for (let k = 1; k < K - 1; k++) pts[k] = lay([0, 1, 2].map((a) => (pts[k - 1][a] + 2 * pts[k][a] + pts[k + 1][a]) / 4) as V3, k / (K - 1))
    if (q.curl) {
      // a curl is a coil round that way: as round as it grew (its hair stays as long as it is)
      const coil = pts.map((c, k): V3 => {
        const t = k / (K - 1)
        const d = norm(sub(pts[Math.min(K - 1, k + 1)], pts[Math.max(0, k - 1)]))
        const n = outOf(c)
        const s = norm([d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]])
        const e: V3 = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]]
        const turn = mine.ph + (j - 0.5) * 0.9 + (t * length * 6.283) / (q.curl![1] * size)
        const round = q.curl![0] * size * mine.by * (0.85 + 0.3 * j) * smooth(0.02, 0.25, t) * (over ? 1 : 0.6)
        const [x, y] = [Math.sin(turn) * round, (1 + Math.cos(turn)) * round]
        return [c[0] + s[0] * x + e[0] * y, c[1] + s[1] * x + e[1] * y, c[2] + s[2] * x + e[2] * y]
      })
      for (let k = 0; k < K; k++) pts[k] = k ? lay(coil[k], k / (K - 1)) : coil[k]
    }
    let face = 0
    for (let k = 0; k < K; k++) {
      const d = off(pts[k][0], pts[k][1], pts[k][2])
      const [y, z] = [(pts[k][1] - mid[1]) / size, (pts[k][2] - mid[2]) / size]
      if (!brow && d < 0.01 * size && z > 0.05 && y < 0.045 && y > -0.1) face++
      // (one that lies on the face is brushed out of it: it is not drawn)
      // (light comes less between the hairs, by what they lie on)
      grown.at.set([...pts[k], over ? mix(0.5, 1, Math.max(0, Math.min(1, d / 0.008))) : 0.35], (i * K + k) * 4)
    }
    const own = r()
    const place = smooth(-0.06, 0.05, p[2]) * smooth(0.03, 0.06, Math.abs(p[0])) * 0.7 + 0.3 * smooth(-0.06, 0.05, p[2])
    grown.look.set([(over ? 0.00115 * (0.7 + 0.6 * r()) : 0.0085) * size, r(), o.white ? whiteOf(Math.min(1, o.white * (0.55 + 0.9 * place)), own) : 0, face ? 0.001 : end], i * 4)
    grown.of.set([a, b, wb], i * 3)
  }
  return grown
}
/** A hair is white or it is not, by itself, and a drawn one stands for a few: how many of those are white, when `share` of all are
 *  (`own`: its dice; as many as by chance, √(share·(1 − share)/n) more or less). */
const whiteOf = (share: number, own: number, n = 5) => {
  const u = Math.max(0.01, Math.min(0.99, own))
  return Math.max(0, Math.min(1, share + 0.55 * Math.log(u / (1 - u)) * Math.sqrt((share * (1 - share)) / n)))
}
/** How many times more it is held so high on the head. */
const among = (y: number, head: number, size: number) => mix(1, AMONG, smooth(0, 0.03 * size, y - head))
/** How far a guide's point keeps from what it lies on: as thick as the hair under it is. */
const pileAt = (i: number, y: number, head: number, size: number, full: number) => (y > head - 0.06 * size ? PILE * full : LIES) * size * Math.min(1, i / 2)
/** A guide, so long and so wet. Of a curl: `curl` how round, and how far down one round goes. */
function strand(n: number, long: number, curl: [number, number] | null, wet: number) {
  const h = wetHair(HAIR, wet)
  // (the hair in a round is longer than the round goes down)
  const rest = curl ? curl[1] / Math.hypot(curl[1], 2 * Math.PI * curl[0]) : 1
  const s = new Strand(n, long / rest, bendOf(h), twistOf(h), weighs(h))
  if (curl) [s.curl, s.rest] = [curl[0], rest]
  s.grip = [...GRIP]
  // (to be drawn, a thousandth of its length is enough)
  ;[s.exact, s.rounds] = [1e-3, 4]
  return s
}

const STILL = new Quaternion()
const [A, B, Q, H] = [new Vector3(), new Vector3(), new Quaternion(), new Quaternion()]
/** A head of hair that hangs and swings: where each guide is now, as the drawing takes it (`go`: for each point of a guide the
 *  turn from how it was made, and the way). */
export class Hairs {
  readonly go: Float32Array<ArrayBuffer>
  fresh = true
  /** 0 dry, 1 soaked */
  wet = 0
  private was = 0
  private left = 0
  private t = 0
  private list: Strand[] = []
  private readonly solids: { bone: number; go: Moving }[]
  constructor(readonly grown: Grown) {
    const n = grown.long.length
    this.go = new Float32Array(n * grown.k * 8)
    this.solids = grown.solids.map((s) => ({ bone: BONES.indexOf(s.bone), go: new Moving(Solid.from(s.raw)) }))
  }
  private size = 1
  private built = 0
  private readonly near = new Float64Array(6)
  private readonly solid = (x: number, y: number, z: number, o: Float64Array, i: number) => {
    let least = 9
    for (const s of this.solids) {
      if (s.go.beyond(x, y, z)) continue
      const d = s.go.off(x, y, z, this.near)
      if (d >= least) continue
      least = d
      o.set(this.near)
    }
    if (least === 9) return 9
    o[6] = among(y, this.y, this.size)
    return least - pileAt(i, y, this.y, this.size, 1) * 0.9
  }
  private y = 0
  private readonly mid = new Vector3()
  /** How far a place of the world is from the head. */
  away = (x: number, y: number, z: number) => Math.hypot(x - this.mid.x, y - this.mid.y, z - this.mid.z)
  private readonly m = new Matrix4()
  private place(s: Skeleton, still: boolean) {
    for (const q of this.solids) q.go.place(this.m.multiplyMatrices(s.bones[q.bone].matrixWorld, s.boneInverses[q.bone]), still)
    const b = BONES.indexOf('head')
    this.m.multiplyMatrices(s.bones[b].matrixWorld, s.boneInverses[b])
    this.size = this.m.getMaxScaleOnAxis()
    H.setFromRotationMatrix(this.m2.extractRotation(this.m))
    this.y = this.mid.fromArray(this.grown.mid).applyMatrix4(this.m).y
  }
  private readonly m2 = new Matrix4()
  /** Somebody is drawn who was not stepped: as it was made, with the head. */
  follow(s: Skeleton) {
    if (this.fresh) this.put(s)
  }
  private put(s: Skeleton) {
    this.place(s, true)
    const { guides, from, long, curl, pieces } = this.grown
    const b = this.size
    // (a taller one has longer hair)
    if (Math.abs(this.built - b) > 1e-4) [this.built, this.list, this.was] = [b, Array.from(long, (l, g) => strand(pieces[g], l * b, curl && [curl[0] * b, curl[1] * b], 0)), 0]
    for (const [g, q] of this.list.entries()) {
      const pts = Array.from({ length: q.n + 1 }, (_, i) => A.fromArray(guides, (g * (N + 1) + i) * 3).applyMatrix4(this.m).toArray() as V3) // prettier-ignore
      q.root.set(pts[0])
      q.from.set(A.fromArray(from, g * 3).applyMatrix4(this.m).toArray()) // prettier-ignore
      q.put((i) => pts[i])
    }
    this.fresh = false
    this.tell()
    // (until it is stepped it goes with the head)
    this.fresh = true
  }
  /** One frame, after the pose and its matrices. `wind`: metres a second, each second. */
  step(s: Skeleton, dt: number, wind: Vector3) {
    if (this.fresh) this.put(s)
    const h = Math.min(0.25, this.left + Math.max(0, dt))
    if (h < 1 / 240) {
      this.left = h
      return
    }
    this.left = 0
    this.t += h
    this.place(s, this.fresh)
    this.fresh = false
    const [falls, keeps, air, hard, solid] = [much('gravity'), much('inertia'), much('air'), much('stiff'), on('contact')]
    const blows = much('wind') * wind.length()
    if (Math.abs(this.wet - this.was) > 0.02 || (this.wet === 0) !== (this.was === 0)) {
      const w = wetHair(HAIR, (this.was = this.wet))
      for (const q of this.list) [q.EI, q.GJ, q.kg] = [bendOf(w), twistOf(w), weighs(w)]
    }
    const ei = bendOf(wetHair(HAIR, this.was)) * hard
    const { guides, from } = this.grown
    for (const [g, q] of this.list.entries()) {
      A.fromArray(guides, g * (N + 1) * 3).applyMatrix4(this.m)
      B.fromArray(from, g * 3).applyMatrix4(this.m)
      // (the head jumped to another place: the hair is there with it)
      if (Math.hypot(A.x - q.root[0], A.y - q.root[1], A.z - q.root[2]) > 0.5) {
        this.put(s)
        this.fresh = false
        return
      }
      q.root.set([A.x, A.y, A.z])
      q.from.set([B.x, B.y, B.z])
      q.EI = ei
      q.g = G * falls
      q.rub = RUB
      q.air = AIR * air
      if (keeps < 1) for (let i = 0; i < q.v.length; i++) q.v[i] *= keeps
      // a wind that pulls so much blows so fast: a = k·v²
      const gust = blows && q.air ? Math.sqrt(blows / q.air) * (0.85 + 0.25 * Math.sin(this.t * 5.1 + g * 0.7) + 0.15 * Math.sin(this.t * 11.3 + g * 1.9)) : 0
      for (let a = 0; a < 3; a++) q.wind[a] = gust ? (wind.getComponent(a) / wind.length()) * gust : 0
      q.step(h, solid ? this.solid : undefined)
    }
    this.tell()
  }
  /** It dries for so long in such air (degrees, and how damp: 0 to 1). */
  dry(secs: number, c = 20, damp = 0.5) {
    this.wet = dries(this.wet, secs, DRIES, c, damp)
  }
  /** What the drawing needs: at each point of each guide, how it turned and where to. */
  private tell() {
    const { k: K, guides } = this.grown
    const turns = this.turns
    for (const [g, q] of this.list.entries()) {
      // how each point turned, by the way through it; between two points, between their turns
      for (let i = 0; i <= q.n; i++) {
        const [j0, j1] = [Math.max(0, i - 1), Math.min(q.n, i + 1)]
        const [r0, r1] = [(g * (N + 1) + j0) * 3, (g * (N + 1) + j1) * 3]
        A.set(guides[r1] - guides[r0], guides[r1 + 1] - guides[r0 + 1], guides[r1 + 2] - guides[r0 + 2]).normalize().applyQuaternion(H) // prettier-ignore
        B.set(q.x[3 * j1] - q.x[3 * j0], q.x[3 * j1 + 1] - q.x[3 * j0 + 1], q.x[3 * j1 + 2] - q.x[3 * j0 + 2]).normalize()
        // (on the head a hair's neighbours are where the head has them; only further down do they turn about it)
        Q.setFromUnitVectors(A, B)
          .slerp(STILL, 1 - smooth(0.05, 0.2, (i * q.l) / this.size))
          .multiply(H)
        const sign = i && Q.x * turns[i * 4 - 4] + Q.y * turns[i * 4 - 3] + Q.z * turns[i * 4 - 2] + Q.w * turns[i * 4 - 1] < 0 ? -1 : 1
        ;[turns[i * 4], turns[i * 4 + 1], turns[i * 4 + 2], turns[i * 4 + 3]] = [Q.x * sign, Q.y * sign, Q.z * sign, Q.w * sign]
      }
      for (let k = 0; k < K; k++) {
        const u = (k / (K - 1)) * q.n
        const i = Math.min(q.n - 1, Math.floor(u))
        const [o, t, f] = [(g * (N + 1) + i) * 3, i * 4, u - i]
        Q.set(mix(turns[t], turns[t + 4], f), mix(turns[t + 1], turns[t + 5], f), mix(turns[t + 2], turns[t + 6], f), mix(turns[t + 3], turns[t + 7], f)).normalize() // prettier-ignore
        A.set(mix(guides[o], guides[o + 3], f), mix(guides[o + 1], guides[o + 4], f), mix(guides[o + 2], guides[o + 5], f)).applyQuaternion(Q).multiplyScalar(this.size) // prettier-ignore
        const at = (g * 2 * K + k) * 4
        const to = at + K * 4
        this.go[at] = Q.x
        this.go[at + 1] = Q.y
        this.go[at + 2] = Q.z
        this.go[at + 3] = Q.w
        for (let a = 0; a < 3; a++) this.go[to + a] = mix(q.x[3 * i + a], q.x[3 * i + 3 + a], f) - A.getComponent(a)
        this.go[to + 3] = this.size
      }
    }
    this.told++
  }
  private readonly turns = new Float64Array((N + 1) * 4)
  /** counts what was told: the drawing sends it on when it changed */
  told = 0
  /** Where a drawn hair's point is now (the world's), for a test. */
  point(i: number, k: number): V3 {
    const { at, of, k: K } = this.grown
    const o = (i * K + k) * 4
    const p: V3 = [0, 0, 0]
    for (const [g, w] of [
      [of[i * 3], 1 - of[i * 3 + 2]],
      [of[i * 3 + 1], of[i * 3 + 2]],
    ]) {
      const q = (g * 2 * K + k) * 4
      A.fromArray(at, o).applyQuaternion(Q.fromArray(this.go, q)).multiplyScalar(this.size) // prettier-ignore
      for (let a = 0; a < 3; a++) p[a] += w * (A.getComponent(a) + this.go[q + K * 4 + a])
    }
    return p
  }
  /** How deep a place of the world is in the person (metres; under 0: out of them). */
  deep(p: V3) {
    return -Math.min(...this.solids.map((s) => s.go.off(p[0], p[1], p[2], this.near)))
  }
  /** For a test: how far each tip is from where it would be were it stiff, the longest any guide is of what it is, the deepest it is in the body. */
  look() {
    const { guides } = this.grown
    const tips = this.list.map((q, g) => A.fromArray(guides, (g * (N + 1) + q.n) * 3).applyMatrix4(this.m).negate().add(B.fromArray(q.x, q.n * 3)).clone()) // prettier-ignore
    let [long, deep] = [0, 0]
    for (const q of this.list)
      for (let i = 0; i < q.n; i++) {
        long = Math.max(long, Math.hypot(q.x[3 * i + 3] - q.x[3 * i], q.x[3 * i + 4] - q.x[3 * i + 1], q.x[3 * i + 5] - q.x[3 * i + 2]) / q.l)
        deep = Math.max(deep, this.deep([q.x[3 * i + 3], q.x[3 * i + 4], q.x[3 * i + 5]]))
      }
    return { tips, long, deep }
  }
}
