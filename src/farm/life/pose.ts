import { MathUtils, type Group } from 'three'
import type { Gaze } from '../../life/notice'
import { PLAIN_TEMPER, howOf, type Temper } from '../../life/temper'
import { SITTING, type PersonRig } from '../../models/person'
import type { Out } from './bodies'

// A light body (the people engine's rig, src/models/person.ts) posed by what the living world's brain has someone at:
// walking, running, sitting, and what is played where they are — a book, a sandwich, crumbs for the birds, a hand over
// a fence — by moving the hands and the head. Nothing is ever put in a hand: no part, no draw. They look at whoever
// they notice, nod, wave, and step aside. For the strollers and the visiting neighbours alike.

/** How high a bench's seat is where a move does not say (the decoration's bench: its slats). */
const BENCH_SEAT = 0.46

/** What a rig keeps between two frames. */
export interface Posed {
  /** the hips' height standing still */
  hips: number
  /** the stride's phase, from the ground covered */
  phase: number
  x: number
  z: number
  /** how far to their left of their way they are now, making way (m) */
  aside: number
  /** how far the body has turned to somebody from where their day has it looking (radians) */
  turn: number
}
export const posed = (rig: PersonRig): Posed => ({ hips: rig.hips.position.y, phase: 0, x: NaN, z: NaN, aside: 0, turn: 0 })

