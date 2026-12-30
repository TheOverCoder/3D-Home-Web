import { yes, type Sex, type Taste } from '../../../src/life/self'
import type { Slot } from '../../people/engine/kit'
import type { Wish } from '../../people/engine/people'
import { clash, type Card } from '../../people/engine/rules'
import { dice, type Dice } from '../base/dice'
import { fondOf, shade, type Mood } from './colour'
import { dress, wordsOf } from './outfit'

// The clothes one person owns: seven or eight whole outfits, one at least for each thing a day asks, all of their own taste
// and as unlike one another as it lets. Words only (some 4 KB a person); a mesh is made when one is put on.

type Parts = Wish['parts']
/** What a day asks clothes for. */
export const NEEDS = ['plain', 'work', 'sport', 'out', 'cold', 'sleep', 'robe'] as const
export type Need = (typeof NEEDS)[number]
export type Dressed = { for: Need; /** the occasion it was chosen by */ style: Mood; /** all they wear, hair and glasses too */ parts: Parts }
export type Closet = { taste: Taste; outfits: Dressed[] }

/** The occasions each is looked for among, and how often: a grown one's, and a child's where theirs differ. */
const AMONG: Record<Exclude<Need, 'robe'>, Partial<Record<Mood, number>>> = {
  plain: { city: 5, summer: 2, garden: 1, old: 0.6 },
  work: { work: 3, market: 1 },
  sport: { sport: 1 },
  out: { party: 2, sunday: 1.6 },
  cold: { winter: 1, rain: 1 },
  sleep: { sleep: 1 },
}
const KIDS: Partial<typeof AMONG> = { plain: { summer: 2, city: 1.5, garden: 1 }, work: { school: 1 } }
/** The robe of the wardrobe over what they sleep in, in the colour they are fond of. */
function robeOver(cards: ReadonlyMap<string, Card>, night: Parts, taste: Taste, d: Dice): Parts {
  const p = fondOf(d, 'sleep', taste.colour.id, false)
  const over = { id: 'bath-robe', kind: 'fleece', colors: [p.main, shade(p.main, { l: -0.08 }), p.neutral] }
  const under = night.top!.colors?.[0] ?? p.neutral
  const pair = { top: { id: 'long-in', colors: [under, p.neutral, p.neutral] }, bottom: { id: 'pyjama-trousers', colors: [under, p.neutral, p.neutral] } }
  // (a night dress with a wide collar does not go under it)
  const fits = [night.top, night.bottom].every((q) => !q || !clash(cards.get('bath-robe')!, cards.get(q.id)!))
  return { ...night, ...(fits ? {} : pair), over, shoes: night.shoes ?? { id: 'fur-slippers', colors: [p.neutral, p.main, p.neutral] } }
}
const warm = (cards: ReadonlyMap<string, Card>, p: Parts) => {
  const w = p.over && wordsOf(cards.get(p.over.id)!)
  return !!w && (w.has('winter') || w.has('coat'))
}
/** Hair for whoever hides theirs all day (it is not kept with them): under no scarf at night. */
const UNDER = ['long', 'low-bun', 'side-plait', 'waves']

