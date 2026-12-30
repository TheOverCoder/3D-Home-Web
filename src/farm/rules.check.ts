// The rules every farm keeps as it runs, checked as data (no game code asked whether they hold: the rules here do not
// lean on the code they test): what a save may hold, number by number and list by list, and where things may stand.
// Used where a farm is played or loaded by a test: the save against anything (save.property.test.ts) and the random
// player (play.property.test.ts). Test-only: no player downloads it.
import { PIECES, PIECE_TYPES } from '../home/catalogue'
import { ROOM_WEIGHT, canPlacePiece, defaultHome, pieceRoom, roomWeight } from '../home/layout'
import { OPENINGS, floorById, openingProblem, paintById } from '../home/shell'
import { ROOMS, type RoomId } from '../data/layout'
import {
  BEDS,
  EXPANSION_IDS,
  CROPS,
  ITEMS,
  LADDERS,
  LADDER_IDS,
  MACHINES,
  MACHINE_IDS,
  PACE_LEVELS,
  PRODUCE,
  PRODUCERS,
  PRODUCER_IDS,
  QUEUE_LEVELS,
  SELLABLE,
  SHOP,
  SLOT_LEVELS,
  STORE_IDS,
  TOOL_KINDS,
  TRACTOR,
  WAIT_LEVELS,
  WATER_SHARE,
  cropById,
  toolLadder,
  orderSlots,
  orderWait,
  type CropId,
  type ProduceId,
} from './data'
import { GOAL_IDS, MOST_STEPS } from './goals'
import { PARCELS, PARCEL_IDS, PLACE_IDS, bedHome, canPlace, canPlaceBed, canPlaceThing, isShopKind, mostOf } from './layout'
import { BEARER_KINDS, SHOP as FARM_SHOP, isLookOf, type ShopKind } from './decor'
import { MAX_PLACES, SHOP_LADDERS, clerkEvery, placeHolds, placesOpen, shopperEvery } from './market'
import { mostAt, ownsEach } from './tools'
import { offersPerDay } from './contractor'
import { levelOf } from './xp'
import { CAME_KEPT, PER_LEVEL, boxesReached } from './gifts'
import { EVENT_IDS, LUCKY_GOODS, SEEN_KEPT } from './events'
import { FIRST_STEPS } from './firstSteps'
import { seasonAt } from './season'
import { LEDGER_DAYS, soldAt, type Channel } from './ledger'
import { QUEUE, machineLevel } from './machineView'
import { recipeOf } from './machines'
import { albumGarment, garmentById } from './outfit'
import { isPage, isTile } from './album'
import { SEASON_ROAD, roadEnd, roadOf } from './seasonRoad'
import { reached as stopsReached } from './road'
import { sanitizeLook } from '../models/look'
import { VILLAGER_IDS, isNeighbour, personById } from '../data/people'
import { heartsOf } from './people/friends'
import { CHAPTER_IDS, chapterById } from './people/chapters'
import { MAIL_KEPT, MAIL_WAITING, letterOf } from './people/mail'
import { metOf } from './people/story'
import { savedPrize } from './prize'
import { MOST_OFFER, arrivalSeconds, calendarDay, farm, gateX, inLine, machineOwned, placesAway, placesInLine } from './state'
import { tripSeconds } from './tractorRoute'
import { RACE, SPECIAL } from './special'
import { TIMES_MOST } from './week'
import { CHEST_SPOTS } from '../data/chestSpots'
import { CHEST } from './chests'
import { CORNER_WHOLE } from '../data/corner'
import { VILLAGERS } from './village'
import { CAR_PAINTS } from './carPaints'
import { RANKS } from './charm'
import { WILDS } from './wildsNumbers'
import { LANDMARKS, cellFrom, forageAt, gladeAt } from '../wilds/places'
import { sightAt } from '../wilds/sights'

export const produceIds: string[] = PRODUCE.map((p) => p.id)
/** What buyers and orders ask for (no building material). */
const sellable: string[] = SELLABLE
const cropIds: string[] = CROPS.map((c) => c.id)
const isCrop = (v: unknown): v is CropId => cropIds.includes(v as string)
/** A kind of furniture of the catalogue (not the game's own isPieceType: the rules here do not lean on the code they test). */
const isKind = (v: unknown) => (PIECE_TYPES as string[]).includes(v as string)
const STATS = ['harvested', 'sold', 'earned', 'declined', 'baked', 'sent', 'watered']

// ───────────────────────────── the rules every farm keeps ─────────────────────────────

const isCount = (v: unknown, most = Number.MAX_SAFE_INTEGER) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= most
const isWithin = (v: unknown, lo: number, hi: number) => typeof v === 'number' && v >= lo && v <= hi
const sameKeys = (o: object, keys: string[]) => Object.keys(o).sort().join() === [...keys].sort().join()
const unique = (list: unknown[]) => new Set(list).size === list.length
export const json = (v: unknown) => JSON.stringify(v)
/** An object as JSON with its keys in order (two looks with the same traits read the same). */
const sorted = (v: object | null) => (v ? JSON.stringify(Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))) : 'null')

