import { amount, cycle, field, int, isObject, list, MOST, num, seconds } from '../../lib/saved'
import { useHome } from '../../store'
import {
  arrivalEvery,
  BEDS,
  cropById,
  CROPS,
  EXPANSIONS,
  EXPANSION_IDS,
  MACHINE_IDS,
  MACHINES,
  NAMES,
  orderSlots,
  orderWait,
  PACE_LEVELS,
  PRODUCE,
  PRODUCER_IDS,
  PRODUCERS,
  QUEUE_LEVELS,
  queuePlaces,
  SLOT_LEVELS,
  START_COINS,
  STORE_IDS,
  TRACTOR,
  VISITOR,
  WAIT_LEVELS,
  type CropId,
  type Expansion,
  type MachineId,
  type ProduceId,
  type ProducerId,
} from '../data'
import { CURVE, levelOf, sanitizeXp, savedOnToday, seedXp, unpaidCoins } from '../xp'
import { giftsFor, sanitizeGifts } from '../gifts'
import { dailyFresh, sanitizeDaily } from '../daily'
import { freshPlayed, sanitizePlayed } from '../calendar'
import { machineLevel, QUEUE } from '../machineView'
import { freshMachine, jobSeconds, jobThen, recipeOf, type MachineState } from '../machines'
import { freshEvents, sanitizeEvents } from '../events'
import { freshLedger, sanitizeLedger } from '../ledger'
import { keyFor, SLOT_KEY } from '../../lib/saveKeys'
import { DEFAULT_OUTFIT, sanitizeOutfit } from '../outfit'
import { freshAlbum, sanitizeAlbum } from '../album'
import { clampLevels, freshMarket, sanitizeMarket } from '../market'
import { offersPerDay, sanitizeContractor } from '../contractor'
import { sanitizeLook } from '../../models/look'
import { orderKey, orderPay, type Order, type OrderLine, type OrderSlot } from '../orders'
import { GOAL_IDS, GOALS, MOST_STEPS, startStep, type GoalId } from '../goals'
import { tripSeconds } from '../tractorRoute'
import { PARCELS, PARCEL_IDS, defaultLayout, sanitizeLayout } from '../layout'
import { sanitizeSteps, stepsFresh } from '../firstSteps'
import { machineOpensAt } from '../unlocks'
import { mostAt, ownsEach, type Steps } from '../tools'
import { freshSkins, sanitizeSkins } from '../skins'
import { defaultHome, sanitizeHome } from '../../home/layout'
import { isNeighbour, personById, personLook, type NeighbourId } from '../../data/people'
import { sanitizeFriends } from '../people/friends'
import { freshMail, sanitizeMail } from '../people/mail'
import { freshStory, metOf, sanitizeStory } from '../people/story'
import { asLook, bump, calendarDay, farm, isSellable, news, placesAway, saveNow, type FarmData, type Look, type ProducerState } from './core'
import { fullWater } from './beds'
import { stocksFor } from './producers'
import { fitPlants } from './decor'
import { MOST_OFFER, newVisitor, standInLine } from './buyers'
import { firstBoard, gateX, MOST_CRATES, starterOrderIn } from './orders'
import { dayClock } from './day'
import { forgetWalkers } from './market'
import { savedRequests } from './neighbours'
import { takePassed } from './steps'
import { cameBack, forgetAway } from './away'
import { savedSeason, seasonFresh } from './season'
import { roadFresh, savedSeasonRoad } from './seasonRoad'
import { charmFresh, savedCharm } from './charm'
import { carFresh, savedCar } from './car'
import { chestsFresh, savedChests } from './chests'
import { cornerFresh, savedCorner } from './corner'
import { raceFresh, savedRace, savedSpecial, specialFresh } from './special'
import { freshWilds, sanitizeWilds } from '../wilds'
import { endRun } from './wilds'

// The save: a new farm, reading a saved one safely (a hand-edited or old save can never break the game), writing it,
// the three slots, and a slot as a file to keep or load.
//
// No farm is ever wiped by its own save, nor by a second tab (update-v1 mission 08, c7 and c8). Beside each slot:
// - `:broken`: a save that could not be read, the text as it was stored. The slot itself is kept as it is and never
//   written over until the player chooses (the saves list: its copy, a file, or a new farm in its place); meanwhile
//   the game plays a new farm that is not saved.
// - `:prev`: the save as the last visit to it began (after a good read): the copy a slot that could not be read is
//   loaded again from.
// - `:stamp`: which tab wrote or took the farm last, and how many times it has been (the count, never the clock, which
//   can be moved back). A tab writes only over the stamp it last saw: once another tab has saved or taken the farm,
//   this one has been left behind and stops saving; looked at again, it loads the newest farm, as switching to it would.
// A storage that is full (or blocked) is told once a visit, and the saves list offers to free up space.
// A save says the shape it was written in (`v`: SAVE_SHAPE). One from a newer game than this (an installed game not
// loaded again since, beside a tab on today's) holds what this one would drop as it reads and lose as it saves: it is
// held like one that cannot be read, and left exactly as it is for the newer game, which a reload brings.

// Three save slots ("farms"). The first keeps the original key, so saves from before slots load unchanged.
export const SLOTS = [1, 2, 3] as const
export type Slot = (typeof SLOTS)[number]
/** The shape saves are written in: raised by one whenever a save can hold something an older game would drop (a new
 *  good, crop, piece or field: src/farm/save.kept.test.ts lists them and fails until it is), and never lowered: the
 *  game put back to an older one would hold every farm saved since. A save with none is from before it. */
export const SAVE_SHAPE = 3
const brokenKey = (n: number) => `${keyFor(n)}:broken`
const prevKey = (n: number) => `${keyFor(n)}:prev`
const stampKey = (n: number) => `${keyFor(n)}:stamp`
function savedSlot(): Slot {
  try {
    const n = Number(localStorage.getItem(SLOT_KEY))
    return (SLOTS as readonly number[]).includes(n) ? (n as Slot) : 1
  } catch {
    return 1
  }
}

