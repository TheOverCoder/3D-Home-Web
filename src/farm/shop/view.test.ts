// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BEDS, BOUGHT_MACHINES, LADDERS, PACE_LEVELS, QUEUE_LEVELS, REMOTE_PRICE, TOOL, TOOL_KINDS, UPGRADES, fullHerd, mostAnimals, type UpgradeId } from '../data'
import { animals, arrivalSeconds, buy, buyLadder, buyLand, buyMachine, clockText, farm, placesInLine, resetFarm, unlockAll } from '../state'
import { herdUnlock, machineOpensAt, unlockLevel } from '../unlocks'
import { levelPay, playedSave, startFrom } from '../testSaves'
import { xpAt } from '../xp'
import { upgradesView, type FarmRow } from './view'

// What the farm shop shows (./view.ts; ./ShopCard.tsx draws it): a card for each animal with her herd and her tool, the
// farm's own upgrades as rows, the two remotes as tiles. Every price on it is what pressing it takes from the coins,
// every count is the farm's, a thing not open yet shows the level it opens at, and a thing bought to its top no price.

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  farm.coins = 1_000_000
})
afterEach(() => unlockAll(true))

/** The coins a press took (a level its XP reached brings coins of its own: those are left out). */
function spent(press: () => boolean): number {
  const coins = farm.coins
  const paid = farm.xp.paid
  expect(press()).toBe(true)
  return coins - (farm.coins - levelPay(paid))
}
const card = (kind: string) => upgradesView().animals.find((a) => a.kind === kind)!
const row = (id: UpgradeId): FarmRow => upgradesView().farm.find((r) => r.id === id)!
/** The farm at the start of a level, its coins for it already in. */
function reach(level: number) {
  farm.xp.points = xpAt(level)
  farm.xp.paid = level
}

describe("the animals' cards", () => {
  it('a new farm: a card for each animal, her herd as the farm has it, her tool locked with how full the herd is', () => {
    const v = upgradesView()
    expect(v.coins).toBe(farm.coins)
    expect(v.animals.map((a) => a.kind)).toEqual([...TOOL_KINDS])
    expect(v.animals.map((a) => a.title)).toEqual(['Hens', 'Cows', 'Sheep'])
    for (const a of v.animals) {
      expect([a.herd.n, a.herd.most, a.herd.lock]).toEqual([animals(a.kind), mostAnimals(a.kind), null])
      expect(a.tool).toMatchObject({ id: `${a.kind}-tool`, state: 'locked', price: TOOL.price })
    }
    // what each tool waits for, in words: the herd full (the hens' six, the cows' three, the sheep's four)
    expect(v.animals.map((a) => a.tool.why)).toEqual(['2/6 hens', '1/3 cows', '2/4 sheep'])
    // and as the bar under them fills (ShopCard: min(n, need) / need), out of the same herd, not the most a farm may
    // have (the cows' bar a third full, not a fifth: ISSUES.md I2)
    expect(v.animals.map((a) => a.tool.need)).toEqual([6, 3, 4])
    expect(v.animals.map((a) => a.tool.need)).toEqual(TOOL_KINDS.map(fullHerd))
    expect(card('cows').herd.most).toBeGreaterThan(card('cows').tool.need)
    // and what it holds and takes at first
    expect(v.animals.map((a) => a.tool.says)).toEqual(['3 a nest · 1 a tap', '3 a cow · 1 a tap', '3 a sheep · 1 a tap'])
  })

  it('another animal costs what buying her takes, until the herd is at its most; the tool goes on sale as the herd is full, then is yours', () => {
    for (const kind of TOOL_KINDS) {
      while (animals(kind) < mostAnimals(kind)) {
        const before = card(kind)
        // the tool waits for the herd full, and its words say how far it is
        expect(before.tool.state).toBe(animals(kind) >= fullHerd(kind) ? 'sale' : 'locked')
        expect(before.tool.why).toBe(`${Math.min(animals(kind), fullHerd(kind))}/${fullHerd(kind)} ${before.title.toLowerCase()}`)
        // the bar full exactly when the tool can be bought
        expect(before.tool.need).toBe(fullHerd(kind))
        expect(Math.min(before.herd.n, before.tool.need) / before.tool.need === 1).toBe(before.tool.state === 'sale')
        expect(spent(() => buy(before.herd.upgrade))).toBe(before.herd.price)
        expect(card(kind).herd.n).toBe(before.herd.n + 1)
      }
      // at her most: no more for sale (the card says Full), and a press takes nothing
      const full = card(kind)
      expect(full.herd.n).toBe(full.herd.most)
      const coins = farm.coins
      expect(buy(full.herd.upgrade)).toBe(false)
      expect(farm.coins).toBe(coins)
      // the tool: on sale at its price, then yours
      expect(full.tool.state).toBe('sale')
      expect(spent(() => buyLadder(full.tool.id))).toBe(full.tool.price)
      expect(card(kind).tool.state).toBe('owned')
    }
  })

  it('with the locks on: another animal shows the level she opens at, and past a herd full the level of that animal', () => {
    unlockAll(false)
    reach(1)
    // another hen opens at level 2
    expect(card('hens').herd.lock).toBe(unlockLevel('upgrade:hen'))
    const coins = farm.coins
    expect(buy('hen')).toBe(false)
    expect(farm.coins).toBe(coins)
    // the cows open at 6; the fourth cow (past a herd full of three) at her own level
    reach(unlockLevel('upgrade:cow'))
    expect(card('cows').herd.lock).toBeNull()
    while (animals('cows') < fullHerd('cows')) buy('cow')
    expect(card('cows').herd.lock).toBe(unlockLevel(herdUnlock('cows', fullHerd('cows') + 1)))
    reach(unlockLevel(herdUnlock('cows', fullHerd('cows') + 1)))
    expect(card('cows').herd.lock).toBeNull()
  })
})