/** What breaks a rule every farm keeps as it runs (nothing: an empty list). */
export function farmProblems(): string[] {
  const out: string[] = []
  const bad = (what: string, ok: boolean) => {
    if (!ok) out.push(what)
  }
  // a number that is not finite (a save cannot hold one: it would be saved as null)
  const numbers = (v: unknown, at: string): void => {
    if (typeof v === 'number') bad(`${at} is ${v}`, Number.isFinite(v))
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) numbers(x, `${at}.${k}`)
  }
  numbers(farm, 'farm')
  bad('coins', isCount(farm.coins))
  bad('inv holds the goods', sameKeys(farm.inv, produceIds))
  for (const [id, n] of Object.entries(farm.inv)) bad(`inv.${id}`, isCount(n))
  bad('as many beds as there are', farm.beds.length === BEDS.length)
  farm.beds.forEach((b, i) => {
    const def = BEDS[i]
    const most = isCrop(b.crop) ? cropById(b.crop).growSeconds : 0
    bad(`beds.${i}: its fields`, sameKeys(b, ['built', 'crop', 'growth', 'water', 'fixed', 'inSeason']))
    bad(`beds.${i}.inSeason`, typeof b.inSeason === 'boolean' && (b.crop !== null || !b.inSeason))
    bad(`beds.${i}: built on land bought`, typeof b.built === 'boolean' && (!def.expansion || b.built === farm.expansions[def.expansion]))
    bad(`beds.${i}.crop`, b.crop === null || (isCrop(b.crop) && b.built))
    bad(`beds.${i}.fixed`, b.fixed === null || isCrop(b.fixed))
    bad(`beds.${i}.growth`, isWithin(b.growth, 0, most))
    // a soak lasts its crop's own share of its growing time (sunflowers, potatoes, melons, cotton: all of it)
    bad(`beds.${i}.water`, isWithin(b.water, 0, most * (isCrop(b.crop) ? (cropById(b.crop).water ?? WATER_SHARE) : WATER_SHARE)))
  })
  bad('the producers', sameKeys(farm.producers, PRODUCER_IDS))
  for (const id of PRODUCER_IDS) {
    const def = PRODUCERS[id]
    const p = farm.producers[id]
    bad(`producers.${id}.animals`, def.herd ? isCount(p.animals) && p.animals >= def.herd.start && p.animals <= def.herd.max : p.animals === 0)
    // (with its tool, each animal her own: the coop gives each hen a nest; and each place holds the tool's most)
    const n = ownsEach(id, farm.ladders) ? p.animals : 1
    bad(`producers.${id}: a count and a clock for each`, p.stock.length === n && p.timer.length === n)
    p.stock.forEach((s, i) => bad(`producers.${id}.stock.${i}`, isCount(s, mostAt(id, farm.ladders))))
    p.timer.forEach((t, i) => bad(`producers.${id}.timer.${i}`, typeof t === 'number' && t >= 0 && t < def.every))
  }
  // a fruit kind's producer has a count and a clock for each of its plants standing on the farm
  for (const kind of BEARER_KINDS) bad(`producers.${kind}: one for each plant standing`, farm.producers[kind].animals === farm.layout.decor.filter((d) => d.kind === kind).length)
  // the machines: a queue of their own recipes, twelve at most; the done ones first, no more than there are; the one
  // under way no further in than it takes at the machine's level (none: no progress); three to twelve places; the
  // seconds worked from 0; the farm's or not (the loom always, and one that holds jobs or has worked — but where the
  // game is tested with everything open, where every machine stands and works whatever its save says: `machineOwned`)
  bad('the machines', sameKeys(farm.machines, MACHINE_IDS))
  for (const id of MACHINE_IDS) {
    const def = MACHINES[id]
    const m = farm.machines[id]
    bad(`machines.${id}: its fields`, sameKeys(m, ['jobs', 'done', 'progress', 'capacity', 'worked', 'owned']))
    bad(`machines.${id}.owned`, typeof m.owned === 'boolean' && (machineOwned(id) || (def.price !== undefined && m.jobs.length === 0 && m.worked === 0)))
    bad(`machines.${id}.jobs`, Array.isArray(m.jobs) && m.jobs.length <= QUEUE.max && m.jobs.every((j) => recipeOf(id, j) !== undefined))
    bad(`machines.${id}.done`, isCount(m.done, m.jobs.length))
    bad(`machines.${id}.capacity`, isCount(m.capacity, QUEUE.max) && m.capacity >= QUEUE.start)
    bad(`machines.${id}.worked`, isWithin(m.worked, 0, Number.MAX_VALUE))
    const r = recipeOf(id, m.jobs[m.done])
    bad(`machines.${id}.progress`, r ? isWithin(m.progress, 0, r.seconds * (1 - machineLevel(m.worked).boost.speed)) : m.progress === 0)
  }
  for (const k of ['sprinkler', 'compost', 'started'] as const) bad(k, typeof farm[k] === 'boolean')
  bad('expansions', sameKeys(farm.expansions, EXPANSION_IDS) && Object.values(farm.expansions).every((v) => typeof v === 'boolean'))
  bad('queueLevel', isCount(farm.queueLevel, QUEUE_LEVELS))
  bad('paceLevel', isCount(farm.paceLevel, PACE_LEVELS))
  bad('nextVisitorIn', isWithin(farm.nextVisitorIn, 0, arrivalSeconds()))
  bad('planted: crops, once each', farm.planted.every(isCrop) && unique(farm.planted))
  bad('made: goods, once each', farm.made.every((id) => produceIds.includes(id)) && unique(farm.made))
  bad('stats: the seven', sameKeys(farm.stats, STATS))
  for (const [k, n] of Object.entries(farm.stats)) bad(`stats.${k}`, isCount(n))
  // what the farm has got by its work: a count for each good; the goals: a step for each, from 0
  bad('got: each good', sameKeys(farm.got, produceIds) && Object.values(farm.got).every((n) => isCount(n)))
  bad('goals: each goal', sameKeys(farm.goals, GOAL_IDS) && Object.values(farm.goals).every((n) => isCount(n, MOST_STEPS)))
  bad('no more in line than its places', inLine().length <= placesInLine())
  for (const v of farm.visitors) {
    const colours = [v.look.shirt, v.look.trousers, v.look.skin, v.look.hair].every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))
    // a whole look, as the people engine reads one back (src/models/look.ts)
    bad(`buyer ${v.id}: a look`, sorted(sanitizeLook(v.look)) === sorted(v.look))
    bad(`buyer ${v.id}`, sellable.includes(v.want) && isCount(v.qty) && v.qty >= 1 && v.qty <= 12 && isCount(v.offer) && v.offer >= 1 && v.offer <= MOST_OFFER && colours)
    bad(`buyer ${v.id}: name`, typeof v.name === 'string' && v.name.length <= 24)
    bad(`buyer ${v.id}: a surprise or none`, typeof v.gift === 'boolean')
    // a neighbour met, as themselves (their name), or a stranger
    bad(`buyer ${v.id}: who`, v.who === undefined || (metOf(farm.story).includes(v.who) && v.name === personById(v.who).name))
  }
  bad('each neighbour once in line', unique(farm.visitors.flatMap((v) => (v.who ? [v.who] : []))))
  // the silo and the barn: a level each, from 1
  bad('storage: the silo and the barn', sameKeys(farm.storage, STORE_IDS) && Object.values(farm.storage).every((l) => isCount(l) && l >= 1))
  // the order board: as many places as the office has, each an order (one to nine goods buyers buy, each once, no more
  // in than it wants) or a wait no longer than the office's
  bad('office', sameKeys(farm.office, ['slots', 'wait']) && isCount(farm.office.slots, SLOT_LEVELS) && isCount(farm.office.wait, WAIT_LEVELS))
  bad('orders: a place each', farm.orders.length === orderSlots(farm.office.slots))
  farm.orders.forEach((slot, k) => {
    if ('wait' in slot) return bad(`orders.${k}: a wait`, sameKeys(slot, ['wait']) && isWithin(slot.wait, 0, orderWait(farm.office.wait)))
    const o = slot.order
    bad(
      `orders.${k}: an order`,
      sameKeys(slot, ['order']) && sameKeys(o, ['id', 'lines', 'coins', 'surprise', ...(o.from ? ['from'] : [])]) && isCount(o.coins) && o.coins >= 1 && typeof o.surprise === 'boolean',
    )
    // its sender a neighbour met (src/farm/people), or none; a chapter's request is never on the board
    bad(`orders.${k}.from`, o.from === undefined || metOf(farm.story).includes(o.from))
    bad(`orders.${k}: one to nine goods, each once`, o.lines.length >= 1 && o.lines.length <= 9 && unique(o.lines.map((l) => l.good)))
    for (const l of o.lines) bad(`orders.${k}.${l.good}`, sellable.includes(l.good) && isCount(l.want) && l.want >= 1 && isCount(l.have, l.want))
  })
  // the crates sent and the tractor: on a trip with some aboard, or at home with none
  const d = farm.dispatch
  bad('dispatch', sameKeys(d, ['waiting', 'aboard', 'trip']) && isCount(d.waiting) && isCount(d.aboard, TRACTOR.load))
  bad('dispatch: a trip with crates, or home', d.aboard ? isWithin(d.trip, 0, tripSeconds(d.aboard, gateX())) : d.trip === -1)
  // levels: every point gained, whole; the level paid for from 1 up to the one reached
  const xp = farm.xp
  // (every level reached paid: its coins come in by themselves)
  bad('xp', sameKeys(xp, ['points', 'paid']) && isCount(xp.points) && xp.paid === levelOf(xp.points))
  // the clothes: a garment of its slot for each, one the level has (a hat, or none); the new marks never past the level
  const o = farm.outfit
  const level = levelOf(xp.points)
  // (a garment the level brought, or one owned from the album or a season road)
  const wears = (id: unknown, slot: string) => typeof id === 'string' && garmentById(id)?.slot === slot && (garmentById(id)!.level <= level || o.owned.includes(id))
  bad('outfit', sameKeys(o, ['shirt', 'trousers', 'hat', 'seen', 'owned']) && wears(o.shirt, 'shirt') && wears(o.trousers, 'trousers') && (o.hat === null || wears(o.hat, 'hat')))
  bad('outfit.seen', Number.isInteger(o.seen) && o.seen >= 1 && o.seen <= level)
  bad('outfit.owned', Array.isArray(o.owned) && unique(o.owned) && o.owned.every((id) => !!garmentById(id)?.from))
  // the level's gifts: no box opened past those the XP reached, those out of turn past the ones in turn (each once, in
  // order); what the level's boxes gave only for its own boxes opened; the levels reached up to this one, each once;
  // what the card told up to this level
  const g = farm.gifts
  const reached = boxesReached(xp.points)
  const isPrize = (p: unknown) => {
    const x = p as Record<string, unknown>
    return (sameKeys(x, ['coins']) && isCount(x.coins) && (x.coins as number) >= 1) || (sameKeys(x, ['item', 'n']) && produceIds.includes(x.item as string) && isCount(x.n, 99) && (x.n as number) >= 1)
  }
  const done = (k: number) => k < g.open || g.also.includes(k)
  bad('gifts', sameKeys(g, ['open', 'also', 'gave', 'came', 'seen']) && isCount(g.open, reached))
  bad('gifts.also', g.also.every((k, i) => isCount(k) && k > g.open && k < reached && (i === 0 || k > g.also[i - 1])) && !g.also.includes(g.open))
  bad('gifts.gave', g.gave.every((e) => sameKeys(e, ['box', 'prize']) && isPrize(e.prize) && done(e.box) && Math.floor(e.box / PER_LEVEL) + 1 === level) && unique(g.gave.map((e) => e.box)))
  bad(
    'gifts.came',
    g.came.length <= CAME_KEPT &&
      g.came.every((e) => sameKeys(e, ['level', 'coins', 'prize']) && isCount(e.coins) && isPrize(e.prize) && isCount(e.level, level) && e.level >= 2) &&
      unique(g.came.map((e) => e.level)),
  )
  bad('gifts.seen', Number.isInteger(g.seen) && g.seen >= 1 && g.seen <= level)
  // the daily gift: the last day claimed (or none), the day it last opened by itself, the day played of the last claim
  // (0: none, or not known), a welcome-back gift waiting only after a claim; the season's week's days taken (none while
  // the day played of the last claim is not known), each what it gave (one prize, or the big one's three)
  const dl = farm.daily
  const day = (v: unknown) => Number.isInteger(v) && (v as number) >= -1
  bad(
    'daily',
    sameKeys(dl, ['last', 'offered', 'at', 'week', 'back']) && day(dl.last) && day(dl.offered) && isCount(dl.at) && typeof dl.back === 'boolean' && (dl.last >= 0 || (dl.at === 0 && !dl.back)),
  )
  bad('daily.week', dl.week.length <= 7 && (dl.at > 0 || dl.week.length === 0) && dl.week.every((d) => Array.isArray(d) && d.length <= 3 && d.every(isPrize)))
  // days played: a count, and the day last played (or none), never past today
  const pl = farm.played
  bad('played', sameKeys(pl, ['days', 'last']) && isCount(pl.days) && Number.isInteger(pl.last) && pl.last >= -1 && pl.last <= calendarDay())
  // the farm's year: begun on a day played from the first to today (today counted, as the farm's first frame of the day
  // counts it), an arrival shown no later than the season it is now
  const ss = farm.season
  const playedToday = pl.days + (pl.last < calendarDay() ? 1 : 0)
  bad(
    'season',
    sameKeys(ss, ['from', 'told']) &&
      Number.isInteger(ss.from) &&
      ss.from >= 1 &&
      ss.from <= Math.max(1, playedToday) &&
      Number.isInteger(ss.told) &&
      ss.told >= -1 &&
      ss.told <= seasonAt(playedToday, ss.from).ordinal,
  )
  // the season road: a road no later than the season now, its XP no more than its end, its stops no more than it reaches
  const sr = farm.seasonRoad
  const nowOrdinal = seasonAt(playedToday, ss.from).ordinal
  bad(
    'seasonRoad',
    sameKeys(sr, ['on', 'xp', 'paid']) && isCount(sr.on, nowOrdinal) && isCount(sr.xp, roadEnd(sr.on)) && isCount(sr.paid, SEASON_ROAD.length) && sr.paid <= stopsReached(roadOf(sr.on), sr.xp),
  )
  // the album: the tiles shown and the pages that gave their garment, known and each once; a page done owns its garment
  const al = farm.album
  bad('album', sameKeys(al, ['seen', 'done']) && unique(al.seen) && al.seen.every(isTile) && unique(al.done) && al.done.every(isPage) && al.done.every((id) => o.owned.includes(albumGarment(id)!.id)))
  // the ladders: a step count each, to its top; the shop's own none until the shop is yours; a tool's upgrades none
  // without the tool
  const l = farm.ladders
  bad('ladders: each ladder', sameKeys(l, LADDER_IDS))
  for (const id of LADDER_IDS) {
    const need = LADDERS[id].needs?.ladder
    bad(`ladders.${id}`, isCount(l[id], LADDERS[id].levels) && (farm.market.owned || !SHOP_LADDERS.includes(id) || l[id] === 0) && (!need || l[need] >= LADDERS[need].levels || l[id] === 0))
  }
  // the tools' skins: each tool's owned once each, in order, its own (a) always; the one worn owned; a tool not the
  // farm's owns its own only, and wears it
  const sk = farm.skins
  bad('skins: each tool', sameKeys(sk, [...TOOL_KINDS]))
  for (const kind of TOOL_KINDS) {
    const t = sk[kind]
    const ok = !!t && sameKeys(t, ['owned', 'worn']) && Array.isArray(t.owned) && json(t.owned) === json(['a', 'b', 'c'].filter((s) => t.owned.includes(s as 'a'))) && t.owned.includes('a')
    bad(`skins.${kind}`, ok && t.owned.includes(t.worn) && (l[toolLadder(kind, 'tool')] >= 1 || (json(t.owned) === '["a"]' && t.worn === 'a')))
  }
  // the shop: every place there can be, those not open empty; an open place a good that sells (kept when sold out) or
  // none, its units up to what a place holds now, its price in range on its step; the till and the countdown; the
  // assistant's wait no longer than his round (none while he is not hired); a shop not yours holds nothing
  const m = farm.market
  bad('market', sameKeys(m, ['owned', 'shelves', 'till', 'nextIn', 'clerkIn']) && typeof m.owned === 'boolean' && m.shelves.length === MAX_PLACES)
  const open = m.owned ? placesOpen(l.places) : 0
  m.shelves.forEach((sh, k) => {
    const { min, max, step } = SHOP.pct
    bad(`market.shelves.${k}: its fields`, sameKeys(sh, ['good', 'units', 'pct']))
    bad(`market.shelves.${k}.good`, sh.good === null || (sellable.includes(sh.good) && k < open))
    bad(`market.shelves.${k}.units`, isCount(sh.units, placeHolds(l.depth)) && (sh.units === 0 || sh.good !== null))
    bad(`market.shelves.${k}.pct`, isWithin(sh.pct, min, max) && Number.isInteger((sh.pct - min) / step))
  })
  bad('market.till', sameKeys(m.till, ['coins', 'goods']) && isCount(m.till.coins) && isCount(m.till.goods) && (m.owned || (m.till.coins === 0 && m.till.goods === 0)))
  bad('market.nextIn', isWithin(m.nextIn, 0, shopperEvery(l.pace)))
  bad('market.clerkIn', isWithin(m.clerkIn, 0, clerkEvery(l.clerk)))
  // the contractor: the day his pieces are for, no more than a day has, each a building material bought or not
  const c = farm.contractor
  bad('contractor', sameKeys(c, ['day', 'offers']) && Number.isInteger(c.day) && c.offers.length <= offersPerDay(l.stock))
  c.offers.forEach((o, k) => bad(`contractor.offers.${k}`, sameKeys(o, ['item', 'sold']) && (ITEMS as string[]).includes(o.item) && typeof o.sold === 'boolean'))
  // the day: seconds of farm time, from 0
  bad('day', sameKeys(farm.day, ['t']) && isWithin(farm.day.t, 0, Number.MAX_VALUE))
  // the week's events: a lucky draw of one or two different goods buyers buy, on a date, or none; the events the news
  // has shown, each once, the last few
  const e = farm.events
  const date = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
  bad('events', sameKeys(e, ['draw', 'seen']))
  bad(
    'events.draw',
    e.draw === null ||
      (sameKeys(e.draw, ['day', 'goods']) &&
        date(e.draw.day) &&
        e.draw.goods.length >= 1 &&
        e.draw.goods.length <= LUCKY_GOODS &&
        unique(e.draw.goods) &&
        e.draw.goods.every((g) => sellable.includes(g))),
  )
  bad('events.seen', e.seen.length <= SEEN_KEPT && unique(e.seen) && e.seen.every((k) => typeof k === 'string' && EVENT_IDS.includes(k.split('@')[0] as never) && date(k.split('@')[1])))
  // the first steps: the step it is on, from the first to past the last, and whether they are over
  bad('firstSteps', sameKeys(farm.firstSteps, ['step', 'over']) && isCount(farm.firstSteps.step, FIRST_STEPS.length) && typeof farm.firstSteps.over === 'boolean')
  // the neighbours' friendships: each a neighbour's met (the story's), its points a count, the hearts whose letter came
  // no more than its points reach
  const met = metOf(farm.story)
  bad(
    'friends',
    Object.entries(farm.friends).every(([id, x]) => isNeighbour(id) && met.includes(id) && !!x && sameKeys(x, ['points', 'told']) && isCount(x.points) && isCount(x.told, heartsOf(x.points))),
  )
  // the story: the chapters done in the table's order, the one on the next of them, sent only with one on
  const st = farm.story
  bad(
    'story',
    sameKeys(st, ['done', 'on', 'sent']) &&
      json(st.done) === json(CHAPTER_IDS.slice(0, st.done.length)) &&
      (st.on === null || st.on === CHAPTER_IDS[st.done.length]) &&
      typeof st.sent === 'boolean' &&
      (st.on !== null || !st.sent),
  )
  // the mailbox: letters of the game's, each once across both, from their own writers, with a gift a save holds; the
  // last read kept
  const letters = [...farm.mail.waiting, ...farm.mail.read]
  bad('mail', sameKeys(farm.mail, ['waiting', 'read']) && farm.mail.waiting.length <= MAIL_WAITING && farm.mail.read.length <= MAIL_KEPT && unique(letters.map((l) => l.id)))
  for (const l of letters)
    bad(
      `mail ${l.id}`,
      (sameKeys(l, ['id', 'from']) || sameKeys(l, ['id', 'from', 'prize'])) && letterOf(l.id)?.from === l.from && (l.prize === undefined || json(savedPrize(l.prize)) === json(l.prize)),
    )
  // the chapter's request: one while a chapter is on and not sent, asking what the chapter asks (no more in than it
  // wants), its writer's, no surprise; none otherwise
  const asking = st.on && !st.sent ? chapterById(st.on) : null
  bad('requests', farm.requests.length === (asking ? 1 : 0))
  for (const o of farm.requests)
    bad(
      'requests: the chapter on',
      !!asking &&
        sameKeys(o, ['id', 'lines', 'coins', 'surprise', 'from', 'chapter']) &&
        o.chapter === asking.id &&
        o.from === asking.who &&
        o.surprise === false &&
        isCount(o.coins) &&
        o.coins >= 1 &&
        json(o.lines.map((l) => [l.good, l.want])) === json(asking.ask.map((a) => [a.good, a.n])) &&
        o.lines.every((l) => isCount(l.have, l.want)),
    )
  // the sales book: its days the oldest first, each once, within the two weeks up to today, none empty; each tally two
  // counts, not both 0, of a good at a place it can be sold (a building material only to the contractor)
  const days = farm.ledger.days.map((d) => d.day)
  const today = calendarDay()
  bad(
    'ledger',
    sameKeys(farm.ledger, ['days']) && json([...days].sort((a, b) => a - b)) === json(days) && unique(days) && days.every((d) => Number.isInteger(d) && d <= today && d > today - LEDGER_DAYS),
  )
  for (const d of farm.ledger.days) {
    bad(`ledger.${d.day}`, sameKeys(d, ['day', 'sold']) && Object.keys(d.sold).length > 0)
    for (const [good, places] of Object.entries(d.sold)) {
      bad(`ledger.${d.day}.${good}`, produceIds.includes(good) && Object.keys(places ?? {}).length > 0)
      for (const [ch, t] of Object.entries(places ?? {}))
        bad(`ledger.${d.day}.${good}.${ch}`, soldAt(good as ProduceId, ch as Channel) && Array.isArray(t) && t.length === 2 && isCount(t[0]) && isCount(t[1]) && t[0] + t[1] > 0)
    }
  }
  // the treasure chests: one, and one more for each step of their ladder, each standing or on its way; a standing one
  // at a spot there is, no two at one; each wait within the rule's; the spot emptied last one there is, with no chest
  // on it (the next never appears there); how many were opened a count. (Nothing of the layout stands on one:
  // placeProblems, where every place, bed and piece must fit.)
  const chests = farm.chests
  const spots = CHEST_SPOTS.map((s) => s.id)
  bad('chests', sameKeys(chests, ['at', 'wait', 'last', 'opened']) && Array.isArray(chests.at) && Array.isArray(chests.wait) && chests.at.length + chests.wait.length === 1 + l.chests)
  bad('chests.at', unique(chests.at) && chests.at.every((id) => spots.includes(id)))
  bad(
    'chests.wait',
    chests.wait.every((w) => isWithin(w, 0, CHEST.wait)),
  )
  bad('chests.last', chests.last === null || (spots.includes(chests.last) && !chests.at.includes(chests.last)))
  bad('chests.opened', isCount(chests.opened) && (chests.opened > 0 || chests.last === null))
  // the old corner of the park: a whole number of presses, no more than there are
  bad('corner', isCount(farm.corner) && farm.corner <= CORNER_WHOLE)
  // driving: the special order (none, or one as the board's are, with no sender and no surprise) and its clock, never
  // longer than the wait between two; the race's record, its medal what its best time earns
  const sp = farm.special
  bad('special', sameKeys(sp, ['next', 'order', 'sent', 'tips']) && isWithin(sp.next, 0, SPECIAL.every) && isCount(sp.sent))
  // (its tip paid once over, or as many times as an event can be worth; once with no order)
  bad('special.tips', isWithin(sp.tips, 1, TIMES_MOST) && (sp.order !== null || sp.tips === 1))
  if (sp.order) {
    const o = sp.order
    bad('special.order', sameKeys(o, ['id', 'lines', 'coins', 'surprise']) && isCount(o.coins, 99_999) && o.coins >= 1 && o.surprise === false)
    bad('special.order: one to nine goods, each once', o.lines.length >= 1 && o.lines.length <= 9 && unique(o.lines.map((l) => l.good)))
    for (const l of o.lines) bad(`special.order.${l.good}`, sellable.includes(l.good) && isCount(l.want) && l.want >= 1 && isCount(l.have, l.want))
  } else bad('special.order: none', sp.order === null)
  const rc = farm.race
  bad('race', sameKeys(rc, ['best', 'medal', 'runs', 'paidDay', 'paidN']) && isCount(rc.runs) && isCount(rc.paidDay) && isCount(rc.paidN, RACE.paid))
  bad('race.best: none, or a time a race can take', rc.best === 0 || (isCount(rc.best, 3_600_000) && rc.best >= RACE.floor))
  bad('race.medal: what the best time earns', rc.medal === (rc.best ? RACE.times.filter((t) => rc.best <= t).length : 0))
  // the wilds: the bag's goods known, no more than it has places; twelve glades at most, each one the wild country has,
  // once each, no riper than ripe; what was picked, and each sight's find taken, once each, on its way back; six houses, asking only where the door is
  // open and never longer than a request stands; the caravan's rest and its run within their numbers, a run only while
  // you are there; the landmarks known ones
  const w = farm.wilds
  bad('wilds', sameKeys(w, ['bag', 'spots', 'picked', 'taken', 'houses', 'ties', 'desert', 'seen', 'done']))
  const holds = WILDS.bag + WILDS.bagStep * l.bag + WILDS.bagBigStep * l['bag-big']
  const bagged = Object.entries(w.bag)
  bad('wilds.bag', bagged.every(([id, n]) => produceIds.includes(id) && isCount(n) && n! > 0) && bagged.reduce((n, [, k]) => n + k!, 0) <= holds)
  const cellOk = (at: string) => {
    const c = cellFrom(at)
    return !!c && Math.abs(c.x) <= WILDS.far && Math.abs(c.z) <= WILDS.far
  }
  bad('wilds.spots', w.spots.length <= WILDS.spots && unique(w.spots.map((s) => s.at)))
  for (const s of w.spots) {
    bad(`wilds.spots.${s.at}`, sameKeys(s, ['at', 'crop', 'n', 't']) && cellOk(s.at) && !!gladeAt(s.at) && isCrop(s.crop) && isCount(s.n, WILDS.places) && s.n >= 1)
    bad(`wilds.spots.${s.at}.t`, isCrop(s.crop) && isWithin(s.t, 0, Math.max(WILDS.growLeast, cropById(s.crop).growSeconds)))
  }
  bad(
    'wilds.picked',
    w.picked.length <= WILDS.pickedKept && unique(w.picked.map((p) => p.at)) && w.picked.every((p) => cellOk(p.at) && !!forageAt(p.at) && isWithin(p.left, 0, WILDS.regrow) && p.left > 0),
  )
  bad('wilds.taken', w.taken.length <= WILDS.takenKept && unique(w.taken.map((p) => p.at)) && w.taken.every((p) => cellOk(p.at) && !!sightAt(p.at) && isWithin(p.left, 0, WILDS.refind) && p.left > 0))
  bad('wilds.houses', w.houses.length === WILDS.houses)
  bad('wilds.ties', w.ties.length === WILDS.houses && w.ties.every((t, k) => sameKeys(t, ['favours', 'wishes']) && isCount(t.favours) && isCount(t.wishes, VILLAGERS[VILLAGER_IDS[k]].wishes.length)))
  w.houses.forEach((h, k) => {
    const open = k <= l.village
    bad(`wilds.houses.${k}: closed, it asks for nothing`, open || (h.ask === null && h.left === 0))
    bad(`wilds.houses.${k}.left`, isWithin(h.left, 0, h.ask ? WILDS.stands[l.patience] : WILDS.quiet[1]))
    if (!h.ask) return
    const goods = h.ask.lines.map((x) => x.good)
    bad(
      `wilds.houses.${k}.ask`,
      sameKeys(h.ask, h.ask.wish === undefined ? ['lines', 'coins', 'thing'] : ['lines', 'coins', 'thing', 'wish']) &&
        goods.length >= 1 &&
        goods.length <= 3 &&
        unique(goods) &&
        isCount(h.ask.coins, WILDS.payMost) &&
        h.ask.coins >= 1,
    )
    bad(
      `wilds.houses.${k}.lines`,
      h.ask.lines.every((x) => sellable.includes(x.good) && isCount(x.want, 99) && x.want >= 1),
    )
    bad(`wilds.houses.${k}.wish`, h.ask.wish === undefined || h.ask.wish === w.ties[k].wishes)
    bad(`wilds.houses.${k}.thing`, json(savedPrize(h.ask.thing)) === json(h.ask.thing))
  })
  const desert = w.desert
  bad('wilds.desert', sameKeys(desert, ['wait', 'last', 'run']) && isWithin(desert.wait, 0, WILDS.wait) && [null, 'train', 'map', 'lamps'].includes(desert.last))
  if (desert.run) {
    const { kind, found } = desert.run
    const size = { train: WILDS.camels, map: WILDS.digs, lamps: WILDS.lamps }[kind]
    // (the lamps' clock: what it began with, and what each lamp lit has given back)
    const most = { train: WILDS.train, map: 0, lamps: WILDS.lampsClock + WILDS.lampGives * Math.min(found.length, WILDS.lamps - 1) }[kind]
    bad('wilds.run', farm.place === 'wilds' && ['train', 'map', 'lamps'].includes(kind) && isCount(desert.run.seed) && isWithin(desert.run.left, 0, most))
    bad('wilds.run: the lamps lit in their order', kind !== 'lamps' || found.every((k, i) => k === i))
    bad('wilds.run.found', unique(desert.run.found.map(String)) && desert.run.found.every((k) => isCount(k, size - 1)))
  }
  bad('wilds.seen', unique(w.seen) && w.seen.every((id) => LANDMARKS.includes(id)))
  bad('wilds.done', sameKeys(w.done, ['planted', 'foraged', 'helped', 'train', 'map', 'lamps']) && Object.values(w.done).every((n) => isCount(n)))
  // you are on a map there is, in the house only once it is yours
  bad('place', farm.place === 'farm' || farm.place === 'track' || farm.place === 'wilds' || (farm.place === 'home' && farm.apartment.owned))
  // your car: the paints it owns the dealer's own, each once, red always among them; the one it wears one it owns
  const { owned: paints, worn } = farm.car
  bad('car', sameKeys(farm.car, ['owned', 'worn']) && unique(paints) && paints.every((id) => Object.hasOwn(CAR_PAINTS, id)) && paints.includes('red'))
  bad('car.worn: a paint it owns', paints.includes(worn))
  // the farm's charm: the highest rank told, one there is
  bad('charm', sameKeys(farm.charm, ['told']) && isCount(farm.charm.told, RANKS.length - 1))
  return out
}

