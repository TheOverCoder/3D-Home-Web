import { creator, lodge, posed, tools, type Guest, type Sewn } from '../../people/creator/app'
import type { Slot } from '../../people/engine/kit'
import clothes from '../clothes/engine'
import motion from '../motion/engine'
import { fitAll, usual, type Row, type Values } from '../base/rows'
import { settled } from '../base/engine'
import { Panel } from './panel'
import { $ } from './ui'

// Engines whose work is on the person who stands there: a garment sewn for them, and how they move.

/** A panel as the people's page takes it: the dice, the undo and the controls are its own. */
export const guestOf = <T>(p: Panel<T>): Guest => ({
  show: () => p.show(),
  surprise: () => p.surprise(),
  undo: () => p.undo(),
  redo: () => p.redo(),
  get back() {
    return p.back
  },
  get ahead() {
    return p.ahead
  },
})

let sewing: Panel<unknown> | null = null
let due = 0
/** the kind of garment each slot begins with */
const FIRST: Partial<Record<Slot, string>> = { top: 'top', bottom: 'trousers', over: 'jacket', neck: 'scarf', socks: 'socks', hat: 'hat', shoes: 'shoes' }
export const clothesPanel = () =>
  (sewing ??= new Panel(
    clothes,
    $('panel'),
    (r, live) => {
      // (a finger moves faster than anyone sews: while it moves, only now and then)
      clearTimeout(due)
      due = window.setTimeout(() => creator.sew({ values: r.values, style: r.style }), live ? 260 : 0)
    },
    tools,
    11,
  ))
export function clothesTab(on?: Slot) {
  const p = clothesPanel()
  const was = on && (creator.get().made?.[on] as Sewn | undefined)
  if (was) p.start({ v: clothes.v, engine: clothes.id, seed: 1, style: was.style, values: was.values })
  else if (on && FIRST[on]) p.start({ v: clothes.v, engine: clothes.id, seed: 1, values: settled(clothes, { ...usual(clothes.rows), kind: FIRST[on]! }) })
  lodge(guestOf(p))
  if (!was) creator.sew({ values: p.now.values, style: p.now.style })
}

let moving: Panel<unknown> | null = null
const go = (r: { values: Panel<unknown>['now']['values']; seed: number }) => {
  creator.stage.leave()
  creator.stage.move(r.values, r.seed)
}
/** what each way is a way of: the movement that shows it */
const SHOWN: Record<string, Values> = { act: { speed: 0 }, rest: { act: 'none', speed: 0 }, mood: {}, walk: { act: 'none', rest: 'stand', speed: 1.2 }, run: { act: 'none', rest: 'stand', speed: 3.2 }, stand: { act: 'none', rest: 'stand', speed: 0 }, sit: { act: 'none', rest: 'chair' }, floor: { act: 'none', rest: 'floor' }, arms: { act: 'none', rest: 'stand', speed: 0 } } // prettier-ignore
/** Whoever stands there, as they do it. */
const shows = (r: Row, id: string, now: Values) => {
  const how = SHOWN[r.key]
  return how && (() => posed(settled(motion, fitAll(motion.rows, { ...(r.key === 'act' ? { ...now, rest: 'stand' } : usual(motion.rows)), ...how, [r.key]: id })), r.key === 'mood'))
}
export const motionPanel = () => (moving ??= new Panel(motion, $('panel'), go, tools, 5, { pic: shows }))
export function motionTab() {
  const p = motionPanel()
  lodge(guestOf(p))
  go(p.now)
}
