// The pace simulation: a new farm played by the good player of ./policy.ts (from level 25, ./planner.ts), with no screen — the farm's own `tick` at
// a fixed step, the game's own functions for every press, its dice and the buyers' on a fixed seed. Walking from one
// place to another takes time (as far as a player runs, round what stands in the way), and so does each press. What it
// keeps: the minute each level is reached, the coins as play goes on, what was bought and when, and every stretch with
// nothing useful to do. Events are off (they are under Vitest); the levels' locks are on, as in play (src/farm/unlocks.ts:
// what a level has not opened is not bought, planted or queued); the first steps run (src/farm/firstSteps.ts: their
// coins are paid as the player does them, and the daily gift waits for them); the daily gift is claimed as it opens
// and each level's gift boxes are opened as they are reached, as a player would. The farm shop's tools for the animals
// and the two remotes are for sale as in play (plans/animal-tools.md; `tools: false` plays without them, to compare).
// Run it under happy-dom (the farm keeps its save).

import { CONTRACTOR, ITEMS, LADDERS, LADDER_IDS, LEVELS, MACHINE_IDS, SELLABLE, TOOL_KINDS, fullHerd, toolLadder, type LadderId, type MachineId, type ProduceId, type ToolKind } from '../farm/data'
import type { LedgerDay } from '../farm/ledger'
import { priceOf } from '../farm/prices'
import { TIERS, type Tier } from '../lib/tier'
import {
  animals,
  farm,
  machineOwned,
  quietNeighbours,
  quietSteps,
  quietWilds,
  resetFarm,
  resetRewardCounts,
  rewardCounts,
  setDailyClock,
  setEventClock,
  setRandom,
  tick,
  unlockAll,
  wildsOpen,
} from '../farm/state'
import { levelOf } from '../farm/xp'
import { PLANS_FROM, nextMove, perSecond, planFrom, savingFor } from './planner'
import { TRIPS } from './trips'
import { onTheWay, planJam, planShop, planWilds, sellTools, type Spot, type Wish } from './policy'

/** The farm's clock moves on in steps this long (a buyer walks at most a quarter of a second a step). */
export const STEP = 0.25
/** How fast the player gets from one place to another (m/s: between a walk and a run), how much farther than the
 *  straight line the way round things is, the seconds a press takes (looking, pressing, a tap on its panel), and the
 *  seconds of each tap on an animal's tool's panel, once it is open (one good a tap, more with its ladder). */
export const WALK = { speed: 3, detour: 1.3, press: 2, tap: 0.3 } as const
/** A stretch with nothing useful to do longer than this is a gap (seconds). */
export const GAP = 120
/** The daily gift's calendar day: one fixed day (the simulation plays within it). */
const DAY = Date.UTC(2026, 0, 5, 12)

export interface Gap {
  /** seconds of play it began and ended */
  from: number
  to: number
  /** what was on its way as it began (./policy.ts onTheWay), and the move that ended it */
  waiting: string
  ended: string
}

