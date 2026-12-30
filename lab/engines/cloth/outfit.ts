import type { Slot } from '../../people/engine/kit'
import type { Figure, Wish } from '../../people/engine/people'
import { dressed } from '../../people/engine/dress'
import { SKINS } from '../../people/engine/looks'
import type { Cloth, Worn } from '../../people/engine/recipe'
import { clash, type Card } from '../../people/engine/rules'
import { isWoman } from '../../people/engine/touches'
import { dice, type Dice } from '../base/dice'
import { yes, type Sex, type Taste } from '../../../src/life/self'
import { apart, calledOf, fondOf, hexOf, jitter, lch, light, palette, PALETTES, printed, rosy, shade, strong, unlike, type Mood, type Palette } from './colour'
import { breaksOn, fitOf, isFitted, isShort, standsFor } from './ease'
import { isKid, LOOKS, MARKS, type Look } from './looks'
import { CLOTH_KINDS, clothOf, EDGES, type ClothKind, type Tag } from './patterns'
import { drawingOf, readPrint, seenOn, type PlaceName, type Print } from './prints'

// Dressing a whole person as a stylist would: where they are going, what goes on over what, one set of colours with a part
// for each, one bold cloth at most, and the sewing to match. Garments are known by their slot and the words on their
// cards; a garment nobody told of is worn wherever a plain one would be.

type Parts = Wish['parts']
type On = Partial<Record<Slot, Card>>
/** What this fills in. The rest of a person (hair, beard, glasses) is not touched. */
export const WORN: readonly Slot[] = ['top', 'bottom', 'over', 'neck', 'socks', 'shoes', 'hat', 'hands', 'wrist', 'jewel', 'back']
const GOES = ['work', 'sunday', 'city', 'school', 'party', 'sport', 'beach', 'winter', 'summer', 'folk', 'old', 'fantasy', 'sleep'] as const
type Place = (typeof GOES)[number]

export type Occasion = {
  id: Mood
  /** Hebrew */
  label: string
  /** how often the dice choose it, for this person */
  odds: (f: Figure) => number
  /** cards with these words are wanted, with those never worn */
  wants: readonly Place[]
  never?: readonly string[]
  /** the words of the cloths that suit it (patterns.ts) */
  cloth: readonly Tag[]
  /** how often each is worn at all (0 to 1) */
  often: Partial<Record<Slot | 'dress', number>>
  /** how often the loudest cloth is plain, quiet, bold, rare */
  loud: readonly [number, number, number, number]
  /** how worn the cloth is, how shiny a plain one may be */
  wear?: readonly [number, number]
  shine?: number
  /** the sewing that shows: how often, and which */
  sewn: number
  stitches: readonly string[]
  /** how often a plain garment has a sewn border, and which */
  edged?: number
  edges?: readonly string[]
  /** how often top and bottom are of one cloth */
  set?: number
}
export const OCCASIONS: readonly Occasion[] = [
  {
    id: 'work', label: 'עבודה בחווה', odds: () => 1.6, wants: ['work'], never: ['sheer', 'tie'], cloth: ['work', 'country'], loud: [0.44, 0.38, 0.18, 0],
    often: { over: 0.3, hat: 0.5, neck: 0.22, hands: 0.3, back: 0.1, wrist: 0.1, dress: 0.12, socks: 0.6 }, wear: [0.15, 0.65], sewn: 0.8, stitches: ['jeans', 'double', 'run', 'saddle'],
  },
  {
    id: 'sunday', label: 'בגדי חג', odds: (f) => (f.age < 12 ? 0.7 : 1.1), wants: ['sunday'], never: ['work', 'sport', 'beach', 'bare'], cloth: ['formal'], loud: [0.5, 0.4, 0.1, 0],
    often: { over: 0.62, hat: 0.16, neck: 0.5, jewel: 0.4, wrist: 0.35, dress: 0.5, socks: 0.75 }, shine: 0.35, sewn: 0.15, stitches: ['run'], edged: 0.14, edges: ['laceEdge', 'garland'], set: 0.35,
  },
  {
    id: 'city', label: 'יום בעיר', odds: (f) => (f.age < 14 ? 0.8 : 1.8), wants: ['city'], never: ['beach', 'fantasy', 'folk', 'sleep'], cloth: ['city'], loud: [0.55, 0.3, 0.12, 0.03],
    often: { over: 0.5, hat: 0.2, neck: 0.22, jewel: 0.3, wrist: 0.35, back: 0.35, dress: 0.3, socks: 0.6 }, wear: [0, 0.2], shine: 0.1, sewn: 0.4, stitches: ['jeans', 'run', 'double'], set: 0.12,
  },
  {
    id: 'school', label: 'בית ספר', odds: (f) => (f.age < 19 ? 3 : 0.25), wants: ['school', 'city'], never: ['beach', 'fantasy', 'sleep', 'grown', 'sheer', 'bare'], cloth: ['kids'], loud: [0.42, 0.34, 0.24, 0],
    often: { over: 0.4, hat: 0.22, neck: 0.08, back: 0.75, wrist: 0.12, dress: 0.3, socks: 0.85 }, wear: [0, 0.25], sewn: 0.4, stitches: ['run', 'zigzag', 'double'], edged: 0.08, edges: ['rickrack', 'vineSmall'],
  },
  {
    id: 'party', label: 'מסיבה', odds: () => 1, wants: ['party', 'city'], never: ['work', 'sport', 'sleep', 'beach'], cloth: ['party'], loud: [0.44, 0.24, 0.22, 0.1],
    often: { over: 0.32, hat: 0.1, neck: 0.25, jewel: 0.6, wrist: 0.5, dress: 0.62, socks: 0.4 }, shine: 0.6, sewn: 0.1, stitches: ['run'], edged: 0.14, edges: ['laceEdge', 'keyEdge', 'ribbon'], set: 0.15,
  },
  {
    id: 'sport', label: 'ספורט', odds: (f) => (f.age > 65 ? 0.2 : 0.8), wants: ['sport'], never: ['sunday', 'party', 'tie', 'suit', 'dress', 'long', 'sleep', 'folk', 'fantasy'], cloth: ['sport'], loud: [0.66, 0.2, 0.14, 0],
    often: { over: 0.35, hat: 0.3, neck: 0, back: 0.3, wrist: 0.3, dress: 0, socks: 0.95 }, sewn: 0.4, stitches: ['double', 'run'], set: 0.3,
  },
  {
    id: 'beach', label: 'חוף הים', odds: () => 0.85, wants: ['beach', 'summer'], never: ['winter', 'tie', 'suit', 'tall', 'high', 'hood', 'work', 'sunday'], cloth: ['beach'], loud: [0.34, 0.26, 0.4, 0],
    often: { over: 0.04, hat: 0.55, neck: 0, jewel: 0.25, wrist: 0.2, dress: 0.5, socks: 0.04, back: 0.2 }, wear: [0, 0.35], sewn: 0.25, stitches: ['run', 'zigzag'],
  },
  {
    id: 'market', label: 'רוכלי השוק', odds: (f) => (f.age < 10 ? 0.4 : 0.9), wants: ['work', 'folk', 'old'], never: ['sheer', 'sport', 'beach', 'winter', 'party', 'fantasy'], cloth: ['work', 'country'], loud: [0.3, 0.45, 0.25, 0],
    often: { over: 0.8, hat: 0.6, neck: 0.4, wrist: 0.1, back: 0.15, dress: 0.1, socks: 0.6 }, wear: [0, 0.35], sewn: 0.7, stitches: ['double', 'run', 'saddle'],
  },
  {
    id: 'garden', label: 'בגינה', odds: () => 0.8, wants: ['work', 'summer', 'folk'], never: ['sheer', 'tie', 'suit', 'party', 'winter', 'sport', 'fantasy'], cloth: ['country', 'summer'], loud: [0.34, 0.36, 0.3, 0],
    often: { over: 0.3, hat: 0.85, neck: 0.15, hands: 0.6, dress: 0.15, socks: 0.5 }, wear: [0.05, 0.4], sewn: 0.6, stitches: ['run', 'blanket', 'double'],
  },
  {
    id: 'rain', label: 'יום גשום', odds: () => 0.7, wants: ['winter', 'city', 'work', 'school'], never: ['bib', 'summer', 'beach', 'bare', 'sheer', 'party', 'sunday'], cloth: ['winter'], loud: [0.6, 0.3, 0.1, 0],
    often: { over: 1, hat: 0.15, neck: 0.4, hands: 0.1, dress: 0, socks: 0.95, back: 0.15 }, sewn: 0.2, stitches: ['run', 'saddle'],
  },
  {
    id: 'wedding', label: 'חתונה', odds: (f) => (f.age < 6 ? 0.3 : 0.6), wants: ['sunday', 'party'], never: ['work', 'sport', 'beach', 'bare', 'winter', 'sleep', 'young', 'school'], cloth: ['formal', 'party'], loud: [0.7, 0.28, 0.02, 0],
    often: { over: 0.4, hat: 0, neck: 0.4, jewel: 0.85, wrist: 0.35, dress: 0.7, socks: 0.6 }, shine: 0.6, sewn: 0, stitches: ['run'], edged: 0.4, edges: ['laceEdge', 'garland', 'ribbonFlowers'],
  },
  {
    id: 'harvest', label: 'חג האסיף', odds: () => 0.8, wants: ['folk', 'work', 'summer'], never: ['sport', 'winter', 'tie', 'sheer', 'party', 'beach'], cloth: ['country', 'folk'], loud: [0.3, 0.36, 0.34, 0],
    often: { over: 0.5, hat: 0.85, neck: 0.35, jewel: 0.4, dress: 0.35, socks: 0.6 }, wear: [0, 0.25], sewn: 0.5, stitches: ['chain', 'feather', 'run'], edged: 0.6, edges: ['garland', 'vine', 'tulipRow', 'ribbonFlowers', 'rickrack'],
  },
  {
    id: 'summer', label: 'יום קיץ', odds: () => 1, wants: ['summer', 'beach'], never: ['winter', 'tie', 'suit', 'tall', 'high', 'hood', 'work', 'sunday', 'sleep'], cloth: ['summer', 'country'], loud: [0.3, 0.3, 0.4, 0],
    often: { over: 0.04, hat: 0.6, neck: 0, jewel: 0.25, wrist: 0.2, dress: 0.5, socks: 0.25, back: 0.1 }, wear: [0, 0.2], sewn: 0.3, stitches: ['run', 'zigzag'], edged: 0.2, edges: ['rickrack', 'vineSmall', 'laceEdge'],
  },
  {
    id: 'winter', label: 'חורף', odds: () => 1.3, wants: ['winter'], never: ['summer', 'beach', 'bare', 'sheer'], cloth: ['winter'], loud: [0.46, 0.26, 0.28, 0],
    often: { over: 0.72, hat: 0.7, neck: 0.5, hands: 0.65, back: 0.1, dress: 0.12, socks: 0.95 }, wear: [0, 0.2], sewn: 0.35, stitches: ['run', 'blanket', 'saddle'], edged: 0.1, edges: ['crossRow'],
  },
  {
    id: 'folk', label: 'בגדי עם', odds: () => 0.8, wants: ['folk'], never: ['sport', 'city', 'sleep', 'tie', 'party'], cloth: ['folk'], loud: [0.4, 0.26, 0.34, 0],
    often: { over: 0.55, hat: 0.35, neck: 0.32, jewel: 0.45, dress: 0.4, socks: 0.6 }, wear: [0, 0.2], sewn: 0.6, stitches: ['chain', 'feather', 'cross', 'fishbone'], edged: 0.85, edges: ['vine', 'tulipRow', 'heartRow', 'crossRow', 'potRow', 'birdRow', 'ribbonFlowers', 'garland'], set: 0.1,
  },
  {
    id: 'old', label: 'של פעם', odds: (f) => (f.age > 55 ? 1.8 : 0.6), wants: ['old'], never: ['sport', 'beach', 'fantasy', 'sleep', 'young'], cloth: ['old'], loud: [0.42, 0.44, 0.14, 0],
    often: { over: 0.55, hat: 0.4, neck: 0.4, jewel: 0.25, wrist: 0.15, dress: 0.4, socks: 0.8 }, wear: [0.1, 0.4], sewn: 0.3, stitches: ['run', 'blanket'], edged: 0.2, edges: ['laceEdge', 'garland', 'vineSmall'],
  },
  {
    id: 'fantasy', label: 'אגדה', odds: (f) => (f.age < 14 ? 0.7 : 0.35), wants: ['fantasy', 'folk'], never: ['bib', 'sport', 'city', 'tie', 'sleep', 'work'], cloth: ['fantasy'], loud: [0.5, 0.2, 0.24, 0.06],
    often: { over: 0.6, hat: 0.35, neck: 0.2, jewel: 0.6, hands: 0.1, dress: 0.55, socks: 0.4 }, wear: [0, 0.3], shine: 0.5, sewn: 0.4, stitches: ['chain', 'feather', 'cross'], edged: 0.7, edges: ['garland', 'vine', 'keyEdge', 'ribbon', 'heartRow'],
  },
  {
    id: 'sleep', label: 'פיג׳מה', odds: () => 0.3, wants: ['sleep'], never: ['tie', 'suit', 'tall', 'work', 'party', 'bib', 'hood', 'denim'], cloth: ['sleep'], loud: [0.3, 0.42, 0.28, 0],
    often: { over: 0, hat: 0, neck: 0, dress: 0.05, socks: 0.55, shoes: 0.25 }, wear: [0, 0.25], sewn: 0.3, stitches: ['run'], edged: 0.1, edges: ['laceEdge', 'rickrack'], set: 0.92,
  },
] // prettier-ignore

