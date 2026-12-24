// @vitest-environment happy-dom
import fc from 'fast-check'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { PIECE_TYPES } from '../home/catalogue'
import { endsWithin } from '../lib/endsWithin'
import { LEVELS, MACHINES, MACHINE_IDS, NAMES, PRODUCER_IDS } from './data'
import { PARCEL_IDS, PLACE_IDS } from './layout'
import { FIRST_STEP, levelProgress, xpAt } from './xp'
import { BOX_COUNT, PER_LEVEL, boxAt } from './gifts'
import { garmentsAt } from './outfit'
import { NEIGHBOUR_IDS, personLook } from '../data/people'
import { CHAPTER_IDS } from './people/chapters'
import {
  buyPaint,
  claimDaily,
  driveTo,
  endRun,
  farm,
  findInRun,
  finishRace,
  giftsWaiting,
  openChest,
  pickWild,
  plantWild,
  quietSpecial,
  quietWilds,
  saveState,
  sawLandmark,
  startRun,
  takeFind,
  tellCharm,
  tick,
} from './state'
import { farmProblems, json, placeProblems, produceIds } from './rules.check'
import { GLADES, OLD_SAVE, OLD_SAVE_2, WILD_CELLS, playedSave, richSave, savedNow, seeded, startFrom } from './testSaves'
import { forageAt, LANDMARKS } from '../wilds/places'
import { sightAt } from '../wilds/sights'

// The farm's save against anything (fast-check): one value of a real save, anywhere in it, turned into anything at all
// (a hand-edited save, a file from somewhere else). Loaded the way the game starts, the farm must load, play on, keep
// every rule a farm keeps, and keep every other part of the save as it was. Seeded: the same saves every run; `FC_RUNS=5000 npx vitest run
// save.property` tries more, `FC_SEED=7` others; a failure prints its seed and the smallest save that breaks.

const RUNS = Number(process.env.FC_RUNS) || 200
const SEED = Number(process.env.FC_SEED) || 20261130
/** Long enough for any load (a few milliseconds), short enough that a loop that never ends fails the test instead. */
const LIMIT = 1500
const NOW = Date.UTC(2026, 10, 10, 12)

type Key = string | number
type Save = Record<string, unknown>
interface Base {
  name: string
  save: Save
  /** saved by the code before the tables: its producers and machines are in fields of their own (OLD_PARTS) */
  old: boolean
  /** what it loads to, part by part (`parts`) */
  parts: Map<string, unknown>
}

// ───────────────────────────── what a value can be turned into ─────────────────────────────

/** fast-check's dangerous strings (names every object has, and a few more: SlicesForStringBuilder.ts in fast-check). */
const FAST_CHECK_STRINGS = '__defineGetter__ __defineSetter__ __lookupGetter__ __lookupSetter__ __proto__ constructor hasOwnProperty isPrototypeOf propertyIsEnumerable'
  .concat(' toLocaleString toString valueOf apply arguments bind call caller length name prototype key ref')
  .split(' ')
/** Text that reads as something else. */
const ODD_TEXT = ['', ' ', '0', '-0', '1e999', 'NaN', 'Infinity', 'null', 'undefined', 'true', '[]', '{}', '\u0000', '\ud800', '#zzzzzz', '#FFFFFF', 'x'.repeat(2000)]
/** Strings that break code which looks a name up: those above, and every name the game has, each wrong in most places. */
const STRINGS = [...FAST_CHECK_STRINGS, ...ODD_TEXT, ...produceIds, ...PIECE_TYPES, ...MACHINE_IDS, ...MACHINE_IDS.flatMap((id) => MACHINES[id].recipes.map((r) => r.id))]
STRINGS.push(...PRODUCER_IDS, ...PLACE_IDS, ...PARCEL_IDS, ...NAMES)
// (the neighbours, the story's chapters, a letter's id)
STRINGS.push(...NEIGHBOUR_IDS, ...CHAPTER_IDS, 'chapter:bread', 'heart:baker:1')
/** Numbers that break arithmetic: -0, fractions, past 2^53 (one more is the same number), ±1e308 and beyond. */
const NUMBERS = [0, -0, 1, -1, 0.5, -0.5, 2.6, 1e-300, Number.MIN_VALUE, 2 ** 31, Number.MAX_SAFE_INTEGER, 2 ** 53, 2 ** 53 + 2, 1e15, 1e16, 1e20, -1e20]
NUMBERS.push(1e300, 1e308, -1e308, Number.MAX_VALUE, -Number.MAX_VALUE, Infinity, -Infinity, NaN)

