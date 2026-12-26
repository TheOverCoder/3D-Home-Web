import { readCloth } from '../../engines/cloth/engine'
import { CLOTH_KINDS } from '../../engines/cloth/patterns'
import { outfit } from '../../engines/cloth/outfit'
import { beardBy, hairBy } from './hairs'
import type { Slot } from './kit'
import { TWEAKS, type Tweak, type Wish } from './people'
import type { Marks, Worn } from './recipe'
import { clash, type Card } from './rules'
import { coloursBy, diceOf, EYES, faceBy, figureBy, HAIRS, rootsOf, SKINS } from './looks'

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
export { EYES, HAIRS, SKINS }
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
export function anyone(cards: Map<string, Card>, seed: number, was?: Wish, lock: Locks = {}, more: { style?: string; recent?: readonly Parts[] } = {}): Wish {
  const d = diceOf(seed)
  const { r, bell, pick } = d
  const woman = r() < 0.5
  const roots = rootsOf(d)
  const figure = figureBy(d, roots, woman)
  const { age } = figure
  const kid = age < 14
  const all = [...cards.values()]
  const { skin, depth, hair, tips, tone, eye, grows } = coloursBy(d, roots, age)
  const face = faceBy(d, roots, age)
  const rest = 0.14 + r() * 0.34
  const parts: Parts = {}
  parts.hair = { id: hairBy(d, { woman, age, grows }, (id) => cards.has(id)) }
  parts.brows = { id: kid ? 'brows-soft' : woman ? d.of([['brows-soft', 4], ['brows-full', 1]]) : d.of([['brows-full', 4], ['brows-bushy', age > 50 ? 3 : 1.2], ['brows-soft', 1]]) } // prettier-ignore
  if (!woman && age > 19 && r() < 0.45) parts.beard = { id: beardBy(d, age, (id) => cards.has(id)) }
  if (r() < (age > 60 ? 0.45 : kid ? 0.12 : 0.17)) parts.glasses = { id: pick(all.filter((c) => c.slot === 'glasses')).id }
  if (woman && !kid && r() < 0.4) parts.ears = { id: pick(all.filter((c) => c.slot === 'ears')).id }

  // ── clothes: a whole outfit for one place to go (lab/engines/cloth/outfit.ts) ──
  const on = dressed(cards, outfit(cards, seed, { figure, skin: lock.face && was ? was.skin : skin, hair: lock.face && was ? was.hair : hair, style: more.style, recent: more.recent }))
  const keepFace = lock.face && was
  const keepClothes = lock.clothes && was
  const kept = Object.fromEntries(CLOTHES.filter((c) => c !== 'glasses' && c !== 'ears' && was?.parts[c]).map((c) => [c, was!.parts[c]]))
  const looks = keepFace ? Object.fromEntries((['hair', 'brows', 'lashes', 'beard', 'glasses', 'ears'] as Slot[]).filter((c) => was.parts[c]).map((c) => [c, was.parts[c]])) : parts
  const me: Wish = keepFace
    ? { ...was, figure: { ...figure, age: was.figure.age, frame: was.figure.frame, height: was.figure.height } }
    : {
        figure,
        skin,
        red: (0.35 + r() * 0.5) * (1 - depth * 0.07),
        paint: woman && !kid ? r() * 0.7 : 0.15,
        stubble: !woman && age > 18 && !parts.beard ? r() * 0.5 : 0,
        eye,
        hair,
        tips,
        face,
        rest: { smileL: rest, smileR: rest * (0.8 + r() * 0.2) },
        parts: {},
      }
  if (keepClothes) me.figure = keepFace ? was.figure : figure
  // (many go bareheaded: a face and its hair are seen; a broad straw hat on every fourth head made them one family)
  if (!keepClothes && on.hat && diceOf(seed ^ 0x51ab).r() > (/straw/.test(on.hat.id) ? (more.style ? 0.55 : 0.22) : more.style ? 0.85 : 0.6)) delete on.hat
  me.parts = { ...looks, ...(keepClothes ? kept : on) }
  if (!keepFace) {
    // (freckles come with light skins, most of all with red hair)
    const red = tone === 4
    const marks: Marks = {}
    if (depth < 5 && r() < (red ? 0.75 : kid ? 0.3 : 0.14)) marks.freckles = 0.35 + r() * 0.65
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
    if (c.cloth && typeof w.kind === 'string' && (w.kind === 'leather' || (CLOTH_KINDS as string[]).includes(w.kind))) parts[c.slot]!.kind = w.kind
    const cloth = readCloth(w.cloth)
    if (cloth) parts[c.slot]!.cloth = cloth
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
