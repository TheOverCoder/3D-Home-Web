// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MACHINES, MACHINE_IDS, PRODUCE, RECIPES_BEFORE, XP_FOR, storeOf, type MachineId, type ProduceId } from './data'
import { CONTENT_GOODS } from '../content/lists'
import { farmProblems } from './rules.check'
import { buyMachine, collectMachine, farm, gainXp, growMachine, machineView, removeJob, resetFarm, unlockAll } from './state'
import { savedNow, startFrom } from './testSaves'
import { xpAt } from './xp'

// A job in a machine's queue was paid for with its recipe's needs, and is in a player's save for as long as it waits
// there (an hour's loaf, a night away). Taken out, it gives back its recipe's needs: so needs that change under it
// gave back something else (bread: a jar of yeast for the pat of butter that went in). The recipes' needs are held
// here as they are; a change, or a recipe gone, fails until the recipe as it was is a row of RECIPES_BEFORE
// (src/farm/data.ts), which the save's reader gives to the jobs queued before it.

/** Every recipe's needs, as the saves in players' hands paid them. */
const KEPT: Record<MachineId, Record<string, Partial<Record<ProduceId, number>>>> = {
  mill: {
    sugarcane: { sugarcane: 1 },
    wheat: { wheat: 1 },
    corn: { corn: 1 },
  },
  loom: {
    wool: { wool: 1 },
    quilt: { cloth: 2, cotton: 2 },
    blanket: { wool: 4, cloth: 1 },
  },
  oven: {
    lemon_cake: { flour: 1, sugar: 1, egg: 2, milk: 1, lemon: 2 },
    strawberry_cake: { flour: 1, sugar: 1, egg: 2, milk: 1, strawberry: 4 },
    carrot_cake: { flour: 1, sugar: 1, egg: 2, carrot: 3 },
    pumpkin_pie: { flour: 1, sugar: 1, egg: 1, milk: 1, pumpkin: 1 },
    apple_pie: { apple: 4, flour: 1, sugar: 1, egg: 1 },
    blueberry_muffins: { blueberry: 6, flour: 1, sugar: 1, egg: 1 },
    cherry_tart: { cherry: 6, flour: 1, sugar: 1, egg: 1 },
    bread: { flour: 3, yeast: 1, egg: 1 },
    honey_cake: { honey: 2, flour: 1, egg: 2, butter: 1 },
  },
  dairy: {
    butter: { milk: 2 },
    cheese: { milk: 4 },
    ice_cream: { milk: 2, sugar: 1, melon: 1 },
    yogurt: { milk: 3 },
  },
  kettle: {
    strawberry_jam: { strawberry: 6, sugar: 1 },
    cherry_jam: { cherry: 6, sugar: 1 },
    blueberry_jam: { blueberry: 6, sugar: 1 },
    marmalade: { orange: 6, sugar: 1 },
    apple_butter: { apple: 6, sugar: 1 },
    raspberry_jam: { raspberry: 6, sugar: 1 },
  },
  salads: {
    egg_salad: { egg: 8, lettuce: 2 },
    garden_salad: { lettuce: 4, tomato: 4 },
  },
  juicer: {
    lemon: { lemon: 8 },
  },
  starter: {
    yeast: { strawberry: 4, sugar: 1 },
  },
  cask: {
    vinegar: { juice: 1, sugar: 2 },
  },
  pickler: {
    pickles: { cucumber: 6, vinegar: 1 },
    tomato_pickle: { tomato: 6, vinegar: 1 },
  },
  sandwiches: {
    egg_sandwich: { bread: 1, egg_salad: 1 },
  },
  // (all their recipes are the content's: each folder's kept.json, below)
  soups: {},
  pizzas: {},
  roaster: {},
  snacks: {},
}

// the content's recipes (src/content), each as its folder's kept.json has it: written once, by scripts/content-index.mjs
const KEPT_THERE = import.meta.glob<Partial<Record<ProduceId, number>>>('../content/*/kept.json', { eager: true, import: 'default' })
for (const g of CONTENT_GOODS) if (KEPT_THERE[`../content/${g.id}/kept.json`]) KEPT[g.machine][g.id] = KEPT_THERE[`../content/${g.id}/kept.json`]

describe('a recipe’s needs, which jobs waiting in players’ queues have paid', () => {
  it('are as they were, or the recipe as it was is a row of RECIPES_BEFORE', () => {
    const how = 'jobs of it are in players’ queues: add the recipe as it was to RECIPES_BEFORE (src/farm/data.ts), with the save’s mark, then change this list'
    for (const id of MACHINE_IDS) {
      const now = Object.fromEntries(MACHINES[id].recipes.map((r) => [r.id, r.needs]))
      // (a new recipe is a new line here: nobody has queued it yet)
      expect(Object.keys(now).sort(), `${id}: a recipe is new (add its line here; a content folder's: run node scripts/content-index.mjs), or gone (${how})`).toEqual(Object.keys(KEPT[id]).sort())
      for (const [recipe, needs] of Object.entries(KEPT[id])) expect(now[recipe], `${id}.${recipe}: its needs changed; ${how}`).toEqual(needs)
    }
  })

  it('each recipe as it was: of its machine, under a name of its own, making what today’s makes from other needs', () => {
    for (const [id, rows] of Object.entries(RECIPES_BEFORE) as [MachineId, NonNullable<(typeof RECIPES_BEFORE)[MachineId]>][])
      for (const was of rows) {
        const now = MACHINES[id].recipes.find((r) => r.id === was.now)
        expect(now, `${id}.${was.id}: the recipe it is today`).toBeDefined()
        expect(
          MACHINES[id].recipes.some((r) => r.id === was.id),
          `${was.id}: not a recipe of today`,
        ).toBe(false)
        expect(rows.filter((r) => r.id === was.id)).toHaveLength(1)
        expect(was.makes).toBe(now!.makes)
        expect(was.needs).not.toEqual(now!.needs)
        expect(MACHINE_IDS).toContain(was.since)
      }
  })
})

