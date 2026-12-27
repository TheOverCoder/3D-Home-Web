import { fromHead, onNeck } from '../head'
import { ball, both, cross, dot, mix, nearest, norm, ring, smooth, sub, tube, type Sdf, type V3 } from '../sdf'
import type { Self } from '../person'
import type { EngineHead } from './head'
import { ONE, TWO, type Baked, type Spec } from './kit'
import { hex } from '../piece'

// What a body is adorned with, and the bare trunk itself: nails, great lashes, small rings and studs on a face, and a man
// without a shirt (a trunk finely enough made for its muscles to show; it is worn as a shirt is, so all that goes with a
// shirt goes with it).

type Made = ReturnType<Spec['make']>
const headOf = (s: Self) => s.head as unknown as EngineHead

// ── nails ──
type Nail = {
  /** how far past the finger's end (metres), and how wide its end is against its root */
  long: number
  end: number
  /** 0 cut straight, 1 round, 2 to a point */
  tip: number
  /** the tip's own colour begins this far back from its end */
  french?: number
}
/** Each a plate that lies on the finger itself: every corner of it is brought down on to the skin's own shape, so it is as
 *  round as the finger is and as high over it all round; past the finger it goes on straight. It has walls that go down
 *  into the skin: its outline is its own, clean, and never where two surfaces happen to cross. */
