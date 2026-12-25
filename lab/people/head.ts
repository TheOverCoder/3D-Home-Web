import type { Body } from './body'
import { ball, clamp, cut, egg, front, tube, union } from './headKit'
import { mix, slope, smax, smin, smooth, type Sdf, type V3 } from './sdf'

// A head in its own space: the eyes at y 0, the crown at 0.118, the chin at −0.112, the face to +z (a grown head's own
// size; the body puts it on its neck). One skin: brow, sockets, lids, nose, cheeks, lips, chin and ears melt together.

export type Face = {
  /** how wide the jaw is, and how far down and out the chin stands */
  jaw: number
  chin: number
  cheek: number
  /** the whole face, narrower or wider */
  wide: number
  nose: { wide: number; long: number; out: number; up: number }
  eye: { size: number; open: number; tilt: number; apart: number; color: string }
  lips: { full: number; wide: number; smile: number; color?: string }
  brow: { thick: number; high: number; tilt: number; ridge: number; color?: string }
  ear: number
  /** lines of the years: under the eyes, by the mouth, hollow cheeks */
  age: number
  lashes: number
  blush: number
}
export const FACE: Face = {
  jaw: 1,
  chin: 1,
  cheek: 1,
  wide: 1,
  nose: { wide: 1, long: 1, out: 1, up: 0 },
  eye: { size: 1, open: 1, tilt: 0, apart: 1, color: '#5b3a22' },
  lips: { full: 1, wide: 1, smile: 0.4 },
  brow: { thick: 1, high: 0, tilt: 0, ridge: 1 },
  ear: 1,
  age: 0,
  lashes: 0,
  blush: 0.4,
}
export type FaceWish = { [K in keyof Face]?: Face[K] extends object ? Partial<Face[K]> : Face[K] }
export const faceOf = (w: FaceWish): Face => ({
  ...FACE,
  ...w,
  nose: { ...FACE.nose, ...w.nose },
  eye: { ...FACE.eye, ...w.eye, size: (w.eye?.size ?? 1) * 1.08 },
  lips: { ...FACE.lips, ...w.lips },
  brow: { ...FACE.brow, ...w.brow },
})

/** The skull every head of hair is made on: the same for all, so any hair fits any head. */
export const skull: Sdf = union(0.05, egg([0, 0.034, -0.014], [0.0785, 0.0835, 0.0945]), egg([0, -0.012, 0.012], [0.0635, 0.075, 0.073]))

export const EYE_R = 0.0184