export interface SimRun {
  seed: number
  /** played with everything open whatever the level (src/farm/unlocks.ts), not locked by it */
  open: boolean
  minutes: number
  /** the minute of play each level was reached (index: the level; level 1 at 0; none: not reached) */
  levelAt: (number | undefined)[]
  /** the coins earned (sales and orders: `stats.earned`) by the time each level was reached (index: the level) */
  earnedAt: (number | undefined)[]
  /** every `every` minutes: the coins, the level, the XP, and the rewards paid so far at each tier (every kind) */
  samples: { minute: number; coins: number; level: number; xp: number; rewards: Record<Tier, number> }[]
  gaps: Gap[]
  /** the longest stretch with nothing useful to do (seconds), and the minute it began */
  longest: { seconds: number; minute: number }
  /** what was bought (a bigger silo or barn too), the minute, and the farm's level then */
  bought: { minute: number; what: string; level: number }[]
  /** how many moves of each kind were made, and the XP and the coins they gave (or took) */
  moves: Record<string, { n: number; xp: number; coins: number }>
  /** played with the farm shop's tools and remotes for sale (as in play) */
  tools: boolean
  /** the minute each herd was full (every animal the shop sells) and each of its tool's steps was bought */
  herdFull: Partial<Record<ToolKind, number>>
  /** the minute of each step of the farm shop's ladders (the tools, their upgrades, the remotes): one a step */
  shop: Partial<Record<LadderId, number[]>>
  /** each level of the farm (index): the seconds played at it, the coins held over them (coin-seconds: their mean is
   *  what lay idle), and the most held at once */
  held: ({ seconds: number; coinSeconds: number; most: number } | undefined)[]
  /** the farm as each level was reached (index: the level; ./late.ts reads what each level brought between two) */
  marks: (Mark | undefined)[]
  /** with the old gates (`wilds`): what each trip made took (the way to the gate too) and brought, by its gate */
  trips: Record<string, Tally>
  /** and what each gate had on offer, looked at once a minute whether the player went or not (`n`: the minutes with
   *  something to go for, `better`: those when it would have paid more a second than staying) */
  offers: Record<string, Tally & { better: number }>
  /** what the coins were kept for as each level's minutes passed: how many of them for each kind of thing (`none`: with
   *  nothing left to buy) */
  saving: (Partial<Record<Wish | 'none', number>> | undefined)[]
}

/** How many times, the seconds they took in all, and what they brought (coins, and goods at their price). */
export interface Tally {
  n: number
  seconds: number
  worth: number
}

/** The farm's coins and all its stores hold, at the farm's own price (a building material at the contractor's): what a
 *  trip brought is the difference, so what the village takes counts for what it would fetch at home. */
const wealth = () => farm.coins + SELLABLE.reduce((s, g) => s + farm.inv[g] * priceOf(g), 0) + ITEMS.reduce((s, g) => s + farm.inv[g] * CONTRACTOR.buys, 0)

/** The farm's running totals at a moment of play: what a level brought is the difference between two of them. */
export interface Mark {
  /** the minute of play */
  minute: number
  coins: number
  /** the coins earned by sales and orders, and the XP */
  earned: number
  xp: number
  /** what was sold so far, by good and by where (the farm's sales book) */
  sold: LedgerDay['sold']
  /** how many of each good came in so far (a crop, an animal's, a machine's) */
  got: Partial<Record<ProduceId, number>>
  /** the seconds each machine worked so far, and which of them the farm has */
  worked: Record<MachineId, number>
  owned: MachineId[]
  /** the seconds the player spent on each kind of move (`idle`: with nothing useful to do), and the coins each gave */
  spent: Record<string, number>
  gave: Record<string, number>
}

/** The farm shop's ladders: each animal's tool and its two upgrades, and the two remotes. */
const SHOP_ROWS = LADDER_IDS.filter((id) => LADDERS[id].at === 'shop')

/** A small, fast generator of numbers in [0, 1) from a seed (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Plays a new farm for `minutes` of play (or, with `until`, until that level is reached and `minutes` have passed, at
 * most `most` minutes). Samples coins every `every` minutes. With `open`, everything is open whatever the level (the
 * farm before its locks: to compare); with `tools: false`, the farm shop sells no tools and no remotes (the farm
 * before them: to compare).
 */
