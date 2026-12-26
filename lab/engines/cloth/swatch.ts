import { BufferAttribute, Mesh, PlaneGeometry, SphereGeometry, type BufferGeometry } from 'three'
import { material } from '../../people/draw'
import type { Cloth } from '../../people/engine/recipe'
import { KIND, type Kind } from '../../people/piece'
import { bytesOf, rgbOf } from './bytes'
import { PLACES } from './prints'

// A piece of cloth to look at by itself: hung in folds, flat, or over a ball. What the page shows of a cloth, and what its
// pictures are taken of. Drawn with the very material people wear.

/** A cloth in words: its kind, its colours (ground and second) and the rest of what a recipe says of it. */
export type Fabric = { kind: Kind; colors: string[]; cloth: Cloth }
export type Hung = 'drape' | 'flat' | 'ball'

/** What the material reads of a cloth, on each corner of a geometry that has `uv` in metres. `seam`: how far from an edge
 *  and along it (metres). A print is put round uv 0, 0. */
export function paint(g: BufferGeometry, q: Fabric, uv: (k: number) => [number, number], seam: (k: number) => [number, number, number, number]) {
  const n = g.getAttribute('position').count
  const print = q.cloth.print && { ...q.cloth.print, at: 'chest' as const }
  const b = bytesOf({ ...q.cloth, print })
  // (a print knows its place by how high it is on a garment)
  const up = print ? PLACES.chest.y : 0
  const same: [string, number[], boolean][] = [
    ['aA', [...rgbOf(q.colors[0]), 255], true],
    ['aB', [...rgbOf(q.colors[1] ?? q.colors[0]), 0], true],
    ['aT', b.aT, false],
    ['aC', b.aC, true],
    ['aE', b.aE, true],
  ]
  for (const [name, v, part] of same) {
    const a = new Uint8Array(n * 4)
    for (let k = 0; k < n; k++) a.set(v, k * 4)
    g.setAttribute(name, new BufferAttribute(a, 4, part))
  }
  const u = new Int16Array(n * 3)
  const s = new Int16Array(n * 4)
  for (let k = 0; k < n; k++) {
    const [x, y] = uv(k)
    u.set([Math.round(x * 4000), Math.round((y + up) * 4000), KIND[q.kind] + b.add], k * 3)
    s.set(
      seam(k).map((v) => Math.max(-32767, Math.min(32767, Math.round(v * 16000)))),
      k * 4,
    )
  }
  g.setAttribute('aUv', new BufferAttribute(u, 3))
  g.setAttribute('aS', new BufferAttribute(s, 4))
}
/** `wide` by `high` metres of it, its lowest edge hemmed and a seam down its side. */
export function swatch(q: Fabric, how: Hung = 'drape', wide = 0.5, high = 0.5): Mesh {
  let g: BufferGeometry
  if (how === 'ball') {
    const r = wide / 2
    g = new SphereGeometry(r, 64, 40)
    const p = g.getAttribute('position')
    const at = g.getAttribute('uv')
    const round = Math.round((r * Math.PI * 2) / 0.0625) * 0.0625
    paint(
      g,
      q,
      (k) => [at.getX(k) * round, p.getY(k)],
      () => [2, 0, 2, 0],
    )
  } else {
    const flat = how === 'flat'
    g = new PlaneGeometry(wide, high, flat ? 1 : 72, flat ? 1 : 24)
    const p = g.getAttribute('position')
    const own: [number, number][] = []
    for (let k = 0; k < p.count; k++) {
      const [x, y] = [p.getX(k), p.getY(k)]
      own.push([x, y])
      if (flat) continue
      const down = 0.5 - y / high
      const deep = 0.012 + 0.03 * down
      const s = (x / wide) * Math.PI * 2
      p.setXYZ(k, x * (0.86 + 0.1 * down), y, deep * (Math.sin(s * 2.5 + 0.6 + 0.5 * down) + 0.35 * Math.sin(s * 5.5 + 1.8 * down)))
    }
    g.computeVertexNormals()
    const side = wide * 0.3
    paint(
      g,
      q,
      (k) => own[k],
      (k) => [own[k][1] + high / 2 - 0.009, own[k][0], own[k][0] - side, own[k][1]],
    )
  }
  const m = new Mesh(g, material())
  m.castShadow = m.receiveShadow = true
  return m
}
