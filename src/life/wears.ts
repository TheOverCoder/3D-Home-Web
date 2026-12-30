import { dice } from '../lib/dice'
import { arrives, moveAt } from './read'
import { DAY, HOUR, type Move, type Offer, type Person, type Scene, type Site, type World } from './rows'

// What somebody wears when, out of their written day: by what they set off to. Only the word of the occasion; the clothes
// themselves are whoever's who draws them (in the lab: the person's closet). Clothes are changed only where nobody sees it:
// at home, out of sight, or behind the screen by a wardrobe (`CHANGE`). Between two such moments they stay as they are.
// Pure, as all that reads a day is.

export const OCCASIONS = ['plain', 'work', 'sport', 'out', 'cold', 'sleep', 'robe'] as const
export type Occasion = (typeof OCCASIONS)[number]
/** What it is about: the word a page tells it by. */
export type Because = 'plain' | 'work' | 'sport' | 'party' | 'cold' | 'rain' | 'sleep' | 'lazy' | 'bath'
export type Wear = {
  what: Occasion
  because: Because
  /** when they changed into it, or will (real seconds; a day's first: when the list begins) */
  from: number
  /** changed behind the screen, in a room that is open to view; none: out of sight */
  seen?: true
}
/** the act of changing behind the screen, and how far through it the clothes are others */
export const CHANGE = 'change'
export const SWAP = 0.5
/** the months one is cold in outside */
const COLD: ReadonlySet<number> = new Set([12, 1, 2])
/** so many people, on any one day, stay in what they slept in until noon */
export const LAZY = 0.1
const NOON = 12 * HOUR
/** what is done for less than this is no reason to dress for it (real seconds) */
const LEAST = 15
/** sport is dressed for where it is so much of what they do till they may change again: nobody is in shorts all day for one run */
const SPORT = 0.3

type Sky = { /** it rains then */ rain?: (t: number) => boolean }
type Known = { rows: Map<string, Offer | Scene>; sites: Map<string, Site> }
const known = new WeakMap<object, Known>()
function knownOf(w: World): Known {
  let k = known.get(w.sites)
  if (!k) known.set(w.sites, (k = { rows: new Map([...w.rows.offers, ...w.rows.scenes].map((o) => [o.id, o])), sites: new Map(w.sites.map((s) => [s.id, s])) }))
  return k
}
const rowOf = (w: World, m: Move) => knownOf(w).rows.get(m.offer ?? m.scene ?? '')
const isHome = (w: World, p: Person, m: Move) => !!m.hides && (m.site === p.home || knownOf(w).sites.get(m.site ?? '')?.sort === 'home')
/** Whoever washes behind a door or a curtain comes out in a robe. */
const isBath = (w: World, m: Move) => !!m.hides && !!m.offer && !!rowOf(w, m)?.tags?.includes('wash')
/** When clothes may be changed in a move; null: not in this one. */
function chance(w: World, p: Person, m: Move): number | null {
  const there = arrives(m)
  if (there >= m.to) return null
  if (isHome(w, p, m) || isBath(w, m)) return there
  return m.act === CHANGE ? there + (m.to - there) * SWAP : null
}
/** What one thing they do asks clothes for; null: nothing of its own. */
function asks(w: World, m: Move): [Occasion, Because] | null {
  const o = rowOf(w, m)
  if (!o || m.hides || m.to - arrives(m) < LEAST) return null
  const inside = 'in' in o ? o.in : undefined
  if (inside?.some((a) => a === 'party' || a === 'bar')) return ['out', 'party']
  if (o.tags?.includes('sport')) return ['sport', 'sport']
  if (o.need === 'sleep') return ['sleep', 'sleep']
  return 'life' in o && o.life && o.need === 'work' ? ['work', 'work'] : null
}
/** What they put on in move `k` of their list, for all they do until they may change again. */
function dresses(w: World, p: Person, l: readonly Move[], k: number, at: number, sky: Sky): Pick<Wear, 'what' | 'because'> {
  let [first, bath]: [[Occasion, Because] | null, boolean] = [null, k >= 0 && isBath(w, l[k])]
  let [out, sport, all] = [-1, 0, 0]
  for (const m of l.slice(k + 1)) {
    if (!m.hides) {
      const [a, secs] = [asks(w, m), Math.max(0, m.to - arrives(m))]
      all += secs
      if (a?.[0] === 'sport') sport += secs
      else first ??= a
      const s = m.site ? knownOf(w).sites.get(m.site) : undefined
      if (out < 0 && !s?.roof) out = m.from
    }
    if (chance(w, p, m) !== null) break
  }
  if (first && first[0] !== 'work') return { what: first[0], because: first[1] }
  if (sport > SPORT * all) return { what: 'sport', because: 'sport' }
  // (in the cold and the rain a coat goes over the work too)
  if (out >= 0 && sky.rain?.(at)) return { what: 'cold', because: 'rain' }
  if (out >= 0 && COLD.has(w.month ?? 0)) return { what: 'cold', because: 'cold' }
  if (first) return { what: first[0], because: first[1] }
  if (bath && out < 0) return { what: 'robe', because: 'bath' }
  const day = Math.floor(at / DAY)
  if (at - day * DAY < NOON && dice(w.n).of('lazy').of(p.id).of(day).yes(LAZY)) return { what: 'sleep', because: 'lazy' }
  return { what: 'plain', because: 'plain' }
}
/** What they wear at a moment of their list, or are dressed in by then where nobody sees them. */
export function wears(w: World, p: Person, l: readonly Move[], t: number, sky: Sky = {}): Wear {
  let k = moveAt(l, t)
  for (; k >= 0; k--) {
    const at = chance(w, p, l[k])
    if (at === null || at > t) continue
    // (asleep at home: that is what is told of it, though what they come out in lies ready)
    if (l[k].hides && t < l[k].to && rowOf(w, l[k])?.need === 'sleep') return { what: 'sleep', because: 'sleep', from: at }
    return { ...dresses(w, p, l, k, l[k].hides ? l[k].to : at, sky), from: at, ...(l[k].hides ? {} : { seen: true }) }
  }
  return { ...dresses(w, p, l, -1, l[0]?.from ?? 0, sky), from: l[0]?.from ?? 0 }
}
/** What they will be seen in after the next moment they may change, as far as their list is written; null: no such moment. */
export function wearsNext(w: World, p: Person, l: readonly Move[], t: number, sky: Sky = {}): Wear | null {
  // (whoever is out of sight now comes out in it)
  for (let k = moveAt(l, t); k < l.length; k++) {
    const at = chance(w, p, l[k])
    if (at === null || (at <= t && !(l[k].hides && t < l[k].to))) continue
    return { ...dresses(w, p, l, k, l[k].hides ? l[k].to : at, sky), from: at, ...(l[k].hides ? {} : { seen: true }) }
  }
  return null
}