/** The closet of one person: the same number, the same clothes. `n`: 7 or 8 (nothing said: as the dice have it). */
export function closetOf(cards: ReadonlyMap<string, Card>, w: Pick<Wish, 'figure' | 'skin' | 'hair' | 'parts'>, seed: number, taste: Taste, o: { is?: Sex; n?: number } = {}): Closet {
  const g = closetIn(cards, w, seed, taste, o)
  for (;;) {
    const q = g.next()
    if (q.done) return q.value
  }
}
/** The same an outfit at a time, for a page that goes on meanwhile. */
export function* closetIn(
  cards: ReadonlyMap<string, Card>,
  w: Pick<Wish, 'figure' | 'skin' | 'hair' | 'parts'>,
  seed: number,
  taste: Taste,
  o: { is?: Sex; n?: number } = {},
): Generator<void, Closet> {
  const d = dice(seed).of('closet')
  const { figure, skin, hair, parts: was } = w
  const covered = was.hat?.id === 'hijab'
  const among = figure.age < 14 ? { ...AMONG, ...KIDS } : AMONG
  const outfits: Dressed[] = []
  const more = (o.n ?? (d.yes(0.5) ? 8 : 7)) > NEEDS.length ? (['plain'] as const) : []
  for (const [k, need] of [...NEEDS, ...more].entries()) {
    const e = d.of(k)
    if (need === 'robe') {
      const night = outfits.find((q) => q.for === 'sleep')!
      const parts = robeOver(cards, night.parts, taste, e)
      if (covered) {
        parts.hat = outfits[0].parts.hat
        for (const s of cards.get('hijab')!.instead!) delete parts[s]
      }
      outfits.push({ for: need, style: 'sleep', parts })
      continue
    }
    const { style, mark } = taste
    const odds = Object.entries(among[need]) as [Mood, number][]
    const at = need === 'plain' && style && yes(e.of('style'), style.often) ? (style.id as Mood) : e.of('at').pick(odds, odds.map((q) => q[1]))[0] // prettier-ignore
    // (what is always on them is the very same thing in all of them, but in bed)
    const same = mark && (mark === 'glasses' || need !== 'sleep') ? outfits[0]?.parts[mark] : undefined
    const number = e.of('outfit')
    const ask = {
      figure,
      skin,
      hair,
      is: o.is,
      style: at,
      was: { ...was, ...(same ? { [mark!]: same } : {}) },
      lock: new Set<Slot>(same && mark !== 'glasses' ? [mark!] : []),
      // (what is for work, sport, the cold or bed is truly for it: a surprise there would be an apron at sport)
      taste: need === 'plain' || need === 'out' ? taste : { ...taste, surprise: 0 },
      covered: covered && need !== 'sleep',
      recent: outfits.filter((q) => q.for !== 'robe').map((q) => q.parts),
    }
    const throwOne = () => dress(cards, Math.floor(number() * 2 ** 31), ask).parts
    let parts = throwOne()
    // (against the cold it is one with something warm over it: thrown again till it is)
    for (let n = 0; need === 'cold' && n < 24 && !warm(cards, parts); n++) {
      yield
      parts = throwOne()
    }
    if (covered && need === 'sleep') parts.hair ??= { id: d.of('hair').pick(UNDER) }
    outfits.push({ for: need, style: at, parts })
    yield
  }
  return { taste, outfits }
}

/** What a day calls a thing, in the closet's own words; any other occasion is a plain day. */
const FOR: Partial<Record<Mood, Need>> = {
  work: 'work',
  market: 'work',
  garden: 'work',
  school: 'work',
  sport: 'sport',
  party: 'out',
  sunday: 'out',
  wedding: 'out',
  rain: 'cold',
  winter: 'cold',
  sleep: 'sleep',
}
/** Which of them now: one that is for this. Who keeps to a style wears it on plain days too, and now and then it is one nobody
 *  expects (on a plain day or out alone: at work, at sport, in the cold and by night it is what it is for). */
export function outfitFor(closet: Closet, what: Need | Mood, d: Dice): Dressed {
  const need = (NEEDS as readonly string[]).includes(what) ? (what as Need) : (FOR[what as Mood] ?? 'plain')
  const { taste, outfits } = closet
  const of = (...n: Need[]) => outfits.filter((q) => n.includes(q.for))
  const pick = (l: Dressed[]) => d.of('which').pick(l)
  if (need !== 'plain' && need !== 'out') return pick(of(need))
  if (yes(d.of('surprise'), taste.surprise)) return pick(of('plain', 'work', 'sport', 'out').filter((q) => q.for !== need))
  const style = need === 'plain' && taste.style && yes(d.of('style'), taste.style.often) ? outfits.filter((q) => q.style === taste.style!.id) : []
  return pick(style.length ? style : of(need))
}
