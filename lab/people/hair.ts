import { EYE_R, fromHead, onNeck, skull, toHead } from './head'
import { hex, tone, wash, type Piece } from './piece'
import { blend, type Self } from './person'
import { boneOf } from './bones'
import { along, ball, clamp, cord, cross, curve, dice, dot, egg, lumps, mix, nearest, norm, path, ring, slope, smax, smin, smooth, stack as stackOf, tube, type Path, type Sdf, type V3 } from './sdf'

// Hair: a cap on the skull, and locks combed out of it. A lock grows step by step from its root the way it is combed,
// falls with its own weight, and slides over whatever is under it (the head, the neck, the shoulders), so long hair lies
// where hair would.

export type Lock = Path
const UP: V3 = [0, 1, 0]

/** A place on the skull from two angles: `a` round it (0 the face, + to the left), `b` up from the ears' height. */
export function onSkull(a: number, b: number, out = 0): V3 {
  const d: V3 = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]
  let r = 0.16
  const c: V3 = [0, 0.03, -0.012]
  for (let k = 0; k < 40; k++) {
    const q = skull(c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r) - out
    if (Math.abs(q) < 1e-5) break
    r -= q * 0.8
  }
  return [c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r]
}

export type Comb = {
  long: number
  /** how thick in its middle, and its shape along it (root, middle, tip) */
  w: number
  shape?: [number, number, number]
  /** how strongly it falls */
  fall?: number
  drag?: number
  within?: number
  /** how far off what is under it: at the root, at the tip */
  off?: [number, number]
  wave?: number
  turns?: number
  phase?: number
  flat?: number
  steps?: number
  /** pulled towards a place */
  to?: V3
  pull?: number
}
/** A lock combed from a root towards `way`, over `under`. */
export function comb(root: V3, way: V3, o: Comb, under: Sdf): Lock {
  const n = o.steps ?? 12
  const ds = o.long / n
  const [o0, o1] = o.off ?? [0.006, 0.01]
  let p: V3 = root
  let v = norm(way)
  const pts: V3[] = []
  const nor: V3[] = []
  const rs: number[] = []
  const [s0, s1, s2] = o.shape ?? [0.55, 1, 0.12]
  for (let k = 0; k <= n; k++) {
    const t = k / n
    const off = mix(o0, o1, t)
    let g = slope(under, p[0], p[1], p[2], 0.004)
    for (let q = 0; q < 3; q++) {
      const d = under(p[0], p[1], p[2])
      if (d >= off) break
      p = [p[0] + g[0] * (off - d), p[1] + g[1] * (off - d), p[2] + g[2] * (off - d)]
      g = slope(under, p[0], p[1], p[2], 0.004)
    }
    pts.push(p)
    nor.push(g)
    rs.push(o.w * (t < 0.45 ? mix(s0, s1, smooth(0, 0.45, t)) : mix(s1, s2, smooth(0.45, 1, t) ** 1.3)))
    const near = under(p[0], p[1], p[2]) < off + 0.003
    let w = v
    if (o.fall) w = norm([w[0], w[1] - o.fall * ds * 14, w[2]])
    if (o.to) {
      const d = norm([o.to[0] - p[0], o.to[1] - p[1], o.to[2] - p[2]])
      const q = o.pull ?? 0.5
      w = norm([mix(w[0], d[0], q), mix(w[1], d[1], q), mix(w[2], d[2], q)])
    }
    // (once it hangs free it swings in under itself)
    if (!near && o.drag) w = norm([w[0] * (1 - o.drag), w[1], w[2] * (1 - o.drag)])
    if (near) {
      const i = dot(w, g)
      if (i < 0) w = norm([w[0] - g[0] * i, w[1] - g[1] * i, w[2] - g[2] * i])
    }
    // (hair on a shoulder falls before it or behind it, not off its end)
    if (o.within && p[1] < -0.09 && Math.abs(p[0]) > o.within) w = norm([w[0] - Math.sign(p[0]) * 0.55, w[1] - 0.15, w[2] + (p[2] > -0.03 ? 0.45 : -0.45)])
    v = w
    p = [p[0] + v[0] * ds, p[1] + v[1] * ds, p[2] + v[2] * ds]
  }
  if (o.wave) {
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const dir = norm([pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]])
      const side = norm(cross(dir, nor[k]))
      const a = o.wave * smooth(0.1, 0.45, t) * Math.sin((o.phase ?? 0) + t * (o.turns ?? 2) * Math.PI * 2)
      const c = o.wave * 0.5 * smooth(0.1, 0.45, t) * (1 + Math.cos((o.phase ?? 0) + t * (o.turns ?? 2) * Math.PI * 2))
      pts[k] = [pts[k][0] + side[0] * a + nor[k][0] * c, pts[k][1] + side[1] * a + nor[k][1] * c, pts[k][2] + side[2] * a + nor[k][2] * c]
    }
  }
  const a = path(pts, rs, { steps: 2, flat: o.flat ?? 1.7 })
  // (which way each bit is flat: against what it lies on)
  const sides = new Float64Array(a.n * 3)
  for (let k = 0; k < a.n; k++) {
    const q = Math.min(n, (k / (a.n - 1)) * n)
    const i = Math.min(n - 1, Math.floor(q))
    const s = norm([mix(nor[i][0], nor[i + 1][0], q - i), mix(nor[i][1], nor[i + 1][1], q - i), mix(nor[i][2], nor[i + 1][2], q - i)])
    sides.set(s, k * 3)
  }
  a.sides = sides
  return a
}
const round = (pts: V3[], r: number | number[], steps = 3) => path(pts, r, { steps })

