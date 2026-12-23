import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { CHUNK, cellOf } from './cells'
import { WILDS } from '../farm/wildsNumbers'
import { BURIED, CAMELS, CAMP_LAMP, RING, STRAY, cellFrom, cellId, desertSites, forageAt, gladeAt, gladesNear, landmarkAt, openGround, trailLamps } from './places'
import { sitesNear } from './generate'

// What a farm remembers of the wilds by its place: the glades it planted. They may never move.

describe('the glades', () => {
  it('stay where they are: a farm has crops in them (a changed generator must keep every one of these)', () => {
    expect(gladesNear(0, 0, 420).map((g) => `${g.id} at ${g.x.toFixed(1)},${g.z.toFixed(1)}`)).toMatchInlineSnapshot(`
      [
        "0,1 at 19.4,120.3",
        "-2,-1 at -135.1,-72.1",
        "-2,0 at -147.1,76.7",
        "2,0 at 201.9,55.9",
        "1,-2 at 161.3,-157.0",
        "1,1 at 164.8,160.5",
        "-2,2 at -110.5,205.6",
        "-1,-3 at -17.4,-246.4",
        "-1,2 at -38.4,252.6",
        "-3,0 at -245.6,81.0",
        "2,1 at 250.3,163.1",
        "-1,-4 at -81.9,-295.7",
        "1,-3 at 158.3,-273.1",
        "3,0 at 311.2,74.8",
        "-1,3 at -37.4,321.8",
        "-4,-1 at -328.1,-60.2",
        "0,3 at 22.9,335.1",
        "-4,0 at -347.3,54.4",
        "2,-3 at 253.4,-257.9",
        "3,-2 at 358.1,-115.2",
        "1,3 at 181.2,334.0",
        "1,-4 at 156.8,-349.7",
        "-2,3 at -180.9,344.9",
        "-3,3 at -213.9,327.8",
        "0,4 at 35.1,398.3",
        "1,-5 at 146.6,-392.8",
      ]
    `)
  })

  it('are found by their cell, and nothing else is', () => {
    for (const g of gladesNear(500, -900, 600)) expect(gladeAt(g.id)).toEqual(g)
    for (const bad of ['', '1', '1,2,3', '01,2', '1.5,2', 'x,y', '9999999,0', null, 7, '-0,0']) expect(cellFrom(bad), String(bad)).toBe(null)
    expect(cellFrom('-12,7')).toEqual({ x: -12, z: 7 })
    for (const s of sitesNear('nature', 0, 0, 500)) if (s.kind !== 'glade') expect(gladeAt(s.id)).toBe(null)
  })
})

describe('what is picked', () => {
  it('stands in its own chunk on open ground, here and there', () => {
    let n = 0
    const goods = new Set<string>()
    for (let i = 4; i < 44; i++)
      for (let j = 4; j < 44; j++) {
        const f = forageAt(cellId(i, j))
        if (!f) continue
        n++
        goods.add(f.good)
        expect([cellOf(f.x, CHUNK), cellOf(f.z, CHUNK)]).toEqual([i, j])
        expect(openGround('nature', f.x, f.z, 0.7)).toBe(true)
      }
    expect(n / 1600).toBeGreaterThan(0.12)
    expect(n / 1600).toBeLessThan(0.25)
    expect(goods.size).toBe(4)
  })
})

describe("the desert's challenges", () => {
  it('are laid on open ground, near enough to walk, apart from each other, the same from the same seed', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), (seed) => {
        const s = desertSites(seed)
        expect(desertSites(seed)).toEqual(s)
        expect(s.camels.length).toBe(CAMELS)
        for (const c of s.camels) {
          expect(openGround('desert', c.x, c.z, 1.6)).toBe(true)
          expect(Math.hypot(c.x, c.z)).toBeGreaterThan(STRAY.from - 30)
          expect(Math.hypot(c.x, c.z)).toBeLessThan(STRAY.to + 40)
          for (const o of s.camels) if (o !== c) expect(Math.hypot(o.x - c.x, o.z - c.z)).toBeGreaterThan(6)
        }
        expect(openGround('desert', s.chest.x, s.chest.z, 1.4)).toBe(true)
        expect(Math.hypot(s.chest.x, s.chest.z)).toBeLessThan(BURIED.to + 40)
      }),
      { numRuns: 60 },
    )
  })

  it("the caravan's lamps make a ring out of the camp and back, each a little farther than the last and round a bend, none in anything solid", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        const lamps = trailLamps(seed)
        expect(trailLamps(seed)).toEqual(lamps)
        expect(lamps.length).toBe(WILDS.lamps)
        expect(lamps[WILDS.lamps - 1]).toEqual(CAMP_LAMP)
        for (const l of lamps.slice(0, -1)) expect(openGround('desert', l.x, l.z, RING.clear)).toBe(true)
        const at = [CAMP_LAMP, ...lamps]
        const legs = lamps.map((l, k) => Math.hypot(l.x - at[k].x, l.z - at[k].z))
        // (the first in sight of the camp; the haze leaves nothing of a lamp past a hundred metres, its light it does not hide)
        expect(legs[0]).toBeLessThan(35)
        for (let k = 1; k < legs.length; k++) expect(legs[k]).toBeGreaterThan(legs[k - 1])
        expect(legs[6]).toBeLessThan(90)
        // round a bend at every lamp, always the same way
        const bends = legs.slice(1).map((_, k) => {
          const [a, b, c] = [at[k], at[k + 1], at[k + 2]]
          return Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z))
        })
        expect(new Set(bends.map(Math.sign)).size).toBe(1)
        for (const b of bends) expect(Math.abs(b)).toBeGreaterThan(0.2)
        for (const [i, a] of lamps.entries()) for (const b of lamps.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(18)
      }),
      { numRuns: 200 },
    )
  })

  it('and a landmark is known from its ground, in its own world', () => {
    const [oasis] = sitesNear('desert', 0, 0, 200).filter((s) => s.kind === 'oasis')
    expect(landmarkAt('desert', oasis.x + oasis.r, oasis.z)).toBe('oasis')
    expect(landmarkAt('desert', oasis.x + oasis.r + 9, oasis.z)).toBe(null)
    const [glade] = gladesNear(0, 0, 300)
    expect(landmarkAt('nature', glade.x, glade.z)).toBe(null)
  })
})
