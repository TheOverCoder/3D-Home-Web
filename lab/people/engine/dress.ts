import type { Slot } from './kit'
import { heights, TWEAKS, type Figure, type Tweak, type Wish } from './people'
import type { Marks, Worn } from './recipe'
import { clash, type Card } from './rules'

// Getting dressed: what goes on takes off what it cannot be worn with, and nobody is ever left without clothes. And a
// person out of nothing but a number.

type Parts = Wish['parts']
/** the clothes, in the order they are looked at */
export const CLOTHES: Slot[] = ['top', 'bottom', 'over', 'neck', 'socks', 'shoes', 'hat', 'glasses', 'ears', 'hands', 'wrist', 'jewel', 'back']

/** Puts a part on (or takes a slot's off), and settles the rest. Returns what is worn then. */
export function wear(cards: Map<string, Card>, was: Parts, slot: Slot, put: Worn | null): Parts {
  const out: Parts = { ...was }
  if (put) out[slot] = put
  else delete out[slot]
  const mine = put ? cards.get(put.id) : undefined
  if (mine)
    for (const [s, w] of Object.entries(out) as [Slot, Worn][]) {
      const c = cards.get(w.id)
      if (s === slot || !c || !clash(mine, c)) continue
      // (a top or trousers in the way: another that goes with it, in the same colours)
      const other = s === 'top' || s === 'bottom' ? fits(cards, out, s, slot) : null
      if (other) out[s] = { id: other.id }
      else delete out[s]
    }
  return dressed(cards, out)
}
function fits(cards: Map<string, Card>, parts: Parts, slot: Slot, keep?: Slot): Card | null {
  const on = (Object.entries(parts) as [Slot, Worn][]).filter(([s]) => s !== slot && CLOTHES.includes(s) && (!keep || s === keep)).map(([, w]) => cards.get(w.id)!)
  for (const c of cards.values()) if (c.slot === slot && !c.instead?.length && on.every((o) => !clash(c, o))) return c
  return null
}
/** A top and something on the legs, always. */
export function dressed(cards: Map<string, Card>, parts: Parts): Parts {
  const out = { ...parts }
  const taken = (s: Slot) => Object.values(out).some((w) => w && cards.get(w.id)?.instead?.includes(s))
  for (const s of ['top', 'bottom'] as const) {
    if (out[s] || taken(s)) continue
    const c = fits(cards, out, s) ?? [...cards.values()].find((q) => q.slot === s && !q.instead?.length)
    if (c) out[s] = { id: c.id }
  }
  return out
}

// ── a person out of a number ──
/** [top, bottom, over, shoes, accent] */
const PALETTES = [
  ['#f3e6cc', '#47678c', '#b5483a', '#6e4528', '#e0a63a'],
  ['#f6efdc', '#7a6a45', '#6f8f4e', '#5a3c28', '#e8c24a'],
  ['#b5402f', '#3f5878', '#7a5232', '#4a2e1e', '#ead9b5'],
  ['#e3a73b', '#4b5b45', '#8a5a34', '#5b3b26', '#f5ead0'],
  ['#ede3ec', '#6b5a80', '#a78db5', '#5e4038', '#e2b25c'],
  ['#c96f4a', '#eadbc0', '#5f6f52', '#7b4b2e', '#2f5d62'],
  ['#2f7f7b', '#d9c39a', '#f1e7d2', '#8a5a36', '#e88b62'],
  ['#d98c86', '#5b4a52', '#f2e4d0', '#7a4a40', '#7f9a66'],
  ['#dce3df', '#3d5673', '#f0b429', '#c9402f', '#ffffff'],
  ['#f0dfb4', '#8b6b42', '#3e5e57', '#523522', '#c6533b'],
  ['#8c3548', '#38465c', '#d8be95', '#3f2a26', '#efd9c4'],
  ['#f4f0e4', '#2f4a5f', '#d9734e', '#a86e3e', '#5e8c61'],
]
export const SKINS = ['#f6d3b5', '#f0c09c', '#e3ad88', '#cf9670', '#b57e5b', '#95644a', '#774c36', '#583829', '#412a20']
/** hair colours of nature, [colour, tips]; the grey ones come with the years */
export const HAIRS: [string, string][] = [
  ['#17131a', '#2c2632'],
  ['#241712', '#4a2f1e'],
  ['#4a2c1a', '#7a4d2c'],
  ['#6b4128', '#96643c'],
  ['#8a3d1c', '#c06a34'],
  ['#b07a3c', '#dcae68'],
  ['#d9b878', '#f0dca8'],
  ['#8f8a84', '#b9b4ac'],
  ['#d8d3ca', '#efeae2'],
]
export const EYES = ['#3a2212', '#6b4423', '#8a6a35', '#5b7a3a', '#4f8a78', '#3f86a8', '#4a6f9a', '#7a8790']

