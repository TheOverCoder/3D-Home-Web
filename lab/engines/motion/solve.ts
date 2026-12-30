import { ARM_OUT } from '../../people/bones'
import { ARM, B, LEG, N, RING_AT, UP, type Figure, type Mannequin, type Side } from './figure'
import { arr, clamp, mix, qAngle, qBody, qCopy, qExp, qInvMul, qLog, qMul, qPair, qSet, qTurn, smooth, TAU, vBack, vTurn, wrap, type Arr } from './math'
import { IN, type Pose } from './pose'

// From words to joints: the trunk by its turns, the hands and the feet to their places by two-bone reach, every joint
// within what a person's can do, and no arm through the body. All in "hanging" axes, where a body stands straight with its
// arms down and every bone's axes are the room's; what the real skeleton holds its arms like comes in only at the end.

const [HIPS, SPINE, CHEST, NECK, HEAD] = [B.hips, B.spine, B.chest, B.neck, B.head]
/** What joints can do (radians). */
export const LIMITS = {
  elbow: 2.5,
  knee: 2.62,
  wrist: 1.25,
  /** the forearm's turn, either way */ twist: 1.6,
  ankle: 1.35,
  headYaw: 1.35,
  fingers: 1.9,
}
const V = arr(51)
const Q = arr(32)

export class Solver {
  /** each bone over its parent, and in the person's own room; where each joint is */
  c = arr(N * 4)
  g = arr(N * 4)
  p = arr(N * 3)
  /** the hips from where they are at rest */
  hip = arr(3)
  /** a place given from outside for `spot`, for each hand */
  spot = arr(6)
  /** how high the ground is under each foot */
  over = arr(2)
  /** where each hand's palm came to be */
  palm = arr(6)
  /** how far each forearm was turned the last time */
  turned = arr(2)
  /** how much each hand is held to its place (0: the arm goes by its joints) */
  held = arr(2)
  constructor(readonly f: Figure) {
    for (let i = 0; i < N; i++) {
      this.c[i * 4 + 3] = 1
      this.g[i * 4 + 3] = 1
    }
  }

  /** The hips and all the back's joints, from a pose; `lean` and `bow` are the person's own way of standing over it. */
  trunk(p: Pose, lean = 0, bow = 0) {
    const { c, f } = this
    this.hip[0] = p.hx * f.k
    this.hip[1] = p.hy * f.k
    this.hip[2] = p.hz * f.k
    qBody(c, HIPS * 4, p.px, p.py, p.pz)
    qBody(c, SPINE * 4, p.bx * 0.5 + lean * 0.45, p.by * 0.45, p.bz * 0.5)
    qBody(c, CHEST * 4, p.bx * 0.5 + lean * 0.55, p.by * 0.55, p.bz * 0.5)
    qBody(c, NECK * 4, p.nx * 0.4 + bow * 0.6, p.ny * 0.4, p.nz * 0.45)
    qBody(c, HEAD * 4, p.nx * 0.6 + bow * 0.4, p.ny * 0.6, p.nz * 0.55)
    this.stand()
  }
  /** Where the trunk's joints are, from their turns. */
  stand() {
    const { p, f } = this
    p[HIPS * 3] = f.off[HIPS * 3] + this.hip[0]
    p[HIPS * 3 + 1] = f.off[HIPS * 3 + 1] + this.hip[1]
    p[HIPS * 3 + 2] = f.off[HIPS * 3 + 2] + this.hip[2]
    qCopy(this.g, HIPS * 4, this.c, HIPS * 4)
    this.down(SPINE)
    this.down(CHEST)
    this.down(NECK)
    this.down(HEAD)
  }
  /** One bone from its parent. */
  down(b: number) {
    this.at(b)
    qMul(this.g, b * 4, this.g, UP[b] * 4, this.c, b * 4)
  }
  at(b: number) {
    const { g, p, f } = this
    const u = UP[b]
    vTurn(V, 0, g, u * 4, f.off[b * 3], f.off[b * 3 + 1], f.off[b * 3 + 2])
    p[b * 3] = p[u * 3] + V[0]
    p[b * 3 + 1] = p[u * 3 + 1] + V[1]
    p[b * 3 + 2] = p[u * 3 + 2] + V[2]
  }

  // ── the arms ──

