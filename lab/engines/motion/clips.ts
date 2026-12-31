import { bring } from '../../people/engine/bring'
import { ARM, B, type Figure } from './figure'
import type { Step } from './gait'
import { arr, clamp, mix, qMix, qSet, qTurn, type Arr } from './math'
import type { Pose } from './pose'
import type { Solver } from './solve'

// Recorded clips (clips/CREDITS.md): one file with all of them, fetched when the first is wanted. A clip has no size: its
// turns are over a body standing with its arms down, its hips' way is in legs' lengths and its feet are places on the
// floor, so a child and a tall man both stand on theirs.

/** numbers a key: eleven turns, two hands' curl, the hips' way, and for each foot x z lift roll turn knee stands */
const PER = 11 * 4 + 2 + 3 + 2 * 7
const TRUNK = [B.hips, B.spine, B.chest, B.neck, B.head]
export type Clip = { id: string; long: number; keys: number; loop: boolean; at: number; v: Int16Array }
const all = new Map<string, Clip>()
export const clipOf = (id: string): Clip | null => all.get(id) ?? null
export const clipIds = () => [...all.keys()]
/** Reads the clips' file (clips/library.bin). Until it is there, an action that has a clip is done by its keys. */
export function readClips(file: ArrayBuffer) {
  const n = new DataView(file).getUint32(0, true)
  let at = 4 + n
  for (const c of JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, n))) as Omit<Clip, 'at' | 'v'>[]) {
    all.set(c.id, clear({ ...c, at: 0, v: new Int16Array(file, at, c.keys * PER).slice() }))
    at += c.keys * PER * 2
  }
}
/** A foot between two places it stands on is really off the floor: in the recordings some go along it. */
function clear(c: Clip): Clip {
  const { v, keys } = c
  for (const j of [49, 56]) {
    const at = (k: number, n: number) => (((k % keys) + keys) % keys) * PER + j + n
    const down = (k: number) => v[at(k, 6)] > 4096
    for (let k = 0; k < keys; k++) {
      if (down(k) || (k > 0 && !down(k - 1))) continue
      let n = 1
      while (k + n < keys && !down(k + n)) n++
      // (from the last key it stands to the first it stands again; at a clip's ends it may stay up)
      let far = 0
      for (let i = k; i < k + n; i++) far += i > 0 ? Math.hypot(v[at(i, 0)] - v[at(i - 1, 0)], v[at(i, 1)] - v[at(i - 1, 1)]) / 8192 : 0
      const lift = Math.min(0.035, far * 0.35) * 8192
      for (let i = k; i < k + n; i++) {
        const least = lift * Math.min(1, 1.6 * Math.sin((Math.PI * (i - k + 1)) / (n + 1)))
        if (v[at(i, 2)] < least) v[at(i, 2)] = least
      }
    }
  }
  return c
}
/** The library from where the page has it; a second call finds it read. */
export async function loadClips(url: string) {
  if (!all.size) readClips(await bring(url))
}
const A = arr(PER)
const Z = arr(PER)
const F = arr(PER)
const read = (c: Clip, key: number, o: Arr) => {
  const i = key * PER
  for (let k = 0; k < PER; k++) o[k] = c.v[i + k] / 8192
}
/** The clip at `u` (0 to 1) as turns in the body and as feet. `whole`: the hips and feet too; else what goes over a rest. */
export function playClip(c: Clip, u: number, body: Solver, f: Figure, p: Pose, want: Step[], left: boolean, lean: number, bow: number, whole = true, ground = -1) {
  const x = u * (c.loop ? c.keys : c.keys - 1)
  const i = Math.min(c.keys - 1, Math.floor(x))
  const h = x - i
  read(c, i, A)
  read(c, c.loop ? (i + 1) % c.keys : Math.min(c.keys - 1, i + 1), Z)
  const size = f.leg / 0.815
  const flip = left ? -1 : 1
  const o = body.c
  // (the hips go on with what the legs do)
  if (!whole) body.trunk(p, lean, bow)
  // the trunk, with this person's own way of standing over it
  for (let b = whole ? 0 : 1; b < 5; b++) {
    const to = TRUNK[b] * 4
    qMix(o, to, A, b * 4, Z, b * 4, h)
    if (left) qSet(o, to, o[to], -o[to + 1], -o[to + 2], o[to + 3])
  }
  qTurn(o, B.spine * 4, 0, lean * 0.45 + p.bx * 0.5)
  qTurn(o, B.chest * 4, 0, lean * 0.55 + p.bx * 0.5)
  qTurn(o, B.chest * 4, 1, p.by)
  qTurn(o, B.neck * 4, 0, bow * 0.6 + p.nx * 0.4)
  qTurn(o, B.neck * 4, 1, p.ny * 0.4)
  qTurn(o, B.head * 4, 0, bow * 0.4 + p.nx * 0.6)
  qTurn(o, B.head * 4, 1, p.ny * 0.6)
  qTurn(o, B.head * 4, 2, p.nz)
  for (let s = 0; s < 2; s++) {
    const from = 5 + (left ? 1 - s : s) * 3
    for (let b = 0; b < 3; b++) {
      const to = ARM[s][b] * 4
      qMix(o, to, A, (from + b) * 4, Z, (from + b) * 4, h)
      if (left) qSet(o, to, o[to], -o[to + 1], -o[to + 2], o[to + 3])
    }
    const n = ARM[s][3] * 4
    const cu = 44 + (left ? 1 - s : s)
    qSet(o, n, 0, 0, 0, 1)
    qTurn(o, n, 2, (s ? 1 : -1) * clamp(mix(A[cu], Z[cu], h), 0, 1.7))
  }
  if (whole) {
    // (sitting on the ground, they do it where everyone does: behind where their feet stood)
    let dz = 0
    if (ground >= 0) {
      read(c, 0, F)
      dz = -ground * f.leg - F[48] * size
    }
    body.hip[0] = (mix(A[46], Z[46], h) * flip + p.hx) * size
    body.hip[1] = (mix(A[47], Z[47], h) + p.hy) * size
    body.hip[2] = (mix(A[48], Z[48], h) + p.hz) * size + dz
    for (let s = 0; s < 2; s++) {
      const j = 49 + (left ? 1 - s : s) * 7
      const w = want[s]
      w.x = mix(A[j], Z[j], h) * size * flip
      w.z = mix(A[j + 1], Z[j + 1], h) * size + dz
      w.y = mix(A[j + 2], Z[j + 2], h) * size
      w.p = mix(A[j + 3], Z[j + 3], h)
      const d = Z[j + 4] - A[j + 4]
      w.yaw = (A[j + 4] + (d - Math.PI * 2 * Math.round(d / (Math.PI * 2))) * h) * flip
      w.kn = mix(A[j + 5], Z[j + 5], h)
      w.down = A[j + 6] > 0.5 && Z[j + 6] > 0.5
      w.air = 0
    }
  }
  body.stand()
  body.hang()
}