const someString = fc.oneof(fc.constantFrom(...STRINGS), fc.string())
/** Anything at all in place of one value (`original`, the value that was there: a number's place gets more of the odd
 *  numbers, a string's more of the odd strings). */
const anything = (original: unknown) =>
  fc.oneof(
    { weight: 4, arbitrary: fc.anything({ maxDepth: 3, maxKeys: 5, key: someString, withNullPrototype: true }) },
    { weight: typeof original === 'number' ? 8 : 3, arbitrary: fc.constantFrom(...NUMBERS) },
    { weight: typeof original === 'string' ? 8 : 3, arbitrary: fc.constantFrom(...STRINGS) },
    // left out of the save
    { weight: 1, arbitrary: fc.constant(undefined) },
    // a long list of odd things (kept small: forty at most)
    { weight: 1, arbitrary: fc.array(fc.oneof(fc.constantFrom(...NUMBERS), fc.anything({ maxDepth: 1 })), { maxLength: 40 }) },
    // a list grown long with its own items (forty buyers, beds, pieces, counts…)
    ...(Array.isArray(original) && original.length
      ? [{ weight: 2, arbitrary: fc.array(fc.constantFrom(...original), { minLength: original.length + 1, maxLength: Math.max(40, original.length + 1) }) }]
      : []),
  )

/** JSON text as a hand-edited save can hold it: -0 stays -0 and ±Infinity is written ±1e999 (JSON.parse reads it as
 *  Infinity); NaN, which JSON cannot hold, becomes null. */
function toJson(v: unknown): string {
  const special = (x: unknown) => typeof x === 'number' && (Object.is(x, -0) || x === Infinity || x === -Infinity)
  const mark = (x: number) => `\u0000${Object.is(x, -0) ? '-0' : x > 0 ? '1e999' : '-1e999'}\u0000`
  return JSON.stringify(v, (_k, x: unknown) => (special(x) ? mark(x as number) : x)).replace(/"\\u0000(-0|1e999|-1e999)\\u0000"/g, '$1')
}

/** Every place in a save: the path to each value, list and object in it (keys and indices). */
function paths(v: unknown, at: Key[] = []): Key[][] {
  const here = at.length ? [at] : []
  if (!v || typeof v !== 'object') return here
  return [...here, ...Object.entries(v).flatMap(([k, x]) => paths(x, [...at, Array.isArray(v) ? Number(k) : k]))]
}
const get = (v: unknown, path: Key[]) => path.reduce<unknown>((o, k) => (o as Record<Key, unknown>)[k], v)
/** A copy of a save with one value put in (undefined: the field left out). */
function put(save: Save, path: Key[], value: unknown): unknown {
  const copy = structuredClone(save)
  ;(get(copy, path.slice(0, -1)) as Record<Key, unknown>)[path[path.length - 1]] = value
  return copy
}

// ───────────────────────────── the parts of a save ─────────────────────────────

/** A save cut into the parts a value belongs to, each named by its path: each good, bed, stat and machine, each
 *  producer's animals, counts and clocks; the layout, the furniture, storage and the line each as one. */
