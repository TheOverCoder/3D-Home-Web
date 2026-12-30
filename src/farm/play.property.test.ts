// @vitest-environment happy-dom
import fc from 'fast-check'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { PIECE_TYPES } from '../home/catalogue'
import { FLOORS, OPENINGS, PAINTS } from '../home/shell'
import { ROOMS, type RoomId } from '../data/layout'
import { endsWithin } from '../lib/endsWithin'
import { CAR_PAINTS, type PaintId } from './carPaints'
import { BEDS, CROPS, ITEMS, LADDER_IDS, LEVELS, MACHINES, MACHINE_IDS, OFFICE_UPGRADES, PRODUCE, PRODUCER_IDS, STORE_IDS, TOOL_KINDS, UPGRADES } from './data'
import { SHOP, type ShopKind } from './decor'
import { GOAL_IDS } from './goals'
import { PARCEL_IDS, PLACE_IDS } from './layout'
import { GARMENTS } from './outfit'
import { changedByReload, farmProblems, marksNow, movedBack, placeProblems, type Marks } from './rules.check'
import { SKIN_STYLES } from './skins'
import * as S from './state'
import { RUN_KINDS, WILDS, type RunKind } from './wilds'
import { setMood } from './mood'
import { CURVE, xpAt } from './xp'
import { forageAt, gladeAt, LANDMARKS } from '../wilds/places'
import { sightAt } from '../wilds/sights'
import { GLADES, WILD_CELLS, richSave, savedNow, seeded, startFrom } from './testSaves'

// The random player: thousands of moves on a farm, in any order a finger could make them — every action the game has
// (the very functions the action button and the panels call), with whatever it is given, between ticks of the clock and
// times away and saves loaded again — and after every move each rule a farm keeps still holds (./rules.check.ts: the
// save's own rules, number by number, and where things stand), the coins whole and never below nothing, the XP never
// falling, nothing thrown. Seeded: the same moves every run; `FC_RUNS=2000 npx vitest run play.property` plays more,
// `FC_SEED=7` other moves, `FC_STEPS=120` longer games. A failure prints the shortest list of moves that breaks it (and
// its seed). A new action fails the last test here until it is played.

const RUNS = Number(process.env.FC_RUNS) || 60
const SEED = Number(process.env.FC_SEED) || 20261130
/** The most moves a game has. */
const STEPS = Number(process.env.FC_STEPS) || 30
/** Time for a test's runs: about 0.2 s a game of thirty moves alone; a busy runner, or Node's coverage over every file
 *  at once, several times that. A hang within a move is caught by that move's own limit: this only bounds the whole. */
const TIME = 60_000 + RUNS * 1_500 * Math.max(1, STEPS / 30)
const NOW = Date.UTC(2026, 10, 10, 12)
/** Long enough for any move (an hour's tick is the longest), short enough that one that never ends fails the run. */
const LIMIT = 4000

/** Something a move is given at random, from the game's own tables (a few odd values too: the game must refuse them). */
const pick = <T>(list: readonly T[]) => fc.constantFrom(...list)
const crop = pick(CROPS.map((c) => c.id))
const bed = fc.integer({ min: -1, max: BEDS.length })
const beds = fc.uniqueArray(fc.integer({ min: 0, max: BEDS.length - 1 }), { maxLength: 6 })
const good = pick(PRODUCE.map((p) => p.id))
const machine = pick(MACHINE_IDS)
const recipe = fc.integer({ min: 0, max: 5 })
const index = fc.integer({ min: -1, max: 12 })
const kind = pick(Object.keys(SHOP) as ShopKind[])
const at = fc.record({ x: fc.double({ min: -40, max: 40, noNaN: true }), z: fc.double({ min: -40, max: 40, noNaN: true }), rot: fc.integer({ min: 0, max: 3 }) })
const room = pick(Object.keys(ROOMS) as RoomId[])
const opening = pick(OPENINGS).chain((o) => fc.record({ id: fc.constant(o.id), run: pick(o.runs), centre: fc.double({ min: -6, max: 6, noNaN: true }), closed: fc.boolean() }))

/** Every move the random player makes: a name, what it is given, and what it does with the game's own functions. Moves
 *  about something that exists only once played (a buyer in line, a piece standing, a letter waiting) pick it by place. */
