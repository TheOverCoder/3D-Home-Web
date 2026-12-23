// @vitest-environment happy-dom
import fc from 'fast-check'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ActionIcon, InteractableDef } from '../lib/interaction'
import { useHome, type Panel } from '../store'
import { MACHINES, MACHINE_IDS, PRODUCERS, PRODUCER_IDS, TOOL_KINDS, type MachineId, type ProduceId, type ProducerId, type ToolKind } from './data'
import { addJob, buy, buyLadder, farm, machineOwned, resetFarm, room, tick, toolOwned, unlockAll, type FarmData } from './state'
import { levelPay, playedSave, seeded, startFrom } from './testSaves'
import { producerOffer } from './useProducer'
import { toolOffer } from './useTool'
import { main as machineOffer } from './useMachine'

// The action button's contract (CLAUDE.md, "Farm actions") for the offers the farm puts on it — every producer and each
// of its animals and plants (src/farm/useProducer.ts), every animal's tool (useTool.ts), every machine (useMachine.ts) —
// in Node, on farms of many kinds: played, new, an hour on, the silo and the barn full or nearly, every tool bought,
// nothing at all, the levels' locks on, and farms put together at random from them (fast-check, a fixed seed). Each
// offer is made as the scene makes it (only for what stands on the farm), and pressed as the button presses it (`run`)
// on a fresh copy of its farm: offered as an action, a press changes the farm or opens the thing's own panel; a status
// changes nothing; no coins go without their price on the prompt; what the compass points at is an action; and what
// the prompt says one press takes is what it takes. The contract tests/e2e/25-button holds in a browser, here in a
// few seconds.

const NOW = Date.UTC(2026, 10, 10, 12)
const random = vi.spyOn(Math, 'random')

/** A farm to press on: the farm as it stands (a copy), and whether the levels' locks are on (as in play; where the
 *  game is tested everything is open). */
interface Farm {
  name: string
  state: FarmData
  locked?: boolean
}

/** Puts the farm back as it stood (a fresh copy, so a press on it changes nothing kept), on the same dice every time.
 *  (Loading a save the way the game starts takes ~50 ms here, a copy well under one: the played farm is loaded that
 *  way once, and each farm below is played on from it.) */
function restore(f: Farm) {
  unlockAll(!f.locked)
  random.mockImplementation(seeded(1))
  for (const k of Object.keys(farm)) delete (farm as unknown as Record<string, unknown>)[k]
  Object.assign(farm, structuredClone(f.state))
  useHome.setState({ panel: null, confirm: null })
}
const keep = (name: string, locked = false): Farm => ({ name, state: structuredClone(farm), locked })

/** Fills the silo and the barn to `left` free places each (with wheat and planks: the silo's one crop, and a building
 *  material no machine here asks for). */
function leaveRoom(left: number) {
  for (const [store, filler] of [
    ['silo', 'wheat'],
    ['barn', 'plank'],
  ] as const) {
    const more = room(store) - left
    if (more > 0) farm.inv[filler] += more
  }
}

