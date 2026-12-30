import type { Recipe } from '../../people/engine/recipe'
import { person, type Wish } from '../../people/engine/people'
import type { Card } from '../../people/engine/rules'
import { selfIn } from '../../people/engine/self'
import { dressing, type Dressed, type Ready } from '../../people/engine/cut'
import { closetIn, outfitFor, type Closet, type Need } from '../cloth/closet'
import { dice } from '../base/dice'
import { arrives, moveAt, read } from '../../../src/life/read'
import { CHANGE, SWAP, wears, wearsNext, type Wear } from '../../../src/life/wears'
import { DAY, type Move, type Person, type State, type World } from '../../../src/life/rows'
import { tasteIn, type Taste } from '../../../src/life/self'

// Who wears what, while a day is played. What for is read from the written day (src/life/wears.ts); here is one closet a
// person, made once, and the body in other clothes: made ahead in a Worker while they are on their way to where they change,
// the last of it a step a frame, and put on only where nobody sees it: out of sight, or behind the screen under the falling
// garment (../place/changing.ts). A person is held in what they have on and in what comes next, never more.

/** so many seconds before they change the other clothes are begun (real ones, at the pace of life) */
const AHEAD = 45
/** how much of the change behind the screen the garment hides all of them (from `SWAP` on) */
const HIDDEN = 0.05

/** what was praised is taken so often, whatever the day would have */
const LIKED = 0.5
/** From so many hearts a friend's colour, and the clothes they keep to, may come to be one's own too; how often each
 *  does (few keep to a style at all), and on how much fewer days than the friend one is dressed in theirs. */
const LEANS = { from: 0.5, odds: 0.3, style: 0.6, less: 0.6 } as const

type Kept = {
  who: Person
  wish: Wish
  closet: Closet
  /** which outfit is on */
  on: number
  /** put on by the player: it stays until they change by themselves, at `from` */
  mine: { outfit: number; from: number } | null
  /** the outfit that was praised last: it is worn more often after */
  liked: number | null
  /** what was chosen for each of their last occasions: asked for every frame, and one goes by the one before */
  picks: Map<string, number>
  /** the next, in the making or made */
  next: { outfit: number; ready: Ready | null; steps: Generator<void, Dressed> | null; done: Dressed | null } | null
}
/** What is needed of the page: who makes a body, who puts it on, and whether someone is seen now. */
export type Room = {
  make(r: Recipe): Promise<Ready>
  redress(id: string, d: Dressed): void
  seen(id: string): boolean
}
const FOR: Record<Wear['what'], Need> = { plain: 'plain', work: 'work', sport: 'sport', out: 'out', cold: 'cold', sleep: 'sleep', robe: 'robe' }
/** How far through the change behind the screen they are (0 to 1); null: they are not at it. */
export function changing(l: readonly Move[], t: number): number | null {
  const m = l[moveAt(l, t)]
  if (m?.act !== CHANGE || t < arrives(m)) return null
  return (t - arrives(m)) / Math.max(0.1, m.to - arrives(m))
}
const tasteOf = ({ figure }: Wish, seed: number) => tasteIn(seed, figure, selfIn(figure, seed))
/** Friends come to look a little alike: now and then one is fond of the colour of their best friend, or, with no style of
 *  their own, dresses on some days as the friend does. */
export function leaning(who: Person, tastes: ReadonlyMap<string, Taste>, seed: number): Taste {
  const own = tastes.get(who.id)!
  const [best] = Object.entries(who.friends).toSorted((a, b) => b[1] - a[1])
  const theirs = best && best[1] >= LEANS.from && tastes.get(best[0])
  if (!theirs) return own
  const d = dice(seed)
  const colour = d.of('leans').yes(LEANS.odds) ? { id: theirs.colour.id, often: own.colour.often } : own.colour
  const style = !own.style && theirs.style && d.of('leans-style').yes(LEANS.style) ? { id: theirs.style.id, often: theirs.style.often * LEANS.less } : own.style
  return { ...own, colour, style }
}
const topOf = (p: Wish['parts']) => (p.over ?? p.top)?.colors?.[0] ?? '#c9b99a'

