import type { Person } from '../../../src/life/rows'
import { isCharacter } from '../../../src/life/temper'
import { tasteIn, type Taste } from '../../../src/life/self'
import { kilosAt, sheetOf, tagsIn, type Body, type Hand, type Sheet } from '../../../src/life/who'
import { anyone, type Locks } from '../../people/engine/dress'
import { heights, MOST, type Figure, type Wish } from '../../people/engine/people'
import type { Card } from '../../people/engine/rules'
import { isGrown, isWoman } from '../../people/engine/touches'
import { selfIn } from '../../people/engine/self'
import { dice } from '../base/dice'
import { kilosOf, strongIn } from '../motion/load'
import { waysFor } from '../motion/ways'
import { NAMES } from './lives'

// Between the made body and the sheet (src/life/who.ts): a figure read as the sheet needs it, how fit it is, a strength set by
// hand turned back into a body, and a sheet as a person of a living world. A random person is one call: `someone`. What is
// kept of them is the wish with its `who`; the sheet is read from that again, always the same (`sheetIn`).

/** How fit they are, over what their size, age and muscle give (1: as most are): the dice stay between these. */
const FORM = [0.6, 1.15] as const
const formOf = (seed: number) => {
  const k = dice(seed).of('who').of('form').bell()
  return k < 0 ? 1 + k * (1 - FORM[0]) : 1 + k * (FORM[1] - 1)
}
/** The figure and the form that lift what a level asks: the muscle goes as far as a body goes (or stays, where a hand set it),
 *  and the form makes up the rest. The same whatever muscle it began with. */
function made(f: Figure, level: number, keeps: boolean): { figure: Figure; form: number } {
  const kg = kilosAt(level)
  const at = (muscle: number) => strongIn({ ...f, muscle })
  let { muscle } = f
  if (!keeps && kg < at(0)) muscle = Math.max(-1, -(1 - kg / at(0)) / (1 - FORM[0]))
  else if (!keeps) {
    let [lo, hi]: [number, number] = [0, isGrown(f) ? MOST.muscle : 1]
    for (let k = 0; k < 20; k++) {
      const mid = (lo + hi) / 2
      if (at(mid) < kg) lo = mid
      else hi = mid
    }
    muscle = hi
  }
  return { figure: { ...f, muscle }, form: kg / at(muscle) }
}
const fit = (f: Figure, seed: number, hand: Hand) => (hand.strength ? made(f, hand.strength, hand.body?.muscle !== undefined) : { figure: f, form: formOf(seed) })

/** A figure as the sheet needs it. */
export const bodyOf = (f: Figure, form = 1, more: Pick<Body, 'character' | 'self' | 'scarf'> = {}): Body => ({
  age: f.age,
  height: f.height,
  // (said of them against others of who they are, whatever bones they have)
  heights: heights(f.age, f.frame),
  kg: Math.round(kilosOf(f)),
  weight: f.weight,
  muscle: f.muscle,
  she: isWoman(f),
  strong: Math.round(strongIn(f) * form),
  ...more,
})
/** The sheet of a made person: from their own body, whatever was changed on it since. One made before
 *  there were sheets has one too, out of the number of their ways. */
export function sheetIn(w: Wish): Sheet {
  const { seed, hand } = w.who ?? { seed: w.moves?.seed ?? 1, hand: {} as Hand }
  const { figure, form } = fit(w.figure, seed, hand)
  const more = { character: isCharacter(w.moves?.temper) ? w.moves.temper : null, self: selfIn(figure, seed, hand.self), ...(w.parts.hat?.id === 'hijab' ? { scarf: true as const } : {}) }
  return sheetOf(seed, bodyOf(figure, form, more), hand)
}
/** A random person, body and all, under what a hand set: the same number and hand, the same one. */
export function someone(cards: Map<string, Card>, seed: number, hand: Hand = {}, was?: Wish, lock?: Locks, more: { style?: string } = {}): Wish {
  const made = (fixed?: Partial<Figure>, taste?: Taste) => anyone(cards, seed, was, lock, { ...more, fixed, self: hand.self, taste })
  // (thrown twice: clothes are chosen by the taste of the body that wears them, and under the muscle a hand's strength asks)
  const first = made(hand.body)
  const { figure } = fit(first.figure, seed, hand)
  const w = made(hand.strength ? { ...hand.body, muscle: figure.muscle } : hand.body, tasteIn(seed, figure, selfIn(figure, seed, hand.self), hand.taste))
  if (hand.character !== undefined) {
    // (all their ways are such as suit it, as for whoever is one by the dice)
    const { temper: _, ...plain } = w.moves ?? {}
    w.moves = hand.character && sheetIn({ ...w, who: { seed, hand } }).character ? waysFor(w.moves?.seed ?? seed, w.figure, hand.character) : plain
  }
  return { ...w, who: { seed, hand } }
}

/** Traits that are only a manner: what they like is said by the tags. */
const MANNERS = ['warm', 'quiet', 'curious'] as const
/** A sheet as a person of a world: their tags, their strength, their pace. The place gives them a home. */
export function personOf(s: Sheet, name: string, id = `who${s.seed}`): Person {
  const d = dice(s.seed).of('who').of('person')
  const { age, she, strong } = s.body
  const walk = 1.2 - 0.01 * Math.max(0, age - 45) + 0.08 * d.bell()
  return {
    id,
    name,
    life: s.life,
    traits: d.yes(0.5) ? [d.pick(MANNERS)] : [],
    home: '',
    likes: [],
    friends: {},
    ...(age < 14 ? { kid: true as const } : {}),
    ...(she ? { she: true as const } : {}),
    walk: Math.min(1.3, Math.max(0.85, walk)),
    strong,
    age,
    tags: tagsIn(s),
  }
}

