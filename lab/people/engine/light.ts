import { BufferAttribute } from 'three'
import { lighter, ready } from '../sdf'
import type { Cut, Person } from './assemble'

// The same person for whoever stands further off: fewer triangles on the same corners, so it is only another index.

type Index = Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>
/** Triangles `i` thinned to about `want`, over the same corners: places, normals, colours. `error`: how far off a place may be (metres). */
async function thin(at: Float32Array, n: Float32Array, c: Uint8Array, i: ArrayLike<number>, want: number, error: number): Promise<Index> {
  await ready
  const count = at.length / 3
  const marks = new Float32Array(count * 3)
  for (let k = 0; k < count; k++) for (let a = 0; a < 3; a++) marks[k * 3 + a] = (c[k * 4 + a] / 255) * 0.8
  const out = lighter(at, n, Uint32Array.from(i), marks, 3, want, error, 0.01)
  return count > 65535 ? Uint32Array.from(out) : Uint16Array.from(out)
}
/** A person's triangles thinned to about `want`. */
export async function thinner(p: Person, want: number, error: number): Promise<BufferAttribute> {
  const g = p.mesh.geometry
  const of = (name: string) => g.getAttribute(name).array
  return new BufferAttribute(await thin(of('position') as Float32Array, of('normal') as Float32Array, of('aA') as Uint8Array, g.index!.array, want, error), 1)
}
/** From how far each is drawn (metres, on a phone upright), with its triangles. */
export const FAR = [
  { from: 0, want: Infinity, error: 0 },
  { from: 4.5, want: 9000, error: 0.004 },
  { from: 10, want: 3500, error: 0.01 },
  { from: 22, want: 1200, error: 0.025 },
] as const
/** The lighter selves of one who is only cut yet, for `levels`. */
export async function lights(c: Cut): Promise<Index[]> {
  const out: Index[] = []
  for (const f of FAR.slice(1)) out.push(await thin(c.P, c.N, c.A, c.I, f.want, f.error))
  return out
}
/** A person with their lighter selves ready; `at(distance)` draws the right one. */
export async function levels(p: Person) {
  const all: BufferAttribute[] = []
  for (const f of FAR.slice(1)) all.push(await thinner(p, f.want, f.error))
  return levelsOf(p, all)
}
/** The same, of those that are made already (`lights`). */
export function levelsOf(p: Person, lighter: readonly BufferAttribute[]) {
  const all = [p.mesh.geometry.index!, ...lighter]
  let now = 0
  const draw = (k: number) => {
    p.mesh.geometry.setIndex(all[(now = k)])
    // (single hairs near by, their sculpted self from afar)
    if (!p.sway.tress) return
    p.sway.close = p.sway.tress.visible = !k
    p.mesh.geometry.setDrawRange(0, k ? Infinity : p.bare)
  }
  return {
    tris: all.map((i) => i.count / 3),
    now: () => now,
    at(distance: number) {
      let k = 0
      for (let j = 1; j < FAR.length; j++) if (distance > FAR[j].from * (j > now ? 1.06 : 0.94)) k = j
      if (k !== now) draw(k)
    },
    set(k: number) {
      draw(k)
    },
  }
}
