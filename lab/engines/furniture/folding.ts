import type { Thing } from '../base/thing'
import type { Bench } from './bench'
import { plank, plankAt, post } from './form'
import type { Ctx } from './groups'
import type { Ask, Kind } from './kinds'
import { piece } from './engine'
import { Layout } from './layout'
import type { Design } from './looks'

// The folding screen one changes behind, in a bedroom that somebody lives in: three leaves stand round a small floor, and its
// fourth side, to the room, is shut by two folds that are drawn together while somebody is in it (../place/changing.ts moves
// them, so they are no part of the room). Three things and not one, so that the way in is free for the feet.

/** its floor inside, half: across and deep (metres); how high its leaves are, over any shoulders; how high over the floor they begin: the feet are seen */
export const FOLD = { x: 0.5, z: 0.45, h: 1.62, foot: 0.12, thick: 0.03 } as const
/** how much floor is left free before it */
const BEFORE = 0.6

function leaf(b: Bench, D: Design, a: Ask) {
  const f = D.frame
  const hw = a.w / 2
  for (const s of [-1, 1]) b.put(post(s * (hw - 0.016), 0, 0, a.h, 0.016, 0.014), f, { up: true })
  for (const y of [FOLD.foot, a.h - 0.03]) b.put(plankAt(0, y, 0, hw - 0.02, 0.028, 0.012, 0.004), f)
  const cloth = D.cloth.is === 'leather' ? D.linen : D.cloth
  b.put(plank(-hw + 0.028, hw - 0.028, FOLD.foot + 0.02, a.h - 0.05, -0.005, 0.005, 0), cloth, { plain: true })
  b.solid(-hw, hw, 0, a.h, -FOLD.thick / 2, FOLD.thick / 2)
}
const LEAF: Kind = { id: 'folding', label: 'פרגוד', group: 'small', layer: 'floor', w: [0.8, 1, 1.1], d: [0.03, 0.03, 0.03], h: [1.5, FOLD.h, 1.7], rows: [], make: leaf }
/** One of the two folds that shut it: narrow slats of its cloth on edge by edge, from its hinge (x 0) to the middle. */
const FOLDS: Kind = {
  ...LEAF,
  id: 'folds',
  make: (b, D, a) => {
    const n = 4
    const step = a.w / n
    const lean = 0.35
    for (let k = 0; k < n; k++) {
      const s = b.side(`slat ${k}`)
      leaf(s, D, { ...a, w: step / Math.cos(lean) + 0.012 })
      b.take(s, [(k + 0.5) * step, 0, 0], (k % 2 ? -1 : 1) * lean)
    }
  },
}
export const foldsOf = (D: Design, seed: number): Thing => piece(FOLDS, D, { w: FOLD.x + 0.01, h: FOLD.h }, seed, 0.7).done(6, false)

/** Stands it where it fits, its open side to the room: by a wall if it can, or anywhere. None where there is no wardrobe to
 *  take clothes from, or no room for it that leaves that one's doors free. */
export function folding({ L, d }: Ctx): boolean {
  const w = L.items.find((i) => i.kind === 'wardrobe')
  if (!w) return false
  const [ox, oz] = [Math.sin(w.turn) * 0.75, Math.cos(w.turn) * 0.75]
  const doors = { x0: w.x0 + Math.min(0, ox), x1: w.x1 + Math.max(0, ox), z0: w.z0 + Math.min(0, oz), z1: w.z1 + Math.max(0, oz) }
  const deep = FOLD.z * 2 + FOLD.thick
  const [hx, hz] = [L.hx - FOLD.x - 0.05, L.hz - FOLD.z - 0.05]
  // its middle, and which way its open side looks (as a wall's things do: 0 into the room from the back wall)
  const tries: [number, number, number][] = []
  for (const u of [1, -1, 0.5, -0.5, 0])
    tries.push([L.hx - FOLD.z - 0.05, u * hz, Layout.turnOf.right], [u * hx, -hz, Layout.turnOf.back], [-L.hx + FOLD.z + 0.05, u * hz, Layout.turnOf.left], [u * hx, hz, Layout.turnOf.front])
  const make = (name: string, w: number) => piece(LEAF, L.D, { w, h: FOLD.h, inRoom: true }, d.of(name)() * 1e6, L.fine)
  const [back, side] = [make('back leaf', FOLD.x * 2 + FOLD.thick), make('side leaf', deep)]
  for (const [x, z, turn] of tries) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const at = (a: number, b: number): [number, number] => [x + a * c + b * s, z - a * s + b * c]
    const box = (x0: number, x1: number, z0: number, z1: number) => {
      const [p, q] = [at(x0, z0), at(x1, z1)]
      return { x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), z0: Math.min(p[1], q[1]), z1: Math.max(p[1], q[1]), y0: L.fy + 0.02, y1: L.fy + 1.8 }
    }
    const inside = box(-FOLD.x, FOLD.x, -FOLD.z, FOLD.z)
    if (L.under(inside) !== 0 || !L.free(inside) || !L.free(box(-FOLD.x, FOLD.x, FOLD.z, FOLD.z + BEFORE))) continue
    const whole = box(-FOLD.x - FOLD.thick, FOLD.x + FOLD.thick, -FOLD.z - FOLD.thick, FOLD.z)
    if (whole.x0 < doors.x1 && whole.x1 > doors.x0 && whole.z0 < doors.z1 && whole.z1 > doors.z0) continue
    const n = L.items.length
    const o = { group: 'folding', gap: 0.01 }
    const all = [L.put('folding', back, ...at(0, -FOLD.z - FOLD.thick / 2), turn, o), ...[-1, 1].map((k) => L.put('folding', side, ...at(k * (FOLD.x + FOLD.thick / 2), 0), turn + Math.PI / 2, o))]
    if (all.every(Boolean)) {
      L.keep.push({ ...box(-FOLD.x, FOLD.x, -FOLD.z, FOLD.z + BEFORE), of: 'change', at: [x, z, turn] })
      return true
    }
    for (const i of L.items.splice(n)) L.tris -= i.tris
  }
  return false
}