/** A mother or a father is so much older, in years; when nobody is, the oldest grown one. */
const PARENT = [18, 48] as const
/** A couple is two of so many years at least, no further apart than so many; so often somebody who may be one is; and so often
 *  a grown one has a parent in the place. */
const COUPLE = { from: 22, apart: 15, odds: 0.7, child: 0.15 } as const
/** Who is of whose family, and who are a couple. Children come with their parent; the rest is thrown by dice of its own, so that
 *  whatever else is thrown for a place stays as it was. */
function families(n: number, people: readonly Person[], parents: ReadonlyMap<string, string>): { kin: Map<string, string[]>; couple: Map<string, string> } {
  const d = dice(n).of('families')
  const of = new Map(parents)
  for (const p of people) {
    if (of.has(p.id) || p.age! < 18) continue
    const may = people.filter((q) => q.age! >= 18 && q.age! - p.age! >= PARENT[0] && q.age! - p.age! <= PARENT[1])
    if (d.of('child').of(p.id).yes(COUPLE.child) && may.length) of.set(p.id, d.of('parent').of(p.id).pick(may).id)
  }
  /** all of one family have one oldest: whoever has the same is kin, however far */
  const oldest = (id: string): string => (of.has(id) ? oldest(of.get(id)!) : id)
  const family = (a: Person, b: Person) => a !== b && oldest(a.id) === oldest(b.id)
  const couple = new Map<string, string>()
  for (const p of people) {
    if (couple.has(p.id) || p.age! < COUPLE.from) continue
    const may = people.filter((q) => q !== p && !couple.has(q.id) && q.age! >= COUPLE.from && Math.abs(q.age! - p.age!) <= COUPLE.apart && !family(p, q))
    if (!may.length || !d.of('couple').of(p.id).yes(COUPLE.odds)) continue
    const q = d.of('with').of(p.id).pick(may)
    couple.set(p.id, q.id).set(q.id, p.id)
  }
  // (a child is of the family of both who bring it up)
  const kin = new Map(people.map((p) => [p.id, people.filter((q) => family(p, q) || couple.get(of.get(p.id) ?? '') === q.id || couple.get(of.get(q.id) ?? '') === p.id).map((q) => q.id)]))
  return { kin, couple }
}
/** So many people for one place: those that are given (by their wishes, with a `who`), and random ones after them. They have
 *  names, know one another a little, and each who is under 18 has a parent among them, with whom they live (of-place.ts): so
 *  there is always somebody grown; some are a couple, some are of one family. The same number and the same given ones: the same people. `looks`: their bodies, by id. */
export function folk(cards: Map<string, Card>, n: number, count: number, given: readonly Wish[] = []): { people: Person[]; looks: Record<string, Wish> } {
  const d = dice(n).of('folk')
  const looks: Record<string, Wish> = {}
  const people: Person[] = []
  const add = (w: Wish) => {
    const s = sheetIn(w)
    const names = NAMES[s.body.she ? 1 : 0].filter((q) => people.every((p) => p.name !== q))
    let id = `who${s.seed}`
    while (looks[id]) id += 'b'
    looks[id] = w
    const covers = [...(w.parts.hat ? (['head'] as const) : []), ...(w.parts.beard ? (['chin'] as const) : [])]
    people.push({ ...personOf(s, d.pick(names.length ? names : NAMES[s.body.she ? 1 : 0]), id), ...(covers.length ? { covers } : {}) })
  }
  given.slice(0, count).forEach(add)
  const grown = (p: { age?: number }) => p.age! >= 18
  for (let k = 0; people.length < count; k++) {
    const w = someone(cards, Math.floor(d.of('one').of(k)() * 2 ** 31))
    // (the last place is kept for a grown one, while there is none; tried a hundred times at most)
    if (people.length < count - 1 || people.some(grown) || grown(w.figure) || k > 100) add(w)
  }
  const know = d.of('know')
  const friends = Object.fromEntries(people.map((p) => [p.id, {} as Record<string, number>]))
  for (const [k, a] of people.entries()) for (const b of people.slice(k + 1)) friends[a.id][b.id] = friends[b.id][a.id] = Math.round(know.in(0, 0.6) * 100) / 100
  const parents = new Map<string, string>()
  for (const p of people) {
    if (grown(p)) continue
    const all = people.filter(grown)
    const may = all.filter((q) => q.age! - p.age! >= PARENT[0] && q.age! - p.age! <= PARENT[1])
    const parent = may.length ? know.pick(may) : all.toSorted((a, b) => b.age! - a.age!)[0]
    if (parent) friends[p.id][parent.id] = friends[parent.id][p.id] = 1
    if (parent) parents.set(p.id, parent.id)
  }
  const { kin, couple } = families(n, people, parents)
  for (const [a, b] of couple) friends[a][b] = 0.9
  const more = (id: string) => ({ ...(couple.has(id) ? { couple: couple.get(id)! } : {}), ...(kin.get(id)!.length ? { kin: kin.get(id)! } : {}) })
  return { people: people.map((p) => ({ ...p, friends: friends[p.id], ...more(p.id) })), looks }
}