let farms: Farm[] = []
const farmNamed = (name: string) => farms.find((f) => f.name === name)!

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  unlockAll(true)
  random.mockImplementation(seeded(2))
  startFrom({ ...playedSave(), time: NOW })
  const played = keep('played')
  /** A farm made from the played one (or a new one), changed by `change`. */
  const build = (name: string, from: Farm | null, change: () => void, locked = false): Farm => {
    if (from) restore(from)
    else resetFarm()
    unlockAll(!locked)
    random.mockImplementation(seeded(2))
    change()
    return keep(name, locked)
  }
  const tools = () => {
    farm.coins = 100_000
    for (let k = 0; k < 10; k++) for (const u of ['hen', 'cow', 'sheep'] as const) buy(u)
    for (const kind of TOOL_KINDS) buyLadder(`${kind}-tool`)
  }
  // every machine's queue collected and taken out, and plenty of everything in store
  const empty = build('every queue empty, plenty in store', played, () => {
    for (const id of MACHINE_IDS) Object.assign(farm.machines[id], { jobs: [], done: 0, progress: 0 })
    for (const id of Object.keys(farm.inv) as ProduceId[]) farm.inv[id] = Math.max(farm.inv[id], 10)
  })
  farms = [
    played,
    build('played, an hour on', played, () => tick(3600)),
    build('new', null, () => {}),
    build('new, an hour on', null, () => tick(3600)),
    build('the silo and the barn full', played, () => {
      tick(3600)
      leaveRoom(0)
    }),
    build('room for two in each', played, () => {
      tick(3600)
      leaveRoom(2)
    }),
    build('every tool, an hour on', played, () => {
      tools()
      tick(3600)
    }),
    build('every tool, the barn full', played, () => {
      tools()
      tick(3600)
      leaveRoom(0)
    }),
    build('every tool, just emptied', played, () => {
      tools()
      for (const kind of TOOL_KINDS) farm.producers[kind].stock.fill(0)
    }),
    build('everything just collected', played, () => {
      for (const id of PRODUCER_IDS) farm.producers[id].stock.fill(0)
    }),
    empty,
    // a job of each recipe in every machine, a moment into the first; nothing left in store to add
    build('every queue at work, nothing in store', empty, () => {
      for (const id of MACHINE_IDS) for (const r of MACHINES[id].recipes) addJob(id, r.id)
      tick(1.25)
      for (const id of Object.keys(farm.inv) as ProduceId[]) farm.inv[id] = 0
    }),
    build('nothing', null, () => {
      farm.coins = 0
      for (const id of Object.keys(farm.inv) as ProduceId[]) farm.inv[id] = 0
    }),
    build('new, locked', null, () => {}, true),
    build('played, locked, an hour on', played, () => tick(3600), true),
  ]
})
afterAll(() => {
  unlockAll(true)
  random.mockRestore()
  vi.useRealTimers()
})

type Kind = 'producer' | 'tool' | 'machine'
interface Offer {
  kind: Kind
  /** the thing it is about: the producer, the tool's herd, the machine */
  of: ProducerId | ToolKind | MachineId
  make: () => InteractableDef
}

/** Where an offer stands does not change what it does: the scene's places are not needed. */
const SPOT = { stand: { x: 0, y: 1, z: 0 }, aim: { x: 0, y: 1, z: 0 } }

/** The offers the scene puts on the button on the farm as it is now: each producer's (each animal's, each plant's
 *  standing) until its herd's tool is the farm's, then the tool's; each machine on the farm. */
function offersNow(): Offer[] {
  const out: Offer[] = []
  for (const id of PRODUCER_IDS) {
    if (toolOwned(id)) continue
    const n = Math.max(farm.producers[id].stock.length, PRODUCERS[id].place ? 1 : 0)
    for (let i = 0; i < n; i++) out.push({ kind: 'producer', of: id, make: () => producerOffer(id, i, SPOT) })
  }
  for (const kind of TOOL_KINDS) if (toolOwned(kind)) out.push({ kind: 'tool', of: kind, make: () => toolOffer(kind, SPOT) })
  for (const id of MACHINE_IDS) if (machineOwned(id)) out.push({ kind: 'machine', of: id, make: () => machineOffer(id) })
  return out
}

const iconOf = (def: InteractableDef): ActionIcon | undefined => (typeof def.icon === 'function' ? def.icon() : def.icon)
const labelOf = (def: InteractableDef) => (typeof def.label === 'function' ? def.label() : def.label)

/** What one press did, for the tally. */
type Outcome = 'off' | 'status' | 'took' | 'panel'

/** The quiet marks met on the way (the compass's pictures: `work-mill`). */
const started = new Set<string>()