/** The line hair grows down to, by the angle round the head: `high` lifts it in front, `temple` lets it back there. */
export const hairline = (o: { high?: number; temple?: number; nape?: number; ears?: number; burn?: number } = {}) => {
  const y = curve([
    [0, 0.071 + (o.high ?? 0)],
    [0.42, 0.069 + (o.high ?? 0) + 0.5 * (o.temple ?? 0)],
    [0.8, 0.052 + (o.temple ?? 0)],
    [1.05, 0.02 + 0.5 * (o.temple ?? 0)],
    [1.22, -0.008 - (o.burn ?? 0)],
    [1.42, -0.004 - (o.burn ?? 0) * 0.8],
    [1.55, 0.019 + (o.ears ?? 0)],
    [1.85, 0.012 + (o.ears ?? 0)],
    [2.1, -0.03],
    [2.5, -0.064 - (o.nape ?? 0)],
    [Math.PI, -0.071 - (o.nape ?? 0)],
  ])
  return (x: number, z: number) => y(Math.abs(Math.atan2(x, z + 0.012)))
}
/** The hair close to the skull: how thick it is by place, down to its line. */
export const cap = (thick: (x: number, y: number, z: number) => number, down = hairline(), soft = 0.006): Sdf => {
  return (x, y, z) => {
    const e = y - down(x, z)
    return smax(skull(x, y, z) - thick(x, y, z) * mix(0.3, 1, smooth(0.001, 0.02, e)), -e * 0.75, soft)
  }
}

