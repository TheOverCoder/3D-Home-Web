import { describe, expect, it } from 'vitest'
import { read } from './dress'
import type { Part } from './assemble'
import { PARTS } from './parts'
import type { Card } from './rules'
import { hasOwn, zonesOf, ZONES } from './zones'

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
const back = (pieces: unknown) => read(cards, JSON.stringify({ figure: {}, skin: '#e0b090', parts: { top: { id: 'shirt', pieces } } }))!.parts.top!.pieces

describe('the pieces of a garment', () => {
  it('of one name are one zone, with the colour and the cloth most of it has', () => {
    const q = {
      card: { slot: 'top' },
      info: { pieces: [{ name: 'top', v0: 0, v1: 2 }, { name: 'cuff', v0: 2, v1: 3 }, { name: 'cuff', v0: 3, v1: 4 }] }, // prettier-ignore
      kind: [6, 6, 9, 9],
      c: new Uint8Array([255, 0, 0, 200, 55, 0, 0, 255, 0, 0, 255, 0]),
      c2: new Uint8Array([0, 255, 0, 0, 255, 0, 0, 0, 255, 0, 0, 255]),
    } as unknown as Part
    expect(zonesOf(q)).toEqual({
      zones: [
        { slot: 'top', name: 'top', kind: 6, main: 0, second: 1 },
        { slot: 'top', name: 'cuff', kind: 9, main: 1, second: 2 },
      ],
      of: [0, 1, 1],
    })
  })
  it('keep what is their own in a copied text, and nothing that is not known', () => {
    expect(back({ collar: { colors: ['#b5402f', null], kind: 'gingham', cloth: { wear: 0.4 } } })).toEqual({ collar: { colors: ['#b5402f', null], kind: 'gingham', cloth: { wear: 0.4 } } })
    expect(back({ collar: { colors: ['red'], kind: 'gold' }, wings: { kind: 'denim' }, cuffs: 3 })).toBeUndefined()
    expect(back('all')).toBeUndefined()
    expect(hasOwn({ colors: [null, null] })).toBe(false)
  })
  it('are called by a Hebrew name each', () => {
    for (const n of Object.values(ZONES)) expect(n).toMatch(/^[א-ת]/)
  })
})