/** Words for the first garments, made before cards had them: where, who, and of what they are made. */
const WORDS: Record<string, string> = {
  tee: 'city school sport beach work sleep summer', 'tee-in': 'city school sport beach work summer', 'long-in': 'city school sleep winter work', tank: 'sport beach summer young', shirt: 'sunday city school old', 'shirt-rolled': 'work city old folk',
  polo: 'city sport school', blouse: 'her sunday folk old city', jersey: 'winter city old school knit', rollneck: 'winter city knit', hoodie: 'sport school city winter young knit', sundress: 'her beach party summer folk', shirtdress: 'her city sunday old work',
  jeans: 'work city school denim', slim: 'city party work denim', wide: 'city old folk sleep', chinos: 'city school sunday beach', 'suit-trousers': 'sunday party old grown suit', shorts: 'beach sport summer school young', leggings: 'her sport school sleep winter young',
  dungarees: 'work school denim', 'skirt-short': 'her school city party young', 'skirt-knee': 'her sunday city old folk school', 'skirt-long': 'her folk old sunday fantasy', pinafore: 'her school old folk',
  waistcoat: 'sunday folk old work grown fantasy', cardigan: 'old school winter city knit', 'denim-jacket': 'city work school party denim', varsity: 'school sport city young knit', leather: 'city party grown young', blazer: 'sunday city party grown', raincoat: 'winter', coat: 'winter grown', apron: 'work folk',
  scarf: 'winter city knit', tie: 'sunday city grown', bow: 'sunday party old', braces: 'old work folk grown his', kerchief: 'work folk beach', hijab: 'her grown',
  trainers: 'sport city school', boots: 'work winter city folk', 'tall-boots': 'work grown winter fantasy folk', wellies: 'work winter', sandals: 'beach folk summer fantasy', flats: 'her sunday party school city', socks: 'sport school winter work', 'socks-low': 'sport city sleep school', tights: 'her winter sunday party city',
  'felt-hat': 'work old folk city', 'straw-hat': 'work beach folk summer', beret: 'city old', cap: 'sport work school beach', beanie: 'winter',
  gloves: 'work', 'gloves-wool': 'winter knit', watch: 'city sunday sport grown', bangles: 'her party folk beach', chain: 'her party sunday city', beads: 'her folk party old beach', backpack: 'school sport', satchel: 'city school old',
  // (of the wardrobe's own: what their cards leave out)
  'cargo-shorts': 'summer beach young', bloomers: 'summer', 'swing-dress': 'sunday summer party', 'candy-dress': 'party summer', 'tier-dress': 'summer party', 'bubble-dress': 'party', 'wrap-dress': 'sunday old', 'toggle-dress': 'winter school', 'gala-blouse': 'sunday party', 'white-blouse': 'sunday school old', 'laced-blouse': 'folk sunday',
  'fit-shirt': 'sunday city party old', 'fit-polo': 'city sport summer beach', 'gym-top': 'sport beach summer young', 'fit-jumper': 'winter city school rain knit', taper: 'city party school work',
  'off-top': 'party summer', 'village-top': 'summer work', henley: 'work city', 'zip-shirt': 'city', 'frill-skirt': 'summer', 'gala-skirt': 'sunday party', 'tier-skirt': 'folk', 'meadow-skirt': 'summer', 'stripe-pinafore': 'summer', 'check-pinafore': 'old', 'suit-vest': 'sunday party', 'hood-coat': 'winter', cloak: 'fantasy', 'point-dress': 'party', 'gold-crown': 'party', 'wedding-dress': 'party', 'white-coat': 'work',
} // prettier-ignore
// (one name, two things: a jacket and a pair of shoes)
const SHOES = 'sunday city old school'
const read = new Map<Card, ReadonlySet<string>>()
/** All the words on a card. */
export function wordsOf(c: Card): ReadonlySet<string> {
  let w = read.get(c)
  if (!w) {
    w = new Set([...(c.tags ?? []), ...(c.id === 'leather' && c.slot === 'shoes' ? SHOES : (WORDS[c.id] ?? '')).split(' ').filter(Boolean)])
    if (!w.has('knit') && !w.has('denim')) {
      if (/knit|sweater|jumper|cardigan|hood|wool|turtle|rollneck/.test(c.id) || (c.slot === 'top' && (c.bulk ?? 1) > 1 && !c.tags?.some((t) => t === 'dress' || t === 'her')))
        w = new Set([...w, 'knit'])
      else if (/jean|denim|dungaree|overall/.test(c.id)) w = new Set([...w, 'denim'])
    }
    read.set(c, w)
  }
  return w
}

