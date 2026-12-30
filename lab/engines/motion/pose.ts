import { arr, type Arr } from './math'

// A pose in words: what the hips, the trunk, the head, each hand and each foot do. Everything that moves people writes one
// of these (or, for a recorded clip, turns); the body in `solve.ts` makes joints of it. Left and right are told alike:
// `x` is always outwards on the hand's or the foot's own side, so a pose is mirrored by changing the sides' names.
// Angles in radians, places against the middle body's metres (a child reaches as far on its own scale).

/** Of one hand (arm). */
export const HAND = [
  // the arm by its joints: forward, out to the side, turned on itself, the elbow's bend
  'fw',
  'out',
  'tw',
  'el',
  // the wrist: bent to the palm, tipped to the thumb, turned (+ the palm comes to face down)
  'wf',
  'ws',
  'wt',
  // the fingers' curl
  'fi',
  // or by where the hand is to be: how much of that, with which place of it (0 the wrist, 1 the palm, 2 the finger tips),
  // and how far the elbow is lifted out from hanging down
  'w',
  'tip',
  'sw',
  // the place: measured from what (`IN`), and where; on its way to another (`k` 0 to 1)
  's',
  'x',
  'y',
  'z',
  's2',
  'x2',
  'y2',
  'z2',
  'k',
  // which way it faces: 1 the thumb's side, 2 the palm, 3 the end of what it has that goes to the mouth looks along
  // (dx, dy, dz) in the room; how much of that
  'dk',
  'dx',
  'dy',
  'dz',
  'dw',
] as const
/** Of one foot: out, forward (from where it stands at rest), up, heel up (+) or toes up (−), turned out, the knee out. */
export const FOOT = ['x', 'z', 'y', 'p', 't', 'kn'] as const
/** Of the whole: the hips' place and turn, the back's over them, the head's over that (forward, to the left, tipped). */
export const TRUNK = ['hx', 'hy', 'hz', 'px', 'py', 'pz', 'bx', 'by', 'bz', 'nx', 'ny', 'nz'] as const
/** A tool with a handle, or a thing between two hands: how much of that, where the main hand has it, where its working end
 *  is, whether that end is on what it touches; how far a thing that hangs is tipped (a can that pours); and whether all
 *  that is told from the middle of the shoulders (`Tts: 1`: a guitar goes where the chest does) and not from the floor. */
export const TOOL = ['tw', 'gx', 'gy', 'gz', 'ax', 'ay', 'az', 'tt', 'tl', 'ts'] as const

type HandChan = (typeof HAND)[number]
type FootChan = (typeof FOOT)[number]
export type Chan = (typeof TRUNK)[number] | `L${HandChan}` | `R${HandChan}` | `FL${FootChan}` | `FR${FootChan}` | `T${(typeof TOOL)[number]}`
export type Pose = Record<Chan, number>

export const CHANS: Chan[] = [
  ...TRUNK,
  ...(['L', 'R'] as const).flatMap((s) => HAND.map((c) => `${s}${c}` as Chan)),
  ...(['FL', 'FR'] as const).flatMap((s) => FOOT.map((c) => `${s}${c}` as Chan)),
  ...TOOL.map((c) => `T${c}` as Chan),
]
/** What a hand's place is measured from. */
export const IN = {
  /** the floor under the person, forward along z */ room: 1,
  /** the shoulder, in arm's lengths */ chest: 2,
  /** the trunk's own skin: round it (0 in front, π/2 at the side), how high (0 hips to 1 shoulders), off it */ body: 3,
  /** the head's joint, in the size of the head */ head: 4,
  /** the thigh: aside, along it (0 to 1), over it */ thigh: 5,
  /** the other hand's palm */ other: 6,
  /** a place given from outside (a handle, a partner's hand) */ spot: 7,
  /** the lips: not the hand comes there but what it has, with its own mouth point (`Held.mouth`); z is out of the face */ lips: 8,
  /** over the piece they go to (`Act.needs.place`), or, for whoever has something in the lips, at the end of that which is
   *  to be lit: not the hand comes there but the end of what it has that burns */ tray: 9,
} as const

const REST: Partial<Pose> = { Lout: 0.1, Rout: 0.1, Lel: 0.22, Rel: 0.2, Lfi: 0.35, Rfi: 0.35, Ltip: 1, Rtip: 1, FLt: 0.14, FRt: 0.14, Lwt: 0.25, Rwt: 0.25 }
export const blank = (): Pose => Object.fromEntries(CHANS.map((c) => [c, REST[c] ?? 0])) as Pose
export const RESTING = blank()
export function copyPose(to: Pose, from: Pose) {
  for (let i = 0; i < CHANS.length; i++) to[CHANS[i]] = from[CHANS[i]]
}
const FLIP = new Set<string>(['hx', 'py', 'pz', 'by', 'bz', 'ny', 'nz'])
/** Left for right, in place. (`dx` of a hand points in the room, so it is turned too.) */
export function mirror(p: Pose) {
  for (const c of TRUNK) if (FLIP.has(c)) p[c] = -p[c]
  p.Tgx = -p.Tgx
  p.Tax = -p.Tax
  for (const h of HAND) {
    const [l, r] = [`L${h}`, `R${h}`] as [Chan, Chan]
    const v = p[l]
    p[l] = h === 'dx' ? -p[r] : p[r]
    p[r] = h === 'dx' ? -v : v
  }
  for (const f of FOOT) {
    const [l, r] = [`FL${f}`, `FR${f}`] as [Chan, Chan]
    const v = p[l]
    p[l] = p[r]
    p[r] = v
  }
}