export const LIDS = ['#8a5a4a', '#a8763a', '#6a7f8f', '#7a5a86', '#4f7a6a', '#b05a6a', '#3a3038']
/** where a beauty spot sits well */
export const SPOTS: [number, number][] = [
  [0.021, -0.045],
  [0.041, -0.034],
  [0.028, -0.077],
  [0.045, -0.012],
  [0.052, -0.058],
]
export type Locks = { face?: boolean; clothes?: boolean }
/** A person made of a number (the same number, the same person). What is locked stays as it was. */
export function anyone(cards: Map<string, Card>, seed: number, was?: Wish, lock: Locks = {}): Wish {
  let s = seed | 0
  const r = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const bell = (w = 1) => ((r() + r() + r()) / 1.5 - 1) * w
  const pick = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)]
  const woman = r() < 0.5
  const age = pick([7, 9, 12, 16, 20, 25, 30, 35, 42, 50, 58, 66, 74])
  const kid = age < 14
  const frame = Math.max(0, Math.min(1, (woman ? 0.06 : 0.94) + bell(0.12)))
  const [lo, mid, hi] = heights(age, frame)
  const figure: Figure = { height: mid + bell(1) * (hi - lo) * 0.42, age, frame, weight: bell(0.95), muscle: bell(0.8) + (woman ? 0 : 0.12), head: 1 + bell(0.03) }
  const all = [...cards.values()]
  const skinAt = Math.floor(r() * SKINS.length)
  const skin = SKINS[skinAt]
  const grey = age > 45 && r() < (age - 42) / 28
  // (light hair goes with the lighter skins)
  const hair = grey ? pick(HAIRS.slice(7)) : HAIRS[Math.floor(r() * (skinAt < 3 ? 7 : skinAt < 5 ? 4 : 2))]
  const face: Wish['face'] = {
    wide: bell(0.05),
    jaw: bell(0.07),
    chin: bell(0.6),
    cheek: bell(0.6),
    eyeSize: bell(0.07),
    eyeApart: bell(0.03),
    eyeTilt: bell(0.45),
    noseWide: bell(0.13) + skinAt * 0.018,
    noseLong: bell(0.1),
    noseOut: bell(0.32) - skinAt * 0.03,
    noseUp: bell(0.5),
    lipsFull: bell(0.16) + skinAt * 0.03,
    lipsWide: bell(0.06),
    browHigh: bell(0.25),
    browTilt: bell(0.35),
    browThick: bell(0.3),
    ears: bell(0.1),
  }
  const eye = skinAt < 4 ? pick(EYES) : pick(EYES.slice(0, 3))
  const rest = 0.14 + r() * 0.34
  const her = ['long', 'bob', 'bob-open', 'plaits', 'bun', 'ponytail', 'curls', 'afro', 'short']
  const his = ['swept', 'short', 'crop', 'curls', 'afro', 'locs', 'ponytail']
  const curly = ['afro', 'locs', 'curls', 'plaits', 'crop', 'bun']
  const styles = (woman ? her : his).filter((h) => cards.has(h) && (kid ? h !== 'bun' && h !== 'swept' : woman || true) && (skinAt < 6 || curly.includes(h)) && (skinAt > 3 || h !== 'afro'))
  const bald = !woman && age > 48 && r() < 0.4
  const parts: Parts = {}
  parts.hair = { id: bald ? 'ring' : pick(styles) }
  parts.brows = { id: woman || kid ? 'brows-soft' : r() < 0.3 ? 'brows-bushy' : 'brows-full' }
  if (!woman && age > 19 && r() < 0.42) parts.beard = { id: pick(['moustache', 'beard-short', 'beard-short', 'beard-full']) }
  if (r() < (age > 60 ? 0.6 : 0.16)) parts.glasses = { id: pick(all.filter((c) => c.slot === 'glasses')).id }
  if (woman && !kid && r() < 0.4) parts.ears = { id: 'hoops' }

  // ── clothes: one set of colours, one pattern at most ──
  const [cTop, cBottom, cOver, cShoes, cMore] = pick(PALETTES)
  let on: Parts = {}
  const coat = r()
  const choose = (slot: Slot, ok: (c: Card) => boolean) => {
    const l = all.filter((c) => c.slot === slot && ok(c) && (Object.values(on) as Worn[]).every((w) => !clash(c, cards.get(w.id)!)))
    return l.length ? pick(l) : null
  }
  const lady = new Set(['blouse', 'sundress', 'shirtdress', 'skirt-short', 'skirt-knee', 'skirt-long', 'pinafore', 'leggings', 'flats'])
  const grown = new Set(['suit-trousers', 'blazer', 'waistcoat', 'leather', 'tie', 'braces', 'tall-boots'])
  const fine = (c: Card) => (woman || !lady.has(c.id)) && (!kid || !grown.has(c.id)) && (age < 60 || !['tank', 'shorts', 'varsity', 'hoodie', 'skirt-short'].includes(c.id))
  const plain = r() < 0.45
  const paint = (c: Card, a: string, b: string, k: string): Worn => ({ id: c.id, colors: c.colors.map((_v, i) => [a, b, k][i]) })
  const top = choose('top', fine)!
  on.top = paint(top, cTop, cMore, cMore)
  if (!top.instead?.includes('bottom')) {
    const b = choose('bottom', fine)!
    on.bottom = paint(b, cBottom, cMore, cShoes)
    if (!plain && top.cloth && r() < 0.5) on.top.kind = pick(['stripes', 'plaid', 'dots', 'flowers'])
  }
  if (coat < 0.45) {
    const c = choose('over', (q) => fine(q) && q.id !== 'apron')
    if (c) on.over = paint(c, cOver, cMore, cShoes)
  }
  const s0 = choose('shoes', fine)!
  on.shoes = paint(s0, cShoes, '#f3efe6', '#2a1c18')
  if (r() < 0.6) {
    const c = choose('socks', (q) => (q.id === 'tights') === (woman && !on.bottom))
    if (c) on.socks = paint(c, '#f3efe6', cMore, cMore)
  }
  if (r() < 0.22) {
    const c = choose('neck', fine)
    if (c) on.neck = paint(c, cMore, cTop, cShoes)
  }
  if (!bald && r() < 0.18) {
    const c = choose('hat', (q) => q.id !== 'hijab')
    if (c) on.hat = paint(c, cOver, cShoes, cMore)
  }
  // (small things: now and then, and never all together)
  for (const [slot, odds] of [
    ['wrist', kid ? 0.06 : 0.22],
    ['jewel', woman ? 0.22 : 0.03],
    ['back', kid ? 0.25 : 0.12],
    ['hands', coat < 0.45 ? 0.14 : 0.03],
  ] as const) {
    if (r() > odds) continue
    const c = choose(slot, () => true)
    if (c) on[slot] = c.slot === 'back' ? paint(c, cOver, cShoes, '#d9b04a') : slot === 'hands' ? paint(c, cMore, cShoes, cTop) : { id: c.id }
  }
  on = dressed(cards, on)
  const keepFace = lock.face && was
  const keepClothes = lock.clothes && was
  const kept = Object.fromEntries(CLOTHES.filter((c) => c !== 'glasses' && c !== 'ears' && was?.parts[c]).map((c) => [c, was!.parts[c]]))
  const looks = keepFace ? Object.fromEntries((['hair', 'brows', 'lashes', 'beard', 'glasses', 'ears'] as Slot[]).filter((c) => was.parts[c]).map((c) => [c, was.parts[c]])) : parts
  const me: Wish = keepFace
    ? { ...was, figure: { ...figure, age: was.figure.age, frame: was.figure.frame, height: was.figure.height } }
    : {
        figure,
        skin,
        red: (0.3 + r() * 0.5) * (1 - skinAt * 0.08),
        paint: woman && !kid ? r() * 0.7 : 0.15,
        stubble: !woman && age > 18 && !parts.beard ? r() * 0.5 : 0,
        eye,
        hair: hair[0],
        tips: hair[1],
        face,
        rest: { smileL: rest, smileR: rest * (0.8 + r() * 0.2) },
        parts: {},
      }
  if (keepClothes) me.figure = keepFace ? was.figure : figure
  me.parts = { ...looks, ...(keepClothes ? kept : on) }
  if (!keepFace) {
    // (freckles come with light skins, most of all with red hair)
    const red = hair[0] === '#8a3d1c'
    const marks: Marks = {}
    if (skinAt < 5 && r() < (red ? 0.75 : kid ? 0.3 : 0.14)) marks.freckles = 0.35 + r() * 0.65
    if (!kid && r() < 0.16) marks.spot = pick(SPOTS).map((v, k) => v * (k ? 1 : r() < 0.5 ? 1 : -1)) as [number, number]
    if (woman && age > 15 && r() < 0.4) marks.lids = { color: pick(LIDS), much: 0.3 + r() * 0.5 }
    me.marks = marks
    me.comb = { long: bell(0.9), full: bell(0.8) }
  }
  // (a scarf over the hair hides it: what cannot be worn with it goes)
  const hat = me.parts.hat && cards.get(me.parts.hat.id)
  if (hat?.instead) for (const x of hat.instead) delete me.parts[x]
  return me
}