const damp = (o: Group, axis: 'x' | 'y' | 'z', to: number, dt: number, k = 10) => {
  o.rotation[axis] = MathUtils.damp(o.rotation[axis], to, k, dt)
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** The arms and the head in what is played standing or sitting: the upper arms forward (−) and out, the elbows bent
 *  (−), the head down (+) — [left, right] — at `t`, so that the hands move. None: the arms hang, or lie in the lap. */
type Hands = { arm: [number, number]; out: [number, number]; elbow: [number, number]; head?: number; turn?: number; /** the body bent forward from the hips (radians) */ lean?: number }
const ACTS: Readonly<Record<string, (t: number) => Hands>> = {
  // a book held in both hands, the head down to it; a page is turned now and then
  read: (t) => ({ arm: [-0.62, -0.62 - Math.max(0, Math.sin(t * 0.5) - 0.9) * 2], out: [-0.12, 0.12], elbow: [-1.35, -1.35], head: 0.42, turn: 0 }),
  // a hand comes up to the mouth and goes down again
  eat: (t) => ({ arm: [-0.5, -0.55 - Math.max(0, Math.sin(t * 1.3)) * 0.35], out: [0.08, 0.1], elbow: [-1.0, -1.25 - Math.max(0, Math.sin(t * 1.3)) * 1.0], head: 0.1 }),
  // a long drink with the head back, then a rest
  drink: (t) => ({
    arm: [-0.3, -0.75 - Math.max(0, Math.sin(t * 0.9)) * 0.45],
    out: [0.08, 0.05],
    elbow: [-0.6, -1.5 - Math.max(0, Math.sin(t * 0.9)) * 0.8],
    head: -Math.max(0, Math.sin(t * 0.9)) * 0.3,
  }),
  // a hand before the face, the thumb at work, the head down
  phone: (t) => ({ arm: [-0.15, -0.55], out: [0.06, 0.16], elbow: [-0.3, -1.75 + Math.sin(t * 5) * 0.03], head: 0.36, turn: 0 }),
  // crumbs thrown out to the birds, a handful at a time
  feed: (t) => ({ arm: [-0.1, -0.5 - Math.max(0, Math.sin(t * 1.7)) * 0.7], out: [0.06, -0.1], elbow: [-0.2, -0.9 + Math.max(0, Math.sin(t * 1.7)) * 0.6], head: 0.16 }),
  // both hands speak, one more than the other; the head nods along
  talk: (t) => ({
    arm: [-0.3 + Math.sin(t * 1.9) * 0.08, -0.45 + Math.sin(t * 2.6 + 1) * 0.16],
    out: [0.1, -0.14],
    elbow: [-0.9 + Math.sin(t * 2.3) * 0.12, -1.2 + Math.sin(t * 3.1) * 0.3],
    head: Math.sin(t * 1.4) * 0.06,
    turn: 0,
  }),
  // a hand high, waving
  wave: (t) => ({ arm: [0, -2.7], out: [0.06, -0.25 + Math.sin(t * 9) * 0.22], elbow: [-0.12, -0.5], turn: 0 }),
  // the arms up over the head and down to the sides, in turn
  'warm-up': (t) => ({ arm: [-1.5 - Math.sin(t * 2.2) * 1.3, -1.5 + Math.sin(t * 2.2) * 1.3], out: [0.3, -0.3], elbow: [-0.15, -0.15], turn: 0 }),
  // an arm drawn across the chest, then the other
  stretch: (t) => ({ arm: [-1.3, -1.3], out: [Math.sin(t * 0.8) > 0 ? -0.9 : 0.25, Math.sin(t * 0.8) > 0 ? -0.25 : 0.9], elbow: [-0.3, -0.3], turn: 0 }),
  // the hands on the hips, getting the breath back
  breath: (t) => ({ arm: [0.25, 0.25], out: [0.55, -0.55], elbow: [-1.5, -1.5], head: 0.2 + Math.sin(t * 2.6) * 0.04, turn: 0 }),
  // bent a little over the bed, a hand at the chin, looking along the rows
  crops: (t) => ({ arm: [0.3, -0.5], out: [0.2, 0.2], elbow: [-0.5, -2.0], head: 0.3, turn: Math.sin(t * 0.45) * 0.4, lean: 0.16 }),
  // a hand over the fence to the animals, stroking; the other on the rail
  pet: (t) => ({ arm: [-1.15, -1.55 + Math.sin(t * 2.4) * 0.12], out: [0.12, -0.05], elbow: [-0.45, -0.25 + Math.sin(t * 2.4 + 1) * 0.2], head: 0.25, turn: 0, lean: 0.3 }),
  // both hands down in the planter, turning a leaf
  tend: (t) => ({ arm: [-1.25 + Math.sin(t * 1.7) * 0.08, -1.3 + Math.sin(t * 2.1 + 2) * 0.1], out: [0.02, 0.02], elbow: [-0.35, -0.3 + Math.sin(t * 2.6) * 0.15], head: 0.35, turn: 0, lean: 0.55 }),
  // a hand out to the mailbox, a look into it
  post: (t) => ({ arm: [0, -1.25 + Math.sin(t * 1.3) * 0.08], out: [0.06, 0], elbow: [-0.15, -0.5], head: 0.3, turn: 0, lean: 0.2 }),
  // the arms folded, waiting for the rain to pass
  shelter: () => ({ arm: [-0.35, -0.35], out: [-0.25, 0.25], elbow: [-1.7, -1.6], head: -0.12 }),
}
/** The hands in the lap, sitting; hanging, standing. */
const LAP: Hands = { arm: [-0.32, -0.32], out: [0.1, 0.1], elbow: [-1.0, -1.0], head: 0.06 }
const HANG: Hands = { arm: [0, 0], out: [0.06, 0.06], elbow: [-0.12, -0.15] }

/** The fastest walk: quicker than this they run (their elbows bent, a longer stride). */
const RUNS = 1.9
/** How far round the head turns to somebody (radians), and how quickly they step aside and back (1/s). */
const HEAD_ROUND = 1.15
const ASIDE = 5
/** How far the body itself turns to who it greets, standing (the head does the rest). */
const BODY_ROUND = 0.9

/** How one person moves, as against another: what is added to a light body's walk and to what their hands do. */
export interface Manner {
  /** the stride's and the arms' swing, and the beat of what the hands do (1: as usual) */
  pace: number
  arms: number
  beat: number
  /** how far the arms hang from the body, the back is forward, the head down and to one side (radians) */
  out: number
  lean: number
  bow: number
  tilt: number
  /** how far the body rolls from foot to foot (radians), and how springy the step is (1: as usual) */
  sway: number
  bounce: number
}
/** Who they are (src/life/temper.ts), as a light body can show it: the same numbers the lab's whole bodies go by, a
 *  little larger, for a body with fewer joints. */
export function mannerOf(temper: Temper): Manner {
  const { walk, act } = howOf(temper)
  const of = (v: number | undefined, by = 1) => (v ?? 0) * by
  return {
    pace: 1 + of(walk.pace) + of(walk.stride),
    arms: Math.max(0.35, 1 + of(walk.swing, 1.6)),
    beat: 1 + of(act.pace),
    out: of(walk.armOut, 1.2),
    lean: of(walk.lean, 0.8),
    bow: of(walk.bow, 1.8),
    tilt: of(walk.tilt, 1.4),
    sway: Math.max(0, 0.02 + of(walk.sway, 0.035)),
    bounce: Math.max(0.3, 1 + of(walk.bounce, 1.5)),
  }
}
const USUAL = mannerOf(PLAIN_TEMPER)

/** One person posed by where the brain has them (`out`: their middle and src/life/read.ts's `Here`): the legs and arms
 *  swing with the ground covered (wider, with bent elbows, for a run); sitting they are on the seat; there, what is
 *  played moves their hands and head. `gaze`: what they do about somebody (src/life/notice.ts) who is at `at` — the
 *  head turns to them, with a nod or a hand raised, and they step `side` to their left of their way. `t`: seconds that
 *  run on (the hands' time), `seed`: their own beat in it; `manner`: their own way of moving (`mannerOf`). For any light body that
 *  lives by the brain. */
export function poseByLife(
  rig: PersonRig,
  b: Posed,
  out: Pick<Out, 'x' | 'z' | 'here'>,
  t: number,
  dt: number,
  seed = 0,
  gaze?: Readonly<Gaze> | null,
  at?: { x: number; z: number } | null,
  manner: Manner = USUAL,
) {
  const { here } = out
  const m = here.move
  const yaw = here.yaw
  const looks = !!gaze && !!at && t < gaze.until
  b.aside = MathUtils.damp(b.aside, gaze?.side ?? 0, ASIDE, dt)
  const [x, z] = [out.x + Math.cos(yaw) * b.aside, out.z - Math.sin(yaw) * b.aside]
  rig.root.position.set(x, 0, z)
  const moved = Number.isNaN(b.x) ? 0 : Math.hypot(out.x - b.x, out.z - b.z)
  b.x = out.x
  b.z = out.z
  const walking = here.walks
  const runs = walking && here.speed > RUNS
  // (a jump of the hour is no stride)
  if (moved < 2) b.phase += moved * (runs ? 3.4 : 5.2)
  const f = b.phase
  const amp = walking ? (runs ? 0.95 : Math.min(0.55, 0.2 + here.speed * 0.35)) * manner.pace : 0
  const swing = manner.arms
  const sit = !walking && m.seat !== undefined
  const S = SITTING
  const u = t * manner.beat + seed
  const h = walking ? null : (ACTS[m.act ?? '']?.(u) ?? (sit ? LAP : HANG))
  const waves = looks && gaze.does === 'wave'
  const since = looks ? t - gaze.from : 0
  // bent forward from the hips, the legs staying under them
  const lean = sit ? 0 : (h?.lean ?? 0) + (walking ? manner.lean : 0)
  damp(rig.hips, 'x', lean, dt, 6)
  const upright = -rig.hips.rotation.x
  damp(rig.thighL, 'x', sit ? S.thigh : -Math.sin(f) * amp + upright, dt, 12)
  damp(rig.thighR, 'x', sit ? S.thigh : Math.sin(f) * amp + upright, dt, 12)
  damp(rig.thighL, 'z', sit ? S.thighOut : 0, dt, 12)
  damp(rig.thighR, 'z', sit ? -S.thighOut : 0, dt, 12)
  damp(rig.kneeL, 'x', sit ? S.knee : Math.max(0, Math.cos(f)) * amp * (runs ? 1.5 : 1.1) + 0.03, dt, 12)
  damp(rig.kneeR, 'x', sit ? S.knee : Math.max(0, -Math.cos(f)) * amp * (runs ? 1.5 : 1.1) + 0.03, dt, 12)
  damp(rig.armL, 'x', h ? h.arm[0] : Math.sin(f) * amp * swing * (runs ? 0.9 : 0.7), dt)
  damp(rig.armR, 'x', waves ? -2.7 : h ? h.arm[1] : -Math.sin(f) * amp * swing * (runs ? 0.9 : 0.7), dt)
  damp(rig.armL, 'z', h ? h.out[0] : 0.06 + manner.out, dt)
  damp(rig.armR, 'z', waves ? -0.25 + Math.sin(since * 9) * 0.22 : h ? -h.out[1] : -0.06 - manner.out, dt)
  damp(rig.elbowL, 'x', h ? h.elbow[0] : runs ? -1.45 : -0.12, dt)
  damp(rig.elbowR, 'x', waves ? -0.5 : h ? h.elbow[1] : runs ? -1.45 : -0.15, dt)
  // the head: to whoever they look at; else as what is played has it, looking about slowly where nothing holds it
  // on their feet with nothing in hand and nobody they are with, the body turns to who they greet as well
  const to = looks ? wrap(Math.atan2(at.x - x, at.z - z) - yaw) : 0
  const free = looks && gaze.does !== 'look' && !walking && !sit && !h?.lean && !m.scene
  b.turn = MathUtils.damp(b.turn, free ? MathUtils.clamp(to, -BODY_ROUND, BODY_ROUND) : 0, 5, dt)
  rig.root.rotation.y = yaw + b.turn
  const round = looks ? MathUtils.clamp(to - b.turn, -HEAD_ROUND, HEAD_ROUND) : 0
  const about = walking ? 0 : (h?.turn ?? Math.sin(u * 0.33) * (m.act === 'look' ? 0.6 : 0.35))
  const nod = looks && gaze.does === 'nod' && since < 1.1 ? Math.sin(since * 5.7) * 0.2 : 0
  damp(rig.head, 'y', looks ? round : about, dt, looks ? 7 : 3)
  // (held as they hold it: up, down or to one side, but for what the eyes must be on)
  const own = looks || (h?.head ?? 0) > 0.2 ? 0 : 1
  damp(rig.head, 'x', looks ? Math.max(0, nod) : (h?.head ?? 0) + own * manner.bow, dt, looks ? 9 : 4)
  damp(rig.head, 'z', own * manner.tilt, dt, 3)
  damp(rig.root, 'z', walking && !runs ? Math.sin(f) * manner.sway : 0, dt)
  const bob = walking ? Math.abs(Math.cos(f)) * (runs ? 0.05 : 0.025) * manner.bounce : 0
  const breathe = walking ? 0 : Math.sin(u * 1.6) * 0.004
  // sitting down and getting up: the hips go down onto the seat and up again, not at once
  const hipsY = sit ? (m.seat ?? BENCH_SEAT) + S.hips + breathe : b.hips + bob + breathe
  rig.hips.position.y = sit || rig.hips.position.y < b.hips - 0.03 ? MathUtils.damp(rig.hips.position.y, hipsY, 8, dt) : hipsY
  rig.hips.position.z = MathUtils.damp(rig.hips.position.z, sit ? S.forward : 0, 8, dt)
}
