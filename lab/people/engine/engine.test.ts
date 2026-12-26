import { describe, expect, it } from 'vitest'
import { dice } from '../sdf'
import { anyone, CLOTHES, dressed, read, RENAMED, wear } from './dress'
import type { Slot } from './kit'
import { PARTS } from './parts'
import { lieOn } from './assemble'
import { heights, person, shapeOf, TWEAKS, WISHES, type Figure } from './people'
import { LIMIT } from './recipe'
import { clash, type Card } from './rules'
import { amounts, baseBody, bend, fieldsAt, FIELDS } from './shape'

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
const figure = (r: () => number): Figure => {
  const [age, frame] = [7 + r() * 73, r()]
  const [lo, , hi] = heights(age, frame)
  return { age, frame, height: lo + (hi - lo) * r(), weight: r() * 2 - 1, muscle: r() * 2 - 1, head: 0.94 + r() * 0.12, by: Object.fromEntries(Object.keys(TWEAKS).map((k) => [k, r() * 2 - 1])) }
}
/** what is wrong with what is worn (nothing: they may go out) */
const wrong = (parts: ReturnType<typeof dressed>) => {
  const on = Object.values(parts).map((w) => cards.get(w.id)!)
  const has = (s: Slot) => on.some((c) => c.slot === s || c.instead?.includes(s))
  const out: string[] = []
  if (!has('top') || !has('bottom')) out.push('undressed')
  for (const a of on) for (const b of on) if (a !== b && clash(a, b)) out.push(`${a.id} with ${b.id}`)
  return out
}

describe('a shape', () => {
  it('never folds the body or what lies on it, whoever is made', () => {
    // (a small box at each place, bent: it must keep its handedness and some of its size)
    const r = dice(5)
    const at: number[] = []
    while (at.length < 700 * 3) {
      const p = [(r() - 0.5) * 1.1, r() * 1.72, (r() - 0.5) * 0.5]
      const d = baseBody.bare(p[0], p[1], p[2])
      if (d > -0.002 && d < 0.03) at.push(...p)
    }
    const e = 0.0008
    const n = at.length / 3
    const pts = new Float32Array(n * 12)
    for (let k = 0; k < n; k++) for (let q = 0; q < 4; q++) for (let a = 0; a < 3; a++) pts[k * 12 + q * 3 + a] = at[k * 3 + a] + (q === a + 1 ? e : 0)
    const f = new Float32Array(n * 4 * FIELDS.length * 3)
    for (let k = 0; k < n * 4; k++) fieldsAt(pts[k * 3], pts[k * 3 + 1], pts[k * 3 + 2], {}, f, k * FIELDS.length * 3)
    const out = new Float32Array(pts.length)
    let folded = 0
    for (let j = 0; j < 60; j++) {
      bend(pts, f, amounts(shapeOf(figure(r))), out)
      for (let k = 0; k < n; k++) {
        const o = k * 12
        const v = (q: number, a: number) => (out[o + q * 3 + a] - out[o + a]) / e
        const [a, b, c, d, g, h, l, m, w] = [v(1, 0), v(1, 1), v(1, 2), v(2, 0), v(2, 1), v(2, 2), v(3, 0), v(3, 1), v(3, 2)]
        if (a * (g * w - h * m) - b * (d * w - h * l) + c * (d * m - g * l) < 0.05) folded++
      }
    }
    expect(folded / (60 * n)).toBeLessThan(0.0005)
  })
  it('stands as tall as it was asked to', () => {
    const r = dice(9)
    for (let k = 0; k < 50; k++) {
      const f = figure(r)
      const s = shapeOf(f)
      expect(s.tall * (1.749 + 0.271 * (s.head - 1) + 0.75 * (s.legs - 1) + 0.42 * (s.trunk - 1))).toBeCloseTo(f.height, 5)
    }
  })
  it('keeps a face inside what is still a face', () => {
    const p = person('x', { ...WISHES.girl, face: { jaw: -9, eyeSize: 9, noseLong: -9 } })
    for (const [k, v] of Object.entries(p.face)) {
      const [a, b] = LIMIT[k as keyof typeof LIMIT]
      expect(v, k).toBeGreaterThanOrEqual(a)
      expect(v, k).toBeLessThanOrEqual(b)
    }
  })
})