function nails(s: Self, o: Nail): Made {
  const [across, down] = [4, o.long > 0.002 ? 6 : 4]
  const skin = (q: V3) => s.body.handIn(q[0], q[1], q[2])
  const pieces: Baked[] = s.body.tips.map((f, k): Baked => {
    const way = norm(sub(f.at, f.from))
    const side = norm(cross(way, f.back))
    const go = (c: V3, d: V3, by: number): V3 => [c[0] + d[0] * by, c[1] + d[1] * by, c[2] + d[2] * by]
    /** how far the skin is from the finger's middle line there, straight up out of the nail */
    const high = (u: number, x: number) => {
      const c = go(go(f.at, way, u), side, x)
      let h = f.r * 2
      for (let j = 0; j < 40; j++) {
        const d = skin(go(c, f.back, h))
        if (d < 1e-5) break
        h -= d * 0.9
      }
      return h
    }
    const half = f.r * 0.8
    const [root, bed] = [-f.r * 1.25, f.r * 0.42]
    const end = f.r * 0.92 + o.long
    /** a place on it: `t` from its root to its end, `v` from side to side (-1 to 1), `up` over the skin */
    const at = (t: number, v: number, up: number): V3 => {
      const u0 = mix(root, end, t)
      // (half a moon at its root; round or straight at its end, or a point)
      const past = smooth(bed, end, u0)
      const w = half * mix(1, o.end, past) * (o.tip > 1.5 ? 1 - 0.93 * past : 1) * Math.sqrt(mix(0.55, 1, smooth(0, 0.3, t)))
      const x = v * w
      const u = u0 + 0.42 * half * v * v * smooth(0.35, 0, t) - (o.tip > 1.5 ? 0 : Math.min(1, o.tip) * 0.75 * w * v * v * smooth(0.45, 1, t))
      // (over the finger as high as it is; from the bed's end straight on, a little down)
      const on = Math.min(u, bed)
      const [h, was] = [high(on, x), high(Math.min(u, bed) - 0.001, x)]
      const slope = Math.max(-0.22, Math.min(0.02, (h - was) / 0.001))
      const far = Math.max(0, u - bed)
      return go(go(go(f.at, way, u), side, x), f.back, h + slope * far - 5 * far * far + up)
    }
    const [p, n, i]: [number[], number[], number[]] = [[], [], []]
    const thick = 0.00042
    const tri = (a: number, b: number, c: number) => {
      // (each turned the way its corners look)
      const [A, B, C] = [a, b, c].map((q) => p.slice(q * 3, q * 3 + 3) as V3)
      const g = cross(sub(B, A), sub(C, A))
      const m = [0, 1, 2].map((q) => n[a * 3 + q] + n[b * 3 + q] + n[c * 3 + q]) as V3
      i.push(...(dot(g, m) > 0 ? [a, b, c] : [a, c, b]))
    }
    const layer = (up: number, flip: number, t0: number) => {
      const v0 = p.length / 3
      for (let a = 0; a <= down; a++)
        for (let b = 0; b <= across; b++) {
          const [t, v] = [mix(t0, 1, a / down), (b / across) * 2 - 1]
          p.push(...at(t, v, up))
          const [e, d] = [0.06, 0.04]
          const g = norm(cross(sub(at(t, Math.min(1, v + e), up), at(t, Math.max(-1, v - e), up)), sub(at(Math.min(1, t + d), v, up), at(Math.max(0, t - d), v, up))))
          const w = dot(g, f.back) < 0 ? -flip : flip
          n.push(g[0] * w, g[1] * w, g[2] * w)
        }
      for (let a = 0; a < down; a++)
        for (let b = 0; b < across; b++) {
          const q = v0 + a * (across + 1) + b
          tri(q, q + 1, q + across + 1)
          tri(q + 1, q + across + 2, q + across + 1)
        }
    }
    layer(thick, 1, 0)
    // its walls, all round: into the skin at its root and its sides, and as thick as it is where it is free
    const round: [number, number][] = []
    for (let b = 0; b <= across; b++) round.push([1, (b / across) * 2 - 1])
    for (let a = down - 1; a >= 0; a--) round.push([a / down, 1])
    for (let b = across - 1; b >= 0; b--) round.push([0, (b / across) * 2 - 1])
    for (let a = 1; a < down; a++) round.push([a / down, -1])
    const mid = at(0.5, 0, 0)
    const w0 = p.length / 3
    for (const [t, v] of round) {
      const c = at(t, v, thick)
      const out = sub(c, mid)
      const g = norm(go(out, f.back, -dot(out, f.back) + 0.35 * Math.hypot(...out)))
      p.push(...c, ...at(t, v, mix(-0.0012, 0, smooth(bed, bed + 0.001, mix(root, end, t)))))
      n.push(...g, ...g)
    }
    for (let q = 0; q < round.length; q++) {
      const [a, b] = [w0 + q * 2, w0 + ((q + 1) % round.length) * 2]
      tri(a, b, a + 1)
      tri(b, b + 1, a + 1)
    }
    if (o.long > 0.002) layer(0, -1, 0.5)
    const far = (end - root) * 0.5 + f.r + 0.003
    return {
      name: `nail ${k}`,
      f: ball(mid, far),
      ready: { p, n, i },
      lo: mid.map((c) => c - far) as V3,
      hi: mid.map((c) => c + far) as V3,
      h: 0.00085,
      tris: 0,
      kind: 'rubber',
      look: (x, y, z) => {
        const u = dot([x - f.at[0], y - f.at[1], z - f.at[2]], way)
        return { c: hex(ONE), c2: hex(TWO), m: o.french ? Math.max(0, Math.min(1, 0.5 + (u - end + o.french) / 0.002)) : 0 }
      },
      uv: (x, y) => [x, y],
      mirror: true,
      light: true,
    }
  })
  return { pieces, cover: [] }
}
const nail = (id: string, name: string, colors: string[], o: Nail): Spec => ({ id, slot: 'nails', name, colors, ...(o.long > 0.002 ? { tags: ['her', 'grown'] } : {}), make: (s) => nails(s, o) })