export class Dresses {
  /** whoever has a closet by now, and the closets still in the making: one outfit a frame */
  private readonly all: Kept[] = []
  private readonly waiting: Generator<void, Kept>[]
  private busy = false
  private last: number | null = null
  /** after a leap in time: what is worn there is put on as soon as it is made, seen or not */
  private leapt = new Set<string>()
  constructor(
    readonly world: World,
    looks: Readonly<Record<string, Wish>>,
    cards: ReadonlyMap<string, Card>,
    readonly room: Room,
  ) {
    const seedOf = (id: string) => looks[id]?.moves?.seed
    const tastes = new Map(world.people.flatMap(({ id }) => (seedOf(id) === undefined ? [] : [[id, tasteOf(looks[id], seedOf(id)!)] as const])))
    this.waiting = world.people.flatMap((who) => {
      const wish = looks[who.id]
      const seed = seedOf(who.id)
      if (!wish || seed === undefined) return []
      return [
        (function* (): Generator<void, Kept> {
          const closet = yield* closetIn(cards, wish, seed, leaning(who, tastes, seed), { n: 8 })
          // (what everyone knows them in is what they work in, or a child's for every day)
          const own = closet.outfits.findIndex((o) => o.for === (who.kid ? 'plain' : 'work'))
          closet.outfits[own] = { ...closet.outfits[own], parts: wish.parts }
          return { who, wish, closet, on: own, mine: null, next: null, liked: null, picks: new Map() }
        })(),
      ]
    })
  }
  private of = (id: string) => this.all.find((q) => q.who.id === id)
  /** the rains there are */
  rain: (t: number) => boolean = () => false
  /** Which outfit of theirs it is: one a day for each occasion, and another each time they go behind the screen. */
  private pick(q: Kept, l: readonly Move[], w: Wear): number {
    const key = `${w.from} ${w.what}`
    const known = q.picks.get(key)
    if (known !== undefined) return known
    const k = this.choose(q, l, w)
    if (q.picks.size > 60) q.picks.clear()
    q.picks.set(key, k)
    return k
  }
  private choose(q: Kept, l: readonly Move[], w: Wear): number {
    const { outfits } = q.closet
    const d = dice(this.world.n)
      .of('wears')
      .of(q.who.id)
      .of(w.seen ? w.from : Math.floor(w.from / DAY))
      .of(w.what)
    if (q.liked !== null && (w.what === 'plain' || w.what === 'out') && d.of('liked').yes(LIKED)) return q.liked
    const k = outfits.indexOf(outfitFor(q.closet, FOR[w.what], d))
    if (!w.seen) return k
    // (nobody goes behind a screen and comes out as they were, if they have another for it)
    const was = this.pick(q, l, wears(this.world, q.who, l, w.from - 0.01, this))
    const other = outfits.findIndex((o, i) => o.for === outfits[k].for && i !== was)
    return k !== was || other < 0 ? k : other
  }
  /** What they are to be seen in now, or will be when they come out. */
  private due(q: Kept, l: readonly Move[], t: number): { outfit: number; wear: Wear } {
    // (who is asleep at home has on already what they come out in; behind any other door nothing changes)
    const next = read(l, t).hidden ? wearsNext(this.world, q.who, l, t, this) : null
    const wear = next && next.from <= t ? next : wears(this.world, q.who, l, t, this)
    if (q.mine && q.mine.from !== wear.from) q.mine = null
    return { outfit: q.mine?.outfit ?? this.pick(q, l, wear), wear }
  }
  /** After a leap: everyone has on what they are to have there. */
  get settled() {
    return !this.waiting.length && !this.leapt.size
  }
  /** What someone has on, and why, for their card; the closet it is of. */
  now(id: string, lists: State['lists'], t: number): { closet: Closet; on: number; wear: Wear; mine: boolean; liked: boolean } | null {
    const q = this.of(id)
    const l = lists[id]
    if (!q || !l?.length) return null
    const wear = wears(this.world, q.who, l, t, this)
    // (nobody sees them asleep behind their door: what is told is what they sleep in)
    const on = wear.what === 'sleep' && read(l, t).hidden && !q.mine ? this.pick(q, l, wear) : q.on
    return { closet: q.closet, on, wear, mine: !!q.mine, liked: q.liked === on }
  }
  /** The player chose: it is put on as soon as it is made, until they change by themselves. */
  wear(id: string, outfit: number, lists: State['lists'], t: number) {
    const q = this.of(id)
    if (!q) return
    q.mine = null
    q.mine = { outfit, from: this.due(q, lists[id], t).wear.from }
    this.leapt.add(id)
  }
  /** The player praises what they have on ("איזה מעיל!"). */
  praise(id: string) {
    const q = this.of(id)
    if (!q) return
    q.liked = q.on
    q.picks.clear()
  }
  /** What is seen at a folding screen: how far through, what they take off and put on. */
  behind(id: string, lists: State['lists'], t: number): { u: number; was: string; now: string } | null {
    const q = this.of(id)
    const l = lists[id]
    const u = l?.length ? changing(l, t) : null
    if (!q || u === null) return null
    const of = (k: number) => topOf(q.closet.outfits[k].parts)
    const next = this.pick(q, l, wears(this.world, q.who, l, l[moveAt(l, t)].to - 0.01, this))
    if (u < SWAP) this.was.set(id, of(q.on))
    return { u, was: this.was.get(id) ?? of(q.on), now: of(next) }
  }
  private readonly was = new Map<string, string>()
  /** One frame: `t` the world's seconds, `pace` how many of them go by in a real one. */
  step(lists: State['lists'], t: number, pace = 1) {
    if (this.last !== null && (t < this.last || t - this.last > Math.max(1, pace))) for (const q of this.all) this.leapt.add(q.who.id)
    this.last = t
    const closet = this.waiting[0]?.next()
    if (closet?.done) {
      this.waiting.shift()
      this.all.push(closet.value)
      this.leapt.add(closet.value.who.id)
    }
    let made = false
    for (const q of this.all) {
      const id = q.who.id
      const l = lists[id]
      if (!l?.length) continue
      const u = changing(l, t)
      const now = this.due(q, l, t).outfit
      const wants = now !== q.on ? now : this.soon(q, l, t, pace)
      if (q.next && q.next.outfit !== wants) this.lose(q)
      if (wants === null || wants === q.on) {
        this.leapt.delete(id)
        continue
      }
      if (!q.next && !this.busy) void this.begin(q, wants)
      const n = q.next
      // (the mesh and its bones: one step a frame, of one person)
      if (n?.ready && !n.done && !made) {
        made = true
        const s = (n.steps ??= dressing(n.ready)).next()
        if (s.done) n.done = s.value
      }
      if (!n?.done || wants !== now) continue
      const free = !this.room.seen(id) || this.leapt.has(id) || (u !== null && u >= SWAP && u <= SWAP + Math.max(HIDDEN, pace / 40))
      if (!free) continue
      this.room.redress(id, n.done)
      q.on = n.outfit
      q.next = null
      this.leapt.delete(id)
    }
  }
  /** The outfit after the next change, when that is near. */
  private soon(q: Kept, l: readonly Move[], t: number, pace: number): number | null {
    const w = wearsNext(this.world, q.who, l, t, this)
    return w && w.from - t < AHEAD * Math.max(1, pace / 4) ? this.pick(q, l, w) : null
  }
  private async begin(q: Kept, outfit: number) {
    const mine = (q.next = { outfit, ready: null, steps: null, done: null } as NonNullable<Kept['next']>)
    this.busy = true
    try {
      const ready = await this.room.make(person(`guest ${q.who.id}`, { ...q.wish, parts: q.closet.outfits[outfit].parts }))
      if (q.next === mine) mine.ready = ready
    } catch (x) {
      // (they stay in what they have on)
      console.error(x)
    }
    this.busy = false
  }
  private lose(q: Kept) {
    const p = q.next?.done?.p
    p?.mesh.geometry.dispose()
    p?.mesh.skeleton.dispose()
    q.next = null
  }
  drop() {
    for (const q of this.all) this.lose(q)
  }
}