  arms(p: Pose) {
    // (a hand measured from the other one comes after it)
    if (p.Lw && (p.Ls === IN.other || p.Ls2 === IN.other)) {
      this.arm(p, 1)
      this.arm(p, 0)
    } else {
      this.arm(p, 0)
      this.arm(p, 1)
    }
  }
  /** One arm: by its joints, by its hand's place, or between the two. */
  arm(p: Pose, s: Side) {
    const { c } = this
    const [a, e, w, n] = ARM[s]
    const k = s ? -1 : 1
    const L = s === 0
    const by = clamp(L ? p.Lw : p.Rw)
    this.held[s] = by
    // by the joints
    this.swing(a, k, L ? p.Lfw : p.Rfw, L ? p.Lout : p.Rout, L ? p.Ltw : p.Rtw)
    const bend = clamp(L ? p.Lel : p.Rel, 0, LIMITS.elbow)
    const flex = L ? p.Lwf : p.Rwf
    const tip = L ? p.Lws : p.Rws
    const turn = clamp(L ? p.Lwt : p.Rwt, -LIMITS.twist, LIMITS.twist)
    this.fore(s, bend, turn, flex, tip)
    qSet(c, n * 4, 0, 0, 0, 1)
    qTurn(c, n * 4, 2, -k * clamp(L ? p.Lfi : p.Rfi, -0.2, LIMITS.fingers))
    this.down(a)
    this.down(e)
    this.down(w)
    const grip = L ? p.Ltip : p.Rtip
    this.contact(s, grip, 48)
    // (where a thing's mouth is depends on how the hand is turned, and that on where it is: a few rounds agree)
    const own = (space: number) => space === IN.lips || space === IN.tray
    const lips = own(L ? p.Ls : p.Rs) || (own(L ? p.Ls2 : p.Rs2) && (L ? p.Lk : p.Rk) > 0)
    for (let round = by > 0.001 ? (lips ? 4 : 1) : 0; round; round--) {
      this.place(p, s, 24)
      if (by < 0.999) {
        // (on the way to its place: from where the joints alone would have it)
        for (let i = 0; i < 3; i++) V[27 + i] = V[48 + i]
        const arc = 0.9 * by * (1 - by) * Math.min(0.4, Math.hypot(V[24] - V[27], V[25] - V[28], V[26] - V[29]))
        for (let i = 0; i < 3; i++) V[24 + i] = mix(V[27 + i], V[24 + i], by)
        // (and round, not through the armpit)
        vTurn(V, 33, this.g, CHEST * 4, k * 0.5 * arc, 0, arc)
        for (let i = 0; i < 3; i++) V[24 + i] += V[33 + i]
      }
      const dk = (L ? p.Ldw : p.Rdw) > 0.001 ? (L ? p.Ldk : p.Rdk) : 0
      this.reach(s, 24, grip, L ? p.Lsw : p.Rsw, dk, L ? p.Ldx : p.Rdx, L ? p.Ldy : p.Rdy, L ? p.Ldz : p.Rdz, L ? p.Ldw : p.Rdw, turn, flex, tip)
    }
    this.down(n)
    this.contact(s, 1, 0)
    this.palm.set(V.subarray(0, 3), s * 3)
  }
  private swing(a: number, k: number, fw: number, out: number, tw: number) {
    qSet(this.c, a * 4, 0, 0, 0, 1)
    qTurn(this.c, a * 4, 0, -fw)
    qTurn(this.c, a * 4, 2, out * k)
    qTurn(this.c, a * 4, 1, tw * k)
  }
  /** The elbow's bend, and the forearm's turn shared between the elbow and the wrist, so a sleeve does not wring. */
  private fore(s: Side, bend: number, turn: number, flex: number, tip: number) {
    const [, e, w] = ARM[s]
    const k = s ? -1 : 1
    qSet(this.c, e * 4, 0, 0, 0, 1)
    qTurn(this.c, e * 4, 0, -bend)
    this.about(s, -turn * k * 0.45)
    qMul(this.c, e * 4, this.c, e * 4, Q, 0)
    qSet(this.c, w * 4, 0, 0, 0, 1)
    qTurn(this.c, w * 4, 1, -turn * k * 0.55)
    qTurn(this.c, w * 4, 2, -flex * k)
    qTurn(this.c, w * 4, 0, -tip)
  }
  /** a turn about the forearm's own line, into Q 0 */
  private about(s: Side, by: number) {
    const w = ARM[s][2]
    const { off } = this.f
    const l = -this.f.arms[s][1]
    qExp(Q, 0, (off[w * 3] / l) * by, (off[w * 3 + 1] / l) * by, (off[w * 3 + 2] / l) * by)
  }
  /** From the wrist to the place on the hand that touches (`tip`: 0 the wrist, 1 the palm, 2 the finger tips), its own axes. */
  fist: [{ along: number; out: number } | null, { along: number; out: number } | null] = [null, null]
  private touch(s: Side, tip: number, o: number) {
    // (the middle of a closed hand is where hold.ts has it)
    const h = this.f.hand
    const t = Math.min(tip, 1)
    const on = Math.max(0, tip - 1)
    // (round a thing, where its middle then is: ./hands.ts `closed`)
    const [out, along] = this.fist[s] ? [this.fist[s]!.out, this.fist[s]!.along] : [0.021 * h, 0.074 * h]
    V[o] = (s ? 1 : -1) * (out * t - h * 0.012 * on)
    V[o + 1] = -(along * t + h * 0.088 * on)
    V[o + 2] = 0.004 * t
  }
  /** Where that place of the hand is now, into V at `o`. */
  private contact(s: Side, tip: number, o: number) {
    const w = ARM[s][2]
    this.touch(s, tip, 6)
    vTurn(V, 6, this.g, w * 4, V[6], V[7], V[8])
    for (let i = 0; i < 3; i++) V[o + i] = this.p[w * 3 + i] + V[6 + i]
  }
  /** Where a pose wants a hand, in the person's room, into V at `o`. */
  place(p: Pose, s: Side, o: number) {
    const L = s === 0
    this.spotOf(s, L ? p.Ls : p.Rs, L ? p.Lx : p.Rx, L ? p.Ly : p.Ry, L ? p.Lz : p.Rz, o)
    const k = L ? p.Lk : p.Rk
    if (k > 0) {
      this.spotOf(s, L ? p.Ls2 : p.Rs2, L ? p.Lx2 : p.Rx2, L ? p.Ly2 : p.Ry2, L ? p.Lz2 : p.Rz2, 30)
      for (let i = 0; i < 3; i++) V[o + i] = mix(V[o + i], V[30 + i], k)
      // (between two places the hand goes round, a little out from the body)
      const arc = 0.22 * k * (1 - k) * Math.min(1, 3 * Math.hypot(V[30] - V[o], V[31] - V[o + 1], V[32] - V[o + 2]))
      vTurn(V, 33, this.g, CHEST * 4, (s ? -1 : 1) * 0.3 * arc, 0, arc)
      for (let i = 0; i < 3; i++) V[o + i] += V[33 + i]
    }
  }
  /** From the palm to the mouth point of what that hand has, as the hand is turned at `g` `at`, into `to` at `o` (none: it
   *  has nothing that goes to a mouth). The mover sets it. */
  /** in each hand's own axes, which way what it has goes into a mouth (none: as the thumb looks) */
  readonly into = arr(6)
  toLips: ((s: Side, g: Arr, at: number, to: Arr, o: number, burns?: boolean) => void) | null = null
  /** where the piece they go to has its top, in the person's own room (the middle of a tray), or from the head's joint, in
   *  its axes (the end of what is in the lips) */
  readonly tray = arr(3)
  trayOnHead = false
  spotOf(s: Side, space: number, x: number, y: number, z: number, o: number) {
    const { f, g, p } = this
    const k = s ? -1 : 1
    if (space === IN.chest) {
      vTurn(V, o, g, CHEST * 4, x * k * f.arm, y * f.arm, z * f.arm)
      this.at(ARM[s][0])
      for (let i = 0; i < 3; i++) V[o + i] += p[ARM[s][0] * 3 + i]
    } else if (space === IN.head) {
      vTurn(V, o, g, HEAD * 4, x * k * f.head, y * f.head, z * f.head)
      for (let i = 0; i < 3; i++) V[o + i] += p[HEAD * 3 + i]
    } else if (space === IN.lips) {
      const [lx, ly, lz] = f.lips
      vTurn(V, o, g, HEAD * 4, lx + x * k * f.head, ly + y * f.head, lz + z * f.head)
      // (an empty hand stays a hand's breadth before them)
      V[36] = V[37] = 0
      V[38] = -0.07
      this.toLips?.(s, g, ARM[s][2] * 4, V, 36)
      for (let i = 0; i < 3; i++) V[o + i] += p[HEAD * 3 + i] - V[36 + i]
    } else if (space === IN.tray) {
      V[36] = V[37] = V[38] = 0
      this.toLips?.(s, g, ARM[s][2] * 4, V, 36, true)
      const { tray } = this
      if (this.trayOnHead) {
        vTurn(V, 30, g, HEAD * 4, tray[0], tray[1], tray[2])
        for (let i = 0; i < 3; i++) V[30 + i] += p[HEAD * 3 + i]
      } else for (let i = 0; i < 3; i++) V[30 + i] = tray[i]
      V[o] = V[30] + x * k * f.k - V[36]
      V[o + 1] = V[31] + y * f.k - V[37]
      V[o + 2] = V[32] + z * f.k - V[38]
    } else if (space === IN.body) {
      this.ring(y)
      const [sn, cs] = [Math.sin(x), Math.cos(x)]
      const far = 1 / Math.hypot(sn / V[45], cs / (cs > 0 ? V[46] : V[47])) + z
      this.bent(k * sn * far, y, cs * far, o)
    } else if (space === IN.thigh) {
      const [t, kn] = LEG[s]
      for (let i = 0; i < 3; i++) V[o + i] = mix(p[t * 3 + i], p[kn * 3 + i], y)
      vTurn(V, 36, g, t * 4, k * x, 0, z + mix(0.085, 0.062, y))
      for (let i = 0; i < 3; i++) V[o + i] += V[36 + i]
    } else if (space === IN.other) {
      vTurn(V, 36, g, CHEST * 4, x * k * f.k, y * f.k, z * f.k)
      for (let i = 0; i < 3; i++) V[o + i] = this.palm[(1 - s) * 3 + i] + V[36 + i]
    } else if (space === IN.spot) {
      V[o] = this.spot[s * 3] + x * k * f.k
      V[o + 1] = this.spot[s * 3 + 1] + y * f.k
      V[o + 2] = this.spot[s * 3 + 2] + z * f.k
    } else {
      V[o] = x * k * f.k
      V[o + 1] = y * f.k
      V[o + 2] = z * f.k
    }
  }
  /** the working numbers at `o`, for a test */
  probe = (o: number) => V.slice(o, o + 3)
  /** The trunk's half width, front and back at a height, into V 45. */
  private ring(h: number) {
    const r = this.f.rings
    let i = 0
    while (i < RING_AT.length - 2 && RING_AT[i + 1] < h) i++
    const t = clamp((h - RING_AT[i]) / (RING_AT[i + 1] - RING_AT[i]))
    for (let a = 0; a < 3; a++) V[45 + a] = mix(r[i * 3 + a], r[i * 3 + 3 + a], t)
  }
  /** A place given by the straight trunk (x, how high, z), where the bent one has it. */
  private bent(x: number, h: number, z: number, o: number) {
    const { f } = this
    const y = f.hip + h * (f.shoulder - f.hip)
    const low = 1 - smooth(0.12, 0.45, h)
    const up = smooth(0.4, 0.75, h)
    V[o] = V[o + 1] = V[o + 2] = 0
    this.rest(HIPS, 39)
    this.add(HIPS, x - V[39], y - V[40], z - V[41], low, o)
    this.rest(SPINE, 39)
    this.add(SPINE, x - V[39], y - V[40], z - V[41], 1 - low - up, o)
    this.rest(CHEST, 39)
    this.add(CHEST, x - V[39], y - V[40], z - V[41], up, o)
  }
  private add(b: number, x: number, y: number, z: number, w: number, o: number) {
    if (w <= 0) return
    vTurn(V, 42, this.g, b * 4, x, y, z)
    for (let i = 0; i < 3; i++) V[o + i] += (this.p[b * 3 + i] + V[42 + i]) * w
  }
  /** where a trunk's joint is on the straight body */
  private rest(b: number, o: number) {
    V[o] = V[o + 1] = V[o + 2] = 0
    for (let j = b; j >= 0; j = UP[j]) for (let i = 0; i < 3; i++) V[o + i] += this.f.off[j * 3 + i]
  }

