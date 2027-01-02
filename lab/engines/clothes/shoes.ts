import { ANKLE } from '../../people/body'
import { boneOf } from '../../people/bones'
import { ONE, THREE, TWO, type Baked } from '../../people/engine/kit'
import type { Kind } from '../../people/piece'
import type { Self } from '../../people/person'
import { clamp, curve, lumps, mix, norm, smooth, type Sdf, type V3 } from '../../people/sdf'
import { SLACK } from '../../people/wear'
import { along3, Hull, mid3, type Rows } from './form'
import { bow } from './hats'

// Shoes, built as a shoemaker builds them: ribs run from the sole's edge up over the last, side by side from the toe round
// the heel; a hole is cut for the foot, a shaft may go on up the leg from it, and all else (sole, heel, laces, straps, fur)
// is laid by the same ribs.

export type ShoeForm = 'trainer' | 'canvas' | 'leather' | 'loafer' | 'mary' | 'ballet' | 'pump' | 'sandal' | 'slide' | 'clog' | 'slipper' | 'boot' | 'cowboy' | 'ankle' | 'rubber' | 'snow'
export type ShoeWish = {
  form: ShoeForm
  kind: Kind
  /** how high it goes up the leg, how high its heel is: 0 to 1 */
  shaft: number
  heel: number
  toe: 'round' | 'point' | 'square' | 'open'
  sole: 'thin' | 'thick' | 'lug' | 'wedge'
  fasten: 'none' | 'laces' | 'strap' | 'cross' | 'velcro' | 'buckle' | 'zip'
  edge: 'none' | 'band' | 'fur' | 'rib'
  two: 'none' | 'toe' | 'ends' | 'heel' | 'sides' | 'stripes'
  on: 'none' | 'bow' | 'pom' | 'flower' | 'tassel' | 'bunny' | 'bear'
}
const TAU = Math.PI * 2
const [AX, , AZ] = ANKLE
/** how far the toes point out */
const OUT = 0.1
/** from the foot's own place (out to its side, ahead of the ankle) to the world, on the left foot */
const world = (lx: number, y: number, lz: number): V3 => [AX + lx * Math.cos(OUT) + lz * Math.sin(OUT), y, AZ - lx * Math.sin(OUT) + lz * Math.cos(OUT)]
const local = (x: number, z: number): [number, number] => {
  const [dx, dz] = [Math.abs(x) - AX, z - AZ]
  return [dx * Math.cos(OUT) - dz * Math.sin(OUT), dx * Math.sin(OUT) + dz * Math.cos(OUT)]
}
const [BACK, FRONT] = [-0.064, 0.177]
const SHAFTS: Partial<Record<ShoeForm, [number, number]>> = { boot: [0.15, 0.3], cowboy: [0.2, 0.36], ankle: [0.125, 0.18], rubber: [0.17, 0.38], snow: [0.16, 0.31] }
/** how high they go up the leg (metres): what is worn with a wide trouser leg asks */
export const shaftOf = (o: Pick<ShoeWish, 'form' | 'shaft'>): number => {
  // (high tops: over the ankle, and no higher)
  if ((o.form === 'trainer' || o.form === 'canvas') && o.shaft > 0.6) return mix(0.124, 0.145, (o.shaft - 0.6) / 0.4)
  const q = SHAFTS[o.form]
  return q ? mix(q[0], q[1], o.shaft) : 0.09
}
/** how much higher the heel stands than the toes: at its lowest, at its highest */
const HEELS: Partial<Record<ShoeForm, [number, number]>> = {
  leather: [0.008, 0.02],
  mary: [0.006, 0.026],
  pump: [0.014, 0.04],
  boot: [0.008, 0.022],
  cowboy: [0.018, 0.036],
  ankle: [0.008, 0.036],
  clog: [0.008, 0.026],
  loafer: [0.007, 0.012],
}
/** the hole for the foot: half its width, how far ahead of the ankle, how far behind */
const MOUTH: Partial<Record<ShoeForm, [number, number, number]>> = {
  trainer: [0.031, 0.034, 0.0575],
  canvas: [0.031, 0.034, 0.0575],
  leather: [0.031, 0.036, 0.0575],
  loafer: [0.0325, 0.052, 0.058],
  mary: [0.035, 0.1, 0.0585],
  ballet: [0.0365, 0.092, 0.0585],
  pump: [0.0365, 0.09, 0.0585],
  slipper: [0.034, 0.048, 0.0585],
  clog: [0.05, 0.045, 0.2],
}
const around = (N: number, f: (a: number, k: number) => V3): V3[] => Array.from({ length: N }, (_, k) => f((k / N) * TAU, k))
const strip = (r: number, _k: number, at: { u: number; v: number }) => ({ uv: [at.u, at.v] as [number, number], seam: [r === 1 ? 0.0025 : 0.0145, at.u, 9, 0] as [number, number, number, number] })