export type Ask = {
  figure: Figure
  skin: string
  hair: string
  /** an occasion's id (none: the dice choose) */
  style?: string
  /** what is worn now, and the slots that stay as they are */
  was?: Parts
  lock?: ReadonlySet<Slot>
  /** the last ones shown: the new one is made unlike them */
  recent?: readonly Parts[]
  /** who they are, which their clothes go by (nothing said: by the frame of the body) */
  is?: Sex
  /** how they like to dress; without it an outfit is only the place's and the dice's */
  taste?: Taste
  /** they wear a headscarf wherever they go: what they had on says so, unless it is said here */
  covered?: boolean
}

// ── their own taste ──
/** What a taste throws for one outfit, once for all its tries. How tight, whose garments and which colour come as often as
 *  the taste says, always; a surprise lets go of the rest (the style, how neat, the look a place has) and one thing is from
 *  anywhere at all. */
type Lean = {
  tight: boolean
  /** one garment or more of the other one's: so many, one or the whole look */
  crossed: false | 'one' | 'look'
  /** the main colour is theirs; all of it is */
  colour: false | 'main' | 'all'
  surprise: boolean
  neat: number
  covered: boolean
  taste: Taste
}
/** From so often on, a colour is all one wears. */
const LOYAL = 0.9
export const [MESSY, NEAT] = [0.3, 0.75]
/** The chin by the taste: a mess is unshaven, a neat one shaves every morning. */
export const shaven = (stubble: number, t?: Taste): number => (!t ? stubble : t.neat < MESSY ? 0.45 + stubble * 0.7 : t.neat > NEAT ? Math.min(stubble, 0.06) : stubble)
function leanOf(d: Dice, ask: Ask, t: Taste): Lean {
  const surprise = yes(d.of('surprise'), t.surprise)
  return {
    tight: yes(d.of('tight'), t.tight),
    crossed: yes(d.of('crossed'), t.crossed) && (d.of('how far').yes(0.35) ? 'look' : 'one'),
    colour: yes(d.of('colour'), t.colour.often) && (t.colour.often > LOYAL ? 'all' : 'main'),
    surprise,
    neat: surprise ? d.of('neat')() : t.neat,
    covered: (ask.covered ?? ask.was?.hat?.id === 'hijab') && ask.style !== 'sleep',
    taste: t,
  }
}
/** Made for the other one, by the custom of the clothes' own cards. */
const OF_HIS = new Set(['tie', 'bow', 'braces', 'suit-vest', 'check-vest', 'blazer'])
export function ofOther(c: Card, is: Sex): boolean {
  const w = wordsOf(c)
  const hers = w.has('her') || w.has('skirt')
  return is === 'man' ? hers && !w.has('his') : (w.has('his') && !hers) || OF_HIS.has(c.id)
}
const isOf = (f: Figure): Sex => (isWoman(f) ? 'woman' : 'man')
/** A man, or a woman whose body is nearly as much of the one as of the other. */
const mannish = (f: Figure) => !isWoman(f) || f.frame > 0.4
/** The same figure to the dresser's eye as one of the other's: only whose clothes are looked through goes by it. */
const asOf = (f: Figure, is: Sex): Figure => (isOf(f) === is ? f : { ...f, frame: 1 - f.frame, ...(f.is ? { is } : {}) })
const other = (f: Figure) => asOf(f, isOf(f) === 'man' ? 'woman' : 'man')
/** Is it for their age? */
function forAge(c: Card, f: Figure): boolean {
  const has = (s: string) => wordsOf(c).has(s)
  if (f.age < 14 && (has('grown') || has('sheer') || has('bare'))) return false
  return !(f.age >= 14 && has('child')) && !(f.age >= 60 && has('young'))
}
/** How well a garment suits a person and where they go (0: never). */
function suits(c: Card, o: Occasion, f: Figure): number {
  const w = wordsOf(c)
  const has = (s: string) => w.has(s)
  if (!forAge(c, f)) return 0
  // (a kilt, a robe: both words, so for anyone)
  if (!isWoman(f) && (has('her') || has('skirt')) && !has('his')) return 0
  const who = isWoman(f) && has('his') && !has('her') ? 0.05 : 1
  if (o.never?.some(has)) {
    // (what is also made for here may come all the same)
    if (!o.wants.some(has) || ['tie', 'suit', 'bare', 'sheer', 'grown', 'child', 'denim', 'bib', 'tall'].some((s) => o.never!.includes(s) && has(s))) return 0
    return 0.25 * who
  }
  const places = GOES.filter(has)
  if (!places.length) return 0.4 * who
  const at = o.wants.findIndex(has)
  return (at < 0 ? 0.03 : at === 0 ? 1 : 0.45) * who
}

