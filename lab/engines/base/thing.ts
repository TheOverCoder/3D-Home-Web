import { BufferAttribute, Group, Mesh, type BufferGeometry, type Material } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sculptMaterial, type V3 } from '../../../src/lib/sculpt'
import { partGeometry, type Structure } from '../../../src/models/structures'
import { wornOf, type Wear } from './wear'

// What the engines of places make (a house, a tree, a chair): the game's own parts and materials, so it goes into the
// game as it is, and is checked as every model there is.

/** How a door or a drawer goes: about an upright line through `hinge` by `swing` (radians about y: + takes what is to the
 *  hinge's −x out to +z), or `long` metres along `slide`. */
export type Moves = { hinge: V3; swing: number } | { slide: V3; long: number }
/** A place on a thing that something else uses: where one sits or stands to use it, where a lamp stands, a door's step,
 *  the handle of what opens, an edge to lean a hand on. Turned about y: the way who is there looks (0: +z). */
export type Mark = {
  kind: 'sit' | 'lie' | 'stand' | 'top' | 'door' | 'hang' | 'wall' | 'light' | 'handle' | 'lean'
  at: V3
  turn?: number
  /** how far round it is free (half its sides) */
  room?: [number, number]
  /** what is done there: an action's name in motion/acts.ts */
  act?: string
  /** of a door: how far back from here its leaf is, how high its sill and how tall it is (metres) */
  leaf?: { deep: number; sill: number; high: number }
  /** of a handle (its `at`: where a hand takes it, shut; `turn`: the way its front looks): which way it lies, how thick it
   *  is for a hand to close round (0: a hold for the finger tips), how what it is on goes (motion/open.ts), a place behind
   *  it where something is taken or put, and which door of its piece it is (furniture/doors.ts; in a room: of which piece) */
  along?: V3
  thick?: number
  moves?: Moves
  inside?: V3
  opens?: number
  item?: number
  /** of a place to stand that opens something: which of the places before it (motion/open.ts `standAt`) */
  way?: number
  /** of an edge to lean on, or a long handle: how far it runs to each side of `at` */
  wide?: number
}
export type Thing = {
  parts: Structure
  /** half its width and depth, and its height, for what stands beside it */
  size: V3
  /** what one bumps into: middle and half sides */
  solids?: { at: V3; half: V3 }[]
  marks?: Mark[]
  /** its door by itself, shut, where it is in the thing too: it turns about the upright line through `hinge` (radians about
   *  y) while somebody goes through it (place/stage.ts) */
  door?: { thing: Thing; hinge: V3; swing: number }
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
  // (parts of one material and one shadow are one mesh, whatever each is made of: a hinge costs no draw of its own)
  const by = new Map<string, { list: BufferGeometry[]; name: string; mat: Material; cast: boolean; takes: boolean }>()
  for (const [k, p] of Object.entries(t.parts)) {
    const g = partGeometry(p)
    if (!g.getAttribute('position')?.count) continue
    tris += trisOf(g)
    // (what is as new is drawn as the game draws it)
    if (t.wear) g.setAttribute('worn', new BufferAttribute(wornOf(t, k, g.getAttribute('position').count, p.is), 4, true))
    const mat = sculptMaterial(t.wear ? { ...p.material, worn: true } : p.material)
    const [cast, takes] = [p.castShadow ?? true, p.receiveShadow ?? true]
    const key = `${mat.uuid}|${cast}|${takes}|${!!g.index}|${Object.keys(g.attributes).sort().join()}`
    const own = by.get(key)
    if (own) own.list.push(g)
    else by.set(key, { list: [g], name: k, mat, cast, takes })
  }
  for (const { list, name, mat, cast, takes } of by.values()) {
    const m = new Mesh(list.length > 1 ? mergeGeometries(list) : list[0], mat)
    if (list.length > 1) for (const g of list) g.dispose()
    m.name = name
    m.castShadow = cast
    m.receiveShadow = takes
    root.add(m)
  }
  return { root, tris, draws: root.children.length }
}
export function discard(b: Built) {
  for (const m of b.root.children) (m as Mesh).geometry.dispose()
}