function partsOf(v: unknown, at = ''): [string, unknown][] {
  const split = /^(|inv|beds|producers|producers\.\w+|machines|expansions|stats|home|wilds)$/.test(at)
  if (!split || !v || typeof v !== 'object') return [[at, v]]
  return Object.entries(v).flatMap(([k, x]) => partsOf(x, at ? `${at}.${k}` : k))
}

/** Where a save from before the tables kept its producers and machines (src/farm/state.ts, OLD_PRODUCERS). */
const OLD_PARTS: Record<string, string> = {
  lemons: 'producers.tree.stock',
  lemonTimer: 'producers.tree.timer',
  hens: 'producers.hens.animals',
  eggs: 'producers.hens.stock',
  eggTimer: 'producers.hens.timer',
  cows: 'producers.cows.animals',
  milk: 'producers.cows.stock',
  milkTimer: 'producers.cows.timer',
  sheep: 'producers.sheep.animals',
  wool: 'producers.sheep.stock',
  woolTimer: 'producers.sheep.timer',
  mill: 'machines.mill',
  loom: 'machines.loom',
  oven: 'machines.oven',
}

/**
 * What one part of a save decides about others as the game reads it: the only other parts allowed to change with it.
 *  - the land bought for beds (expansions) → the beds: a bed on land not bought is not there
 *  - a producer's animals → its counts and clocks: one of each for every cow and every sheep
 *  - the places in the line (queueLevel) → the line: as many buyers are kept
 *  - how busy the lane is (paceLevel) → the countdown to the next buyer: never longer than the time between two
 *  - that countdown → the line: a buyer due as the farm loads joins it, and the countdown starts again
 *  - the time it was saved → all that grows while away (the beds, the producers, the machines) and the buyers who came
 *  - the furniture → storage (a piece that does not fit is put away) and the number for new pieces (past every id's)
 *  - the house's shell (its doorways, windows, paint and floors) → the furniture as above (a piece where a doorway was
 *    closed is put away; a save with no shell, from before it, gets the things on the walls and the standing lamp)
 *  - the layout is one part: a field not bought sends the places on it home, and one place sent home can send all home;
 *    the west meadow bought or not moves the tractor's gate, and so how long its trip is (dispatch); the fruit trees and
 *    bushes standing on it are their producers' plants (each kind's producer: its counts and clocks)
 *  - the beds (built or not) → the layout: a bed not built stands where it was staked out
 *  - the office's upgrades → the order board: as many places, and no wait longer than the office's
 *  - the time it was saved also → the orders on their way (they come in) and the tractor's trip (it goes on); the
 *    shop's visits (its shelves, its till, the countdown), the day's clock and the contractor's new day; the treasure
 *    chests on their way, and what goes on behind the old gates
 *  - the time it was saved also → the sales book: what the shop sold while away
 *  - and the wild country's bag, put away while you were gone: its goods (testSaves' rich farm: three) in the stores
 *  - the ladders → the market (how many places are open, the longest wait for a visit) and the contractor (how many
 *    pieces a day); the market (whether the shop is yours) → the ladders (the shop's own are 0 until it is); the
 *    animals' tools among the ladders → their herds' counts and clocks (a nest a hen with the coop; each up to the
 *    tool's most), and their skins (a tool not the farm's owns its own only, and wears it)
 *  - days played → the farm's year: its first spring begun no later than today, no arrival shown ahead of its season
 */