let slot: Slot = 1
let KEY = keyFor(slot)
/** The slot this device played last (start(), before the farm loads); and this tab's watch on the other tabs. */
export function startSlot() {
  slot = savedSlot()
  KEY = keyFor(slot)
  watchTabs()
}

/** The slot being played could not be read: it is kept as it was and not written, until the player chooses. */
let held = false
/** It is held because a newer game saved it: nothing is wrong with it, so nothing beside it is touched either. */
let newer = false
/** The last write did not go in (the storage full, or blocked). */
let full = false
/** What the player has been told this visit (`saveWords`): the slots that could not be read, the storage full. */
const told = new Set<string>()

/** Which tab wrote or took a farm last (`:stamp`), and how many times one has: a count never moved back by a clock. */
export interface Stamp {
  by: string
  n: number
  t: number
}
/** This tab, among the others open on this device. */
const me = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
/** The stamp of the slot being played as this tab last saw it: as it opened the slot, or as it last wrote it. */
let seen: Stamp | null = null
/** Another tab has saved or taken the farm since this one last did: this one is not saving (until looked at again). */
let behind = false

/** A stamp as stored, made safe; none when there is none or it is not one. */
export function savedStamp(text: string | null): Stamp | null {
  let v: unknown
  try {
    v = JSON.parse(text ?? 'null')
  } catch {
    return null
  }
  if (!isObject(v) || typeof v.by !== 'string' || !Number.isSafeInteger(v.n) || (v.n as number) < 0) return null
  return { by: v.by, n: v.n as number, t: num(v.t, 0) }
}

/** The same write of a farm: by the same tab, the same time of its count (no stamp: a farm no tab has stamped yet). */
export const sameStamp = (a: Stamp | null, b: Stamp | null) => (a?.by ?? '') === (b?.by ?? '') && (a?.n ?? 0) === (b?.n ?? 0)

/** The stamp after `last` (none: the first), written by `by`. */
export const nextStamp = (last: Stamp | null, by: string, t: number): Stamp => ({ by, n: (last?.n ?? 0) + 1, t })

/** The rule of the tabs: a tab may write a farm only while its stamp is the one this tab last saw, or there is none
 *  (the storage was cleared: no tab has written since). */
export const mayWrite = (now: Stamp | null, saw: Stamp | null) => now === null || sameStamp(now, saw)

const readStamp = (n: number) => savedStamp(readRaw(stampKey(n)))

/** Stamps a slot as this tab's newest write (a save, a farm taken, cleared, loaded from a file or its copy). */
function stamp(n: number) {
  const s = nextStamp(readStamp(n), me, Date.now())
  try {
    localStorage.setItem(stampKey(n), JSON.stringify(s))
  } catch {
    return
  }
  if (n === slot) seen = s
}

/** Writes a key for safe keeping, if it can (a full storage keeps the farm first). */
function keep(key: string, text: string) {
  try {
    localStorage.setItem(key, text)
  } catch {
    /* storage full or blocked: only a copy is missing */
  }
}
function drop(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    /* storage blocked */
  }
}

/** Whether this tab is the one being looked at: shown, and (beside another window) the one in front. */
const lookedAt = () => typeof document !== 'undefined' && document.visibilityState === 'visible' && document.hasFocus()

/** Once the next frames are drawn: the scene's clock has counted the time the page was hidden on the farm it held. */
const afterFrames = (f: () => void) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => requestAnimationFrame(f)) : f())

let reopening = false
/** This tab is looked at again (shown, or in front): it takes the farm. If another tab saved it meanwhile, it loads that
 *  newest farm first, as switching to it would — a frame later, once the scene has counted the time it was hidden on
 *  the farm it held, so that time is not counted twice. */
export function lookAgain() {
  if (reopening) return
  if (mayWrite(readStamp(slot), seen)) {
    behind = false
    if (!newer) stamp(slot)
    return
  }
  behind = true
  reopening = true
  // (a screen open stops the scene's frames: closed, they come again)
  if (useHome.getState().screen) useHome.getState().closeScreen()
  afterFrames(() => {
    reopening = false
    behind = false
    enter(load())
  })
}

let watching = false
/** Listens to the other tabs: a newer stamp on the farm being played leaves this tab behind (looked at, it loads it);
 *  this tab shown again or brought in front takes the farm. */
function watchTabs() {
  if (watching || typeof window === 'undefined') return
  watching = true
  window.addEventListener('storage', (e) => {
    if (e.key !== stampKey(slot) || mayWrite(readStamp(slot), seen)) return
    behind = true
    if (lookedAt()) lookAgain()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') lookAgain()
  })
  window.addEventListener('focus', lookAgain)
}

/** How the save stands, for the saves list and the tests: the farm being played could not be read (kept, not saved),
 *  the storage is full, another tab has the farm. */
export const saveState = () => ({ held, full, behind })

/** What the player is told about the save, each once a visit: the farm being played could not be read (it is kept),
 *  or the storage is full. Null when there is nothing (more) to tell. */
export function saveWords(): string | null {
  if (held && !told.has(`held:${slot}`)) {
    told.add(`held:${slot}`)
    if (newer) return `Farm ${slot} was saved by a newer game: it is kept, reload to get it`
    return `Farm ${slot} could not be read: it is kept as it was`
  }
  if (full && !told.has('full')) {
    told.add('full')
    return 'The storage is full: the farm is not being saved'
  }
  return null
}

export const currentSlot = () => slot
const produceIds = PRODUCE.map((p) => p.id)
const emptyInv = () => Object.fromEntries(produceIds.map((id) => [id, 0])) as Record<ProduceId, number>

function freshProducer(id: ProducerId): ProducerState {
  const animals = PRODUCERS[id].herd?.start ?? 0
  // (a new farm has no tools)
  const n = stocksFor(id, animals, {})
  return { animals, stock: Array.from({ length: n }, () => PRODUCERS[id].fresh), timer: Array.from({ length: n }, () => 0) }
}