// ── keys ──

/** A hand's place in a key: from what, x y z; 0 lets the hand go back to its joints. */
export type At = readonly [keyof typeof IN, number, number, number] | 0
/** A key: any of a pose's numbers, and shorter ways to say the usual ones. */
export type Key = Partial<Pose> & {
  /** the hands' places */ L?: At
  R?: At
  /** which way the thumb's side, or the palm, looks (in the room; x is to the person's left) */
  Lthumb?: readonly [number, number, number]
  Rthumb?: readonly [number, number, number]
  Lpalm?: readonly [number, number, number]
  Rpalm?: readonly [number, number, number]
  /** or which way what it has goes into the mouth (`Held.mouth`), however the hand holds that */
  Linto?: readonly [number, number, number]
  Rinto?: readonly [number, number, number]
  /** the tool: where the main hand has it, where its head is */
  grip?: readonly [number, number, number]
  aim?: readonly [number, number, number]
}
type Track = { c: Chan; t: Arr; v: Arr; m: Arr; group: number; /** it steps from one to the next */ name: boolean }
type Goals = { side: 'L' | 'R'; t: Arr; at: (readonly [number, number, number, number] | null)[] }
export type Moves = { tracks: Track[]; goals: Goals[]; loop: boolean }

/** Which part of the body a number moves: the hips lead, what hangs from them follows. */
const groupOf = (c: Chan) =>
  /^[hp][xyz]$/.test(c) ? 0 : c.startsWith('b') ? 1 : c.startsWith('n') ? 2 : /^[LR](wf|ws|wt|dw)$/.test(c) ? 4 : /^[LR]fi$/.test(c) ? 5 : c.startsWith('F') ? 6 : c.startsWith('T') ? 7 : 3

const spread = (k: Key): Partial<Pose> => {
  const { L, R, Lthumb, Rthumb, Lpalm, Rpalm, Linto, Rinto, grip, aim, ...rest } = k
  const o = rest as Partial<Pose>
  if (L !== undefined) o.Lw = L ? 1 : 0
  if (R !== undefined) o.Rw = R ? 1 : 0
  for (const [s, thumb, palm, into] of [
    ['L', Lthumb, Lpalm, Linto],
    ['R', Rthumb, Rpalm, Rinto],
  ] as const) {
    const d = thumb ?? palm ?? into
    if (!d) continue
    o[`${s}dk`] = thumb ? 1 : palm ? 2 : 3
    o[`${s}dx`] = d[0]
    o[`${s}dy`] = d[1]
    o[`${s}dz`] = d[2]
    o[`${s}dw`] ??= 1
  }
  if (grip) [o.Tgx, o.Tgy, o.Tgz, o.Ttw] = [...grip, o.Ttw ?? 1]
  if (aim) [o.Tax, o.Tay, o.Taz] = aim
  return o
}
/** A pose of its own, from words. */
export function posed(k: Key, over: Pose = RESTING): Pose {
  const p = { ...over, ...spread(k) }
  for (const s of ['L', 'R'] as const) {
    const at = k[s]
    if (at) [p[`${s}s`], p[`${s}x`], p[`${s}y`], p[`${s}z`]] = [IN[at[0]], at[1], at[2], at[3]]
  }
  return p
}
/** Keys made ready to be played: each number has its own run of times, so a key says only what it changes. The curves
 *  pass through the keys without stopping at them, and never go past them: a swing past is a key of its own. */