// ── lashes that were put on: a fan of them, each its own ──
function fan(s: Self, o: { long: number; count: number; thick: number; wing: number }): Made {
  const f = both(headOf(s).fanOf(o))
  return {
    cover: [],
    pieces: [
      {
        name: 'lashes',
        f: onNeck(s.body, f),
        lo: fromHead(s.body, [-0.072, -0.012, 0.035]),
        hi: fromHead(s.body, [0.072, 0.034, 0.105]),
        h: 0.00072 * s.body.b.head,
        tris: 1100,
        kind: 'rubber',
        look: [1, 0, 0],
        bones: s.rigid('head'),
        light: true,
        mirror: true,
        way: { of: 'lash' },
      },
    ],
  }
}
const lashes = (id: string, name: string, o: Parameters<typeof fan>[1]): Spec => ({ id, slot: 'lashes', name, colors: ['#140e0c'], tags: ['her', 'grown'], make: (s) => fan(s, o) })

// ── small metal on a face ──
const small = (id: string, name: string, colors: string[], of: (h: EngineHead) => { f: Sdf; lo: V3; hi: V3 }, slot: 'pierce' | 'ears' = 'pierce', more: Partial<Baked> = {}): Spec => ({
  id,
  slot,
  name,
  colors,
  make: (s) => {
    const q = of(headOf(s))
    return {
      cover: [],
      pieces: [
        {
          name: 'metal',
          f: onNeck(s.body, q.f),
          lo: fromHead(s.body, q.lo),
          hi: fromHead(s.body, q.hi),
          h: 0.00062 * s.body.b.head,
          tris: 220,
          kind: 'metal',
          look: hex(ONE),
          bones: s.rigid('head'),
          light: true,
          way: { of: slot === 'ears' ? 'hair' : 'skin' },
          ...more,
        },
      ],
    }
  },
})
const box = (c: V3, r: number): { lo: V3; hi: V3 } => ({ lo: c.map((v) => v - r) as V3, hi: c.map((v) => v + r) as V3 })

// ── no shirt ──
const TRUNK = { low: 0.94, high: 1.432, arm: 0.36 }
/** how far along an arm a place is; on the trunk, nowhere (the arm's own measure goes on past it there) */
const onArm = (body: Self['body'], x: number, y: number, z: number) => (Math.abs(x) > 0.2 ? body.armT(x, y, z) : 0)
const torso: Spec = {
  id: 'bare-torso',
  slot: 'top',
  name: 'בלי חולצה',
  colors: ['#eebd9a', '#c4655c', '#d9604a'],
  tuck: true,
  tags: ['his', 'grown', 'shirtless', 'beach', 'sport'],
  make: ({ body }) => ({
    pieces: [
      {
        name: 'torso',
        // (it goes in under the arm's own skin before it ends: no edge is seen)
        f: (x, y, z) => body.bare(x, y, z) - 0.0004 + 0.0032 * smooth(TRUNK.arm - 0.022, TRUNK.arm + 0.002, onArm(body, x, y, z)),
        lo: [-0.36, TRUNK.low - 0.02, -0.2],
        hi: [0.36, TRUNK.high + 0.01, 0.26],
        h: 0.0066,
        tris: 2300,
        deep: 0,
        air: 0.3,
        under: [(_x, y) => y - TRUNK.low, (_x, y) => TRUNK.high - y, (x, y, z) => (TRUNK.arm - onArm(body, x, y, z)) * 0.51],
        kind: 'skin',
        look: [1, 0, 0],
        uv: (x, y) => [x, y],
        mirror: true,
        way: { skin: true },
      },
    ],
    // (only the skin itself: a chain on it stays)
    cover: [(x, y, z) => Math.max(body.bare(x, y, z) - 0.014, 0.008 + Math.max(TRUNK.low + 0.012 - y, y - TRUNK.high + 0.012, (onArm(body, x, y, z) - TRUNK.arm + 0.025) * 0.51))],
  }),
}