/** Is this one of the garments a look asks for (its id, or a word of its card)? */
const asked = (c: Card, l: string) => l.split(' ').some((w) => w === c.id || standsFor(c, w) || wordsOf(c).has(w))
/** The whole look they go out in: of those there are garments for (none now and then, so not all are of a kind). */
function lookOf(cards: readonly Card[], o: Occasion, ask: Ask, d: Dice, lean: Lean | null): Look | null {
  const l = LOOKS[o.id]
  if (lean?.surprise) return null
  if (!l || d.of('no look').yes(['rain', 'wedding', 'party', 'sunday', 'market'].includes(o.id) ? 0 : 0.08)) return null
  const f = lean?.crossed === 'look' ? other(ask.figure) : ask.figure
  const odds = l.map((q) => {
    const n = typeof q.odds === 'number' ? q.odds : q.odds(f)
    const wants = Object.entries(q.on).filter(([, w]) => w !== '-') as [Slot, string][]
    return n * (wants.filter(([s, w]) => cards.some((c) => c.slot === s && asked(c, w) && suits(c, o, f) > 0)).length / wants.length) ** 3
  })
  return odds.some((v) => v > 0) ? d.of('look').pick(l, odds) : null
}
/** Nothing at all worn on the legs or over them clashes, and what is locked stays. */
function choose(cards: readonly Card[], o: Occasion, ask: Ask, d: Dice, look: Look | null, lean: Lean | null): On {
  const f = ask.figure
  const on: On = {}
  const cold = o.id === 'winter' || o.id === 'rain'
  /** where one of the other's is looked for, and the one thing that is from anywhere */
  let cross: Slot | null = null
  const odd = lean?.surprise ? d.of('odd').pick(['hat', 'shoes', 'over', 'neck', 'bottom'] as const) : null
  const suit = (c: Card) => {
    if (lean && c.slot === odd && forAge(c, f) && !ofOther(c, isOf(f))) return 1
    // (a chain or beads that are always on them are anyone's)
    const theirs = lean && (c.slot === cross || lean.crossed === 'look' || (c.slot === 'jewel' && lean.taste.mark === 'jewel'))
    return theirs ? Math.max(suits(c, o, f), suits(c, o, other(f))) : suits(c, o, f)
  }
  /** Whatever the wish: never a bare trunk, and nothing short or bare beside a headscarf. */
  const may = (c: Card) => {
    const w = wordsOf(c)
    if (w.has('shirtless') || breaksOn(c, f)) return false
    // (a surprise is not the bath robe in the street)
    if (o.id !== 'sleep' && c.slot === 'over' && w.has('sleep')) return false
    if (c.id === 'hijab') return !!lean?.covered || (!lean?.crossed && !Object.values(on).some(isShort))
    return !lean?.covered || !(isShort(c) || w.has('bare') || w.has('sheer') || w.has('hood'))
  }
  const byId = new Map(cards.map((c) => [c.id + c.slot, c]))
  for (const s of ask.lock ?? []) {
    const w = ask.was?.[s]
    const c = w && byId.get(w.id + s)
    if (c) on[s] = c
  }
  const taken = (s: Slot) => (ask.lock?.has(s) ?? false) || Object.values(on).some((c) => c.instead?.includes(s))
  const pick = (s: Slot, more: (c: Card) => number = () => 1) => {
    if (on[s] || taken(s)) return
    const all = cards.filter((c) => c.slot === s && Object.values(on).every((q) => !clash(c, q) && !(lean && clash(q, c))) && (!lean || may(c)))
    // (what does not belong here is left at home; only a top, trousers and shoes there must be)
    const need = s === 'top' || s === 'bottom' || s === 'shoes'
    const wish = look?.on[s]
    const from = (l: readonly Card[], least = need ? 0 : 0.1, how = suit) => {
      const first = l.map((c) => (wish && how(c) > 0 && asked(c, wish) ? Math.max(how(c), 0.4) * more(c) : 0))
      // (what the look asks for, when there is any of it; something else now and then)
      const any = first.some((v) => v > 0)
      const odds = l.map((c, i) => {
        const q = how(c)
        return first[i] || (q >= least ? q * more(c) * (any ? 0.03 : 1) : 0)
      })
      if (odds.some((v) => v > 0)) on[s] = d.of(s).pick(l, odds)
      return !!on[s]
    }
    if (!lean || (s !== 'top' && s !== 'bottom')) return void from(all)
    // (their kind of fit: what belongs here, else one from elsewhere that is not out of its season, else whatever there is)
    const mine = (c: Card) => s === cross || lean.crossed === 'look' || !ofOther(c, isOf(f))
    const theirs = all.filter((c) => (fitOf(c) === 'tight') === lean.tight && mine(c))
    const else_ = (c: Card) => (forAge(c, f) && !(cold && isShort(c)) && !['bare', 'sheer'].some((n) => o.never?.includes(n) && wordsOf(c).has(n)) ? Math.max(suit(c), 0.3) : 0)
    const own = o.id === 'sleep' || (s === 'bottom' && ['sport', 'beach', 'summer'].includes(o.id))
    void (from(theirs, 0.1) || (!own && from(theirs, 0.1, else_)) || (lean.tight && from(all.filter((c) => fitOf(c) !== 'loose'))) || from(all))
  }
  const goes = (s: Slot | 'dress') => {
    if (lean && s !== 'dress' && (s === lean.taste.mark || s === odd)) return o.id !== 'sleep'
    const wish = s === 'dress' ? look?.dress : look?.on[s] && (look.on[s] === '-' ? false : ['hands', 'back', 'wrist', 'jewel', 'neck'].includes(s) ? d.of(`${s} too`).yes(0.72) : true)
    return wish ?? d.of(`${s}?`).yes(o.often[s] ?? 0)
  }
  const whole = (c: Card) => !!c.instead?.includes('bottom')
  if (lean) {
    if (lean.covered) pick('hat', (c) => (c.id === 'hijab' ? 1 : 0))
    // (what is always on them goes on first, so nothing else is in its way; the same with what is the other one's)
    const mark = lean.taste.mark
    if (mark && mark !== 'glasses' && o.id !== 'sleep') pick(mark, (c) => (mark === 'neck' ? (['scarf', 'kerchief'].includes(c.id) ? 1 : 0) : c.instead?.length ? 0 : 1))
    if (lean.crossed) {
      const e = d.of('crossed')
      for (const s of (['over', 'neck', 'bottom', 'top'] as const).map((s) => [s, e() * (s === 'top' ? 0.6 : 1)] as const).toSorted((a, b) => b[1] - a[1])) {
        if (on[s[0]]) continue
        cross = s[0]
        pick(cross, (c) => (ofOther(c, isOf(f)) ? 1 : 0))
        if (on[s[0]]) break
        cross = null
      }
    }
  }
  const [tie, held] = [!!on.neck?.tags?.includes('tie'), !!on.neck?.tags?.includes('braces')]
  const dress = !on.bottom && !held && goes('dress')
  const layer = !held && goes('over') && cards.some((c) => c.slot === 'over' && suits(c, o, f) > 0.2)
  // (what goes under a jacket is thin, and a tie wants a collar)
  const tied = tie || (goes('neck') && mannish(f) && (o.id === 'sunday' || o.id === 'old' || o.id === 'wedding'))
  pick(
    'top',
    (c) =>
      (whole(c) ? (dress ? 6 : 0) : dress ? 0.15 : 1) *
      (layer && (c.bulk ?? 1) > 1 ? (o.id === 'winter' ? 0.8 : 0.15) : 1) *
      (tied && !c.tags?.includes('collar') ? (tie ? 0 : 0.15) : 1) *
      // (a shirt hanging out)
      (lean && lean.neat < MESSY && c.tuck ? 0.4 : 1) *
      (c.tags?.includes('dress') && !whole(c) ? 0 : 1),
  )
  if (!on.top) pick('top')
  pick('bottom', (c) => (c.tags?.includes('skirt') ? 1.3 : 1) * (o.id === 'sport' && c.tags?.includes('skirt') ? 0 : 1))
  // (a cloak is for tales: elsewhere hardly ever; an apron does not lie on a skirt that stands out)
  if (layer) pick('over', (c) => (c.id === 'cloak' && o.id !== 'fantasy' ? 0.04 : c.tags?.includes('bib') && (on.bottom ?? on.top)?.tags?.includes('full') ? 0 : 1))
  if (d.of('barefoot').yes(o.often.shoes ?? 1)) pick('shoes')
  const legs = on.bottom && !on.bottom.tags?.includes('skirt') && !on.bottom.tags?.includes('bib')
  if (goes('neck')) pick('neck', (c) => (c.id === 'braces' && (!legs || on.over) ? 0 : c.tags?.includes('tie') && (!mannish(f) || !on.top?.tags?.includes('collar')) ? 0.1 : 1))
  const bare = !on.bottom || !!on.bottom.tags?.includes('skirt')
  if (goes('socks')) pick('socks', (c) => (c.id === 'tights' ? (bare && on.top?.id !== 'sundress' ? 2 : 0) : 1))
  const said = (c: Card | undefined, ...l: string[]) => !!c && l.some((t) => wordsOf(c).has(t))
  // (gloves are for work with the legs covered and boots on, or for the cold: nobody wears them with shorts or in the sun)
  const warm = [on.top, on.bottom].some((c) => c && (isShort(c) || said(c, 'summer', 'beach') || c.tags?.includes('skirt')))
  const gloved = (c: Card) => !warm && (said(c, 'work') ? said(on.shoes, 'work') : !!on.over && said(on.over, 'winter'))
  // (a crown is for a party dress, or for a child who plays; on anyone else it is one in many)
  const crowned = (o.id === 'party' || o.id === 'fantasy' || !!ask.style) && (f.age < 13 || (!on.over && said(on.top, 'party', 'fantasy') && whole(on.top!)))
  const proper = (c: Card) => (c.slot === 'hands' ? +gloved(c) : /crown|wreath/.test(c.id) && !crowned ? 0.03 : 1)
  for (const s of ['hat', 'hands', 'wrist', 'jewel', 'back'] as const)
    if (goes(s)) pick(s, (c) => proper(c) * (c.instead?.length ? (Object.values(on).some((q) => wordsOf(q).has('summer') || wordsOf(q).has('beach')) ? 0 : 0.06) : 1))
  // (many go bareheaded: a face and its hair are seen; a broad straw hat on every fourth head made them one family)
  if (on.hat && !ask.lock?.has('hat') && !on.hat.instead?.length) {
    const straw = lch(on.hat.colors[0] ?? '#808080')
    const broad = straw[2] > 70 && straw[2] < 95 && straw[0] > 0.72
    // (a crown is what a party is for)
    const meant = !!ask.style || o.id === 'party' || o.id === 'fantasy'
    if (lean?.taste.mark !== 'hat' && !d.of('hat on').yes(broad ? (meant ? 0.55 : 0.22) : meant ? 0.85 : 0.6)) delete on.hat
  }
  return on
}

