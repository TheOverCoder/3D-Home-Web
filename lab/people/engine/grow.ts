import { BONES, type Bone as BoneName } from '../bones'
import { hairline, onSkull } from '../hair'
import { skull } from '../head'
import { mix, norm, smooth, type V3 } from '../sdf'
import { bendOf, HAIR, Strand, twistOf, weighs } from '../../physics/strand'
import { wetHair, whiteHere } from '../../physics/water'
import { G } from '../../physics/formulas'
import type { Cut } from './cuts'
import { Solid, type Raw } from './solid'

// Hair of single hairs, as it grows: each leaves the scalp at a place of its own. A few, the guides, are hairs by the book
// (physics/strand.ts: stiff, heavy, never longer, in nothing, held by what they lie on), and the drawn ones go with the two guides
// nearest to them. How it lies is not sculpted: loose guides are combed from the parting and let fall on the head, the neck and
// whatever is worn, as those are drawn (solid.ts); a tail and a plait hang each by a guide of its own that starts at the tie; short
// hair stands out of the head and bends by its own weight. What a style says: cuts.ts. How it moves: strands.ts; drawing: tress.ts.

/** hairs in all: the fine ones over, the broad dark ones under them, and the guides; pieces a guide has */
const [FINE, UNDER, GUIDES] = [1150, 300, 36]
export const N = 12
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

