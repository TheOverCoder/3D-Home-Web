import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { dice } from '../sdf'
import { anyone, CLOTHES, dressed, read, RENAMED, wear } from './dress'
import type { PartData } from './file'
import { middle, type Slot } from './kit'
import { coverOf } from './making'
import { PARTS } from './parts'
import { heights, person, shapeOf, TWEAKS, WISHES, type Figure } from './people'
import { LIMIT } from './recipe'
import { clash, type Card } from './rules'
import { amounts, baseBody, bend, fieldsAt, FIELDS } from './shape'
import { FEATURES, featuresAt, MOVES, movesAt } from './faceFields'
import { makeHead } from './head'
import { front } from '../headKit'
import { diceOf, slimmed } from './looks'
import { frameAt, HERS, HIS, isGrown, isWoman, touched, TOUCHES, touchesFor, TOUCH_NAMES } from './touches'
import { hairBy, HAIR_KINDS } from './hairs'

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
const figure = (r: () => number): Figure => {
  const [age, frame] = [7 + r() * 73, r()]
  const [lo, , hi] = heights(age, frame)
  return {
    age,
    frame,
    height: lo + (hi - lo) * r(),
    weight: r() * 2.5 - 1,
    muscle: r() * 2.6 - 1,
    cut: r(),
    head: 0.94 + r() * 0.12,
    by: waisted(
      Object.fromEntries(
        Object.keys(TWEAKS)
          .filter((k) => k !== 'waist')
          .map((k) => [k, r() * 2 - 1]),
      ),
    ),
  }
}
/** (the waist came later: it takes no throw of its own, or everybody after it would be another) */
const waisted = (by: Record<string, number>) => ({ ...by, waist: -(by.hip ?? 0) })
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
      const who = figure(r)
      // (and with all that a body may have had done to it)
      const more = touched(who, Object.fromEntries(TOUCH_NAMES.map((q) => [q, r()])))
      bend(pts, f, amounts(shapeOf(who, more.shape)), out)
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

const anyHair = (k: number) => {
  const d = diceOf(k * 7)
  return hairBy(d, { woman: k % 2 === 0, age: 7 + (k % 74), grows: d.pick(['straight', 'wavy', 'curly', 'tight'] as const) }, (id) => cards.has(id))
}
/** The face of a head with its features on and its mouth shut: how far forward (metres) it is at a place on it. */
type Spot = { p: [number, number, number]; f: Float32Array; shut: number[] }
const featureOf = (x: number, y: number, z: number) => {
  const f = new Float32Array(FEATURES.length * 3)
  featuresAt(x, y, z, 'skin', f)
  return f
}
const spotsOf = (kid: number, at: [number, number][]): Spot[] => {
  const head = makeHead(0, kid)
  return at.map(([x, y]) => {
    const p: Spot['p'] = [x, y, front(head.skin, x, y, 1, 0.16)]
    const f = featureOf(...p)
    const m = new Float32Array(MOVES.length * 3)
    movesAt(...p, 'skin', m)
    const k = MOVES.indexOf('shut') * 3
    return { p, f, shut: Array.from(m.subarray(k, k + 3)) }
  })
}
const placed = (s: Spot, face: Partial<Record<string, number>>) => [0, 1, 2].map((a) => s.p[a] + s.shut[a] * 1.07 + FEATURES.reduce((sum, k, j) => sum + (face[k] ?? 0) * s.f[j * 3 + a], 0))
/** What makes a muzzle of a face, in millimetres: how far the nose's tip is before the mouth, and the mouth before the chin
 *  and before the cheeks beside it. */