const at0 = <T>(list: readonly T[], k: number) => (list.length ? list[((k % list.length) + list.length) % list.length] : undefined)
type Move = { name: string; args: fc.Arbitrary<unknown[]>; play: (...args: never[]) => unknown }
const move = <A extends unknown[]>(name: string, args: fc.Arbitrary<A>, play: (...a: A) => unknown): Move => ({ name, args, play: play as Move['play'] })
const none = fc.constant([] as [])

// (places of the wild country near its gate, that have a glade or a small thing, and one that has neither)
const cells = WILD_CELLS
const glade = pick([...GLADES, cells.find((c) => !gladeAt(c))!])
const forage = pick([...cells.filter((c) => forageAt(c)).slice(0, 14), cells.find((c) => !forageAt(c))!])
const sight = pick([...cells.filter((c) => sightAt(c)).slice(0, 14), '9999999,0'])
const house = fc.integer({ min: -1, max: 6 })

const MOVES: Move[] = [
  // the beds
  move('plant', fc.tuple(bed, crop), (i, c) => S.plant(i, c)),
  move('plantBeds', fc.tuple(beds, crop), (b, c) => S.plantBeds(b, c)),
  move('water', fc.tuple(bed), (i) => S.water(i)),
  move('waterBeds', fc.tuple(beds), (b) => S.waterBeds(b)),
  move('harvest', fc.tuple(bed), (i) => S.harvest(i)),
  move('harvestBeds', fc.tuple(beds), (b) => S.harvestBeds(b)),
  move('buildBed', fc.tuple(bed), (i) => S.buildBed(i)),
  move('fixBed', fc.tuple(bed, fc.option(crop)), (i, c) => S.fixBed(i, c)),
  move('moveBed', fc.tuple(bed, at), (i, to) => S.moveBed(i, to)),
  move('sendBedHome', fc.tuple(bed), (i) => S.sendBedHome(i)),
  // the animals, their tools and skins
  move('collect', fc.tuple(pick(PRODUCER_IDS), fc.integer({ min: 0, max: 8 })), (id, i) => S.collect(id, i)),
  move('toolTake', fc.tuple(pick(TOOL_KINDS), fc.option(fc.integer({ min: 0, max: 8 }), { nil: undefined })), (k, spot) => S.toolTake(k, spot)),
  move('buySkin', fc.tuple(pick(TOOL_KINDS), pick(SKIN_STYLES)), (k, s) => S.buySkin(k, s)),
  move('wearSkin', fc.tuple(pick(TOOL_KINDS), pick(SKIN_STYLES)), (k, s) => S.wearSkin(k, s)),
  // the machines
  move('addJob', fc.tuple(machine, recipe), (id, r) => {
    const rec = at0(MACHINES[id].recipes, r)
    if (rec) S.addJob(id, rec.id)
  }),
  move('removeJob', fc.tuple(machine, index), (id, k) => S.removeJob(id, k)),
  move('moveJob', fc.tuple(machine, index, index), (id, a, b) => S.moveJob(id, a, b)),
  move('collectMachine', fc.tuple(machine), (id) => S.collectMachine(id)),
  move('buySlot', fc.tuple(machine), (id) => S.buySlot(id)),
  move('buyMachine', fc.tuple(machine), (id) => S.buyMachine(id)),
  // the line at the gate
  move('acceptOffer', fc.tuple(index), (k) => {
    const v = at0(S.inLine(), k)
    if (v) S.acceptOffer(v.id)
  }),
  move('declineOffer', fc.tuple(index), (k) => {
    const v = at0(S.inLine(), k)
    if (v) S.declineOffer(v.id)
  }),
  move('sellAll', none, () => S.sellAll()),
  // orders, the office, the neighbours' requests and letters
  move('fillOrder', fc.tuple(index), (k) => S.fillOrder(k)),
  move('sendOrder', fc.tuple(index), (k) => S.sendOrder(k)),
  move('declineOrder', fc.tuple(index), (k) => S.declineOrder(k)),
  move('undoDecline', fc.tuple(index), (k) => S.undoDecline(k)),
  move('fillRequest', fc.tuple(index), (k) => S.fillRequest(k)),
  move('sendRequest', fc.tuple(index), (k) => S.sendRequest(k)),
  move('buyOffice', fc.tuple(pick(Object.keys(OFFICE_UPGRADES) as (keyof typeof OFFICE_UPGRADES)[])), (id) => S.buyOffice(id)),
  move('readLetter', fc.tuple(index), (k) => {
    const l = at0(S.farm.mail.waiting, k)
    if (l) S.readLetter(l.id)
  }),
  // the shop, the land, the places, the silo and the barn
  move('buy', fc.tuple(pick(UPGRADES.map((u) => u.id))), (id) => S.buy(id)),
  move('buyLand', fc.tuple(pick(PARCEL_IDS)), (id) => S.buyLand(id)),
  move('buyLadder', fc.tuple(pick(LADDER_IDS)), (id) => S.buyLadder(id)),
  move('movePlace', fc.tuple(pick(PLACE_IDS), at), (id, to) => S.movePlace(id, to)),
  move('sendHome', fc.tuple(pick(PLACE_IDS)), (id) => S.sendHome(id)),
  move('upgradeStore', fc.tuple(pick(STORE_IDS)), (id) => S.upgradeStore(id)),
  move('makeRoom', fc.tuple(pick(STORE_IDS)), (id) => S.makeRoom(id)),
  // the market, its manager, its shelves and till
  move('sellToManager', fc.tuple(good), (g) => S.sellToManager(g)),
  move('sellAllToManager', none, () => S.sellAllToManager()),
  move('buyMarket', none, () => S.buyMarket()),
  move('fillPlace', fc.tuple(index, good, fc.integer({ min: -1, max: 5 })), (k, g, n) => S.fillPlace(k, g, n)),
  move('restockPlaces', fc.tuple(fc.array(index, { maxLength: 4 })), (ks) => S.restockPlaces(ks)),
  move('emptyPlace', fc.tuple(index), (k) => S.emptyPlace(k)),
  move('setPlaceGood', fc.tuple(index, good), (k, g) => S.setPlaceGood(k, g)),
  move('stockShelves', none, () => S.stockShelves()),
  move('fillFree', none, () => S.fillFree()),
  move('setPlacePrice', fc.tuple(index, fc.integer({ min: -50, max: 250 })), (k, pct) => S.setPlacePrice(k, pct)),
  move('takeTill', none, () => S.takeTill()),
  // the contractor, the estate office, the car
  move('sellToContractor', fc.tuple(pick(ITEMS)), (item) => S.sellToContractor(item)),
  move('buyFromContractor', fc.tuple(index), (k) => S.buyFromContractor(k)),
  move('buyApartment', none, () => S.buyApartment()),
  move('driveTo', fc.tuple(pick(['farm', 'home', 'track', 'wilds'] as const)), (to) => S.driveTo(to)),
  // driving: the special order filled, declined, delivered (in any time, with any knocks) or failed; a race finished
  move('fillSpecial', fc.tuple(), () => S.fillSpecial()),
  move('declineSpecial', fc.tuple(), () => S.declineSpecial()),
  move('undoSpecial', fc.tuple(), () => S.undoSpecial()),
  move('deliverSpecial', fc.tuple(fc.double({ min: -5, max: 900, noNaN: true }), fc.integer({ min: 0, max: 6 })), (t, knocks) => S.deliverSpecial(t, knocks)),
  move('failSpecial', fc.tuple(), () => S.failSpecial()),
  move('finishRace', fc.tuple(fc.double({ min: 0, max: 400_000, noNaN: true })), (ms) => S.finishRace(ms)),
  move('buyPaint', fc.tuple(pick(Object.keys(CAR_PAINTS) as PaintId[])), (id) => S.buyPaint(id)),
  move('wearPaint', fc.tuple(pick(Object.keys(CAR_PAINTS) as PaintId[])), (id) => S.wearPaint(id)),
  // a treasure chest opened: any of those standing (the next appears by itself as the farm goes on)
  move('openChest', fc.tuple(index), (k) => {
    const id = at0(S.farm.chests.at, k)
    if (id) S.openChest(id)
  }),
  // the old corner of the park: its next press
  move('tendCorner', none, () => S.tendCorner()),
  // the wilds: planting, gathering and picking in the wild country, the bag, the village's requests, the desert's runs
  move('plantWild', fc.tuple(glade, crop), (c, id) => S.plantWild(c, id)),
  move('harvestWild', fc.tuple(glade), (c) => S.harvestWild(c)),
  move('pickWild', fc.tuple(forage), (c) => S.pickWild(c)),
  move('takeFind', fc.tuple(sight), (c) => S.takeFind(c)),
  move('bagHome', none, () => S.bagHome()),
  move('giveAsk', fc.tuple(house), (k) => S.giveAsk(k)),
  move('passAsk', fc.tuple(house), (k) => S.passAsk(k)),
  // (the caravan having had any of its challenges last, or none: each of them is met)
  move('startRun', fc.tuple(fc.constantFrom<RunKind | null>(null, ...RUN_KINDS)), (last) => {
    if (!S.farm.wilds.desert.run) S.farm.wilds.desert.last = last
    S.startRun()
  }),
  // (any of them, there or not; or the next, as the lamps are lit)
  move('findInRun', fc.tuple(fc.option(fc.integer({ min: -1, max: 7 }))), (k) => S.findInRun(k ?? S.farm.wilds.desert.run?.found.length ?? 0)),
  move('tickRun', fc.tuple(pick([1 / 60, 30, 400])), (dt) => S.tickRun(dt)),
  move('endRun', none, () => S.endRun()),
  move('sawLandmark', fc.tuple(pick(LANDMARKS)), (id) => S.sawLandmark(id)),
  // the farm's decoration
  move('buyDecor', fc.tuple(kind), (k) => S.buyDecor(k)),
  move('placeDecor', fc.tuple(kind, at), (k, to) => S.placeDecor(k, to)),
  move('moveDecor', fc.tuple(index, at), (k, to) => {
    const d = at0(S.farm.layout.decor, k)
    if (d) S.moveDecor(d.id, to)
  }),
  move('storeDecor', fc.tuple(index), (k) => {
    const d = at0(S.farm.layout.decor, k)
    if (d) S.storeDecor(d.id)
  }),
  move('paintDecor', fc.tuple(index, fc.integer({ min: -1, max: 4 })), (k, t) => {
    const d = at0(S.farm.layout.decor, k)
    if (d) S.paintDecor(d.id, at0(SHOP[d.kind].tints ?? [], t) ?? null)
  }),
  // the house: its furniture, openings, paint and floors, undone
  move('buyPiece', fc.tuple(pick(PIECE_TYPES)), (t) => S.buyPiece(t)),
  move('placeStored', fc.tuple(pick(PIECE_TYPES), at), (t, to) => S.placeStored(t, to)),
  move('movePiece', fc.tuple(index, at), (k, to) => {
    const p = at0(S.farm.home.pieces, k)
    if (p) S.movePiece(p.id, to)
  }),
  move('storePiece', fc.tuple(index), (k) => {
    const p = at0(S.farm.home.pieces, k)
    if (p) S.storePiece(p.id)
  }),
  move('moveOpening', fc.tuple(opening), (o) => S.moveOpening(o.id, { run: o.run, centre: o.centre, closed: o.closed })),
  move('paintRoom', fc.tuple(room, fc.option(pick(PAINTS.map((p) => p.id)))), (r, p) => S.paintRoom(r, p)),
  move('floorRoom', fc.tuple(room, pick(FLOORS.map((f) => f.id))), (r, f) => S.floorRoom(r, f)),
  move('restoreHome', none, () => S.restoreHome(structuredClone(S.farm.home), 0)),
  // levels, gifts, goals, the wardrobe, the daily gift, the first steps
  move('claimLevel', none, () => S.claimLevel()),
  move('openGifts', none, () => S.openGifts()),
  move('claimGoal', fc.tuple(pick(GOAL_IDS)), (id) => S.claimGoal(id)),
  move('wearGarment', fc.tuple(pick(GARMENTS.map((g) => g.id))), (id) => S.wearGarment(id)),
  move('claimToday', none, () => S.claimToday()),
  move('claimDaily', none, () => S.claimDaily()),
  move('offerDaily', none, () => S.offerDaily()),
  move('drawLucky', none, () => S.drawLucky()),
  move('skipSteps', none, () => S.skipSteps()),
  move('resumeSteps', none, () => S.resumeSteps()),
  // what a panel marks as seen as it opens or closes
  move('sawLevel', none, () => S.sawLevel()),
  move('sawWardrobe', none, () => S.sawWardrobe()),
  move('sawAlbum', none, () => S.sawAlbum()),
  move('sawNews', none, () => S.sawNews()),
  move('arrivalShown', none, () => S.arrivalShown()),
  move('tellCharm', none, () => S.tellCharm()),
  move('clearAwaySummary', none, () => S.clearAwaySummary()),
  move('forgetAway', none, () => S.forgetAway()),
  move('forgetContractorWalk', none, () => S.forgetContractorWalk()),
  move('forgetWalkers', none, () => S.forgetWalkers()),
  // time: a frame, a minute, an hour; the page closed and opened again; the save written and loaded again
  move('tick', fc.tuple(pick([1 / 60, 0.25, 1, 5, 60, 600, 3600])), (dt) => S.tick(dt)),
  move('cameBack', fc.tuple(pick([30, 600, 3600, 6 * 3600, 30 * 3600])), (s) => S.cameBack(s)),
  move('reload', none, () => startFrom(savedNow())),
]