/** Hair as a piece: the cap and the locks melted a little into each other, its strands drawn along each lock. */
export function hairPiece(
  s: Self,
  o: {
    name?: string
    cap?: Sdf
    locks?: Lock[]
    more?: Sdf[]
    color?: string
    tips?: string
    melt?: number
    lo?: V3
    hi?: V3
    h?: number
    tris?: number
    kind?: 'hair' | 'fur'
    hang?: boolean
    mirror?: boolean
    under?: Sdf[]
    flow?: (x: number, y: number, z: number) => [number, number]
    clear?: Sdf
    strands?: number
  },
): Piece {
  const { body } = s
  const locks = o.locks ?? []
  const shapes = locks.map(cord)
  const k = o.melt ?? 0.0045
  /** across a lock from its middle, and how far along it */
  const acrossOf = (n0: number, x: number, y: number, z: number): [number, number] => {
    const a = locks[n0]
    const q = along(a, x, y, z)
    const [t, w] = [q.t, q.k]
    const i = Math.min(a.n - 2, q.i) * 3
    const dir = norm([a.p[i + 3] - a.p[i], a.p[i + 4] - a.p[i + 1], a.p[i + 5] - a.p[i + 2]])
    const n: V3 = a.sides ? [a.sides[i], a.sides[i + 1], a.sides[i + 2]] : Math.abs(dir[1]) > 0.8 ? [0, 0, 1] : UP
    const side = norm(cross(dir, n))
    return [(x - mix(a.p[i], a.p[i + 3], w)) * side[0] + (y - mix(a.p[i + 1], a.p[i + 4], w)) * side[1] + (z - mix(a.p[i + 2], a.p[i + 5], w)) * side[2], t]
  }
  const inner: Sdf = (x, y, z) => {
    let d = o.cap ? o.cap(x, y, z) : 1e3
    let at = -1
    let best = d
    for (let i = 0; i < shapes.length; i++) {
      const q = shapes[i](x, y, z)
      if (q < best) {
        best = q
        at = i
      }
      d = smin(d, q, k)
    }
    // strands: fine grooves down each lock
    if (o.strands && at >= 0 && Math.abs(d) < 0.012) d += o.strands * (0.6 - Math.abs(Math.sin((acrossOf(at, x, y, z)[0] / 0.0085) * Math.PI)))
    if (o.more) for (const f of o.more) d = smin(d, f(x, y, z), k)
    return o.clear ? smax(d, -o.clear(x, y, z), 0.008) : d
  }
  const base = hex(o.color ?? s.hairColor)
  const tips = o.tips ? hex(o.tips) : tone(base, 1.25)
  const lo: V3 = o.lo ?? [-0.13, -0.13, -0.15]
  const hi: V3 = o.hi ?? [0.13, 0.16, 0.13]
  const near = (x: number, y: number, z: number) => {
    let best = o.cap ? o.cap(x, y, z) + 0.001 : 1e3
    let at = -1
    for (let i = 0; i < locks.length; i++) {
      const d = shapes[i](x, y, z)
      if (d < best) {
        best = d
        at = i
      }
    }
    return at
  }
  const H = body.b.head
  return {
    name: o.name ?? 'hair',
    f: onNeck(body, inner),
    lo: fromHead(body, lo),
    hi: fromHead(body, hi),
    h: (o.h ?? 0.0036) * H,
    tris: o.tris ?? 3200,
    kind: o.kind ?? 'hair',
    under: o.under,
    look: (px, py, pz) => {
      const p = toHead(body, [px, py, pz])
      const i = locks.length ? near(...p) : -1
      let c = base
      if (i >= 0) {
        const t = along(locks[i], ...p).t
        // each lock a shade of its own, lighter to its tip
        c = wash(tone(base, 0.86 + 0.28 * (((i * 0.618) % 1) as number)), tips, 0.75 * smooth(0.35, 1, t))
      } else c = tone(base, 0.95 + 0.1 * lumps(p[0] * 60, p[1] * 60, p[2] * 60))
      return { c }
    },
    part: (x, y, z) => near(...toHead(body, [x, y, z])) + 1,
    uv: (px, py, pz, part) => {
      const [x, y, z] = toHead(body, [px, py, pz])
      if (part === 0 || !locks.length) return o.flow ? o.flow(x, y, z) : [Math.atan2(x, z) * 0.08, y]
      const [u, t] = acrossOf(part - 1, x, y, z)
      return [u + part * 0.31, t * 0.3]
    },
    bones: (x, y, z) => {
      const [, hy] = toHead(body, [x, y, z])
      const k2 = o.hang ? smooth(-0.13, -0.27, hy) * 0.9 : 0
      return k2 > 0.01 ? blend([[boneOf('head'), 1]], [[boneOf('chest'), 1]], k2) : [[boneOf('head'), 1]]
    },
    mirror: o.mirror,
  }
}