export const ADORN: Spec[] = [
  nail('nails-bare', 'טבעיות', ['#f0c4b0', '#f6e8de'], { long: 0.0004, end: 0.9, tip: 0.8, french: 0.0014 }),
  nail('nails-round', 'עגולות, לק', ['#c8313e', '#c8313e'], { long: 0.0016, end: 0.82, tip: 1 }),
  nail('nails-almond', 'שקד ארוכות', ['#e6a3a0', '#e6a3a0'], { long: 0.0085, end: 0.5, tip: 1 }),
  nail('nails-french', 'פרנץ׳', ['#f0c7b6', '#fbf7f1'], { long: 0.006, end: 0.86, tip: 0.35, french: 0.0052 }),
  nail('nails-square', 'מרובעות ארוכות', ['#b8283a', '#b8283a'], { long: 0.0105, end: 0.72, tip: 0 }),
  nail('nails-point', 'מחודדות', ['#2a1a24', '#2a1a24'], { long: 0.0125, end: 0.8, tip: 2 }),
  lashes('lash-full', 'ריסים מלאים', { long: 0.0058, count: 11, thick: 1, wing: 0.35 }),
  lashes('lash-huge', 'תוספות ריסים ענקיות', { long: 0.0105, count: 13, thick: 1.35, wing: 0.55 }),
  small('nose-stud', 'נזם נקודה', ['#e9e4da'], (h) => {
    const c = h.on(0.0142, -0.0315, 0.0006)
    return { f: ball(c, 0.0014), ...box(c, 0.0035) }
  }),
  small('nose-ring', 'נזם חישוק', ['#d9b04a'], (h) => {
    const c = h.on(0.0128, -0.0365, -0.0012)
    return { f: ring(c, 0.0043, 0.00055, [Math.PI / 2, 0, 0]), ...box(c, 0.0075) }
  }),
  small('septum', 'טבעת אף', ['#cfd2d6'], (h) => {
    const c: V3 = [0, -0.0378, h.on(0, -0.031, 0)[2] - 0.0052]
    return { f: ring(c, 0.0041, 0.0007, [Math.PI / 2, 0, 0]), ...box(c, 0.008) }
  }),
  small('brow-bar', 'פירסינג בגבה', ['#cfd2d6'], (h) => {
    const [a, b] = [h.on(0.0435, 0.0325, 0.0012), h.on(0.045, 0.0185, 0.0012)]
    return { f: nearest(ball(a, 0.0016), ball(b, 0.0016)), lo: [0.036, 0.012, 0.03], hi: [0.052, 0.039, 0.1] }
  }),
  small('lip-ring', 'פירסינג בשפה', ['#cfd2d6'], (h) => {
    const c = h.on(0.0125, -0.0662, 0.0004)
    return { f: ring(c, 0.0044, 0.0006, [0, 0, Math.PI / 2]), ...box(c, 0.008) }
  }),
  small(
    'ear-studs',
    'עגילי נקודה',
    ['#e9e4da'],
    (h) => {
      const at = ([y, z]: number[]): V3 => [h.E[0] + 0.0058, h.E[1] + y, h.E[2] + z]
      const l = [at([-0.0235, 0.0085]), at([-0.014, -0.0085]), at([-0.004, -0.0138])]
      return { f: nearest(ball(l[0], 0.0022), ball(l[1], 0.0014), ball(l[2], 0.0014)), lo: [0.05, -0.05, -0.05], hi: [0.1, 0.02, 0.02] }
    },
    'ears',
    { mirror: true },
  ),
  small(
    'hearing-aid',
    'מכשיר שמיעה',
    ['#b9a48e'],
    (h) => {
      const c = h.E
      const f = tube([[c[0] - 0.001, c[1] + 0.012, c[2] - 0.0155], [c[0] + 0.0005, c[1] + 0.0285, c[2] - 0.006], [c[0] + 0.0035, c[1] + 0.0245, c[2] + 0.0105], [c[0] + 0.0042, c[1] + 0.004, c[2] + 0.0115], [c[0] + 0.0028, c[1] - 0.003, c[2] + 0.006]], [0.0042, 0.0034, 0.0011, 0.0009, 0.0026]) // prettier-ignore
      return { f, lo: [0.05, -0.03, -0.05], hi: [0.1, 0.045, 0.02] }
    },
    'ears',
    { kind: 'rubber', tris: 260 },
  ),
  torso,
]