/** What the game does by itself, or only reads, or is a test's or the page's switch: not a player's move. Each is here on
 *  purpose; an action the game gains goes into MOVES. */
const NOT_MOVES = {
  'only reads': `fullWater bedStage bedsNear bedBox bedsForSeeds bedProgress yieldOf sownInSeason yieldNow bedYield bedsToHarvest harvestFits
    knownGoods fairPrice inLine waiting visitorById canSell sellAllPreview lineShort paintProblem dealerOpen dealerOpensIn charmFresh
    contractorHere contractorBackIn contractorDay contractorOffers contractorPrice contractorNow estateOpen estateOpensIn agentHere agentBackIn
    estateAgentNow random calendarDay calendarTime eventSpeed isUnlocked machineOwned opensOn cropOpen weekClock dailyDayNow dailyNow dailyWaiting
    dailyDue dayNow dayIsFrozen eventsNow dayFactor luckyPool newsBadge decorOwned decorPrice decorForSale inItsSeason shopView freeDecorSpot
    plantOf freeSpotFor ladderLevel ladderMaxed ladderNextPrice orderShares shelfSales xpEventCount xpNow giftsWaiting machineStage machineRecipe
    machineSecondsLeft machineProgress machineLevelOf machineDone machineToDo machinePoint canAddJob machineCollectable machineTakes slotPrice machineProblem
    machineShopView machineView managerPays marketForSale ladderOpen placesNow holdsNow freePlaces stockShort spareOf freePlan wanted ordersWant shelvesEmpty
    tillReady shoppersNow managerNow clerkNow neighboursQuiet
    neighboursOn firstLetterDue requestSent orderFrom nextChapterNow gateX starterOrderIn orderPlaces orderWaitSeconds canUndoDecline canUndoSpecial takeAgain canFill officeLevel
    officePrice officeMaxed stocksFor animals stockOf animalName collectable maxOf perTap toolBought eggsShown toolView skinWorn skinOwned
    woolliness waitingFor readyOnFarm seasonDay seasonNow seasonPlaying seasonNews seasonArrival weatherNow seasonOn seasonRoadOn roadNow
    levelOpen upgradeLevel upgradePrice upgradeLock landFirst owned placesInLine arrivalSeconds quarter stepNow stepsBusy shows takePassed stepsResumable
    stepsOn storeLevel capacity used room roomFor isFull surpriseWords nextStoreLevel canUpgradeStore makeRoomPreview makeRoomPay awayNews awaySummary
    albumOn currentSlot slotSummary saveState saveWords savedStamp sameStamp mayWrite exportSlot isSellable eventTime lockOf placesAway
    machineLock rewardCounts bedSpot toolOwned machineActions clockText decorLanding firstBoard orderAt requestAt passedWaiting nextStamp
    seasonFresh ledgerNow metNeighbours lettersWaiting albumNow roadFresh charmInput charmNow carFresh carPaintNow sellerNow foundPrizes
    specialOpen specialNow specialTip tractorHome raceNow specialFresh raceFresh`,
  'the farm by itself (a tick, a time away, a sale or a load runs them)': `growBeds walkLine runDay growMachine runShop shopAway growOrders
    growDispatch growSpecial growProducer grow markPlayed newNeighbourVisit neighbourComes firstOrder newOrder spawnVisitor newVisitor standInLine
    postLetter feedRoad gainXp give rewarded store gainItems rollGifts befriend befriendNow sold addAnimal putBack toast news bump writeWith
    saveNow save saveFarm fitPlants lookAgain writeSlot resumeFrom load startSlot`,
  'the store the interface reads': `useFarm`,
  "a test's or the page's switch, or reading a save's part": `setRandom setCalendarStep setDailyClock setStepAt setEventClock switchesByPage
    unlockAll lockField quietDaily setHour freezeDay setLastPhase quietNeighbours quietSeasons setSeason setWeather quietRoad stepsByPage
    quietSteps holdReveal quietCharm resetRewardCounts weighGoods marketFill dayClock savedCharm savedRequests savedSeasonRoad savedSeason
    savedCar savedSpecial savedRace quietSpecial asLook`,
  'the slots (src/farm/state.save.test.ts)': `resetFarm switchSlot deleteSlot restoreCopy freeUpSpace importSlot`,
  "the treasure chests' own (src/farm/state.chests.test.ts): what only reads, what the farm runs by itself, a save's part": `chestsStanding chestsOpened
    chestsGround chestStepUnlock chestStepLock chestStepOpen chestHint growChests chestAdded chestsFresh savedChests`,
  "the old corner's own (src/farm/state.corner.test.ts): what only reads, a save's part": `cornerDone cornerFresh savedCorner`,
  "the wilds' own (src/farm/state.wilds.test.ts): what only reads, what the farm runs by itself, the test's switch": `wildsOpen wildsStatus bagUsed
    bagRoom bagWaits wildSpotNow findThere houseNow growWilds houseBought patienceBought quietWilds`,
}