function alsoChanges(part: string): RegExp | null {
  if (part.startsWith('expansions')) return /^beds\.|^layout$/
  // a bed not built stands where it was staked out (only a built one moves)
  if (part.startsWith('beds.')) return /^layout$/
  if (part === 'office') return /^orders$/
  // the fruit trees and bushes standing are their producers' plants (one count and clock each)
  if (part === 'layout') return /^dispatch$|^producers\.([a-z]+-(tree|bush)|beehive)(\.|$)/
  const herd = /^producers\.(\w+)\.animals$/.exec(part)
  if (herd) return new RegExp(`^producers\\.${herd[1]}\\.(stock|timer)$`)
  if (part === 'queueLevel' || part === 'nextVisitorIn') return /^queue$/
  if (part === 'paceLevel') return /^nextVisitorIn$/
  if (part === 'time')
    return /^(beds|producers|machines)\.|^nextVisitorIn$|^queue$|^orders$|^dispatch$|^(market|contractor|day|ledger|special|chests)$|^wilds\.(spots|picked|taken|houses|desert)$|^wilds\.bag$|^made$|^inv\.(raspberry|mushroom|plank)$/
  if (part === 'home.pieces') return /^home\.(stored|next)$/
  if (part === 'home.shell' || part.startsWith('home.shell.')) return /^home\.(pieces|stored|next)$/
  // the farm's year is read against its days played (src/farm/season.ts, sanitizeSeason), and its season road against
  // the season now (src/farm/seasonRoad.ts)
  if (part === 'played' || part.startsWith('played.')) return /^season(Road)?$/
  if (part === 'season' || part.startsWith('season.')) return /^seasonRoad$/
  // who is met is the story's (src/farm/people/story.ts): only they keep a friendship, send an order or stand in line
  // as themselves; and the chapter on has its request on the board
  if (part === 'story' || part.startsWith('story.')) return /^(friends|requests|orders|queue)$/
  // you are in the house only while it is yours (src/farm/state.ts, load)
  if (part === 'apartment' || part.startsWith('apartment.')) return /^place$/
  // the ladders decide how many places the shop has and how often shoppers come, how many pieces the contractor brings
  // and how many treasure chests the farm holds; how much the bag of the wilds holds, and which of the village's houses
  // ask and for how long; the animals' tools among them, how a herd's counts and clocks are kept
  // and how much each holds
  if (part === 'ladders' || part.startsWith('ladders.')) return /^(market|contractor|skins|chests)(\.|$)|^wilds\.(bag|houses)$|^producers\.(hens|cows|sheep)\.(stock|timer)$/
  // the shop's own ladders count only once the shop is yours (src/farm/market.ts, clampLevels)
  if (part === 'market' || part.startsWith('market.')) return /^ladders(\.|$)/
  // the level decides which garments the wardrobe has, so what can be worn (src/farm/outfit.ts), and the boxes it
  // reached on the levels' bars, so which can be open (src/farm/gifts.ts); a level reached and not paid (a farm from
  // when its coins waited for a Claim) is paid as the farm loads (src/farm/state.ts, load)
  if (part === 'xp' || part.startsWith('xp.')) return /^(outfit|gifts|coins)(\.|$)/
  // a page of the album is done only with its garment in the wardrobe (src/farm/album.ts, sanitizeAlbum)
  if (part === 'outfit' || part.startsWith('outfit.')) return /^album$/
  return null
}

/** The parts a value at `path` belongs to, and those it decides about. */
function free(base: Base, path: Key[], names: string[]): (name: string) => boolean {
  const at = base.old && OLD_PARTS[path[0]] ? OLD_PARTS[path[0]] : path.join('.')
  const touched = names.filter((n) => n === at || n.startsWith(`${at}.`) || at.startsWith(`${n}.`))
  const coupled = touched.map(alsoChanges).filter((r): r is RegExp => !!r)
  // a farm from before the goals starts each where its counts are: they follow the stats and what it has got
  if (base.old && /^(stats|got)(\.|$)/.test(at)) coupled.push(/^goals(\.|$)/)
  // and its XP starts from what it did (src/farm/xp.ts, seedXp), and so what the wardrobe has
  if (base.old && /^stats(\.|$)/.test(at)) coupled.push(/^(xp|outfit|gifts)(\.|$)/)
  // and a farm from before machines were bought owns each its level had opened (src/farm/state/save.ts, boughtAsSaved)
  if (base.old && /^(stats|xp)(\.|$)/.test(at)) coupled.push(/^machines\./)
  // and its days played start from its daily gift's streak and the day it last claimed one
  if (base.old && /^daily(\.|$)/.test(at)) coupled.push(/^played$/)
  // and so its year (src/farm/season.ts: read against its days played), and its season road
  if (base.old && /^daily(\.|$)/.test(at)) coupled.push(/^season(Road)?$/)
  return (n) => touched.includes(n) || coupled.some((r) => r.test(n))
}

