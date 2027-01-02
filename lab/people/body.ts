import {
  along,
  ball,
  both,
  clamp,
  cord,
  cross,
  curve,
  cut,
  dot,
  egg,
  grow,
  len,
  mix,
  norm,
  path,
  slope,
  smax,
  smin,
  smooth,
  stack,
  sub,
  tube,
  union,
  type Path,
  type Ring,
  type Sdf,
  type V3,
} from './sdf'
import { ARM_OUT, boneOf, type Bone } from './bones'

// A body from a few numbers: how broad, how heavy, how old. In metres of a grown person; `tall` scales the whole at the
// end. Everything a garment needs is here too: the same torso further out, the arms' and legs' own lines.

export type Build = {
  /** the whole, 1 = a grown person of 1.74 */
  tall: number
  /** the head against the body (a child's is larger) */
  head: number
  shoulder: number
  chest: number
  waist: number
  hip: number
  bust: number
  belly: number
  /** how thick arms and legs are */
  limb: number
  neck: number
  /** how much of a man's shape the arms and shoulders have */
  muscle: number
  /** bent forward with the years */
  stoop: number
}
export const MAN: Build = { tall: 1, head: 1.17, shoulder: 0.96, chest: 0.97, waist: 1, hip: 1, bust: 0, belly: 0, limb: 1, neck: 1, muscle: 0.5, stoop: 0 }
export const WOMAN: Build = { tall: 0.95, head: 1.2, shoulder: 0.86, chest: 0.86, waist: 0.8, hip: 1.05, bust: 1, belly: 0, limb: 0.86, neck: 0.78, muscle: 0, stoop: 0 }
export const CHILD: Build = { tall: 0.72, head: 1.5, shoulder: 0.8, chest: 0.84, waist: 0.92, hip: 0.86, bust: 0, belly: 0.25, limb: 0.88, neck: 0.72, muscle: 0, stoop: 0 }

export const CHIN_Y = 1.478
export const HIP: V3 = [0.09, 0.9, 0]
export const KNEE: V3 = [0.094, 0.49, 0.008]
export const ANKLE: V3 = [0.096, 0.085, -0.018]
export const WAIST_Y = 1.055

export type Body = ReturnType<typeof makeBody>