const random = vi.spyOn(Math, 'random')
let base = ''

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  // (a special order to deliver, chests about to appear, a glade ripe, a villager asking: the moves about them have one to
  // meet from the first, and the rules on where they stand bite)
  base = JSON.stringify({ ...richSave(), time: NOW })
  S.quietSpecial(false)
  S.quietWilds(false)
})
afterAll(() => {
  S.quietSpecial(true)
  S.quietWilds(true)
  random.mockRestore()
  vi.useRealTimers()
})

/** What breaks after a move: a rule the save keeps, where things stand, the coins; what went back since before it (the
 *  XP, a count, a best time: `movedBack`). */
function broken(was: Marks): string[] {
  const out = [...farmProblems(), ...placeProblems(), ...movedBack(was)]
  if (!Number.isInteger(S.farm.coins) || S.farm.coins < 0) out.push(`coins ${S.farm.coins}`)
  return out
}

/** Plays random moves, drawn from `moves`, `runs` times over: every rule kept after each, nothing thrown. `begin` puts the
 *  farm where they start from; `least` moves at least. */
function plays(moves: typeof MOVES, runs: number, begin: (seed: number) => void = () => {}, least = 1) {
  const most = Math.max(least, STEPS)
  const step = fc.oneof(...moves.map((m) => m.args.map((args) => ({ name: m.name, args }))))
  fc.assert(
    fc.property(fc.integer(), fc.array(step, { minLength: least, maxLength: most }), (seed, steps) => {
      random.mockImplementation(seeded(seed))
      startFrom(base)
      begin(seed)
      for (const { name, args } of steps) {
        const was = marksNow()
        const m = moves.find((x) => x.name === name)!
        let threw: unknown = null
        const ended = endsWithin(LIMIT, () => {
          try {
            m.play(...(args as never[]))
          } catch (e) {
            threw = e
          }
        })
        expect(threw, `${name}(${JSON.stringify(args)}) threw`).toBeNull()
        expect(ended, `${name} ended`).toBe(true)
        expect(broken(was), `after ${name}(${JSON.stringify(args)})`).toEqual([])
      }
      // and the farm it ends as, saved and loaded again at the same moment, is the same farm
      const kept = savedNow()
      startFrom(kept)
      expect(changedByReload(kept, savedNow()), 'the farm saved and loaded again').toEqual([])
    }),
    { numRuns: runs, seed: SEED },
  )
}

