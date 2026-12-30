import type { Mark, Thing } from '../base/thing'
import type { Values } from '../base/rows'
import { dice } from '../base/dice'
import { marksOf } from './acts'
import { ajarOf, kindOf, piece, setOf } from './engine'
import { spanAt, type Ask } from './kinds'
import { furnish } from './room'

// A door or a drawer that someone opens. Shut, it is part of its piece: one mesh a material, as ever. To open it the
// piece is made again with that one door apart: the piece without it, with what is behind it (a fridge's shelves, a
// cupboard's, a drawer's box), and the door as a thing of its own that can be moved (motion/open.ts says where). So only
// a door that moves or stands open costs draws of its own.

export type Ajar = { body: Thing; door: Thing; /** its handle: where, which way, how it goes, what is behind it */ handle: Mark }
const handleOf = (marks: Mark[], opens: number, item?: number) => marks.find((m) => m.kind === 'handle' && m.opens === opens && (item === undefined || m.item === item))
/** One piece of the furniture engine with one of its doors apart (`opens`: which, as its handle's mark says). */
export function ajar(v: Values, seed: number, opens = 0): Ajar | null {
  const k = kindOf(v.kind)
  const a: Partial<Ask> = { w: spanAt(k.w, v.wide as number), d: spanAt(k.d, v.deep as number), h: spanAt(k.h, v.tall as number) }
  for (const r of ['seats', 'sleeps', 'n', 'corner', 'dressed', 'cosy', 'extra'] as const) if (k.rows.includes(r)) Object.assign(a, { [r]: v[r] })
  const b = ajarOf(piece(k, setOf(v, seed), a, seed, (v.fine as number | undefined) ?? 1), opens)
  if (!b.leaf) return null
  b.marks = marksOf(k.id, b, dice(seed).of('acts'))
  const handle = handleOf(b.marks, opens)
  return handle ? { door: b.leaf.done(), body: b.done(), handle } : null
}
/** A whole room with one door of one piece apart: as its handle's mark says (`item`, `opens`). */
export function ajarRoom(v: Values, seed: number, at: { item: number; opens: number }): Ajar | null {
  const r = furnish(v, seed, at)
  const handle = handleOf(r.b.marks, at.opens, at.item)
  return r.b.leaf && handle ? { door: r.b.leaf.done(4, false), body: r.b.done(6, false), handle } : null
}