  /** The arm bent so that the hand's `tip` is at V[t], turned as asked. */
  private reach(s: Side, t: number, tip: number, sw: number, dk: number, dx: number, dy: number, dz: number, dw: number, turn: number, flex: number, side: number) {
    const { c, g } = this
    const [a, e, w] = ARM[s]
    const k = s ? -1 : 1
    this.at(a)
    const x = V[t]
    const y = V[t + 1]
    const z = V[t + 2]
    this.touch(s, tip, 12)
    // (where the wrist must be depends on how the hand is turned, and that on the forearm: a few rounds agree;
    // it begins with the hand on the line from a hanging elbow, or it may settle the wrong way round)
    vTurn(V, 21, g, CHEST * 4, k * 0.05, -this.f.arms[s][0], 0)
    const lx = x - this.p[a * 3] - V[21]
    const ly = y - this.p[a * 3 + 1] - V[22]
    const lz = z - this.p[a * 3 + 2] - V[23]
    const far = -V[13] / (Math.hypot(lx, ly, lz) || 1)
    V[44] = lx * far
    V[45] = ly * far
    V[46] = lz * far
    let by = 0
    for (let round = 0; round < 8; round++) {
      vTurn(V, 15, g, w * 4, V[12], V[13], V[14])
      const to = round ? 0.65 : 0
      V[15] = V[44] = mix(V[44], V[15], to)
      V[16] = V[45] = mix(V[45], V[16], to)
      V[17] = V[46] = mix(V[46], V[17], to)
      this.two(a, e, w, x - V[15], y - V[16], z - V[17], -1, LIMITS.elbow, s, sw)
      if (!dk || dw <= 0) {
        this.fore2(s, turn, flex, side)
        continue
      }
      this.fore2(s, 0, 0, 0)
      // (after some rounds the hand is turned as it is, and only its place is sought: near a joint's end the two would
      // go round after each other)
      if (round < 4) {
        // the forearm's own direction, that the fingers go on along
        vTurn(V, 18, g, e * 4, 0, -1, 0)
        const l = Math.hypot(dx, dy, dz) || 1
        // (a palm pushed straight out has its fingers up)
        if (dk === 2) V[19] += 0.9 * clamp((2 * (V[18] * dx + V[19] * dy + V[20] * dz)) / l - 1)
        // from: the hand's thumb side (its palm, the way of what it has) and its fingers
        V[0] = dk === 1 ? 0 : -k
        V[1] = 0
        V[2] = dk === 1 ? 1 : 0
        if (dk === 3) for (let i = 0; i < 3; i++) V[i] = this.into[s * 3 + i]
        V[3] = 0
        V[4] = -1
        V[5] = 0
        V[9] = dx / l
        V[10] = dy / l
        V[11] = dz / l
        qPair(Q, 4, V, 0, 3, 9, 18)
        // over the forearm: its turn about itself, and what the wrist bends
        qInvMul(Q, 8, g, e * 4, Q, 4)
        by = wrap(2 * Math.atan2(Q[9], Q[11]))
        // (round the same way as a moment ago: a wrist at its end stays there, it does not spring round to the other)
        by = clamp(by + TAU * Math.round((this.turned[s] - by) / TAU), -LIMITS.twist, LIMITS.twist)
        this.turned[s] = by
        qSet(Q, 12, 0, Math.sin(by / 2), 0, Math.cos(by / 2))
        qInvMul(Q, 16, Q, 12, Q, 8)
        qLog(V, 21, Q, 16)
        const an = Math.hypot(V[21], V[22], V[23])
        const less = (an > LIMITS.wrist ? LIMITS.wrist / an : 1) * dw
        qExp(Q, 16, V[21] * less, V[22] * less, V[23] * less)
        by = mix(-turn * k, by, dw)
        qCopy(Q, 20, Q, 16)
      }
      this.about(s, by * 0.45)
      qMul(c, e * 4, c, e * 4, Q, 0)
      qSet(c, w * 4, 0, 0, 0, 1)
      qTurn(c, w * 4, 1, by * 0.55)
      qMul(c, w * 4, c, w * 4, Q, 20)
      qMul(g, e * 4, g, UP[e] * 4, c, e * 4)
      this.down(w)
    }
  }
  /** the forearm's and the wrist's own turns after the elbow's bend is known */
  private fore2(s: Side, turn: number, flex: number, side: number) {
    const [, e, w] = ARM[s]
    const { c, g } = this
    const bend = 2 * Math.atan2(-c[e * 4], c[e * 4 + 3])
    this.fore(s, bend, turn, flex, side)
    qMul(g, e * 4, g, UP[e] * 4, c, e * 4)
    this.down(w)
  }
  /** Two bones to a place: how far the middle joint bends, then the whole turned to it with that joint towards its pole.
   *  `way` −1: it folds forward as an elbow does, 1: back as a knee. */
  private two(a: number, m: number, end: number, x: number, y: number, z: number, way: 1 | -1, most: number, s: Side, sw: number) {
    const { c, g, p, f } = this
    const o = f.off
    const [m3, e3] = [m * 3, end * 3]
    const k = s ? -1 : 1
    let dx = x - p[a * 3]
    let dy = y - p[a * 3 + 1]
    let dz = z - p[a * 3 + 2]
    let d = Math.hypot(dx, dy, dz)
    if (d < 1e-5) {
      dy = -1e-5
      d = 1e-5
    }
    dx /= d
    dy /= d
    dz /= d
    const pair = way < 0 ? f.arms[s] : f.legs[s]
    const full = pair[0] + pair[1]
    // (the last of a reach comes slowly, or the elbow snaps straight)
    const near = way < 0 ? 0.985 : 0.996
    const soft = way < 0 ? 0.02 : 0.004
    if (d > full * near) d = full * (near + soft * 0.6 * (1 - Math.exp((-(d - full * near) / full / soft) * 0.6)))
    // |u + R(θ)·v|² = d²: a cos θ + b sin θ = r
    const A = o[m3 + 1] * o[e3 + 1] + o[m3 + 2] * o[e3 + 2]
    const Bb = o[m3 + 2] * o[e3 + 1] - o[m3 + 1] * o[e3 + 2]
    const r = (d * d - pair[0] * pair[0] - pair[1] * pair[1]) / 2 - o[m3] * o[e3]
    const R = Math.hypot(A, Bb)
    const base = Math.atan2(Bb, A)
    let th = base + way * Math.acos(clamp(r / R, -1, 1))
    th = way > 0 ? clamp(th, 0, most) : clamp(th, -most, 0)
    const cs = Math.cos(th)
    const sn = Math.sin(th)
    qSet(c, m * 4, Math.sin(th / 2), 0, 0, Math.cos(th / 2))
    // the whole limb's line in the upper bone's axes, and the side its middle joint is on
    V[0] = o[m3] + o[e3]
    V[1] = o[m3 + 1] + o[e3 + 1] * cs - o[e3 + 2] * sn
    V[2] = o[m3 + 2] + o[e3 + 1] * sn + o[e3 + 2] * cs
    V[3] = 0
    V[4] = way > 0 ? V[2] : -V[2]
    V[5] = way > 0 ? -V[1] : V[1]
    V[9] = dx
    V[10] = dy
    V[11] = dz
    // the pole
    if (way < 0) {
      // (an elbow hangs: down, a little back and out, and lifted out by `sw`)
      const [out, down] = [Math.sin(sw), Math.cos(sw)]
      vTurn(V, 36, g, CHEST * 4, k * (0.42 * down + 1.15 * out), -down, -0.5 * down)
      const dot = V[36] * dx + V[37] * dy + V[38] * dz
      V[36] -= dx * dot
      V[37] -= dy * dot
      V[38] -= dz * dot
    }
    qPair(Q, 24, V, 0, 3, 9, 36)
    qCopy(g, a * 4, Q, 24)
    qInvMul(c, a * 4, g, UP[a] * 4, g, a * 4)
    this.down(m)
    this.down(end)
  }