/** Everything a player's page has on and a test's has quiet (src/lib/quiet.ts), or all of it as the tests have it. */
function asInPlay(on: boolean) {
  S.unlockAll(!on)
  S.quietNeighbours(!on)
  S.quietSeasons(!on)
  S.quietRoad(!on)
  S.quietSteps(!on)
  S.quietCharm(!on)
  S.setEventClock(on ? 'device' : null)
  setMood(on)
}

/** The clock on the wall goes on with the farm's. */
const wallOn = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000)
/** The moves of a player's page: the same, but time passes on the wall too, and the page may stay closed for days. */
const PAGE_MOVES: Move[] = [
  ...MOVES.filter((m) => m.name !== 'tick' && m.name !== 'cameBack'),
  move('tick', fc.tuple(pick([1 / 60, 0.25, 1, 5, 60, 600, 3600])), (dt) => {
    wallOn(dt)
    S.tick(dt)
  }),
  move('cameBack', fc.tuple(pick([30, 600, 3600, 6 * 3600, 30 * 3600])), (s) => {
    wallOn(s)
    S.cameBack(s)
  }),
  // closed, and opened again days later (a few, a week, a month, half a year)
  move('daysLater', fc.tuple(pick([1, 2, 3, 8, 31, 180])), (days) => {
    const kept = savedNow()
    wallOn(days * 86_400)
    startFrom(kept)
  }),
]