// ───────────────────────────── the properties ─────────────────────────────

let bases: Base[] = []
const baseNamed = (name: string) => bases.find((b) => b.name === name)!
const random = vi.spyOn(Math, 'random')

/** A save without the special order's key: the page's own, a new one each load (it alone is written into the save). */
function keyless(save: Save): Save {
  const { order, ...special } = save.special as { order: Save | null }
  if (order) delete order.id
  return { ...save, special: { ...special, order } }
}

/** Loads a save's text the way the game starts: what it loads to, part by part. */
function loadedParts(text: string): Map<string, unknown> {
  random.mockImplementation(seeded(1))
  const ended = endsWithin(LIMIT, () => startFrom(text))
  expect(ended, 'it loads').toBe(true)
  return new Map(partsOf(keyless(savedNow())))
}

/** One value of a save put in, loaded, played on: every rule kept, every other part as the save had it. */
function check(name: string, path: Key[], value: unknown) {
  const base = baseNamed(name)
  const save = toJson(put(base.save, path, value))
  const parts = loadedParts(save)
  // a newer game's is held, never loaded nor written over (src/farm/state/save.ts, SAVE_SHAPE): its text as it was
  if (path[0] === 'v' && saveState().held) {
    expect(savedNow()).toEqual(JSON.parse(save))
    return
  }
  expect(farmProblems(), 'as loaded').toEqual([])
  // where things stand is checked again where it differs from the save as it was (which keeps the rules: the first test)
  if (['layout', 'home.pieces', 'home.stored', 'home.next', 'home.shell'].some((n) => json(parts.get(n)) !== json(base.parts.get(n)))) expect(placeProblems(), 'as loaded').toEqual([])
  const names = [...new Set([...base.parts.keys(), ...parts.keys()])]
  const mayChange = free(base, path, names)
  const changed = names.filter((n) => !mayChange(n) && json(parts.get(n)) !== json(base.parts.get(n)))
  expect(changed, 'other parts changed').toEqual([])
  // a frame, and the longest step the game takes (an hour: src/farm/Garden.tsx)
  const played = endsWithin(LIMIT, () => {
    tick(1)
    tick(3600)
  })
  expect(played, 'it plays on').toBe(true)
  expect(farmProblems(), 'played on').toEqual([])
  // the day's gift, whatever the save said: once today at most
  claimDaily()
  expect(claimDaily(), 'the daily gift twice in a day').toBeNull()
  expect(farmProblems(), 'the daily gift claimed').toEqual([])
}

/** The played farm with its neighbours (src/farm/people): two chapters done and the third on, its request half in;
 *  three met, with their friendships; letters waiting and read; the baker in line, and an order from the teacher. */
function neighboursSave(save: Save): Save {
  const board = save.orders as Save[]
  const k = board.findIndex((o) => 'lines' in o)
  const queue = save.queue as Save[]
  return {
    ...save,
    story: { done: ['bread', 'class'], on: 'scarves', sent: false },
    friends: { baker: { points: 9, told: 2 }, teacher: { points: 3, told: 1 }, knitter: { points: 0, told: 0 } },
    mail: {
      waiting: [
        { id: 'heart:baker:2', from: 'baker', prize: { item: 'log', n: 3 } },
        { id: 'chapter:scarves', from: 'knitter' },
      ],
      read: [
        { id: 'thanks:class', from: 'teacher', prize: { decor: 'flowers' } },
        { id: 'chapter:bread', from: 'baker' },
      ],
    },
    requests: [
      {
        lines: [
          { good: 'wool', want: 4, have: 1 },
          { good: 'cloth', want: 2, have: 0 },
        ],
        coins: 40,
        surprise: false,
        from: 'knitter',
        chapter: 'scarves',
      },
    ],
    orders: board.map((o, i) => (i === k ? { ...o, from: 'teacher' } : o)),
    queue: [{ ...queue[0], who: 'baker', name: 'Moshe', look: personLook('baker') }, ...queue.slice(1)],
  }
}