/** What hair lies on: the head, the neck, the shoulders and what is worn there. */
export const ground = (s: Self, worn?: Sdf): Sdf => {
  const { body, head } = s
  const H = body.b.head
  const f = worn ?? body.trunk(0.3, 0.012)
  return (x, y, z) => {
    const a = skull(x, y, z)
    const [px, py, pz] = [x * H + body.headAt[0], y * H + body.headAt[1], z * H + body.headAt[2]]
    if (y > 0) return smin(a, head.plain(x, y, z), 0.01)
    return Math.min(smin(a, head.plain(x, y, z), 0.01), Math.min(body.neck(px, py, pz), f(px, py, pz), body.arm((t) => body.ARM(t) + 0.012, 0, 0.4)(Math.abs(px), py, pz)) / H)
  }
}

// ── heads of hair ──

/** Where a face looks out: hair keeps off it. */
export const faceFree = (wide = 0.064, up = 0.058): Sdf => {
  const a = egg([0, up - 0.115, 0.1], [wide, 0.115, 0.085])
  return (x, y, z) => (y < up - 0.115 ? Math.max(Math.abs(x) - wide, 0.015 - z) : a(x, y, z))
}

/** Long hair from a parting, falling over the shoulders. */
export function longHair(
  s: Self,
  o: {
    long: number
    wave?: number
    part?: number
    color?: string
    tips?: string
    seed?: number
    w?: number
    tris?: number
    worn?: Sdf
    curl?: number
    high?: number
    free?: Sdf
    melt?: number
    frontLong?: number
  },
): Piece[] {
  const r = dice(o.seed ?? 3)
  const on = ground(s, o.worn)
  const free = o.free ?? faceFree()
  const g: Sdf = (x, y, z) => Math.min(on(x, y, z), free(x, y, z) + 0.004)
  const locks: Lock[] = []
  const px = (o.part ?? 0.25) * 0.08
  const w = o.w ?? 0.021
  const turns = o.curl ?? 2.1
  for (const side of [1, -1]) {
    // from the parting: front to back
    for (let k = 0; k < 10; k++) {
      const t = k / 9
      const z = mix(0.062, -0.08, t)
      const root = onSkull(Math.atan2(px + side * 0.003, z + 0.012), Math.acos(clamp(Math.hypot(px, z + 0.012) / 0.1, 0, 0.98)), 0.004)
      const long = o.long * mix(o.frontLong ?? 0.92, 1.05, t) * (0.96 + 0.08 * r()) + 0.12
      locks.push(
        comb(
          root,
          [side, 0.12, mix(0.12, -0.35, t)],
          {
            long,
            w: w * (0.95 + 0.15 * r()),
            fall: 0.95,
            drag: 0.3,
            within: 0.098,
            off: [0.0085, 0.0125 + 0.004 * r()],
            wave: o.wave ?? 0,
            turns: turns * long * 3,
            phase: k * 0.35 + side * 0.6 + r() * 0.4,
            flat: 2.3,
            steps: 22,
            shape: [0.55, 1, 0.5],
          },
          g,
        ),
      )
    }
  }
  // behind: from the crown down
  for (let k = 0; k < 11; k++) {
    const a = Math.PI + mix(-1.35, 1.35, k / 10)
    const root = onSkull(a, 0.7, 0.006)
    const long = o.long * (1 + 0.05 * Math.cos((k / 10 - 0.5) * 3)) * (0.97 + 0.07 * r()) + 0.05
    locks.push(
      comb(
        root,
        [Math.sin(a), -0.6, Math.cos(a)],
        {
          long,
          w: w * 1.1,
          fall: 0.95,
          drag: 0.3,
          within: 0.098,
          off: [0.0095, 0.012 + 0.005 * r()],
          wave: (o.wave ?? 0) * 0.9,
          turns: turns * long * 3,
          phase: k * 0.4 + r() * 0.3,
          flat: 2.1,
          steps: 20,
          shape: [0.7, 1.05, 0.5],
        },
        g,
      ),
    )
  }
  const low = -0.06 - o.long
  return [
    hairPiece(s, {
      cap: cap((_x, y) => 0.0085 + 0.004 * smooth(0.02, 0.09, y), hairline({ high: o.high ?? 0.004 })),
      locks,
      color: o.color,
      tips: o.tips,
      lo: [-0.2, Math.max(low, -0.55), -0.2],
      hi: [0.2, 0.16, 0.16],
      h: 0.0042,
      tris: o.tris ?? 5200,
      hang: true,
      melt: o.melt ?? 0.0085,
      strands: 0.002,
    }),
  ]
}