/** A copied text back into a person: whatever is not known in it is left out, and every number is kept in its range. */
export function read(cards: Map<string, Card>, text: string): (Wish & { name?: string }) | null {
  let v: unknown
  try {
    v = JSON.parse(text)
  } catch {
    return null
  }
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const num = (x: unknown, a: number, b: number, or: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : or)
  const color = (x: unknown) => (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x : null)
  const f = (o.figure ?? {}) as Record<string, unknown>
  if (typeof o.figure !== 'object' || !o.figure || !color(o.skin)) return null
  const parts: Parts = {}
  for (const [k, w] of Object.entries((o.parts ?? {}) as Record<string, Partial<Worn>>)) {
    const c = w && cards.get(RENAMED[String(w.id)] ?? String(w.id))
    if (!c || c.slot !== k) continue
    parts[c.slot] = { id: c.id }
    if (Array.isArray(w.colors)) parts[c.slot]!.colors = w.colors.slice(0, 3).map(color)
    if (c.cloth && typeof w.kind === 'string' && PATTERNS.includes(w.kind)) parts[c.slot]!.kind = w.kind
  }
  const nums = (x: unknown): Record<string, number> =>
    Object.fromEntries(
      Object.entries((x ?? {}) as Record<string, unknown>)
        .filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]))
        .map(([k, n]) => [k, Math.max(-2, Math.min(2, n))]),
    )
  return {
    name: typeof o.name === 'string' ? o.name.slice(0, 40) : undefined,
    figure: {
      height: num(f.height, 1, 2.1, 1.7),
      age: num(f.age, 7, 80, 30),
      frame: num(f.frame, 0, 1, 0.5),
      weight: num(f.weight, -1, 1, 0),
      muscle: num(f.muscle, -1, 1, 0),
      head: num(f.head, 0.94, 1.06, 1),
      by: Object.fromEntries((Object.keys(TWEAKS) as Tweak[]).map((k) => [k, num((f.by as Record<string, unknown> | undefined)?.[k], -1, 1, 0)]).filter(([, v]) => v)),
    },
    skin: color(o.skin)!,
    lips: color(o.lips) ?? undefined,
    red: num(o.red, 0, 1, 0.5),
    paint: num(o.paint, 0, 1, 0.3),
    stubble: num(o.stubble, 0, 1, 0),
    eye: color(o.eye) ?? '#5b3a22',
    hair: color(o.hair) ?? '#4a2c1a',
    tips: color(o.tips) ?? undefined,
    face: nums(o.face),
    rest: nums(o.rest),
    hold: holdOf(o.hold),
    marks: o.marks ? marksOf(o.marks, num, color) : undefined,
    comb: o.comb ? { long: num((o.comb as Record<string, unknown>).long, -1, 1, 0), full: num((o.comb as Record<string, unknown>).full, -1, 1, 0) } : undefined,
    parts: dressed(cards, parts),
  }
}
/** A part whose name was changed or that another took the place of: old people still find it. */
export const RENAMED: Record<string, string> = {}
function holdOf(h: unknown): Wish['hold'] {
  const o = h as Record<string, unknown> | undefined
  return o && typeof o.what === 'string' && /^[a-z]{2,20}$/.test(o.what) ? { what: o.what, seed: Number.isFinite(o.seed) ? Number(o.seed) | 0 : 1 } : undefined
}
function marksOf(m: unknown, num: (x: unknown, a: number, b: number, or: number) => number, color: (x: unknown) => string | null): Marks {
  const o = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>
  const out: Marks = {}
  if (o.freckles) out.freckles = num(o.freckles, 0, 1, 0)
  if (Array.isArray(o.spot)) out.spot = [num(o.spot[0], -0.07, 0.07, 0.03), num(o.spot[1], -0.1, 0.07, -0.05)]
  const l = o.lids as Record<string, unknown> | undefined
  if (l && color(l.color)) out.lids = { color: color(l.color)!, much: num(l.much, 0, 1, 0.5) }
  return out
}
export const PATTERNS = ['cloth', 'stripes', 'plaid', 'dots', 'flowers', 'knit', 'cord', 'denim', 'leather']