export function simulate(opts: {
  minutes: number
  seed?: number
  until?: number
  most?: number
  every?: number
  open?: boolean
  tools?: boolean
  jam?: boolean
  shop?: boolean
  wilds?: boolean
  /** the level the player plans from (./planner.ts, PLANS_FROM unless given; Infinity: the list alone, to compare) */
  plans?: number
}): SimRun {
  const seed = opts.seed ?? 1
  const every = opts.every ?? 10
  const end = Math.max(opts.minutes, opts.most ?? 0) * 60
  const random = Math.random
  // the farm's dice (surprises, orders, looks) and the buyers' (what they ask, what they offer: Math.random)
  setRandom(seeded(seed))
  Math.random = seeded(seed * 7919 + 13)
  setEventClock(null)
  setDailyClock(() => DAY)
  unlockAll(opts.open ?? false)
  quietSteps(false)
  // the neighbours come and send orders, as in the game
  quietNeighbours(false)
  sellTools(opts.tools ?? true)
  planJam(opts.jam ?? false)
  planShop(opts.shop ?? false)
  // (with the wilds: the village asks by itself, as in the game)
  planWilds(opts.wilds ?? false)
  planFrom(opts.plans ?? null)
  quietWilds(!opts.wilds)
  try {
    resetFarm()
    resetRewardCounts()
    const run: SimRun = {
      seed,
      open: opts.open ?? false,
      minutes: 0,
      levelAt: [undefined, 0],
      earnedAt: [undefined, 0],
      samples: [],
      gaps: [],
      longest: { seconds: 0, minute: 0 },
      bought: [],
      moves: {},
      tools: opts.tools ?? true,
      herdFull: {},
      shop: {},
      held: [],
      marks: [],
      trips: {},
      offers: {},
      saving: [],
    }
    let t = 0
    const spent: Record<string, number> = {}
    const mark = (): Mark => ({
      minute: t / 60,
      coins: farm.coins,
      earned: farm.stats.earned,
      xp: farm.xp.points,
      sold: farm.ledger.days[0]?.sold ?? {},
      got: { ...farm.got },
      worked: Object.fromEntries(MACHINE_IDS.map((id) => [id, farm.machines[id].worked])) as Record<MachineId, number>,
      owned: MACHINE_IDS.filter(machineOwned),
      spent: { ...spent },
      gave: Object.fromEntries(Object.entries(run.moves).map(([k, m]) => [k, m.coins])),
    })
    // the player starts on the path among the first beds
    let at: Spot = { x: -1.2, z: 8 }
    let idle: { from: number; waiting: string } | null = null
    const tiers = () => {
      const counts = rewardCounts()
      return Object.fromEntries(TIERS.map((tier) => [tier, Object.values(counts).reduce((n, c) => n + c[tier], 0)])) as Record<Tier, number>
    }
    const sample = () => {
      while (t >= run.samples.length * every * 60) run.samples.push({ minute: run.samples.length * every, coins: farm.coins, level: levelOf(farm.xp.points), xp: farm.xp.points, rewards: tiers() })
    }
    // once a minute from the level the player plans from: what it saves for, and what waits behind the old gates
    let looked = 0
    const look = () => {
      if (t < looked) return
      looked = t + 60
      const level = levelOf(farm.xp.points)
      if (level < (opts.plans ?? PLANS_FROM)) return
      const kept = (run.saving[level] ??= {})
      const wish = savingFor()?.wish ?? 'none'
      kept[wish] = (kept[wish] ?? 0) + 1
      if (!opts.wilds || !wildsOpen()) return
      const rate = perSecond()
      for (const { name, gate, trip } of TRIPS) {
        const o = trip(rate)
        if (!o) continue
        const seconds = wayTo(gate) + o.seconds
        const all = (run.offers[name] ??= { n: 0, seconds: 0, worth: 0, better: 0 })
        all.n++
        all.seconds += seconds
        all.worth += o.worth
        if (o.worth >= rate * seconds) all.better++
      }
    }
    const wayTo = (spot: Spot) => (Math.hypot(spot.x - at.x, spot.z - at.z) * WALK.detour) / WALK.speed
    const advance = (seconds: number) => {
      for (let left = seconds; left > 1e-9; left -= STEP) {
        const dt = Math.min(STEP, left)
        tick(dt)
        t += dt
        // the coins that lay idle, by the farm's level
        const h = (run.held[levelOf(farm.xp.points)] ??= { seconds: 0, coinSeconds: 0, most: 0 })
        h.seconds += dt
        h.coinSeconds += farm.coins * dt
        h.most = Math.max(h.most, farm.coins)
        sample()
      }
    }
    /** A stretch with nothing to do is over (`ended`: the move that ended it). */
    const waited = (ended: string) => {
      if (!idle) return
      const seconds = t - idle.from
      if (seconds > run.longest.seconds) run.longest = { seconds, minute: idle.from / 60 }
      if (seconds > GAP) run.gaps.push({ ...idle, to: t, ended })
      idle = null
    }
    sample()
    const reached = () => {
      const level = levelOf(farm.xp.points)
      for (let l = 2; l <= Math.min(level, LEVELS.max); l++) {
        run.levelAt[l] ??= t / 60
        run.earnedAt[l] ??= farm.stats.earned
        run.marks[l] ??= mark()
      }
      // a herd full, a step of the farm shop's ladders bought
      for (const kind of TOOL_KINDS) if (animals(kind) >= fullHerd(kind)) run.herdFull[kind] ??= t / 60
      for (const id of SHOP_ROWS) {
        const steps = (run.shop[id] ??= [])
        while (steps.length < farm.ladders[id]) steps.push(t / 60)
      }
    }
    const done = () => t >= end || (opts.until !== undefined && t >= opts.minutes * 60 && levelOf(farm.xp.points) >= opts.until)
    while (!done()) {
      look()
      const move = nextMove(at, WALK)
      if (!move) {
        idle ??= { from: t, waiting: onTheWay() }
        advance(1)
        spent.idle = (spent.idle ?? 0) + 1
        continue
      }
      waited(move.what)
      const xp = farm.xp.points
      const coins = farm.coins
      const trip = opts.wilds && TRIPS.some((x) => x.name === move.rule)
      const before = trip ? wealth() : 0
      move.run()
      const m = (run.moves[move.rule] ??= { n: 0, xp: 0, coins: 0 })
      m.n++
      m.xp += farm.xp.points - xp
      m.coins += farm.coins - coins
      if (move.rule === 'buy' || move.rule === 'buy machine' || move.rule === 'storage') run.bought.push({ minute: t / 60, what: move.what, level: levelOf(xp) })
      reached()
      // it is done as it is chosen, and then the time it took passes: the way there from the last move, the press (an
      // animal's tool: the press opens its panel), and each tap on that panel
      const walk = move.at ? wayTo(move.at) : 0
      if (move.at) at = move.at
      const took = walk + WALK.press + (move.taps?.() ?? 0) * WALK.tap
      spent[move.rule] = (spent[move.rule] ?? 0) + took
      if (trip) {
        const all = (run.trips[move.rule] ??= { n: 0, seconds: 0, worth: 0 })
        all.n++
        all.seconds += took
        all.worth += wealth() - before
      }
      advance(took)
      reached()
    }
    waited('(the end)')
    run.minutes = t / 60
    return run
  } finally {
    Math.random = random
    setRandom(null)
    setDailyClock(null)
    // (everything open again, the steps quiet, the tools for sale: the tests' default)
    unlockAll(true)
    quietSteps(true)
    quietNeighbours(true)
    sellTools(true)
    planJam(false)
    planShop(false)
    planWilds(false)
    planFrom(null)
    quietWilds(true)
  }
}

/** Coins a minute of play over a span of levels (from the first to the second reached), these runs' together. */
export function incomeOver(runs: readonly SimRun[], [from, to]: readonly number[]): number {
  let coins = 0
  let minutes = 0
  for (const r of runs) {
    if (r.levelAt[to] === undefined || r.levelAt[from] === undefined) continue
    coins += r.earnedAt[to]! - r.earnedAt[from]!
    minutes += r.levelAt[to]! - r.levelAt[from]!
  }
  return minutes > 0 ? coins / minutes : 0
}

/** The minute a tool was bought (none: not in the run), and the minutes since its herd was full. */
export function toolBoughtAt(run: SimRun, kind: ToolKind): { at?: number; after?: number } {
  const at = run.shop[toolLadder(kind, 'tool')]?.[0]
  const full = run.herdFull[kind]
  return { at, after: at !== undefined && full !== undefined ? at - full : undefined }
}
