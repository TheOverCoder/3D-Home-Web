import { Bone, Matrix4, Quaternion, Vector3, type Skeleton } from 'three'
import { BONES, type Bone as BoneName } from '../bones'
import { smooth, type V3 } from '../sdf'
import { baseBody } from './shape'
import { COTTON, SOAKS } from '../../physics/cloths'
import { G, partsOf, sheetKeeps } from '../../physics/formulas'
import { much, on } from '../../physics/switch'

// What hangs from the hips has a weight. Round a skirt, a dress or a coat's tails stands one coarse net of points (a
// dozen columns, a row each ten centimetres): it falls, it is as long as it was cut, and it lies on the legs, on the seat
// and on the ground. Every point is a bone: a corner of the cloth goes with the four about it, so the mesh, its light and
// its one draw stay what they were. Upright it is told to hang as it was sculpted, only a little late; the more the
// legs come up, the more it is left to its weight. All of it is reckoned in the body's own metres, along the world's axes.

const COLS = 12
const STEP = 1 / 120
/** the rows round the hips: there a skirt is as close as trousers and goes with the body; it falls from the last of them */
export const HELD = 3
/** from cloth to skin */
const SKIN = 0.009
/** how much more is asked of cloth than the place it was told to be keeps from a leg */
const GIVE = 0.05
/** how fast a swing dies in the threads themselves (a second; ours), and how much of the walk's own wind it feels */
const RUBS = 0.5
const LAG = 0.8
/** over a seat's edge a thread is never pulled taut by both its ends: the sides of it push so much of the way each time */
const EDGE = 0.3
/** so near over a seat a thigh begins to be flat */
const FLAT = 0.04
/** how much the legs lead it when it is left to its weight: so little that it falls, enough that it never loses its way */
const LED = 25
const HIPS = BONES.indexOf('hips')
const B = (n: BoneName) => BONES.indexOf(n)
/** what is solid under it: from one joint to another */
const LIMBS = [[B('thighL'), B('kneeL')], [B('kneeL'), B('ankleL')], [B('thighR'), B('kneeR')], [B('kneeR'), B('ankleR')], [B('thighL'), B('thighR')]] as const // prettier-ignore
const K = LIMBS.length
/** what moves it when it moves */
const MOVES = [HIPS, ...LIMBS.slice(0, 4).map(([b]) => b), B('wristL'), B('fingersL'), B('wristR'), B('fingersR')]
/** The numbers of one solid: from, along, 1/length², its round at each end. */
const W = 9
type Arr = Float64Array
const arr = (n: number) => new Float64Array(n)
const NO_ROD = arr(0)
const [N, OUT, FR, M] = [arr(3), arr(3), arr(9), new Matrix4()]

/** How far a place is from a solid's skin (`N`: the way out of it). Asked thousands of times a frame: plain numbers. */
function far(x: number, y: number, z: number, c: Arr, k: number): number {
  const px = x - c[k]
  const py = y - c[k + 1]
  const pz = z - c[k + 2]
  const ax = c[k + 3]
  const ay = c[k + 4]
  const az = c[k + 5]
  let t = (px * ax + py * ay + pz * az) * c[k + 6]
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const a = px - ax * t
  const b = py - ay * t
  const d = pz - az * t
  const l = Math.sqrt(a * a + b * b + d * d) || 1e-6
  N[0] = a / l
  N[1] = b / l
  N[2] = d / l
  return l - c[k + 7] - c[k + 8] * t
}

/** Between the legs cloth is held up by both: the thighs, and the shins, with all that is between them, are a board. In
 *  front of it stays what was cut in front, behind it what was cut behind (`side`), however the legs come. */
const BOARDS = [[0, 2], [1, 3]] as const // prettier-ignore
const BS = BOARDS.length
/** how thick a board is, of the legs' own round: the rest is how far cloth may sag between them */
const SAG = 0.55
function board(x: number, y: number, z: number, c: Arr, w: number, side: number): number {
  const l = BOARDS[w][0] * W
  const r = BOARDS[w][1] * W
  const ax = (c[l + 3] + c[r + 3]) / 2
  const ay = (c[l + 4] + c[r + 4]) / 2
  const az = (c[l + 5] + c[r + 5]) / 2
  const t = ((x - (c[l] + c[r]) / 2) * ax + (y - (c[l + 1] + c[r + 1]) / 2) * ay + (z - (c[l + 2] + c[r + 2]) / 2) * az) / Math.max(1e-6, ax * ax + ay * ay + az * az)
  if (t <= 0 || t >= 1) return 9
  const px = c[l] + c[l + 3] * t
  const py = c[l + 1] + c[l + 4] * t
  const pz = c[l + 2] + c[l + 5] * t
  const ux = c[r] + c[r + 3] * t - px
  const uy = c[r + 1] + c[r + 4] * t - py
  const uz = c[r + 2] + c[r + 5] * t - pz
  const u = ((x - px) * ux + (y - py) * uy + (z - pz) * uz) / Math.max(1e-6, ux * ux + uy * uy + uz * uz)
  if (u <= 0 || u >= 1) return 9
  const nx = uy * az - uz * ay
  const ny = uz * ax - ux * az
  const nz = ux * ay - uy * ax
  const q = Math.sqrt(nx * nx + ny * ny + nz * nz)
  if (q < 0.004) return 9
  N[0] = (nx / q) * side
  N[1] = (ny / q) * side
  N[2] = (nz / q) * side
  const h = (x - px) * N[0] + (y - py) * N[1] + (z - pz) * N[2]
  // (so far behind it is somewhere else: on the lap, over the shins)
  return h < -0.09 ? 9 : h - SAG * (c[l + 7] + c[l + 8] * t)
}

/** The numbers of one rod: a solid's, and how wide it is: a hand is flat (which way, and half of how much). */
export const RW = W + 4
/** How far a place is from a rod's skin (`N`: the way out of it). */
function off(x: number, y: number, z: number, c: Arr, k: number): number {
  const w = c[k + 12]
  if (!w) return far(x, y, z, c, k)
  const s = Math.max(-w, Math.min(w, (x - c[k]) * c[k + 9] + (y - c[k + 1]) * c[k + 10] + (z - c[k + 2]) * c[k + 11]))
  return far(x - s * c[k + 9], y - s * c[k + 10], z - s * c[k + 11], c, k)
}
/** One's own arm, in the three pieces that come near what one wears: the forearm's lower half, the palm, the fingers. */
const ARMS = [[B('elbowL'), B('wristL'), B('fingersL')], [B('elbowR'), B('wristR'), B('fingersR')]] as const // prettier-ignore
/** of a hand whose fingers begin this far from its wrist: from there to their ends, as it is sculpted (out, down); each
 *  piece's round and half its width */
export const PALM = 0.08
export const TIP = [0.006, -0.068] as const
export const ROUND = [[0.029, 0], [0.013, 0.027], [0.009, 0.027]] as const // prettier-ignore
/** what is told of a rod: from, to, its round, its width's way and half */
const TOLD = 11
/** from where a hand is brought to cloth that was only now laid */
const ABOVE = 0.25
/** how much of a bend's own speed cloth swallows in a step */
const RUB = 0.05
/** from the cloth to what presses it, or to the leg it is pressed on; and how near a piece is looked at, in so many parts */
const THIN = 0.004
const FINE = 4
/** a hand goes no further in one part of a step */
const SLICE = 0.01
/** how far about a hand cloth is looked at */
const REACH = 0.16
/** a hand that lies: how high its wrist, its knuckles and its finger tips lie (from the bone to what is under them; the wrist higher
 *  than it is thick, for the arm goes on up from it), how much cloth is under it, and from how near to the leg it was sent there to rest */
const RESTS = [0.05, 0.013, 0.009] as const
const LAID = 0.01
const SENT = 0.015
const NOTHING: readonly { by: ArrayLike<number>; free: boolean }[] = [
  { by: [0, 0, 0], free: true },
  { by: [0, 0, 0], free: true },
]
const [AT, SCALE, A1, B1, WAY, C1] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()]
const [TURN, WAS, NOW, GO] = [new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion()]
const AXES = new Matrix4()
/** How something is turned whose length goes `way`, and whose face looks as near to `face` as it can. */
function frameOf(way: Vector3, face: Vector3, into: Quaternion) {
  face.addScaledVector(way, -face.dot(way)).normalize()
  return into.setFromRotationMatrix(AXES.makeBasis(way, face, C1.crossVectors(way, face)))
}
/** what a fold keeps of itself when it is pressed flat */
const FOLD = 0.006

export type Hung = {
  /** the corners that hang, and every corner of the legs under them (x y z) */
  at: number[]
  legs: number[]
  P: Float32Array
  BI: Uint8Array
  BW: Uint8Array
  joints: Record<BoneName, V3>
  /** how heavy its cloth is, kilos a square metre */
  heavy?: number
}

