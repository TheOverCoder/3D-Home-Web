import { FACE, skull, type Head } from '../head'
import { ball, cut, egg, front, tube, union } from '../headKit'
import { clamp, mix, slope, smax, smin, smooth, type Sdf, type V3 } from '../sdf'
import { BITE, browLine, EYE, EYE_R, LID, lidLow, lidTop, lipGap, lipLine, LOW_BITE, MOUTH, TONGUE } from './faceFields'

// The one head all faces come from, sculpted with its eyes open and its lips a little apart (a field closes them: see
// faceFields.ts). Neither a man's nor a woman's: the sliders take it both ways. `age` 1 carves the lines of the years.
// `kid` 1 is a child's: the eyes, the brow and the lips are where they were (so brows, lashes and the mouth's movements
// fit it), but the nose is a button, the bone under the mouth is small, the cheeks are round and the chin is little.

/** the lips: how far their red goes over and under the line between them (closed), at `t` of the way to the corner */
const redUp = (t: number) => 0.0066 * Math.max(0, 1 - t ** 2.6) ** 0.8 * (1 - 0.2 * Math.exp(-((t / 0.13) ** 2)) + 0.12 * Math.exp(-(((t - 0.3) / 0.16) ** 2)))
const redLow = (t: number) => 0.0074 * Math.max(0, 1 - t ** 2.3) ** 0.75
/** how much inside the lips' red a place on the face is (metres; under 0 outside) */
export function lipRed(x: number, y: number): number {
  const ax = Math.abs(x)
  const t = ax / MOUTH.w
  if (t > 1.02) return -(ax - MOUTH.w)
  const g = lipGap(ax)
  const m = lipLine(ax)
  const hi = m + g * (1 - MOUTH.share) + redUp(t)
  const lo = m - g * MOUTH.share - redLow(t)
  return Math.min(hi - y, y - lo, (MOUTH.w * 1.01 - ax) * 0.8)
}

