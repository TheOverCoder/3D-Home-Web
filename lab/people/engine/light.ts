import { BufferAttribute } from 'three'
import { lighter, ready } from '../sdf'
import type { Person } from './assemble'

// The same person for whoever stands further off: fewer triangles on the same corners, so it is only another index.

/** A person's triangles thinned to about `want`. `error`: how far off a place may be (metres). */
export async function thinner(p: Person, want: number, error: number): Promise<BufferAttribute> {
  await ready
  const g = p.mesh.geometry
  const at = g.getAttribute('position').array as Float32Array
  const n = g.getAttribute('normal').array as Float32Array
  const c = g.getAttribute('aA').array as Uint8Array
  const count = at.length / 3
  const marks = new Float32Array(count * 3)
  for (let k = 0; k < count; k++) for (let a = 0; a < 3; a++) marks[k * 3 + a] = (c[k * 4 + a] / 255) * 0.8
  const i = lighter(at, n, Uint32Array.from(g.index!.array), marks, 3, want, error, 0.01)
  return new BufferAttribute(count > 65535 ? i : Uint16Array.from(i), 1)
}
/** From how far each is drawn (metres, on a phone upright), with its triangles. */
export const FAR = [
  { from: 0, want: Infinity, error: 0 },
  { from: 4.5, want: 9000, error: 0.004 },
  { from: 10, want: 3500, error: 0.01 },
  { from: 22, want: 1200, error: 0.025 },
] as const
/** A person with their lighter selves ready; `at(distance)` draws the right one. */
export async function levels(p: Person) {
  const full = p.mesh.geometry.index!
  const all = [full]
  for (const f of FAR.slice(1)) all.push(await thinner(p, f.want, f.error))
  let now = 0
  return {
    tris: all.map((i) => i.count / 3),
    now: () => now,
    at(distance: number) {
      let k = 0
      for (let j = 1; j < FAR.length; j++) if (distance > FAR[j].from * (j > now ? 1.06 : 0.94)) k = j
      if (k !== now) p.mesh.geometry.setIndex(all[(now = k)])
    },
    set(k: number) {
      p.mesh.geometry.setIndex(all[(now = k)])
    },
  }
}
