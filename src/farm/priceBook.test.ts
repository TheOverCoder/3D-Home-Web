// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { BOUGHT_MACHINES, CONTRACTOR, CROPS, ESTATE, EXPANSIONS, LADDERS, MACHINES, MANAGER, OFFICE_UPGRADES, PRODUCE, STORE_COINS, UPGRADES, BEDS, upgradeCoins } from './data'
import { DECOR, FRUIT } from './decor'
import { PARCELS } from './layout'
import { SKINS } from './skins'
import { CAR_PAINTS } from './carPaints'
import { QUEUE_PRICES } from './machineView'
import { PIECES } from '../home/catalogue'
import { priceAt } from './prices'
import { MADE, STAGES, madePrice } from './economy'
import { allPrices, applyDevicePrices, applyPrices, devicePrices, GROUP_NAMES, keepDevicePrices, priceOverrides, resetPrices, setPrice } from './priceBook'

// The price book (./priceBook.ts): every price of the game's tables is a row of it, under a key of its own; setting one
// changes what the game reads (and every table that copied it), and what was changed comes back as a set to keep.

afterEach(() => {
  resetPrices()
  localStorage.clear()
})

const keys = () => new Set(allPrices().map((r) => r.key))

describe('the price book', () => {
  it('has every price of the tables, each under one key', () => {
    const all = allPrices()
    expect(new Set(all.map((r) => r.key)).size).toBe(all.length)
    const k = keys()
    const want = [
      ...PRODUCE.map((p) => `goods:${p.id}`),
      ...CROPS.map((c) => `seeds:${c.id}`),
      ...UPGRADES.map((u) => `upgrades:${u.id}`),
      ...UPGRADES.filter((u) => u.priceStep !== undefined).map((u) => `upgrades:${u.id}:step`),
      ...Object.keys(OFFICE_UPGRADES).flatMap((id) => [`office:${id}`, `office:${id}:step`]),
      ...Object.keys(LADDERS).flatMap((id) => [`ladders:${id}`, `ladders:${id}:step`]),
      ...BOUGHT_MACHINES.map((id) => `machines:${id}`),
      ...Object.keys(QUEUE_PRICES).map((n) => `queue:${n}`),
      ...STORE_COINS.byLevel.map((_, k) => `stores:${k + 1}`),
      'stores:step',
      ...BEDS.flatMap((b, i) => (b.price !== undefined ? [`beds:${i}`] : [])),
      ...Object.entries({ ...DECOR, ...FRUIT }).flatMap(([id, d]) => (d.given ? [] : [`decor:${id}`])),
      ...Object.keys(PARCELS).map((id) => `land:${id}`),
      ...Object.entries(SKINS).flatMap(([tool, looks]) => Object.entries(looks).flatMap(([style, s]) => (s.price > 0 ? [`skins:${tool}:${style}`] : []))),
      ...Object.keys(PIECES).map((id) => `furniture:${id}`),
      'house:estate',
      ...Object.entries(CAR_PAINTS).flatMap(([id, p]) => (p.price > 0 ? [`paints:${id}`] : [])),
      'manager:shop',
      'contractor:buys',
      'contractor:sells',
      ...STAGES.flatMap((_, k) => [`making:raise:${k + 1}`, `making:wanted:${k + 1}`]),
    ]
    for (const key of want) expect(k.has(key), key).toBe(true)
    // (and no two of a group by one name: whoever sets them would not know which is which)
    expect(new Set(all.map((r) => `${r.group}/${r.name}`)).size).toBe(all.length)
    expect(all.length).toBe(want.length)
    // every row names its price, and starts at what the table has
    for (const r of all) {
      expect(r.name.length, r.key).toBeGreaterThan(0)
      expect(r.get(), r.key).toBe(r.base)
      expect(Number.isFinite(r.base), r.key).toBe(true)
    }
  })

  it('sets a price where the game reads it, and in every table that copied it', () => {
    const crop = CROPS[0]
    const good = PRODUCE.find((p) => p.id === crop.id)!
    expect(setPrice(`goods:${crop.id}`, 99)).toBe(true)
    expect(good.price).toBe(99)
    expect(crop.price).toBe(99)
    expect(priceAt(crop.id)).toBe(99)
    // a field: the field's own price and its upgrade's
    const field = UPGRADES.find((u) => (EXPANSIONS as Record<string, unknown>)[u.id])
    if (field) {
      setPrice(`upgrades:${field.id}`, 1234)
      expect(field.price).toBe(1234)
      expect((EXPANSIONS as Record<string, { price: number }>)[field.id].price).toBe(1234)
    }
    const ladder = Object.keys(LADDERS)[0] as keyof typeof LADDERS
    setPrice(`ladders:${ladder}:step`, 77)
    expect(LADDERS[ladder].price[1]).toBe(77)
    setPrice('house:estate', 5000)
    expect(ESTATE.price).toBe(5000)
    setPrice('manager:shop', 1600)
    expect(MANAGER.shopPrice).toBe(1600)
    setPrice('contractor:sells', 120)
    expect(CONTRACTOR.sells).toBe(120)
    // a store's coins: a level of the table, and each level more past it
    setPrice('stores:3', 55)
    expect(upgradeCoins(3)).toBe(55)
    const last = STORE_COINS.byLevel.length
    setPrice('stores:step', 1000)
    expect(upgradeCoins(last + 2)).toBe(STORE_COINS.byLevel[last - 1] + 2000)
    setPrice('machines:oven', 90)
    expect(MACHINES.oven.price).toBe(90)
    setPrice('queue:4', 500)
    expect(QUEUE_PRICES[4]).toBe(500)
  })

  it('takes whole coins, none below nothing, and passes over what is no price', () => {
    const key = allPrices()[0].key
    expect(setPrice(key, 12.6)).toBe(true)
    expect(allPrices()[0].get()).toBe(13)
    setPrice(key, -5)
    expect(allPrices()[0].get()).toBe(0)
    expect(setPrice('nothing:here', 5)).toBe(false)
    expect(setPrice(key, Number.NaN)).toBe(false)
    expect(applyPrices({ 'nothing:here': 5, [key]: 'ten', 'house:estate': 4500 })).toBe(1)
    expect(ESTATE.price).toBe(4500)
  })

  it('gives back only what was changed, and takes it back the same', () => {
    expect(priceOverrides()).toEqual({})
    setPrice('house:estate', 4100)
    setPrice(`decor:${Object.keys(DECOR)[0]}`, 1)
    const kept = priceOverrides()
    expect(Object.keys(kept)).toHaveLength(2)
    // through JSON, as a file or the dashboard keeps it
    const json = JSON.stringify(kept)
    resetPrices()
    expect(priceOverrides()).toEqual({})
    expect(ESTATE.price).toBe(allPrices().find((r) => r.key === 'house:estate')!.base)
    expect(applyPrices(JSON.parse(json))).toBe(2)
    expect(priceOverrides()).toEqual(kept)
  })

  it('a made good’s price follows the making formula: a stage’s raise, an ingredient’s price; one set by hand stays', () => {
    const price = (id: string) => allPrices().find((r) => r.key === `goods:${id}`)!
    const base = Object.fromEntries(PRODUCE.map((p) => [p.id, p.price]))
    // the third stage raised: the sandwich and the pickles follow, where the game reads them; nothing shallower moves
    expect(setPrice('making:raise:3', STAGES[2].raise + 20)).toBe(true)
    expect(price('egg_sandwich').get()).toBeGreaterThan(base.egg_sandwich)
    expect(priceAt('egg_sandwich')).toBe(madePrice('egg_sandwich'))
    expect(price('pickles').get()).toBeGreaterThan(base.pickles)
    expect(price('bread').get()).toBe(base.bread)
    // an ingredient: an egg dearer, the egg salad (eight eggs) and the sandwich made of it follow
    setPrice('goods:egg', base.egg + 1)
    expect(price('egg_salad').get()).toBe(base.egg_salad + 8)
    expect(price('egg_sandwich').get()).toBe(madePrice('egg_sandwich'))
    for (const id of MADE) expect(PRODUCE.find((p) => p.id === id)!.price, id).toBe(madePrice(id))
    // a made good set by hand stays through the next change, and what is made of it is priced from it
    setPrice('goods:bread', 300)
    setPrice('making:raise:2', STAGES[1].raise + 5)
    expect(price('bread').get()).toBe(300)
    expect(price('vinegar').get()).toBeGreaterThan(base.vinegar)
    expect(price('egg_sandwich').get()).toBe(madePrice('egg_sandwich'))
    // how wanted a stage is: a number of the table, no price moves
    const sandwich = price('egg_sandwich').get()
    setPrice('making:wanted:3', 10)
    expect(STAGES[2].wanted).toBe(10)
    expect(price('egg_sandwich').get()).toBe(sandwich)
    // what was changed is kept and comes back the same, whatever the order it is put in
    const kept = priceOverrides()
    expect(kept['goods:bread']).toBe(300)
    expect(kept['making:raise:3']).toBe(STAGES[2].raise)
    const now = Object.fromEntries(allPrices().map((r) => [r.key, r.get()]))
    resetPrices()
    expect(priceOverrides()).toEqual({})
    expect(Object.fromEntries(PRODUCE.map((p) => [p.id, p.price]))).toEqual(base)
    expect(applyPrices(JSON.parse(JSON.stringify(kept)))).toBe(Object.keys(kept).length)
    expect(Object.fromEntries(allPrices().map((r) => [r.key, r.get()]))).toEqual(now)
    resetPrices()
    expect(applyPrices(Object.fromEntries(Object.entries(kept).reverse()))).toBe(Object.keys(kept).length)
    expect(Object.fromEntries(allPrices().map((r) => [r.key, r.get()]))).toEqual(now)
  })

  it('names every group on the prices page', () => {
    for (const r of allPrices()) expect(GROUP_NAMES[r.group], r.group).toBeTruthy()
  })

  it("keeps what was changed as this device's prices (a section of the settings document), and puts them in again", () => {
    expect(devicePrices()).toEqual({})
    setPrice('house:estate', 4200)
    setPrice('machines:mill', 60)
    keepDevicePrices()
    expect(devicePrices()).toEqual({ 'house:estate': 4200, 'machines:mill': 60 })
    expect(JSON.parse(localStorage.getItem('3d-home:admin:v1')!)).toEqual({ v: 1, prices: { 'house:estate': 4200, 'machines:mill': 60 }, events: {} })
    // a new page: the tables as the game has them, then this device's prices in
    resetPrices()
    expect(ESTATE.price).not.toBe(4200)
    expect(applyDevicePrices()).toBe(2)
    expect(ESTATE.price).toBe(4200)
    expect(MACHINES.mill.price).toBe(60)
    // the document's other sections stay as prices are kept
    localStorage.setItem('3d-home:admin:v1', JSON.stringify({ v: 1, prices: {}, events: { rush: { off: true } } }))
    keepDevicePrices()
    expect(JSON.parse(localStorage.getItem('3d-home:admin:v1')!)).toEqual({ v: 1, prices: { 'house:estate': 4200, 'machines:mill': 60 }, events: { rush: { off: true } } })
    localStorage.clear()
    // all back as the game has them: nothing kept
    resetPrices()
    keepDevicePrices()
    expect(localStorage.length).toBe(0)
    // the prices a device kept before the document (its own key then) are read once more; what is not a set of prices
    // is nothing
    localStorage.setItem('3d-home:prices:v1', '[1,2]')
    expect(devicePrices()).toEqual({})
    localStorage.setItem('3d-home:prices:v1', '{"house:estate":"lots","machines:oven":90,')
    expect(devicePrices()).toEqual({})
    localStorage.setItem('3d-home:prices:v1', '{"house:estate":"lots","machines:oven":90}')
    expect(devicePrices()).toEqual({ 'machines:oven': 90 })
    // and move into the document at the first save
    expect(applyDevicePrices()).toBe(1)
    keepDevicePrices()
    expect(localStorage.getItem('3d-home:prices:v1')).toBeNull()
    expect(devicePrices()).toEqual({ 'machines:oven': 90 })
  })
})