function fresh(): FarmData {
  return {
    coins: START_COINS,
    inv: emptyInv(),
    storage: { silo: 1, barn: 1 },
    beds: BEDS.map((b) => ({ built: b.price === 0 && !b.expansion, crop: null, growth: 0, water: 0, fixed: null, inSeason: false })),
    producers: Object.fromEntries(PRODUCER_IDS.map((id) => [id, freshProducer(id)])) as Record<ProducerId, ProducerState>,
    // (the loom is every farm's; the others are bought in the edit mode's shop: MACHINES' `price`)
    machines: Object.fromEntries(MACHINE_IDS.map((id) => [id, freshMachine(MACHINES[id].price === undefined)])) as Record<MachineId, MachineState>,
    sprinkler: false,
    compost: false,
    expansions: Object.fromEntries(EXPANSION_IDS.map((e) => [e, false])) as Record<Expansion, boolean>,
    queueLevel: 0,
    paceLevel: 0,
    started: false,
    planted: [],
    made: [],
    stats: { harvested: 0, sold: 0, earned: 0, declined: 0, baked: 0, sent: 0, watered: 0 },
    got: emptyInv(),
    goals: Object.fromEntries(GOAL_IDS.map((id) => [id, 0])) as Record<GoalId, number>,
    visitors: [],
    layout: defaultLayout(),
    home: defaultHome(),
    nextVisitorIn: VISITOR.firstAfter,
    orders: firstBoard(orderSlots(0)),
    office: { slots: 0, wait: 0 },
    dispatch: { waiting: 0, aboard: 0, trip: -1 },
    clock: 0,
    xp: { points: 0, paid: 1 },
    gifts: giftsFor(0),
    daily: dailyFresh(),
    outfit: { ...DEFAULT_OUTFIT },
    ladders: clampLevels({}),
    skins: freshSkins(),
    market: freshMarket(),
    contractor: { day: -1, offers: [] },
    day: { t: 0 },
    place: 'farm',
    apartment: { owned: false },
    events: freshEvents(),
    firstSteps: stepsFresh(),
    played: freshPlayed(),
    friends: {},
    mail: freshMail(),
    story: freshStory(),
    requests: [],
    ledger: freshLedger(),
    season: seasonFresh(),
    album: freshAlbum(),
    seasonRoad: roadFresh(),
    charm: charmFresh(),
    car: carFresh(),
    chests: chestsFresh(),
    corner: cornerFresh(),
    special: specialFresh(),
    race: raceFresh(),
    wilds: freshWilds(),
  }
}

const isProduce = (v: unknown): v is ProduceId => produceIds.includes(v as ProduceId)

const isCrop = (v: unknown): v is CropId => CROPS.some((c) => c.id === v)

/** A buyer in the line, as saved: who they are (`who`: a neighbour met), what they want, and whether they bring a
 *  surprise. */
interface SavedBuyer {
  name: string
  look: Look
  want: ProduceId
  qty: number
  offer: number
  gift: boolean
  who?: NeighbourId
}

/** Where a save from before the tables in src/farm/data.ts kept what each producer held: a field of its own for the
 *  count and one for the clock (a list of each for the cows and the sheep), and one for how many animals. */
const OLD_PRODUCERS: Partial<Record<ProducerId, { stock: string; timer: string; animals?: string }>> = {
  tree: { stock: 'lemons', timer: 'lemonTimer' },
  hens: { stock: 'eggs', timer: 'eggTimer', animals: 'hens' },
  cows: { stock: 'milk', timer: 'milkTimer', animals: 'cows' },
  sheep: { stock: 'wool', timer: 'woolTimer', animals: 'sheep' },
}

/** A producer as saved (or as a save from before the tables kept it), made safe, on a farm with these ladders: with
 *  its tool, a count and a clock for each animal (the coop: a nest a hen), each up to the tool's most. */
function savedProducer(id: ProducerId, raw: Record<string, unknown>, ladders: Steps): ProducerState {
  const def = PRODUCERS[id]
  const old = OLD_PRODUCERS[id]
  const saved = field(raw.producers, id)
  // (a save from before the tables kept a list for the cows and the sheep, one count for the nest: it had no tools)
  const oldList = ownsEach(id, {})
  const p = isObject(saved)
    ? saved
    : old
      ? { animals: old.animals ? raw[old.animals] : undefined, stock: oldList ? raw[old.stock] : [raw[old.stock]], timer: oldList ? raw[old.timer] : [raw[old.timer]] }
      : {}
  const animals = def.herd ? int(p.animals, def.herd.start, def.herd.start, def.herd.max) : 0
  const n = stocksFor(id, animals, ladders)
  const most = mostAt(id, ladders)
  return {
    animals,
    stock: Array.from({ length: n }, (_, i) => int(field(p.stock, i), def.fresh, 0, most)),
    timer: Array.from({ length: n }, (_, i) => cycle(field(p.timer, i), def.every)),
  }
}

/** A machine's job as a save from before the tables kept it: the mill by what goes in and what comes out, the oven by
 *  the cake, the loom by its counts. One at work goes on (anything it also had waiting was not kept then either). */
function oldMachine(id: MachineId, raw: Record<string, unknown>): Record<string, unknown> {
  const m = raw[id]
  if (!isObject(m)) return {}
  const recipes = MACHINES[id].recipes
  const recipe = (v: unknown) => recipes.find((r) => r.id === v)?.id
  const making = (v: unknown) => recipes.find((r) => r.makes === v)?.id
  if (id === 'mill') return recipe(m.input) ? { recipe: m.input, count: m.count, progress: m.progress } : { recipe: making(m.output), ready: m.ready }
  if (id === 'oven') return recipe(m.baking) ? { recipe: m.baking, count: 1, progress: m.progress } : { recipe: recipe(m.ready), ready: 1 }
  return { recipe: recipes[0].id, count: m.count, progress: m.progress, ready: m.ready }
}