describe("the farm's upgrades", () => {
  it("every upgrade but the animals, in the farm's order while everything is open, none locked", () => {
    const rows = upgradesView().farm
    expect(rows.map((r) => r.id)).toEqual(UPGRADES.filter((u) => !u.herd).map((u) => u.id))
    expect(rows.every((r) => r.lock === null && !r.owned && r.level === 0)).toBe(true)
  })

  it('the line: each step its price, the places now and after it; at its top, Max and nothing after', () => {
    expect(row('queue')).toMatchObject({ level: 0, levels: QUEUE_LEVELS, icon: 'users', now: '5', next: '6', price: 30 })
    for (let k = 0; k < QUEUE_LEVELS; k++) {
      const before = row('queue')
      expect(before.now).toBe(String(placesInLine()))
      expect(spent(() => buy('queue'))).toBe(before.price)
      // what the row said would come is what the line now has
      expect(row('queue').now).toBe(before.next)
      expect(row('queue').level).toBe(k + 1)
    }
    expect(row('queue')).toMatchObject({ owned: true, level: QUEUE_LEVELS, now: '15', next: null })
    expect(buy('queue')).toBe(false)
  })

  it("the lane's pace: a buyer every two minutes, each step a quarter of a minute sooner, to every half minute", () => {
    expect(row('pace')).toMatchObject({ level: 0, levels: PACE_LEVELS, icon: 'clock', now: '2:00', next: '1:45', price: 50 })
    for (let k = 0; k < PACE_LEVELS; k++) {
      const before = row('pace')
      expect(before.now).toBe(clockText(arrivalSeconds()))
      expect(spent(() => buy('pace'))).toBe(before.price)
      expect(row('pace').now).toBe(before.next)
    }
    expect(row('pace')).toMatchObject({ owned: true, now: '0:30', next: null })
  })

  it('a field of beds says how many beds it brings, and buying it builds that many; the sprinkler and the compost say what they do', () => {
    for (const id of ['east', 'west', 'north', 'meadow', 'far'] as const) {
      const r = row(id)
      const beds = BEDS.filter((b) => b.expansion === id).length
      expect([r.now, r.next, r.levels, r.icon]).toEqual([`+${beds} beds`, null, 1, 'seedling'])
      const land = { north: 'north', meadow: 'west', far: 'west' }[id as string]
      if (land && !farm.layout.land.includes(land as 'north')) buyLand(land as 'north')
      const built = farm.beds.filter((b) => b.built).length
      expect(spent(() => buy(id))).toBe(r.price)
      expect(farm.beds.filter((b) => b.built).length - built).toBe(beds)
      expect(row(id)).toMatchObject({ owned: true, level: 1 })
    }
    expect(row('sprinkler')).toMatchObject({ icon: 'droplet', now: 'Waters every bed', next: null })
    expect(row('compost')).toMatchObject({ icon: 'basket', now: '×1.5 every harvest', next: null })
    for (const id of ['sprinkler', 'compost'] as const) {
      expect(spent(() => buy(id))).toBe(row(id).price)
      expect(row(id)).toMatchObject({ owned: true, level: 1 })
    }
  })

  it('with the locks on: what is open first, each locked row the level it opens at, and a locked one cannot be bought', () => {
    unlockAll(false)
    reach(1)
    const rows = upgradesView().farm
    for (const r of rows) expect(r.lock, r.id).toBe(unlockLevel(`upgrade:${r.id}`))
    // the soonest first (the farm's order among those of one level)
    expect(rows.map((r) => r.id)).toEqual(['queue', 'sprinkler', 'east', 'compost', 'pace', 'west', 'north', 'meadow', 'far'])
    const coins = farm.coins
    expect(buy('queue')).toBe(false)
    expect(farm.coins).toBe(coins)
    reach(unlockLevel('upgrade:queue'))
    expect(row('queue').lock).toBeNull()
    expect(upgradesView().farm[0].id).toBe('queue')
  })
})