/** All of a head of hair, as plain numbers, made with the rest of the person. Places are the body's, as it was made. */
export type Grown = {
  /** points a drawn hair has, and how many hairs: first those under, then the fine ones, in no order */
  k: number
  under: number
  fine: number
  /** each point: where it is, and how much light comes there (0 to 1); and which way is out of the hair there (bytes, 128: none) */
  at: Float32Array<ArrayBuffer>
  out: Uint8Array<ArrayBuffer>
  /** each hair: how wide, its shade (0 to 1), how much of it is white (under 0: it is what ties the hair), where it ends (0 to 1 of its points; 2: nowhere, it goes on in another) */
  look: Float32Array<ArrayBuffer>
  /** and the two rows it goes with, with the second's share */
  of: Float32Array<ArrayBuffer>
  /** a row: the guide (-1: the head itself), and from where to where along it */
  rows: Float32Array<ArrayBuffer>
  /** the guides' points, where they came to lie, and each one's place before the root */
  guides: Float32Array<ArrayBuffer>
  from: Float32Array<ArrayBuffer>
  long: Float32Array<ArrayBuffer>
  /** how thick what it stands for is (0: loose hairs) */
  thick: Float32Array<ArrayBuffer>
  /** how many pieces each has: a short hair of many would swing too quickly to be gone after */
  pieces: Uint8Array<ArrayBuffer>
  curl: [number, number] | null
  solids: { bone: BoneName; raw: Raw }[]
  /** the head's middle */
  mid: V3
  /** the colour of what ties it */
  tie: V3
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
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const lerp = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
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

/** A place on a thing that is long: its middle there, and two ways across it. */
type Across = { c: V3; u: V3; v: V3 }

/** Grows the hair of a style on a made person. `mid`: the head's middle, `size`: metres of it to one of the middle head, `hat`: where it holds a place of the hair to, and how much that is in it. */
export function grow(
  q: Cut,
  solids: { bone: BoneName; solid: Solid }[],
  mid: V3,
  size: number,
  seed: number,
  o: {
    /** how big they will be drawn, of how they are made */ tall?: number
    long?: number
    full?: number
    white?: number
    hat?: (p: V3) => { p: V3; in: number }
    /** only so many guides, and nothing to draw */ only?: number
  } = {},
): Grown {
  const r = dice(seed * 7919 + 13)
  // (in their own metres it is as if weight were so many times more: what it does against stiffness goes by the length's cube)
  const g0 = G * (o.tall ?? 1) ** 3
  const line = hairline({ high: 0.002, ...q.line })
  const out = (p: V3): V3 => [mid[0] + p[0] * size, mid[1] + p[1] * size, mid[2] + p[2] * size]
  const [part, full] = [q.part ?? 0, 1 + 0.8 * (o.full ?? 0)]
  const by = 1 + (o.long ?? 0) * ((o.long ?? 0) > 0 ? 0.32 : 0.45)
  const low = (q.low ?? 0) * by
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
  const head = solids[0].solid
  /** a root on the head as it is drawn, and the way out of it there */
  const rooted = (p: V3): { p: V3; n: V3 } => {
    const w = out(p)
    for (let t = 0; t < 4; t++) {
      const d = head.off(w[0], w[1], w[2])
      if (d === 9) break
      for (let a = 0; a < 3; a++) w[a] -= head.out.getComponent(a) * d
    }
    return { p: w, n: [head.out.x, head.out.y, head.out.z] }
  }
  // ── the guides ──
  const ties = (q.ties ?? []).map((t) => {
    const w = rooted(t.at)
    const n = norm(t.out)
    return { ...t, w: add(w.p, w.n, 0.7 * (t.as === 'bun' ? 0.006 : t.r) * size), n, long: t.long * (t.as === 'bun' || t.as === 'puff' ? 1 + 0.3 * (o.full ?? 0) : by), guide: -1 }
  })
  const loose =
    q.low !== undefined ? roots(o.only ?? GUIDES, line, r, 0.1).filter((p) => !ties.length || p[1] < q.above!) : q.fringe !== undefined ? roots(GUIDES * 3, line, r, 0.1).filter(fringed) : []
  const hangs = ties.filter((t) => t.as === 'tail' || t.as === 'plait')
  const many = loose.length + hangs.length
  const ends = new Float32Array(many)
  const thick = new Float32Array(many)
  const pieces = new Uint8Array(many)
  const guides = new Float32Array(many * (N + 1) * 3)
  const from = new Float32Array(many * 3)
  /** Lets one fall, which starts at `w`, leaving it by `lean`, and was combed `way` first. */
  const fall = (g: number, w: V3, lean: V3, way: V3, L: number, r0: number) => {
    const keep = (i: number, y: number) => Math.max(pileAt(i, y, mid[1], size, full), r0 * Math.min(1, i / 2))
    const solid = (x: number, y: number, z: number, e: Float64Array, i: number) => {
      const d = off(x, y, z)
      for (let t = 0; t < 3; t++) [e[t], e[3 + t]] = [at[t], 0]
      e[6] = among(y, mid[1], size)
      return d - keep(i, y)
    }
    const n0 = (pieces[g] = Math.max(3, Math.min(N, Math.round(L / PIECE))))
    const s = strand(n0, L, r0 ? null : (q.curl ?? null), 0)
    s.root.set(w)
    for (let a = 0; a < 3; a++) from[g * 3 + a] = s.from[a] = w[a] - lean[a] * s.l
    const pts: V3[] = [[w[0], w[1], w[2]]]
    for (let k = 1; k <= n0; k++) {
      const c = pts[k - 1]
      way = norm([way[0], way[1] - (8 * s.l) / size, way[2]])
      let u = add(c, way, s.l * s.rest)
      for (let t = 0; t < 3; t++) {
        const d = off(u[0], u[1], u[2]) - keep(k, u[1])
        if (d >= 0) break
        u = add(u, at, -d)
      }
      way = norm(sub(u, c))
      pts.push(add(c, way, s.l * s.rest))
    }
    s.put((i) => pts[i])
    s.rub = 9
    s.g = g0
    for (let t = 0; t < 110; t++) s.step(1 / 50, solid)
    guides.set(s.x, g * (N + 1) * 3)
    ends[g] = L
    thick[g] = r0
  }
  /** along the head there: a way without what of it goes out of the head */
  const along = (way: V3, n: V3) => norm(add(way, n, -(way[0] * n[0] + way[1] * n[1] + way[2] * n[2])))
  for (const [g, p] of loose.entries()) {
    const sd = split(p)
    const back = smooth(0.03, -0.05, p[2])
    const brow = fringed(p)
    const way: V3 = brow ? [q.open ? 0.8 * sd : 0.1 * p[0], 0.1, 1] : q.behind ? [0.35 * sd * (1 - back), 0.2 - 0.4 * back, -1] : [sd * mix(1, 0.3, back), 0.15 - 0.5 * back, mix(-0.55, -0.7, back)]
    const front = smooth(0, 0.06, p[2])
    const length = brow ? 0.015 + p[1] - q.fringe! + 0.6 * Math.max(0, 0.09 - p[2]) : low + p[1] + 0.055 * smooth(0, 0.08, p[1]) - (q.layers ?? 0) * front + (q.behind ? 0.05 * front : 0)
    const { p: w, n } = rooted(p)
    // (a hair comes out of the scalp leaning: some 20 degrees from it)
    fall(g, w, norm(add(along(way, n), n, 0.36)), way, Math.max(0.03, length) * size, 0)
  }
  for (const [k, t] of hangs.entries()) fall((t.guide = loose.length + k), t.w, t.n, t.n, t.long * size, t.r * size * (t.as === 'tail' ? 1.6 : 1.45))
  const spot = (g: number, t: number): V3 => {
    const u = t * pieces[g]
    const i = Math.min(pieces[g] - 1, Math.floor(u))
    const j = (g * (N + 1) + i) * 3
    // (round its points, not in corners: Catmull and Rom's curve)
    return [0, 1, 2].map((a) => {
      const e = j + a
      const [p0, p1, p2, p3, f] = [guides[i ? e - 3 : e], guides[e], guides[e + 3], guides[i + 2 <= pieces[g] ? e + 6 : e + 3], u - i]
      return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)))
    }) as V3
  }
  const hangsBy = { guides, from, long: ends, thick, pieces, curl: q.curl ?? null, solids: solids.map((s) => ({ bone: s.bone, raw: s.solid.raw() })), mid }
  if (o.only) return { ...hangsBy, k: 0, under: 0, fine: 0, at: new Float32Array(), out: new Uint8Array(), look: new Float32Array(), of: new Float32Array(), rows: new Float32Array(), tie: [0, 0, 0] }
  // ── how long a hair's line is drawn, and how many of them ──
  const stand = q.stand
  const longest = Math.max(stand ? Math.max(stand.top, stand.side) * by : 0, ...Array.from(ends, (v, g) => (thick[g] ? 0.1 : v / size)))
  const K = q.curl ? Math.min(37, Math.max(stand ? 9 : 17, Math.round((longest / q.curl[1]) * 6))) : stand ? (longest < 0.02 ? 5 : 11) : 17
  // (a coil has more points, and the page draws one more between every two from near: so fewer hairs)
  const fine0 = Math.round(Math.min(2600, (FINE * 16) / Math.max(stand ? 5 : 16, (K - 1) * (q.curl ? 1.65 : 1))))
  const rows: number[] = []
  const row = (g: number, a = 0, b = 1) => rows.push(g, a, b) / 3 - 1
  for (let g = 0; g < loose.length; g++) row(g)
  const still = row(-1)
  type Drawn = { pts: V3[]; out?: V3[]; ao: (k: number, d: number) => number; wide: number; shade: number; white: number; end: number; a: number; b: number; w: number }
  const list: [under: Drawn[], fine: Drawn[]] = [[], []]
  /** out from the head's middle, and under it from the neck */
  const outOf = (c: V3): V3 => norm([c[0] - mid[0], c[1] - Math.max(mid[1] - 0.4 * size, Math.min(mid[1], c[1])), c[2] - mid[2] + 0.02 * size])
  const whites = (p: V3, over = true) => {
    const place = smooth(-0.06, 0.05, p[2]) * smooth(0.03, 0.06, Math.abs(p[0])) * 0.7 + 0.3 * smooth(-0.06, 0.05, p[2])
    const own = r()
    const share = whiteHere(o.white ?? 0, place)
    // (a broad one stands for so many that it has just its share)
    return over && share ? whiteOf(share, own) : share
  }
  const wide = (over: boolean) => (over ? 0.0026 * (0.7 + 0.6 * r()) : q.curl ? 0.0055 : 0.0085) * size

  // ── what grows on the head: each from its own place ──
  type Kind = { tie: number; side: number; brow: boolean }
  const kindOf = (p: V3): Kind => {
    const brow = fringed(p)
    const tie = !ties.length || brow || (q.above !== undefined && p[1] < q.above) ? -1 : ties.length > 1 && ties[0].at[0] * p[0] < 0 ? 1 : 0
    return { tie, side: split(p), brow }
  }
  const same = (a: Kind, b: Kind) => a.tie === b.tie && a.side === b.side && a.brow === b.brow
  const kinds = loose.map(kindOf)
  const two = (p: V3, kind: Kind) => {
    let [a, b, da, db] = [0, 0, 9, 9]
    for (const [g, u] of loose.entries()) {
      if (!same(kinds[g], kind)) continue
      const d = far(u, p)
      if (d < da) [b, db, a, da] = [a, da, g, d]
      else if (d < db) [b, db] = [g, d]
    }
    if (db > 8) b = a
    return { a, b, w: db > 8 || da + db < 1e-9 ? 0 : da ** 4 / (da ** 4 + db ** 4) }
  }
  const sheer = (g0 * weighs(HAIR)) / (2 * bendOf(HAIR))
  const core = out([0, 0.03, -0.012])
  /** (in a hat it lies close to the head) */
  const covered = (c: V3): V3 => {
    const h = o.hat!(c)
    const d = h.in && skull((h.p[0] - mid[0]) / size, (h.p[1] - mid[1]) / size, (h.p[2] - mid[2]) / size) - 0.004
    return d > 0 ? add(h.p, norm(sub(h.p, core)), -d * size * h.in) : h.p
  }
  /** The line of a hair that grows at p, and how long it is. */
  const lineOf = (p: V3, kind: Kind): { pts: V3[]; long: number; a: number; b: number; w: number; most?: number } => {
    const { p: w, n } = rooted(p)
    if (kind.tie >= 0) {
      // over the head by the shortest way to what ties it
      const t = ties[kind.tie]
      const [d0, d1] = [sub(w, core), sub(t.w, core)]
      const [l0, l1] = [Math.hypot(...d0), Math.hypot(...d1)]
      const turn = Math.acos(Math.max(-1, Math.min(1, (d0[0] * d1[0] + d0[1] * d1[1] + d0[2] * d1[2]) / l0 / l1)))
      const pts = Array.from({ length: K }, (_, k): V3 => {
        const u = k / (K - 1)
        const [s0, s1] = turn < 0.05 ? [1 - u, u] : [Math.sin((1 - u) * turn) / Math.sin(turn), Math.sin(u * turn) / Math.sin(turn)]
        const dir = norm([0, 1, 2].map((a) => (d0[a] / l0) * s0 + (d1[a] / l1) * s1) as V3)
        let c = add(core, dir, mix(l0, l1, u))
        // (and over the hair's line: not over the face or an ear)
        const over = (line((c[0] - mid[0]) / size, (c[2] - mid[2]) / size) + 0.006) * size + mid[1] - c[1]
        if (over > 0 && c[2] > mid[2] - 0.03 * size) c[1] += over * smooth(1, 0.75, u)
        for (let e = 0; e < 3 && u < 0.97; e++) {
          const d = head.off(c[0], c[1], c[2])
          if (d > 8) break
          c = add(c, [head.out.x, head.out.y, head.out.z], -d)
        }
        return k ? c : w
      })
      return { pts, long: Math.max(0.01, turn * l0), a: still, b: still, w: 0 }
    }
    if (!stand) {
      const g = two(p, kind)
      const [a0, b0] = [spot(g.a, 0), spot(g.b, 0)]
      const pts = Array.from({ length: K }, (_, k) => {
        const t = k / (K - 1)
        return add(add(w, sub(spot(g.a, t), a0), 1 - g.w), sub(spot(g.b, t), b0), g.w)
      })
      return { pts, long: mix(ends[g.a], ends[g.b], g.w), ...g }
    }
    const [y0, slope] = stand.from ?? [0.03, 0]
    const top = smooth(y0, y0 + (stand.from ? 0.012 : 0.05), p[1] + slope * Math.min(0, p[2])) * (stand.strip ? smooth(stand.strip, stand.strip * 0.6, Math.abs(p[0])) : 1)
    let L = mix(mix(stand.side, stand.back ?? stand.side, smooth(-0.02, -0.08, p[2])), stand.top, top) * by
    const s = split(p)
    const way: V3 =
      stand.way === 'out'
        ? [n[0], n[1] + 0.3, n[2] + 0.15]
        : stand.way === 'back'
          ? [0.3 * p[0] * 10, 0.1 - 0.6 * smooth(0, -0.08, p[2]), -1]
          : stand.way === 'side'
            ? [s * mix(1, 0.35, smooth(0, -0.07, p[2])), -0.3 * smooth(0.04, 0, p[1]), mix(0.45, -0.3, smooth(0.02, -0.05, p[2]))]
            : [p[0], p[1] - 0.115, p[2] + 0.05]
    // (combed back or aside it stands up in the middle, and lies on the sides)
    const lift = mix(Math.min(0.45, stand.lift), stand.lift, top) * (stand.way === 'back' || stand.way === 'side' ? 1 - 0.7 * smooth(0.02, 0.065, Math.abs(p[0])) : 1)
    let dir = norm(add(along(way, n), n, lift >= 1 ? 9 : lift / (1 - lift)))
    if (stand.level) L = Math.min(L, Math.max(0.004, dir[1] > 0.1 ? (stand.level * by - p[1]) / dir[1] : L))
    L *= size
    const pts: V3[] = [w]
    const ds = L / (K - 1)
    const skin = skull((w[0] - mid[0]) / size, (w[1] - mid[1]) / size, (w[2] - mid[2]) / size)
    for (let k = 1; k < K; k++) {
      // (a hair that is held at its root and hangs by its weight bends by κ = λg(L − s)²/2EI, as any beam)
      const bend = q.curl ? 0 : sheer * (L - (k - 1) * ds) ** 2 * ds
      dir = norm([dir[0] + dir[0] * dir[1] * bend, dir[1] - (1 - dir[1] * dir[1]) * bend, dir[2] + dir[2] * dir[1] * bend])
      const c = add(pts[k - 1], dir, ds)
      if (stand.flat) {
        const d = skull((c[0] - mid[0]) / size, (c[1] - mid[1]) / size, (c[2] - mid[2]) / size) - skin
        const most = stand.flat * full * mix(0.5, 1, top)
        if (d > most) {
          const e = norm(sub(c, core))
          for (let a = 0; a < 3; a++) c[a] -= e[a] * (d - most) * size
          dir = norm(sub(c, pts[k - 1]))
        }
      }
      pts.push(c)
    }
    return { pts, long: L, a: still, b: still, w: 0 }
  }
  // (hairs gather in wisps, and a wisp waves as one)
  const [count, pull] = q.wisps ?? [150, 0.4]
  const wisps = roots(count, line, r, 0.06).map((c) => {
    const kind = kindOf(c)
    return { c, kind, ph: r() * 6.283, by: 0.75 + 0.5 * r(), ...lineOf(c, kind) }
  })
  const first = (l: V3[], n: number) => {
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      ;[l[i], l[j]] = [l[j], l[i]]
    }
    return l.slice(0, n)
  }
  const shave = stand && Math.max(stand.top, stand.side) < 0.02
  const onHead: [V3, boolean][] = [
    ...(shave
      ? []
      : first(
          roots(UNDER * (ties.length && loose.length ? 1.6 : 1), (x, z) => line(x, z) + 0.01, r, 0.05),
          UNDER * 2,
        ).map((p): [V3, boolean] => [p, false])),
    ...first(roots(fine0, line, r, 0.05), fine0).map((p): [V3, boolean] => [p, true]),
  ]
  for (const [p, over] of onHead) {
    if (q.thin !== undefined && p[1] > 0.06 - 0.3 * Math.max(0, -p[2] - 0.05) && r() > (over ? q.thin : 0)) continue
    const kind = kindOf(p)
    const own = lineOf(p, kind)
    const length = own.long
    // (broad dark ones are for what hangs close together: a short side shows its skin)
    if (!over && stand && length < 0.018 * size) continue
    let mine = wisps[0]
    let best = 9
    for (const m of wisps) {
      const d = far(m.c, p) + (same(m.kind, kind) ? 0 : 1)
      if (d < best) [best, mine] = [d, m]
    }
    const tied = kind.tie >= 0
    const [lift, j, blunt] = [r() ** 1.5, r(), q.blunt ? 0.03 : 0.16]
    const end = tied ? 2 : 1 - blunt * r() * (over ? 1 : 1.4)
    const hold = (t: number) => (best > 0.9 ? 0 : tied ? 0.55 * smooth(0, 0.3, t) : pull * smooth(0.04, 0.7, t) * (stand ? smooth(0.008, 0.03, length / size) : 1))
    let pts = own.pts.map((c, k) => lerp(c, mine.pts[k], hold(k / (K - 1))))
    // the fine ones lie over the dark ones, one over the other: out from what they lie on, and where they hang free, out from the neck
    const lay = (c: V3, t: number): V3 => {
      const want = (over ? (tied ? 0.0035 + 0.004 * full * lift : 0.0028 + 0.0065 * full * lift) : 0.001) * size * smooth(0, 0.015 * size, t * length)
      // (and between its points it is straight: on the round of a head its middle is nearer)
      const sunk = c[1] > mid[1] - 0.05 * size ? (length / (K - 1)) ** 2 / (0.72 * size) : 0
      for (let e = 0; e < 2; e++) {
        const d = off(c[0], c[1], c[2]) - sunk * smooth(0, 0.015 * size, t * length)
        if (d >= want) break
        c = add(c, at, want - d)
      }
      return c
    }
    // (and its neighbours along the hair with it, for a hair goes round a shoulder in a bow)
    const eased = (l: V3[]) => {
      for (let e = 0; e < 2; e++) {
        let go = l.map((c, k): V3 => (k ? sub(lay(c, k / (K - 1)), c) : [0, 0, 0]))
        for (let s = 0; s < 2; s++) go = go.map((g, k) => (k && k < K - 1 ? lerp(g, lerp(go[k - 1], go[k + 1], 0.5), 0.5) : g))
        l = l.map((c, k) => add(c, go[k]))
      }
      return l
    }
    const loosely = !tied && !stand
    pts = pts.map((c, k) => {
      const t = k / (K - 1)
      if (!k) return c
      return lay(loosely ? add(c, outOf(c), (over ? 0.0045 * full * lift + 0.0015 : -0.0015) * smooth(0.02, 0.1, t * length) * size) : c, t)
    })
    // (no hair bends at a corner)
    if (K > 8) for (let e = 0; e < 2; e++) for (let k = 1; k < K - 1; k++) pts[k] = lerp(pts[k], lerp(pts[k - 1], pts[k + 1], 0.5), 0.5)
    pts = eased(pts)
    if (tied) {
      // (into the tie, in a round of its thickness)
      const t = ties[kind.tie]
      const [a, e] = [r() * 6.283, Math.sqrt(r()) * 0.8 * t.r * size * (t.as === 'bun' ? 0.3 : 1)]
      const u = norm(cross(t.n, Math.abs(t.n[0]) > 0.7 ? [0, 1, 0] : [1, 0, 0]))
      const v = cross(t.n, u)
      const to = add(add(t.w, u, Math.cos(a) * e), v, Math.sin(a) * e)
      pts = pts.map((c, k) => lerp(c, to, smooth(1 - (0.03 * size) / length, 1, k / (K - 1))))
    }
    if (q.curl && !tied) {
      // a curl is a coil round that way: as round as it grew (its hair stays as long as it is)
      const turns = (q.curl[1] * size) / 6.283
      pts = pts.map((c, k): V3 => {
        if (!k) return c
        const t = k / (K - 1)
        const d = norm(sub(pts[Math.min(K - 1, k + 1)], pts[k - 1]))
        const s = norm(cross(d, outOf(c)))
        const e = cross(s, d)
        const turn = mine.ph + (j - 0.5) * 0.9 + (t * length) / turns
        const round = q.curl![0] * size * mine.by * (0.85 + 0.3 * j) * smooth(0.02, 0.25, t) * (over ? 1 : 0.6)
        return add(add(c, s, Math.sin(turn) * round), e, (1 + Math.cos(turn)) * round)
      })
      pts = eased(pts)
    }
    if (o.hat) pts = pts.map(covered)
    // (one that lies on the face is brushed out of it: it is not drawn)
    const faced = loosely && !kind.brow && pts.some((c) => (c[2] - mid[2]) / size > 0.05 && Math.abs((c[1] - mid[1]) / size + 0.0275) < 0.0725 && off(c[0], c[1], c[2]) < 0.01 * size)
    // (light comes less between the hairs, by what they lie on)
    const deep = stand ? (q.curl ? 0.022 : 0.012) * size : 0.008
    list[over ? 1 : 0].push({
      pts,
      ao: (_k, d) => (over ? mix(0.5, 1, Math.max(0, Math.min(1, d / deep))) : 0.35),
      wide: wide(over),
      shade: r(),
      white: whites(p, over),
      end: faced ? 0.001 : end,
      a: own.a,
      b: own.b,
      w: own.w,
    })
  }

  // ── what is gathered ──
  /** One that goes along with others: `round`: where in them it is. */
  const inOne = (line0: (t: number) => Across, radius: (t: number) => number, a: number, b: number, rowIs: number, over: boolean, angle: (t: number) => number, deep: number, end: number, ao = 1) => {
    const [pts, o1]: V3[][] = [[], []]
    for (let k = 0; k < K; k++) {
      const t = mix(a, b, k / (K - 1))
      const { c, u, v } = line0(t)
      const [x, y] = [Math.cos(angle(t)), Math.sin(angle(t))]
      const n = norm([0, 1, 2].map((e) => u[e] * x + v[e] * y) as V3)
      pts.push(add(c, n, radius(t) * deep))
      o1.push(n)
    }
    list[over ? 1 : 0].push({
      pts,
      out: o1,
      ao: () => ao * (over ? mix(0.5, 1, deep * deep) : 0.4),
      wide: wide(over) * (over ? 1 : 0.75),
      shade: r(),
      white: whites([0, 0, -0.06]),
      end,
      a: rowIs,
      b: rowIs,
      w: 0,
    })
  }
  const frame = (c: V3, way: V3, side: V3): Across => {
    const u = norm(cross(way, side))
    return { c, u, v: norm(cross(way, u)) }
  }
  /** a rope of hairs along a line: in `parts` after each other, the hairs going round it `twist` times */
  const rope = (
    line0: (t: number) => Across,
    radius: (t: number) => number,
    parts: number,
    hairs: number,
    twist: number,
    rowOf: (a: number, b: number) => number,
    ao: (a: number) => number = () => 1,
  ) => {
    for (let s = 0; s < parts; s++) {
      const [a, b] = [s / parts, (s + 1) / parts]
      const on = rowOf(a, b)
      for (let h = 0; h < hairs * 1.3; h++) {
        const over = h < hairs
        const ph = (over ? h / hairs : h / (hairs * 0.3)) * 6.283 + r() * 0.3
        inOne(line0, radius, a, b + 0.04 / parts, on, over, (t) => ph + twist * 6.283 * t, over ? 0.86 + 0.16 * r() : 0.72, 2, ao((a + b) / 2))
      }
    }
  }
  /** what ties it: a few rounds of a band */
  const band = (c: Across, radius: number, on: number) => {
    const way = cross(c.u, c.v)
    for (let h = -1; h <= 1; h++) {
      const pts = Array.from({ length: K }, (_, k): V3 => add(add(add(c.c, c.u, Math.cos((k / (K - 1)) * 6.4) * radius), c.v, Math.sin((k / (K - 1)) * 6.4) * radius), way, h * 0.0022 * size))
      list[1].push({ pts, out: pts.map((p) => norm(sub(p, c.c))), ao: () => 1, wide: 0.0034 * size, shade: 0.5, white: -1, end: 2, a: on, b: on, w: 0 })
    }
  }
  for (const t of ties) {
    const side: V3 = Math.abs(t.at[0]) > 0.03 ? [0, 0, 1] : [1, 0, 0]
    const R = t.r * size
    if (t.guide >= 0) {
      const g = t.guide
      const long = t.long * size
      const line0 = (s: number) => frame(spot(g, Math.min(1, s)), norm(sub(spot(g, Math.min(1, s + 0.02)), spot(g, Math.max(0, Math.min(1, s) - 0.02)))), side)
      if (t.as === 'tail') {
        const all = row(g)
        const fat = (s: number) => R * (1 + 0.95 * smooth(0, 0.07 * size, s * long)) * (1 - 0.45 * smooth(0.45, 1, s))
        for (let h = 0; h < 560 / ties.length; h++) {
          const over = h < 430 / ties.length
          const ph = r() * 6.283
          inOne(line0, fat, 0, 1, all, over, () => ph, over ? r() ** 0.4 : 0.65 * r() ** 0.5, 1 - 0.3 * r())
        }
        if (!t.hid) band(line0(0.012), R * 1.04, row(g, 0.012, 0.012))
      } else {
        const [turn, last] = [0.05 * size * (t.r / 0.0125), 1 - (0.035 * size) / long]
        const fat = (s: number) => R * mix(1.25, 0.85, s)
        const parts = Math.ceil((long * last) / (turn * 0.7))
        const on = Array.from({ length: parts }, (_, k) => row(g, (k / parts) * last, ((k + 1) / parts) * last))
        for (let cord = 0; cord < 3; cord++) {
          const th = (s: number) => 6.283 * ((s * last * long) / turn + cord / 3)
          const cordAt = (s: number): Across => {
            const f = line0(s * last)
            return { ...f, c: add(add(f.c, f.v, 0.66 * fat(s) * Math.sin(th(s))), f.u, 0.36 * fat(s) * Math.sin(2 * th(s))) }
          }
          rope(
            cordAt,
            (s) => fat(s) * 0.56,
            parts,
            15,
            0.8,
            (a) => on[Math.round(a * parts)],
          )
        }
        // (and what is under the tie, loose)
        const tuft = row(g, last, 1)
        for (let h = 0; h < 46; h++) {
          const ph = r() * 6.283
          inOne(
            (s) => line0(mix(last, 1, s)),
            (s) => R * mix(0.5, 0.95, s),
            0,
            1,
            tuft,
            true,
            () => ph,
            r() ** 0.5,
            1 - 0.3 * r(),
          )
        }
        if (!t.hid) band(line0(last), R * 0.62, row(g, last, last))
        if (!t.hid) band(line0(0.01), R * 0.95, row(g, 0.01, 0.01))
      }
      continue
    }
    const f = frame(t.w, t.n, side)
    if (t.as === 'puff') {
      const c = add(t.w, t.n, t.long * size * 0.72)
      for (let h = 0; h < 520 / ties.length; h++) {
        const over = h < 400 / ties.length
        const d = norm([r() - 0.5, r() - 0.5, r() - 0.5])
        const ph = r() * 6.283
        const [u, L] = [norm(cross(d, [0.3, 0.5, 0.81])), t.long * size * (0.9 + 0.2 * r())]
        const v = cross(d, u)
        const pts = Array.from({ length: K }, (_, k): V3 => {
          const s = k / (K - 1)
          const turn = ph + (s * L * 6.283) / (q.curl![1] * size)
          return add(add(add(c, d, s * L), u, Math.cos(turn) * q.curl![0] * size), v, Math.sin(turn) * q.curl![0] * size)
        })
        list[over ? 1 : 0].push({
          pts,
          out: pts.map(() => d),
          ao: (k) => (over ? mix(0.35, 1, k / (K - 1)) : 0.35),
          wide: wide(over) * (over ? 1.3 : 0.8),
          shade: r(),
          white: whites([0, 0, 0]),
          end: over ? 1 : 0.85,
          a: still,
          b: still,
          w: 0,
        })
      }
      if (!t.hid) band({ ...f, c: add(t.w, t.n, 0.002 * size) }, R * 1.02, still)
    } else if (t.long > 0.01) {
      // a coil: the tail turned round itself, from the outside in
      const [high, round] = [t.long * size, 2.35]
      const a = 0.36 * R
      rope(
        (s) => {
          const th = s * round * 6.283
          const d = mix(R - a, 0.1 * R, s)
          const e = norm([0, 1, 2].map((i) => f.u[i] * Math.cos(th) + f.v[i] * Math.sin(th)) as V3)
          return { c: add(add(t.w, e, d), t.n, mix(0.3, 1, Math.sqrt(1 - (d / R) ** 2)) * (high - a * 0.6)), u: e, v: t.n }
        },
        (s) => a * mix(1, 0.8, s) * 1.08,
        7,
        34,
        1.3,
        () => still,
      )
    }
  }
  if (q.crown) {
    const R = q.crown * size
    const round = (s: number): V3 => {
      const a = s * 6.283 + 0.15
      const w = rooted(onSkull(a, 0.5 - 0.2 * Math.cos(a)))
      return add(w.p, w.n, R * 0.75)
    }
    for (let cord = 0; cord < 3; cord++)
      rope(
        (s) => {
          const c = round(s)
          const n = norm(sub(c, core))
          const v = norm(cross(norm(sub(round(s + 0.01), round(s - 0.01))), n))
          const th = 6.283 * (11 * s + cord / 3)
          return { c: add(add(c, v, 0.66 * R * 1.2 * Math.sin(th)), n, 0.36 * R * Math.sin(2 * th)), u: n, v }
        },
        () => R * 0.6,
        16,
        11,
        5,
        () => still,
      )
  }

  // ── in no order, so that the first of them are some of all ──
  for (const l of list)
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      // (what ties it is always drawn)
      ;[l[i], l[j]] = [l[j], l[i]]
    }
  list[1].sort((a, b) => +(b.white < 0) - +(a.white < 0))
  const all = [...list[0], ...list[1]]
  const grown: Grown = {
    k: K,
    under: list[0].length,
    fine: list[1].length,
    at: new Float32Array(all.length * K * 4),
    out: new Uint8Array(all.length * K * 4),
    look: new Float32Array(all.length * 4),
    of: new Float32Array(all.length * 3),
    rows: Float32Array.from(rows),
    ...hangsBy,
    tie: [0.5, 0.1, 0.1],
  }
  for (const [i, h] of all.entries()) {
    for (let k = 0; k < K; k++) {
      const c = h.pts[k]
      const n = h.out?.[k] ?? outOf(c)
      grown.at.set([...c, h.ao(k, h.out ? 0 : off(c[0], c[1], c[2]))], (i * K + k) * 4)
      grown.out.set([128 + 127 * n[0], 128 + 127 * n[1], 128 + 127 * n[2], 255], (i * K + k) * 4)
    }
    grown.look.set([h.wide, h.shade, h.white, h.end], i * 4)
    grown.of.set([h.a, h.b, h.w], i * 3)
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
export const among = (y: number, head: number, size: number) => mix(1, AMONG, smooth(0, 0.03 * size, y - head))
/** How far a guide's point keeps from what it lies on: as thick as the hair under it is. */
export const pileAt = (i: number, y: number, head: number, size: number, full: number) => (y > head - 0.06 * size ? PILE * full : LIES) * size * Math.min(1, i / 2)
/** A guide, so long and so wet. Of a curl: `curl` how round, and how far down one round goes. */
export function strand(n: number, long: number, curl: [number, number] | null, wet: number) {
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