/** Hair lying close, combed one way: strands and grooves follow `flow` (across them, along them; metres). */
export function sleek(o: {
  flow: (x: number, y: number, z: number) => [number, number]
  thick?: (x: number, y: number, z: number) => number
  line?: ReturnType<typeof hairline>
  deep?: number
  every?: number
  soft?: number
}): { cap: Sdf; flow: (x: number, y: number, z: number) => [number, number] } {
  const every = o.every ?? 0.011
  const deep = o.deep ?? 0.0018
  return {
    flow: o.flow,
    cap: cap(
      (x, y, z) => {
        const [u, v] = o.flow(x, y, z)
        const q = (u / every) * Math.PI
        return (o.thick?.(x, y, z) ?? 0.0075) + deep * (Math.abs(Math.sin(q + 0.8 * lumps(u * 60, v * 14, 0, 3))) - 0.6) + deep * 0.5 * Math.sin(q * 0.37 + 1 + v * 12)
      },
      o.line ?? hairline({ high: 0.002 }),
      o.soft ?? 0.005,
    ),
  }
}
/** Across and along hair pulled to one place. */
export const flowTo = (to: V3) => {
  const c: V3 = [0, 0.02, -0.01]
  const n = norm([to[0] - c[0], to[1] - c[1], to[2] - c[2]])
  const u = norm(cross(Math.abs(n[1]) > 0.9 ? [0, 0, 1] : UP, n))
  const v = cross(n, u)
  return (x: number, y: number, z: number): [number, number] => {
    const p: V3 = [x - c[0], y - c[1], z - c[2]]
    return [Math.atan2(dot(p, u), dot(p, v)) * 0.075, dot(p, n)]
  }
}
/** A bob: one body of hair to the jaw, with a fringe or without. */
export function bob(s: Self, o: { long: number; fringe?: number; wide?: number; color?: string; tips?: string; tris?: number; wave?: number }): Piece {
  const L = -o.long
  const w = o.wide ?? 1
  const body: Sdf = (() => {
    const k = 1 / 0.95
    return stackOf([
      [L - 0.03, 0.09 * w, 0.06, 0.082, -0.012],
      [L + 0.012, 0.0985 * w, 0.069, 0.093, -0.012],
      [-0.03, 0.0985 * w, 0.077, 0.1, -0.012],
      [0.02, 0.0955 * w * k * 0.95, 0.091, 0.104, -0.012],
      [0.07, 0.084, 0.082, 0.092, -0.012],
      [0.105, 0.05, 0.05, 0.058, -0.012],
    ])
  })()
  const fr = o.fringe
  const opening: Sdf = (x, y, z) => {
    const top = fr ?? 0.066 - 7 * x * x
    const half = 0.0585 - 0.012 * smooth(-0.02, L, y)
    return Math.max(Math.abs(x) - half + 0.02 * smooth(top - 0.02, top + 0.005, y), y - top - 0.0022 * Math.sin(x * 260 + 1), 0.022 - z)
  }
  const f: Sdf = (x, y, z) => {
    const a = Math.atan2(x, z + 0.012)
    const g = 0.0026 * (Math.abs(Math.sin(a * 13 + 0.5 * lumps(a * 5, y * 16, 1, 2))) - 0.6) + 0.0014 * Math.sin(a * 31 + y * 20)
    const end = L + 0.006 * Math.sin(a * 13 * 2) * 0.5 + 0.004 * Math.sin(a * 5 + 1)
    let d = smin(body(x, y, z), skull(x, y, z) - 0.013, 0.02) - g - (o.wave ?? 0) * Math.sin(y * 90 + a)
    d = smax(d, end - y, 0.006)
    return smax(d, -opening(x, y, z), 0.006)
  }
  return hairPiece(s, {
    cap: f,
    color: o.color,
    tips: o.tips,
    lo: [-0.13, L - 0.03, -0.14],
    hi: [0.13, 0.15, 0.12],
    h: 0.0034,
    tris: o.tris ?? 2600,
    flow: (x, y, z) => [Math.atan2(x, z + 0.012) * 0.095, y],
  })
}