/** What breaks a rule of where things stand: the farm's places, the land, the furniture (nothing: an empty list). */
export function placeProblems(): string[] {
  const out: string[] = []
  const bad = (what: string, ok: boolean) => {
    if (!ok) out.push(what)
  }
  const { places, land, beds, decor } = farm.layout
  bad('layout: every place', sameKeys(places, PLACE_IDS))
  // (a machine not bought is not on the farm: its spot is free, and it finds one as it is bought)
  const away = placesAway()
  for (const id of PLACE_IDS) bad(`layout.places.${id} fits`, [0, 1, 2, 3].includes(places[id].rot) && (away.includes(id) || canPlace(farm.layout, id, places[id]).ok))
  // every built bed where it fits; one not built where it was staked out (a field's plot on a meadow not bought yet lies
  // off the land)
  bad('layout.beds: one for each bed', beds.length === BEDS.length)
  beds.forEach((p, i) => {
    if (farm.beds[i].built) bad(`layout.beds.${i} fits`, [0, 1, 2, 3].includes(p.rot) && canPlaceBed(farm.layout, i, p).ok)
    if (!farm.beds[i].built) bad(`layout.beds.${i}: not built, where it was staked out`, json(p) === json(bedHome(i)))
  })
  // each piece of decoration a kind of the shop's, with an id of its own, where it fits; the store a count of each kind,
  // no kind owning more than its most
  bad('layout.decor: ids once each, under the next', unique(decor.map((d) => d.id)) && decor.every((d) => Number.isSafeInteger(d.id) && d.id >= 1 && d.id < farm.layout.next))
  for (const d of decor)
    bad(
      `layout.decor.${d.id} fits`,
      isShopKind(d.kind) &&
        // a look (a paint) only one of its kind's own, kept as the loader keeps it (src/farm/layout.ts)
        (d.look === undefined ? sameKeys(d, ['id', 'kind', 'x', 'z', 'rot']) : sameKeys(d, ['id', 'kind', 'x', 'z', 'rot', 'look']) && isLookOf(d.kind, d.look)) &&
        [0, 1, 2, 3].includes(d.rot) &&
        canPlaceThing(farm.layout, { kind: 'decor', id: d.id }, d).ok,
    )
  bad('layout.stored: a count of each kind', sameKeys(farm.layout.stored, Object.keys(FARM_SHOP)))
  for (const [kind, n] of Object.entries(farm.layout.stored)) bad(`layout.stored.${kind}`, isCount(n) && n + decor.filter((d) => d.kind === kind).length <= mostOf(kind as ShopKind))
  bad(
    'layout.land: fields, once each, bought in order',
    land.every((id) => PARCEL_IDS.includes(id)) && unique(land) && land.every((id) => !PARCELS[id].after || PARCELS[id].after!.some((a) => land.includes(a))),
  )
  const { pieces, stored, next } = farm.home
  const ids = pieces.map((p) => p.id)
  bad('home.pieces: ids once each', unique(ids))
  const built = new Map(defaultHome().pieces.map((p) => [p.id, p]))
  for (const p of pieces) {
    if (!isKind(p.type)) bad(`home.pieces.${p.id}: a kind of the catalogue`, false)
    else if (PIECES[p.type].fitted) bad(`home.pieces.${p.id}: fitted, where it was built`, json(p) === json(built.get(p.id)))
    else bad(`home.pieces.${p.id} fits`, [0, 1, 2, 3].includes(p.rot) && canPlacePiece(farm.home, p).ok)
  }
  // the kitchen's fitted pieces always stand where they were built (they cannot be bought again)
  const standing = new Set(pieces.map(json))
  for (const d of built.values()) if (PIECES[d.type].fitted) bad(`home: the ${d.id} stands`, standing.has(json(d)))
  for (const room of Object.keys(ROOMS) as RoomId[]) bad(`home: ${room} within what it may draw`, roomWeight(farm.home, room) <= ROOM_WEIGHT)
  // blocking the way is the player's choice (a word, never a refusal): nothing about reach here
  // the shell: every opening on a wall it may be on, apart from the rest, the garden door open; known paints and floors
  const { shell } = farm.home
  bad(
    'home.shell: every opening',
    sameKeys(
      shell.openings,
      OPENINGS.map((o) => o.id),
    ),
  )
  for (const o of OPENINGS) bad(`home.shell.openings.${o.id} fits`, !!shell.openings[o.id] && openingProblem(shell, o.id, shell.openings[o.id]) === null)
  for (const room of Object.keys(ROOMS) as RoomId[]) {
    bad(`home.shell.paint.${room}: a paint or as built`, shell.paint[room] === null || !!paintById(shell.paint[room]))
    bad(`home.shell.floors.${room}: a floor`, !!floorById(shell.floors[room]))
  }
  // each screen on a wall of its own room
  for (const d of built.values())
    if (PIECES[d.type].keep)
      bad(
        `home: the ${d.id} hangs`,
        pieces.some((p) => p.id === d.id && pieceRoom(p) === pieceRoom(d)),
      )
  bad('home.stored: kinds of the catalogue', stored.every(isKind))
  bad('home.next counts', isCount(next) && next >= 1)
  // the next piece taken out of storage gets an id of its own
  const taken = PIECE_TYPES.some((t) => ids.includes(`${t}-${next}`))
  bad('home.next: a new id', !taken)
  return out
}