/** Presses one offer on a fresh copy of the farm, as the button does; what broke the contract, in words. */
function press(f: Farm, k: number): { what: string; outcome: Outcome; problems: string[] } {
  restore(f)
  const offer = offersNow()[k]
  const def = offer.make()
  const label = labelOf(def)
  const icon = iconOf(def)
  const what = `${f.name}: ${def.id} ("${label}", ${icon?.verb ?? 'no verb'})`
  const problems: string[] = []
  const say = (p: string) => problems.push(`${what} ${p}`)
  if (!/\S/.test(label)) say('has no words')
  if (!icon) say('has no picture')
  // a machine's or a tool's panel: what its gear opens, and what a press may open
  const own = offer.kind === 'machine' ? { kind: 'machine', id: offer.of } : offer.kind === 'tool' ? { kind: 'tool', tool: offer.of } : null
  // its gear opens its own panel, whenever you look at it, and changes nothing
  const tag = def.tag?.()
  if (tag) {
    const was = JSON.stringify(farm)
    tag.open()
    if (tag.kind !== 'gear' || JSON.stringify(useHome.getState().panel) !== JSON.stringify(own)) say(`has a ${tag.kind} that opens ${JSON.stringify(useHome.getState().panel)}`)
    if (JSON.stringify(farm) !== was) say('has a gear that changes the farm')
    useHome.setState({ panel: null })
  }
  // what is missing is told on a status only, each as a picture with how many; how long, in whole seconds
  const needs = def.needs?.() ?? null
  if (needs?.length && icon?.verb !== 'wait') say('is an action and says what is missing')
  for (const n of needs ?? []) if (!(Number.isInteger(n.count) && n.count > 0)) say(`says ${n.count} ${n.item} are missing`)
  if (icon?.seconds !== undefined && !(Number.isInteger(icon.seconds) && icon.seconds >= 0)) say(`says ${icon.seconds} seconds`)
  const enabled = def.enabled?.() ?? true
  // what the compass points at is what a press here takes: an action, of the same good
  const ready = def.ready?.()
  if (ready && (!enabled || icon?.verb === 'wait')) say(`is on the compass (${ready.item}) but offers no action`)
  if (ready && icon?.item !== ready.item) say(`is on the compass with ${ready.item} but its prompt shows ${icon?.item}`)
  // and what it says could be started here (its quiet mark), a press here starts
  const idle = def.idle?.()
  if (idle && (!enabled || icon?.verb === 'wait')) say(`is on the compass (${idle.name}) but offers no action`)
  if (idle && ready) say('is on the compass both to take and to start')
  if (idle) started.add(idle.item)
  // the button never presses what is switched off
  if (!enabled) return { what, outcome: 'off', problems }
  const before = { farm: JSON.stringify(farm), coins: farm.coins, paid: farm.xp.paid, inv: { ...farm.inv } }
  def.run()
  const changed = JSON.stringify(farm) !== before.farm
  const panel: Panel | null = useHome.getState().panel
  // (a level its XP reached brought coins of its own: not what the press spent)
  const spent = before.coins - (farm.coins - levelPay(before.paid))
  if (spent > 0 && !((icon?.coins ?? 0) >= spent)) say(`spends ${spent} coins without its price on the prompt`)
  if (icon?.verb === 'wait') {
    if (changed) say('is a status and changes the farm')
    if (panel) say(`is a status and opens the ${panel.kind} panel`)
    return { what, outcome: 'status', problems }
  }
  if (!changed && !panel) say('is offered and does nothing')
  if (panel) {
    // a machine opens its own queue, a tool its own panel; nothing goes in or is taken on the button itself
    if (JSON.stringify(panel) !== JSON.stringify(own)) say(`opens ${JSON.stringify(panel)}`)
    if (changed) say('opens a panel and changes the farm too')
    if (offer.kind === 'machine' && icon?.verb !== 'make') say('opens its panel from a prompt that does not say make')
    return { what, outcome: 'panel', problems }
  }
  // took something: as many of the good as the prompt says (and of the others it lists), into the farm's stores
  if (icon?.item && icon.count !== undefined) {
    const got = (item: string) => farm.inv[item as ProduceId] - before.inv[item as ProduceId]
    if (got(icon.item) !== icon.count) say(`says ${icon.count} ${icon.item} and takes ${got(icon.item)}`)
    for (const a of icon.also ?? []) if (got(a.item) !== a.count) say(`says ${a.count} ${a.item} as well and takes ${got(a.item)}`)
  }
  return { what, outcome: 'took', problems }
}