// ── the cloth ──
type Made = 'knit' | 'denim' | 'suit' | 'legs' | 'light' | 'skirt' | 'small' | 'warm' | 'apron' | 'bag'
/** Of what kind of cloth a garment is made. */
function madeOf(c: Card): Made {
  const w = wordsOf(c)
  if (c.slot === 'back') return 'bag'
  if (c.slot === 'neck' || c.slot === 'hat') return w.has('knit') ? 'knit' : 'small'
  if (w.has('knit')) return 'knit'
  if (w.has('denim')) return 'denim'
  if (w.has('suit')) return 'suit'
  if (c.slot === 'over') return w.has('bib') ? 'apron' : 'warm'
  if (c.slot === 'bottom' && !w.has('skirt')) return 'legs'
  return c.slot === 'bottom' || c.instead?.includes('bottom') ? 'skirt' : 'light'
}
const KNITTED = new Set<string>(CLOTH_KINDS.filter((k) => ['knit', 'rib', 'cable', 'moss', 'fleece'].includes(clothOf(k)!.surface ?? '')))
const HEAVY = new Set<string>(['quilted', 'puffer', 'fleece', 'canvas', 'kilim', ...KNITTED])
const FLOWERY = new Set<string>([
  'flowers',
  'daisies',
  'roses',
  'tulips',
  'blossom',
  'ditsy',
  'sprigs',
  'lace',
  'eyelet',
  'hearts',
  'heartKnit',
  'butterflies',
  'cherries',
  'strawberries',
  'sequins',
  'leopard',
  'pleated',
  'sunflowers',
])
const TAILORED = new Set<string>(['twill', 'tweed', 'herringbone', 'pinstripe', 'glen', 'windowpane', 'hound', 'velvet', 'cord', 'tartanDark', 'linen'])
const LEGS = new Set<string>([
  'twill',
  'cord',
  'linen',
  'canvas',
  'cloth',
  'denim',
  'tweed',
  'herringbone',
  'pinstripe',
  'glen',
  'windowpane',
  'tartan',
  'tartanDark',
  'camo',
  'ticking',
  'velvet',
  'hound',
  'upright',
  'gingham',
  'plaid',
])
const BAGS = new Set<string>(['canvas', 'denim', 'twill', 'camo', 'tartan', 'quilted', 'stripes', 'serape', 'kilim', 'confetti', 'cats', 'stars', 'terrazzo', 'checker'])
const APRONS = new Set<string>([
  'linen',
  'canvas',
  'cloth',
  'denim',
  'gingham',
  'ticking',
  'hens',
  'carrots',
  'cherries',
  'lemons',
  'sprigs',
  'ditsy',
  'wheat',
  'plaid',
  'folk',
  'bees',
  'strawberries',
  'patchwork',
])
const WARM = new Set<string>(['quilted', 'puffer', 'fleece', 'twill', 'tweed', 'velvet', 'tartan', 'plaid', 'hound', 'cord', 'canvas', 'herringbone', 'camo', 'folk', 'damask', 'kilim'])
/** too stiff for a shirt; and what a shirt may be of but not a T-shirt */
const STIFF = new Set<string>(['cord', 'tweed', 'canvas', 'pleated', 'glen', 'herringbone', 'tartanDark', 'damask'])
const SHIRTS = new Set<string>(['twill', 'denim', 'pinstripe', 'windowpane', 'linen', 'hound', 'ticking', 'patchwork', 'velvet', 'lace', 'eyelet'])
/** How well a cloth suits a garment, a person and where they go (0: never). */
function clothFor(k: ClothKind, c: Card, o: Occasion, f: Figure): number {
  const of = madeOf(c)
  const q = clothOf(k)!
  if (of === 'knit' ? !KNITTED.has(k) : of === 'denim' ? k !== 'denim' && !(k === 'cord' || k === 'canvas' || k === 'twill' || k === 'patchwork') : false) return 0
  if (of === 'suit' && !TAILORED.has(k)) return 0
  if (of === 'legs' && !LEGS.has(k) && o.id !== 'sleep' && !(o.id === 'sport' && isWoman(f) && !HEAVY.has(k))) return 0
  if (of === 'bag' && !BAGS.has(k)) return 0
  if (of === 'apron' && !APRONS.has(k)) return 0
  if (of === 'warm' && !WARM.has(k)) return 0
  if ((of === 'light' || of === 'small' || of === 'skirt') && HEAVY.has(k)) return 0
  if ((of === 'light' || of === 'small') && STIFF.has(k)) return 0
  if (of === 'light' && k === 'velvet' && o.id !== 'party' && o.id !== 'fantasy') return 0
  if (of === 'light' && !wordsOf(c).has('collar') && !/blouse|dress/.test(c.id) && SHIRTS.has(k)) return 0
  if (of === 'legs' && HEAVY.has(k) && k !== 'canvas') return 0
  if (!isWoman(f) && f.age > 5 && FLOWERY.has(k)) return 0
  const kid = f.age < 13
  if (q.tags.length && q.tags.every((t) => t === 'kids' || t === 'sleep') && !kid && o.id !== 'sleep') return 0
  const suit = o.cloth.some((t) => q.tags.includes(t))
  let v = suit ? 1 : q.loud > 1 ? 0.01 : 0.07
  if (kid && q.tags.includes('kids')) v *= 2.2
  if (!kid && q.tags.includes('kids') && q.loud === 2 && o.id !== 'sleep' && o.id !== 'beach') v *= 0.3
  if (of === 'denim' && k === 'denim') v = 6
  if (f.age > 60 && q.tags.includes('sport')) v *= 0.2
  // (a cloth that says much by itself is not on everyone)
  if (o.id !== 'party' && o.id !== 'sleep' && (k === 'satin' || k === 'velvet' || k === 'waffle')) v *= 0.3
  return v
}
const DENIMS = ['#3f5f8a', '#2f4568', '#5c80a8', '#7f9fc0', '#29344c', '#3a3d44', '#8a93a0', '#e6dcc6']
const LEATHERS = ['#6e4528', '#4a2e1e', '#8a5a34', '#2c211d', '#a8713e']

// ── the colours: who wears which of the set ──
type Tone = keyof Pick<Palette, 'main' | 'second' | 'neutral' | 'accent'>
const WAYS: { top: Tone; bottom: Tone; over: Tone; odds: number }[] = [
  { top: 'neutral', bottom: 'second', over: 'main', odds: 3 },
  { top: 'main', bottom: 'second', over: 'neutral', odds: 3 },
  { top: 'main', bottom: 'neutral', over: 'second', odds: 2.2 },
  { top: 'second', bottom: 'neutral', over: 'main', odds: 1.6 },
  { top: 'neutral', bottom: 'main', over: 'second', odds: 2 },
  { top: 'accent', bottom: 'second', over: 'neutral', odds: 1.2 },
  { top: 'neutral', bottom: 'neutral', over: 'main', odds: 1.2 },
  { top: 'second', bottom: 'main', over: 'neutral', odds: 1.2 },
  { top: 'main', bottom: 'main', over: 'second', odds: 1 },
]
/** A smaller colour of a garment: as near to its first as it was made, or what it is by its look (leather, brass, white). */
function follow(c: Card, k: number, ground: string, p: Palette, d: Dice): string {
  const was = c.colors[k] ?? c.colors[0] ?? '#808080'
  const [a, b] = [lch(c.colors[0] ?? '#808080'), lch(was)]
  if (unlike(was, c.colors[0] ?? '#808080') < 0.17) return shade(ground, { l: (b[0] - a[0]) * (light(ground) > 0.85 && b[0] > a[0] ? 0 : 1) })
  if (b[2] > 65 && b[2] < 95 && b[1] > 0.09 && b[0] > 0.6 && b[0] < 0.82) return jitter('#cfa044', d.of(`brass ${k}`), 0.5)
  if (b[2] > 30 && b[2] < 85 && b[0] < 0.56 && b[1] > 0.02) return p.leather
  // (a dark visor, a dark sole stays dark)
  if (b[0] < 0.4) return shade(p.leather, { l: Math.min(0, 0.33 - light(p.leather)) })
  if (b[0] > 0.86 && b[1] < 0.06) return light(ground) > 0.86 ? shade(p.neutral, { l: -0.05 }) : p.neutral
  return unlike(p.accent, ground) > 0.12 ? p.accent : p.neutral
}
/** Quieter, when another garment already has the strong colour. */
const calm = (h: string) => (strong(h) > 0.085 ? shade(h, { c: 0.085 / strong(h), l: (0.55 - light(h)) * 0.12 }) : h)