export function makeBody(b: Build) {
  const S: V3 = [0.163 * b.shoulder, 1.366, -0.012]
  const dir: V3 = [Math.sin(ARM_OUT), -Math.cos(ARM_OUT), 0]
  // (a little bend at the elbow: an arm at ease, and the elbow knows which way it folds)
  const E: V3 = [S[0] + dir[0] * 0.272, S[1] + dir[1] * 0.272, S[2] - 0.012]
  const W: V3 = [E[0] + dir[0] * 0.238, E[1] + dir[1] * 0.238, E[2] + 0.022]
  const fore = norm(sub(W, E))
  const headAt: V3 = [0, CHIN_Y + 0.112 * b.head, 0.012 + 0.03 * b.stoop]

  /** the torso's rings: `loose` 0 follows the waist, 1 hangs from the chest; `out` further off everywhere */
  const rings = (loose = 0, out = 0): Ring[] => {
    const [c, w, h] = [b.chest, b.waist, b.hip]
    const chest = 0.166 * c
    const hang = (own: number, over: number) => mix(own, Math.max(own, over), loose)
    const hipW = 0.166 * h
    const waistW = 0.137 * w
    const bel = b.belly
    const F = (v: number) => v + out
    return [
      [0.8, F(0.09 * h), F(0.075), F(0.085)],
      [0.86, F(0.15 * h), F(0.092 + 0.012 * bel), F(0.112 * h)],
      [0.92, F(hipW), F(0.098 + 0.035 * bel), F(0.12 * h)],
      [0.98, F(hang(mix(hipW, waistW, 0.32) + 0.012 * bel, chest * 0.98)), F(0.097 + 0.075 * bel), F(hang(0.108, 0.112))],
      [1.055, F(hang(waistW + 0.026 * bel, chest * 0.96)), F(hang(0.09, 0.106) + 0.098 * bel), F(hang(0.088, 0.106))],
      [1.13, F(hang(mix(waistW, chest, 0.35) + 0.018 * bel, chest * 0.97)), F(hang(0.095, 0.108) + 0.08 * bel), F(hang(0.09, 0.106))],
      [1.22, F(mix(waistW, chest, 0.82)), F(0.106 * mix(1, c, 0.5) + 0.035 * bel), F(0.102)],
      [1.31, F(chest), F(0.113 * mix(1, c, 0.6)), F(0.108)],
      [1.375, F(chest * 0.84), F(0.098 * mix(1, c, 0.6)), F(0.1)],
      [1.415, F(chest * 0.55), F(0.074), F(0.084)],
      [1.45, F(chest * 0.34), F(0.056), F(0.066)],
    ]
  }
  const bend = (f: Sdf): Sdf => (b.stoop ? (x, y, z) => f(x, y, z - 0.055 * b.stoop * smooth(1.05, 1.5, y) + 0.01 * b.stoop * smooth(1.05, 1.25, y)) : f)
  const bust = (out = 0): Sdf => (b.bust ? both(egg([0.066 * b.chest, 1.262, 0.068], [0.062 + out, 0.064 + out, 0.056 + out + 0.012 * b.bust], [0.15, 0.15, 0])) : () => 1e3)
  const slopeUp = (out = 0) =>
    both(
      tube(
        [
          [0.03, 1.462, -0.022],
          [0.088, 1.411, -0.02],
          [S[0] - 0.004, S[1] + 0.006, S[2]],
        ],
        [0.03 * b.neck + 0.01 + out, 0.034 * mix(1, b.neck, 0.5) + out, 0.041 * b.limb + out],
      ),
    )
  /** the trunk, `out` metres further off, hanging `loose` */
  const trunk = (loose = 0, out = 0): Sdf => {
    const a = stack(rings(loose, out), { square: 2.35, end: 0.03 })
    const c = slopeUp(out)
    const d = bust(out)
    const k = loose > 0.4 ? 0.075 : 0.045
    return bend((x, y, z) => smin(smin(a(x, y, z), c(x, y, z), 0.05), d(x, y, z), k))
  }

  // ── the arms' and the legs' own lines ──
  const armLine = (t: number): V3 => {
    const e = 0.533
    const line = (q: number): V3 =>
      q < e ? [mix(S[0], E[0], q / e), mix(S[1], E[1], q / e), mix(S[2], E[2], q / e)] : [mix(E[0], W[0], (q - e) / (1 - e)), mix(E[1], W[1], (q - e) / (1 - e)), mix(E[2], W[2], (q - e) / (1 - e))]
    const [p, q] = [line(t - 0.05), line(t + 0.05)]
    const m = line(t)
    const s = Math.max(0, 1 - Math.abs(t - e) / 0.1)
    return [mix(m[0], (p[0] + q[0]) / 2, s), mix(m[1], (p[1] + q[1]) / 2, s), mix(m[2], (p[2] + q[2]) / 2, s)]
  }
  const u = b.muscle
  const ARM = curve([
    [0, 0.0455 * b.limb + 0.004 * u],
    [0.12, 0.0475 * b.limb + 0.006 * u],
    [0.3, 0.045 * b.limb + 0.006 * u],
    [0.5, 0.037 * b.limb + 0.002 * u],
    [0.64, 0.0385 * b.limb + 0.003 * u],
    [0.85, 0.029 * b.limb],
    [1, 0.0255 * b.limb],
  ])
  const legLine = (t: number): V3 => {
    const k = 0.503
    const m: V3 =
      t < k
        ? [mix(HIP[0], KNEE[0], t / k), mix(HIP[1], KNEE[1], t / k), mix(HIP[2], KNEE[2], t / k)]
        : [mix(KNEE[0], ANKLE[0], (t - k) / (1 - k)), mix(KNEE[1], ANKLE[1], (t - k) / (1 - k)), mix(KNEE[2], ANKLE[2], (t - k) / (1 - k))]
    // (the calf stands back of the line)
    return [m[0], m[1], m[2] - 0.012 * Math.exp(-(((t - 0.68) / 0.12) ** 2))]
  }
  const LEG = curve([
    [0, 0.084 * mix(1, b.hip, 0.6) * mix(1, b.limb, 0.5)],
    [0.14, 0.081 * mix(1, b.hip, 0.5) * mix(1, b.limb, 0.6)],
    [0.34, 0.066 * b.limb],
    [0.5, 0.051 * b.limb],
    [0.57, 0.049 * b.limb],
    [0.7, 0.053 * b.limb + 0.002 * u],
    [0.88, 0.036 * b.limb],
    [1, 0.033 * b.limb],
  ])
  const line = (at: (t: number) => V3, t0: number, t1: number, r: (t: number) => number, n: number): Path => {
    const ps: V3[] = []
    const rs: number[] = []
    for (let i = 0; i <= n; i++) {
      const t = mix(t0, t1, i / n)
      ps.push(at(t))
      rs.push(r(t))
    }
    return path(ps, rs, { steps: 1 })
  }
  /** an arm (+x) from `t0` to `t1` (0 the shoulder, 0.533 the elbow, 1 the wrist), with thicknesses of its own */
  const arm = (r: (t: number) => number, t0 = 0, t1 = 1) => cord(line(armLine, t0, t1, r, 16))
  const leg = (r: (t: number) => number, t0 = 0, t1 = 1) => cord(line(legLine, t0, t1, r, 16))
  /** how far down the arm a place is */
  const armT = (x: number, y: number, z: number) => {
    const p: V3 = [Math.abs(x) - S[0], y - S[1], z - S[2]]
    return dot(p, dir) / 0.51
  }
  const legT = (y: number) => (HIP[1] - y) / (HIP[1] - ANKLE[1])
  const armPath = line(armLine, 0, 1, (t) => ARM(t), 16)
  const armIn = cord(armPath)
  const legIn = leg((t) => LEG(t))
  const neck = bend(
    tube(
      [
        [0, 1.4, -0.022],
        [0, 1.47, -0.012],
        [0, 1.56, 0.0],
      ],
      [0.058 * b.neck, 0.0505 * b.neck, 0.052 * b.neck],
    ),
  )
  const core = trunk()

  // ── hands: flat to the thigh, a little closed ──
  /** each finger's end: its last joint's middle and its tip, the way out of the back of the hand, how thick it is */
  const tips: { from: V3; at: V3; back: V3; r: number }[] = []
  const hand = (): Sdf => {
    const out = dir // down the arm
    const side: V3 = [0, 0, 1] // to the thumb
    const palm = norm(cross(side, out)) // away from the palm's face, or to it
    const face = palm[0] < 0 ? 1 : -1
    const s = mix(0.9, 1.08, u) * mix(1, b.limb, 0.55)
    const P = (a: number, f: number, q: number): V3 => [W[0] + (out[0] * a + palm[0] * face * q) * s, W[1] + (out[1] * a + palm[1] * face * q) * s, W[2] + (side[2] * f + 0.004) * s]
    const parts: Sdf[] = [
      tube([P(-0.02, 0, 0), P(0.012, 0.001, 0), P(0.045, 0.002, 0.001), P(0.078, 0, 0.002)], [0.0255 * s, 0.03 * s, 0.0385 * s, 0.036 * s], { side: palm, flat: 2.15 }),
      // the wrist: the arm grows flat into the hand, with no neck between them
      tube([P(-0.045, 0, 0), P(-0.008, 0, 0.0005), P(0.03, 0.001, 0.001)], [0.0268 * s, 0.0258 * s, 0.0225 * s], { side: palm, flat: 1.32 }),
      // the ball of the thumb
      tube([P(0.012, 0.014, 0.006), P(0.05, 0.029, 0.011)], [0.0158 * s, 0.0135 * s]),
    ]
    const palmShape = union(0.014, ...parts)
    const fingers: [number, number, number, number][] = [
      [0.0285, 0.066, 0.0088, 0.07],
      [0.0096, 0.074, 0.0092, 0.1],
      [-0.0094, 0.069, 0.0087, 0.13],
      [-0.0275, 0.054, 0.0077, 0.17],
    ]
    const fs = fingers.map(([f, l, r, c]) => {
      const pts: V3[] = []
      let a = 0.072
      let q = 0.0015
      let bendBy = 0.05
      pts.push(P(a, f, q))
      for (const [k, part] of [0.45, 0.3, 0.25].entries()) {
        bendBy += c * (1.2 + k * 1.1)
        a += Math.cos(bendBy) * (l * part + (k ? 0 : 0.012))
        q += Math.sin(bendBy) * (l * part + (k ? 0 : 0.012))
        pts.push(P(a, f * (1 + 0.05 * k), q))
      }
      // (the back of a bent finger's end: across it, away from the palm)
      const way = norm(sub(pts[3], pts[2]))
      const away: V3 = [-palm[0] * face, -palm[1] * face, 0]
      const lean = dot(away, way)
      tips.push({ from: pts[2], at: pts[3], back: norm([away[0] - way[0] * lean, away[1] - way[1] * lean, away[2] - way[2] * lean]), r: r * 0.8 * s })
      return tube(pts, [r * 1.04 * s, r * 1.02 * s, r * 0.94 * s, r * 0.8 * s], { steps: 2 })
    })
    // (a thumb is the thickest of them, and ends beside the first finger's own first joint)
    const T = [P(0.018, 0.02, 0.005), P(0.047, 0.0425, 0.0105), P(0.074, 0.0535, 0.0155), P(0.1, 0.0555, 0.0185)]
    // (it lies turned: its nail looks half to the side)
    const thumbWay = norm(sub(T[3], T[2]))
    const aside: V3 = [-palm[0] * face * 0.55, -palm[1] * face * 0.55, 0.83]
    const thumbLean = dot(aside, thumbWay)
    tips.push({
      from: T[2],
      at: T[3],
      back: norm([aside[0] - thumbWay[0] * thumbLean, aside[1] - thumbWay[1] * thumbLean, aside[2] - thumbWay[2] * thumbLean]),
      r: 0.0096 * s,
    })
    const thumb = tube(T, [0.0142 * s, 0.0124 * s, 0.0114 * s, 0.0096 * s], { steps: 2 })
    return (x, y, z) => {
      const p = palmShape(x, y, z)
      let f = 1e3
      // (fingers beside each other never melt together; each melts into the palm)
      for (const g of fs) f = Math.min(f, g(x, y, z))
      const wrist = smax(armIn(x, y, z), (0.93 - armT(x, y, z)) * 0.51, 0.001)
      const d = smin(smin(smin(p, wrist, 0.012), f, 0.007), thumb(x, y, z), 0.009)
      // (it grows out of the arm: where the two meet it is as thick as the arm, no more)
      return mix(wrist, d, smooth(0.95, 1.03, armT(x, y, z)))
    }
  }
  const handIn = hand()

  // ── bare feet ──
  const A = ANKLE
  // (the leg comes down into it; the heel is the end of the cord behind the ankle, not a ball under the leg; the bridge falls
  // from the shin to the toes, and the outer edge lies on the ground where the inner one is an arch)
  const foot: Sdf = union(
    0.016,
    tube([[A[0], 0.13, A[2]], [A[0], 0.078, A[2] - 0.002], [A[0], 0.046, -0.022]], [0.034 * b.limb, 0.032 * mix(1, b.limb, 0.7), 0.029]), // prettier-ignore
    tube([[A[0], 0.122, A[2] - 0.014], [A[0], 0.07, -0.046], [A[0], 0.036, -0.05]], [0.018 * b.limb, 0.0175, 0.0265]), // prettier-ignore
    egg([A[0], 0.026, -0.046], [0.0285, 0.0265, 0.03]),
    tube(
      [
        [A[0] + 0.002, 0.045, -0.03],
        [A[0] + 0.007, 0.036, 0.04],
      ],
      [0.03, 0.0285],
    ),
    tube([[A[0], 0.082, 0], [A[0] + 0.002, 0.058, 0.036], [A[0] + 0.004, 0.034, 0.078], [A[0] + 0.006, 0.02, 0.108]], [0.029 * mix(1, b.limb, 0.7), 0.0285, 0.0235, 0.0165]), // prettier-ignore
    tube(
      [
        [A[0] + 0.006, 0.02, -0.03],
        [A[0] + 0.022, 0.0165, 0.03],
        [A[0] + 0.03, 0.0155, 0.082],
      ],
      [0.019, 0.0165, 0.0155],
    ),
    tube(
      [
        [A[0] - 0.006, 0.03, 0.05],
        [A[0] - 0.018, 0.0185, 0.094],
      ],
      [0.017, 0.0185],
    ),
  )
  // the two bones of the ankle, the inner one higher and further forward
  const knobs = union(0.004, ball([A[0] + 0.0255, 0.074, A[2] - 0.006], 0.0105), ball([A[0] - 0.025, 0.083, A[2] + 0.003], 0.0115))
  const toeLine = Array.from({ length: 5 }, (_, i) => {
    const q = i / 4
    const x = A[0] + 0.012 + mix(-0.03, 0.034, q ** 0.86)
    const tip = mix(0.147, 0.113, q ** 1.5) + (i === 1 ? 0.002 : 0)
    const r = i ? mix(0.0092, 0.0078, q) : 0.0128
    // (each goes up a little from the ball of the foot, and comes down on its own end)
    return tube([[x * 0.86 + (A[0] + 0.008) * 0.14, 0.018, 0.092], [x, r + 0.007, tip - 0.026], [x, r + 0.001, tip]], [r * 1.05, r * 0.94, r], { steps: 2 }) // prettier-ignore
  })
  const toes: Sdf = (x, y, z) => Math.min(...toeLine.map((t) => t(x, y, z)))
  // (from the ankle up it is the leg itself: the two meet with no edge)
  const legUp = leg((t) => LEG(t))
  const footIn: Sdf = (x, y, z) => {
    const own = y > 0.125 ? 1e3 : smax(smin(smin(foot(x, y, z), knobs(x, y, z), 0.012), toes(x, y, z), 0.005), 0.002 - y, 0.004)
    const up = smooth(0.088, 0.112, y)
    return up <= 0 ? own : up >= 1 ? legUp(x, y, z) : mix(own, legUp(x, y, z), up)
  }

  /** all the skin there is under the clothes, hands apart */
  const limbs = (x: number, y: number, z: number) => {
    const ax = Math.abs(x)
    return Math.min(armIn(ax, y, z), 1e3)
  }
  const bare: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    let d = core(x, y, z)
    d = smin(d, armIn(ax, y, z), 0.035)
    d = smin(d, neck(x, y, z), 0.03)
    // (the two legs stay two: each melts into the hips, not into the other)
    const l = legIn(ax, y, z)
    d = smin(d, l, 0.03)
    return d
  }

  // ── which bone moves what: from where a place is, for the skin and every garment alike ──
  const legStand = (x: number, y: number, z: number) => legIn(Math.abs(x), y, z)
  const trunkCore = stack(rings(0, 0), { square: 2.35, end: 0.03 })
  const move = (x: number, y: number, z: number, o: { skirt?: number; seat?: boolean } = {}): [number, number][] => {
    const w = new Map<number, number>()
    const give = (bone: Bone, v: number) => v > 0.002 && w.set(boneOf(bone), (w.get(boneOf(bone)) ?? 0) + v)
    const L = x >= 0
    const ax = Math.abs(x)
    const t = armT(x, y, z)
    // the arm: past the shoulder along the arm, and nearer to the arm than to the trunk
    const dt = Math.max(trunkCore(x, y, z), 0)
    const da = Math.max(along(armPath, ax, y, z).d, 0)
    const near = smooth(-0.022, 0.03, dt - da + (t > 0.25 ? 0.02 : 0))
    const a = smooth(-0.1, 0.17, t) * mix(near, 1, smooth(0.3, 0.45, t) * smooth(0.075, 0.045, da))
    const rest = 1 - a
    if (a > 0) {
      const el = smooth(0.533 - 0.085, 0.533 + 0.085, t)
      const wr = smooth(0.955, 1.035, t)
      const fi = smooth(1.12, 1.19, t)
      give(L ? 'armL' : 'armR', a * (1 - el))
      give(L ? 'elbowL' : 'elbowR', a * el * (1 - wr))
      give(L ? 'wristL' : 'wristR', a * wr * (1 - fi))
      give(L ? 'fingersL' : 'fingersR', a * wr * fi)
    }
    const skirt = o.skirt ?? 0
    // the legs
    const top = HIP[1]
    const down = smooth(top + 0.075, top - 0.085, y)
    // (a skirt goes with the legs in front, and hangs from the hips behind)
    // (seated, all of it lies along the thighs and falls from the knees)
    const legs = rest * down * (o.seat ? 1 : mix(1, mix(0.45, 0.94, smooth(-0.06, 0.06, z)), skirt))
    // (below where the legs part, the inside of a wide leg is moved by its own leg alone)
    const half = mix(mix(0.0004, 0.012, smooth(0.74, 0.82, y)), 0.05 + 0.12 * clamp((top - y) / 0.5), skirt)
    const right = smooth(half, -half, x)
    for (const [share, q] of [
      [1 - right, 'L'],
      [right, 'R'],
    ] as const) {
      if (share <= 0) continue
      const kn = smooth(KNEE[1] + 0.055, KNEE[1] - 0.055, y) * (o.seat ? 1 : mix(1, 0.55, skirt))
      const an = smooth(ANKLE[1] + 0.035, ANKLE[1] - 0.012, y)
      give(`thigh${q}`, legs * share * (1 - kn))
      give(`knee${q}`, legs * share * kn * (1 - an))
      give(`ankle${q}`, legs * share * kn * an)
    }
    const trunkW = rest - legs
    const sp = smooth(0.98, 1.09, y)
    const ch = smooth(1.12, 1.26, y)
    const ne = smooth(1.425, 1.475, y) * smooth(0.12, 0.075, ax)
    const he = smooth(1.475, 1.525, y)
    give('hips', trunkW * (1 - sp))
    give('spine', trunkW * sp * (1 - ch))
    give('chest', trunkW * sp * ch * (1 - ne))
    give('neck', trunkW * sp * ch * ne * (1 - he))
    give('head', trunkW * sp * ch * ne * he)
    const all = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4)
    const sum = all.reduce((s, q) => s + q[1], 0) || 1
    return all.map(([i, v]) => [i, v / sum])
  }

  const joints: Record<Bone, V3> = {
    hips: [0, 0.94, 0],
    spine: [0, 1.04, -0.012],
    chest: [0, 1.19, -0.018],
    neck: [0, 1.44, -0.02 + 0.04 * b.stoop],
    head: [0, 1.515, -0.006 + 0.045 * b.stoop],
    armL: S,
    elbowL: E,
    wristL: W,
    fingersL: [W[0] + dir[0] * 0.08, W[1] + dir[1] * 0.08, W[2]],
    armR: [-S[0], S[1], S[2]],
    elbowR: [-E[0], E[1], E[2]],
    wristR: [-W[0], W[1], W[2]],
    fingersR: [-W[0] - dir[0] * 0.08, W[1] + dir[1] * 0.08, W[2]],
    thighL: HIP,
    kneeL: KNEE,
    ankleL: ANKLE,
    thighR: [-HIP[0], HIP[1], HIP[2]],
    kneeR: [-KNEE[0], KNEE[1], KNEE[2]],
    ankleR: [-ANKLE[0], ANKLE[1], ANKLE[2]],
  }
  return { b, S, E, W, dir, fore, headAt, trunk, core, arm, leg, armLine, legLine, ARM, LEG, armT, legT, neck, tips, handIn, footIn, bare, limbs, move, joints, legStand, bend, rings }
}

/** How far out front (or behind: `way` −1) a shape's surface is at a place seen from there. */
export function front(f: Sdf, x: number, y: number, way = 1, from = 0.4): number {
  let z = from * way
  for (let k = 0; k < 90; k++) {
    const d = f(x, y, z)
    if (d < 0.0002) break
    z -= way * Math.max(0.0004, d * 0.7)
    if (Math.abs(z) > 0.6) break
  }
  return z
}
/** The surface's own way out there. */
export const facing = (f: Sdf, x: number, y: number, z: number): V3 => slope(f, x, y, z, 0.003)
export { ball, clamp, cut, grow, len }
