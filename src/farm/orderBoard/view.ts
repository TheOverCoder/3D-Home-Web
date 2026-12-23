import { clock } from '../../lib/time'
import type { ArtId } from '../../ui/art'
import { OFFICE_UPGRADES, orderSlots, orderWait, produceById, type OfficeUpgradeId, type ProduceId } from '../data'
import type { Order, OrderSlot } from '../orders'

// What the order board draws (./OrdersBoard.tsx), with nothing of the farm in it: the game fills it from the farm
// (src/farm/OrdersPanel.tsx), the design lab from sample data (lab/boards/orders). The few sums the board makes from it
// — what Put in would move now, an office upgrade's now → next — are here, pure.

/** The board as it stands. */
export interface OrdersView {
  /** its places: an order, or the seconds to a new one */
  slots: OrderSlot[]
  /** what the silo and the barn hold (of what the orders ask, at least) */
  inv: Partial<Record<ProduceId, number>>
  /** how long a place waits for a new order after a decline, in seconds (its ring runs down from it) */
  wait: number
  /** the office's two upgrades */
  office: OfficeRow[]
  coins: number
  /** a chapter's request (src/farm/people/chapters.ts), pinned above the places: no clock, no ×; none: none */
  requests?: Order[]
  /** the places whose order was just declined and can still be had back (SPECIAL_KEY: the special order) */
  undo?: readonly number[]
  /** the special order's plank, above the places (src/farm/special.ts); none: the board has none (the design lab's) */
  special?: SpecialPlank
}

/** The special order's plank: not open yet (the level it opens at), waiting for the next (the seconds left, of how
 *  many), or an order — with the most its tip can be, and what its button does: `fill` (goods still to put in), `go`
 *  (full, and the tractor at home: Drive) or `tractor` (full, but the tractor is out with the crates). */
export type SpecialPlank =
  { kind: 'locked'; level: number } | { kind: 'wait'; left: number; every: number } | { kind: 'order'; order: Order; tip: number; tips: number; drive: 'fill' | 'go' | 'tractor' }

/** The special order's plank from how it stands on the farm (the game's `specialNow`) and the level it opens at. */
export function specialPlank(
  now: { open: boolean; order: Order | null; next: number; tip: number; tips?: number; drive: 'go' | 'fill' | 'tractor' | null },
  level: number,
  every: number,
): SpecialPlank {
  if (!now.open) return { kind: 'locked', level }
  if (!now.order) return { kind: 'wait', left: now.next, every }
  return { kind: 'order', order: { ...now.order, lines: now.order.lines.map((l) => ({ ...l })) }, tip: now.tip, tips: now.tips ?? 1, drive: now.drive ?? 'fill' }
}

/** The key the special order goes by in the presses (`OrdersActions`): Put in fills it, Send drives it, × declines. */
export const SPECIAL_KEY = 1000

/** What the board's presses do; each says whether it did anything (Put in: how many went in). `k` is a place of the board,
 *  or, below 0, a request pinned above them (−1 the first: `requestKey`). */
export interface OrdersActions {
  put: (k: number) => number
  send: (k: number) => boolean
  decline: (k: number) => boolean
  /** has a declined order back (`OrdersView.undo`) */
  undo?: (k: number) => boolean
  buy: (id: OfficeUpgradeId) => boolean
  /** the way on for an order with nothing in store to put in (none given: the design lab's, where nothing leads out) */
  way?: (o: Order) => OrderWay
  /** follow this order (its chip at the top of the screen: src/farm/FollowChip.tsx) */
  follow?: (o: Order) => void
}

/** The way on for an order with nothing in store to put in: a walk to the first thing that can be done for it (its
 *  picture, and in words what it is), a remote's panel opened from afar, or none, and why. */
export type OrderWay = { kind: 'walk'; pic: string; say: string; run: () => void } | { kind: 'open'; words: string; pic: string; run: () => void } | { kind: 'none'; why: string }

/** An office upgrade as its row shows it: its level, what it changes now → after the next step, its price. */
export interface OfficeRow {
  id: OfficeUpgradeId
  pic: ArtId
  name: string
  blurb: string
  /** steps bought */
  level: number
  max: boolean
  now: string
  next: string
  price: number
}

/** A countdown as the game's clock writes it (src/lib/time.ts): 9:58, rounded up. */
export { clock }

/** A good's name, one or many. */
export const nameOf = (good: ProduceId, n: number) => (n === 1 ? produceById(good).name : produceById(good).plural)

/** The office's upgrades at these levels (the game's officeLevel, officePrice, officeMaxed: each step dearer). */
export const officeRows = (levels: Record<OfficeUpgradeId, number>): OfficeRow[] =>
  (['slots', 'wait'] as const).map((id) => {
    const def = OFFICE_UPGRADES[id]
    const level = levels[id]
    const show = (l: number) => (id === 'slots' ? `${orderSlots(l)} at a time` : clock(orderWait(l)))
    return {
      id,
      pic: id === 'slots' ? 'clipboard' : 'hourglass-done',
      name: def.name,
      blurb: def.blurb,
      level,
      max: level >= def.levels,
      now: show(level),
      next: show(level + 1),
      price: def.price + def.priceStep * level,
    }
  })

/** What Put in would move into an order now, good by good (the pegs it would fill: the next press seen before it is
 *  made). The game's fillOrder moves the same. */
export const goingIn = (inv: Partial<Record<ProduceId, number>>, o: Order): [ProduceId, number][] =>
  o.lines.map((l) => [l.good, Math.min(Math.max(0, l.want - l.have), inv[l.good] ?? 0)] as [ProduceId, number]).filter(([, n]) => n > 0)

/** How many goods Put in would move now. */
export const canPut = (inv: Partial<Record<ProduceId, number>>, o: Order) => goingIn(inv, o).reduce((n, [, k]) => n + k, 0)

/** The key a request pinned above the board goes by in the presses (`OrdersActions`): −1 for the first, −2 the next. */
export const requestKey = (i: number) => -1 - i
/** The request a key below 0 names (its place among the requests). */
export const requestOf = (k: number) => -1 - k