function coloured(on: On, o: Occasion, ask: Ask, d: Dice, look: Look | null, lean: Lean | null): Parts {
  const f = ask.figure
  const kid = f.age < 13
  const fond = lean?.colour
  const p = fond ? fondOf(d.of('palette'), o.id, lean.taste.colour.id, fond === 'all', ask.skin) : palette(d.of('palette'), o.id)
  const way = {
    ...d.of('way').pick(
      WAYS,
      WAYS.map((w) => w.odds * (o.id === 'folk' && w.top === 'neutral' ? 2.5 : 1)),
    ),
    ...look?.way,
  }
  // (the colour they are fond of is on what is seen first: the coat, or the top under an apron)
  const first = on.over && !on.over.tags?.includes('bib') && (fond === 'all' || madeOf(on.over) !== 'denim') ? 'over' : 'top'
  const gave = way[first]
  if (fond) for (const s of ['top', 'bottom', 'over'] as const) way[s] = s === first ? 'main' : way[s] === 'main' ? gave : way[s]
  // ── grounds ──
  const ground: Partial<Record<Slot, string>> = {}
  const whole = on.top && !on.bottom
  const seen = (s: Slot) => !!on[s]
  const legs = seen('bottom') && !['skirt', 'denim'].includes(madeOf(on.bottom!))
  // (a jacket and trousers of one colour: a suit)
  const suit = legs && !!on.over?.tags?.includes('suit') && !on.over.tags.includes('coat') && !(ask.lock?.has('over') ?? false) && !(ask.lock?.has('bottom') ?? false) && d.of('suit').yes(0.65)
  const set =
    !whole &&
    !suit &&
    (!legs || o.id === 'sleep' || o.id === 'sport') &&
    !(seen('bottom') && madeOf(on.bottom!) === 'denim') &&
    seen('top') &&
    seen('bottom') &&
    d.of('set').yes(o.set ?? 0) &&
    (o.id === 'sleep' || madeOf(on.top!) !== 'knit' || o.id === 'sport')
  if (seen('top')) ground.top = whole && way.top === 'neutral' && !look?.way?.top && d.of('dress').yes(0.6) ? p.main : p[way.top]
  if (seen('bottom')) {
    let b = way.bottom === way.top ? shade(p[way.bottom], { l: light(p[way.bottom]) > 0.6 ? -0.24 : 0.24 }) : p[way.bottom]
    // (light trousers are for summer and for the town)
    if (legs && light(b) > 0.8 && o.id !== 'beach' && o.id !== 'sleep') b = shade(b, { l: 0.74 - light(b), c: 1.15 })
    if (legs && !['party', 'fantasy', 'beach', 'sleep', 'sport'].includes(o.id) && d.of('calm legs').yes(kid ? 0.4 : 0.85)) b = calm(b)
    ground.bottom = b
    if (madeOf(on.bottom!) === 'denim' && fond !== 'all' && d.of('blue').yes(0.8))
      ground.bottom = jitter(d.of('which blue').pick(DENIMS, o.id === 'work' ? [4, 3, 3, 1, 1.5, 0.6, 0.4, 0.3] : [3, 3, 2, 1.5, 2, 1.4, 1, 0.8]), d.of('blue j'))
  }
  if (seen('over')) {
    ground.over = way.over === 'neutral' ? shade(p.neutral, { l: -0.1 - 0.2 * d.of('over')(), c: 1.3 }) : p[way.over]
    if (madeOf(on.over!) === 'denim' && fond !== 'all') ground.over = jitter(d.of('coat blue').pick(DENIMS, [3, 2, 3, 2, 1, 1, 1, 0.5]), d.of('coat blue j'))
    if (on.over!.id === 'leather' && !fond) ground.over = d.of('hide').pick(LEATHERS, [2, 3, 1, 4, 1])
  }
  if (suit) {
    const c = !fond && light(ground.over!) > 0.6 && d.of('dark').yes(0.7) ? p.second : ground.over!
    ground.over = ground.bottom = light(c) > 0.72 && !fond ? shade(c, { l: 0.68 - light(c) }) : c
    if (light(ground.top!) < 0.6 && !(ask.lock?.has('top') ?? false)) ground.top = p.neutral
  }
  // one strong colour over a large area at most: the garment that keeps it is the outermost, or the dice's
  const large = (['over', 'top', 'bottom'] as const).filter((s) => ground[s] && strong(ground[s]!) > 0.115 && !(ask.lock?.has(s) ?? false))
  if (large.length > 1) {
    const keep = fond && large.includes(first) ? first : d.of('strong').pick(large, large.map((s) => (s === 'top' ? 1.4 : 1))) // prettier-ignore
    for (const s of large) if (s !== keep) ground[s] = calm(ground[s]!)
  }
  // ── which garment has the pattern ──
  const [plain, quiet, big, rare] = o.loud
  const odds = kid ? [plain, quiet, big * 1.6, 0] : f.age > 65 ? [plain * 1.4, quiet * 1.3, big * 0.6, 0] : [plain * 1.4, quiet, big, rare + 0.02]
  const level = d.of('loud').pick([0, 1, 2, 3] as const, odds)
  const may = (['top', 'bottom', 'over', 'neck', 'back'] as const).filter((s) => on[s]?.cloth && !(ask.lock?.has(s) ?? false) && !wordsOf(on[s]!).has('loud'))
  const bearing = (s: Slot): number => {
    const m = madeOf(on[s]!)
    if (s === 'top') return whole ? 5 : on.over && !on.over.tags?.includes('bib') ? 1.6 : 3
    if (s === 'bottom') return m === 'skirt' ? 3 : m === 'denim' ? 0.1 : m === 'legs' && level > 1 ? 0.35 : 0.8
    if (s === 'over') return 1.6
    return s === 'neck' ? 1.1 : 0.7
  }
  const bold = level && may.length ? d.of('bold').pick(may, may.map(bearing)) : null // prettier-ignore
  const kinds: Partial<Record<Slot, ClothKind>> = {}
  for (const s of ['top', 'bottom', 'over', 'neck', 'socks', 'hands', 'back', 'hat'] as const) {
    const c = on[s]
    if (!c?.cloth || (ask.lock?.has(s) ?? false)) continue
    const e = d.of(`cloth ${s}`)
    // (a second, quiet pattern now and then: small things and socks most of all)
    const list = look?.cloth?.[s]?.split(' ').filter((k, i, all) => all.indexOf(k) === i && clothOf(k)) as ClothKind[] | undefined
    if (list?.length && !(set && s === 'bottom') && e.of('of the look').yes(['party', 'wedding', 'fantasy'].includes(o.id) ? 0.95 : 0.8)) {
      const taken = Object.values(kinds).some((k) => (clothOf(k)?.loud ?? 0) > 1)
      const times = look!.cloth![s]!.split(' ')
      const odds = list.map((k) => (clothFor(k, c, o, f) > 0 && !(taken && clothOf(k)!.loud > 1) && !(clothOf(k)!.loud && wordsOf(c).has('loud')) ? times.filter((t) => t === k).length : 0))
      if (odds.some((v) => v > 0)) {
        kinds[s] = e.of('kind of the look').pick(list, odds)
        continue
      }
    }
    const loudest =
      Object.values(kinds).some((k) => (clothOf(k)?.loud ?? 0) > 1) || (look?.cloth && s === bold)
        ? 0
        : s === bold
          ? level
          : (s === 'neck' || s === 'socks') && e.of('quiet').yes(level > 1 ? 0.12 : 0.4)
            ? 1
            : 0
    for (let l: number = loudest; l >= 0 && !kinds[s]; l--) {
      const list = CLOTH_KINDS.filter((k) => clothOf(k)!.loud === l)
      const odds = list.map((k) => clothFor(k, c, o, f))
      if (odds.some((v) => v > 0.06)) kinds[s] = e.of('kind').pick(list, odds)
    }
  }
  if (set) {
    if (clothOf(kinds.top)?.loud) kinds.bottom = kinds.top
    else if (clothOf(kinds.bottom)?.loud && clothFor(kinds.bottom!, on.top!, o, f) > 0) kinds.top = kinds.bottom
    else if (madeOf(on.bottom!) !== 'suit' && kinds.top) kinds.bottom = kinds.top
  }
  // (who does not care: a stripe with a check)
  if (lean && lean.neat < MESSY && d.of('stripe and check').yes(0.5)) {
    const put = (s: Slot, l: readonly ClothKind[]) => {
      if (!may.includes(s as (typeof may)[number])) return
      const odds = l.map((k) => clothFor(k, on[s]!, o, f))
      if (odds.some((v) => v > 0)) kinds[s] = d.of(`mixed ${s}`).pick(l, odds)
    }
    put('top', ['stripes', 'breton', 'ticking', 'upright', 'bandsWide'])
    put(on.over ? 'over' : 'bottom', ['plaid', 'gingham', 'tartan', 'windowpane', 'glen'])
  }
  // ── what stands by what ──
  // (velvet is deep; cloth is not the colour of the skin; the top and the legs are one colour or clearly two)
  for (const x of ['top', 'bottom', 'over'] as const) if (ground[x] && kinds[x] === 'velvet' && light(ground[x]!) > 0.6) ground[x] = shade(ground[x]!, { l: -0.25, c: 1.2 })
  /** `apart`, and of its two ways (lighter, darker) the one that is still the colour they are fond of. */
  const away = (x: Slot, from: string, gap: number): string => {
    const h = ground[x]!
    if (!fond || x !== first) return apart(h, from, gap)
    const [l, c, t] = lch(h)
    const id = calledOf(h)
    const two = [light(from) + gap + 0.01, light(from) - gap - 0.01].filter((q) => q > 0.2 && q < 0.95).toSorted((a, b) => Math.abs(a - l) - Math.abs(b - l)).map((q) => hexOf([q, c, t])) // prettier-ignore
    return Math.abs(l - light(from)) >= gap ? h : (two.find((q) => calledOf(q) === id) ?? apart(h, from, gap))
  }
  const free = (x: Slot) => !!ground[x] && !(ask.lock?.has(x) ?? false)
  if (free('top') && unlike(ground.top!, ask.skin) < 0.12) ground.top = away('top', ask.skin, 0.13)
  if (suit) ground.over = ground.bottom = away('over', ground.top!, 0.17)
  else if (set && free('bottom')) ground.bottom = ground.top
  else if (ground.top && free('bottom')) {
    ground.bottom = apart(ground.bottom!, ground.top, 0.17)
    if (light(ask.skin) > 0.3 && unlike(ground.bottom, ask.skin) < 0.08) ground.bottom = apart(shade(ground.bottom, { l: light(ground.bottom) > light(ground.top) ? 0.1 : -0.1 }), ground.top, 0.17)
  }
  if (!suit && free('over') && ground.top) ground.over = away('over', ground.top, 0.12)
  if (fond && lean.taste.colour.id === 'pink') for (const x of ['top', 'bottom', 'over'] as const) if (free(x) && (fond === 'all' || x === first)) ground[x] = rosy(ground[x]!)
  // ── how each is worn ──
  const out: Parts = {}
  const sewn = d.of('sewn').yes(o.sewn)
  const stitch = d.of('stitch').pick(o.stitches)
  const thread = (g: string) => {
    const l = [p.thread, p.accent, p.neutral, p.main].filter((c) => unlike(c, g) > 0.17)
    return l.length ? l[0] : shade(g, { l: light(g) > 0.55 ? -0.3 : 0.32 })
  }
  const usual = o.wear ? o.wear[0] + (o.wear[1] - o.wear[0]) * d.of('wear')() : 0
  const worn = !lean ? usual : lean.neat < MESSY ? Math.max(usual, 0.4 + 0.45 * d.of('worn out')()) : lean.neat > NEAT ? 0 : usual
  let bordered = 0
  for (const s of WORN) {
    const c = on[s]
    if (!c) continue
    if (ask.lock?.has(s) && ask.was?.[s]) {
      out[s] = ask.was[s]
      continue
    }
    const e = d.of(`wears ${s}`)
    const big = ground[s]
    // (socks that go with nothing they have on; or all the small things of one leather and one colour)
    const g = big ?? (s === 'socks' && lean && lean.neat < MESSY ? e.of('odd').pick(SOCKS) : small(c, s, p, ground, ask, o, e, !!lean && (lean.neat > NEAT || fond === 'all')))
    const k = kinds[s]
    const q = clothOf(k)
    const w: Worn = { id: c.id }
    const cloth: Cloth = {}
    const colors: string[] = [g, follow(c, 1, g, p, e), follow(c, 2, g, p, e)]
    if (k) {
      w.kind = k
      if (q!.loud) {
        const pool = q!.uses > 2
        const from = set && s === 'bottom' ? d.of('wears top') : e
        const [a, b, t] = printed(g, p, from.of('print'), q!.loud === 1 && !pool, q!.fourth === 'leaf')
        colors[1] = k === 'leopard' ? apart('#4a2e20', g, 0.25) : a
        if (suit && s === 'bottom') colors[1] = shade(g, { l: light(g) > 0.5 ? -0.13 : 0.15 })
        cloth.third = k === 'leopard' ? shade(g, { l: -0.14, c: 1.3 }) : b
        if (q!.uses > 3) cloth.thread = t
        const sizes = q!.sizes ?? [1]
        const n = from.of('size').pick(sizes, sizes.map((_v, i) => (i ? 0.6 : 1.4))) // prettier-ignore
        cloth.scale = s === 'neck' || s === 'socks' ? Math.min(...sizes) : n
      }
      const plain = !q!.loud
      // (borders: on what falls loose and is plain, two at most, the same on both)
      const loose = madeOf(c) === 'light' || madeOf(c) === 'skirt' || madeOf(c) === 'apron' || (o.id === 'winter' && s === 'top')
      if (plain && loose && o.edges && bordered < 2 && !c.tags?.includes('collar') && d.of('edged').yes(o.edged ?? 0) && (o.id === 'folk' || isWoman(f))) {
        bordered++
        cloth.stitch = d.of('edge').pick(o.edges)
        cloth.thread = apart(jitter(unlike(p.accent, g) > 0.18 ? p.accent : p.main, d.of('edge thread'), 0.5), g, 0.17)
        cloth.third = apart(unlike(p.main, g) > 0.15 && p.main !== cloth.thread ? p.main : p.second, g, 0.14)
        colors[1] = apart(hexOf([light(g) > 0.6 ? 0.52 : 0.72, 0.08, 128]), g, 0.15)
      } else if (madeOf(c) === 'denim') {
        cloth.stitch = d.of('jeans').pick(['jeans', 'double', 'run'], [3, 2, 1])
        cloth.thread ??= light(g) > 0.75 ? shade(g, { l: -0.25, c: 1.5 }) : jitter('#d8a45a', e.of('thread'), 0.7)
        cloth.wear = Math.round((0.1 + 0.6 * e.of('worn')() ** 1.5) * (lean && lean.neat > NEAT ? 0.2 : 1) * 100) / 100
      } else if (sewn && s !== 'socks' && s !== 'neck' && !(q!.loud > 1)) {
        cloth.stitch = stitch
        cloth.thread ??= thread(g)
      }
      if (worn > 0.03 && !cloth.wear && s !== 'neck' && !KNITTED.has(k)) cloth.wear = Math.round(worn * (0.6 + 0.4 * e.of('worn')()) * 100) / 100
      if (o.shine && plain && (k === 'cloth' || k === 'satin' || k === 'twill') && (madeOf(c) === 'light' || madeOf(c) === 'skirt' || s === 'neck') && e.of('shine').yes(o.shine))
        cloth.shine = Math.round((0.3 + 0.4 * e.of('how')()) * 100) / 100
    } else if (madeOf(c) === 'denim') {
      cloth.stitch = 'jeans'
      cloth.thread = jitter('#d8a45a', e.of('thread'), 0.7)
      cloth.wear = Math.round((0.1 + 0.5 * e.of('worn')()) * 100) / 100
    }
    w.colors = c.colors.map((_v, i) => colors[i] ?? colors[0])
    // (the pattern's own colour is always the second, whatever the card says of itself)
    if (q?.loud && w.colors.length < 2) w.colors.push(colors[1])
    if (Object.keys(cloth).length) w.cloth = cloth
    out[s] = w
  }
  marked(out, on, o, ask, d, lean?.neat ?? 0.5)
  if (set && out.top && out.bottom) {
    const [a, b] = [out.top, out.bottom]
    if (a.kind === b.kind) {
      b.cloth = { ...b.cloth, ...a.cloth }
      if (clothOf(a.kind)?.loud && b.colors && a.colors) b.colors[1] = a.colors[1]
    }
  }
  return out
}
/** tops without an opening in front: a drawing may lie across the chest (other cards say so with the word `whole`) */
const WHOLE = new Set(['candy-dress', 'tier-dress', 'bubble-dress', 'tee', 'tee-in', 'long-in', 'tank', 'jersey', 'rollneck', 'hoodie', 'sundress'])
/** One drawing on one garment that is plain and seen; and on worn trousers a patch. */
function marked(out: Parts, on: On, o: Occasion, ask: Ask, d: Dice, neat: number) {
  const e = d.of('mark')
  const m = MARKS[o.id]
  const f = ask.figure
  const plain = (s: Slot) => !!on[s]?.cloth && !(ask.lock?.has(s) ?? false) && !clothOf(out[s]?.kind)?.loud && !wordsOf(on[s]!).has('loud')
  const bib = (s: Slot) => on[s]?.tags?.includes('bib')
  const put = (s: Slot, p: Print) => {
    const w = out[s]!
    const drawn = clothOf(w.kind)
    const cloth: Cloth = { ...w.cloth, print: readPrint(seenOn(p, w.colors![0]!, KNITTED.has(w.kind ?? '') && drawn?.surface !== 'fleece')) }
    // (a sewn border and a drawing do not share a hem)
    if ((p.at === 'low' || p.at === 'skirt') && cloth.stitch && Object.hasOwn(EDGES, cloth.stitch)) return
    out[s] = { ...w, cloth }
  }
  if (m && e.yes(isKid(f) ? m.kids : m.grown)) {
    const places: [Slot, PlaceName, number][] = []
    const add = (s: Slot, at: PlaceName, odds: number) => void (plain(s) && places.push([s, at, odds]))
    const covered = !!on.over && !bib('over')
    if (bib('over')) add('over', 'bib', 5)
    else if (on.over) add('over', wordsOf(on.over).has('work') || o.id === 'folk' ? 'back' : 'heart', 1)
    if (bib('bottom') && !on.over) add('bottom', 'bib', 4)
    else if (on.top && !bib('over') && !bib('bottom') && !covered) {
      const whole = WHOLE.has(on.top.id) || wordsOf(on.top).has('whole')
      // (a child's shirt and one for games: rather one picture than a pattern)
      if (whole && (isKid(f) || o.id === 'sport') && !plain('top') && out.top && out.top.kind !== out.bottom?.kind && !(ask.lock?.has('top') ?? false) && e.of('plain').yes(0.6)) {
        const { scale: _s, turn: _t, ...rest } = out.top.cloth ?? {}
        out.top = { ...out.top, kind: madeOf(on.top) === 'knit' ? 'knit' : 'cloth', cloth: rest }
      }
      if (whole) add('top', o.id === 'sport' && e.of('back').yes(0.3) ? 'back' : 'chest', 5)
      else add('top', m.sewn ? 'neck' : 'heart', 1.5)
    }
    const skirt = on.bottom ? madeOf(on.bottom) === 'skirt' : on.top && madeOf(on.top) === 'skirt'
    if (skirt && isWoman(f)) add(on.bottom ? 'bottom' : 'top', on.bottom && wordsOf(on.bottom).has('long') ? 'low' : 'skirt', m.sewn ? 3 : 1)
    if (m.sewn && on.bottom && !skirt && isWoman(f)) add('bottom', 'shin', 0.8)
    if (places.length) {
      const [s, at] = e.of('place').pick(places, places.map((q) => q[2])) // prettier-ignore
      const large = at === 'chest' || at === 'back'
      const of = m.of.filter(
        (n) => (isWoman(f) || f.age < 8 || !['rose', 'butterfly', 'heart', 'wreath', 'garden', 'daisies', 'bunny', 'cat'].includes(n)) && (!drawingOf(n).round || at === 'chest' || at === 'low'),
      )
      if (of.length) {
        const n = e.of('which').pick(of)
        const knitted = KNITTED.has(out[s]!.kind ?? '')
        const as: Print['as'] = knitted && large ? 'knit' : m.sewn || at === 'neck' ? 'sewn' : at === 'heart' || (at === 'bib' && e.of('badge').yes(0.4)) ? 'patch' : 'print'
        const size = at === 'neck' ? 2 : large ? (as === 'knit' ? e.of('size').pick([2, 3] as const) : e.of('size').pick([1, 2] as const)) : e.of('size').pick([1, 2] as const)
        put(s, { of: n, at, size, as })
      }
    }
  }
  // (what works gets mended: a knee, an elbow)
  const rough = o.id === 'work' || o.id === 'garden' || (o.id === 'school' && isKid(f)) || (o.id === 'old' && mannish(f))
  if (neat > NEAT || !(rough || neat < MESSY) || !e.of('mended').yes(o.id === 'work' || neat < MESSY ? 0.4 : 0.22)) return
  const legs = on.bottom && !['skirt', 'suit'].includes(madeOf(on.bottom)) && on.bottom.id !== 'leggings' && on.bottom.id !== 'shorts'
  const elbow = on.top && !on.over && plain('top') && KNITTED.has(out.top!.kind ?? '')
  const of = isKid(f) ? e.of('patch').pick(['square', 'heartPatch', 'oval'] as const) : 'square'
  if (elbow && !out.top!.cloth?.print) put('top', { of: 'oval', at: 'elbows', as: 'patch' })
  else if (legs && plain('bottom') && !out.bottom!.cloth?.print)
    put('bottom', { of, at: e.of('both').yes(0.3) ? 'knees' : 'knee', size: e.of('knee size').pick([1, 2] as const), as: 'patch', in: e.of('ink').yes(0.5) ? 'third' : undefined })
}
/** Gloves of the colour of any skin are seen as bare hands of another skin: every leather is, so they are dyed. How far they
 *  stay from the skins, and what there is when none of the outfit's own colours will do. */