/** The random player's farm (richSave) a little later, with something in every part that came after the played one: two
 *  chests standing, one opened and one on its way; two glades, one ripe; things picked and found in the wild country,
 *  the bag partly full; two houses of the village asking; a race won, a paint bought, a landmark seen, the caravan
 *  resting after a challenge won; the special order loaded. */
function richerSave(): Save {
  random.mockImplementation(seeded(3))
  startFrom({ ...richSave(), time: NOW })
  farm.xp = { points: xpAt(30), paid: 30 }
  farm.coins = 50_000
  finishRace(70_000)
  buyPaint('mint')
  tellCharm()
  tick(10)
  openChest(farm.chests.at[0])
  driveTo('wilds')
  plantWild(GLADES[1], 'corn')
  for (const at of WILD_CELLS.filter((c) => forageAt(c)).slice(0, 2)) pickWild(at)
  for (const at of WILD_CELLS.filter((c) => sightAt(c)).slice(0, 2)) takeFind(at)
  sawLandmark(LANDMARKS[0])
  startRun()
  for (let k = 0; k < 7; k++) findInRun(k)
  endRun()
  // (saved out there, it opens on the farm with the bag as it was)
  return { ...keyless(savedNow()), place: 'farm' }
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  // (the special orders come and the village asks by itself, as in play)
  quietSpecial(false)
  quietWilds(false)
  const saves: [string, Save, boolean][] = [
    ['played', playedSave(), false],
    ['old', OLD_SAVE, true],
    ['old 2', OLD_SAVE_2, true],
    ['neighbours', neighboursSave(playedSave()), false],
    ['rich', richerSave(), false],
  ]
  // saved just now: nothing grows on while away (unless the time is what changed)
  bases = saves.map(([name, save, old]) => ({ name, save: { ...save, time: NOW }, old, parts: new Map() }))
  for (const b of bases) b.parts = loadedParts(toJson(b.save))
})
afterAll(() => {
  quietSpecial(true)
  quietWilds(true)
  random.mockRestore()
  vi.useRealTimers()
})

/** Time for a property's runs (a run takes about 10 ms). */
// (about 0.1 s a run alone; a busy runner, or Node's coverage over every file at once (CI's coverage job, where a
// property timed out at 22 s on 02.12), several times that: a save that never ends loading is caught by each run's own
// limit, this only bounds the whole)
const TIME = 60_000 + RUNS * 300

