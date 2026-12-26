import type { Slot, Spec } from './kit'

// What goes over what, and what does not go together. The same words for the maker (which pairs to work out) and for the
// person being dressed.

export type Card = Omit<Spec, 'make'>
/** Does `o` cover `i` when both are worn? */
export function goesOver(o: Card, i: Card): boolean {
  const s: Slot = o.slot
  switch (i.slot) {
    case 'head':
      return s === 'hair' || s === 'hat' || s === 'top' || s === 'over' || s === 'neck'
    case 'body':
      return s === 'hair' || s === 'hat' || s === 'neck' || s === 'socks' || s === 'top' || s === 'bottom' || s === 'over' || s === 'shoes' || s === 'hands' || s === 'wrist' || s === 'jewel'
    case 'socks':
      return s === 'bottom' || s === 'shoes'
    case 'top':
      return s === 'over' || s === 'back' || (s === 'bottom' && !!i.tuck)
    case 'bottom':
      return s === 'over' || (s === 'top' && !o.tuck) || (s === 'shoes' && !!i.slim)
    case 'shoes':
      return s === 'bottom' && !o.slim
    case 'neck':
      return s === 'over' && !!i.tuck
    case 'hair':
      return s === 'hat'
    // (a cuff over the glove or the watch, a collar over the chain)
    case 'hands':
    case 'wrist':
      return s === 'top' || s === 'over'
    case 'jewel':
      return s === 'top' || s === 'over' || s === 'neck'
    case 'over':
      return s === 'back'
    default:
      return false
  }
}
/** Why the two are not worn together (null: they are). */
export function clash(a: Card, b: Card): 'instead' | 'bulk' | 'collar' | null {
  if (a.instead?.includes(b.slot) || b.instead?.includes(a.slot)) return 'instead'
  const [o, i] = goesOver(a, b) ? [a, b] : [b, a]
  if (goesOver(o, i) && o.takes && (i.bulk ?? 1) > o.takes) return 'bulk'
  const tag = (c: Card, t: string) => !!c.tags?.includes(t)
  const pair = (x: string, y: string) => (tag(a, x) && tag(b, y)) || (tag(a, y) && tag(b, x))
  if (pair('hood', 'collar') || pair('hood', 'round') || pair('tie', 'plain') || pair('bib', 'out') || pair('bib', 'suit') || pair('tall', 'wide')) return 'collar'
  return null
}