export function shoes(s: Self, o: ShoeWish): { pieces: Baked[]; cover: Sdf[] } {
  const { body } = s
  const { form } = o
  const lk = mix(1, body.b.limb, 0.6)
  const point = o.toe === 'point' ? 1 : 0
  const square = o.toe === 'square' ? 1 : 0
  const open = form === 'sandal' || form === 'slide'
  const tall = shaftOf(o) > 0.1
  const slim = ['ballet', 'pump', 'mary', 'loafer', 'leather'].includes(form)
  const fat = form === 'snow' ? 0.006 : form === 'rubber' || form === 'slipper' ? 0.004 : form === 'clog' || form === 'boot' ? 0.0035 : form === 'trainer' ? 0.0025 : slim ? 0 : 0.0015
  // the last: half as wide as it is at a place along it, its middle line, how high its instep is there
  const front = FRONT + point * 0.012
  const half = curve([
    [BACK, 0.012],
    [-0.053, 0.026],
    [-0.02, 0.0345],
    [0.04, 0.037],
    [0.095, 0.0455],
    [0.138, mix(mix(0.0415, 0.031, point), 0.0435, square)],
    [0.165, mix(mix(0.0285, 0.0145, point), 0.036, square)],
    [front, mix(mix(0.011, 0.004, point), 0.026, square)],
  ])
  const wide = (lz: number) => half(clamp(lz, BACK, front)) * lk + fat
  const mid = (lz: number) => 0.004 * smooth(0.02, 0.14, lz) - 0.005 * smooth(0.12, 0.17, lz) * (1 - 0.6 * point)
  const low = form === 'ballet' || form === 'pump' ? 0.8 : form === 'mary' || form === 'loafer' ? 0.88 : 1
  const instep = curve([
    [BACK, 0.09],
    [-0.03, 0.1],
    [0.01, 0.1],
    [0.045, 0.0875],
    [0.085, 0.066],
    [0.13, mix(0.053, 0.045, point)],
    [front, mix(0.043, 0.03, point)],
  ])
  // the sole: how thick, how much higher at the heel
  const thick = { thin: open ? 0.009 : slim ? 0.007 : 0.013, thick: open ? 0.013 : 0.022, lug: open ? 0.013 : 0.024, wedge: 0.011 }[o.sole] * (form === 'clog' ? 1.15 : 1)
  const hq = HEELS[form]
  const rise = o.sole === 'wedge' ? (open ? 0.008 : 0.026) : hq ? mix(hq[0], hq[1], o.heel) : 0
  const block = rise > 0.005 && o.sole !== 'wedge'
  const lifted = (lz: number) => rise * smooth(mix(0.075, 0.1, clamp(rise * 25)), -0.005, lz)
  const base = (lz: number) => thick + lifted(lz) + 0.005 * smooth(0.11, front, lz)
  // (over the bridge of the foot that is in it, whatever foot it is: a lower one let the skin out at its throat)
  const bridge = curve(
    [0.03, 0.045, 0.06, 0.075, 0.09, 0.105, 0.12].map((lz): [number, number] => {
      let y = 0.13
      for (let k = 0; k < 40 && y > 0.02; k++) y -= Math.max(0.0004, body.footIn(...world(mid(lz), y, lz)) * 0.8)
      return [lz, y + 0.0035]
    }),
  )
  const over = (lz: number) => (open ? 0 : bridge(clamp(lz, 0.03, 0.12)) * smooth(0.02, 0.04, lz) * smooth(0.135, 0.12, lz))
  const high = (lz: number) => Math.max(instep(clamp(lz, BACK, front)) * low, base(lz) + 0.02, over(lz)) + (form === 'snow' ? 0.006 : 0)

  // ── the ribs: from the toe round the outer side to the heel, and back on the inner side ──
  type Rib = { c: [number, number]; e: [number, number] }
  const toeAt = front - mix(0.036, 0.03, point)
  const heelAt = BACK + 0.034
  const fan = (c: [number, number], a: number): Rib => {
    const d = [Math.sin(a), Math.cos(a)]
    let r = 0
    for (let step = 0.02; step > 0.0002; step /= 2)
      for (;;) {
        const [x, z] = [c[0] + d[0] * (r + step), c[1] + d[1] * (r + step)]
        if (z > front || z < BACK || Math.abs(x - mid(z)) > wide(z)) break
        r += step
      }
    return { c, e: [c[0] + d[0] * r, c[1] + d[1] * r] }
  }
  const zs = [0.127, 0.11, 0.094, 0.08, 0.067, 0.054, 0.041, 0.028, 0.0155, 0.0135, -0.004].filter((z) => z < toeAt - 0.006)
  const side = (q: 1 | -1): Rib[] => [
    ...[0.28, 0.6, 0.95, 1.3].map((a) => fan([mid(toeAt), toeAt], a * q)),
    ...zs.map((z): Rib => ({ c: [mid(z), z], e: [mid(z) + wide(z) * q, z] })),
    ...[1.75, 2.15, 2.55, 2.88].map((a) => fan([mid(heelAt), heelAt], a * q)),
  ]
  const ribs: Rib[] = [fan([mid(toeAt), toeAt], 0), ...side(1), fan([mid(heelAt), heelAt], Math.PI), ...side(-1).reverse()]
  const K = ribs.length
  const [P, Q] = square ? [3, 2.8] : form === 'clog' || form === 'snow' ? [2.8, 2.5] : [2.5, 2.3]
  /** a place on the last: `rho` how far out along a rib (1 its end), `out` how far off it */
  const last = (r: Rib, rho: number, out = 0): V3 => {
    const [lx, lz] = [mix(r.c[0], r.e[0], rho), mix(r.c[1], r.e[1], rho)]
    const b = base(lz)
    const v = Math.max(0, 1 - Math.min(1, rho) ** P) ** (1 / Q)
    const y = b + (high(lz) - b) * v
    if (!out) return world(lx, y, lz)
    const d = [r.e[0] - r.c[0], r.e[1] - r.c[1]]
    const l = Math.hypot(d[0], d[1]) || 1
    const [sx, sy] = [rho ** (P - 1), v ** (Q - 1) * 1.1]
    const g = Math.hypot(sx, sy) || 1
    return world(lx + (d[0] / l) * (sx / g) * out, y + (sy / g) * out, lz + (d[1] / l) * (sx / g) * out)
  }
  // ── the hole for the foot ──
  const shaft = shaftOf(o)
  const laced = o.fasten === 'laces' && ['trainer', 'canvas', 'leather', 'boot', 'snow'].includes(form)
  const [mw, ma, mb] = MOUTH[form] ?? [0.037, 0.043, 0.056]
  const slot = laced ? { to: tall ? 0.066 : 0.086, half: 0.0085 } : null
  const inHole = (lx: number, lz: number): boolean => {
    const x = lx - mid(lz) * 0.5
    if (form === 'clog' && lz < 0.02) return true
    if (Math.hypot(x / (mw * lk), (lz + 0.002) / (lz > -0.002 ? ma : mb - 0.002)) < 1) return true
    return !!slot && lz > 0 && lz < slot.to && Math.abs(x) < slot.half * mix(1.15, 0.8, clamp(lz / slot.to))
  }
  /** where each rib is cut (0: it goes on to the middle line) */
  const cut = ribs.map((r) => {
    const holed = (k: number) => inHole(mix(r.c[0], r.e[0], k), mix(r.c[1], r.e[1], k))
    let k = 0
    for (let step = 0.1; step > 0.002; step /= 2) while (k + step <= 1 && holed(k + step)) k += step
    return k && holed(0.001) ? k : 0
  })
  const M = 6
  const angle = (rho: number) => Math.acos(clamp(rho, 0, 1) ** (P / 2))
  // (how far each goes is evened out with its neighbours', so that the edge runs smoothly)
  const turns = cut.map(angle)
  for (let pass = 0; pass < 4; pass++) {
    const was = [...turns]
    for (let k = 0; k < K; k++) {
      const [a, b] = [(k + K - 1) % K, (k + 1) % K]
      if (cut[k] && cut[a] && cut[b] && !(slot && ribs[k].c[1] > ma * 0.85)) {
        // (the nearer neighbour counts for more: two ribs 2 mm apart, where a strap is sewn, once made a step in the edge)
        const [da, db] = [a, b].map((j) => Math.hypot(ribs[j].e[0] - ribs[k].e[0], ribs[j].e[1] - ribs[k].e[1]) + 0.0005)
        turns[k] = was[k] / 2 + (was[a] * db + was[b] * da) / (da + db) / 2
      }
    }
  }
  const face: Rows = Array.from({ length: M + 1 }, (_, m) => ribs.map((r, k) => last(r, m === 0 ? 1 : Math.cos(turns[k] * (m / M)) ** (2 / P))))
  const holes = cut.map((c) => c > 0)
  const topline = face[M]
  const lens = ribs.map((_, k) => face.slice(1).map((r, m) => Math.hypot(r[k][0] - face[m][k][0], r[k][1] - face[m][k][1], r[k][2] - face[m][k][2])))

  // ── where it is of its other colour, and its threads ──
  const cap = (lx: number, lz: number) => lz - 0.121 - 5 * (lx - mid(lz)) ** 2
  const two = (p: V3): number => {
    const [lx, lz] = local(p[0], p[2])
    const y = p[1]
    const q = y - base(lz)
    const toe = clamp(0.5 + cap(lx, lz) * 160)
    const heel = y < 0.12 ? clamp(0.5 + (-0.026 - lz + (q - 0.03) * 0.35) * 160) : 0
    if (o.two === 'toe') return toe
    if (o.two === 'heel') return heel
    if (o.two === 'ends') return Math.max(toe, heel)
    if (o.two === 'sides') return y > 0.115 ? 0 : clamp(0.5 + Math.min(lz + 0.028 - q * 0.4, 0.092 - lz - q * 0.9) * 160)
    if (o.two === 'stripes') {
      return tall && y > 0.1 ? clamp(0.5 + 5 * Math.sin((y - 0.1) * 160)) : 0
    }
    return 0
  }
  const unsewn = ['rubber', 'slipper', 'ballet', 'pump'].includes(form)
  const pieces: Baked[] = []
  const bones = (x: number, y: number, z: number): [number, number][] => (y < 0.075 || z > 0.03 ? [[boneOf(x > 0 ? 'ankleL' : 'ankleR'), 1]] : body.move(x, y, z))
  const put = (h: Hull, kind: Kind, colors: [string, string?], name = 'shoes') => {
    if (h.count) pieces.push(h.piece(name, kind, colors, { bones, mirror: true }))
  }

  // ── the upper ──
  const upper = new Hull()
  if (!open)
    upper.lay(face, {
      round: true,
      tell: (m, col, at) => {
        const k = col % K
        const end = holes[k] && !tall ? lens[k].slice(m).reduce((a, b) => a + b, 0) : 9
        const [lx, lz] = local(at.p[0], at.p[2])
        return {
          m: o.edge === 'band' && end < 1 ? clamp(0.5 + (0.008 - end) * 200) : two(at.p),
          seam: [end - 0.004, at.u, unsewn ? 9 : Math.abs(cap(lx, lz)) - 0.0025, lx],
          uv: [Math.sign(lx - mid(lz)) * (Math.abs(lx - mid(lz)) + high(lz) - at.p[1]), lz],
        }
      },
    })
  // ── the shaft: the ribs that end at the hole go on up the leg ──
  const inner = holes.map((h, k) => (h ? k : -1)).filter((k) => k >= 0)
  const gap = form === 'rubber' ? 0.017 : form === 'cowboy' ? 0.014 : form === 'snow' ? 0.016 : 0.0105
  const flare = form === 'rubber' ? 0.008 : form === 'cowboy' ? 0.008 : 0.004
  const legAt = (y: number) => body.legLine(clamp(body.legT(y)))
  const radius = (y: number) => body.LEG(clamp(body.legT(y))) + gap + flare * smooth(0.12, shaft, y)
  const wave: Partial<Record<ShoeForm, [number, number]>> = { cowboy: [2, 0.013], ankle: [2, -0.004], rubber: [1, 0.004], boot: [1, 0.008] }
  /** how high its top is, on the side `a` */
  const lip = (a: number) => shaft + (wave[form] ? wave[form][1] * Math.cos(wave[form][0] * a) : 0)
  if (tall) {
    const turn = inner.map((k) => {
      const c = legAt(0.1)
      return Math.atan2(topline[k][0] - c[0], topline[k][2] - c[2])
    })
    const n = Math.max(4, Math.round((shaft - 0.08) / 0.026))
    /** creases: rolls on a snow boot, a few soft folds on leather, hardly any on rubber */
    const crease = (t: number, y: number, a: number) =>
      form === 'cowboy'
        ? 0
        : form === 'snow'
          ? 0.0034 * Math.sin(t * n * 1.5) * smooth(0, 0.3, t) * smooth(1, 0.8, t)
          : 0.0012 * Math.sin(y * 210 + a) * smooth(0, 0.2, t) * (form === 'rubber' ? 0.4 : 1)
    const net: Rows = Array.from({ length: n + 1 }, (_, r) =>
      inner.map((k, j) => {
        const t = r / n
        const p = topline[k]
        const y = mix(p[1], lip(turn[j]), t ** 0.9)
        const c = legAt(y)
        const from = legAt(p[1])
        const l = radius(y) + crease(t, y, turn[j])
        // (it leaves the instep in a curve)
        return mid3([p[0] + c[0] - from[0], y, p[2] + c[2] - from[2]], [c[0] + Math.sin(turn[j]) * l, y, c[2] + Math.cos(turn[j]) * l], smooth(0, 0.045, y - p[1] + 0.0001))
      }),
    )
    const tell = (at: { p: V3; u: number }) => {
      const c = legAt(at.p[1])
      const a = Math.atan2(at.p[0] - c[0], at.p[2] - c[2])
      const end = lip(a) - at.p[1]
      // (beside the laces, and down each side of a rider's boot)
      const down = laced ? Math.abs(Math.abs(a) * radius(at.p[1]) - 0.02) - 0.002 : form === 'cowboy' ? Math.abs(Math.abs(a) - Math.PI / 2) * radius(at.p[1]) - 0.004 : 9
      // (cloth that gives, at the sides of an ankle boot one steps into)
      const gives = form === 'ankle' && o.fasten === 'none' ? clamp(0.5 + (0.016 - Math.abs(Math.abs(a) - 1.55) * radius(at.p[1])) * 160) * smooth(0.001, 0.004, end) : 0
      return {
        uv: [a * 0.06, at.p[1]] as [number, number],
        m: o.edge === 'band' ? clamp(0.5 + (0.024 - end) * 160) : Math.max(gives, two(at.p)),
        seam: [form === 'rubber' ? 9 : end - 0.006, at.u, down, at.p[1]] as [number, number, number, number],
      }
    }
    upper.lay(net, { tell: (_r, _k, at) => tell(at) })
    // (its two ends meet in front)
    upper.lay(
      net.map((r) => [r[r.length - 1], r[0]]),
      { tell: (_r, _k, at) => tell(at) },
    )
    const spine = face[M][inner[0] - 1]
    upper.lay([
      [spine, spine],
      [topline[inner[inner.length - 1]], topline[inner[0]]],
    ])
    upper.soften(0, upper.count, 0.2)
    // (turned in at its top, and a little of its inside)
    const rim = net[n]
    const inside = (down: number, by: number) =>
      rim.map((p): V3 => {
        const c = legAt(p[1])
        const l = Math.hypot(p[0] - c[0], p[2] - c[2]) || 1
        return [p[0] - ((p[0] - c[0]) / l) * by, p[1] - down, p[2] - ((p[2] - c[2]) / l) * by]
      })
    upper.lay([rim, inside(-0.001, 0.0014), inside(0.001, 0.003), inside(0.03, 0.005)], { round: true })
  } else if (!open) {
    upper.soften()
    // its edge, turned in
    const soft = form === 'trainer' ? 0.0045 : 0.0026
    const c = world(0, 0, -0.005)
    const inside = (down: number, by: number) =>
      topline.map((p, k): V3 => {
        if (!holes[k]) return p
        const l = Math.hypot(p[0] - c[0], p[2] - c[2]) || 1
        const w = slot && local(p[0], p[2])[1] > ma * 0.9 ? 0 : 1
        return [p[0] - ((p[0] - c[0]) / l) * by * w, Math.max(p[1] - down, base(local(p[0], p[2])[1]) + 0.004), p[2] - ((p[2] - c[2]) / l) * by * w]
      })
    // (and inside, down to the floor of it: nobody sees through a shoe)
    const floor = topline.map((p, k): V3 => (holes[k] ? world(0, base(0) + 0.018, mix(-0.005, local(p[0], p[2])[1], 0.45)) : p))
    if (form !== 'clog') upper.lay([topline, inside(-0.0008, soft * 0.45), inside(0.0012, soft), inside(0.028, soft * 1.3), floor], { round: true, tell: () => ({ m: o.edge === 'band' ? 1 : 0 }) })
  }
  put(upper, o.kind, [ONE, THREE])

  // ── the sole ──
  const bottom = new Hull()
  const lug = o.sole === 'lug'
  const heelEnd = 0.015
  const under = (lz: number) => {
    const spring = 0.006 * smooth(0.1, front, lz)
    return !block ? spring : lz < heelEnd ? 0 : Math.max(spring, lifted(lz) + spring * 0.4)
  }
  const edgeAt = (k: number, out: number, y: (lz: number) => number, scale = 1): V3 => {
    const r = ribs[k]
    const d = [r.e[0] - r.c[0], r.e[1] - r.c[1]]
    const l = Math.hypot(d[0], d[1]) || 1
    return world(r.c[0] + d[0] * scale + (d[0] / l) * out, y(r.e[1]), r.c[1] + d[1] * scale + (d[1] / l) * out)
  }
  const grow = open ? 0.0055 : slim ? 0.0012 : form === 'ankle' || form === 'cowboy' ? 0.003 : 0.0042
  const lap = open ? 0.0015 : form === 'trainer' || form === 'canvas' || form === 'rubber' ? 0.007 : 0.0005
  /** a heel is a little smaller where it stands */
  const taper = (k: number) => (block && ribs[k].e[1] < heelEnd ? -clamp(rise * 0.28, 0, 0.009) : 0)
  const tooth = (k: number, a: number, b: number) => (lug ? (k % 2 ? a : b) : 0)
  const bed = open || form === 'clog'
  const row = (out: (k: number) => number, y: (lz: number) => number, scale = 1): V3[] => ribs.map((_, k) => edgeAt(k, out(k), y, scale))
  const flat = () => 0
  const rows: Rows = [
    row(flat, under, 0.001),
    row((k) => (lug ? tooth(k, -0.0045, 0.001) : grow - 0.0014) + taper(k), under),
    row(
      (k) => (lug ? tooth(k, -0.003, 0.0025) : grow) + taper(k) * 0.9,
      (z) => under(z) + (lug ? 0.004 : 0.0016),
    ),
    ...(lug
      ? [
          row(
            (k) => tooth(k, -0.002, 0.0028),
            (z) => under(z) + 0.0095,
          ),
          row(
            () => grow,
            (z) => Math.min(base(z), under(z) + 0.0115),
          ),
        ]
      : []),
    row(
      () => grow,
      (z) => base(z) + lap - 0.0014,
    ),
    row(
      () => grow - 0.0014,
      (z) => base(z) + lap,
    ),
    row(
      () => (open ? -0.004 : -0.002),
      (z) => base(z) + lap - (open ? 0.0006 : 0),
    ),
    ...(bed ? [row(flat, (z) => base(z) + 0.0004, 0.6), row(flat, (z) => base(z) + 0.0002, 0.001)] : []),
  ]
  const top = lug ? 5 : 3
  const foxed = form === 'canvas' || (form === 'trainer' && o.two !== 'none')
  bottom.lay(rows, {
    round: true,
    sharp: [1, top + 1],
    tell: (r, _k, at) => ({
      uv: [at.u, at.v],
      m: bed && r > top + 1 ? 1 : foxed && r > 1 && r <= top ? clamp(0.5 + (0.0022 - Math.abs(at.p[1] - base(local(at.p[0], at.p[2])[1]) - lap * 0.25)) * 700) : 0,
      seam: r >= top ? [r === top ? 0.004 : r === top + 1 ? 0.0008 : -0.0006, at.u, 9, 0] : undefined,
    }),
  })
  const wooden = form === 'clog' || (open && o.kind === 'leather') || (slim && form !== 'ballet') || form === 'cowboy' || form === 'ankle'
  put(bottom, wooden ? 'leather' : 'rubber', [TWO, bed ? ONE : THREE], 'soles')

  // ── what lies on the foot itself: straps ──
  /** a place on the foot (`out` off its skin), across it at `lz`, `a` round from its top */
  const skin = (lz: number, a: number, out: number, y0 = 0.022): V3 => {
    let r = 0.07
    const c = mid(lz) + (lz > 0.03 ? 0.002 : 0)
    for (let k = 0; k < 26; k++) {
      const p = world(c + Math.sin(a) * r, y0 + Math.cos(a) * r, lz)
      const d = Math.min(body.footIn(...p), body.legStand(p[0], Math.max(p[1], 0.09), p[2]) + Math.max(0, 0.09 - p[1])) - out
      if (Math.abs(d) < 0.0002) break
      r -= d * 0.8
    }
    return world(c + Math.sin(a) * r, Math.max(0.004, y0 + Math.cos(a) * r), lz)
  }
  /** a line of places round `c`, drawn tight: where it lies hollow it goes straight across */
  const tight = (pts: V3[], c: V3, closed = false): V3[] => {
    let q = pts
    const n = pts.length
    const far = (p: V3) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])
    for (let pass = 0; pass < 8; pass++)
      q = q.map((p, k) => {
        if (!closed && (k === 0 || k === n - 1)) return p
        const m = mid3(q[(k + n - 1) % n], q[(k + 1) % n], 0.5)
        return far(m) > far(p) ? m : p
      })
    return q
  }
  const strapped = (h: Hull, q: { at: (t: number) => number; half: (t: number) => number; reach?: number; out?: number }) => {
    const n = 13
    const out = q.out ?? 0.0072
    const line = (e: number, lift: number) => {
      const pts = Array.from({ length: n }, (_, k) => {
        const t = k / (n - 1)
        // (its ends go down into the shoe)
        const into = open ? 0 : 0.012 * smooth(0.62, 1, Math.abs(2 * t - 1))
        return skin(q.at(t) + e * q.half(t), mix(-1, 1, t) * (q.reach ?? 1.75), out + lift - into)
      })
      return tight(pts, world(0, 0.022, q.at(0.5)))
    }
    // (rows run from its front edge to its back one, columns from the inner side over to the outer)
    h.lay([line(1, -0.004), line(1, 0), line(0, 0.0008), line(-1, 0), line(-1, -0.004)], {
      sharp: [1, 3],
      tell: (r, _k, at) => ({ uv: [at.u, at.v], seam: [r === 2 ? q.half(0.5) - 0.0025 : -0.0025, at.u, 9, 0] }),
    })
  }
  const metal = new Hull()
  const buckle = (p: V3, n: V3, along: V3, w: number) => {
    const u = norm(n)
    const d = norm(along)
    const x = norm([u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]])
    const c = (i: number, j: number) => along3(along3(along3(p, d, i), x, j), u, 0.001)
    for (const [a, b] of [
      [c(-0.005, -w), c(0.005, -w)],
      [c(0.005, w), c(-0.005, w)],
      [c(-0.005, w), c(-0.005, -w)],
      [c(0.005, -w), c(0.005, w)],
    ])
      metal.bar(a, b, u, 0.0012, 0.0016)
  }
  const outward = (a: number): V3 => [Math.sin(a) * Math.cos(OUT), Math.cos(a), -Math.sin(a) * Math.sin(OUT)]
  const STUD: [number, number][] = [
    [0, 0.0048],
    [0.0021, 0.0042],
    [0.0032, 0.0018],
  ]
  const straps = new Hull()
  if (form === 'sandal') {
    if (o.fasten === 'cross') {
      strapped(straps, { at: (t) => mix(0.1, 0.052, t), half: () => 0.0095 })
      strapped(straps, { at: (t) => mix(0.052, 0.1, t), half: () => 0.0095, out: 0.0092 })
    } else {
      strapped(straps, { at: () => 0.09, half: () => 0.0125 })
      if (o.fasten !== 'none') strapped(straps, { at: (t) => 0.057 + 0.003 * Math.cos(t * 6), half: () => 0.0085 })
    }
    // round the ankle, higher in front, and held by a strap on each side
    const ring = (e: number, lift: number) =>
      tight(
        around(22, (a) => {
          const y = 0.093 + 0.006 * Math.cos(a) + e * 0.0065
          const c = world(0, 0, -0.004)
          let r = 0.075
          const at = (): V3 => [c[0] + Math.sin(a) * r, y, c[2] + Math.cos(a) * r]
          for (let j = 0; j < 24; j++) {
            const p = at()
            r -= (Math.min(body.footIn(...p), body.legStand(p[0], Math.max(0.088, p[1]), p[2])) - 0.0068 - lift) * 0.8
          }
          return at()
        }),
        world(0, 0.09, -0.004),
        true,
      )
    straps.lay([ring(-1, -0.003), ring(-1, 0), ring(1, 0), ring(1, -0.003)], { round: true, sharp: [1, 2], tell: (_r, _k, at) => ({ uv: [at.u, at.v] }) })
    const g = ring(0, 0.0006)
    for (const q of [1, -1]) {
      const up = g[q > 0 ? 6 : 16]
      const down = world(q * wide(-0.02) * 0.98, base(-0.02), -0.02)
      const n = outward(q * 1.57)
      const two2 = (p: V3, w: number): V3[] => [along3(along3(p, [0, 0, 1], w), n, 0.001), along3(along3(p, [0, 0, 1], -w), n, 0.001)]
      straps.lay([two2(down, 0.0065), two2(up, 0.005)], { flip: q < 0 })
    }
    buckle(g[5], [g[5][0] - AX, 0, g[5][2] - AZ], [0.2, 0, -1], 0.0082)
  } else if (form === 'slide') {
    if (o.fasten === 'cross') {
      strapped(straps, { at: (t) => mix(0.108, 0.05, t), half: () => 0.0165 })
      strapped(straps, { at: (t) => mix(0.05, 0.108, t), half: () => 0.0165, out: 0.0092 })
    } else strapped(straps, { at: () => 0.077, half: (t) => 0.026 + 0.007 * Math.abs(t * 2 - 1), out: 0.0078 })
  } else if (form === 'clog' && o.fasten !== 'none') {
    strapped(straps, { at: () => 0.06, half: () => 0.009, out: 0.0095, reach: 1.5 })
    for (const a of [-1.3, 1.3]) metal.knob(skin(0.06, a, 0.0106), outward(a), STUD, 7)
  } else if (form === 'ballet' && o.fasten !== 'none') {
    strapped(straps, { at: (t) => mix(0.086, 0.056, t), half: () => 0.0042, out: 0.0062 })
    strapped(straps, { at: (t) => mix(0.056, 0.086, t), half: () => 0.0042, out: 0.0074 })
  } else if (form === 'mary') {
    const n = o.fasten === 'cross' ? 3 : 1
    for (let k = 0; k < n; k++) {
      const z = 0.06 + k * 0.0145
      strapped(straps, { at: () => z, half: () => (n > 1 ? 0.0048 : 0.0068), out: 0.0076, reach: 1.6 })
      const a = 1.12
      const p = skin(z, a, 0.0086)
      if (o.fasten === 'buckle') buckle(p, outward(a), [Math.cos(a), -Math.sin(a), 0], 0.0076)
      else metal.knob(p, outward(a), STUD, 8)
    }
  }
  put(straps, o.kind, [ONE, THREE])

  // ── laces ──
  /** a place on the last, `lx` out from its middle line */
  const onLast = (lx: number, lz: number, out: number): V3 => {
    const [w, c] = [wide(lz), mid(lz)]
    return last({ c: [c, lz], e: [c + w * Math.sign(lx || 1), lz] }, Math.min(0.98, Math.abs(lx) / w), out)
  }
  /** a place on the shaft, on the side `a` (low down it leans out over the instep) */
  const shin = (a: number, y: number, out: number): V3 => {
    const c = legAt(y)
    const l = radius(y) + out
    const z = c[2] + Math.cos(a) * l
    const lean = world(0, 0, 0.042)[2] - (y - 0.098) * 0.5
    return [c[0] + Math.sin(a) * l, y, mix(z, Math.max(z, lean), (1 - smooth(0.1, 0.145, y)) * smooth(0.6, 0.9, Math.cos(a)))]
  }
  const cord = new Hull()
  if (slot) {
    if (!tall) {
      // the tongue, under them and out over the top
      const tongue = new Hull()
      const line: ((x: number) => V3)[] = [0.09, 0.075, 0.06, 0.047].filter((z) => z < slot.to + 0.008).map((z) => (x: number) => onLast(x * 0.017, z, -0.0022))
      for (const [y, z] of [
        [0.104, 0.0335],
        [0.117, 0.0285],
        [0.128, 0.0275],
      ])
        line.push((x) => world(x * (y > 0.12 ? 0.014 : 0.018), y - x * x * 0.005, z - x * x * 0.006))
      const f = line.map((q) => [-1, -0.5, 0, 0.5, 1].map(q))
      const back = f.map((r) => r.map((p) => along3(p, [0, 0.25, -1], 0.0045)))
      tongue.lay(f)
      tongue.lay(back, { flip: true })
      tongue.lay([f[f.length - 1], back[back.length - 1]])
      put(tongue, form === 'trainer' ? 'cloth' : o.kind, [o.two === 'none' ? ONE : THREE])
    }
    // (how far apart the holes up a boot are)
    // (a snow boot's are few and wide apart)
    const STEP = form === 'snow' ? 0.036 : 0.0245
    const lows = tall ? [0.062, 0.05] : [0.081, 0.069, 0.057, 0.045]
    const eye = (q: number, k: number): V3 => (k < lows.length ? onLast(q * 0.0165, lows[k], 0.0014) : shin(q * 0.38, 0.115 + (k - lows.length) * STEP, 0.002))
    const count = lows.length + (tall ? Math.max(1, Math.floor((shaft - 0.018 - 0.115) / STEP) + 1) : 0)
    for (let k = 0; k < count; k++) {
      const [a, b] = [eye(-1, k), eye(1, k)]
      const n = norm(k < lows.length ? [0.05, 1, 0.55] : [0, 0.15, 1])
      // (straight across on a town shoe, crossed on the others)
      if (form === 'leather' || k === 0) cord.rope([a, along3(mid3(a, b, 0.5), n, 0.0035), b], 0.0023, 3)
      if (k + 1 < count && form !== 'leather') {
        const [c, d] = [eye(-1, k + 1), eye(1, k + 1)]
        cord.rope([a, along3(mid3(a, d, 0.5), n, 0.0034), d], 0.0023, 3)
        cord.rope([b, along3(mid3(b, c, 0.5), n, 0.005), c], 0.0023, 3)
      }
      for (const p of [a, b])
        cord.knob(
          p,
          n,
          [
            [-0.0004, 0.0029],
            [0.0009, 0.0024],
          ],
          5,
        )
    }
    // tied
    const knot = along3(mid3(eye(-1, count - 1), eye(1, count - 1), 0.5), norm(tall ? [0, 0.3, 1] : [0, 0.8, 0.65]), 0.0048)
    const by = (x: number, y: number, z: number) => along3(knot, [x, y, z], 1)
    cord.ball(knot, [0.0034, 0, 0], [0, 0.003, 0], [0, 0, 0.003], { sides: 6, rings: 4 })
    for (const q of [1, -1]) {
      cord.rope([knot, by(q * 0.013, 0.006, 0.002), by(q * 0.022, -0.002, 0.004), by(q * 0.016, -0.0095, 0.003), knot], 0.0021, 3)
      cord.rope([knot, by(q * 0.008, -0.009, 0.005), by(q * 0.0115, -0.022, tall ? 0.004 : 0.012)], 0.0021, 3)
    }
  }
  if (o.two === 'stripes' && !tall) {
    // three of them down each side, from the laces to the sole
    const h = new Hull()
    for (const q of [1, -1])
      for (const z of [0.012, 0.03, 0.048])
        h.ribbon(
          [0.5, 0.68, 0.82, 0.92, 0.975].map((t) => onLast(q * t * wide(z + 0.02 - 0.03 * t), z + 0.02 - 0.03 * t, 0.0011)),
          () => world(0, 0, 1).map((v, k) => v - world(0, 0, 0)[k]) as V3,
          () => 0.0042,
        )
    put(h, 'leather', [THREE])
  }
  if (o.fasten === 'velcro' && !tall && (form === 'trainer' || form === 'canvas')) {
    const h = new Hull()
    for (const z of [0.046, 0.07]) {
      const X = [-0.88, -0.72, -0.5, -0.25, 0, 0.25, 0.5, 0.72, 0.9]
      const line = (e: number, out: number) => X.map((x) => onLast(x * wide(z), z + e * 0.0085, out))
      const f = [line(1, -0.001), line(1, 0.0032), line(-1, 0.0032), line(-1, -0.001)]
      h.lay(f, { sharp: [1, 2], tell: strip })
      h.lay([
        [f[1][8], f[0][8]],
        [f[2][8], f[3][8]],
      ])
    }
    put(h, o.kind === 'canvas' ? 'canvas' : 'leather', [THREE])
  }
  // ── on a boot: straps with a buckle, a zip, loops to pull it on by ──
  if (tall && ['buckle', 'strap', 'cross'].includes(o.fasten)) {
    const h = new Hull()
    for (const y0 of o.fasten === 'cross' ? [0.118, shaft - 0.03] : [form === 'rubber' ? shaft - 0.026 : 0.118]) {
      const ring = (y: number, out: number) => around(24, (a) => shin(a, y0 + y - 0.004 * Math.cos(a), out + (y0 < 0.13 ? 0.0012 : 0)))
      h.lay([ring(-0.007, 0), ring(-0.007, 0.0028), ring(0.007, 0.0028), ring(0.007, 0)], { round: true, sharp: [1, 2], tell: strip })
      buckle(shin(1.35, y0, 0.0036), [1, 0, 0.2], [0.2, 0, -1], 0.0088)
    }
    put(h, form === 'rubber' ? 'rubber' : 'leather', [o.two === 'none' ? ONE : THREE])
  }
  if (tall && o.fasten === 'zip') {
    const h = new Hull()
    const low2 = shin(-1.6, 0.1, 0.0012)
    h.ribbon(
      Array.from({ length: 6 }, (_, k) => {
        const y = mix(0.062, shaft - 0.006, k / 5)
        return y < 0.1 ? along3(low2, [0, y - 0.1, 0], 1) : shin(-1.6, y, 0.0012)
      }),
      () => [0, 0, 1],
      () => 0.0028,
    )
    const p = shin(-1.6, shaft - 0.012, 0.002)
    h.bar(p, along3(p, [-0.001, -0.015, 0], 1), [-1, 0, 0], 0.0022, 0.0016)
    put(h, 'metal', [THREE], 'zip')
  }
  if (form === 'cowboy' || (form === 'rubber' && o.fasten !== 'buckle') || (form === 'ankle' && o.fasten === 'none')) {
    const h = new Hull()
    for (const a of form === 'cowboy' ? [1.57, -1.57] : [Math.PI]) {
      const y0 = lip(a)
      const behind = a === Math.PI
      h.ribbon(
        [shin(a, y0 - 0.03, 0.0012), shin(a, y0 - 0.004, 0.003), along3(shin(a, y0, -0.0012), [0, 1, 0], 0.005), shin(a, y0 - 0.02, -0.004)],
        () => (behind ? [1, 0, 0] : [0, 0, 1]),
        () => 0.006,
      )
    }
    put(h, form === 'rubber' ? 'rubber' : 'leather', [form === 'rubber' ? ONE : THREE])
  }
  // (a cowboy's boot is sewn in waves up its shaft)
  if (form === 'cowboy') {
    const h = new Hull()
    for (const q of [1, -1])
      for (const e of [0, 0.32])
        h.rope(
          Array.from({ length: 17 }, (_, k) => {
            const t = k / 16
            return shin(q * (0.95 - e * 0.5 + 0.34 * Math.sin(t * Math.PI * 2.2)), mix(0.135 + e * 0.05, shaft - 0.035 - e * 0.05, t), 0.0012)
          }),
          0.0011,
          3,
        )
    put(h, 'cloth', [THREE], 'stitches')
  }

  // ── its edge: fur, or knitted ──
  if ((o.edge === 'fur' || o.edge === 'rib') && !open) {
    const h = new Hull()
    const fur = o.edge === 'fur'
    if (tall) {
      const ring = (y: number, out: number) => around(fur ? 18 : 22, (a, k) => shin(a, lip(a) + y, out + (fur ? 0.0032 * lumps(a * 8, y * 160, 1, 3) : k % 2 ? 0.0009 : -0.0009)))
      const profile = fur
        ? [
            [-0.034, -0.002],
            [-0.036, 0.004],
            [-0.024, 0.0075],
            [-0.006, 0.0075],
            [0.004, 0.003],
            [0.001, -0.004],
            [-0.02, -0.007],
          ]
        : [
            [-0.012, -0.003],
            [-0.004, 0.001],
            [0.012, 0.0015],
            [0.026, 0.001],
            [0.03, -0.002],
            [0.01, -0.0045],
          ]
      h.lay(
        profile.map(([y, out]) => ring(y, out)),
        { round: true },
      )
    } else {
      const c = world(0, 0, 0)
      const loop = topline.filter((_, k) => holes[k]).map((p) => along3(p, norm([c[0] - p[0], 0, c[2] - p[2]]), 0.0015))
      h.rope(loop, fur ? 0.0068 : 0.0045, 6, true)
      if (fur) h.move((p) => along3(p, norm([p[0] - c[0], 0.03, p[2] - c[2]]), 0.0022 * lumps(p[0] * 190, p[1] * 190, p[2] * 190, 4)))
    }
    put(h, fur ? 'fur' : 'knit', [o.on === 'bunny' || o.on === 'bear' ? TWO : THREE])
  }

  // ── on its toe ──
  const place: V3 = open ? skin(form === 'slide' ? 0.077 : 0.09, 0, 0.007) : onLast(0, form === 'loafer' || form === 'slipper' ? 0.072 : ma + 0.012, 0.0006)
  const up = norm(open ? [0, 1, 0.25] : [0.05, 1, 0.5])
  if (form === 'loafer') {
    // its apron is sewn in by hand, and a band lies over the instep
    const h = new Hull()
    h.rope(
      Array.from({ length: 15 }, (_, k) => {
        const a = mix(-1.9, 1.9, k / 14)
        return onLast(Math.sin(a) * 0.0245, 0.1 + Math.cos(a) * 0.038, 0.0006)
      }),
      0.0019,
      4,
    )
    const line = (e: number, out: number) => [-0.92, -0.7, -0.45, -0.2, 0, 0.2, 0.45, 0.7, 0.92].map((x) => onLast(x * wide(0.062), 0.062 + e * 0.0085, out))
    h.lay([line(1, -0.001), line(1, 0.0022), line(-1, 0.0022), line(-1, -0.001)], { sharp: [1, 2], tell: strip })
    put(h, o.kind, [ONE])
  }
  if (o.on === 'bow') put(bow(along3(place, up, 0.002), up, 0.017, false), 'cloth', [THREE])
  if (o.on === 'pom') {
    const r = 0.0125
    put(
      new Hull().ball(along3(place, up, 0.008), [r, 0, 0], [0, r, 0], [0, 0, r], { sides: 11, rings: 7, lumps: (a, b) => 0.18 * lumps(Math.sin(a) * 4, Math.sin(b) * 5, Math.cos(a) * 4, 3) }),
      'fur',
      [THREE],
    )
  }
  if (o.on === 'flower') put(new Hull().flower(place, up, 0.0165, { petals: 6 }), 'cloth', [THREE, TWO])
  if (o.on === 'tassel') {
    const h = new Hull()
    for (const q of [1, -1]) {
      const by = (x: number, y: number, z: number) => along3(place, [q * x, y, z], 1)
      h.rope([place, by(0.006, 0.002, 0.004)], 0.0013, 4)
      h.ribbon(
        [by(0.006, 0.002, 0.004), by(0.009, -0.001, 0.016), by(0.01, -0.0055, 0.027)],
        () => [1, 0, 0],
        (t) => mix(0.0028, 0.0055, t),
        { mid: 0.3 },
      )
    }
    put(h, 'leather', [form === 'loafer' ? ONE : THREE])
  }
  if (o.on === 'bunny' || o.on === 'bear') {
    const h = new Hull()
    const big = o.on === 'bunny' ? [0.008, 0.034, 0.005] : [0.0145, 0.0145, 0.0075]
    const k = (v: V3, m: number): V3 => [v[0] * m, v[1] * m, v[2] * m]
    for (const q of [1, -1]) {
      const c = onLast(q * 0.015, 0.098, big[1] * 0.75)
      const y = norm(o.on === 'bunny' ? [q * 0.35, 0.8, -0.65] : [q * 0.5, 1, -0.1])
      const z = norm([0, 0.65, 0.8])
      const x = norm([y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]])
      h.ball(c, k(x, big[0]), k(y, big[1]), k(z, big[2]), { sides: 9, rings: 6 })
      h.ball(along3(c, z, big[2] * 0.6), k(x, big[0] * 0.6), k(y, big[1] * 0.68), k(z, big[2] * 0.6), { sides: 8, rings: 5, m: 1 })
    }
    put(h, 'fur', [ONE, TWO])
    const f = new Hull()
    for (const q of [1, -1]) f.ball(onLast(q * 0.0135, 0.125, 0.0012), [0.0032, 0, 0], [0, 0.0032, 0], [0, 0, 0.0022], { sides: 7, rings: 4 })
    f.ball(onLast(0, 0.146, 0.0014), [0.0042, 0, 0], [0, 0.003, 0], [0, 0, 0.003], { sides: 7, rings: 4 })
    put(f, 'rubber', [THREE])
  }
  put(cord, 'cloth', [THREE], 'laces')
  put(metal, 'metal', [THREE], 'buckle')

  // ── what is not seen inside ──
  const N = 25
  const tops = Array.from({ length: N + 1 }, (_, j) => {
    const lz = mix(BACK, 0.1, j / N)
    let [best, far] = [0.05, 1]
    for (const k of inner) {
      const q = Math.abs(mix(ribs[k].c[1], ribs[k].e[1], cut[k]) - lz)
      if (q < far) [far, best] = [q, topline[k][1]]
    }
    return best
  })
  if (open) return { pieces, cover: [(_x, y) => y - 0.0035] }
  const cover: Sdf[] = [
    (x, y, z) => {
      // (a boot shuts in the whole foot and its instep: a sock's thickness there shows through nowhere)
      if (tall) return y - 0.112
      if (y > 0.105) return 1
      const [lx, lz] = local(x, z)
      if (form === 'clog' && lz < 0.03) return y - 0.006
      if (slot && lz > 0.03 && lz < slot.to + 0.01 && Math.abs(lx) < 0.02) return -0.01
      if (!inHole(lx * 1.06, lz > 0 ? lz - 0.004 : lz)) {
        // (beside the hole: what is under the shoe's own face; an ankle may stand out over it)
        const rho = Math.abs(lx - mid(lz)) / wide(lz)
        const v = Math.max(0, 1 - Math.min(1, rho) ** P) ** (1 / Q)
        return lz > 0.1 ? -0.01 : y - Math.max(base(lz) + (high(lz) - base(lz)) * v, 0.045) + (lz > 0.04 ? -0.01 : 0.002)
      }
      const q = clamp((lz - BACK) / (0.1 - BACK)) * N
      const j = Math.min(N - 1, Math.floor(q))
      // (a little way in, so that nobody looks into an empty shoe; but at its side the ankle is as wide as the shoe, and is cut at the edge)
      return y - mix(tops[j], tops[j + 1], q - j) + mix(0.02, 0.003, smooth(0.7, 0.86, Math.abs(lx - mid(lz)) / wide(lz)))
    },
  ]
  if (tall)
    cover.push((x, y, z) => {
      const c = legAt(y)
      return Math.max(Math.hypot(Math.abs(x) - c[0], z - c[2]) - radius(y) + 0.001 - SLACK.by, y - shaft + 0.03, 0.05 - y)
    })
  return { pieces, cover }
}