describe('the random player (fast-check)', () => {
  it(
    'any moves in any order, on a farm played a while: every rule kept after each, nothing thrown',
    () => {
      plays(MOVES, RUNS)
    },
    TIME,
  )

  // (among all the farm's moves the caravan is hardly ever met: out there with nothing else to do, every challenge is)
  it(
    "the caravan's challenges, any moves in any order: every rule kept after each",
    () => {
      // (a find more often than the rest: seven lamps are a long way)
      const caravan = ['findInRun', 'findInRun', 'findInRun', 'tickRun', 'startRun', 'endRun']
      plays(
        caravan.map((name) => MOVES.find((m) => m.name === name)!),
        Math.ceil(RUNS / 4),
        (seed) => {
          S.farm.xp = { points: xpAt(WILDS.opens), paid: WILDS.opens }
          expect(S.driveTo('wilds')).toBe(true)
          S.farm.wilds.desert = { wait: 0, run: null, last: RUN_KINDS[Math.abs(seed) % RUN_KINDS.length] }
          expect(S.startRun()).not.toBeNull()
        },
        10,
      )
    },
    TIME,
  )

  // Under Vitest the game is quiet and everything is open (src/lib/quiet.ts): the farm the tests above play on is one no
  // player has. Here it is a player's: the levels lock, the first steps, the neighbours, the seasons and the weather, the
  // season road, the week's events, the charm's word and the prices' mood run, and the clock on the wall goes on with the
  // farm's (a day away is a day later). Half the games on a new farm, half on the played one at a level of its own.
  it(
    "as a player's page has it: the levels' locks and everything that runs by itself, on a new farm or a played one",
    () => {
      asInPlay(true)
      try {
        plays(PAGE_MOVES, RUNS, (seed) => {
          vi.setSystemTime(NOW)
          if (seed % 2) return S.resetFarm()
          const level = 1 + (Math.abs(seed >> 1) % LEVELS.max)
          startFrom({ ...(JSON.parse(base) as object), xp: { points: xpAt(level), paid: level, curve: CURVE } })
        })
      } finally {
        asInPlay(false)
        vi.setSystemTime(NOW)
      }
    },
    TIME,
  )

  it('plays every action the farm has: a new one is played here, or named above as not a move', () => {
    const named = new Set([...MOVES.map((m) => m.name), ...Object.values(NOT_MOVES).flatMap((s) => s.split(/\s+/).filter(Boolean))])
    const exported = Object.entries(S)
      .filter(([, v]) => typeof v === 'function')
      .map(([k]) => k)
    expect(exported.filter((k) => !named.has(k))).toEqual([])
    // and nothing named that the farm no longer has (a move's name is the function it plays, but for `reload`)
    expect([...named].filter((k) => k !== 'reload' && !exported.includes(k))).toEqual([])
  })
})
