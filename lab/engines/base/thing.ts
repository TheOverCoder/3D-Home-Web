import { BufferAttribute, Group, Mesh, type BufferGeometry } from 'three'
import { sculptMaterial, type V3 } from '../../../src/lib/sculpt'
import { partGeometry, type Structure } from '../../../src/models/structures'
import { wornOf, type Wear } from './wear'

// What the engines of places make (a house, a tree, a chair): the game's own parts and materials, so it goes into the
// game as it is, and is checked as every model there is.

/** A place on a thing that something else uses: where one sits or stands to use it, where a lamp stands, a door's step.
 *  Turned about y: the way who is there looks (0: +z). */
export type Mark = {
  kind: 'sit' | 'lie' | 'stand' | 'top' | 'door' | 'hang' | 'wall' | 'light'
  at: V3
  turn?: number
  /** how far round it is free (half its sides) */
  room?: [number, number]
  /** what is done there: an action's name in motion/acts.ts */
  act?: string
}
export type Thing = {
  parts: Structure
  /** half its width and depth, and its height, for what stands beside it */
  size: V3
  /** what one bumps into: middle and half sides */
  solids?: { at: V3; half: V3 }[]
  marks?: Mark[]
  /** how it is kept (wear.ts); none: as new */
  wear?: Wear
  /** leaves and grass that move in the wind: how much, by part */
  sway?: Record<string, number>
}
export type Built = { root: Group; tris: number; draws: number }
const trisOf = (g: BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3
export const thingTris = (t: Thing) => Object.values(t.parts).reduce((s, p) => s + trisOf(p.shape.geometry()), 0)
export function build(t: Thing): Built {
  const root = new Group()
  let tris = 0
  for (const [k, p] of Object.entries(t.parts)) {
    const g = partGeometry(p)
    if (!g.getAttribute('position')?.count) continue
    // (what is as new is drawn as the game draws it)
    if (t.wear) g.setAttribute('worn', new BufferAttribute(wornOf(t, k, g.getAttribute('position').count, p.is), 4, true))
    const m = new Mesh(g, sculptMaterial(t.wear ? { ...p.material, worn: true } : p.material))
    m.name = k
    m.castShadow = p.castShadow ?? true
    m.receiveShadow = p.receiveShadow ?? true
    tris += trisOf(g)
    root.add(m)
  }
  return { root, tris, draws: root.children.length }
}
export function discard(b: Built) {
  for (const m of b.root.children) (m as Mesh).geometry.dispose()
}