  /** The arms' joints as `c` has them (a clip's, or two movements mixed). */
  hang() {
    for (const l of ARM) for (const b of l) this.down(b)
    for (const s of [0, 1] as const) {
      this.contact(s, 1, 0)
      this.palm[s * 3] = V[0]
      this.palm[s * 3 + 1] = V[1]
      this.palm[s * 3 + 2] = V[2]
    }
  }
  /** Arms that only hang and swing, out of the body and of what is worn: the whole arm turns about its shoulder, just as far as
   *  it is in. (One whose hand is sent to a place keeps it: ./apart.ts.) */
  clear() {
    for (const s of [0, 1] as const) {
      if (this.held[s] > 0.5) continue
      const [a, e, w, n] = ARM[s]
      let moved = false
      for (const [b, r, t] of [
        [e, 0.036, 0],
        [w, 0.03, 0.5],
        [n, 0.02, 0],
      ] as const) {
        // (the place tried: the joint, or the middle of the forearm)
        const tries = t ? 2 : 1
        for (let q = 0; q < tries; q++) {
          for (let i = 0; i < 3; i++) V[24 + i] = q ? mix(this.p[b * 3 + i], this.p[UP[b] * 3 + i], t) : this.p[b * 3 + i]
          if (!this.out(24, r, s, 27)) continue
          // the arm turned about the shoulder until that place is out
          for (let i = 0; i < 3; i++) {
            V[30 + i] = V[24 + i] - this.p[a * 3 + i]
            V[33 + i] = V[30 + i] + V[27 + i]
          }
          const l = Math.hypot(V[30], V[31], V[32]) * Math.hypot(V[33], V[34], V[35])
          if (l < 1e-6) continue
          const cx = V[31] * V[35] - V[32] * V[34]
          const cy = V[32] * V[33] - V[30] * V[35]
          const cz = V[30] * V[34] - V[31] * V[33]
          const sn = Math.hypot(cx, cy, cz)
          if (sn < 1e-9) continue
          const an = Math.atan2(sn, V[30] * V[33] + V[31] * V[34] + V[32] * V[35])
          qExp(Q, 0, (cx / sn) * an, (cy / sn) * an, (cz / sn) * an)
          qMul(this.g, a * 4, Q, 0, this.g, a * 4)
          qInvMul(this.c, a * 4, this.g, UP[a] * 4, this.g, a * 4)
          this.down(e)
          this.down(w)
          this.down(n)
          moved = true
        }
      }
      if (moved) {
        this.contact(s, 1, 0)
        this.palm[s * 3] = V[0]
        this.palm[s * 3 + 1] = V[1]
        this.palm[s * 3 + 2] = V[2]
      }
    }
  }
  /** How a place (V at `at`) with `r` round it must go to be out of the trunk, into V at `o`; false: it is out. `face`: out
   *  by the front (1) or the back (−1), where the rest of its arm is; 0: by the nearer one. */
  private out(at: number, r: number, s: Side, o: number, face = 0): boolean {
    const { f, g, p } = this
    // on the straight body: by the chest's axes high up, by the hips' low down
    vBack(V, 36, g, CHEST * 4, V[at] - p[CHEST * 3], V[at + 1] - p[CHEST * 3 + 1], V[at + 2] - p[CHEST * 3 + 2])
    vBack(V, 39, g, HIPS * 4, V[at] - p[HIPS * 3], V[at + 1] - p[HIPS * 3 + 1], V[at + 2] - p[HIPS * 3 + 2])
    this.rest(CHEST, 42)
    const up = smooth(0.1, 0.7, (V[37] + V[43] - f.hip) / (f.shoulder - f.hip))
    const x = mix(V[39] + f.off[HIPS * 3], V[36] + V[42], up)
    const y = mix(V[40] + f.off[HIPS * 3 + 1], V[37] + V[43], up)
    const z = mix(V[41] + f.off[HIPS * 3 + 2], V[38] + V[44], up)
    const h = (y - f.hip) / (f.shoulder - f.hip)
    if (h > 0.97 || h < -0.5) return false
    this.ring(h)
    const k = s ? -1 : 1
    // (what hangs from the hips is as wide as it was measured to be)
    const low = 1 - smooth(-0.02, 0.35, h)
    const skirt = f.off[ARM[s][0] * 3] * k + Math.sin(f.clear) * (f.arm + 0.06) - 0.034
    const wide = Math.max(V[45], skirt * low) + r
    const deep = (z > 0 ? V[46] : V[47]) + r
    // (its own side: a hand across the front is held out in front, not pushed round)
    const d = Math.hypot(x / wide, z / deep)
    if (d >= 1) return false
    const near = 1 - smooth(0.9, 0.97, h)
    // out by the nearer way: to the side, or forward and back
    const [sx, sz] = [wide * Math.sqrt(Math.max(0, 1 - (z / deep) ** 2)) - Math.abs(x), deep * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2)) - (face ? face * z : Math.abs(z))]
    const sum = sx * sx + sz * sz || 1
    const ox = Math.sign(x || k) * ((sx * sz * sz) / sum)
    const oz = (face || Math.sign(z || 1)) * ((sz * sx * sx) / sum)
    vTurn(V, o, g, (up > 0.5 ? CHEST : HIPS) * 4, ox * near, 0, oz * near)
    return true
  }

  /** How far a hand's own place is out of its reach, and which way it is from the shoulder (into `o`): the back helps. */
  beyond(p: Pose, s: Side, o: Arr): number {
    this.place(p, s, 24)
    const a = ARM[s][0]
    this.at(a)
    for (let i = 0; i < 3; i++) o[i] = V[24 + i] - this.p[a * 3 + i]
    const d = Math.hypot(o[0], o[1], o[2]) || 1
    for (let i = 0; i < 3; i++) o[i] /= d
    // (the shoulder's place over the hips goes along: what a bend moves)
    o[3] = this.p[a * 3 + 1] - this.p[HIPS * 3 + 1]
    o[4] = this.p[a * 3 + 2] - this.p[HIPS * 3 + 2]
    return d - this.f.arm - 0.05 * this.f.hand * clamp(s ? p.Rtip : p.Ltip)
  }
  /** An arm as its joints are now, moved until its palm is where the pose wants it: the shoulder turns to it, the elbow
   *  opens or folds for the rest. */
  back(p: Pose, s: Side) {
    const [a, e, w] = ARM[s]
    const { c, g } = this
    for (let round = 0; round < 3; round++) {
      this.place(p, s, 24)
      let from = 0
      let to = 0
      let miss = 0
      for (let i = 0; i < 3; i++) {
        V[30 + i] = this.palm[s * 3 + i] - this.p[a * 3 + i]
        V[33 + i] = V[24 + i] - this.p[a * 3 + i]
        from += V[30 + i] ** 2
        to += V[33 + i] ** 2
        miss += (V[30 + i] - V[33 + i]) ** 2
      }
      if (miss < 1e-5) return
      from = Math.sqrt(from)
      to = Math.sqrt(to)
      // (how much further the hand is for a little less of a bend: from the triangle they make)
      const bend = 2 * Math.atan2(-c[e * 4], c[e * 4 + 3])
      const [u, l] = this.f.arms[s]
      const gain = Math.max(0.12, (u * l * Math.sin(Math.max(0.25, bend))) / Math.max(0.1, from))
      const next = clamp(bend - clamp((to - from) / gain, -0.5, 0.5), 0.05, LIMITS.elbow)
      qSet(Q, 0, -Math.sin((next - bend) / 2), 0, 0, Math.cos((next - bend) / 2))
      qMul(c, e * 4, Q, 0, c, e * 4)
      this.down(e)
      this.down(w)
      this.contact(s, 1, 0)
      const [ax, ay, az] = [V[0] - this.p[a * 3], V[1] - this.p[a * 3 + 1], V[2] - this.p[a * 3 + 2]]
      this.place(p, s, 24)
      const [bx, by, bz] = [V[24] - this.p[a * 3], V[25] - this.p[a * 3 + 1], V[26] - this.p[a * 3 + 2]]
      const [cx, cy, cz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]
      const sn = Math.hypot(cx, cy, cz)
      if (sn > 1e-9) {
        const an = Math.atan2(sn, ax * bx + ay * by + az * bz)
        qExp(Q, 0, (cx / sn) * an, (cy / sn) * an, (cz / sn) * an)
        qMul(g, a * 4, Q, 0, g, a * 4)
        qInvMul(c, a * 4, g, UP[a] * 4, g, a * 4)
        this.down(e)
        this.down(w)
      }
      this.down(ARM[s][3])
      this.contact(s, 1, 0)
      this.palm[s * 3] = V[0]
      this.palm[s * 3 + 1] = V[1]
      this.palm[s * 3 + 2] = V[2]
    }
  }
  /** How far short of its place a hand came, along the way from its shoulder there. */
  short(p: Pose, s: Side): number {
    this.place(p, s, 24)
    const a = ARM[s][0] * 3
    const h = s * 3
    let to = 0
    let by = 0
    for (let i = 0; i < 3; i++) {
      const way = V[24 + i] - this.p[a + i]
      to += way * way
      by += way * (V[24 + i] - this.palm[h + i])
    }
    return by / (Math.sqrt(to) || 1)
  }
  /** The elbow turned by an angle round the line from the shoulder to the wrist; the hand stays as it is, all of it. */
  elbow(s: Side, an: number) {
    const [a, e, w, n] = ARM[s]
    const { p, g, c } = this
    const x = p[w * 3] - p[a * 3]
    const y = p[w * 3 + 1] - p[a * 3 + 1]
    const z = p[w * 3 + 2] - p[a * 3 + 2]
    const l = an / (Math.hypot(x, y, z) || 1)
    qCopy(Q, 20, g, w * 4)
    qExp(Q, 0, x * l, y * l, z * l)
    qMul(g, a * 4, Q, 0, g, a * 4)
    qInvMul(c, a * 4, g, UP[a] * 4, g, a * 4)
    this.down(e)
    this.at(w)
    qInvMul(c, w * 4, g, e * 4, Q, 20)
    this.down(w)
    this.down(n)
  }
  /** The wrist moved by so much, the hand turned as it was: the elbow opens or folds, the shoulder turns to it. */
  nudge(s: Side, x: number, y: number, z: number) {
    const [a, e, w, n] = ARM[s]
    const { p, g, c, f } = this
    const [ax, ay, az] = [p[a * 3], p[a * 3 + 1], p[a * 3 + 2]]
    const to = [p[w * 3] + x - ax, p[w * 3 + 1] + y - ay, p[w * 3 + 2] + z - az]
    const far = Math.hypot(to[0], to[1], to[2]) || 1
    qCopy(Q, 20, g, w * 4)
    const [u, l] = f.arms[s]
    for (let round = 0; round < 2; round++) {
      const now = Math.hypot(p[w * 3] - ax, p[w * 3 + 1] - ay, p[w * 3 + 2] - az)
      const bent = (d: number) => Math.acos(clamp((d * d - u * u - l * l) / (2 * u * l), -1, 1))
      const by = clamp(bent(Math.min(far, 0.99 * (u + l))) - bent(Math.min(now, 0.9999 * (u + l))), -0.6, 0.6)
      // (an elbow folds about its own axis, forward)
      qSet(Q, 0, -Math.sin(by / 2), 0, 0, Math.cos(by / 2))
      qMul(c, e * 4, Q, 0, c, e * 4)
      this.down(e)
      this.at(w)
      const [bx, by2, bz] = [p[w * 3] - ax, p[w * 3 + 1] - ay, p[w * 3 + 2] - az]
      const [cx, cy, cz] = [by2 * to[2] - bz * to[1], bz * to[0] - bx * to[2], bx * to[1] - by2 * to[0]]
      const sn = Math.hypot(cx, cy, cz)
      if (sn > 1e-9) {
        const an = Math.atan2(sn, bx * to[0] + by2 * to[1] + bz * to[2]) / sn
        qExp(Q, 0, cx * an, cy * an, cz * an)
        qMul(g, a * 4, Q, 0, g, a * 4)
        qInvMul(c, a * 4, g, UP[a] * 4, g, a * 4)
        this.down(e)
        this.at(w)
      }
    }
    qInvMul(c, w * 4, g, e * 4, Q, 20)
    this.down(w)
    this.down(n)
  }
  /** Where each palm is now. */
  palms() {
    for (const s of [0, 1] as const) {
      this.contact(s, 1, 0)
      this.palm.set(V.subarray(0, 3), s * 3)
    }
  }
  /** Whether a place is before the trunk (1) or behind it (−1). */
  side(x: number, y: number, z: number): 1 | -1 {
    vBack(V, 36, this.g, CHEST * 4, x - this.p[CHEST * 3], y - this.p[CHEST * 3 + 1], z - this.p[CHEST * 3 + 2])
    return V[38] > -0.03 ? 1 : -1
  }
  /** How far a hand must be moved to be off the body, in the person's room (into `o`); false: it is off it. */
  off(s: Side, x: number, y: number, z: number, r: number, o: Arr, face = 0): boolean {
    V[24] = x
    V[25] = y
    V[26] = z
    if (!this.out(24, r, s, 27, face)) return false
    for (let i = 0; i < 3; i++) o[i] = V[27 + i]
    return true
  }

  // ── the legs ──

  /** The ankle's place for a foot on its sole at x z: `y` over the floor, heel up (+p) or toes up (−p), turned by yaw. */
  ankle(x: number, y: number, z: number, p: number, yaw: number, o: number, out = V) {
    const f = this.f
    // (it rolls on its toe's edge, or on its heel's: that place does not move)
    const at = p > 0 ? f.toe : -f.heel
    const cs = Math.cos(p)
    const sn = Math.sin(p)
    const up = f.ankle * cs + at * sn
    const fw = at + f.ankle * sn - at * cs
    out[o] = x + Math.sin(yaw) * fw
    out[o + 1] = y + up
    out[o + 2] = z + Math.cos(yaw) * fw
  }
  /** How far the hips must come down for a leg to get to its ankle (at `o` of `v`). */
  need(s: Side, v: Arr, o: number): number {
    const t = LEG[s][0]
    this.at(t)
    const full = this.f.leg * 0.995
    const d2 = (v[o] - this.p[t * 3]) ** 2 + (v[o + 2] - this.p[t * 3 + 2]) ** 2
    return this.p[t * 3 + 1] - v[o + 1] - Math.sqrt(Math.max(0.05, full * full - d2))
  }
  /** How much higher the hips have to be for a leg to fold over an ankle at `v`,`o`. */
  tight(s: Side, v: Arr, o: number): number {
    const t = LEG[s][0]
    this.at(t)
    const [u, l] = this.f.legs[s]
    const least = u * u + l * l + 2 * u * l * Math.cos(LIMITS.knee - 0.08)
    const flat = (v[o] - this.p[t * 3]) ** 2 + (v[o + 2] - this.p[t * 3 + 2]) ** 2
    return flat >= least ? 0 : Math.max(0, Math.sqrt(least - flat) - (this.p[t * 3 + 1] - v[o + 1]))
  }
  /** The whole body down. */
  lower(by: number) {
    this.hip[1] -= by
    for (let b = 0; b < N; b++) this.p[b * 3 + 1] -= by
    this.palm[1] -= by
    this.palm[4] -= by
  }
  /** A leg to its foot: at x z (on its sole), raised, rolled, turned; the knee `kn` further out than the toes point. True:
   *  it could not get there. */
  legTo(s: Side, x: number, y: number, z: number, p: number, yaw: number, kn: number, soft = 0, raise = 0): boolean {
    const { c, g } = this
    const [t, k, a] = LEG[s]
    let off = raise > 0.004
    const sd = s ? -1 : 1
    this.at(t)
    this.ankle(x, y, z, p, yaw, 18)
    V[19] += raise
    {
      // a leg folds only so far: a foot too near the hips goes out along the floor, not into it
      const [hx, hy, hz] = [this.p[t * 3], this.p[t * 3 + 1], this.p[t * 3 + 2]]
      const [u, l] = this.f.legs[s]
      const least = u * u + l * l + 2 * u * l * Math.cos(LIMITS.knee - 0.04)
      const [ax, az] = [V[18] - hx, V[20] - hz]
      let ay = V[19] - hy
      // (one in the air goes lower first, as far as there is room: passing under the hips it has no side to go out to)
      const room = Math.max(0, y - this.over[s]) * smooth(0.1, 0.25, -ay)
      const flat = ax * ax + az * az
      if (room > 0 && flat + ay * ay < least) {
        ay = Math.max(ay - room, -Math.sqrt(Math.max(0, least - flat)))
        V[19] = hy + ay
      }
      if (ax * ax + ay * ay + az * az < least && ay * ay < least) {
        vTurn(V, 21, g, HIPS * 4, 0, 0, 0.02)
        const [wx, wz] = [ax + V[21], az + V[23]]
        const by = Math.sqrt(least - ay * ay) / (Math.hypot(wx, wz) || 1)
        V[18] = hx + wx * by
        V[20] = hz + wz * by
        off = true
      }
    }
    if (soft > 0) {
      // (in the air a leg comes to its full length slowly: a knee does not snap straight)
      const [hx, hy, hz] = [this.p[t * 3], this.p[t * 3 + 1], this.p[t * 3 + 2]]
      const d = Math.hypot(V[18] - hx, V[19] - hy, V[20] - hz)
      const [a0, a1] = [0.84 * this.f.leg, 0.985 * this.f.leg]
      if (d > a0) {
        const by = mix(1, (a0 + (a1 - a0) * (1 - Math.exp((a0 - d) / (a1 - a0)))) / d, soft)
        V[18] = hx + (V[18] - hx) * by
        V[19] = hy + (V[19] - hy) * by
        V[20] = hz + (V[20] - hz) * by
      }
    }
    // the knee looks where the hips and the toes do, half each
    vTurn(V, 21, g, HIPS * 4, sd * Math.sin(kn), 0, Math.cos(kn))
    const [fx, fz] = [Math.sin(yaw + sd * kn), Math.cos(yaw + sd * kn)]
    V[36] = V[21] * 0.5 + fx * 0.5
    V[38] = V[23] * 0.5 + fz * 0.5
    // (with the legs out along the floor the knees go up, not aside)
    const [lx, ly, lz] = [V[18] - this.p[t * 3], V[19] - this.p[t * 3 + 1], V[20] - this.p[t * 3 + 2]]
    const out = (lx * V[36] + lz * V[38]) / (Math.hypot(lx, ly, lz) || 1)
    V[37] = V[22] * 0.5 + 0.06 + 0.5 * clamp(1 - 2.2 * Math.abs(kn)) * smooth(0.4, 0.8, out)
    this.two(t, k, a, V[18], V[19], V[20], 1, LIMITS.knee, s, 0)
    // the foot as it is asked, as far as an ankle goes
    qBody(g, a * 4, p, yaw, 0)
    qInvMul(c, a * 4, g, k * 4, g, a * 4)
    const an = qAngle(c, a * 4)
    if (an > LIMITS.ankle) {
      if (an > LIMITS.ankle + 0.05) off = true
      qLog(V, 21, c, a * 4)
      const less = LIMITS.ankle / an
      qExp(c, a * 4, V[21] * less, V[22] * less, V[23] * less)
      qMul(g, a * 4, g, k * 4, c, a * 4)
      // (what an ankle cannot bend to, the shin gives: it goes up until the foot is out of the ground)
      if (raise < 0.12) {
        vTurn(V, 21, g, a * 4, 0, -this.f.ankle, this.f.toe)
        const toe = V[22]
        vTurn(V, 21, g, a * 4, 0, -this.f.ankle, -this.f.heel)
        const lack = y - (this.p[a * 3 + 1] + Math.min(toe, V[22]))
        if (lack > 0.002) return this.legTo(s, x, y, z, p, yaw, kn, soft, raise + lack)
      }
    }
    return off || Math.hypot(this.p[a * 3] - V[18], this.p[a * 3 + 1] - V[19], this.p[a * 3 + 2] - V[20]) > 0.006
  }
  /** A leg as its joints now stand, taken up until no edge of its foot is under the ground. */
  unbury(s: Side) {
    const { g, p, f } = this
    const over = this.over[s]
    const [t, k, a] = LEG[s]
    this.down(t)
    this.down(k)
    this.down(a)
    for (let i = 0; i < 5; i++) {
      vTurn(V, 21, g, a * 4, 0, -f.ankle, f.toe)
      const toe = V[22]
      vTurn(V, 21, g, a * 4, 0, -f.ankle, -f.heel)
      const lack = over - p[a * 3 + 1] - Math.min(toe, V[22])
      if (lack < 0.001) return
      // (the knee stays on the side it is on)
      for (let j = 0; j < 3; j++) V[36 + j] = p[k * 3 + j] - (p[t * 3 + j] + p[a * 3 + j]) / 2
      if (Math.hypot(V[36], V[37], V[38]) < 0.02) vTurn(V, 36, g, HIPS * 4, 0, 0, 1)
      this.two(t, k, a, p[a * 3], p[a * 3 + 1] + lack, p[a * 3 + 2], 1, LIMITS.knee, s, 0)
      this.down(a)
    }
  }

  /** Onto a person's own bones: their arms were sculpted held away from the body. */
  write(m: Mannequin) {
    const { c, f } = this
    for (let b = 0; b < N; b++) {
      const q = m.bones[NAMES[b]].quaternion
      const i = b * 4
      const k = ARMS[b]
      if (!k) {
        q.set(c[i], c[i + 1], c[i + 2], c[i + 3])
        continue
      }
      // hanging → as sculpted: about z by the arm's own angle
      const s = Math.sin(-ARM_OUT / 2) * k
      const w = Math.cos(ARM_OUT / 2)
      qSet(Q, 28, 0, 0, s, w)
      qMul(Q, 24, c, i, Q, 28)
      if (b !== B.armL && b !== B.armR) qInvMul(Q, 24, Q, 28, Q, 24)
      q.set(Q[24], Q[25], Q[26], Q[27])
    }
    m.bones.hips.position.set(f.off[0] + this.hip[0], f.off[1] + this.hip[1], f.off[2] + this.hip[2])
  }
}
const NAMES = Object.keys(B) as (keyof typeof B)[]
/** 1 for a left arm's bones, −1 for a right one's, 0 for the rest */
const ARMS = NAMES.map((n) => (/^(arm|elbow|wrist|fingers)/.test(n) ? (n.endsWith('L') ? 1 : -1) : 0))