export function makeHead(face: Face) {
  const { jaw, chin, cheek, wide, nose: n, eye, lips, brow, age } = face
  const ex = 0.0325 * eye.apart
  const er = EYE_R * eye.size
  const eyeAt: V3 = [ex, 0, 0.0655]
  const w = wide

  const base = union(
    0.036,
    skull,
    egg([0, -0.028, 0.02], [0.0575 * w, 0.066, 0.06]),
    // the jaw, from under the ears to the chin
    egg([0, -0.064, 0.02], [0.0425 * jaw * w, 0.034, 0.052]),
  )
  const chinBall = egg([0, -0.0935 - 0.006 * (chin - 1), 0.0605 + 0.01 * (chin - 1)], [0.0205 * mix(1, jaw, 0.8), 0.0165, 0.0165])
  const jawCorner = egg([0.042 * jaw * w, -0.06, -0.004], [0.011, 0.017, 0.02], [0.5, 0, 0])
  const cheeks = egg([0.04 * w, -0.0275, 0.054], [0.0205 * cheek, 0.0165, 0.018])
  const ridge = tube(
    [
      [0.011, 0.0205, 0.0795],
      [0.032, 0.027, 0.078],
      [0.053, 0.0195, 0.0635],
    ],
    [0.0068 + 0.0036 * brow.ridge, 0.0068 + 0.0036 * brow.ridge, 0.006],
  )
  const socket = egg([ex + 0.0015, -0.002, 0.0925], [0.0245, 0.0175, 0.0155], [0, 0.32, 0])
  const under: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    let d = smin(base(x, y, z), chinBall(x, y, z), 0.03)
    d = smin(d, jawCorner(ax, y, z), 0.024)
    d = smin(d, cheeks(ax, y, z), 0.024)
    d = smin(d, ridge(ax, y, z), 0.018)
    return smax(d, -socket(ax, y, z), 0.02)
  }
  // the nose stands out of the face as it is there
  const f0 = (y: number) => front(under, 0, y, 1, 0.16)
  const ty = -0.031 * n.long + 0.004 * n.up
  const tip: V3 = [0, ty, f0(ty) + 0.0125 * n.out]
  const bridge = tube(
    [
      [0, 0.0145, f0(0.0145) - 0.0025],
      [0, ty * 0.35, f0(ty * 0.35) + 0.0035 * n.out],
      [0, ty + 0.0055, tip[2] - 0.0035],
    ],
    [0.0052 * mix(1, n.wide, 0.6), 0.0056 * mix(1, n.wide, 0.7), 0.0078 * n.wide],
  )
  const noseTip = egg(tip, [0.0102 * n.wide, 0.0083, 0.0088], [-0.25 * n.up, 0, 0])
  const wing = egg([0.0122 * n.wide, ty - 0.002, tip[2] - 0.0115], [0.0064 * mix(1, n.wide, 0.5), 0.0058, 0.0088], [0, 0.35, 0])
  const nostril = egg([0.0062 * n.wide, ty - 0.0085, tip[2] - 0.0055], [0.0033 * n.wide, 0.0026, 0.0048], [0, 0.35, 0])

  // the mouth: a mound, two lips and the line between them, laid on the face as it is there
  const my = -0.0595 * mix(1, n.long, 0.4)
  const mw = 0.0252 * lips.wide
  const up = 0.0058 * lips.smile
  const f = mix(1, lips.full, 0.72)
  const mound = egg([0, my - 0.002, f0(my) - 0.0145], [0.027, 0.0205, 0.0165])
  const mouthOn: Sdf = (x, y, z) => smin(under(x, y, z), mound(x, y, z), 0.024)
  const M = (x: number, y: number, out: number): V3 => [x, y, front(mouthOn, x, y, 1, 0.16) + out]
  const mouthLine: V3[] = [M(0, my - 0.0004, 0.0012), M(mw * 0.35, my + 0.0005, 0.0012), M(mw * 0.72, my - 0.0002 + up * 0.35, 0.0008), M(mw * 1.02, my + up, 0)]
  const upper = tube(
    [M(0, my + 0.0031 * f, 0.0002), M(mw * 0.22, my + 0.0043 * f, 0.0002), M(mw * 0.62, my + 0.0028 * f + up * 0.35, 0), M(mw * 0.98, my + up + 0.0004, -0.0006)],
    [0.0034 * f, 0.0037 * f, 0.0029 * f, 0.0012],
  )
  const lower = tube(
    [M(0, my - 0.0054 * f, 0.0004), M(mw * 0.36, my - 0.0049 * f, 0.0002), M(mw * 0.7, my - 0.0028 * f + up * 0.35, -0.0004), M(mw * 0.95, my + up - 0.0004, -0.0006)],
    [0.0047 * f, 0.0045 * f, 0.0032 * f, 0.0012],
  )
  const groove = tube(mouthLine, [0.0017, 0.0016, 0.0015, 0.0014])
  const corner = ball(M(mw + 0.0022, my + up, 0.0005), 0.0021)

  // the eye's opening, seen from in front: an almond, its outer corner higher or lower
  const ow = 0.0162 * eye.size
  const oh = 0.0098 * eye.size * eye.open
  const lidLine = (x: number, y: number) => {
    const u = clamp((x - ex) / ow, -1.6, 1.6)
    const v = y - eye.tilt * 0.005 * u - 0.0008
    // above: fuller towards the nose's side of the middle; below: flatter
    const top = oh * Math.max(0, 1 - Math.abs(u + 0.08) ** 2.3) ** 0.62
    const low = oh * 0.82 * Math.max(0, 1 - Math.abs(u - 0.1) ** 2.4) ** 0.7
    const e = Math.max(v - top, -v - low)
    return Math.max(e, (Math.abs(u) - 1) * ow) * 0.75
  }
  const lidBall = ball(eyeAt, er + 0.0021)

  // ears
  let side = 0.12
  for (let k = 0; k < 60; k++) side -= Math.max(0.0002, under(side, -0.01, -0.012) * 0.7)
  const E: V3 = [side + 0.0095, -0.008, -0.016]
  const earRot: V3 = [0.12, -0.5, -0.16]
  const s = face.ear
  const earShell = egg(E, [0.0085, 0.0305 * s, 0.0185 * s], earRot)
  const earHollow = egg([E[0] + 0.0085, E[1] + 0.003, E[2] + 0.004], [0.0065, 0.0205 * s, 0.0108 * s], earRot)
  const earLobe = egg([E[0] - 0.0005, E[1] - 0.0245 * s, E[2] + 0.0075], [0.0055, 0.0085 * s, 0.0075 * s])

  // the years
  const bag = age
    ? tube(
        [
          [ex - 0.013, -0.0145, 0.0815],
          [ex + 0.002, -0.0185, 0.0815],
          [ex + 0.017, -0.0135, 0.071],
        ],
        0.0022,
      )
    : null
  const fold = age
    ? tube(
        [
          [0.0165, -0.033, 0.0835],
          [0.0265, -0.046, 0.078],
          [0.031, -0.0625, 0.0685],
        ],
        0.0021,
      )
    : null
  const line = age
    ? tube(
        [
          [0, 0.058, 0.0885],
          [0.022, 0.0605, 0.0835],
          [0.042, 0.055, 0.068],
        ],
        0.0016,
      )
    : null

  const lipShape: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    return Math.min(upper(ax, y, z), lower(ax, y, z))
  }
  const plain: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    let d = mouthOn(x, y, z)
    d = smin(d, bridge(x, y, z), 0.014)
    d = smin(d, noseTip(x, y, z), 0.007)
    d = smin(d, wing(ax, y, z), 0.0055)
    return d
  }
  const skin: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    let d = plain(x, y, z)
    if (z > 0.03) {
      d = smax(d, -nostril(ax, y, z), 0.003)
      d = smin(d, lipShape(x, y, z), 0.003)
      d = smax(d, -groove(ax, y, z), 0.0022)
      d = smax(d, -corner(ax, y, z), 0.005)
      if (bag) d = smax(d, -bag(ax, y, z) - 0.0012 * (1 - age), 0.007)
      if (fold) d = smax(d, -fold(ax, y, z) - 0.0012 * (1 - age), 0.008)
      if (line) d = smax(d, -line(ax, y, z) - 0.0012 * (1 - age), 0.005)
      // the lids: a skin over the ball, and the opening cut through
      if (y > -0.03 && y < 0.03) {
        d = smin(d, lidBall(ax, y, z), 0.0085)
        d = smax(d, -Math.max(lidLine(ax, y), -(z - 0.045)), 0.0016)
      }
    }
    let e = smin(earShell(ax, y, z), earLobe(ax, y, z), 0.007)
    e = smax(e, -earHollow(ax, y, z), 0.005)
    return smin(d, e, 0.006)
  }
  /** the lips by themselves, a hair's breadth proud of the skin: their edge is a clean line */
  const lipsOnly: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    // (closed between them; the line where they meet is a shallow crease, and dark)
    return smax(smin(upper(ax, y, z), lower(ax, y, z), 0.0055) - 0.0007, -groove(ax, y, z) - 0.0011, 0.0012)
  }
  const eyeball: Sdf = (x, y, z) => Math.hypot(Math.abs(x) - eyeAt[0], y - eyeAt[1], z - eyeAt[2]) - er

  // brows and lashes lie on the skin
  const on = (x: number, y: number, out: number): V3 => {
    const z = front(plain, x, y, 1, 0.16)
    const g = slope(plain, x, y, z, 0.002)
    return [x + g[0] * out, y + g[1] * out, z + g[2] * out]
  }
  const by = 0.0265 + 0.004 * brow.high
  const bt = brow.tilt * 0.004
  const browShape = tube(
    [on(0.0135, by - 0.0016 - bt, 0.0006), on(0.026, by + 0.0008, 0.0012), on(0.04, by + 0.0015 + bt, 0.0012), on(0.0535, by - 0.0055 + bt, 0.0002)],
    [0.0034 * brow.thick, 0.0041 * brow.thick, 0.0033 * brow.thick, 0.0014],
    { steps: 6 },
  )
  const lid = (k: number, out: number, upTo = 0): V3 => {
    const u = mix(-0.94, 1.0, k)
    const x = ex + u * ow
    const y = eye.tilt * 0.005 * u + 0.0008 + oh * Math.max(0, 1 - Math.abs(clamp(u, -0.98, 0.98) + 0.08) ** 2.3) ** 0.62 + upTo
    const r = er + 0.0021 + out
    const dz = r * r - (x - ex) ** 2 - y ** 2
    return [x, y, eyeAt[2] + Math.sqrt(Math.max(dz, 1e-6))]
  }
  const lash = tube(
    [
      lid(0, 0),
      lid(0.2, 0.0002),
      lid(0.45, 0.0004),
      lid(0.7, 0.0005),
      lid(0.9, 0.0006),
      ...(face.lashes > 0.3 ? [[lid(1, 0)[0] + 0.0035, lid(1, 0)[1] + 0.0035, lid(1, 0)[2] - 0.0005] as V3] : [lid(0.98, 0)]),
    ],
    [0.0005, 0.0009, 0.0011 + 0.0005 * face.lashes, 0.0012 + 0.0007 * face.lashes, 0.0011 + 0.0006 * face.lashes, 0.0004],
    { steps: 4 },
  )

  return {
    face,
    skin,
    plain,
    lipShape,
    lipsOnly,
    eyeball,
    eyeAt,
    er,
    on,
    brow: ((x, y, z) => browShape(Math.abs(x), y, z)) as Sdf,
    lash: ((x, y, z) => lash(Math.abs(x), y, z)) as Sdf,
    mouthY: my,
    E,
    earShell,
    ex,
    by,
  }
}
export type Head = ReturnType<typeof makeHead>

/** A shape of the head's space, on the body. */
export const onNeck =
  (body: Body, f: Sdf): Sdf =>
  (x, y, z) => {
    const h = body.b.head
    return f((x - body.headAt[0]) / h, (y - body.headAt[1]) / h, (z - body.headAt[2]) / h) * h
  }
export const toHead = (body: Body, [x, y, z]: V3): V3 => [(x - body.headAt[0]) / body.b.head, (y - body.headAt[1]) / body.b.head, (z - body.headAt[2]) / body.b.head]
export const fromHead = (body: Body, [x, y, z]: V3): V3 => [x * body.b.head + body.headAt[0], y * body.b.head + body.headAt[1], z * body.b.head + body.headAt[2]]
export { cut, smooth }
