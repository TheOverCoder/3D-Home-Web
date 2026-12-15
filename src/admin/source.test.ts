// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { allPrices } from '../farm/priceBook'
import { TIMES_MOST } from '../farm/week'
import { PRICE_MOST, PRICES_MOST, changesIn, deviceSource, docText, emptyDoc, forPlay, isEmpty, load, parseDoc, readDoc, readPrices, save, setSource, type SettingsDoc, type Source } from './source'

// The settings document and its door (./source.ts): what the admin dashboard sets is one document, read safely whoever
// hands it over (this device, a paste, one day a server), kept through a source, and put into the game only in play.

afterEach(() => {
  setSource(null)
  localStorage.clear()
})

/** A source that keeps the document in memory (as a test's, or a server's copy would). */
function memory(first: unknown = null): Source & { kept: unknown; writes: number } {
  const m = {
    kept: first,
    writes: 0,
    read: () => m.kept,
    write: (doc: SettingsDoc | null) => {
      m.kept = doc
      m.writes++
    },
  }
  return m
}

describe('a settings document read safely', () => {
  it('anything that is not a document is the empty one: nothing changed', () => {
    for (const raw of [null, undefined, 7, 'prices', [], [{ prices: { 'goods:egg': 3 } }], () => 0]) expect(readDoc(raw)).toEqual({ v: 1, prices: {}, events: {} })
    expect(emptyDoc()).toEqual({ v: 1, prices: {}, events: {} })
    expect(isEmpty(emptyDoc())).toBe(true)
    expect(changesIn(emptyDoc())).toBe(0)
  })

  it('keeps only the sections this version knows, whatever version wrote it', () => {
    const doc = readDoc({ v: 7, prices: { 'goods:egg': 3 }, events: { rush: { off: true } }, weather: { rain: 2 }, people: ['x'], secret: 'key' })
    expect(doc).toEqual({ v: 1, prices: { 'goods:egg': 3 }, events: { rush: { off: true } } })
    expect(isEmpty(doc)).toBe(false)
    expect(changesIn(doc)).toBe(2)
    // a section that is not what it should be is an empty one
    expect(readDoc({ prices: [1, 2], events: 'all off' })).toEqual(emptyDoc())
  })

  it('bounds every price: whole coins from nothing to the most, a number under a key shaped as the book writes them', () => {
    expect(
      readPrices({
        'goods:egg': 3.6,
        'house:estate': -50,
        'machines:oven': 1e12,
        'decor:lamp': Number.NaN,
        'decor:bench': Infinity,
        'seeds:corn': '12',
        'land:north': null,
        'ladders:rate:step': 40,
        'a key with spaces': 5,
        '<script>': 5,
        ['x'.repeat(65)]: 5,
        '': 5,
      }),
    ).toEqual({ 'goods:egg': 4, 'house:estate': 0, 'machines:oven': PRICE_MOST, 'ladders:rate:step': 40 })
    expect(readPrices(null)).toEqual({})
    // never more of them than a book could hold
    const many = Object.fromEntries(Array.from({ length: PRICES_MOST + 500 }, (_, k) => [`goods:g${k}`, k]))
    expect(Object.keys(readPrices(many))).toHaveLength(PRICES_MOST)
  })

  it('every price of the book has a key the document keeps', () => {
    const all = Object.fromEntries(allPrices().map((r) => [r.key, r.base]))
    expect(Object.keys(readPrices(all))).toEqual(Object.keys(all))
    expect(allPrices().length).toBeLessThan(PRICES_MOST)
    for (const r of allPrices()) expect(r.base, r.key).toBeLessThanOrEqual(PRICE_MOST)
  })

  it("bounds every event: only the game's, only what may change, each number within its bounds", () => {
    const doc = readDoc({ events: { harvest: { times: 1000, days: [3, 9], name: 'x' }, market: { from: 6, to: 40 }, parade: { off: true }, lucky: 3 } })
    expect(doc.events).toEqual({ harvest: { times: TIMES_MOST }, market: { from: 6, to: 24 } })
  })

  it('goes to text and back (a copy, a paste); what is not a document at all is told apart from an empty one', () => {
    const doc = readDoc({ prices: { 'goods:egg': 9 }, events: { gifts: { off: true } } })
    expect(parseDoc(docText(doc))).toEqual(doc)
    expect(docText(emptyDoc())).toBe(JSON.stringify({ v: 1, prices: {}, events: {} }, null, 2))
    expect(parseDoc('{}')).toEqual(emptyDoc())
    expect(parseDoc('{"prices":{"goods:egg":"dear"}}')).toEqual(emptyDoc())
    expect(parseDoc('not json')).toBeNull()
    expect(parseDoc('[1,2]')).toBeNull()
    expect(parseDoc('"prices"')).toBeNull()
    expect(parseDoc('')).toBeNull()
  })
})