describe('a save with one value turned into anything (fast-check)', () => {
  it("the values it once found: a meadow's beds saved as bought without their meadow; days played lost to a bad value", () => {
    check('played', ['expansions', 'far'], -1e308)
    check('played', ['expansions', 'far'], true)
    check('played', ['played', 'days'], [])
  })

  it('the value it once found: a bedroom window saved where the wall screen hangs', () => {
    check('played', ['home', 'shell', 'openings', 'win-bedroom-east', 'centre'], 2.6)
  })

  it('the values it once found: a save from the first moments of the clock, its shop selling while away', () => {
    check('played', ['time'], 1)
    check('played', ['time'], -5e-324)
    // (and a bag from the wild country, put away meanwhile)
    check('rich', ['time'], 2.6)
  })

  // (the layout decides about the hive's producer as about a tree's: the check's own list of couples had only the name)
  it('the value it once found: a decoration saved as a beehive, whose producer then has its counts', () => {
    check('played', ['layout', 'decor', 1, 'kind'], 'beehive')
  })

  it('the value it once found: a save of a newer game, held as it is', () => {
    check('played', ['v'], 1e308)
    check('rich', ['v'], Number.MAX_SAFE_INTEGER)
  })

  it('the value it once found: no chest opened yet, and one just emptied', () => {
    check('rich', ['chests', 'opened'], 0)
  })

  it('as saved, each loads as it is and keeps every rule', () => {
    for (const b of bases) {
      loadedParts(toJson(b.save))
      expect([...farmProblems(), ...placeProblems()], b.name).toEqual([])
    }
    for (const b of [bases[0], baseNamed('rich')]) expect(Object.fromEntries(b.parts), b.name).toEqual(Object.fromEntries(partsOf(b.save)))
  })

  it(
    'anything, anywhere: it loads, plays on, keeps the rules and every other part of the save',
    () => {
      const corruption = fc.constantFrom(...bases.map((b) => b.name)).chain((base) => {
        const save = baseNamed(base).save
        return fc.constantFrom(...paths(save)).chain((path) => fc.record({ base: fc.constant(base), path: fc.constant(path), value: anything(get(save, path)) }))
      })
      fc.assert(
        fc.property(corruption, ({ base, path, value }) => check(base, path, value)),
        { numRuns: RUNS, seed: SEED },
      )
    },
    TIME,
  )

  it(
    'a dangerous string wherever the save holds a string (an id, a kind, a name, a colour)',
    () => {
      const where = bases.flatMap((b) =>
        paths(b.save)
          .filter((path) => typeof get(b.save, path) === 'string')
          .map((path) => ({ base: b.name, path })),
      )
      fc.assert(
        fc.property(fc.constantFrom(...where), someString, ({ base, path }, value) => check(base, path, value)),
        // half as many: the first property puts these strings in too
        { numRuns: Math.ceil(RUNS / 2), seed: SEED },
      )
    },
    TIME,
  )

  it(
    'a save from before the curve was marked (its XP on the first one): the same level and share, what was paid, the boxes opened and the clothes kept',
    () => {
      const base = baseNamed('played').save
      /** The first curve (LEVELS.step 15), worked out here: where level L began, and the level of some points. */
      const firstAt = (level: number) => (FIRST_STEP * level * (level - 1)) / 2
      const firstLevel = (p: number) => {
        let level = 1
        while (level < LEVELS.max && firstAt(level + 1) <= p) level++
        return level
      }
      fc.assert(
        fc.property(fc.integer({ min: 0, max: firstAt(LEVELS.max) + 10_000 }), (points) => {
          const level = firstLevel(points)
          const top = level >= LEVELS.max
          const into = points - firstAt(level)
          const need = firstAt(level + 1) - firstAt(level)
          // every box it had reached opened, its level's garment (or the last before it) worn
          const open = top ? BOX_COUNT : boxAt(level, 0) + Math.min(PER_LEVEL - 1, Math.floor((PER_LEVEL * into) / need))
          const shirt = garmentsAt(level)
            .filter((g) => g.slot === 'shirt')
            .pop()!.id
          const outfit = { ...(base.outfit as object), shirt, seen: level }
          const save = { ...base, xp: { points, paid: level }, gifts: { open, also: [], gave: [], came: [], seen: level }, outfit }
          loadedParts(toJson(save))
          expect(farmProblems(), 'as loaded').toEqual([])
          const now = levelProgress(farm.xp.points)
          expect(now.level).toBe(level)
          if (!top) expect(now.into / now.need).toBeGreaterThanOrEqual(into / need)
          expect([farm.xp.paid, farm.coins, farm.gifts.open, giftsWaiting(), farm.outfit]).toEqual([level, base.coins, open, [], outfit])
        }),
        { numRuns: Math.ceil(RUNS / 4), seed: SEED },
      )
    },
    TIME,
  )
})