export class Cage {
  readonly bones: Bone[] = []
  /** how heavy its cloth is (kilos a square metre), and how wet it is, 0 to 1 */
  heavy = COTTON
  wet = 0
  /** what they sit or lie on, besides the ground */
  on: 'chair' | 'lie' | null = null
  /** points: their place as cut, now, before this step, their way */
  readonly X: Arr
  readonly x: Arr
  private readonly p: Arr
  private readonly v: Arr
  private readonly to: Arr
  /** threads: which two, how long, how they give when pulled and when pushed together */
  private readonly A: Int32Array
  private readonly C: Int32Array
  private readonly L: Arr
  private readonly pull: Arr
  private readonly push: Arr
  /** the four points of each piece of cloth between them */
  readonly cell: Int32Array
  /** how near to each solid a point and a piece may come */
  private readonly near: Arr
  private readonly nearC: Arr
  /** how far each of their own hands was held off by what they wear (left, right; the world's metres): whoever moves the
   *  arm moves it by as much (../../engines/motion/mover.ts) */
  readonly off: [V3, V3] = [
    [0, 0, 0],
    [0, 0, 0],
  ]
  /** which rod goes with which: one hand's all move as one */
  private of: number[] = []
  /** where each was sent in the last frame, and where it is in this step (as a solid) */
  private sent: Arr = arr(0)
  held: Arr = arr(0)
  /** a hand against the middle one, and where its fingers end from their joint (its bone's own) */
  private readonly hand: number
  private readonly tips: V3[]
  /** in front of the legs (1), behind them (−1), beside them (0): each point, each piece; and how near to the boards */
  private readonly side: Int8Array
  private readonly sideC: Int8Array
  private readonly nearB: Arr
  private readonly nearBC: Arr
  /** the same as cut: what is asked now is never more than the place it was told to be has itself */
  private readonly cut: Arr[]
  /** points on their way home: caught on the wrong side of a leg as someone got up */
  private readonly lost: Uint8Array
  readonly solids = arr(K * W)
  /** how far each of them goes in one step, and the seat with the hips, and the ground, which does not */
  private readonly goes = arr((K + 2) * 3)
  private readonly round: number[]
  /** each point's bones as it was told to hang */
  private readonly bi: Int32Array
  private readonly bw: Arr
  /** and the bones it goes with when the legs are up: as a trouser's would */
  private readonly along: [number, number][][]
  /** the way back from how the cloth lay round a point when cut */
  private readonly back: Arr
  private readonly n: number
  private left = 0
  /** how long a wind has had it, 0 to 1 */
  private blown = 0
  private fresh = true
  private still = 0
  private readonly was = arr(16 * MOVES.length)
  /** the last hips it was reckoned for */
  private readonly hips = arr(16)
  private size = 1
  private floor = 0
  private seat: { y: number; x: number; z: number; fx: number; fz: number; far: number } | null = null