/** All of it combed to one place on the head: a ponytail's tie, a bun's foot. */
export function gathered(to: V3, o: { count?: number; w?: number; seed?: number; line?: ReturnType<typeof hairline>; sideOnly?: 1 | -1 } = {}): { locks: Lock[]; cap: Sdf } {
  const g: Sdf = (x, y, z) => skull(x, y, z)
  const down = o.line ?? hairline({ high: 0.002 })
  const locks: Lock[] = []
  const n = o.count ?? 26
  const r = dice(o.seed ?? 5)
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.05
    if (o.sideOnly && Math.sin(a) * o.sideOnly < -0.05) continue
    // its root: on the hair's line at this angle
    let root = onSkull(a, 0.9, 0.003)
    for (let b = 0.95; b > -1; b -= 0.03) {
      const q = onSkull(a, b, 0.003)
      if (q[1] < down(q[0], q[2]) + 0.004) break
      root = q
    }
    const far = Math.hypot(to[0] - root[0], to[1] - root[1], to[2] - root[2])
    const way = norm([to[0] - root[0], to[1] - root[1] + 0.02, to[2] - root[2]])
    locks.push(comb(root, way, { long: far * 1.12, w: (o.w ?? 0.0125) * (0.9 + 0.25 * r()), off: [0.004, 0.0085], to, pull: 0.35, flat: 2, steps: 9, shape: [0.6, 1, 0.55] }, g))
  }
  return { locks, cap: cap(() => 0.0065, down) }
}
/** Locks that fall from one place. */
export function tail(s: Self, from: V3, o: { long: number; count?: number; w?: number; wave?: number; seed?: number; out?: V3; spread?: number; worn?: Sdf; turns?: number }): Lock[] {
  const g = ground(s, o.worn)
  const r = dice(o.seed ?? 9)
  return Array.from({ length: o.count ?? 9 }, (_, k) => {
    const a = (k / (o.count ?? 9)) * Math.PI * 2
    const q = o.spread ?? 0.4
    const out = o.out ?? [0, 0.5, -1]
    return comb(
      [from[0] + Math.cos(a) * 0.006, from[1] + Math.sin(a) * 0.006, from[2]],
      [out[0] + Math.cos(a) * q, out[1] + Math.sin(a) * q, out[2]],
      {
        long: o.long * (0.85 + 0.25 * r()),
        w: (o.w ?? 0.016) * (0.85 + 0.3 * r()),
        fall: 0.95,
        off: [0.004, 0.014],
        wave: o.wave ?? 0.006,
        turns: o.turns ?? 1.6,
        phase: a,
        flat: 1.4,
        steps: 14,
        shape: [0.5, 1.1, 0.12],
      },
      g,
    )
  })
}
/** A plait down a line: three strands over each other. */
export function plait(line: V3[], w: number, twists: number): Lock[] {
  const mid = round(line, 0.01, 10)
  const at = (t: number): V3 => {
    const q = clamp(t) * (mid.n - 1)
    const i = Math.min(mid.n - 2, Math.floor(q))
    return [0, 1, 2].map((a) => mix(mid.p[i * 3 + a], mid.p[i * 3 + 3 + a], q - i)) as V3
  }
  return [0, 1, 2].map((k) => {
    const n = Math.round(twists * 8)
    const pts: V3[] = []
    const rs: number[] = []
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const c = at(t)
      const d = at(Math.min(1, t + 0.02))
      const dir = norm([d[0] - c[0], d[1] - c[1] - 1e-5, d[2] - c[2]])
      const side = norm(cross(dir, [0, 0, 1]))
      const out = cross(side, dir)
      const f = (t * twists + k / 3) * Math.PI * 2
      const size = w * mix(1, 0.62, t)
      const [u, v] = [Math.sin(f) * size * 0.8, Math.sin(f * 2) * size * 0.42]
      pts.push([c[0] + side[0] * u + out[0] * v, c[1] + side[1] * u + out[1] * v, c[2] + side[2] * u + out[2] * v])
      rs.push(size * 0.62)
    }
    return round(pts, rs, 1)
  })
}
/** Many small curls over the whole head. */
export function curls(o: { count: number; r: number; off: number; seed?: number; down?: ReturnType<typeof hairline>; more?: (a: number, b: number) => number }): Sdf[] {
  const r = dice(o.seed ?? 11)
  const down = o.down ?? hairline({ high: 0.004 })
  const out: Sdf[] = []
  for (let k = 0; k < o.count; k++) {
    // (evenly over the ball, each a little out of place)
    const b = Math.asin(1 - (1.62 * (k + 0.5)) / o.count)
    const a = k * 2.39996
    const extra = o.more?.(Math.atan2(Math.sin(a), Math.cos(a)), b) ?? 0
    const p = onSkull(a, b, o.off + extra + (r() - 0.5) * o.r * 0.7)
    if (p[1] < down(p[0], p[2]) + o.r * 0.55) continue
    const q = o.r * (0.8 + 0.45 * r())
    out.push(ring(p, q * 0.62, q * 0.5, [r() * 3, r() * 3, r() * 3]))
  }
  return out
}
/** Short locks standing out of the head, combed `way`. */
export function shortLocks(o: {
  rows: [b: number, count: number, long: number][]
  way: (a: number, b: number) => V3
  w: number
  lift?: number
  seed?: number
  arc?: [number, number]
  fall?: number
  tip?: number
}): Lock[] {
  const r = dice(o.seed ?? 21)
  const locks: Lock[] = []
  for (const [b, count, long] of o.rows)
    for (let k = 0; k < count; k++) {
      const [a0, a1] = o.arc ?? [0, Math.PI * 2]
      const a = mix(a0, a1, (k + 0.5 * (r() + 0.2)) / count)
      const root = onSkull(a, b + (r() - 0.5) * 0.08, 0.003)
      const w = o.way(a, b)
      locks.push(
        comb(
          root,
          [w[0] + (r() - 0.5) * 0.35, w[1] + (r() - 0.5) * 0.2, w[2] + (r() - 0.5) * 0.35],
          { long: long * (0.85 + 0.35 * r()), w: o.w * (0.85 + 0.35 * r()), off: [0.005, o.lift ?? 0.02], fall: o.fall ?? 0.25, flat: 1.6, steps: 7, shape: [0.8, 1, o.tip ?? 0.1] },
          skull,
        ),
      )
    }
  return locks
}