/** A machine's job as a save from before the queue kept it — one recipe, `count` of it at work (`progress` seconds
 *  into them all) or `ready` of it done — as the same jobs in a queue: nothing lost. The done ones are done jobs, the
 *  ones at work jobs one after another, the time they had been at it spent on them in turn (the last is done when the
 *  batch would have been). Three places, and a machine that has not worked yet; one that held more jobs than three
 *  keeps them all and takes no more until there is a place. */
function batchMachine(id: MachineId, m: Record<string, unknown>): Queue {
  const r = recipeOf(id, m.recipe)
  if (!r) return freshMachine()
  const count = int(m.count, 0, 0, QUEUE.max)
  if (count) {
    const spent = seconds(m.progress, count * r.seconds)
    const done = Math.min(count, Math.floor(spent / r.seconds))
    return { ...freshMachine(), jobs: Array.from({ length: count }, () => r.id), done, progress: done < count ? spent - done * r.seconds : 0 }
  }
  const ready = int(m.ready, 0, 0, QUEUE.max)
  return { ...freshMachine(), jobs: Array.from({ length: ready }, () => r.id), done: ready }
}

/** A machine's queue, as the save keeps it (whether it is the farm's is read beside it: `savedMachine`). */
type Queue = Omit<MachineState, 'owned'>

/** A machine's queue as saved (or as a save from before the queue or the tables kept it), made safe: only jobs of its own
 *  recipes (one as it was when the job was paid for too: RECIPES_BEFORE), no more than the most places a queue has; the
 *  done ones first (as many as were done of those kept), the one under way no further into it than it takes; its places
 *  from three to twelve; the seconds it has worked from 0. */
function savedQueue(id: MachineId, raw: Record<string, unknown>, saved: unknown): Queue {
  const m = isObject(saved) ? saved : oldMachine(id, raw)
  if (!('jobs' in m)) return batchMachine(id, m)
  const savedJobs = list(m.jobs)
  const savedDone = int(m.done, 0, 0, savedJobs.length)
  const jobs: string[] = []
  let done = 0
  // (a job queued before its recipe's needs changed keeps the recipe as it was: taken out, it gives back what went in)
  const has = (machine: MachineId) => isObject(field(raw.machines, machine))
  savedJobs.forEach((job, i) => {
    const r = recipeOf(id, job)
    if (!r || jobs.length >= QUEUE.max) return
    jobs.push(jobThen(id, r.id, has))
    if (i < savedDone) done++
  })
  const worked = seconds(m.worked, Number.MAX_SAFE_INTEGER)
  const working = done < jobs.length ? recipeOf(id, jobs[done]) : undefined
  return {
    jobs,
    done,
    progress: working ? seconds(m.progress, jobSeconds(working, machineLevel(worked).boost)) : 0,
    capacity: int(m.capacity, QUEUE.start, QUEUE.start, QUEUE.max),
    worked,
  }
}

/** The machines there were when machines began to be bought in the shop: a save with no word of one of these owns it
 *  if its level had opened it (it stood on every farm then). A machine that came later is never given by a level: a
 *  save from before it has no word of it either, and it is bought like on any farm. */
const ONCE_EVERY_FARMS: readonly MachineId[] = ['mill', 'oven', 'dairy', 'kettle']

/** Whether a machine is the farm's, as a save has it: one never sold (the loom) always; one bought, as saved; one that
 *  holds jobs or has worked, whatever the save says (nobody loses a machine they had); and on a farm saved before
 *  machines were bought (no word of it), each of the machines of then (ONCE_EVERY_FARMS) its level had opened. */
function boughtAsSaved(id: MachineId, saved: unknown, q: Queue, level: number): boolean {
  if (MACHINES[id].price === undefined || saved === true || q.jobs.length > 0 || q.worked > 0) return true
  return typeof saved !== 'boolean' && ONCE_EVERY_FARMS.includes(id) && level >= machineOpensAt(id)
}

/** A machine as saved, made safe: its queue, and whether it is the farm's (`level`: the farm's, as its save reached). */
function savedMachine(id: MachineId, raw: Record<string, unknown>, level: number): MachineState {
  const saved = field(raw.machines, id)
  const q = savedQueue(id, raw, saved)
  return { ...q, owned: boughtAsSaved(id, field(saved, 'owned'), q, level) }
}

function savedBuyer(raw: unknown, met: readonly NeighbourId[]): SavedBuyer | null {
  if (!isObject(raw)) return null
  const b = raw as Partial<SavedBuyer>
  // a look as saved, made safe (an older save's look loads as it was); one that is not a look: no buyer
  const look = sanitizeLook(b.look)
  if (!isSellable(b.want) || !look) return null
  // a neighbour met comes back as themselves, their own name and look (one not met: a stranger)
  const who = isNeighbour(b.who) && met.includes(b.who) ? b.who : undefined
  return {
    ...(who ? { who } : {}),
    name: who ? personById(who).name : typeof b.name === 'string' && b.name.length <= 24 ? b.name : NAMES[0],
    look: who ? asLook(personLook(who)!) : asLook(look),
    want: b.want,
    qty: int(b.qty, 1, 1, 12),
    offer: int(b.offer, 1, 1, MOST_OFFER),
    gift: b.gift === true,
  }
}

/** The most a building's level can be read as (there is no end to them in play; a number past this is no level). */
const MOST_LEVEL = 1e6

/** An order as saved, made safe: the goods it asks for (each once, none a building material), how many of each have
 *  been put in (never more than it wants), what it pays; an order of nothing is no order (a new one comes). */
function savedOrder(raw: unknown, met: readonly NeighbourId[]): Order | null {
  const lines = list(field(raw, 'lines'))
  const out: OrderLine[] = []
  for (const l of lines.slice(0, 9)) {
    if (!isObject(l) || !isSellable(l.good) || out.some((o) => o.good === l.good)) continue
    const want = int(l.want, 1, 1, 99)
    out.push({ good: l.good, want, have: int(l.have, 0, 0, want) })
  }
  if (!out.length) return null
  // its sender, a neighbour met (none: a stranger's); a chapter's request is never on the board (src/farm/state/neighbours.ts)
  const from = field(raw, 'from')
  const sender = isNeighbour(from) && met.includes(from) ? { from } : {}
  return { id: orderKey(), lines: out, coins: int(field(raw, 'coins'), orderPay(out), 1, 99_999), surprise: field(raw, 'surprise') === true, ...sender }
}