export function keyed(keys: readonly (readonly [at: number, k: Key])[], loop: boolean): Moves {
  const runs = new Map<Chan, [number, number][]>()
  for (const [t, k] of keys) for (const [c, v] of Object.entries(spread(k)) as [Chan, number][]) runs.set(c, [...(runs.get(c) ?? []), [t, v]])
  const tracks: Track[] = []
  for (const [c, r] of runs) {
    const n = r.length
    const t = Float64Array.from(r, (q) => q[0])
    const v = Float64Array.from(r, (q) => q[1])
    const m = arr(n)
    const at = (i: number): [number, number] => (loop ? [t[((i % n) + n) % n] + Math.floor(i / n), v[((i % n) + n) % n]] : [t[Math.max(0, Math.min(n - 1, i))], v[Math.max(0, Math.min(n - 1, i))]])
    // (what is a name and not an amount steps from one to the next)
    const name = /^[LR](dk|s)$/.test(c)
    if (n > 1 && !name)
      for (let i = 0; i < n; i++) {
        const [a, b, d] = [at(i - 1), at(i), at(i + 1)]
        const [h0, h1] = [b[0] - a[0], d[0] - b[0]]
        if (h0 <= 0 || h1 <= 0) continue
        const [s0, s1] = [(b[1] - a[1]) / h0, (d[1] - b[1]) / h1]
        if (s0 * s1 <= 0) continue
        const [w1, w2] = [2 * h1 + h0, h1 + 2 * h0]
        m[i] = (w1 + w2) / (w1 / s0 + w2 / s1)
      }
    tracks.push({ c, t, v, m, group: groupOf(c), name })
  }
  const goals: Goals[] = []
  for (const side of ['L', 'R'] as const) {
    const r = keys.filter(([, k]) => k[side] !== undefined)
    if (!r.length) continue
    // (all of them measured from one thing: one flowing path through them; else from place to place, resting at each)
    const first = r[0][1][side]
    if (first && r.every(([, k]) => k[side] && (k[side] as readonly unknown[])[0] === first[0])) {
      const way = keyed(
        r.map(([t, k]) => {
          const a = k[side] as Exclude<At, 0>
          return [t, { [`${side}x`]: a[1], [`${side}y`]: a[2], [`${side}z`]: a[3], [`${side}s`]: IN[a[0]], [`${side}k`]: 0 }] as const
        }),
        loop,
      )
      tracks.push(...way.tracks)
    } else
      goals.push({
        side,
        t: Float64Array.from(r, (q) => q[0]),
        at: r.map(([, k]) => {
          const a = k[side]
          return a ? ([IN[a[0]], a[1], a[2], a[3]] as const) : null
        }),
      })
  }
  return { tracks, goals, loop }
}
/** how long after its time each group moves (parts of a second), by `groupOf` */
const LAG = [-0.05, -0.02, -0.06, 0.02, 0.07, 0.09, 0, 0]
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** Writes the keys' pose at `u` (0 to 1 of a movement of `long` seconds) over `p`. `more`: how large, 1 as written. */
export function play(m: Moves, u: number, long: number, p: Pose, base: Pose, more = 1) {
  for (let i = 0; i < m.tracks.length; i++) {
    const k = m.tracks[i]
    const n = k.t.length
    let at = u - LAG[k.group] / long
    if (m.loop) at -= Math.floor(at - k.t[0])
    let v: number
    if (n === 1) v = k.v[0]
    else if (!m.loop && at <= k.t[0]) v = k.v[0]
    else if (!m.loop && at >= k.t[n - 1]) v = k.v[n - 1]
    else {
      let a = n - 1
      while (a > 0 && k.t[a] > at) a--
      const b = a + 1 < n ? a + 1 : 0
      const h = (b ? k.t[b] : k.t[0] + 1) - k.t[a]
      if (k.name) v = k.v[a]
      else {
        const s = Math.max(0, Math.min(1, (at - k.t[a]) / h))
        const s2 = s * s
        const s3 = s2 * s
        v = (2 * s3 - 3 * s2 + 1) * k.v[a] + (s3 - 2 * s2 + s) * h * k.m[a] + (3 * s2 - 2 * s3) * k.v[b] + (s3 - s2) * h * k.m[b]
      }
    }
    // (weights and places are as they are; what is an amount may be more or less of itself)
    p[k.c] = k.group < 3 ? base[k.c] + (v - base[k.c]) * more : v
  }
  for (let i = 0; i < m.goals.length; i++) {
    const g = m.goals[i]
    const n = g.t.length
    let at = u - LAG[3] / long
    if (m.loop) at -= Math.floor(at - g.t[0])
    let a = 0
    let b = 0
    let e = 0
    if (n > 1 && (m.loop || (at > g.t[0] && at < g.t[n - 1]))) {
      a = n - 1
      while (a > 0 && g.t[a] > at) a--
      b = a + 1 < n ? a + 1 : 0
      const h = (b ? g.t[b] : g.t[0] + 1) - g.t[a]
      e = h > 0 ? ease(Math.max(0, Math.min(1, (at - g.t[a]) / h))) : 0
    } else if (n > 1 && at >= g.t[n - 1]) a = b = n - 1
    const A = g.at[a] ?? g.at[b]
    const Z = g.at[b] ?? g.at[a]
    if (!A || !Z) continue
    if (g.side === 'L') {
      p.Ls = A[0]
      p.Lx = A[1]
      p.Ly = A[2]
      p.Lz = A[3]
      p.Ls2 = Z[0]
      p.Lx2 = Z[1]
      p.Ly2 = Z[2]
      p.Lz2 = Z[3]
      p.Lk = e
    } else {
      p.Rs = A[0]
      p.Rx = A[1]
      p.Ry = A[2]
      p.Rz = A[3]
      p.Rs2 = Z[0]
      p.Rx2 = Z[1]
      p.Ry2 = Z[2]
      p.Rz2 = Z[3]
      p.Rk = e
    }
  }
}