export const LIKE_SKIN = 0.09
const GLOVES = ['#3f5a48']
const SOCKS = ['#c8433c', '#e6bf4a', '#5f8f56', '#47739f', '#8463a5', '#f1ece2']
/** The colours of the small things: shoes, socks, a hat, a scarf. */
function small(c: Card, s: Slot, p: Palette, on: Partial<Record<Slot, string>>, ask: Ask, o: Occasion, d: Dice, same = false): string {
  const was = lch(c.colors[0] ?? '#808080')
  const hide = was[2] > 30 && was[2] < 85 && was[1] > 0.02 && was[0] < 0.7
  const near = on.over ?? on.top ?? p.main
  if (s === 'shoes' || s === 'back' || s === 'wrist') {
    // (rubber boots: gay ones in the rain, green or brown at work)
    if (c.id === 'wellies') return d.pick([p.accent, p.main, p.second, '#3f5a48', p.leather], o.id === 'rain' || ask.figure.age < 13 ? [4, 3, 2, 1, 0] : [1, 0, 1, 3, 2])
    if (same) return c.id === 'wellies' || !hide ? (s === 'shoes' && was[0] > 0.8 ? p.neutral : p.accent) : p.leather
    if (hide) return d.yes(0.75) ? p.leather : jitter(d.pick(LEATHERS), d.of('j'))
    if (s === 'shoes' && was[0] > 0.8) return d.pick([p.neutral, '#f3f0e8', p.accent, p.second], [2, 3, 2, 1])
    return d.pick([p.accent, p.second, p.main, p.leather], [3, 1.4, 1, 1])
  }
  if (s === 'jewel') return was[1] > 0.09 && was[2] > 65 && was[2] < 95 ? jitter(c.colors[0], d.of('j'), 0.5) : p.accent
  if (s === 'socks')
    return c.id === 'tights'
      ? d.pick([shade(p.second, { l: -0.06 }), '#2f2a30', p.neutral, shade(ask.skin, { l: -0.05 })], o.id === 'wedding' ? [0, 0, 2, 2] : [1, 2, 1, 1])
      : d.pick([p.neutral, p.accent, p.main], [3, 1.6, 1])
  if (s === 'hands') return [p.accent, p.second, p.main, ...GLOVES].find((x) => SKINS.every((q) => unlike(x, q) > LIKE_SKIN))!
  if (s === 'hat') {
    if (hide && same) return p.leather
    if (hide && d.yes(0.75)) return d.pick([jitter(c.colors[0], d.of('j')), p.leather, shade(p.neutral, { l: -0.12 }), '#4a4d52'], [2, 2, 1.4, 1])
    const straw = was[2] > 70 && was[2] < 95 && was[0] > 0.72
    if (straw) return jitter(c.colors[0], d.of('j'))
    const l = [p.accent, p.main, p.second, p.leather, p.neutral].filter((x) => unlike(x, ask.hair) > 0.13)
    return l.length ? d.pick(l, l.map((_v, i) => 1 / (i + 1))) : apart(p.main, ask.hair, 0.2) // prettier-ignore
  }
  // (round the neck: seen on what it lies on)
  const l = [p.accent, p.main, p.neutral, p.second].filter((x) => unlike(x, near) > 0.13)
  return l.length ? d.pick(l, l.map((_v, i) => 1 / (i + 1))) : apart(p.accent, near, o.id === 'sunday' ? 0.25 : 0.2) // prettier-ignore
}