/** Every offer on a farm pressed in turn, each on its own fresh copy of the farm. */
function sweep(f: Farm) {
  restore(f)
  const offers = offersNow()
  return offers.map((o, k) => ({ kind: o.kind, ...press(f, k) }))
}

describe('every offer on the farm’s button keeps the button’s contract', () => {
  it('on every farm: an action changes the farm or opens its own panel, a status changes nothing, no coins go without their price', () => {
    const tally: Record<Kind, Record<Outcome, number>> = {
      producer: { off: 0, status: 0, took: 0, panel: 0 },
      tool: { off: 0, status: 0, took: 0, panel: 0 },
      machine: { off: 0, status: 0, took: 0, panel: 0 },
    }
    const problems: string[] = []
    const pressedIds = new Set<string>()
    for (const f of farms) {
      for (const r of sweep(f)) {
        tally[r.kind][r.outcome]++
        problems.push(...r.problems)
        if (r.outcome === 'took' || r.outcome === 'panel') pressedIds.add(r.what.replace(/^[^:]*: /, '').replace(/ \(.*/, ''))
      }
    }
    expect(problems).toEqual([])
    // the sweep reached both sides of each: actions that take (or open), and statuses
    expect(tally.producer.took).toBeGreaterThan(10)
    expect(tally.producer.status).toBeGreaterThan(3)
    expect(tally.producer.off).toBeGreaterThan(0)
    expect(tally.tool.panel).toBeGreaterThan(2)
    expect(tally.tool.status).toBeGreaterThan(2)
    expect(tally.machine.took).toBeGreaterThan(3)
    expect(tally.machine.panel).toBeGreaterThan(3)
    expect(tally.machine.status).toBeGreaterThan(3)
    // and something of every kind was pressed somewhere: the tree, the nest and its coop, each herd and its tool, the
    // fruit plants, every machine
    const ids = ['farm-lemon-tree', 'farm-nest', 'farm-cow', 'farm-cow-0', 'farm-sheep', 'farm-sheep-0', 'farm-apple-tree-0', 'farm-raspberry-bush-0', ...MACHINE_IDS.map((m) => `farm-${m}`)]
    expect(ids.filter((id) => !pressedIds.has(id))).toEqual([])
    // every machine stood still somewhere with a job's ingredients in store, and said so to the compass
    expect(MACHINE_IDS.filter((id) => !started.has(`work-${id}`))).toEqual([])
  })

  it('a producer with no room takes nothing and says so: its building full, what waits there; off the compass', () => {
    restore(farmNamed('the silo and the barn full'))
    const waiting = offersNow()
      .filter((o) => o.kind === 'producer')
      .map((o) => o.make())
      .filter((d) => d.enabled!())
    expect(waiting.length).toBeGreaterThan(3)
    for (const def of waiting) {
      expect(iconOf(def), def.id).toMatchObject({ verb: 'wait', full: expect.stringMatching(/^(silo|barn)$/) })
      expect(labelOf(def), def.id).toMatch(/ full · /)
      expect(def.ready!(), def.id).toBeNull()
    }
  })

  it('a tool with nothing waiting says when the next comes, in whole seconds; with something, its press opens its panel and takes nothing', () => {
    restore(farmNamed('every tool, just emptied'))
    expect(TOOL_KINDS.filter((kind) => !toolOwned(kind))).toEqual([])
    for (const kind of TOOL_KINDS) {
      const def = toolOffer(kind, SPOT)
      const icon = iconOf(def)!
      expect(icon.verb, kind).toBe('wait')
      expect(Number.isInteger(icon.seconds) && icon.seconds! > 0, `${kind}: ${icon.seconds}`).toBe(true)
      expect(labelOf(def)).toMatch(/ · next /)
      // its gear opens its panel whenever you look at it
      def.tag!()!.open()
      expect(useHome.getState().panel).toEqual({ kind: 'tool', tool: kind })
      useHome.setState({ panel: null })
    }
    restore(farmNamed('every tool, an hour on'))
    expect(TOOL_KINDS.filter((kind) => !toolOwned(kind))).toEqual([])
    for (const kind of TOOL_KINDS) {
      const def = toolOffer(kind, SPOT)
      const good = PRODUCERS[kind].good
      const had = farm.inv[good]
      expect(iconOf(def)!.verb, kind).not.toBe('wait')
      def.run()
      expect(useHome.getState().panel).toEqual({ kind: 'tool', tool: kind })
      expect(farm.inv[good]).toBe(had)
      useHome.setState({ panel: null })
    }
  })

  it('with the levels’ locks on, a new farm has the loom alone on its button (the others are bought), and a machine not open yet says its level and does nothing', () => {
    restore(farmNamed('new, locked'))
    expect(
      offersNow()
        .filter((o) => o.kind === 'machine')
        .map((o) => o.of),
    ).toEqual(['loom'])
    // the others, were they on it: each a status with the level it opens at, a press that does nothing
    const locked = MACHINE_IDS.map((id) => machineOffer(id)).filter((d) => iconOf(d)?.locked !== undefined)
    expect(locked.map((d) => d.id)).toEqual(MACHINE_IDS.filter((id) => id !== 'loom').map((id) => `farm-${id}`))
    for (const def of locked) {
      expect(iconOf(def)!.verb).toBe('wait')
      expect(labelOf(def)).toMatch(/opens at level \d+$/)
      const before = JSON.stringify(farm)
      def.run()
      expect(JSON.stringify(farm)).toBe(before)
      expect(useHome.getState().panel).toBeNull()
    }
  })

  it('farms put together at random from those (fast-check, a fixed seed): the same contract', () => {
    restore(farmNamed('played'))
    const goods = Object.keys(farm.inv) as ProduceId[]
    const someFarm = fc.record({
      base: fc.constantFrom(...farms.map((f) => f.name)),
      coins: fc.constantFrom(0, 7, 60, 5000),
      room: fc.constantFrom(0, 1, 3, 50),
      wait: fc.constantFrom(0, 5, 61, 600),
      gone: fc.subarray(goods, { maxLength: 8 }),
    })
    fc.assert(
      fc.property(someFarm, (r) => {
        const base = farmNamed(r.base)
        restore(base)
        tick(r.wait)
        farm.coins = r.coins
        for (const g of r.gone) farm.inv[g] = 0
        leaveRoom(r.room)
        const problems = sweep(keep(JSON.stringify(r), base.locked)).flatMap((x) => x.problems)
        expect(problems).toEqual([])
      }),
      { seed: 20261130, numRuns: 40 },
    )
  })

  // Found by this contract and mended (src/farm/useMachine.ts, machineTakes): a machine with goods of two kinds done and
  // room in the barn for only some of them showed them all on its prompt ("Collect 2 bags of flour, 1 bag of sugar")
  // while a press took what fits. Its prompt now says what one press takes.
  it('a machine with goods of two kinds done and room for some says what one press takes', () => {
    const f = farmNamed('room for two in each')
    restore(f)
    const r = press(
      f,
      offersNow().findIndex((o) => o.of === 'mill'),
    )
    expect(r.outcome).toBe('took')
    expect(r.problems).toEqual([])
  })
})