describe('the door: load and save through a source', () => {
  it('loads what the source has, made safe, and saves a safe document; one that changes nothing keeps nothing', () => {
    const m = memory({ v: 3, prices: { 'goods:egg': -2, nope: 'x' }, events: { rush: { times: 77 } }, more: 1 })
    setSource(m)
    expect(load()).toEqual({ v: 1, prices: { 'goods:egg': 0 }, events: { rush: { times: TIMES_MOST } } })
    save({ v: 1, prices: { 'goods:egg': 12.4, 'bad key!': 3 }, events: { lucky: { off: true, colour: 'red' } as never } })
    expect(m.kept).toEqual({ v: 1, prices: { 'goods:egg': 12 }, events: { lucky: { off: true } } })
    expect(load()).toEqual(m.kept)
    save(emptyDoc())
    expect(m.kept).toBeNull()
    expect(load()).toEqual(emptyDoc())
    expect(m.writes).toBe(2)
    // a source may hand over anything
    for (const raw of ['{', 12, [], { prices: 'x' }]) {
      m.kept = raw
      expect(load()).toEqual(emptyDoc())
    }
  })

  it('this device keeps it in its own storage, under one key', () => {
    expect(load()).toEqual(emptyDoc())
    save({ v: 1, prices: { 'goods:egg': 9 }, events: { harvest: { times: 3 } } })
    expect(JSON.parse(localStorage.getItem('3d-home:admin:v1')!)).toEqual({ v: 1, prices: { 'goods:egg': 9 }, events: { harvest: { times: 3 } } })
    expect(load()).toEqual({ v: 1, prices: { 'goods:egg': 9 }, events: { harvest: { times: 3 } } })
    save(emptyDoc())
    expect(localStorage.length).toBe(0)
    // nothing readable there is nothing set
    localStorage.setItem('3d-home:admin:v1', '{"prices":')
    expect(load()).toEqual(emptyDoc())
    expect(deviceSource.read()).toBeNull()
  })

  it('reads the prices a device kept before the document, until the first save moves them into it', () => {
    localStorage.setItem('3d-home:prices:v1', '{"goods:egg":7}')
    expect(load()).toEqual({ v: 1, prices: { 'goods:egg': 7 }, events: {} })
    save({ ...load(), events: { rush: { off: true } } })
    expect(localStorage.getItem('3d-home:prices:v1')).toBeNull()
    expect(load()).toEqual({ v: 1, prices: { 'goods:egg': 7 }, events: { rush: { off: true } } })
    // the document, once there, is the one read
    localStorage.setItem('3d-home:prices:v1', '{"goods:egg":1}')
    expect(load().prices).toEqual({ 'goods:egg': 7 })
  })

  it('where the game is tested it starts with the empty document, whatever the device has', () => {
    setSource(memory({ prices: { 'goods:egg': 99 }, events: { harvest: { off: true } } }))
    expect(load().prices).toEqual({ 'goods:egg': 99 })
    expect(forPlay()).toEqual(emptyDoc())
  })
})