const NOSE_AT: [number, number][] = [-0.024, -0.027, -0.03, -0.033, -0.036].map((y) => [0, y])
const MOUTH_AT: [number, number][] = [-0.046, -0.05, -0.053, -0.056, -0.063, -0.067, -0.071].map((y) => [0.004, y])
const CHIN_AT: [number, number][] = [-0.084, -0.088, -0.092, -0.096].map((y) => [0, y])
const CHEEK_AT: [number, number][] = [[0.034, -0.044]]
const profile = (kid: number) => {
  const [nose, mouth, chin, cheek] = [NOSE_AT, MOUTH_AT, CHIN_AT, CHEEK_AT].map((l) => spotsOf(kid, l))
  return (face: Partial<Record<string, number>>) => {
    const far = (l: Spot[]) => Math.max(...l.map((q) => placed(q, face)[2]))
    return { nose: (far(nose) - far(mouth)) * 1000, chin: (far(mouth) - far(chin)) * 1000, cheek: (far(mouth) - far(cheek)) * 1000 }
  }
}
/** what of a face is seen from outside (a tongue's own shape is not) */
const OUTSIDE = FEATURES.filter((q) => q !== 'tongueLong' && q !== 'tongueThick')
describe('a child', () => {
  const children = Array.from({ length: 1500 }, (_, k) => anyone(cards, k * 31 + 5)).filter((w) => w.figure.age < 14)
  it('has a face, not a muzzle, whoever they are and whatever is asked of their features', () => {
    const at = profile(1)
    const r = dice(21)
    const asked = Array.from({ length: 300 }, (_, k) => {
      const f = figure(r)
      const age = 7 + (k % 7)
      return { ...children[k % children.length], figure: { ...f, age, height: heights(age, f.frame)[1] }, face: Object.fromEntries(OUTSIDE.map((q) => [q, LIMIT[q][r() < 0.5 ? 0 : 1] * r()])) }
    })
    const [mine, any] = [children, asked].map((l) => {
      const all = l.map((w) => {
        const p = person('x', w)
        expect(p.parts.head?.id).toBe('head-child')
        return at(p.face)
      })
      return { nose: Math.min(...all.map((q) => q.nose)), chin: Math.max(...all.map((q) => q.chin)), cheek: Math.max(...all.map((q) => q.cheek)) }
    })
    expect(mine.nose).toBeGreaterThan(10.5)
    expect(mine.chin).toBeLessThan(18)
    expect(mine.cheek).toBeLessThan(14.5)
    expect(any.nose).toBeGreaterThan(6)
    expect(any.chin).toBeLessThan(21.5)
    expect(any.cheek).toBeLessThan(17)
  })
})
describe('a face', () => {
  it('never folds, whatever mixture of features it has', () => {
    const e = 0.0006
    for (const [age, kid] of [
      [0, 0],
      [0, 1],
      [1, 0],
    ]) {
      const head = makeHead(age, kid)
      const at: [number, number, number][] = []
      for (let x = 0.002; x < 0.06; x += 0.0065) for (let y = -0.1; y < 0.06; y += 0.0065) if (Math.hypot(x - 0.0325, y) > 0.02) at.push([x, y, front(head.skin, x, y, 1, 0.16)])
      const f = at.map((p) => [0, 1, 2].map((a) => featureOf(p[0] + (a === 0 ? e : 0), p[1] + (a === 1 ? e : 0), p[2])))
      const base = at.map((p) => featureOf(...p))
      let folded = 0
      for (let k = 0; k < 150; k++) {
        const w = anyone(cards, k * 97 + 3)
        const face = person('x', { ...w, figure: { ...w.figure, age: kid ? 9 : age ? 72 : 30, height: heights(kid ? 9 : age ? 72 : 30, w.figure.frame)[1] } }).face
        const live = FEATURES.map((q, j) => [face[q] ?? 0, j] as const).filter((q) => q[0])
        for (let i = 0; i < at.length; i++) {
          const move = (g: Float32Array, a: number) => live.reduce((sum, [v, j]) => sum + v * (g[j * 3 + a] - base[i][j * 3 + a]), 0) / e
          const [xx, xy, yx, yy] = [1 + move(f[i][0], 0), move(f[i][0], 1), move(f[i][1], 0), 1 + move(f[i][1], 1)]
          if (xx * yy - xy * yx < 0.08) folded++
        }
      }
      expect(folded / (150 * at.length), `${age} ${kid}`).toBeLessThan(0.0005)
    }
  })
})
it('a face is not hollowed out by every narrow thing at once', () => {
  const all = { chinWide: -0.24, jaw: -0.1, bones: 1.2, full: -0.5, noseUp: 1 }
  slimmed(all)
  expect(all.jaw).toBeCloseTo(-0.1 * (1.3 / 4))
  expect(all.noseUp).toBe(1)
  const one = { jaw: -0.1, bones: 0.2, full: 0.5 }
  slimmed(one)
  expect(one).toEqual({ jaw: -0.1, bones: 0.2, full: 0.5 })
})
describe('who the dice make', () => {
  const crowd = Array.from({ length: 600 }, (_, k) => anyone(cards, k * 53 + 1))
  const share = (f: (w: (typeof crowd)[number]) => unknown) => crowd.filter(f).length / crowd.length
  it('is every kind of people: old and young, all skins, heavy and slight, most of them bareheaded', () => {
    expect(share((w) => w.figure.age < 14)).toBeGreaterThan(0.1)
    expect(share((w) => w.figure.age > 60)).toBeGreaterThan(0.12)
    expect(share((w) => w.figure.weight > 0.6)).toBeGreaterThan(0.08)
    expect(share((w) => w.figure.weight < -0.4)).toBeGreaterThan(0.08)
    const light = (w: (typeof crowd)[number]) => parseInt(w.skin.slice(3, 5), 16)
    expect(share((w) => light(w) < 90)).toBeGreaterThan(0.15)
    expect(share((w) => light(w) > 170)).toBeGreaterThan(0.25)
    expect(share((w) => w.parts.hat)).toBeLessThan(0.45)
    expect(share((w) => w.parts.hat?.id.includes('straw'))).toBeLessThan(0.08)
  })
  it('wears hair of its age: no bald child, no grey one, and no style on every tenth head', () => {
    const count = new Map<string, number>()
    for (const w of crowd) {
      const id = w.parts.hair?.id ?? ''
      count.set(id, (count.get(id) ?? 0) + 1)
      if (w.figure.age < 14) expect(['ring', 'receding', 'thin-top', 'buzz', 'soft-set'], id).not.toContain(id)
      if (w.figure.age < 18) expect(w.parts.beard).toBeUndefined()
    }
    expect(Math.max(...count.values()) / crowd.length).toBeLessThan(0.1)
    expect(count.size).toBeGreaterThan(40)
  })
  it('has no two faces alike among forty', () => {
    // (how far apart two faces are: over the features, each in shares of its own range)
    const faces = crowd.slice(0, 200).map((w) => person('x', w).face)
    const far = (a: (typeof faces)[number], b: (typeof faces)[number]) => Math.sqrt(FEATURES.reduce((s, k) => s + (((a[k] ?? 0) - (b[k] ?? 0)) / (LIMIT[k][1] - LIMIT[k][0])) ** 2, 0))
    let near = 9
    for (let j = 0; j < 200; j += 40) for (let a = j; a < j + 40; a++) for (let b = j; b < a; b++) near = Math.min(near, far(faces[a], faces[b]))
    expect(near).toBeGreaterThan(0.35)
  })
  it('every head of hair is in a drawer of the creator, and somebody may have it', () => {
    const ids = PARTS.filter((p) => p.slot === 'hair').map((p) => p.id)
    expect(ids.filter((id) => !HAIR_KINDS.some(([, l]) => l.includes(id)))).toEqual([])
    const had = new Set<string>()
    for (let k = 0; k < 20000; k++) had.add(anyHair(k))
    expect(ids.filter((id) => !had.has(id))).toEqual([])
  })
})