/** A place on the order board as saved: its order, or the seconds until a new one comes (never longer than the wait). */
function savedPlace(raw: unknown, wait: number, met: readonly NeighbourId[]): OrderSlot {
  const order = savedOrder(raw, met)
  if (order) return { order }
  return { wait: seconds(field(raw, 'wait'), wait) }
}

/** A farm as read from a save: made safe, the time it was saved, the line at the gate; and whether the save could not
 *  be read at all (a new farm in its place, the save kept: `load`). */
export interface Loaded {
  data: FarmData
  savedAt: number | null
  queue: SavedBuyer[]
  broken: boolean
  /** broken, because a newer game than this one saved it */
  newer?: boolean
}

/** The farm a slot's text holds (`load`, the reader): made safe; a text that is not a save at all is `broken`. */
function read(text: string | null): Loaded {
  const data = fresh()
  // (a slot with nothing in it is a new farm; anything else that is not a farm could not be read, and is kept)
  const broken = text !== null && text.trim() !== ''
  try {
    const raw = JSON.parse(text ?? 'null') as Partial<FarmData> & { time?: number; queue?: unknown[] }
    if (!raw || typeof raw !== 'object') return { data, savedAt: null, queue: [], broken }
    if (num(field(raw, 'v'), 0) > SAVE_SHAPE) return { data, savedAt: null, queue: [], broken: true, newer: true }
    data.coins = amount(raw.coins, START_COINS)
    // the neighbours met (the story's: src/farm/people/story.ts), whom a saved friendship, order or buyer may name
    const met = metOf(sanitizeStory(raw.story))
    for (const id of produceIds) data.inv[id] = amount(field(raw.inv, id), 0)
    // the silo and the barn from level 1 (a farm from before them keeps all it has, even past what they hold)
    for (const id of STORE_IDS) data.storage[id] = int(field(raw.storage, id), 1, 1, MOST_LEVEL)
    // a meadow's beds count as bought only with their meadow, which is bought first (src/farm/state/shop.ts): a save that
    // says otherwise, or keeps anything but true for them, has them still for sale (a bed on land not the farm's fits
    // nowhere). The meadows read as the layout reads them: each once, in order.
    const saved = list(field(raw.layout, 'land'))
    const land = PARCEL_IDS.filter((id) => saved.includes(id))
    const owned = land.filter((id) => !PARCELS[id].after || PARCELS[id].after!.some((a) => land.includes(a)))
    data.expansions = Object.fromEntries(
      EXPANSION_IDS.map((e) => {
        const v = field(raw.expansions, e)
        const on = EXPANSIONS[e].land
        return [e, on ? v === true && owned.includes(on) : !!v]
      }),
    ) as Record<Expansion, boolean>
    // the beds, read only from a list: on anything else a list method threw half-way, and everything read after the
    // beds came back as on a new farm (and was saved over the farm)
    const beds = list(raw.beds)
    BEDS.forEach((def, i) => {
      const b = beds[i]
      if (!isObject(b)) return
      const present = !def.expansion || data.expansions[def.expansion]
      const built = present && (data.beds[i].built || !!b.built || !!def.expansion)
      // a bed not built grows nothing; what grows is never past ripe, nor wetter than a soak
      const crop = built && isCrop(b.crop) ? b.crop : null
      data.beds[i] = {
        built,
        crop,
        growth: crop ? seconds(b.growth, cropById(crop).growSeconds) : 0,
        water: crop ? seconds(b.water, fullWater(crop)) : 0,
        fixed: isCrop(b.fixed) ? b.fixed : null,
        // sown in its season: only a bed that grows something, and only as saved (a farm from before: none)
        inSeason: crop !== null && b.inSeason === true,
      }
    })
    BEDS.forEach((def, i) => {
      if (def.expansion && data.expansions[def.expansion]) data.beds[i].built = true
    })
    // the ladders first: the animals' tools among them decide how their producers are kept (a farm from before them:
    // as on a new farm; while the shop is not yours, its own ladders read back as 0: only the manager's rate, the
    // contractor's two and the farm shop's)
    data.ladders = clampLevels(raw.ladders, field(raw.market, 'owned') === true)
    // the tools' skins: as saved, for the tools the farm has (a farm from before them owns each tool's own and wears it)
    data.skins = sanitizeSkins(raw.skins, data.ladders)
    // the tree, the nest and the animals (a save from before the tables kept each in fields of its own)
    for (const id of PRODUCER_IDS) data.producers[id] = savedProducer(id, raw, data.ladders)
    data.queueLevel = int(raw.queueLevel, 0, 0, QUEUE_LEVELS)
    data.paceLevel = int(raw.paceLevel, 0, 0, PACE_LEVELS)
    data.nextVisitorIn = Math.min(arrivalEvery(data.paceLevel), Math.max(0, num(raw.nextVisitorIn, VISITOR.firstAfter)))
    data.sprinkler = !!raw.sprinkler
    data.compost = !!raw.compost
    data.started = !!raw.started
    data.planted = [...new Set(list(raw.planted).filter(isCrop))]
    data.made = [...new Set(list(raw.made).filter(isProduce))]
    // each stat a count, and no others (spread in as saved, a count saved as text made a harvest add "7" + 3 = "73")
    for (const k of Object.keys(data.stats) as (keyof FarmData['stats'])[]) data.stats[k] = amount(field(raw.stats, k), 0)
    for (const id of produceIds) data.got[id] = amount(field(raw.got, id), 0)
    // the machines (a save from before the tables kept each in fields of its own), each the farm's as saved; a farm from
    // before they were bought owns each its level had opened (the level as the XP is read below)
    const reached = levelOf(sanitizeXp(savedOnToday(raw.xp), seedXp(data.stats)).points)
    for (const id of MACHINE_IDS) data.machines[id] = savedMachine(id, raw, reached)
    // a farm from before the layout keeps everything where it always stood (a bed moves only once it is built; the
    // fruit trees and bushes standing on the farm are their producers' plants)
    // (a machine not bought is not on the farm: in nothing's way)
    data.layout = sanitizeLayout(
      raw.layout,
      data.beds.map((b) => b.built),
      placesAway(data),
    )
    fitPlants(data)
    // a farm from before the house could be furnished keeps today's furniture where it always stood
    data.home = sanitizeHome(raw.home)
    // the order board, as many places as the office has, each an order or a wait (a farm from before the office: a
    // new order in each place straight away); the crates sent, and the tractor's trip
    data.office = { slots: int(field(raw.office, 'slots'), 0, 0, SLOT_LEVELS), wait: int(field(raw.office, 'wait'), 0, 0, WAIT_LEVELS) }
    const board = list(raw.orders)
    data.orders = Array.from({ length: orderSlots(data.office.slots) }, (_, k) => savedPlace(board[k], orderWait(data.office.wait), met))
    const aboard = int(field(raw.dispatch, 'aboard'), 0, 0, TRACTOR.load)
    data.dispatch = {
      waiting: int(field(raw.dispatch, 'waiting'), 0, 0, MOST_CRATES),
      aboard,
      trip: aboard ? seconds(field(raw.dispatch, 'trip'), tripSeconds(aboard, gateX(data.layout))) : -1,
    }
    // driving: the special order and its clock, the race's record (a farm from before them: none yet). Before the
    // goals, which count them
    data.special = savedSpecial(raw.special, (o) => savedOrder(o, []))
    data.race = savedRace(raw.race)
    // the wilds (src/farm/wilds.ts), on the ladders above; read before the goals and the album, which count them
    data.wilds = sanitizeWilds(raw.wilds, data.ladders)
    // the goals: each on the step it was saved on; a farm from before them, or from before a goal (the fruit, the two of
    // driving), starts each where its count is (what it did before is not paid for again)
    for (const def of GOALS) data.goals[def.id] = isObject(raw.goals) && Object.hasOwn(raw.goals, def.id) ? int(field(raw.goals, def.id), 0, 0, MOST_STEPS) : startStep(def, data)
    // levels: as saved; a farm from before them starts with XP for what it did (its levels are not paid again). XP
    // saved under an older curve (LEVELS.step 15, before saves marked theirs) is moved onto today's: the same level and
    // the same share of the way to the next, so what was paid, the boxes opened and the clothes worn all stay
    data.xp = sanitizeXp(savedOnToday(raw.xp), seedXp(data.stats))
    // a level's coins come in by themselves as it is reached; a farm saved with some reached and not yet claimed (from
    // when they waited for a Claim) is paid them now, once (the level paid moves up with them)
    const owed = unpaidCoins(data.xp)
    if (owed > 0) {
      data.coins = Math.min(Number.MAX_SAFE_INTEGER, data.coins + owed)
      data.xp.paid = levelOf(data.xp.points)
    }
    // the level's gifts: as saved, never past the boxes the XP reached; a farm from before them finds its own level's
    // boxes reached so far waiting (the levels before are not given again)
    data.gifts = sanitizeGifts(raw.gifts, data.xp.points)
    // the daily gift: as saved (a farm from before it has never claimed one; one that cannot be read has taken today's)
    data.daily = sanitizeDaily(raw.daily, calendarDay())
    // the first steps: as saved (a farm from before them has done them: it never sees them)
    data.firstSteps = sanitizeSteps(raw.firstSteps)
    // a farm on its first steps that has sent no order gets the starter order once (ORDERS.first)
    starterOrderIn(data)
    // the clothes: as saved, each one the wardrobe has at the farm's level (a farm from before it: what it always wore)
    data.outfit = sanitizeOutfit(raw.outfit, levelOf(data.xp.points))
    // the market, the contractor and the day (a farm from before them: as on a new farm)
    data.market = sanitizeMarket(raw.market, data.ladders)
    data.contractor = sanitizeContractor(raw.contractor, offersPerDay(data.ladders.stock))
    data.day = { t: dayClock(field(raw.day, 't')) }
    // the house: yours as saved; a farm from before the two maps always had it, and goes on where it always started,
    // in the house. You are in the house only while it is yours.
    const before = !isObject(raw.apartment)
    data.apartment = { owned: before || field(raw.apartment, 'owned') === true }
    const place = before ? 'home' : field(raw, 'place')
    data.place = place === 'home' && data.apartment.owned ? 'home' : 'farm'
    // the week's events: the lucky draw as saved and the events the news has shown (a farm from before them: none)
    data.events = sanitizeEvents(raw.events)
    // days played: as saved; a farm from before them starts from its daily gift's streak and the day it last claimed one
    data.played = sanitizePlayed(raw.played, calendarDay(), { days: amount(field(raw.daily, 'streak'), 0), last: int(field(raw.daily, 'last'), -1, -1, MOST) })
    // the neighbours' friendships, as saved, for each met (a farm from before them has met no one; who is met comes
    // with the story, src/farm/people)
    data.friends = sanitizeFriends(raw.friends, met)
    // the mailbox, the story and the chapter's request on the board (a farm from before them: none; its first chapter
    // comes on its next frame, the rest one a visit)
    data.mail = sanitizeMail(raw.mail)
    data.story = sanitizeStory(raw.story)
    data.requests = savedRequests(raw.requests, data.story)
    // the sales book: the days of the last two weeks as saved (a farm from before it: an empty book)
    data.ledger = sanitizeLedger(raw.ledger, calendarDay())
    // the farm's year: as saved (a farm from before it begins its first spring today)
    data.season = savedSeason(raw.season, data.played)
    // the album: the tiles shown and the pages that gave their garment (a farm from before it: none; a page done gives
    // its garment again only if the wardrobe does not have it)
    data.album = sanitizeAlbum(raw.album, data.outfit.owned)
    // the season road: as saved, never past the season now (a farm from before it: the season now's road, from its start)
    data.seasonRoad = savedSeasonRoad(raw.seasonRoad, data.played, data.season)
    // the farm's charm: the highest rank told (a farm from before it: its rank now, told already)
    data.charm = savedCharm(raw.charm, data)
    // your car's paints (a farm from before them: red, owned and worn)
    data.car = savedCar(raw.car)
    // the treasure chests, after the ladders and the layout they are read against (a farm from before them: its first)
    data.chests = savedChests(raw.chests, data.ladders.chests, data.layout)
    // the old corner of the park: the presses it has had (a farm from before it: none)
    data.corner = savedCorner(raw.corner)
    const queue = list(raw.queue)
      .map((b) => savedBuyer(b, met))
      .filter((b): b is SavedBuyer => !!b)
      // each neighbour once in the line (one there twice: only the first)
      .filter((b, i, all) => !b.who || all.findIndex((x) => x.who === b.who) === i)
    return { data, savedAt: num(raw.time, 0) || null, queue: queue.slice(0, queuePlaces(data.queueLevel)), broken: false }
  } catch {
    // (a save that is not JSON, cut short, or that a reader could not take: kept, never written over by a new farm)
    return { data: fresh(), savedAt: null, queue: [], broken }
  }
}