  private constructor(
    readonly cols: number,
    readonly rows: number,
    readonly open: boolean,
    X: Arr,
    inner: Arr,
    h: Hung,
    round: number[],
    bi: Int32Array,
    bw: Arr,
  ) {
    const n = (this.n = cols * (rows + 1))
    const [wrist, joint] = [h.joints.wristL, h.joints.fingersL]
    this.hand = Math.hypot(joint[0] - wrist[0], joint[1] - wrist[1], joint[2] - wrist[2]) / PALM
    this.tips = [1, -1].map((k): V3 => [TIP[0] * k * this.hand, TIP[1] * this.hand, 0])
    this.heavy = h.heavy ?? COTTON
    this.X = X
    this.bi = bi
    this.bw = bw
    this.round = round
    this.x = X.slice()
    this.p = X.slice()
    this.v = arr(n * 3)
    this.to = arr(n * 3)
    this.lost = new Uint8Array(n)
    const side = (i: number, by: number) => (open ? (i + by < cols ? i + by : -1) : (i + by) % cols)
    const threads: number[][] = []
    const thread = (a: number, b: number, pull: number, push: number) => {
      const l = Math.hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1], X[a * 3 + 2] - X[b * 3 + 2])
      threads.push([a * 3, b * 3, l, pull / (STEP * STEP), push / (STEP * STEP)])
    }
    // (from the waist down, so what is told above is known below in the same step. Cloth holds when pulled and hardly
    // stands against a fold: pushed together it gives ten times more easily than it was once told to, and a long skirt
    // falls off the knees instead of standing round them like a ball)
    for (let j = HELD; j <= rows; j++) {
      for (let i = 0; i < cols; i++) thread((j - 1) * cols + i, j * cols + i, 0, 1e-4)
      if (j > HELD) for (let i = 0; i < cols; i++) thread((j - 2) * cols + i, j * cols + i, 1, 0.24)
      for (let i = 0; i < cols; i++) {
        const [a, r, r2] = [j * cols + i, side(i, 1), side(i, 2)]
        if (r < 0) continue
        thread(a, j * cols + r, 2e-5, 2e-2)
        thread((j - 1) * cols + i, j * cols + r, 1e-3, 5e-2)
        thread((j - 1) * cols + r, a, 1e-3, 5e-2)
        if (r2 >= 0) thread(a, j * cols + r2, 1, 0.16)
      }
    }
    this.A = Int32Array.from(threads, (t) => t[0])
    this.C = Int32Array.from(threads, (t) => t[1])
    this.L = Float64Array.from(threads, (t) => t[2])
    this.pull = Float64Array.from(threads, (t) => t[3])
    this.push = Float64Array.from(threads, (t) => t[4])
    const cells: number[] = []
    for (let j = HELD - 1; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const r = side(i, 1)
        if (r >= 0) cells.push(j * cols + i, j * cols + r, (j + 1) * cols + i, (j + 1) * cols + r)
      }
    this.cell = Int32Array.from(cells, (c) => c * 3)
    // as near to a leg as it was cut, never nearer
    const { joints: q } = h
    for (const [k, [a, b]] of LIMBS.entries()) this.put(k, q[BONES[a]], q[BONES[b]])
    const sideOf = (x: number, z: number) => (Math.abs(z - q.hips[2]) < 0.35 * Math.abs(x) || Math.abs(z - q.hips[2]) < 0.03 ? 0 : Math.sign(z - q.hips[2]))
    this.side = Int8Array.from({ length: n }, (_, i) => sideOf(X[i * 3], X[i * 3 + 2]))
    this.near = arr(n * K)
    for (let i = 0; i < n; i++)
      for (let k = 0; k < K; k++) {
        const m = Math.min(SKIN + inner[i], far(X[i * 3], X[i * 3 + 1], X[i * 3 + 2], this.solids, k * W))
        this.near[i * K + k] = m
      }
    this.sideC = Int8Array.from({ length: this.cell.length / 4 }, (_, c) => {
      const [x, z] = [0, 2].map((t) => [0, 1, 2, 3].reduce((s, o) => s + X[this.cell[c * 4 + o] + t], 0) / 4)
      return sideOf(x, z)
    })
    this.nearC = arr((this.cell.length / 4) * K)
    for (let c = 0; c < this.cell.length; c += 4) {
      const [a, b, d, e] = this.cell.subarray(c, c + 4)
      const at = [0, 1, 2].map((t) => (X[a + t] + X[b + t] + X[d + t] + X[e + t]) / 4)
      const thick = Math.max(inner[a / 3], inner[b / 3], inner[d / 3], inner[e / 3])
      for (let k = 0; k < K; k++) {
        const m = Math.min(SKIN + 0.002 + thick, far(at[0], at[1], at[2], this.solids, k * W))
        this.nearC[(c / 4) * K + k] = m
      }
    }
    this.nearB = arr(n * BS)
    for (let i = cols; i < n; i++) for (let w = 0; w < BS; w++) this.nearB[i * BS + w] = Math.min(SKIN, board(X[i * 3], X[i * 3 + 1], X[i * 3 + 2], this.solids, w, this.side[i] || 1))
    this.nearBC = arr(this.sideC.length * BS)
    for (let c = 0; c < this.sideC.length; c++) {
      const [x, y, z] = [0, 1, 2].map((t) => [0, 1, 2, 3].reduce((s, o) => s + X[this.cell[c * 4 + o] + t], 0) / 4)
      for (let w = 0; w < BS; w++) this.nearBC[c * BS + w] = Math.min(SKIN, board(x, y, z, this.solids, w, this.sideC[c] || 1))
    }
    this.cut = [this.near, this.nearC, this.nearB, this.nearBC].map((a) => a.slice())
    this.along = Array.from({ length: n }, (_, i) => baseBody.move(X[i * 3], X[i * 3 + 1], X[i * 3 + 2], { skirt: 1, seat: true }))
    this.back = arr(n * 9)
    const F = arr(9)
    for (let i = 0; i < n; i++) {
      this.frame(X, i, F, 0)
      M.set(F[0], F[3], F[6], 0, F[1], F[4], F[7], 0, F[2], F[5], F[8], 0, 0, 0, 0, 1).invert()
      const e = M.elements
      // (by rows)
      this.back.set([e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]], i * 9)
      const b = new Bone()
      b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false
      this.bones.push(b)
    }
  }

  /** The net for what hangs on someone; their corners are tied to it (`first`: which bone its first point is). */
  static of(h: Hung, first: number): Cage | null {
    const { at, P, BI, BW, joints } = h
    const [hy, cz] = [joints.hips[1], joints.hips[2]]
    const ty = hy + 0.11
    const low = at.filter((v) => P[v * 3 + 1] < ty)
    let hem = ty
    for (const v of low) hem = Math.min(hem, P[v * 3 + 1])
    if (hem > hy - 0.04) return null
    // (a very short one is held a little less far down, so there is something left to fall)
    const yb = Math.max(hy - 0.11, hem + 0.07)
    const free = Math.max(1, Math.min(6, Math.round((yb - hem) / 0.1)))
    const rows = HELD - 1 + free
    const ys = Array.from({ length: rows + 1 }, (_, j) => (j < HELD ? ty + ((yb - ty) * j) / (HELD - 1) : yb + ((hem - yb) * (j - HELD + 1)) / free))
    /** which row (with its part) a height is at */
    const rowOf = (y: number) => {
      let j = 0
      while (j < rows - 1 && y < ys[j + 1]) j++
      return Math.max(0, Math.min(rows, j + (ys[j] - y) / (ys[j] - ys[j + 1])))
    }
    // ── is it open somewhere, and where: a way round in which hardly any height has cloth ──
    const [WAYS, HIGH] = [60, 10]
    const seen = new Uint8Array(WAYS * HIGH)
    const way = (v: number) => (Math.atan2(P[v * 3], P[v * 3 + 2] - cz) / (Math.PI * 2) + 1) % 1
    for (const v of low) seen[Math.min(WAYS - 1, Math.floor(way(v) * WAYS)) * HIGH + Math.min(HIGH - 1, Math.floor(((ty - P[v * 3 + 1]) / (ty - hem)) * HIGH))] = 1
    const bare = Array.from({ length: WAYS }, (_, a) => seen.subarray(a * HIGH, a * HIGH + HIGH).reduce((s, q) => s + q, 0) < 0.35 * HIGH)
    let [gap, from] = [0, 0]
    for (let a = 0; a < WAYS; a++) {
      let l = 0
      while (l < WAYS && bare[(a + l) % WAYS]) l++
      if (l > gap) [gap, from] = [l, a + l]
    }
    const open = gap >= 2
    const [a0, a1] = open ? [from / WAYS, from / WAYS + 1 - gap / WAYS] : [0, 1]
    const cols = open ? Math.max(5, Math.min(COLS, Math.round(COLS * (a1 - a0)) + 1)) : COLS
    const n = cols * (rows + 1)
    const per = open ? cols - 1 : cols
    /** which column (with its part), of a way round */
    const colOf = (w: number) => {
      const c = ((((w - a0) % 1) + 1) % 1) / (a1 - a0)
      return open ? (c > 1 ? (c - 1 < (1 / (a1 - a0) - 1) / 2 ? cols - 1 : 0) : c * per) : (c * per) % cols
    }
    // ── the points: on the cloth's own middle, and how much further in its folds come ──
    const [r, w, inner] = [arr(n), arr(n), arr(n)]
    const least = arr(n).fill(9)
    for (const v of low) {
      const c = colOf(way(v))
      const j = rowOf(P[v * 3 + 1])
      const rad = Math.hypot(P[v * 3], P[v * 3 + 2] - cz)
      for (let b = Math.max(0, Math.floor(j) - 1); b <= Math.min(rows, Math.floor(j) + 2); b++)
        for (let a = Math.floor(c) - 1; a <= Math.floor(c) + 2; a++) {
          if (open && (a < 0 || a >= cols)) continue
          const i = b * cols + ((a + cols) % cols)
          const s = Math.exp(-2.6 * ((c - a) ** 2 + (j - b) ** 2))
          r[i] += rad * s
          w[i] += s
          if (Math.abs(c - a) < 0.6 && Math.abs(j - b) < 0.6) least[i] = Math.min(least[i], rad)
        }
    }
    const X = arr(n * 3)
    for (let i = 0; i < n; i++) {
      const [j, c] = [Math.floor(i / cols), i % cols]
      // (no cloth here, as beside a slit: as the nearest that has some)
      let rad = r[i] / w[i]
      if (!(w[i] > 0.05))
        for (let d = 1; d <= cols + rows && !(rad > 0 && w[i] > 0.05); d++) {
          const near = [i - cols, i + cols, j * cols + ((c + d) % cols), j * cols + ((c - d + cols * 9) % cols)].filter((o) => o >= 0 && o < n && w[o] > 0.05)
          if (near.length) {
            rad = near.reduce((s, o) => s + r[o] / w[o], 0) / near.length
            break
          }
        }
      const a = (a0 + ((a1 - a0) * c) / per) * Math.PI * 2
      X[i * 3] = rad * Math.sin(a)
      X[i * 3 + 1] = ys[j]
      X[i * 3 + 2] = cz + rad * Math.cos(a)
      inner[i] = least[i] < 9 ? Math.max(0, Math.min(0.03, rad - least[i])) : 0
    }
    // ── the corners are tied to the four points about them, and the points learn what those followed ──
    const follows = Array.from({ length: n }, () => new Map<number, number>())
    for (const v of low) {
      const c = Math.max(0, Math.min(open ? cols - 1.0001 : cols - 1e-6, colOf(way(v))))
      const j = Math.min(rows - 1e-6, rowOf(P[v * 3 + 1]))
      const [ci, ji] = [Math.floor(c), Math.floor(j)]
      const [s, t] = [c - ci, j - ji]
      const c2 = open ? Math.min(cols - 1, ci + 1) : (ci + 1) % cols
      const four = [ji * cols + ci, ji * cols + c2, (ji + 1) * cols + ci, (ji + 1) * cols + c2]
      const by = [(1 - s) * (1 - t), s * (1 - t), (1 - s) * t, s * t]
      for (let a = 0; a < 4; a++)
        for (let b = 0; b < 4; b++) {
          const o = BW[v * 4 + b] / 255
          if (o) follows[four[a]].set(BI[v * 4 + b], (follows[four[a]].get(BI[v * 4 + b]) ?? 0) + o * by[a])
        }
      let left = 255
      for (let a = 0; a < 4; a++) {
        const o = a < 3 ? Math.min(left, Math.round(by[a] * 255)) : left
        left -= o
        BI[v * 4 + a] = first + four[a]
        BW[v * 4 + a] = o
      }
    }
    const [bi, bw] = [new Int32Array(n * 6), arr(n * 6)]
    for (let i = 0; i < n; i++) {
      let f = follows[i]
      for (let d = 1; !f.size && d < n; d++) f = follows[i - d]?.size ? follows[i - d] : (follows[i + d] ?? f)
      const most = [...f].sort((a, b) => b[1] - a[1]).slice(0, 6)
      const sum = most.reduce((s, q) => s + q[1], 0) || 1
      for (const [k, [b, o]] of most.entries()) [bi[i * 6 + k], bw[i * 6 + k]] = [b, o / sum]
      if (!most.length) [bi[i * 6], bw[i * 6]] = [HIPS, 1]
    }
    return new Cage(cols, rows, open, X, inner, h, roundsOf(h), bi, bw)
  }

  /** Where a solid is: between two places. */
  private put(k: number, a: ArrayLike<number>, b: ArrayLike<number>) {
    const { solids: s, goes } = this
    const o = k * W
    for (let t = 0; t < 3; t++) {
      goes[k * 3 + t] = a[t] - s[o + t] + (b[t] - a[t] - s[o + 3 + t]) / 2
      s[o + t] = a[t]
      s[o + 3 + t] = b[t] - a[t]
    }
    s[o + 6] = 1 / Math.max(1e-9, s[o + 3] ** 2 + s[o + 4] ** 2 + s[o + 5] ** 2)
    s[o + 7] = this.round[k * 2]
    s[o + 8] = this.round[k * 2 + 1] - this.round[k * 2]
  }
  /** How the cloth lies round a point: the way round, the way down, the way out (three columns). */
  private frame(x: Arr, i: number, F: Arr, o: number) {
    const { cols, rows, open } = this
    const [j, c] = [Math.floor(i / cols), i % cols]
    const [l, r] = open ? [Math.max(0, c - 1), Math.min(cols - 1, c + 1)] : [(c + cols - 1) % cols, (c + 1) % cols]
    const [a, b] = [(j * cols + l) * 3, (j * cols + r) * 3]
    const [u, d] = [(Math.max(0, j - 1) * cols + c) * 3, (Math.min(rows, j + 1) * cols + c) * 3]
    const k = open && (c === 0 || c === cols - 1) ? 1 : 0.5
    const m = j === 0 || j === rows ? 1 : 0.5
    for (let t = 0; t < 3; t++) {
      F[o + t] = (x[b + t] - x[a + t]) * k
      F[o + 3 + t] = (x[d + t] - x[u + t]) * m
    }
    const nx = F[o + 1] * F[o + 5] - F[o + 2] * F[o + 4]
    const ny = F[o + 2] * F[o + 3] - F[o] * F[o + 5]
    const nz = F[o] * F[o + 4] - F[o + 1] * F[o + 3]
    const q = Math.sqrt(nx * nx + ny * ny + nz * nz)
    if (q < 1e-7) return false
    F[o + 6] = nx / q
    F[o + 7] = ny / q
    F[o + 8] = nz / q
    return true
  }

  /** The body as it is now: its solids, where the points were told to be, the floor and the seat. Gives back how far the
   *  legs are up (0: upright, all of the cloth goes as told; 1: all of it is left to its weight). */
  private see(s: Skeleton): number {
    const { X, to, bi, bw, n } = this
    const e = s.bones[HIPS].matrixWorld.elements
    this.hips.set(e)
    const size = (this.size = Math.hypot(e[0], e[1], e[2]) || 1)
    const at = (b: number) => {
      const m = s.bones[b].matrixWorld.elements
      return [m[12] / size, m[13] / size, m[14] / size]
    }
    let up = Math.acos(Math.max(-1, Math.min(1, e[5] / size)))
    let mid = 0
    for (const [k, [a, b]] of LIMBS.entries()) {
      const [p, q] = [at(a), at(b)]
      this.put(k, p, q)
      if (k === 0 || k === 2) {
        const v = q.map((w, t) => w - p[t])
        const l = Math.hypot(v[0], v[1], v[2]) || 1
        up = Math.max(up, Math.acos(Math.max(-1, Math.min(1, -v[1] / l))))
        mid += Math.min(1, Math.max(0, 1 + v[1] / l)) / 2
      }
    }
    // (a bent knee stands out of the round of both)
    for (const k of [0, 2]) {
      const [a, b] = [k * W, (k + 1) * W]
      const S = this.solids
      const bent = Math.acos(Math.max(-1, Math.min(1, (S[a + 3] * S[b + 3] + S[a + 4] * S[b + 4] + S[a + 5] * S[b + 5]) * Math.sqrt(S[a + 6] * S[b + 6]))))
      const more = 0.013 * smooth(1.2, 2, bent)
      S[a + 8] += more
      S[b + 7] += more
      S[b + 8] -= more
    }
    // each point where the bones it was cut on take it; the more the legs are up, the more it goes with them all round
    const loose = smooth(0.45, 0.95, up)
    for (let i = 0; i < n; i++) {
      const o = i * 3
      let [x, y, z] = [0, 0, 0]
      for (let k = i * 6; k < i * 6 + 6; k++) {
        const w = bw[k] * (1 - loose)
        if (w <= 0) break
        const m = this.skin(s, bi[k])
        x += w * (m[0] * X[o] + m[4] * X[o + 1] + m[8] * X[o + 2] + m[12])
        y += w * (m[1] * X[o] + m[5] * X[o + 1] + m[9] * X[o + 2] + m[13])
        z += w * (m[2] * X[o] + m[6] * X[o + 1] + m[10] * X[o + 2] + m[14])
      }
      for (const [b, q] of loose ? this.along[i] : []) {
        const m = this.skin(s, b)
        const w = q * loose
        x += w * (m[0] * X[o] + m[4] * X[o + 1] + m[8] * X[o + 2] + m[12])
        y += w * (m[1] * X[o] + m[5] * X[o + 1] + m[9] * X[o + 2] + m[13])
        z += w * (m[2] * X[o] + m[6] * X[o + 1] + m[10] * X[o + 2] + m[14])
      }
      to[o] = x / size
      to[o + 1] = y / size
      to[o + 2] = z / size
    }
    this.ask()
    // the ground is under the feet or under what lies on it
    const h = at(HIPS)
    this.seat = null
    const under = h[1] - this.round[8]
    if (this.on === 'lie') this.floor = under - 0.02
    else {
      this.floor = Math.min(at(LIMBS[1][1])[1], at(LIMBS[3][1])[1]) - 0.075
      if (this.on === 'chair') {
        const [kl, kr] = [at(LIMBS[0][1]), at(LIMBS[2][1])]
        const f = [(kl[0] + kr[0]) / 2 - h[0], (kl[2] + kr[2]) / 2 - h[2]]
        const l = Math.hypot(f[0], f[1]) || 1
        // (it comes up from below as one sits down)
        this.seat = { y: under - 0.035 - 0.6 * (1 - smooth(0.35, 0.8, mid)), x: h[0], z: h[2], fx: f[0] / l, fz: f[1] / l, far: l * 0.82 }
      }
    }
    return loose
  }
  /** How near each point and each piece may come to what is solid: as it was cut, and no more than where it was told to
   *  be keeps itself. So that place can always be had, and nothing is pulled between two askings that cannot both be. */
  private ask() {
    const { to, n, cols, cell, solids: S, side, sideC, near, nearC, nearB, nearBC, cut } = this
    for (let i = cols * HELD; i < n; i++) {
      const [x, y, z] = [to[i * 3], to[i * 3 + 1], to[i * 3 + 2]]
      for (let k = i * K; k < i * K + K; k++) near[k] = Math.min(cut[0][k], GIVE + far(x, y, z, S, (k - i * K) * W))
      if (side[i]) for (let w = i * BS; w < i * BS + BS; w++) nearB[w] = Math.min(cut[2][w], board(x, y, z, S, w - i * BS, side[i]))
    }
    for (let c = 0; c < sideC.length; c++) {
      const [x, y, z] = [0, 1, 2].map((t) => (to[cell[c * 4] + t] + to[cell[c * 4 + 1] + t] + to[cell[c * 4 + 2] + t] + to[cell[c * 4 + 3] + t]) / 4)
      for (let k = c * K; k < c * K + K; k++) nearC[k] = Math.min(cut[1][k], GIVE + far(x, y, z, S, (k - c * K) * W))
      if (sideC[c]) for (let w = c * BS; w < c * BS + BS; w++) nearBC[w] = Math.min(cut[3][w], board(x, y, z, S, w - c * BS, sideC[c]))
    }
  }
  private readonly mats = Array.from({ length: BONES.length }, () => new Matrix4())
  private readonly told = new Uint8Array(BONES.length)
  private skin(s: Skeleton, b: number): ArrayLike<number> {
    if (!this.told[b]) {
      this.told[b] = 1
      this.mats[b].multiplyMatrices(s.bones[b].matrixWorld, s.boneInverses[b])
    }
    return this.mats[b].elements
  }

  /** One small step. `loose` 0 to 1: how much of it is weight; `mu`: how it holds on what it lies on. */
  private tick(h: number, keep: number, loose: number, mu: number, rounds: number, wx: number, wy: number, wz: number, ax: number, ay: number, az: number) {
    const { x, v, p, to, n, cols, A, C, L, pull, push, cell, near, nearC, solids: S } = this
    const top = cols * HELD * 3
    const all = n * 3
    p.set(x)
    for (let i = 0; i < top; i++) x[i] = to[i]
    const g = on('gravity') ? (G / this.size) * loose * much('gravity') : 0
    const stays = much('inertia') ** (h * 60)
    if (stays !== 1) for (let i = 0; i < all; i++) v[i] *= stays
    const blows = much('wind') / this.size
    const [bx, by, bz] = [wx * blows, wy * blows, wz * blows]
    const gusts = bx || by || bz
    // (a heavier cloth goes on through the air where a light one stops: by its weight, and the water in it is weight too)
    const heavy = (this.heavy * (on('wet') ? 1 + SOAKS * this.wet : 1)) / Math.max(1e-9, much('air'))
    const airs = on('air')
    mu *= much('grip')
    const [holds, gives, solid, whole] = [on('length'), on('soft'), on('contact'), on('surface')]
    const told = 120 + (LED - 120) * loose
    // (the air goes with the walk, most of it)
    for (let i = top; i < all; i += 3) {
      let [ux, uy, uz] = [(v[i] - ax) * keep, (v[i + 1] - ay) * keep, (v[i + 2] - az) * keep]
      if (airs && this.frame(p, i / 3, FR, 0)) {
        if (gusts) [ux, uy, uz] = [ux - bx, uy - by, uz - bz]
        const fast = Math.sqrt(ux * ux + uy * uy + uz * uz) * this.size
        const on = ux * FR[6] + uy * FR[7] + uz * FR[8]
        const [k, s] = [sheetKeeps(heavy, fast, h), sheetKeeps(heavy, fast, h, true)]
        ux = ux * s + on * (k - s) * FR[6]
        uy = uy * s + on * (k - s) * FR[7]
        uz = uz * s + on * (k - s) * FR[8]
        if (gusts) [ux, uy, uz] = [ux + bx, uy + by, uz + bz]
      }
      let a = ax + ux + told * (to[i] - x[i]) * h
      let b = ay + uy + (told * (to[i + 1] - x[i + 1]) - g) * h
      let c = az + uz + told * (to[i + 2] - x[i + 2]) * h
      const [ra, rb, rc] = [a - ax, b - ay, c - az]
      const q = ra * ra + rb * rb + rc * rc
      if (q > 9) {
        const f = 3 / Math.sqrt(q)
        a = ax + ra * f
        b = ay + rb * f
        c = az + rc * f
      }
      x[i] += a * h
      x[i + 1] += b * h
      x[i + 2] += c * h
    }
    // (upright nothing hangs far from where it was told to: what does was caught, and goes straight home, through a leg if need be)
    const { lost } = this
    const reach = 0.13 + loose * 0.7
    for (let i = top; i < all; i += 3) {
      const dx = to[i] - x[i]
      const dy = to[i + 1] - x[i + 1]
      const dz = to[i + 2] - x[i + 2]
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz)
      if (l > reach) lost[i / 3] = 1
      else if (l < 0.03 + loose * 0.4) lost[i / 3] = 0
      if (!lost[i / 3]) continue
      const f = Math.min(1, (h * 1.6) / (l || 1))
      x[i] += dx * f
      x[i + 1] += dy * f
      x[i + 2] += dz * f
    }
    const less = (STEP * STEP) / (h * h)
    for (let it = 0; it < rounds; it++) {
      for (let e = 0; e < A.length; e++) {
        const a = A[e]
        const b = C[e]
        const dx = x[b] - x[a]
        const dy = x[b + 1] - x[a + 1]
        const dz = x[b + 2] - x[a + 2]
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
        const q = l - L[e]
        // (pulled, a thread is as long as it was cut; pushed together or bent, it gives and springs back)
        if (q > 0 && pull[e] * (STEP * STEP) < 0.5 ? !holds : !gives) continue
        const w = a < top ? 0 : 1
        const s = q / ((w + 1 + (q > 0 ? pull[e] : push[e]) * less) * l)
        if (w) {
          x[a] += dx * s
          x[a + 1] += dy * s
          x[a + 2] += dz * s
        }
        x[b] -= dx * s
        x[b + 1] -= dy * s
        x[b + 2] -= dz * s
      }
      if (!solid) continue
      if (this.held.length) this.press(whole)
      // (not its corners alone: the middle of a piece of cloth is solid too)
      for (let o = 0; whole && o < cell.length; o += 4) {
        const a = cell[o]
        const b = cell[o + 1]
        const c = cell[o + 2]
        const d = cell[o + 3]
        if (lost[a / 3] || lost[b / 3] || lost[c / 3] || lost[d / 3]) continue
        const mx = (x[a] + x[b] + x[c] + x[d]) / 4
        const my = (x[a + 1] + x[b + 1] + x[c + 1] + x[d + 1]) / 4
        const mz = (x[a + 2] + x[b + 2] + x[c + 2] + x[d + 2]) / 4
        for (let k = 0; k < K; k++) {
          const q = nearC[(o / 4) * K + k] - far(mx, my, mz, S, k * W)
          if (q <= 0) continue
          const free = N[1] < 0 ? 1 - this.sat(mx, my, mz) : 1
          if (free) this.out(o, a < top ? 2 * q * free : q * free)
          break
        }
        const side = this.sideC[o / 4]
        if (!side) continue
        for (let w = 0; w < BS; w++) {
          const q = Math.min(0.03, this.nearBC[(o / 4) * BS + w] - board(mx, my, mz, S, w, side))
          if (q > 0) this.out(o, q)
        }
      }
      for (let i = cols * HELD; i < n; i++) {
        const o = i * 3
        for (let k = 0; k < K && !lost[i]; k++) {
          const q = near[i * K + k] - far(x[o], x[o + 1], x[o + 2], S, k * W)
          if (q <= 0) continue
          const free = N[1] < 0 ? 1 - this.sat(x[o], x[o + 1], x[o + 2]) : 1
          if (free) this.lay(o, q * free, N[0], N[1], N[2], mu, k)
        }
        if (this.side[i] && !lost[i])
          for (let w = 0; w < BS; w++) {
            const q = this.nearB[i * BS + w] - board(x[o], x[o + 1], x[o + 2], S, w, this.side[i])
            if (q > 0) this.lay(o, Math.min(0.03, q), N[0], N[1], N[2], mu, BOARDS[w][0])
          }
        if (this.seat) this.sit(o, mu)
        const f = this.floor + 0.004
        if (x[o + 1] < f) this.lay(o, f - x[o + 1], 0, 1, 0, mu, K + 1)
      }
    }
    for (let i = top; i < all; i++) v[i] = (x[i] - p[i]) / h
    if (!gives) return
    // (bending cloth rubs on itself: of what two ends of a thread go against each other, a little is lost at every step)
    const rub = (RUB * Math.min(1, h / STEP)) / 2
    for (let e = 0; e < A.length; e++) {
      const a = A[e]
      const b = C[e]
      if (a < top) continue
      for (let t = 0; t < 3; t++) {
        const d = (v[b + t] - v[a + t]) * rub
        v[a + t] += d
        v[b + t] -= d
      }
    }
  }
  /** The seat is a solid thing, a box: what is in it goes out by the side it is nearest to. */
  private sit(o: number, mu: number) {
    const s = this.seat!
    const { x } = this
    const [dx, dy, dz] = [x[o] - s.x, s.y + 0.004 - x[o + 1], x[o + 2] - s.z]
    if (dy <= 0 || dy > 0.45) return
    const f = dx * s.fx + dz * s.fz
    const w = dx * s.fz - dz * s.fx
    const [front, back, side] = [s.far - f, f + 0.24, 0.25 - Math.abs(w)]
    if (front <= 0 || back <= 0 || side <= 0) return
    if (dy <= front && dy <= back && dy <= side) this.lay(o, dy, 0, 1, 0, mu, K)
    else if (front <= back && front <= side) this.lay(o, front * EDGE, s.fx, 0, s.fz, mu, K)
    else if (back <= side) this.lay(o, back * EDGE, -s.fx, 0, -s.fz, mu, K)
    else this.lay(o, side * EDGE, s.fz * Math.sign(w), 0, -s.fx * Math.sign(w), mu, K)
  }
  /** How far a place is where a leg is sat on (0 to 1): flesh is flat there, so cloth lies on the seat and no round thigh
   *  pushes it in. Little by little towards the seat's edge, so nothing is pushed at one step and let go at the next. */
  sat(x: number, y: number, z: number): number {
    const s = this.seat
    if (!s || y > s.y + FLAT) return 0
    const [dx, dz] = [x - s.x, z - s.z]
    const f = dx * s.fx + dz * s.fz
    const within = Math.min(s.far - f, f + 0.24, 0.25 - Math.abs(dx * s.fz - dz * s.fx), s.y + FLAT - y)
    return within <= 0 ? 0 : Math.min(1, within / FLAT / 0.5)
  }
  /** Their own arms as they are now, as numbers, each only while it is near the cloth. */
  private rodsNow(s: Skeleton): Arr {
    const { size, x, n } = this
    const out: number[] = []
    const of: number[] = []
    for (const [i, bones] of ARMS.entries()) {
      const M = bones.map((b) => s.bones[b].matrixWorld.elements)
      const at = M.map((m): V3 => [m[12] / size, m[13] / size, m[14] / size])
      let near = false
      for (let k = 0; k < n * 3 && !near; k += 3) for (const p of at) if (Math.abs(x[k] - p[0]) < REACH && Math.abs(x[k + 1] - p[1]) < REACH && Math.abs(x[k + 2] - p[2]) < REACH) near = true
      if (!near) continue
      const [e, w, f] = at
      const [m, v] = [M[2], this.tips[i]]
      const tip = [0, 1, 2].map((t) => f[t] + (m[t] * v[0] + m[4 + t] * v[1] + m[8 + t] * v[2]) / size)
      const ends = [[e.map((q, t) => q + (w[t] - q) * 0.45), w], [w, f], [f, tip]] // prettier-ignore
      for (const [k, [a, b]] of ends.entries()) {
        const [r, wide] = ROUND[k]
        // (a hand's width is its own z, where the thumb is)
        const z = M[Math.max(1, k)]
        out.push(...a, ...b, r * this.hand, z[8] / size, z[9] / size, z[10] / size, wide * this.hand)
        of.push(i)
      }
    }
    this.of = of
    return Float64Array.from(out)
  }
  /** how far whoever moves the arms has each hand off the place it was sent to (the world's metres), and whether it is empty */
  lent: readonly { by: ArrayLike<number>; free: boolean }[] = NOTHING
  /** how much of each hand's weight lies on what is under it */
  private readonly lies = [0, 0]
  /** how far each hand still is from lying there (the world's metres) */
  private readonly down: [V3, V3] = [[0, 0, 0], [0, 0, 0]] // prettier-ignore
  /** how far the wrist, the knuckles and the tips have come down by now: a hand has a weight, and goes there at its own pace */
  private readonly fell = [new Float64Array(9), new Float64Array(9)]
  /** A hand that was sent to what is solid lies there by its weight: it does not stand stiff on the first point that touches,
   *  but turns round it, and then the fingers round their joint, until each rests. So the wrist, the knuckles and the tips are
   *  a chain of three that falls on the legs, with the cloth between: each as long as it is, and as near as its own round lets it. */
  private lie(s: Skeleton, dt: number) {
    const { size } = this
    const first = on('first')
    for (const [i, b] of ARMS.entries()) {
      const to = this.down[i].fill(0)
      const lent = this.lent[i]
      if (!lent?.free || !on('rest')) {
        this.lies[i] = 0
        this.fell[i].fill(0)
        continue
      }
      const [, w, f] = b
      const m = s.bones[f].matrixWorld.elements
      s.bones[w].matrixWorld.decompose(AT, TURN, SCALE)
      const at = [AT.toArray(), [m[12], m[13], m[14]], [0, 1, 2].map((t) => m[12 + t] + m[t] * this.tips[i][0] + m[4 + t] * this.tips[i][1])].map((p): V3 => [p[0] / size, p[1] / size, p[2] / size]) // prettier-ignore
      // (by where it was sent, and not by where it was held off to: else nothing would ever lift it)
      let [sent, under] = [9, 0]
      for (const [k, p] of at.entries()) {
        const d = this.nearest(p[0] - lent.by[0] / size, p[1] - lent.by[1] / size, p[2] - lent.by[2] / size) - RESTS[k] * this.hand
        if (d < sent) [sent, under] = [d, OUT[1]]
      }
      // (its weight goes down: it lies on what is under it, and on no side of a leg)
      const press = Math.min(1, Math.max(0, (SENT - sent) / SENT)) * smooth(0.35, 0.75, under)
      const lies = (this.lies[i] += (press - this.lies[i]) * (this.fresh ? 1 : 1 - Math.exp(-dt / 0.12)))
      if (lies < 0.01) continue
      // ── the chain falls ──
      const long = [0, 1].map((k) => Math.hypot(at[k + 1][0] - at[k][0], at[k + 1][1] - at[k][1], at[k + 1][2] - at[k][2]))
      const falls = at.map((p): V3 => [...p])
      const up: V3[] = at.map(() => [0, 1, 0])
      const e = s.bones[b[0]].matrixWorld.elements
      const arm = [0, 1, 2].map((t) => e[12 + t] / size + (at[0][t] - e[12 + t] / size) * 0.45)
      for (let k = 0; k < 3; k++) {
        if (k === 1) this.leant(at[0], falls[0], arm)
        for (let round = 0; round < 6; round++) {
          const p = falls[k]
          const off = RESTS[k] * this.hand + SKIN + LAID - this.nearest(p[0], p[1], p[2])
          // (that it is not in the leg is another law's: this one only lets it down)
          const by = first ? off : Math.min(0, off)
          for (let t = 0; t < 3; t++) p[t] += (up[k][t] = OUT[t]) * by
          if (!k) continue
          const q = falls[k - 1]
          const l = long[k - 1] / Math.max(1e-6, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))
          for (let t = 0; t < 3; t++) p[t] = q[t] + (p[t] - q[t]) * l
        }
      }
      const pace = this.fresh ? 1 : 1 - Math.exp(-dt / 0.1)
      for (const [k, p] of falls.entries()) for (let t = 0; t < 3; t++) p[t] = at[k][t] + (this.fell[i][k * 3 + t] += (p[t] - at[k][t] - this.fell[i][k * 3 + t]) * pace)
      for (let t = 0; t < 3; t++) to[t] = (falls[0][t] - at[0][t]) * size * lies
      // ── and the bones with it: the palm towards what it lies on ──
      const palm = i ? 1 : -1
      for (const k of [0, 1]) {
        const o = s.bones[b[k + 1]]
        o.matrixWorld.decompose(AT, TURN, SCALE)
        A1.set(...at[k + 1]).sub(B1.set(...at[k]))
        if (k) A1.copy(WAY.set(this.tips[i][0], this.tips[i][1], 0)).applyQuaternion(TURN)
        frameOf(A1.normalize(), B1.set(palm, 0, 0).applyQuaternion(TURN), WAS)
        A1.set(...falls[k + 1])
          .sub(B1.set(...falls[k]))
          .normalize()
        frameOf(A1, B1.set(-up[k][0] - up[k + 1][0], -up[k][1] - up[k + 1][1], -up[k][2] - up[k + 1][2]), NOW)
        GO.identity().slerp(NOW.multiply(WAS.invert()), lies)
        const held = o.parent!.getWorldQuaternion(WAS)
        o.quaternion.copy(held.invert().multiply(GO.multiply(TURN)))
        o.updateMatrixWorld(true)
      }
    }
  }
  /** A wrist that goes down takes the forearm with it, and that may meet the body first: then it goes no further. */
  private leant(from: V3, to: V3, arm: number[]) {
    const room = ROUND[0][0] * this.hand + SKIN + LAID
    const way = [0, 1, 2].map((t) => to[t] - from[t])
    const off = (u: number) => this.nearest(arm[0] + way[0] * 0.45 * u, arm[1] + way[1] * 0.45 * u, arm[2] + way[2] * 0.45 * u)
    const was = off(0)
    let u = 1
    while (u > 0.01 && off(u) < Math.min(room, was)) u -= 0.125
    for (let t = 0; t < 3; t++) to[t] = from[t] + way[t] * Math.max(0, u)
  }
  /** How far a place is from the nearest of the legs and the hips (`OUT`: the way off it). */
  private nearest(x: number, y: number, z: number) {
    let l = 9
    for (let k = 0; k < K; k++) {
      const d = far(x, y, z, this.solids, k * W)
      if (d >= l) continue
      l = d
      OUT.set(N)
    }
    return l
  }
  /** To measure: their own arms and what else presses it, as solids where they are seen now (`RW` numbers each). */
  pressing(s: Skeleton): Arr {
    const now = this.rodsNow(s)
    const out = arr((now.length / TOLD) * RW)
    for (let f = 0, o = 0; f < now.length; f += TOLD, o += RW) {
      for (let t = 0; t < 3; t++) {
        out[o + t] = now[f + t]
        out[o + 3 + t] = now[f + 3 + t] - now[f + t]
        out[o + 9 + t] = now[f + 7 + t]
      }
      out[o + 6] = 1 / Math.max(1e-9, out[o + 3] ** 2 + out[o + 4] ** 2 + out[o + 5] ** 2)
      out[o + 7] = now[f + 6]
      out[o + 12] = now[f + 10]
    }
    return out
  }
  /** The same steps while something presses it. What is hard is settled first, by itself: the hand comes as near to the leg as
   *  the cloth between them lets it, and only then the cloth gives way to both. And no hand goes through cloth at one bound. */
  private pressed(now: Arr, steps: number, keep: number, loose: number, wx: number, wy: number, wz: number, ax: number, ay: number, az: number) {
    const { size, of } = this
    const many = now.length / TOLD
    if (this.sent.length !== now.length) this.sent = now.slice()
    const was = this.sent
    let way = 0
    for (let j = 0; j < now.length; j += TOLD) for (const e of [j, j + 3]) way = Math.max(way, Math.hypot(now[e] - was[e], now[e + 1] - was[e + 1], now[e + 2] - was[e + 2]))
    const n = on('steps') ? partsOf(way / Math.max(1, steps), SLICE) : 1
    const h = this.held.length === many * RW ? this.held : (this.held = arr(many * RW))
    const first = on('first')
    for (let i = 1; i <= steps * n; i++) {
      const u = i / (steps * n)
      for (let j = 0; j < many; j++) {
        const o = j * RW
        const f = j * TOLD
        for (let t = 0; t < 3; t++) {
          h[o + t] = was[f + t] + (now[f + t] - was[f + t]) * u
          h[o + 3 + t] = was[f + 3 + t] + (now[f + 3 + t] - was[f + 3 + t]) * u - h[o + t]
          h[o + 9 + t] = now[f + 7 + t]
        }
        h[o + 6] = 1 / Math.max(1e-9, h[o + 3] ** 2 + h[o + 4] ** 2 + h[o + 5] ** 2)
        h[o + 7] = now[f + 6]
        h[o + 12] = now[f + 10]
      }
      if (first) this.hardOut()
      if (i === 1) this.flatten()
      this.tick(STEP / n, keep ** (1 / n), loose, 0.4, 2, wx, wy, wz, ax, ay, az)
    }
    this.sent = now
    for (const q of this.off) q.fill(0)
    for (let j = 0; j < many; j++) {
      const q = this.off[of[j]]
      for (let t = 0; t < 3; t++) q[t] = (h[j * RW + t] - now[j * TOLD + t]) * size + this.down[of[j]][t]
    }
  }
  /** A rod moved, and with it all that is of one piece with it. */
  private shove(j: number, by: number) {
    const { held: h, of } = this
    const [x, y, z] = N
    for (let k = 0; k < of.length; k++) {
      if (of[k] !== of[j]) continue
      h[k * RW] += x * by
      h[k * RW + 1] += y * by
      h[k * RW + 2] += z * by
    }
  }
  /** Under a hand the folds are pressed flat: there the cloth asks for no more room than it has. Further off little by little
   *  more, or a fold at the edge of it would be let up, come under the hand, be pressed flat and fall out of it again, for ever. */
  private flatten() {
    const { x, cell, near, nearC, nearB, nearBC, held: h } = this
    for (let j = 0; j < h.length; j += RW) {
      for (let i = 0; i < this.n; i++) {
        const room = SKIN + Math.max(0, off(x[i * 3], x[i * 3 + 1], x[i * 3 + 2], h, j) - REACH * 0.75)
        for (let k = i * K; k < i * K + K; k++) near[k] = Math.min(near[k], room)
        for (let w = i * BS; w < i * BS + BS; w++) nearB[w] = Math.min(nearB[w], room)
      }
      for (let c = 0; c < cell.length / 4; c++) {
        const [a, b, d, e] = [cell[c * 4], cell[c * 4 + 1], cell[c * 4 + 2], cell[c * 4 + 3]]
        const room = SKIN + Math.max(0, off((x[a] + x[b] + x[d] + x[e]) / 4, (x[a + 1] + x[b + 1] + x[d + 1] + x[e + 1]) / 4, (x[a + 2] + x[b + 2] + x[d + 2] + x[e + 2]) / 4, h, j) - REACH * 0.75)
        for (let k = c * K; k < c * K + K; k++) nearC[k] = Math.min(nearC[k], room)
        for (let w = c * BS; w < c * BS + BS; w++) nearBC[w] = Math.min(nearBC[w], room)
      }
    }
  }
  /** How far a place is from the nearest of the legs and the hips (to measure). */
  clear(x: number, y: number, z: number) {
    let l = 9
    for (let k = 0; k < K; k++) l = Math.min(l, far(x, y, z, this.solids, k * W))
    return l
  }
  /** What is hard held off the legs by the cloth's own thickness, all of a hand as one. */
  private hardOut() {
    const { held: h, solids: S } = this
    for (let r = 0; r < 3; r++)
      for (let o = 0; o < h.length; o += RW)
        for (let e = 0; e <= 1; e += 0.5)
          for (let w = h[o + 12] ? -1 : 0; w <= 1; w += 2)
            for (let k = 0; k < K; k++) {
              const s = w * h[o + 12]
              const q = h[o + 7] + SKIN + THIN + FOLD - far(h[o] + h[o + 3] * e + h[o + 9] * s, h[o + 1] + h[o + 4] * e + h[o + 10] * s, h[o + 2] + h[o + 5] * e + h[o + 11] * s, S, k * W)
              if (q > 0) this.shove(o / RW, q)
            }
  }
  /** Cloth out of what presses it, wherever on a piece that is (`whole`; else its corners alone), and there out of the leg. */
  private press(whole: boolean) {
    const { x, cell, held: h, solids: S } = this
    const top = this.cols * HELD * 3
    const g = whole ? FINE : 1
    for (let o = 0; o < cell.length; o += 4) {
      const [a, b, c, d] = [cell[o], cell[o + 1], cell[o + 2], cell[o + 3]]
      const [qx, qy, qz] = [(x[a] + x[b] + x[c] + x[d]) / 4, (x[a + 1] + x[b + 1] + x[c + 1] + x[d + 1]) / 4, (x[a + 2] + x[b + 2] + x[c + 2] + x[d + 2]) / 4]
      // (no part of a piece is further from its middle than its corners are)
      let wide = 0
      for (let i = o; i < o + 4; i++) wide = Math.max(wide, Math.hypot(x[cell[i]] - qx, x[cell[i] + 1] - qy, x[cell[i] + 2] - qz))
      for (let j = 0; j < h.length; j += RW) {
        if (off(qx, qy, qz, h, j) > wide + THIN + FOLD) continue
        for (let u = 0; u <= g; u++)
          for (let v = 0; v <= g; v++) {
            const [s, t] = [u / g, v / g]
            const [wa, wb, wc, wd] = [a < top ? 0 : (1 - s) * (1 - t), b < top ? 0 : s * (1 - t), (1 - s) * t, s * t]
            const all = wa * wa + wb * wb + wc * wc + wd * wd
            const [ka, kb] = [(1 - s) * (1 - t), s * (1 - t)]
            const at = (e: number) => ka * x[a + e] + kb * x[b + e] + wc * x[c + e] + wd * x[d + e]
            const go = (e: number, by: number) => {
              x[a + e] += (by * wa) / all
              x[b + e] += (by * wb) / all
              x[c + e] += (by * wc) / all
              x[d + e] += (by * wd) / all
            }
            const deep = THIN - off(at(0), at(1), at(2), h, j)
            if (deep > 0) {
              const [nx, ny, nz] = N
              if (all < 0.05) {
                // (cloth that is held, at the waist, gives no way: there it is the hand that stops)
                this.shove(j / RW, -deep)
                continue
              }
              go(0, nx * deep)
              go(1, ny * deep)
              go(2, nz * deep)
            }
            if (!whole || all < 0.05) continue
            for (let k = 0; k < 4; k++) {
              const e = SKIN - far(at(0), at(1), at(2), S, k * W)
              if (e > 0) for (let i = 0; i < 3; i++) go(i, N[i] * e)
            }
          }
      }
    }
  }
  /** What each solid went since the last frame, as it is in one of so many steps. */
  private carry(steps: number, ax: number, ay: number, az: number) {
    const { goes, size } = this
    goes.set([ax / size, ay / size, az / size, 0, 0, 0], K * 3)
    const k = 1 / Math.max(1, steps)
    for (let t = 0; t < goes.length; t++) goes[t] *= k
  }
  /** A piece of it out of what is solid by its middle, its corners alike (at the waist they are held). */
  private out(o: number, q: number) {
    const { x, cell } = this
    const top = this.cols * HELD * 3
    for (let i = o; i < o + 4; i++) if (cell[i] >= top) for (let t = 0; t < 3; t++) x[cell[i] + t] += q * N[t]
  }
  /** Out of what is solid, and held there by as much as it presses: it goes along with what it lies on (not stopped where it was). */
  private lay(o: number, q: number, nx: number, ny: number, nz: number, mu: number, on: number) {
    const w = on * 3
    const { x, p, goes } = this
    // (what is stopped is stopped, and not thrown: only as much of the way out as it came in by is a speed)
    const more = q - Math.max(0, (p[o] + goes[w] - x[o]) * nx + (p[o + 1] + goes[w + 1] - x[o + 1]) * ny + (p[o + 2] + goes[w + 2] - x[o + 2]) * nz)
    if (more > 0) {
      p[o] += more * nx
      p[o + 1] += more * ny
      p[o + 2] += more * nz
    }
    x[o] += q * nx
    x[o + 1] += q * ny
    x[o + 2] += q * nz
    let [tx, ty, tz] = [x[o] - p[o] - goes[w], x[o + 1] - p[o + 1] - goes[w + 1], x[o + 2] - p[o + 2] - goes[w + 2]]
    const d = tx * nx + ty * ny + tz * nz
    tx -= d * nx
    ty -= d * ny
    tz -= d * nz
    const l = Math.sqrt(tx * tx + ty * ty + tz * tz)
    const f = l > 1e-9 ? Math.min(1, (mu * q) / l) : 0
    x[o] -= tx * f
    x[o + 1] -= ty * f
    x[o + 2] -= tz * f
  }
  /** At once as it will come to lie: from where the legs take it, falling and giving way until it agrees with itself. */
  private settle(loose: number, s: Skeleton) {
    this.x.set(this.to)
    this.v.fill(0)
    this.held = NO_ROD
    for (let k = 0; k < 40; k++) this.tick(1 / 60, 0.8, loose, 0.1, 3, 0, 0, 0, 0, 0, 0)
    // (and then whatever lies on it is brought there, from outside)
    const now = this.rodsNow(s)
    this.sent = now.slice()
    for (let j = 0; j < now.length; j += TOLD) {
      const k = this.of[j / TOLD]
      if (k !== this.of[j / TOLD - 1]) this.outward(now, j, k)
      for (const e of [j, j + 3]) for (let t = 0; t < 3; t++) this.sent[e + t] += OUT[t] * ABOVE
    }
    if (now.length) this.pressed(now, 50, 0.9, loose, 0, 0, 0, 0, 0, 0)
    this.v.fill(0)
  }
  /** The way from the legs to one hand's middle (`OUT`). */
  private outward(now: Arr, j: number, k: number) {
    let [x, y, z, n] = [0, 0, 0, 0]
    for (let q = j; q < now.length && this.of[q / TOLD] === k; q += TOLD, n++) [x, y, z] = [x + now[q + 3], y + now[q + 4], z + now[q + 5]]
    let least = 9
    for (let w = 0; w < K; w++) {
      const d = far(x / n, y / n, z / n, this.solids, w * W)
      if (d < least) {
        least = d
        OUT.set(N)
      }
    }
  }
  /** Laid anew at the next step (after a jump, another place). */
  reset() {
    this.fresh = true
  }
  /** Whether the body has moved since it was last reckoned, by more than anyone sees. */
  private moved(s: Skeleton): boolean {
    let far = false
    for (const [k, b] of MOVES.entries()) {
      const e = s.bones[b].matrixWorld.elements
      for (let t = 0; t < 15 && !far; t++) if (Math.abs(e[t] - this.was[k * 16 + t]) > (t > 11 ? 0.002 : 0.009)) far = true
    }
    if (far) for (const [k, b] of MOVES.entries()) this.was.set(s.bones[b].matrixWorld.elements, k * 16)
    return far
  }
  /** One frame, after the pose and its matrices. `near` false: seen from afar, only where it lies and not how it goes. */
  step(s: Skeleton, dt: number, near = true, wx = 0, wy = 0, wz = 0) {
    this.told.fill(0)
    const e = s.bones[HIPS].matrixWorld.elements
    const [ax, ay, az] = [e[12] - this.hips[12], e[13] - this.hips[13], e[14] - this.hips[14]]
    // (faster than anyone moves: put there)
    const jump = Math.hypot(ax, ay, az) > 0.05 + 6 * dt || dt > 0.25
    const moved = this.moved(s)
    this.still = moved || wx || wy || wz ? 0 : this.still + dt
    // (at rest it sleeps)
    if (!this.fresh && !jump && this.still > 0.8) return this.lie(s, dt)
    // (a wind takes it off the way it was told to hang: then it has its weight against it, and the body under it)
    this.blown = near && (wx || wy || wz) && on('wind') ? Math.min(1, this.blown + 3 * dt) : Math.max(0, this.blown - 2 * dt)
    const loose = Math.max(this.see(s), this.blown)
    this.lie(s, dt)
    if (this.fresh || jump) {
      this.goes.fill(0)
      this.settle(loose, s)
      this.fresh = false
      this.left = 0
    } else if (!near) {
      for (const q of this.off) q.fill(0)
      if (moved && loose < 0.02) {
        this.x.set(this.to)
        this.v.fill(0)
      } else if (dt > 0) {
        const k = 1 / (dt * this.size)
        this.carry(1, ax, ay, az)
        this.tick(Math.min(1 / 30, dt), 0.9, loose, 0.1, 1, 0, 0, 0, ax * k, ay * k, az * k)
      }
    } else {
      const k = dt > 1e-5 ? LAG / (dt * this.size) : 0
      this.left = Math.min(0.1, this.left + Math.max(0, dt))
      const steps = Math.floor(this.left / STEP + 1e-6)
      this.left -= steps * STEP
      const keep = Math.exp(-RUBS * STEP)
      this.carry(steps, ax, ay, az)
      const now = this.rodsNow(s)
      if (now.length) this.pressed(now, steps, keep, loose, wx, wy, wz, ax * k, ay * k, az * k)
      else {
        this.sent = this.held = NO_ROD
        for (const q of this.off) q.fill(0)
        for (let i = 0; i < steps; i++) this.tick(STEP, keep, loose, 0.4, 1, wx, wy, wz, ax * k, ay * k, az * k)
      }
      // (between two steps the waist is still on the body)
      if (!steps) for (let i = 0; i < this.cols * HELD * 3; i++) this.x[i] = this.to[i]
    }
    this.write(s, loose)
  }
  /** Someone drew them without a step: it is where the body is all the same. */
  follow(s: Skeleton) {
    const e = s.bones[HIPS].matrixWorld.elements
    if (!this.fresh) {
      let same = true
      for (let t = 0; t < 15 && same; t++) same = Math.abs(e[t] - this.hips[t]) < (t > 11 ? 0.004 : 0.02)
      if (same) return
    }
    this.step(s, 0)
  }
  private readonly F = arr(9)
  private write(s: Skeleton, loose: number) {
    const { x, X, n, cols, F, back: b, size, bones, bi, bw } = this
    for (let i = 0; i < n; i++) {
      const e = bones[i].matrixWorld.elements
      const o = i * 3
      if (i < cols * HELD) {
        // (round the hips: as the body goes)
        e.fill(0)
        for (let k = i * 6; k < i * 6 + 6 && bw[k] > 0; k++) {
          const m = this.skin(s, bi[k])
          for (let t = 0; t < 16; t++) e[t] += m[t] * bw[k] * (1 - loose)
        }
        if (loose)
          for (const [b, q] of this.along[i]) {
            const m = this.skin(s, b)
            for (let t = 0; t < 16; t++) e[t] += m[t] * q * loose
          }
        continue
      }
      if (this.frame(x, i, F, 0)) {
        const q = i * 9
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) e[c * 4 + r] = (F[r] * b[q + c] + F[3 + r] * b[q + 3 + c] + F[6 + r] * b[q + 6 + c]) * size
      }
      for (let r = 0; r < 3; r++) e[12 + r] = x[o + r] * size - (e[r] * X[o] + e[4 + r] * X[o + 1] + e[8 + r] * X[o + 2])
      e[3] = e[7] = e[11] = 0
      e[15] = 1
    }
  }
  /** For a test: the longest any thread is of what it was cut, and the deepest any point is in a leg (metres). */
  look() {
    const { A, C, L, pull, x, n, cols } = this
    const near = this.cut[0]
    let [long, deep] = [0, 0]
    for (let e = 0; e < A.length; e++) if (pull[e] < 1) long = Math.max(long, Math.hypot(x[A[e]] - x[C[e]], x[A[e] + 1] - x[C[e] + 1], x[A[e] + 2] - x[C[e] + 2]) / L[e])
    for (let i = cols * HELD; i < n; i++)
      for (let k = 0; k < K; k++) {
        const q = Math.min(0, near[i * K + k]) - far(x[i * 3], x[i * 3 + 1], x[i * 3 + 2], this.solids, k * W)
        deep = Math.max(deep, N[1] < 0 ? q * (1 - this.sat(x[i * 3], x[i * 3 + 1], x[i * 3 + 2])) : q)
      }
    return { long, deep }
  }
}

