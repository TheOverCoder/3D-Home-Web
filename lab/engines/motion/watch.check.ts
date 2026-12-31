import { Quaternion, Vector3 } from 'three'
import type { Bone } from '../../people/bones'
import { B, LEG, type Mannequin } from './figure'
import type { Mover } from './mover'
import { readClips } from './clips'
import { LIMITS } from './solve'

// What the tests of movement look at, frame by frame: feet that stand, joints that turn, arms and the body they hang on.

/** Four who are nothing alike: what does on all of them does on anyone. */
export const BODIES = {
  child: { height: 1.2, age: 8, frame: 0.4, weight: 0, muscle: 0 },
  slim: { height: 1.62, age: 30, frame: 0.1, weight: -0.4, muscle: 0 },
  strong: { height: 1.78, age: 35, frame: 0.95, weight: 0.1, muscle: 0.7 },
  heavy: { height: 1.7, age: 55, frame: 0.5, weight: 0.85, muscle: 0.1 },
}
export type Who = keyof typeof BODIES
export const WHO = Object.keys(BODIES) as Who[]

const NAMES = Object.keys(B) as (keyof typeof B)[]
/** The worst of each, and when it was (`when`: seconds). */
export type Seen = { slide: number; under: number; jump: number; where: string; bend: number; when: Record<'slide' | 'under' | 'jump' | 'bend', number> }
/** Runs it and finds the worst of everything. `each`: called before every frame, `seen`: after it. `jump` is of one frame of a sixtieth, whatever `fps`. */
export function watch(m: Mannequin, mv: Mover, seconds: number, each?: (t: number) => void, floor?: (x: number, z: number) => number, seen?: (seconds: number) => void, fps = 60): Seen {
  const worst: Seen = { slide: 0, under: 0, jump: 0, where: '', bend: 0, when: { slide: 0, under: 0, jump: 0, bend: 0 } }
  const more = (k: keyof Seen['when'], v: number, i: number) => v > worst[k] && ([worst[k], worst.when[k]] = [v, i / fps])
  const was = NAMES.map(() => new Quaternion())
  const drift = [new Vector3(), new Vector3()]
  const last = [0, 1].map(() => ({ heel: new Vector3(), toe: new Vector3(), down: false }))
  const [heel, toe] = [new Vector3(), new Vector3()]
  const n = Math.round(seconds * fps)
  for (let i = 0; i < n; i++) {
    each?.(i / fps)
    mv.step(m, i / fps, 1 / fps)
    m.root!.updateMatrixWorld(true)
    for (const [k, b] of NAMES.entries()) {
      const q = m.bones[b].quaternion
      const sum = q.x + q.y + q.z + q.w
      if (!Number.isFinite(sum)) throw new Error(`${b}: not a number at ${(i / fps).toFixed(2)}`)
      const an = was[k].angleTo(q)
      if (i > 1 && more('jump', (an * fps) / 60, i)) worst.where = `${b} at ${(i / fps).toFixed(2)} of ${mv.act?.id}`
      was[k].copy(q)
    }
    const f = mv.figure
    for (const s of [0, 1] as const) {
      const bone = m.bones[s ? 'ankleR' : 'ankleL'] as unknown as { matrixWorld: never }
      heel.set(0, -f.ankle, -f.heel).applyMatrix4(bone.matrixWorld)
      toe.set(0, -f.ankle, f.toe).applyMatrix4(bone.matrixWorld)
      const g = (p: Vector3) => (floor ? floor(p.x, p.z) : 0)
      more('under', Math.max(g(heel) - heel.y, g(toe) - toe.y), i)
      const at = mv.foot(s)
      const l = last[s]
      if (at.down && l.down) {
        // (what stands is the edge it rolls on: the lower one)
        const [a, b] = heel.y < toe.y ? [heel, l.heel] : [toe, l.toe]
        drift[s].x += a.x - b.x
        drift[s].z += a.z - b.z
        more('slide', Math.hypot(drift[s].x, drift[s].z), i)
      } else drift[s].set(0, 0, 0)
      l.down = at.down
      l.heel.copy(heel)
      l.toe.copy(toe)
      // a knee bends back and only back
      const c = mv.body.c
      const kn = 2 * Math.atan2(c[LEG[s][1] * 4], c[LEG[s][1] * 4 + 3])
      if (kn < -0.02 || kn > LIMITS.knee + 0.02) more('bend', Math.abs(kn), i)
    }
    seen?.(i / fps)
  }
  return worst
}
/** a foot may be so far under the ground (metres) */
export const UNDER = 0.006
export const bad = (name: string, w: Seen, jump: number, slide = 0.01) => [
  ...(w.slide > slide ? [`${name}: a standing foot slid ${(w.slide * 100).toFixed(1)} cm`] : []),
  ...(w.under > UNDER ? [`${name}: a foot ${(w.under * 100).toFixed(1)} cm under the ground`] : []),
  ...(w.jump > jump ? [`${name}: jumped ${w.jump.toFixed(2)} (${w.where})`] : []),
  ...(w.bend ? [`${name}: a knee at ${w.bend.toFixed(2)}`] : []),
]

/** The library's recorded movements, read from their file: those acts are what they are in the game. */
export function clips(file: string | URL = new URL('./clips/library.bin', import.meta.url)) {
  // (asked for only here: the page's own check of the acts reads this file too, and has its library already)
  const f = process.getBuiltinModule('node:fs').readFileSync(file)
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
}

/** where flesh gives way or a sleeve is thick, and a hand that lies on something (metres of the middle body) */
export const SOFT = 0.03
const push = [0, 0, 0] as unknown as Float64Array
/** Tells `see` how deep each arm is in the trunk and in the legs now (metres; `updateMatrixWorld` was called): by small shapes
 *  of its own on the bones as they are shown, not by those the arms were moved with. */
export function armsIn(m: Mannequin, mv: Mover, see: (deep: number, what: string) => void) {
  const T = m.info.tall
  const at = (b: Bone) => m.root!.worldToLocal((m.bones[b] as unknown as { getWorldPosition: (v: Vector3) => Vector3 }).getWorldPosition(new Vector3())).divideScalar(T)
  const legs = (['L', 'R'] as const).flatMap((s) => [[at(`thigh${s}`), at(`knee${s}`), 0.075, 0.053] as const, [at(`knee${s}`), at(`ankle${s}`), 0.05, 0.034] as const])
  for (const [n, s] of (['L', 'R'] as const).entries()) {
    const [e, w] = [at(`elbow${s}`), at(`wrist${s}`)]
    for (const [k, r] of [
      [0, 0.034],
      [0.35, 0.032],
      [0.7, 0.028],
      [1, 0.022],
    ] as const) {
      const p = e.clone().lerp(w, k)
      if (mv.body.off(n as 0 | 1, p.x, p.y, p.z, r - 0.012, push)) see(Math.hypot(push[0], push[1], push[2]), `${s} arm in the trunk`)
      for (const [x, y, r0, r1] of legs) {
        const u = y.clone().sub(x)
        const t = Math.max(0, Math.min(1, p.clone().sub(x).dot(u) / u.lengthSq()))
        see(r + r0 + (r1 - r0) * t - p.distanceTo(x.clone().addScaledVector(u, t)), `${s} arm in a leg`)
      }
    }
  }
}
