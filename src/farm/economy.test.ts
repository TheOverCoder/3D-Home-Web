import { describe, expect, it } from 'vitest'
import { CROPS, ESTATE, MACHINES, MACHINE_IDS, MANAGER, PRODUCE, PRODUCER_IDS, PRODUCERS, produceById, type ProduceId } from './data'
import {
  ASK,
  LAW_MACHINES,
  LAW_SLACK,
  MADE,
  MILL_CROPS,
  SAVINGS,
  STAGES,
  cropNet,
  cropWorth,
  drawWanted,
  follow,
  incomeAt,
  isMade,
  isTurn,
  jobAdds,
  jobWorth,
  madeAsk,
  madePrice,
  nextSaving,
  recipeCost,
  recipeMaking,
  returnWorth,
  stages,
  wantedOf,
} from './economy'
import type { FarmData } from './state/core'

// The farm's laws of worth (./economy.ts): every crop within its law, every made good priced by the making formula to
// the coin (what goes in, its time, its stage's raise) and asked for by its stage, a minute of play that earns more as
// the levels go up, a time away's goods counted net, and the next thing to save for.

describe('the laws of worth', () => {
  it('every crop nets within its law for the time it grows (the mill’s crops are judged by what they make)', () => {
    for (const c of CROPS) {
      if (MILL_CROPS.includes(c.id)) continue
      const law = cropWorth(c.growSeconds)
      expect(Math.abs(cropNet(c) / law - 1), `${c.id}: nets ${cropNet(c)}, its law ${law.toFixed(1)}`).toBeLessThanOrEqual(LAW_SLACK)
    }
  })

  it('a longer timer pays more a press and less a minute', () => {
    expect(cropWorth(3600)).toBeGreaterThan(cropWorth(60))
    expect(cropWorth(3600) / 3600).toBeLessThan(cropWorth(60) / 60)
    expect(jobWorth(7200) / 7200).toBeLessThan(jobWorth(30) / 30)
  })

  it('a minute of play earns more as the levels go up, and levels off', () => {
    for (let level = 1; level < 28; level++) expect(incomeAt(level + 1)).toBeGreaterThan(incomeAt(level))
    for (let level = 28; level < 500; level += 7) expect(incomeAt(level + 7)).toBeGreaterThanOrEqual(incomeAt(level))
    expect(incomeAt(1)).toBeLessThan(10)
    expect(incomeAt(30)).toBeGreaterThan(80)
    expect(incomeAt(500)).toBeLessThan(200)
    expect(incomeAt(0)).toBe(incomeAt(1))
  })

  it('counts a time away’s goods net: a harvest less its seeds, a job less what went in, an animal’s at full price', () => {
    const lettuce = CROPS.find((c) => c.id === 'lettuce')!
    expect(returnWorth([{ item: 'lettuce', count: lettuce.yield }])).toBeCloseTo(cropNet(lettuce), 6)
    const cake = MACHINES.oven.recipes[0]
    expect(returnWorth([{ item: cake.makes, count: 2 }])).toBeCloseTo(2 * jobAdds(cake), 6)
    expect(returnWorth([{ item: 'egg', count: 3 }])).toBe(3 * produceById('egg').price)
    expect(returnWorth([])).toBe(0)
  })
})