/** How round the legs and the hips are, with what is worn on them: at both ends of each solid. */
function roundsOf(h: Hung): number[] {
  const { legs, joints } = h
  const s = arr(W)
  const out: number[] = []
  const most = (a: number[], q: number, none: number) => (a.length > 5 ? a.sort((x, y) => x - y)[Math.floor(a.length * q)] : none)
  for (const [k, [a, b]] of LIMBS.entries()) {
    const [p, q] = [joints[BONES[a]], joints[BONES[b]]]
    for (let t = 0; t < 3; t++) [s[t], s[3 + t]] = [p[t], q[t] - p[t]]
    s[6] = 1 / (s[3] ** 2 + s[4] ** 2 + s[5] ** 2)
    const [up, low]: number[][] = [[], []]
    for (let v = 0; v < legs.length; v += 3) {
      if (k < 4 && legs[v] * p[0] <= 0) continue
      const t = ((legs[v] - s[0]) * s[3] + (legs[v + 1] - s[1]) * s[4] + (legs[v + 2] - s[2]) * s[5]) * s[6]
      if (k === 4 ? Math.abs(legs[v + 1] - p[1]) > 0.05 : t < 0.15 || t > 1) continue
      const d = far(legs[v], legs[v + 1], legs[v + 2], s, 0)
      if (k === 4 || t < 0.45) up.push(d)
      else if (t > 0.75) low.push(d)
    }
    const [r0, r1] = [most(up, k === 4 ? 0.6 : 0.92, [0.083, 0.055, 0.083, 0.055, 0.105][k]), k === 4 ? 0 : most(low, 0.85, [0.058, 0.04][k % 2])]
    // (measured a third of the way down: at its very top it is rounder by as much)
    out.push(k === 4 ? r0 : r0 + (r0 - r1) * 0.4, k === 4 ? r0 : r1)
  }
  return out
}