/**
 * The saved farm, made safe (a hand-edited or old save can never break the game), plus the time it was saved. With no
 * text: the slot being played, opened by this tab — a save that cannot be read is kept (`:broken`) and the slot is
 * held, never written over by the new farm played meanwhile; a good one is kept as the visit began (`:prev`); and the
 * tab takes the farm (`:stamp`) if it is the one shown. A newer game's is only held: a tab of that game plays it on.
 */
export function load(text?: string | null): Loaded {
  if (text !== undefined) return read(text)
  const raw = readRaw(KEY)
  const l = read(raw)
  held = l.broken
  newer = !!l.newer
  if (newer) {
    seen = readStamp(slot)
    behind = false
    return l
  }
  if (l.broken) {
    if (readRaw(brokenKey(slot)) === null) keep(brokenKey(slot), raw!)
  } else if (raw !== null) keep(prevKey(slot), raw)
  seen = readStamp(slot)
  behind = false
  if (typeof document === 'undefined' || document.visibilityState !== 'hidden') stamp(slot)
  return l
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Writes the farm into its slot (core's saveNow, through writeWith): never over a save that could not be read (held
 *  until the player chooses), nor once another tab has saved or taken the farm (this one is left behind: looked at, it
 *  loads the newest instead). A write that does not go in (the storage full or blocked) is told once (`saveWords`). */
export function writeSlot() {
  if (held) return
  if (!mayWrite(readStamp(slot), seen)) {
    behind = true
    if (lookedAt()) lookAgain()
    return
  }
  let text: string
  try {
    const { visitors, clock: _c, orders: board, requests: asked, xp, ...rest } = farm
    // the line at the gate is kept too: buyers wait for you while you are away
    const queue: SavedBuyer[] = visitors.filter((v) => v.phase !== 'leaving').map(({ name, look, want, qty, offer, gift, who }) => ({ name, look, want, qty, offer, gift, who }))
    // the orders without their keys (each gets a new one as the farm loads), with their sender
    const orders = board.map((slot) => ('order' in slot ? { lines: slot.order.lines, coins: slot.order.coins, surprise: slot.order.surprise, from: slot.order.from } : slot))
    // the XP with the curve it is counted on (src/farm/xp.ts, savedOnToday: a save made under another is moved onto
    // the curve of the game that loads it)
    // (and the chapter's request, as an order is)
    const requests = asked.map(({ id: _id, ...o }) => o)
    text = JSON.stringify({ v: SAVE_SHAPE, ...rest, xp: { ...xp, curve: CURVE }, orders, requests, queue, time: Date.now() })
  } catch (e) {
    console.error('[3d-home] the farm could not be written as a save', e)
    return
  }
  try {
    localStorage.setItem(KEY, text)
  } catch {
    // storage full or blocked: the farm still works for this visit, and the player is told once
    if (!full) {
      full = true
      bump()
    }
    return
  }
  stamp(slot)
  if (full) {
    full = false
    bump()
  }
}

// the line at the gate as you left it; then the time the page was closed
export function resumeFrom(l: Loaded) {
  // a challenge of the desert left by closing the page: what was found is paid (nothing of it is lost, none goes on)
  if (farm.wilds.desert.run) {
    const n = endRun().length
    if (n) news('The caravan sent what you found in the desert', 'wrapped-gift')
  }
  for (const b of l.queue) {
    const v = newVisitor(b.want, b.qty, b.offer, 1, b.gift, b.look, b.name, b.who)
    farm.visitors.push(v)
    standInLine(v)
  }
  if (l.savedAt) cameBack(Math.max(0, (Date.now() - l.savedAt) / 1000))
}

/** Starts again from scratch (settings, tests): a choice, so a slot held as it could not be read is written again (its
 *  text stays kept aside, `:broken`). */
export function resetFarm() {
  held = newer = false
  const f = fresh()
  Object.assign(farm, f)
  useHome.setState({ toast: null, toasts: [] })
  forgetWalkers()
  // (the steps passed on the farm before are not this one's to show)
  takePassed()
  forgetAway()
  saveNow()
  bump()
}

export { saveNow as saveFarm } from './core'

export interface SlotSummary {
  slot: Slot
  exists: boolean
  played: boolean // anything planted or sold yet (a brand-new farm says "Enter", not "Continue")
  coins: number
  earned: number
  sold: number
  growing: number // beds with something in them
  animals: number
  /** its level (from its saved XP): the save list's star */
  level: number
  savedAt: number | null
  /** its save could not be read: kept as it was, never written over until the player chooses (missing: it could) */
  broken?: boolean
  /** broken, because a newer game than this one saved it (a reload brings that game) */
  newer?: boolean
  /** the copy kept as the last visit to it began, when that copy can be read (offered for a farm that cannot): when
   *  it was saved (null: a save from before saves kept their time) */
  copy?: { savedAt: number | null } | null
}

/** The copy of a slot kept as its last visit began, if it can be read. */
function copyOf(n: Slot): Loaded | null {
  const text = readRaw(prevKey(n))
  if (text === null) return null
  const l = read(text)
  return l.broken ? null : l
}

/** What a slot holds, read without loading it (for the save list). */
export function slotSummary(n: Slot): SlotSummary {
  if (n === slot) saveNow()
  const text = readRaw(keyFor(n))
  const empty: SlotSummary = { slot: n, exists: false, played: false, coins: START_COINS, earned: 0, sold: 0, growing: 0, animals: 0, level: 1, savedAt: null, broken: false, copy: null }
  if (!text) return empty
  const l = read(text)
  if (l.newer) return { ...empty, exists: true, broken: true, newer: true }
  if (l.broken) {
    const copy = copyOf(n)
    return { ...empty, exists: true, broken: true, copy: copy && { savedAt: copy.savedAt } }
  }
  return {
    slot: n,
    exists: true,
    played: l.data.started || l.data.stats.sold > 0 || l.data.stats.harvested > 0,
    coins: l.data.coins,
    earned: l.data.stats.earned,
    sold: l.data.stats.sold,
    growing: l.data.beds.filter((b) => b.crop).length,
    animals: PRODUCER_IDS.reduce((n, id) => n + l.data.producers[id].animals, 0),
    level: levelOf(l.data.xp.points),
    savedAt: l.savedAt,
    broken: false,
    copy: null,
  }
}

/** The farm a slot opened to, in play: its line at the gate and its time away; nothing of the farm before (a panel open
 *  on it closes). */
function enter(l: Loaded) {
  Object.assign(farm, l.data)
  farm.visitors = []
  forgetWalkers()
  const panel = useHome.getState().panel
  if (panel) useHome.getState().closePanel()
  // what happened on the farm left behind is not this one's, nor the news it still had to say
  useHome.setState({ toast: null, toasts: [] })
  forgetAway()
  takePassed()
  resumeFrom(l)
  bump()
}

/** Plays on another slot: the current farm is saved, the other one loaded (it has grown on meanwhile). */
export function switchSlot(n: Slot) {
  if (n === slot) return
  saveNow()
  slot = n
  KEY = keyFor(n)
  try {
    localStorage.setItem(SLOT_KEY, String(n))
  } catch {
    /* storage blocked */
  }
  enter(load())
}

/** Empties a slot (the current one starts again from scratch), with the copies kept beside it: the player's choice,
 *  so a save that could not be read goes too. Another tab on it stops saving over it. */
export function deleteSlot(n: Slot) {
  for (const key of [keyFor(n), brokenKey(n), prevKey(n)]) drop(key)
  stamp(n)
  if (n === slot) resetFarm()
}

/** Loads a slot again from the copy kept as its last visit began (offered for a farm that could not be read: the
 *  player's choice, so the save that could not be read goes; Save as file keeps it first). */
export function restoreCopy(n: Slot): { ok: true } | { ok: false; error: string } {
  const text = readRaw(prevKey(n))
  if (read(readRaw(keyFor(n))).newer) return { ok: false, error: 'This farm was saved by a newer game. Reload to get it.' }
  if (text === null || read(text).broken) return { ok: false, error: 'There is no copy of this farm to load.' }
  try {
    localStorage.setItem(keyFor(n), text)
  } catch {
    return { ok: false, error: 'The browser would not store it (storage full or blocked).' }
  }
  drop(brokenKey(n))
  stamp(n)
  if (n === slot) enter(load())
  return { ok: true }
}

/** Makes room in the device's storage for the farm being played: the copies kept as each visit began go (the farms
 *  stay), then the farm is saved again. Whether it went in. */
export function freeUpSpace(): boolean {
  for (const n of SLOTS) drop(prevKey(n))
  saveNow()
  return !full
}

const FILE_KIND = '3d-home-farm-save'

/** A slot as a file to keep on the device (or move to another one). A save that is not JSON (cut short, or garbled) is
 *  the text as it was stored: nothing of it is lost. */
export function exportSlot(n: Slot): { name: string; text: string } {
  if (n === slot) saveNow()
  const raw = readRaw(keyFor(n))
  const date = new Date().toISOString().slice(0, 10)
  let save: unknown = null
  try {
    save = raw ? (JSON.parse(raw) as unknown) : null
  } catch {
    return { name: `3d-home-farm-${n}-${date}-as-stored.txt`, text: raw! }
  }
  return {
    name: `3d-home-farm-${n}-${date}.json`,
    text: JSON.stringify({ kind: FILE_KIND, version: 1, slot: n, exportedAt: new Date().toISOString(), save }, null, 1),
  }
}

/** Loads a save file into a slot. Anything odd in it is made safe the same way a stored save is. */
export function importSlot(n: Slot, text: string): { ok: true } | { ok: false; error: string } {
  let file: { kind?: unknown; save?: unknown }
  try {
    file = JSON.parse(text) as typeof file
  } catch {
    return { ok: false, error: 'That file is not a save (it is not JSON).' }
  }
  if (!file || file.kind !== FILE_KIND || !file.save || typeof file.save !== 'object') return { ok: false, error: 'That file is not a 3D Home farm save.' }
  const save = JSON.stringify(file.save)
  const check = load(save)
  if (check.newer) return { ok: false, error: 'That farm was saved by a newer game. Reload to get it, then load the file again.' }
  if (!check.savedAt && !('coins' in (file.save as object))) return { ok: false, error: 'That save is empty.' }
  try {
    localStorage.setItem(keyFor(n), save)
  } catch {
    return { ok: false, error: 'The browser would not store it (storage full or blocked).' }
  }
  // (a farm loaded into a place that could not be read is the player's choice: the old text goes)
  drop(brokenKey(n))
  stamp(n)
  if (n === slot) enter(load())
  return { ok: true }
}