/** A beard: the jaw's own shape further out, its edge where a beard's is; `full` 0.3 short to 1 long. */
export function beard(s: Self, o: { full: number; long?: number; color?: string; moustache?: boolean; chinOnly?: boolean; seed?: number; tris?: number }): Piece[] {
  const { head } = s
  const f = head.face
  const my = head.mouthY
  const long = o.long ?? 0
  const g: Sdf = (x, y, z) => head.plain(x, y, z)
  const locks: Lock[] = []
  const r = dice(o.seed ?? 31)
  const on = (x: number, y: number) => head.on(x, y, 0.002)
  if (long > 0)
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < 9; k++) {
        const t = (k + (row % 2) * 0.5) / 8 - 0.5
        const x = t * (0.098 - row * 0.014)
        const y = -0.07 - row * 0.012 + Math.abs(t) * 0.055
        locks.push(
          comb(
            on(clamp(x, -0.05, 0.05), Math.max(-0.1, y)),
            [t * 0.4, -1, 0.25],
            {
              long: long * (1 - 0.55 * Math.abs(t)) * (0.8 + 0.35 * r()),
              w: 0.0105,
              off: [0.003, 0.012],
              fall: 0.6,
              wave: 0.0028,
              turns: 1.6,
              phase: k * 1.7 + row,
              flat: 1.3,
              steps: 9,
              shape: [0.8, 1, 0.12],
            },
            g,
          ),
        )
      }
  const edge = (x: number, y: number, z: number) => {
    const ax = Math.abs(x)
    // down from the sideburn, across the cheek to the mouth's corner
    const top = mix(my + 0.012, -0.006, smooth(0.022, 0.066, ax)) + (z < 0.0 ? 0.012 : 0)
    // bare round the lips
    const lips = 1 - Math.hypot(x / (0.0265 * f.lips.wide), (y - my + 0.001) / (0.0125 * mix(1, f.lips.full, 0.6)))
    const soul = o.chinOnly ? (ax - 0.026) * 0.9 : -1
    return Math.max((y - top) * 0.8, z > 0.045 ? lips * 0.013 : -1, -z - 0.018, soul)
  }
  const th = (x: number, y: number, z: number) => (0.0036 + 0.0095 * o.full * smooth(-0.035, -0.1, y)) * (1 + 0.32 * lumps(x * 110, y * 45, z * 110, 4))
  const shell: Sdf = (x, y, z) => {
    const e = edge(x, y, z)
    return smax(g(x, y, z) - th(x, y, z) * mix(0.18, 1, smooth(0, -0.02, e)) - 0.0012 * Math.sin(x * 330 + 3 * lumps(x * 40, y * 40, z * 40, 9)), e, 0.004)
  }
  const out = [
    hairPiece(s, { name: 'beard', cap: shell, locks, color: o.color, lo: [-0.09, -0.12 - long * 1.1, -0.03], hi: [0.09, 0.02, 0.14], h: 0.0026, tris: o.tris ?? 1700, melt: 0.006, mirror: true }),
  ]
  if (o.moustache !== false) out.push(...moustache(s, { big: 0.55 + 0.6 * o.full, color: o.color }))
  return out
}
export function moustache(s: Self, o: { big: number; color?: string; curl?: number }): Piece[] {
  const my = s.head.mouthY
  const c = o.curl ?? 0
  const b = o.big
  const on = (x: number, y: number, out: number) => s.head.on(x, y, out)
  const arm = path(
    [
      on(0.001, my + 0.0145, 0.002),
      on(0.0095, my + 0.0122, 0.0045 * b),
      on(0.02, my + 0.0065, 0.005 * b),
      on(0.03, my - 0.004 + 0.006 * c, 0.003),
      on(0.036 + 0.006 * c, my - 0.012 * b + 0.028 * c, 0.002 + 0.004 * c),
    ],
    [0.0036 * b, 0.0066 * b, 0.0072 * b, 0.005 * b, 0.0012],
    { steps: 5 },
  )
  const other: Path = { ...arm, p: arm.p.map((v, k) => (k % 3 ? v : -v)), c: [-arm.c[0], arm.c[1], arm.c[2]] }
  return [hairPiece(s, { name: 'moustache', locks: [arm, other], color: o.color, lo: [-0.06, my - 0.045, 0.04], hi: [0.06, my + 0.04, 0.135], h: 0.0019, tris: 420, melt: 0.002 })]
}
export { ball, egg, nearest, ring, tube, wash, EYE_R }
