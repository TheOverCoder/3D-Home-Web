import { describe, expect, it } from 'vitest'
import type { Matter } from '../../../src/lib/sculpt/matter'
import { Shape } from '../../../src/lib/sculpt'
import { dressWindow, type WindowLook, type Yard as Dressed } from '../buildings/dress'
import buildings, { grow } from '../buildings/engine'
import { lines } from '../buildings/line'
import { drawnAs, facing, madeOf } from '../buildings/mesh'
import { yard } from '../buildings/yard'
import furniture from '../furniture/engine'
import nature from '../nature/engine'
import place from '../place/engine'
import { THEMES } from '../place/themes'
import tools, { TOOL_NAMES, toolOf } from '../tools/engine'
import { dice } from './dice'
import { surprise, type Engine } from './engine'
import type { Thing } from './thing'
import { anyMix, wrong } from './trial'

// Every part says what it is made of (`is`): how it wears, and how it looks close to, follow from it. WIDE=200 looks at so
// many things of each engine, and says each one's share.

const WIDE = Number(process.env.WIDE ?? 0)
const ENGINES: Record<string, Engine<Thing>> = { buildings, yard, lines, furniture, nature, tools }

type Count = { all: number; /** what says nothing */ bare: number; /** what is told to stay as made: water, a cat, a flame */ none: number }
const zero = (): Count => ({ all: 0, bare: 0, none: 0 })
const count = (t: Thing, to: Count) => {
  for (const p of Object.values(t.parts)) {
    const n = p.shape.i.length / 3
    to.all += n
    if (!p.is) to.bare += n
    else if (p.is === 'none') to.none += n
  }
}
const told = (name: string, c: Count) => {
  if (WIDE) console.info(name, `${((1 - c.bare / c.all) * 100).toFixed(2)}% say it, ${((c.none / c.all) * 100).toFixed(2)}% that it stays as made`)
  expect((c.all - c.bare) / c.all, name).toBeGreaterThan(0.95)
}
/** The part of a name (`trim-iron` is drawn as `trim`), and that a matter in the name is the matter it says. */
const honest = (what: string, t: Thing) => {
  const looks = new Map<string, string>()
  for (const [k, p] of Object.entries(t.parts)) {
    if (madeOf(k)) expect(p.is, `${what} ${k}`).toBe(madeOf(k))
    // (parts split by what they are made of are still drawn as one)
    const look = JSON.stringify([p.material, p.castShadow])
    const was = looks.get(drawnAs(k))
    if (was) expect(look, `${what} ${k}`).toBe(was)
    looks.set(drawnAs(k), look)
  }
}
const share = (t: Thing, ...of: Matter[]) => {
  let [all, mine] = [0, 0]
  for (const p of Object.values(t.parts)) {
    all += p.shape.i.length
    if (p.is && of.includes(p.is)) mine += p.shape.i.length
  }
  return mine / all
}

describe('what things are made of', () => {
  for (const [name, e] of Object.entries(ENGINES))
    it(`${name}: a part says its matter`, () => {
      const c = zero()
      for (let k = 1; k <= (WIDE || 30); k++) {
        const r = surprise(e, k)
        const v = k % 3 ? r.values : anyMix(e, k)
        const t = e.make(v, k)
        const what = `${name} ${k} ${String(v.kind ?? v.what ?? '')}`
        count(t, c)
        honest(what, t)
        if (WIDE || k % 10 === 0) expect(wrong(what, t, e.most), what).toEqual([])
      }
      told(name, c)
    }, 900_000)
  it('six whole places', () => {
    const c = zero()
    for (const style of [...THEMES.slice(0, 5).map((t) => t.id as string), 'inside']) {
      const r = surprise(place, 7, { style })
      for (const i of place.make(r.values, r.seed).items) count(i.thing, c)
    }
    told('places', c)
  }, 60_000)
})

describe('named parts', () => {
  const house = (more: object, seed = 3) => buildings.make({ ...surprise(buildings, seed, { style: buildings.styles[0].id }).values, kind: 'house', roof: 'gable', ...more }, seed)
  it('walls and roofs', () => {
    for (const [wall, is] of [['stone', 'stone'], ['brick', 'brick'], ['plaster', 'plaster'], ['logs', 'wood']]) expect(house({ wall, second: 'same' }).parts.wall.is, wall).toBe(is) // prettier-ignore
    for (const [cover, is] of [['tile', 'clay'], ['slate', 'stone'], ['shake', 'wood'], ['thatch', 'thatch'], ['metal', 'iron']]) expect(house({ cover }).parts.roof.is, cover).toBe(is) // prettier-ignore
  })
  it('a window: glass in a painted frame, its sill of stone', () => {
    const at = (round: WindowLook['round']) => {
      const h = house({})
      const put = Object.fromEntries(['wall', 'upper', 'stone', 'roof', 'trim', 'glass', 'leaf'].map((k) => [k, new Shape()])) as Dressed['put']
      const v = [0.5, 0.5, 0.5] as [number, number, number]
      const look = new Proxy({}, { get: () => v }) as Dressed['look']
      const o = { kind: 'win', u0: -0.5, u1: 0.5, v0: 1, v1: 2.2, deep: 0.16, arch: 0, floor: 0 } as const
      expect(h.parts.glass.is).toBe('glass')
      dressWindow({ put, look, d: dice(1), marks: [], solids: [], rich: 3 }, facing(0, 0, 0), o, { up: 1, across: 2, round, shutters: 'none', box: false, frame: v }, 0, 1, true)
      return Object.entries(put).flatMap(([k, s]) => (s.count ? [k] : []))
    }
    expect(at('none').sort()).toEqual(['glass', 'trim'])
    expect(at('boards').sort()).toEqual(['glass', 'trim'])
    expect(at('sill').sort()).toEqual(['glass', 'trim', 'trim-stone'])
  })
  it('a house far off says it too', () => {
    const c = zero()
    for (let k = 1; k <= 8; k++) count(grow(surprise(buildings, k).values, k, 0.3), c)
    expect(c.bare).toBe(0)
  })
  const mostly = (kind: string, min: number, ...is: Matter[]) => {
    for (const seed of [1, 2, 3]) {
      const t = furniture.make({ ...surprise(furniture, seed).values, kind, dressed: true }, seed)
      expect(share(t, ...is), `${kind} ${seed}`).toBeGreaterThan(min)
    }
  }
  it('furniture', () => {
    mostly('chair', 0.4, 'wood', 'paint', 'iron', 'cloth', 'leather', 'thatch')
    mostly('sofa', 0.4, 'cloth', 'leather')
    mostly('cat', 0.99, 'none')
    mostly('plant', 0.4, 'leaf', 'bark')
    mostly('bookcase', 0.1, 'paper')
  })
  it('what a hand holds', () => {
    const is = (what: string) => Object.fromEntries(Object.entries(toolOf(what, 1, { look: 'a' }).parts).map(([k, p]) => [k, p.is]))
    expect(is('hoe')).toEqual({ wood: 'wood', metal: 'iron' })
    expect(is('bread').wood).toBe('food')
    expect(is('book').wood).toBe('paper')
    expect(is('cup').wood).toBe('glaze')
    expect(is('umbrella').wood).toBe('cloth')
    for (const what of TOOL_NAMES) for (const p of Object.values(toolOf(what).parts)) expect(p.is, what).toBeDefined()
  })
  it('a tree is bark and leaves', () => {
    const { parts } = nature.make(surprise(nature, 1, { style: 'oak' }).values, 1)
    expect([parts.wood.is, parts.leaves.is]).toEqual(['bark', 'leaf'])
  })
})