/** How unlike two outfits are (0 the same, 1 nothing in common). */
export function unlikeness(a: Parts, b: Parts): number {
  let [s, n] = [0, 0]
  for (const [slot, w] of [
    ['top', 3],
    ['bottom', 2],
    ['over', 2],
    ['shoes', 0.6],
    ['hat', 0.8],
    ['neck', 0.6],
  ] as [Slot, number][]) {
    // prettier-ignore
    const [x, y] = [a[slot], b[slot]]
    if (!x && !y) continue
    n += w
    if (!x || !y) s += w
    else s += w * (0.35 * (x.id === y.id ? 0 : 1) + 0.25 * (x.kind === y.kind ? 0 : 1) + 0.4 * Math.min(1, unlike(x.colors?.[0] ?? '#808080', y.colors?.[0] ?? '#808080') * 3.5))
  }
  return n ? s / n : 1
}
export type Outfit = { parts: Parts; style: Mood }
/** The same, and where it is for. */
export function dress(cards: ReadonlyMap<string, Card>, seed: number, ask: Ask): Outfit {
  const all = [...cards.values()].filter((c) => WORN.includes(c.slot) && (!!ask.taste || !isFitted(c)))
  const map = new Map(cards)
  if (ask.is) ask = { ...ask, figure: asOf(ask.figure, ask.is) }
  const { taste } = ask
  const lean = taste ? leanOf(dice(seed).of('lean'), ask, taste) : null
  let best: Outfit | null = null
  let far = -1
  const others = Object.fromEntries(Object.entries(ask.was ?? {}).filter(([s]) => !WORN.includes(s as Slot))) as Parts
  for (let k = 0; k < (ask.recent?.length ? 6 : 1); k++) {
    const d = dice(seed).of(`outfit ${k}`)
    const own = !ask.style && lean && !lean.surprise && taste!.style && yes(d.of('style'), taste!.style.often) ? taste!.style.id : ask.style
    const o = OCCASIONS.find((q) => q.id === own) ?? d.of('where').pick(OCCASIONS, OCCASIONS.map((q) => q.odds(ask.figure))) // prettier-ignore
    const look = lookOf(all, o, ask, d, lean)
    const on = choose(all, o, ask, d, look, lean)
    // (never without a top and something on the legs; what is put on so is coloured as the rest)
    const plain = dressed(map, Object.fromEntries(Object.entries(on).map(([s, c]) => [s, { id: c.id }])))
    for (const s of ['top', 'bottom'] as const) if (plain[s] && !on[s]) on[s] = map.get(plain[s].id)
    const parts = coloured(on, o, lean?.crossed ? { ...ask, figure: other(ask.figure) } : ask, d, look, lean)
    if (taste?.mark === 'glasses' && !others.glasses)
      parts.glasses = {
        id: dice(seed)
          .of('glasses')
          .pick([...cards.values()].filter((c) => c.slot === 'glasses')).id,
      }
    const hides = Object.values(on).flatMap((c) => c.instead ?? [])
    const kept = Object.fromEntries(Object.entries(others).filter(([s]) => !hides.includes(s as Slot)))
    const one: Outfit = { parts: { ...kept, ...parts }, style: o.id }
    const min = ask.recent?.length ? Math.min(...ask.recent.map((r) => unlikeness(r, parts))) : 0
    if (min > far) [best, far] = [one, min]
  }
  return best!
}
/** What a person wears, whole: garments, cloths, colours and sewing that go together. The same number, the same outfit. */
export const outfit = (cards: ReadonlyMap<string, Card>, seed: number, ask: Ask): Parts => dress(cards, seed, ask).parts
export { PALETTES }