// ───────────────────────────── the rules between two moments ─────────────────────────────

/** What a farm has done, bought and been told, as counts: none of them ever falls, whatever is played (a farm is only
 *  started over by choice). Read before a move, held after it: `movedBack`. (Left out on purpose: `ties.favours`, set
 *  back as a wish is passed on.) */
export interface Marks {
  counts: Record<string, number>
  /** the race's best time (ms; 0: none yet) */
  best: number
}

export function marksNow(): Marks {
  const counts: Record<string, number> = {
    'xp.points': farm.xp.points,
    'xp.paid': farm.xp.paid,
    'gifts.open': farm.gifts.open,
    'chests.opened': farm.chests.opened,
    corner: farm.corner,
    'race.runs': farm.race.runs,
    'race.medal': farm.race.medal,
    'special.sent': farm.special.sent,
    'played.days': farm.played.days,
    'story.done': farm.story.done.length,
    'charm.told': farm.charm.told,
    'outfit.owned': farm.outfit.owned.length,
    'car.owned': farm.car.owned.length,
    'wilds.seen': farm.wilds.seen.length,
    queueLevel: farm.queueLevel,
    paceLevel: farm.paceLevel,
    land: farm.layout.land.length,
    planted: farm.planted.length,
    made: farm.made.length,
  }
  const each = (at: string, of: object) => {
    for (const [k, n] of Object.entries(of)) counts[`${at}.${k}`] = Number(n)
  }
  each('stats', farm.stats)
  each('got', farm.got)
  each('goals', farm.goals)
  each('wilds.done', farm.wilds.done)
  each('ladders', farm.ladders)
  each('storage', farm.storage)
  each('office', farm.office)
  each('expansions', farm.expansions)
  farm.wilds.ties.forEach((t, k) => (counts[`wilds.ties.${k}.wishes`] = t.wishes))
  for (const id of MACHINE_IDS) {
    counts[`machines.${id}.owned`] = Number(farm.machines[id].owned)
    counts[`machines.${id}.capacity`] = farm.machines[id].capacity
    counts[`machines.${id}.worked`] = farm.machines[id].worked
  }
  // (an animal is never sold; a fruit tree or bush put into the store takes its producer's count down with it)
  for (const id of PRODUCER_IDS) if (PRODUCERS[id].herd && !(BEARER_KINDS as string[]).includes(id)) counts[`producers.${id}.animals`] = farm.producers[id].animals
  for (const kind of TOOL_KINDS) counts[`skins.${kind}`] = farm.skins[kind].owned.length
  return { counts, best: farm.race.best }
}