export function makeHead(age = 0, kid = 0) {
  const k = (grown: number, child: number) => mix(grown, child, kid)
  const base = union(0.036, skull, egg([0, k(-0.028, -0.024), 0.02], [k(0.0572, 0.0605), 0.066, 0.06]), egg([0, k(-0.06, -0.053), 0.018], [k(0.0455, 0.0495), k(0.035, 0.036), k(0.052, 0.054)]))
  const chinBall = egg([0, k(-0.0905, -0.0855), k(0.0608, 0.0615)], [k(0.0192, 0.0165), k(0.0158, 0.0135), k(0.0165, 0.0145)])
  const jawCorner = egg([k(0.0405, 0.039), k(-0.058, -0.052), -0.004], [k(0.0108, 0.013), 0.017, 0.02], [0.5, 0, 0])
  const cheeks = egg([k(0.037, 0.0375), k(-0.0335, -0.037), k(0.0505, 0.0485)], [k(0.0225, 0.0245), k(0.021, 0.0235), k(0.0195, 0.0205)])
  const ridge = tube(
    [
      [0.011, 0.0215, 0.0792],
      [0.032, 0.0275, 0.0778],
      [0.053, 0.0195, 0.0635],
    ],
    [0.0082, 0.0084, 0.006],
  )
  const socket = egg([EYE[0] + 0.0012, -0.001, 0.0935], [0.0245, 0.0172, 0.0155], [0, 0.32, 0])
  const under: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    let d = smin(base(x, y, z), chinBall(x, y, z), 0.032)
    d = smin(d, jawCorner(ax, y, z), 0.024)
    d = smin(d, ridge(ax, y, z), 0.02)
    d = smax(d, -socket(ax, y, z), 0.022)
    return smin(d, cheeks(ax, y, z), 0.04)
  }
  const f0 = (y: number) => front(under, 0, y, 1, 0.16)
  const ty = k(-0.031, -0.0295)
  const tip: V3 = [0, ty, f0(ty) + k(0.0128, 0.0108)]
  const bridge = tube(
    [
      [0, 0.0145, f0(0.0145) - k(0.0022, 0.0062)],
      [0, ty * 0.35, f0(ty * 0.35) + k(0.0036, -0.0012)],
      [0, ty + 0.0055, tip[2] - k(0.0032, 0.0052)],
    ],
    [k(0.0049, 0.0056), k(0.0052, 0.0054), k(0.0067, 0.0058)],
  )
  const noseTip = egg(tip, [k(0.0088, 0.0083), k(0.0078, 0.0076), k(0.0084, 0.0082)], [k(-0.08, 0.1), 0, 0])
  const wing = egg([k(0.0106, 0.0088), ty - k(0.0022, 0.0016), tip[2] - k(0.0118, 0.0102)], [k(0.0054, 0.0044), k(0.0053, 0.0042), k(0.0082, 0.0062)], [0, 0.35, 0])
  const nostril = egg([k(0.0053, 0.0043), ty - k(0.0082, 0.0074), tip[2] - k(0.0058, 0.0054)], [k(0.0027, 0.002), k(0.0024, 0.0018), k(0.0042, 0.0034)], [0, 0.35, 0])

  // the mouth: a mound the lips lie on, and the lips, already apart
  const my = MOUTH.y
  const mw = MOUTH.w
  const mound = egg([0, my - 0.002, f0(my) - k(0.0148, 0.0162)], [k(0.0275, 0.026), k(0.0225, 0.019), 0.0166])
  const mouthOn: Sdf = (x, y, z) => smin(under(x, y, z), mound(x, y, z), 0.024)
  const hi = (x: number) => lipLine(x) + lipGap(x) * (1 - MOUTH.share)
  const lo = (x: number) => lipLine(x) - lipGap(x) * MOUTH.share
  const M = (x: number, y: number, out: number): V3 => [x, y, front(mouthOn, x, y, 1, 0.16) + out]
  const upper = tube(
    [M(0, hi(0) + 0.0029, 0.0004), M(mw * 0.26, hi(mw * 0.26) + 0.0032, 0.0004), M(mw * 0.62, hi(mw * 0.62) + 0.0022, -0.0001), M(mw * 0.98, lipLine(mw) + 0.0004, -0.0011)],
    [0.0029, 0.0032, 0.0025, 0.001],
  )
  const lower = tube(
    [M(0, lo(0) - 0.0039, 0.0009), M(mw * 0.36, lo(mw * 0.36) - 0.0037, 0.0007), M(mw * 0.7, lo(mw * 0.7) - 0.0024, -0.0002), M(mw * 0.96, lipLine(mw) - 0.0006, -0.0011)],
    [0.0041, 0.0039, 0.0028, 0.001],
  )
  const faceZ = f0(my)
  // the opening between the lips, and the dark behind it
  const slot: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    const g = lipGap(ax)
    const e = ax > mw * 0.97 ? ax - mw * 0.97 + 0.0004 : Math.max(y - hi(ax), lo(ax) - y)
    return Math.max(e, faceZ - 0.012 - z + 6 * x * x, g <= 0 ? 0.0004 : -1)
  }
  // (as deep as a mouth: room for both rows of teeth and a tongue, and it ends at the throat)
  const pocket = egg([0, my - 0.0016, faceZ - 0.019], [0.0275, 0.0145, 0.021])
  const corner = ball(M(mw + 0.0014, lipLine(mw), 0.001), 0.0011)
  const philtrum = tube([M(0, -0.0445, 0.0012), M(0, -0.0515, 0.0012)], [0.0019, 0.0026])
  // (under the lower lip, over the chin)
  const dent = egg([0, -0.0772, f0(-0.0772) + 0.0045], [0.017, 0.0052, 0.0052])

  const lidLine = (ax: number, y: number) => {
    const u = clamp((ax - EYE[0]) / LID.w, -1.6, 1.6)
    return Math.max(Math.max(y - lidTop(u), lidLow(u) - y), (Math.abs(u) - 1) * LID.w) * 0.8
  }
  const lidBall = ball(EYE, LID.r)
  // the fold over the upper lid
  const crease = tube(
    [-0.86, -0.4, 0.1, 0.55, 1.02].map((u): V3 => {
      const y = lidTop(clamp(u, -0.9, 0.9)) + mix(0.0036, 0.0046, smooth(-0.9, 0.2, u))
      const x = EYE[0] + u * LID.w
      return [x, y, EYE[2] + Math.sqrt(Math.max(1e-6, (LID.r + 0.0012) ** 2 - (x - EYE[0]) ** 2 - y * y))]
    }),
    [0.0006, 0.0011, 0.0012, 0.0011, 0.0006],
  )

  let side = 0.12
  for (let k = 0; k < 60; k++) side -= Math.max(0.0002, under(side, -0.01, -0.012) * 0.7)
  const E: V3 = [side + 0.0088, -0.008, -0.016]
  const rot: V3 = [0.12, -0.5, -0.16]
  const earShell = egg(E, [0.0078, 0.0295, 0.0178], rot)
  const earHollow = egg([E[0] + 0.0078, E[1] + 0.003, E[2] + 0.004], [0.006, 0.0212, 0.0112], rot)
  const earInner = egg([E[0] + 0.0012, E[1] + 0.001, E[2] + 0.0022], [0.005, 0.0128, 0.0052], rot)
  const earLobe = egg([E[0] - 0.0005, E[1] - 0.0235, E[2] + 0.0072], [0.0052, 0.0078, 0.0068])
  const tragus = egg([E[0] + 0.0006, E[1] - 0.004, E[2] + 0.0132], [0.0034, 0.0058, 0.0036])

  const plain: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    let d = mouthOn(x, y, z)
    d = smin(d, bridge(x, y, z), 0.0145)
    d = smin(d, noseTip(x, y, z), 0.0075)
    return smin(d, wing(ax, y, z), 0.0055)
  }
  // the lines of the years, laid on the face as it is there
  const lineOf = (pts: [number, number][], r: number) =>
    age
      ? tube(
          pts.map(([x, y]) => [x, y, front(plain, x, y, 1, 0.16) + r * 0.45] as V3),
          r,
        )
      : null
  const bag = lineOf(
    [
      [EYE[0] - 0.0135, -0.0186],
      [EYE[0] + 0.001, -0.0236],
      [EYE[0] + 0.0165, -0.0188],
    ],
    0.0019,
  )
  const fold = lineOf(
    [
      [0.0168, -0.0325],
      [0.0258, -0.0455],
      [0.0305, -0.0585],
      [0.0315, -0.068],
    ],
    0.0025,
  )
  const brow1 = lineOf(
    [
      [0, 0.0555],
      [0.014, 0.0572],
      [0.028, 0.057],
      [0.04, 0.053],
    ],
    0.0023,
  )
  const brow2 = lineOf(
    [
      [0, 0.045],
      [0.013, 0.0464],
      [0.026, 0.0462],
      [0.036, 0.0432],
    ],
    0.002,
  )
  const crow = lineOf(
    [
      [0.0575, -0.0035],
      [0.063, -0.0005],
    ],
    0.001,
  )
  const skin: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    let d = plain(x, y, z)
    if (z > 0.03) {
      d = smax(d, -nostril(ax, y, z), 0.0026)
      d = smax(d, -philtrum(x, y, z), 0.004)
      d = smax(d, -dent(x, y, z), 0.008)
      d = smin(d, Math.min(upper(ax, y, z), lower(ax, y, z)), 0.0036)
      d = smax(d, -corner(ax, y, z), 0.0055)
      if (bag) d = smax(d, -bag(ax, y, z), 0.0075)
      if (fold) d = smax(d, -fold(ax, y, z), 0.0095)
      if (brow1) d = smax(d, -brow1(ax, y, z), 0.0085)
      if (brow2) d = smax(d, -brow2(ax, y, z), 0.0085)
      if (crow) d = smax(d, -crow(ax, y, z), 0.004)
      d = smax(d, -slot(x, y, z), 0.0014)
      d = smax(d, -pocket(x, y, z), 0.001)
      if (y > -0.034 && y < 0.034) {
        d = smin(d, lidBall(ax, y, z), 0.0075)
        d = smax(d, -crease(ax, y, z), 0.0022)
        d = smax(d, -Math.max(lidLine(ax, y), 0.045 - z), 0.0012)
      }
    }
    let e = smin(earShell(ax, y, z), earLobe(ax, y, z), 0.007)
    e = smax(e, -earHollow(ax, y, z), 0.004)
    e = smax(e, -earInner(ax, y, z), 0.004)
    e = smin(e, tragus(ax, y, z), 0.0035)
    return smin(d, e, 0.006)
  }
  const eyeball: Sdf = (x, y, z) => Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]) - EYE_R
  const on = (x: number, y: number, out: number): V3 => {
    const z = front(plain, x, y, 1, 0.16)
    const g = slope(plain, x, y, z, 0.002)
    return [x + g[0] * out, y + g[1] * out, z + g[2] * out]
  }
  /** brows lie flat on the skin, in the shape of `h` (half their height along them) */
  const brow = (h: (t: number) => number, out = 0.0011, joined = false): Sdf =>
    both((x, y, z) => {
      const t = (x - 0.0125) / 0.043
      const q = clamp(t)
      // (brows that meet: thinner between them, over the nose's root)
      const k = Math.max(0.0004, h(q)) * (joined && t < 0.12 ? mix(0.62, 1, smooth(-0.29, 0.12, t)) : 1)
      const a = Math.abs(y - browLine(clamp(x, 0.0125, 0.0555))) - k
      return smax(Math.max(plain(x, y, z) - out * mix(0.85, 1, Math.min(1, k / 0.003)), -plain(x, y, z) - 0.004), Math.max(a, joined ? -1 : -t * 0.043, (t - 1) * 0.043) * 0.85, 0.0012)
    })
  /** a line of lashes along the upper lid, `long` out at its outer corner */
  const lash = (thick: number, long: number): Sdf => {
    const at = (u: number, out: number): V3 => {
      const x = EYE[0] + u * LID.w
      const y = lidTop(clamp(u, -0.985, 0.985)) + 0.0002
      const r = LID.r + out
      return [x, y, EYE[2] + Math.sqrt(Math.max(1e-6, r * r - (x - EYE[0]) ** 2 - y * y))]
    }
    const end = at(0.97, 0.0004)
    const line = tube(
      [at(-0.93, -0.0002), at(-0.6, 0), at(-0.1, 0.0002), at(0.4, 0.0003), at(0.75, 0.0004), end, [end[0] + long, end[1] + long * 0.5, end[2] - long * 0.75]],
      [0.0004, 0.0008, 0.001, 0.0011, 0.0011, 0.0009, 0.0003].map((r) => r * thick),
      { steps: 4 },
    )
    return both(line)
  }
  /** lashes that were put on: a band on the lid's edge, and each lash out of it, up and outwards */
  const fan = (o: { long: number; count: number; thick: number; wing: number }): Sdf => {
    const edge = (u: number, out: number): V3 => {
      const x = EYE[0] + u * LID.w
      const y = lidTop(clamp(u, -0.985, 0.985)) + 0.0002
      const r = LID.r + out
      return [x, y, EYE[2] + Math.sqrt(Math.max(1e-6, r * r - (x - EYE[0]) ** 2 - y * y))]
    }
    const all: Sdf[] = [
      tube(
        [-0.93, -0.6, -0.1, 0.4, 0.75, 0.97].map((u) => edge(u, 0.0003)),
        [0.0004, 0.0009, 0.0012, 0.0013, 0.0013, 0.0009],
        { steps: 4 },
      ),
    ]
    for (let k = 0; k < o.count; k++) {
      const t = k / (o.count - 1)
      const u = mix(-0.8, 0.97, t)
      const a = edge(u, 0.0002)
      // (longest over the outer third; every other one a little shorter)
      const l = o.long * mix(0.45, 1, smooth(0, 0.7, t)) * (k % 2 ? 0.8 : 1)
      const side = mix(-0.35, 0.55 + o.wing, t)
      const way = [side, 0.62, 0.9 - 0.5 * t]
      const n = Math.hypot(...way)
      const at = (q: number, up: number): V3 => [a[0] + (way[0] / n) * l * q, a[1] + (way[1] / n) * l * q + up * l, a[2] + (way[2] / n) * l * q]
      all.push(tube([a, at(0.5, -0.06), at(0.92, 0.12)], [0.00062 * o.thick, 0.0005 * o.thick, 0.00022], { steps: 3 }))
    }
    return (x, y, z) => {
      let d = 1
      for (const q of all) d = Math.min(d, q(x, y, z))
      return d
    }
  }
  /** a row of teeth in its gum: a band along the arch of the jaw, from `low` to `high`; the gum is thicker than they are */
  const row =
    (front: number, low: number, high: number, half: number, gum: (y: number) => number): Sdf =>
    (x, y, z) =>
      smax(Math.max(Math.abs(z - (faceZ + front - 11 * x * x)) - 0.0022 - 0.0007 * gum(y), my + low - y, y - my - high), Math.abs(x) - half, 0.002)
  const teeth = row(-0.0084, BITE.edge, 0.0115, 0.0285, (y) => smooth(my + BITE.gum, my + BITE.gum + 0.002, y))
  const teethLow = row(-0.0112, -0.0155, LOW_BITE.edge, 0.0225, (y) => smooth(my + LOW_BITE.gum, my + LOW_BITE.gum - 0.002, y))
  // flat above, its tip round, a line down its middle
  const T: V3 = [0, my + TONGUE.y, faceZ + TONGUE.tip - TONGUE.long]
  const body = egg(T, [0.0165, 0.0052, TONGUE.long])
  const tongue: Sdf = (x, y, z) => smax(body(x, y, z), -Math.hypot(x, (y - T[1] - 0.0066) * 0.8) + 0.0019, 0.003)
  return {
    skin,
    plain,
    eyeball,
    on,
    browOf: brow,
    lashOf: lash,
    fanOf: fan,
    teeth,
    teethLow,
    tongue,
    pocket,
    E,
    faceZ,
    // (what the hair and the glasses of the sample ask of a head)
    face: FACE,
    lipShape: ((x, y, z) => Math.min(upper(Math.abs(x), y, z), lower(Math.abs(x), y, z))) as Sdf,
    lipsOnly: ((x, y, z) => Math.min(upper(Math.abs(x), y, z), lower(Math.abs(x), y, z))) as Sdf,
    eyeAt: EYE,
    er: EYE_R,
    brow: brow(() => 0.003),
    lash: lash(1, 0),
    mouthY: my,
    earShell: earShell as Sdf,
    ex: EYE[0],
    by: 0.0258,
  } satisfies Head & Record<string, unknown>
}
export type EngineHead = ReturnType<typeof makeHead>
const both =
  (f: Sdf): Sdf =>
  (x, y, z) =>
    f(Math.abs(x), y, z)
export { cut }

/** how far in between the parted lips a place is (their inner sides: dark, and the line between them once closed) */
export function lipIn(x: number, y: number): number {
  const ax = Math.abs(x)
  const g = lipGap(ax)
  const m = lipLine(ax)
  return ax > MOUTH.w * 0.99 ? -1 : Math.min(m + g * (1 - MOUTH.share) - y, y - (m - g * MOUTH.share))
}