describe('the machines', () => {
  const ids = () => upgradesView().machines.map((m) => m.id)

  it('a new farm: the next one a level opens, and only that one; at its level it can be bought, then the next is shown', () => {
    unlockAll(false)
    const sold = [...BOUGHT_MACHINES].sort((a, b) => machineOpensAt(a) - machineOpensAt(b))
    expect(upgradesView().machines).toMatchObject([{ id: sold[0], locked: machineOpensAt(sold[0]), owned: false }])
    reach(machineOpensAt(sold[0]))
    const v = upgradesView().machines
    const open = sold.filter((id) => machineOpensAt(id) <= machineOpensAt(sold[0]))
    expect(v.slice(0, open.length).map((m) => m.locked)).toEqual(open.map(() => undefined))
    expect(v).toHaveLength(open.length + 1)
    expect(v.at(-1)!.locked).toBe(machineOpensAt(sold[open.length]))
    // short of its coins it is still there, and says it cannot be bought yet
    farm.coins = 0
    expect(upgradesView().machines[0]).toMatchObject({ id: v[0].id, can: false })
  })

  it('one bought costs its price and goes last, as on the farm; with every one bought, all of them are', () => {
    unlockAll(false)
    reach(Math.max(...BOUGHT_MACHINES.map(machineOpensAt)))
    farm.coins = 1_000_000
    expect(ids()).toEqual([...BOUGHT_MACHINES])
    const first = upgradesView().machines[0]
    expect(spent(() => buyMachine(first.id))).toBe(first.price)
    expect(upgradesView().machines.at(-1)).toMatchObject({ id: first.id, owned: true })
    for (const id of BOUGHT_MACHINES) farm.machines[id].owned = true
    expect(upgradesView().machines.map((m) => m.owned)).toEqual(BOUGHT_MACHINES.map(() => true))
  })
})

describe('the remotes', () => {
  it("the machines' remote is for sale on a new farm; the animals' waits for a tool; each at its price, then yours", () => {
    const tiles = () => Object.fromEntries(upgradesView().remotes.map((t) => [t.id, t]))
    expect(tiles()['machine-remote']).toMatchObject({ name: LADDERS['machine-remote'].name, state: 'sale', price: REMOTE_PRICE, pic: 'gear' })
    expect(tiles()['animal-remote']).toMatchObject({ name: LADDERS['animal-remote'].name, state: 'locked', price: REMOTE_PRICE, pic: 'nest-with-eggs' })
    expect(spent(() => buyLadder('machine-remote'))).toBe(REMOTE_PRICE)
    expect(tiles()['machine-remote'].state).toBe('owned')
    // a tool yours (the cows' three are soon a herd): the animals' remote opens
    while (animals('cows') < fullHerd('cows')) buy('cow')
    buyLadder('cows-tool')
    expect(tiles()['animal-remote'].state).toBe('sale')
    expect(spent(() => buyLadder('animal-remote'))).toBe(tiles()['animal-remote'].price)
    expect(tiles()['animal-remote'].state).toBe('owned')
  })
})

describe('a farm played a while', () => {
  it("shows the farm's own: its herds, the cows' tool hers, the line two steps up, the busier lane, the fields and the compost bought", () => {
    startFrom(playedSave())
    const v = upgradesView()
    expect(v.coins).toBe(farm.coins)
    expect(v.animals.map((a) => [a.kind, a.herd.n, a.tool.state])).toEqual([
      ['hens', animals('hens'), animals('hens') >= fullHerd('hens') ? 'sale' : 'locked'],
      ['cows', animals('cows'), 'owned'],
      ['sheep', animals('sheep'), animals('sheep') >= fullHerd('sheep') ? 'sale' : 'locked'],
    ])
    expect(row('queue')).toMatchObject({ level: 2, now: String(placesInLine()), next: '8' })
    expect(row('pace')).toMatchObject({ level: 1, now: clockText(arrivalSeconds()), next: '1:30' })
    expect(['east', 'west', 'compost', 'sprinkler'].map((id) => row(id as UpgradeId).owned)).toEqual([true, true, true, false])
    expect(Object.fromEntries(v.remotes.map((t) => [t.id, t.state]))).toEqual({ 'machine-remote': 'sale', 'animal-remote': 'sale' })
  })
})