describe('getting dressed', () => {
  it('a hat hides nothing of the legs: a garment hides only where it is', () => {
    // (a kerchief's cover went on down past its cloth, and whoever wore it in a skirt had no legs)
    const points = [0.15, 0.4, 0.6, 0.9].flatMap((y) => [-0.09, 0.09].flatMap((x) => [-0.05, 0, 0.05].map((z) => [x, y, z])))
    const p = Float32Array.from(points.flat())
    const q = {
      p,
      n: Float32Array.from(points.flatMap(() => [0, 0, 1])),
      bi: new Uint8Array(points.length * 4),
      i: new Uint16Array(),
      info: { count: points.length, pieces: [{ name: 'body', v0: 0, v1: points.length }] },
    } as unknown as PartData
    const s = middle()
    for (const id of ['red-hood', 'hijab', 'head-scarf', 'chin-scarf', 'kippah', 'wizard-hat']) {
      const hat = PARTS.find((c) => c.id === id)!
      const v = coverOf(hat.slot, hat.make(s))('body', q)
      expect(
        [...(v ?? [15])].filter((l) => l < 15),
        id,
      ).toEqual([])
    }
  })
  it('from above one sees skin between a kerchief and the neck, and under it only what does not look up', () => {
    // (looked at from above there was no body there: what the cloth hid from the front was left out from every side)
    const points = [
      [0, 1.42, 0.06],
      [0, 1.42, 0.06],
    ]
    const q = {
      p: Float32Array.from(points.flat()),
      n: Float32Array.from([0, 0.5, 0.86, 0, -1, 0]),
      bi: new Uint8Array(points.length * 4),
      i: new Uint16Array(),
      info: { count: points.length, pieces: [{ name: 'body', v0: 0, v1: points.length }] },
    } as unknown as PartData
    const c = PARTS.find((p) => p.id === 'kerchief')!
    const v = coverOf(c.slot, c.make(middle()))('body', q)
    expect(v![0]).toBeGreaterThan(0)
    expect(v![1]).toBe(0)
  })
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
  it('one bib is not worn over another', () => {
    const bibs = PARTS.filter((p) => p.tags?.includes('bib'))
    const of = (s: Slot) => bibs.filter((p) => p.slot === s)
    expect(Math.min(of('over').length, of('bottom').length)).toBeGreaterThan(1)
    for (const a of of('over')) for (const b of of('bottom')) expect(clash(a, b), `${a.id} over ${b.id}`).toBeTruthy()
  })
  it('what stands out from the waist is not worn under what would be torn by it', () => {
    for (const [x, y] of [
      ['low', 'full'],
      ['tail', 'skirt'],
      ['net', 'coat'],
    ]) {
      const [a, b] = [x, y].map((t) => PARTS.filter((p) => p.tags?.includes(t)))
      expect(Math.min(a.length, b.length), `${x} and ${y}`).toBeGreaterThan(0)
      for (const p of a) for (const q of b) if (p.slot !== q.slot) expect(clash(p, q), `${p.id} with ${q.id}`).toBeTruthy()
    }
  })
  it('a surprise is whole, wears what goes together, and is the same for the same number', () => {
    for (let k = 0; k < 400; k++) {
      const w = anyone(cards, k * 7919)
      expect(wrong(w.parts), String(k)).toEqual([])
      expect(anyone(cards, k * 7919)).toEqual(w)
    }
  })
  it('whoever was made before is still who they were: what is added takes no throw of theirs', () => {
    // (five hundred of them as they were before a hand could fix a body; without their clothes, hair and ways, which are
    // chosen from lists that grow. Anew only when a person is meant to be thrown otherwise, last when going grey came to be white hairs among the brown ones: looks.ts, coloursBy)
    const all = Array.from({ length: 500 }, (_, k) => ({ ...anyone(cards, k * 7919 + 1), parts: 0, moves: 0 })).filter((w) => !w.figure.is)
    expect(
      createHash('sha1')
        .update(JSON.stringify(all, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)))
        .digest('hex'),
    ).toBe('2f6bceae0465414561ba1aaa230bdb8a4f8a2f83')
  })
  it('a body fixed by hand is laid over the throw before hair and clothes are chosen for it', () => {
    let beards = 0
    for (let k = 0; k < 300; k++) {
      const free = anyone(cards, k)
      expect(anyone(cards, k, undefined, {}, { fixed: {} })).toEqual(free)
      if (free.figure.age >= 14) continue
      const old = anyone(cards, k, undefined, {}, { fixed: { age: 65, height: 1.75 } })
      expect([old.figure.age, old.figure.height]).toEqual([65, 1.75])
      // (grown, it may turn out that they changed: their bones stay)
      expect(frameAt(old.figure, 'bones')).toBeCloseTo(free.figure.frame, 1)
      expect(old.hair, `${k}: the hair is still a child's`).not.toBe(free.hair)
      expect(wrong(old.parts)).toEqual([])
      const tags = Object.values(old.parts).flatMap((w) => cards.get(w.id)!.tags ?? [])
      expect(tags.filter((t) => t === 'child' || t === 'young')).toEqual([])
      if (old.parts.beard) beards++
      // (and as tall for the new age as it was for its own)
      const taller = (f: Figure) => Math.sign(+(f.height - heights(f.age, frameAt(f, 'bones'))[1]).toFixed(6))
      expect(taller(anyone(cards, k, undefined, {}, { fixed: { age: 65 } }).figure)).toBe(taller(free.figure))
      expect(anyone(cards, k + 1, free, { face: true, clothes: true }, { fixed: { age: 65 } }).figure.age).toBe(65)
    }
    expect(beards).toBeGreaterThan(3)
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
  it('keeps who they are, and junk in it is mended', () => {
    const w = { ...anyone(cards, 3), who: { seed: 3, hand: { strength: 3, tags: { smoke: 1 } } } }
    expect(read(cards, JSON.stringify(w))!.who).toEqual(w.who)
    expect(read(cards, JSON.stringify({ ...w, who: { seed: 'x', hand: { tags: { fly: 1 }, off: 4 } } }))!.who).toEqual({ seed: 1, hand: {} })
    expect(read(cards, JSON.stringify(anyone(cards, 3)))!.who).toBeUndefined()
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
  'afro apron back-plait backpack bangles bare-torso beads beanie beard-boxed beard-forked beard-full beard-long beard-short beret blazer blouse bob bob-open body boots bow bowl braces brow-bar brows-bushy brows-full brows-joined brows-soft bun bunches buzz cap cardigan chain chinos circle coat crest crop crown-plait curls curly-bob curtains denim-jacket dungarees ear-studs eyes fade-curls felt-hat flat-top flats fringe-long glasses-gold glasses-round glasses-square gloves gloves-wool goatee half-up handlebar head head-child head-old hearing-aid high-pony hijab hoodie hoops jeans jersey kerchief lash-full lash-huge lash-long lash-thin leather leggings lip-ring lob locs long long-curls long-in long-locs low-bun low-pony man-bun messy moustache nails-almond nails-bare nails-french nails-point nails-round nails-square nose-ring nose-stud pigtails pinafore pixie plaits polo ponytail puffs quiff raincoat receding ring rollneck rows sandals satchel scarf septum shirt shirt-rolled shirtdress short shorts shoulder side-part side-plait side-waves sideburns skirt-knee skirt-long skirt-short slim socks socks-low soft-set space-buns spiky straight straw-hat suit-trousers sundress swept swept-behind tall-boots tank tee tee-in thin-plaits thin-top tie tights top-curls top-knot trainers tucked undercut varsity waistcoat watch waves wavy-back wellies wide'
it('still knows every part people were ever saved with', () => {
  expect(GIVEN.split(' ').filter((id) => !cards.has(RENAMED[id] ?? id))).toEqual([])
})

describe('what people have done to themselves', () => {
  const all = Object.fromEntries(TOUCH_NAMES.map((n) => [n, 1]))
  const asked = (age: number, frame: number) => ({
    ...WISHES.farmer,
    figure: { ...WISHES.farmer.figure, age, frame },
    touches: all,
    paint: 1,
    lips: '#ff0000',
    marks: { lids: { color: '#ff00ff', much: 1 }, liner: 1, contour: 1, tan: 1, fur: 1, ink: { left: 'rose' } },
    parts: { ...WISHES.farmer.parts, top: { id: 'bare-torso' }, nails: { id: 'nails-point' }, lashes: { id: 'lash-huge' } },
  })
  it('has a list for women and another for men, and none is in both', () => {
    const [she, he] = [touchesFor({ age: 40, frame: 0 }), touchesFor({ age: 40, frame: 1 })]
    expect(she.length).toBeGreaterThan(5)
    expect(he.length).toBeGreaterThan(5)
    expect(she.filter((n) => he.includes(n))).toEqual([])
    for (const n of TOUCH_NAMES) expect(TOUCHES[n].from, n).toBeGreaterThanOrEqual(18)
  })
  it('gives nobody what is not theirs, whatever is asked', () => {
    const ids = (p: ReturnType<typeof person>) => Object.values(p.parts).map((w) => w.id)
    for (const frame of [0, 1])
      for (const age of [8, 13, 17]) {
        const p = person('x', asked(age, frame))
        const { touches: _t, ...rest } = asked(age, frame)
        // (a child is the same with all that was asked as with none of it)
        expect(p.shape).toEqual(person('x', rest).shape)
        expect(p.face).toEqual(person('x', rest).face)
        expect(ids(p).filter((id) => HERS.includes(id) || HIS.includes(id))).toEqual([])
        expect([p.skin.lids, p.skin.liner, p.skin.contour, p.skin.tan, p.skin.ink, p.skin.fur]).toEqual(Array(6).fill(undefined))
        expect(p.skin.paint).toBeLessThanOrEqual(0.45)
        expect(p.skin.lips).not.toBe('#ff0000')
        expect([p.shape.cut, p.shape.round, p.shape.seat, p.shape.mass, p.shape.full]).toEqual([0, 0, 0, 0, 0])
      }
    const she = person('x', asked(30, 0))
    expect(ids(she).filter((id) => HIS.includes(id))).toEqual([])
    expect(she.skin.tan ?? 0).toBe(1)
    const he = person('x', asked(30, 1))
    expect(ids(he).filter((id) => HERS.includes(id))).toEqual([])
    expect([he.skin.lids, he.skin.liner, he.skin.contour, he.shape.round, he.shape.seat]).toEqual([undefined, undefined, undefined, 0, 0])
  })
  it('is for some, and most have none: by the dice', () => {
    const some: Record<string, number> = {}
    let [women, men, natural] = [0, 0, 0]
    for (let k = 0; k < 1500; k++) {
      const w = anyone(cards, k * 7919 + 3)
      const f = w.figure
      const on = Object.keys(w.touches ?? {})
      expect(on.filter((n) => !touchesFor(f).includes(n as never))).toEqual([])
      const worn = Object.values(w.parts).map((q) => q.id)
      if (worn.some((id) => HERS.includes(id))) expect(isWoman(f) && isGrown(f)).toBe(true)
      if (worn.some((id) => HIS.includes(id))) expect(!isWoman(f) && isGrown(f)).toBe(true)
      if (!isGrown(f)) {
        expect(w.marks?.lids ?? w.marks?.ink ?? w.parts.pierce).toBeUndefined()
        continue
      }
      if (isWoman(f)) women++
      else men++
      if (!on.length) natural++
      for (const n of on) some[n] = (some[n] ?? 0) + 1
    }
    expect(natural / (women + men)).toBeGreaterThan(0.5)
    for (const n of TOUCH_NAMES) {
      const part = (some[n] ?? 0) / (TOUCHES[n].who === 'woman' ? women : men)
      expect(part, n).toBeGreaterThan(0)
      expect(part, n).toBeLessThan(0.45)
    }
  })
})