describe('bread, which took butter before the kitchen lane’s yeast', () => {
  beforeEach(() => {
    localStorage.clear()
    unlockAll(false)
    resetFarm()
    const need = xpAt(30) - farm.xp.points
    gainXp('goal', Math.ceil(need / XP_FOR.goal))
    farm.coins = 5000
    expect(buyMachine('oven')).toBe(true)
  })
  afterEach(() => unlockAll(true))

  /** A save with three loaves in the oven's queue (one baking, two waiting) and none of their ingredients in store;
   *  `before`: from before the kitchen lane (no word of its stations or their goods). */
  function loaves(before: boolean) {
    const save = savedNow()
    const machines = save.machines as Record<string, Record<string, unknown>>
    machines.oven = { ...machines.oven, jobs: ['bread', 'bread', 'bread'], done: 0, progress: 10 }
    const inv = save.inv as Record<string, number>
    Object.assign(inv, { butter: 0, flour: 0, egg: 0, yeast: 0, bread: 0 })
    if (before) {
      for (const id of ['salads', 'juicer', 'starter', 'cask', 'pickler', 'sandwiches']) delete machines[id]
      for (const g of ['yeast', 'juice', 'vinegar', 'pickles', 'tomato_pickle', 'egg_salad', 'garden_salad', 'egg_sandwich', 'cucumber']) delete inv[g]
    }
    startFrom(save)
  }
  const back = () => ({ flour: farm.inv.flour, egg: farm.inv.egg, butter: farm.inv.butter, yeast: farm.inv.yeast })

  it('a loaf queued before the change, taken out, gives back the butter that went in; the panel shows it as bread', () => {
    loaves(true)
    expect(farm.machines.oven.jobs).toEqual(['bread:butter', 'bread:butter', 'bread:butter'])
    expect(machineView('oven').slots.map((s) => [s.recipe, s.makes])).toEqual(Array(3).fill(['bread', 'bread']))
    expect(farmProblems()).toEqual([])
    expect(removeJob('oven', 1)).toBe(true)
    expect(back()).toEqual({ flour: 3, egg: 1, butter: 1, yeast: 0 })
    // kept through the next save, and the one after the change is taken out as today's
    startFrom(savedNow())
    expect(farm.machines.oven.jobs).toEqual(['bread:butter', 'bread:butter'])
    expect(removeJob('oven', 1)).toBe(true)
    expect(back()).toEqual({ flour: 6, egg: 2, butter: 2, yeast: 0 })
    // the one left is baked as it was queued: a loaf of bread (into a barn with room for it)
    for (const p of PRODUCE) if (storeOf(p.id) === 'barn') farm.inv[p.id] = 0
    growMachine('oven', 3600)
    expect(collectMachine('oven')).toBe(1)
    expect(farm.inv.bread).toBe(1)
    expect(farm.machines.oven.jobs).toEqual([])
    expect(farmProblems()).toEqual([])
  })

  it('a loaf queued since, taken out, gives back its yeast', () => {
    loaves(false)
    expect(farm.machines.oven.jobs).toEqual(['bread', 'bread', 'bread'])
    expect(removeJob('oven', 1)).toBe(true)
    expect(back()).toEqual({ flour: 3, egg: 1, butter: 0, yeast: 1 })
  })
})

describe('a job queued before its recipe’s time was made shorter (honey cake: forty minutes, now eight)', () => {
  beforeEach(() => {
    localStorage.clear()
    unlockAll(true)
    resetFarm()
  })

  it('half baked then, it is ready now; the ones behind it wait as they were, and give back what they took', () => {
    const save = savedNow()
    const machines = save.machines as Record<string, Record<string, unknown>>
    machines.oven = { ...machines.oven, owned: true, jobs: ['honey_cake', 'honey_cake', 'honey_cake'], done: 0, progress: 30 * 60 }
    Object.assign(save.inv as Record<string, number>, { honey: 0, flour: 0, egg: 0, butter: 0, honey_cake: 0 })
    startFrom(save)
    expect(farmProblems()).toEqual([])
    expect(farm.machines.oven.jobs).toEqual(['honey_cake', 'honey_cake', 'honey_cake'])
    growMachine('oven', 1)
    expect(farm.machines.oven.done).toBe(1)
    // (no more than its own time: the next has only begun, a moment or two of real time in)
    expect(farm.machines.oven.progress).toBeLessThan(60)
    expect(removeJob('oven', 2)).toBe(true)
    expect({ honey: farm.inv.honey, flour: farm.inv.flour, egg: farm.inv.egg, butter: farm.inv.butter }).toEqual(MACHINES.oven.recipes.find((r) => r.id === 'honey_cake')!.needs)
    expect(collectMachine('oven')).toBe(1)
    expect(farm.inv.honey_cake).toBe(1)
    expect(farmProblems()).toEqual([])
  })
})