describe('sitting down in a skirt', () => {
  it('the cloth comes in to the legs and stays outside them', () => {
    const [legs, cloth]: number[][] = [[], []]
    for (let y = 0.5; y < 0.95; y += 0.01)
      for (let a = 0; a < 6.28; a += 0.2) {
        for (const s of [-1, 1]) legs.push(s * 0.09 + Math.cos(a) * 0.075, y, Math.sin(a) * 0.075)
        cloth.push(Math.cos(a) * 0.27, y, Math.sin(a) * 0.22)
      }
    const out = lieOn(cloth, legs)
    for (let k = 0; k < out.length; k += 3) {
      const [x, z] = [Math.abs(out[k]), out[k + 2]]
      expect(Math.hypot(x - 0.09, z), `${x} ${z}`).toBeGreaterThan(0.075)
      expect(x).toBeLessThan(0.19)
      expect(Math.abs(z)).toBeLessThan(0.1)
    }
  })
})

describe('getting dressed', () => {
  it('the twelve wear what goes together', () => {
    for (const [k, w] of Object.entries(WISHES)) expect(wrong(w.parts), k).toEqual([])
  })
  it('whatever is put on or taken off, in any order, nobody is undressed and nothing clashes', () => {
    const r = dice(3)
    let on = dressed(cards, {})
    for (let k = 0; k < 4000; k++) {
      const slot = CLOTHES[Math.floor(r() * CLOTHES.length)]
      const l = PARTS.filter((p) => p.slot === slot)
      const p = l[Math.floor(r() * l.length)]
      const off = r() < 0.2
      on = wear(cards, on, slot, off ? null : { id: p.id })
      expect(wrong(on), `${slot} ${p.id}`).toEqual([])
      if (!off) expect(on[slot]?.id).toBe(p.id)
    }
  })
  it('a surprise is whole, wears what goes together, and is the same for the same number', () => {
    for (let k = 0; k < 400; k++) {
      const w = anyone(cards, k * 7919)
      expect(wrong(w.parts), String(k)).toEqual([])
      expect(anyone(cards, k * 7919)).toEqual(w)
    }
  })
  it('a surprise keeps what is locked', () => {
    const was = anyone(cards, 11)
    const face = anyone(cards, 12, was, { face: true })
    expect([face.skin, face.eye, face.face, face.parts.brows]).toEqual([was.skin, was.eye, was.face, was.parts.brows])
    const clothes = anyone(cards, 12, was, { clothes: true })
    expect([clothes.parts.top, clothes.parts.bottom, clothes.parts.shoes]).toEqual([was.parts.top, was.parts.bottom, was.parts.shoes])
    for (let k = 0; k < 200; k++) expect(wrong(anyone(cards, k, anyone(cards, k + 1), { clothes: true }).parts)).toEqual([])
  })
})

describe('a person as text', () => {
  it('comes back as they were', () => {
    for (let k = 0; k < 50; k++) {
      const w = anyone(cards, k)
      w.figure.by = { hip: 0.5, legs: -0.25 }
      const p = person('x', read(cards, JSON.stringify(w))!)
      expect(JSON.parse(JSON.stringify(p))).toEqual(JSON.parse(JSON.stringify(person('x', w))))
    }
  })
  it('is refused, or mended, when it is not one', () => {
    for (const t of ['', '{', '[]', 'null', '{}', '{"skin":"#ffffff"}', '{"figure":{},"skin":"red"}']) expect(read(cards, t), t).toBeNull()
    const w = read(cards, '{"figure":{"height":99,"age":"old"},"skin":"#ffffff","parts":{"top":{"id":"no such"},"hat":{"id":"jeans"},"shoes":{"id":"boots","colors":["x","#112233"],"kind":"gold"}}}')!
    expect(w.figure.height).toBe(2.1)
    expect(wrong(w.parts)).toEqual([])
    expect([w.parts.hat, w.parts.shoes]).toEqual([undefined, { id: 'boots', colors: [null, '#112233'] }])
  })
})

// People are kept as names of parts: a name that was once given is never taken away (it is renamed in RENAMED).
const GIVEN =
  'afro apron backpack bangles beads beanie beard-full beard-short beret blazer blouse bob bob-open body boots bow braces brows-bushy brows-full brows-soft bun cap cardigan chain chinos coat crop curls denim-jacket dungarees eyes felt-hat flats glasses-gold glasses-round glasses-square gloves gloves-wool head head-old hijab hoodie hoops jeans jersey kerchief lash-long lash-thin leather leggings locs long long-in moustache pinafore plaits polo ponytail raincoat ring rollneck sandals satchel scarf shirt shirt-rolled shirtdress short shorts skirt-knee skirt-long skirt-short slim socks socks-low straw-hat suit-trousers sundress swept tall-boots tank tee tee-in tie tights trainers varsity waistcoat watch wellies wide'
it('still knows every part people were ever saved with', () => {
  expect(GIVEN.split(' ').filter((id) => !cards.has(RENAMED[id] ?? id))).toEqual([])
})