/** What went back since `was`: a count that fell, a best time that got worse or was lost (nothing: an empty list). */
export function movedBack(was: Marks): string[] {
  const now = marksNow()
  const out = Object.entries(was.counts)
    .filter(([k, n]) => !(now.counts[k] >= n))
    .map(([k, n]) => `${k} fell from ${n} to ${now.counts[k]}`)
  if (was.best > 0 && !(now.best > 0 && now.best <= was.best)) out.push(`race.best got worse: ${was.best} to ${now.best}`)
  return out
}

/** Where two values of a save differ, by path (an object's keys in any order). */
function differences(was: unknown, now: unknown, at: string): string[] {
  if (Object.is(was, now)) return []
  if (!was || !now || typeof was !== 'object' || typeof now !== 'object') return [`${at}: ${json(was)} became ${json(now)}`]
  const [a, b] = [was as Record<string, unknown>, now as Record<string, unknown>]
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differences(a[k], b[k], `${at}.${k}`))
}

/** What a farm saved (`was`) and loaded again at the same moment has different when it is saved again (`now`): nothing,
 *  but the moment, the special order's key (a new one each load, as every order's), the order the fields were
 *  bought in, the sights were seen in and the album's tiles were found in (a save is read in the tables' own: nothing
 *  asks which came first), and what a load is meant to end — a
 *  challenge of the desert left by it is over and paid (so nothing is compared), the track and the wilds are left for
 *  the farm (the bag put away there on its next step). A new farm still on its first steps that has sent no order finds
 *  the starter order on its board again (src/farm/state/orders.ts, starterOrderIn): its board is not compared. */
export function changedByReload(was: Record<string, unknown>, now: Record<string, unknown>): string[] {
  if ((was.wilds as typeof farm.wilds).desert.run) return []
  const as = (save: Record<string, unknown>) => {
    const special = save.special as typeof farm.special
    const layout = save.layout as typeof farm.layout
    const wilds = save.wilds as typeof farm.wilds
    const album = save.album as typeof farm.album
    return {
      ...save,
      layout: { ...layout, land: [...layout.land].sort() },
      wilds: { ...wilds, seen: [...wilds.seen].sort() },
      album: { ...album, seen: [...album.seen].sort(), done: [...album.done].sort() },
      time: 0,
      place: save.place === 'home' ? 'home' : 'farm',
      special: { ...special, order: special.order && { ...special.order, id: 0 } },
    }
  }
  const starter = !(was.firstSteps as typeof farm.firstSteps).over && (was.stats as typeof farm.stats).sent === 0
  return differences(as(was), as(now), 'save').filter((d) => !starter || !d.startsWith('save.orders'))
}