describe('the making formula', () => {
  const price = (id: ProduceId) => produceById(id).price

  it('counts a good’s stages from the recipes alone: a raw good none, a quick turn none, the deepest thing that goes in and one more', () => {
    // raw: a crop, an animal's, a tree's
    for (const c of CROPS) expect(stages(c.id), c.id).toBe(0)
    for (const id of PRODUCER_IDS) expect(stages(PRODUCERS[id].good), id).toBe(0)
    // a quick turn of one good into another is no stage: the mill's flour and sugar, the loom's cloth
    const turns = MACHINE_IDS.flatMap((id) => MACHINES[id].recipes.filter(isTurn).map((r) => r.makes))
    expect([...turns].sort()).toEqual(['cloth', 'cornmeal', 'flour', 'sugar'])
    for (const id of turns) expect(stages(id), id).toBe(0)
    // (every recipe of a machine that only converts is one: the mill's)
    for (const id of MACHINE_IDS) if (MACHINES[id].converter) for (const r of MACHINES[id].recipes) expect(isTurn(r), r.id).toBe(true)
    expect(LAW_MACHINES).not.toContain('mill')
    // so a cake of flour and a quilt of cloth are first makings
    for (const id of ['lemon_cake', 'quilt', 'blanket', 'butter', 'cheese', 'strawberry_jam', 'egg_salad', 'juice', 'yeast'] as const) expect(stages(id), id).toBe(1)
    // a second making: something made goes in (the loaf's yeast, the vinegar's juice, the cheesecake's cheese)
    for (const id of ['bread', 'vinegar', 'honey_cake', 'cheesecake'] as const) expect(stages(id), id).toBe(2)
    // a third: goods of different depths count the longest way (a loaf, 2, and an egg salad, 1)
    for (const id of ['egg_sandwich', 'pickles', 'tomato_pickle'] as const) expect(stages(id), id).toBe(3)
    // every recipe: one more than its deepest ingredient (a quick turn: as deep as what goes in)
    for (const id of MACHINE_IDS)
      for (const r of MACHINES[id].recipes) {
        const deepest = Math.max(...(Object.keys(r.needs) as ProduceId[]).map(stages))
        expect(stages(r.makes), r.id).toBe(deepest + (isTurn(r) ? 0 : 1))
      }
  })

  it('knows what the formula prices: every good a recipe makes but a quick turn’s, each by one recipe, the shallow first', () => {
    const all = MACHINE_IDS.flatMap((id) => MACHINES[id].recipes)
    expect(new Set(all.map((r) => r.makes)).size, 'a good two recipes make has two prices').toBe(all.length)
    const made = all.filter((r) => !isTurn(r)).map((r) => r.makes)
    expect([...MADE].sort()).toEqual([...made].sort())
    for (const id of made) {
      expect(isMade(id), id).toBe(true)
      expect(recipeMaking(id)?.makes, id).toBe(id)
      // everything that goes into it is priced before it
      for (const need of Object.keys(recipeMaking(id)!.needs) as ProduceId[]) if (isMade(need)) expect(MADE.indexOf(need), `${need} before ${id}`).toBeLessThan(MADE.indexOf(id))
    }
    // priced by hand: the raw goods and a quick turn's
    for (const id of ['lettuce', 'egg', 'honey', 'flour', 'sugar', 'cloth'] as const) {
      expect(isMade(id), id).toBe(false)
      expect(madePrice(id), id).toBe(price(id))
      expect(madeAsk(id), id).toBe(produceById(id).maxAsk)
    }
    expect(recipeMaking('egg')).toBeNull()
    expect(recipeMaking('flour')?.id).toBe('wheat')
  })

  it('every made good’s price is the formula’s, to the coin: what goes in, its time, its stage’s raise', () => {
    // (a row that strays is printed with the price it should have, the shallow goods priced first so a deep one is read
    // from its parts' right prices: a new good is priced by writing its recipe and reading its number here)
    const has = Object.fromEntries(MADE.map((id) => [id, price(id)]))
    try {
      for (const id of MADE) produceById(id).price = madePrice(id)
      expect(MADE.filter((id) => has[id] !== price(id)).map((id) => `${id}: PRODUCE has ${has[id]}, the formula gives ${price(id)}`)).toEqual([])
    } finally {
      for (const id of MADE) produceById(id).price = has[id]
    }
    // the formula, worked by hand on the sandwich's chain (JOB_LAW: 5.4 × seconds^0.4)
    const worth = (seconds: number) => 5.4 * seconds ** 0.4
    expect(price('yeast')).toBe(Math.round(4 * price('strawberry') + price('sugar') + worth(600)))
    expect(price('bread')).toBe(Math.round((3 * price('flour') + price('yeast') + price('egg') + worth(3600)) * (1 + STAGES[1].raise / 100)))
    expect(price('egg_salad')).toBe(Math.round(8 * price('egg') + 2 * price('lettuce') + worth(180)))
    expect(price('egg_sandwich')).toBe(Math.round((price('bread') + price('egg_salad') + worth(600)) * (1 + STAGES[2].raise / 100)))
  })

  it('each stage raises more than the one before, and a deeper good is asked for less often', () => {
    expect(STAGES.length).toBeGreaterThanOrEqual(4)
    expect(STAGES[0]).toEqual({ raise: 0, wanted: 100 })
    for (let k = 1; k < STAGES.length; k++) {
      expect(STAGES[k].raise, `stage ${k + 1}`).toBeGreaterThan(STAGES[k - 1].raise)
      expect(STAGES[k].wanted, `stage ${k + 1}`).toBeLessThan(STAGES[k - 1].wanted)
      expect(STAGES[k].wanted, `stage ${k + 1}`).toBeGreaterThan(0)
    }
    // what is on the way to the sandwich stays wanted: the raw goods, the mill's and a first making as much as anything
    for (const id of ['lettuce', 'egg', 'flour', 'sugar', 'yeast', 'egg_salad'] as const) expect(wantedOf(id), id).toBe(100)
    expect(wantedOf('bread')).toBe(STAGES[1].wanted)
    expect(wantedOf('egg_sandwich')).toBe(STAGES[2].wanted)
    expect(wantedOf('egg_sandwich')).toBeLessThan(wantedOf('bread'))
  })

  it('making a good is worth more than selling what goes into it: at least its time’s worth more, and its stage’s raise', () => {
    for (const id of MACHINE_IDS)
      for (const r of MACHINES[id].recipes) {
        expect(price(r.makes), `${r.id}: ${price(r.makes)} for ${recipeCost(r)} of parts`).toBeGreaterThan(recipeCost(r))
        if (isTurn(r)) continue
        // (half a coin: a price is whole)
        expect(jobAdds(r), `${r.id}: adds ${jobAdds(r)}, its time ${jobWorth(r.seconds).toFixed(1)}`).toBeGreaterThanOrEqual(jobWorth(r.seconds) - 0.5)
        // and a deeper making adds its raise on top: a share of the parts and the time alike
        const raise = STAGES[Math.min(stages(r.makes), STAGES.length) - 1].raise / 100
        expect(jobAdds(r), r.id).toBeGreaterThanOrEqual(jobWorth(r.seconds) + raise * recipeCost(r) - 0.5)
      }
    // the sandwich bar's ten minutes add over twice what a first making's ten minutes do (the yeast shelf's)
    expect(jobAdds(recipeMaking('egg_sandwich')!)).toBeGreaterThan(2 * jobAdds(recipeMaking('yeast')!))
  })

  it('a made good is asked for two at a time, one when it is dear or made of many things (maxAsk in PRODUCE)', () => {
    const strays = MADE.filter((id) => produceById(id).maxAsk !== madeAsk(id)).map((id) => `${id}: PRODUCE has maxAsk ${produceById(id).maxAsk}, the rule gives ${madeAsk(id)}`)
    expect(strays).toEqual([])
    expect(madeAsk('butter')).toBe(ASK.most)
    // dear
    expect(madeAsk('cheese')).toBe(1)
    // made of many things: a cake
    expect(price('lemon_cake')).toBeLessThan(ASK.dear)
    expect(madeAsk('lemon_cake')).toBe(1)
    // two stages deep or more: every one dear, so one at a time
    for (const id of MADE) if (stages(id) >= 2) expect(madeAsk(id), id).toBe(1)
  })

  it('draws what is asked for by how wanted it is: alike with nothing deep, a deep good a rarer ask', () => {
    const plain: ProduceId[] = ['lettuce', 'egg', 'flour', 'yeast', 'egg_salad']
    // nothing deep: every one as likely as another, in the list's order (as a plain pick of the list)
    for (let k = 0; k < 100; k++) expect(drawWanted(plain, k / 100), `${k}`).toBe(Math.floor((k / 100) * plain.length))
    expect(drawWanted(plain, 0.999999)).toBe(plain.length - 1)
    expect(drawWanted([], 0.5)).toBe(-1)
    // with deep goods: each by its share of the weights
    const list: ProduceId[] = ['lettuce', 'bread', 'egg_sandwich', 'egg']
    const total = list.reduce((sum, g) => sum + wantedOf(g), 0)
    const counts = list.map(() => 0)
    const n = 20000
    for (let k = 0; k < n; k++) counts[drawWanted(list, (k + 0.5) / n)]++
    list.forEach((g, k) => expect(counts[k] / n, g).toBeCloseTo(wantedOf(g) / total, 3))
    expect(counts[2]).toBeLessThan(counts[1])
    expect(counts[1]).toBeLessThan(counts[0])
  })

  it('the made goods follow the formula through a change, the shallow first; one set by hand stays as set', () => {
    const before = Object.fromEntries(PRODUCE.map((p) => [p.id, p.price]))
    const stage2 = STAGES[1].raise
    const stage3 = STAGES[2].raise
    try {
      // a stage's raise: every good of that stage, and nothing shallower
      follow(() => (STAGES[2].raise = stage3 + 10))
      expect(price('egg_sandwich')).toBeGreaterThan(before.egg_sandwich)
      expect(price('egg_sandwich')).toBe(madePrice('egg_sandwich'))
      expect(price('pickles')).toBeGreaterThan(before.pickles)
      expect(price('bread')).toBe(before.bread)
      follow(() => (STAGES[2].raise = stage3))
      expect(Object.fromEntries(PRODUCE.map((p) => [p.id, p.price]))).toEqual(before)
      // an ingredient's price: what is made of it, and what is made of that (the yeast, the loaf, the sandwich)
      follow(() => (produceById('strawberry').price += 5))
      expect(price('yeast')).toBe(before.yeast + 20)
      expect(price('bread')).toBe(madePrice('bread'))
      expect(price('bread')).toBeGreaterThan(before.bread + 20)
      expect(price('egg_sandwich')).toBeGreaterThan(before.egg_sandwich + 20)
      expect(price('strawberry')).toBe(before.strawberry + 5)
      follow(() => (produceById('strawberry').price -= 5))
      expect(Object.fromEntries(PRODUCE.map((p) => [p.id, p.price]))).toEqual(before)
      // a made good set by hand: it stays, and what is made of it follows
      follow(() => (produceById('bread').price = 300), 'bread')
      expect(price('bread')).toBe(300)
      expect(price('egg_sandwich')).toBe(madePrice('egg_sandwich'))
      expect(price('egg_sandwich')).toBeGreaterThan(before.egg_sandwich + 30)
      follow(() => (STAGES[1].raise += 5))
      expect(price('bread')).toBe(300)
      expect(price('vinegar')).toBeGreaterThan(before.vinegar)
    } finally {
      STAGES[1].raise = stage2
      STAGES[2].raise = stage3
      for (const p of PRODUCE) p.price = before[p.id]
    }
  })
})

describe('the next thing to save for', () => {
  const farm = (coins: number, market: boolean, house: boolean) => ({ coins, market: { owned: market }, apartment: { owned: house } }) as unknown as FarmData

  it('is the shop, then the house, then nothing; the coins towards it never past its price', () => {
    expect(nextSaving(farm(640, false, false))).toEqual({ id: 'market', name: 'Shop', art: 'convenience-store', have: 640, of: MANAGER.shopPrice })
    expect(nextSaving(farm(9000, false, false))?.have).toBe(MANAGER.shopPrice)
    expect(nextSaving(farm(1200, true, false))).toMatchObject({ id: 'house', have: 1200, of: ESTATE.price })
    expect(nextSaving(farm(1200, true, true))).toBeNull()
    // (a farm that bought the house first still saves for the market)
    expect(nextSaving(farm(10, false, true))?.id).toBe('market')
    expect(SAVINGS.map((s) => s.id)).toEqual(['market', 'house'])
  })
})
