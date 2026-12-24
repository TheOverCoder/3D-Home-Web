/* eslint-disable @typescript-eslint/no-explicit-any */
import { test as base, expect, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import type { Rect, WalkIn, WalkInRoom } from '../../src/data/buildings'
import { unpaidCoins, xpAt } from '../../src/farm/xp'
import { CONTENT_DECOR } from '../../src/content/lists'

/** Library warnings that are known and harmless (they are warnings, but we ignore them explicitly anyway). */
const IGNORED = [/THREE\.Clock: This module has been deprecated/, /using deprecated parameters for the initialization function/]

export const SPAWN = { x: -3.5, y: 1.4, z: 1.3 }
/** Where a new farm starts, on the farm (src/data/maps.ts, FARM_START): on the path among the beds, facing the east beds
 *  and looking down at them. */
export const FARM_START = { x: -1.2, y: 1.4, z: 7.4, heading: Math.PI + 0.7, pitch: -0.38 }

/** The two maps (src/scene/Maps.tsx): the house on its own plot, and the farm. */
export type MapId = 'home' | 'farm' | 'track' | 'wilds'

/** The coins the levels reached between two reads of the farm's `xp.paid` brought by themselves (src/farm/state.ts,
 *  arrive): what a count of coins leaves out to show what an action itself cost or paid (the XP it gave can reach a
 *  level). Read `xp.paid` in the same call as the coins. */
export const levelPay = (from: number, to: number) => unpaidCoins({ points: xpAt(to), paid: from })

/** The address the app is served on (playwright.config.ts: 4185, or E2E_PORT for a second copy of the tree). */
export const BASE = `http://localhost:${Number(process.env.E2E_PORT) || 4185}`

export interface Game {
  page: Page
  /** console errors / page errors seen since the page was created */
  errors: string[]
  /** Boots the app if needed, then resets the world to a known state on a map (the house, by default: in its living room,
   *  where it always started; the farm: at a new farm's start), nothing open or carried, every pickup where it started.
   *  The map is changed when needed (the test farm owns the house). */
  ready: (map?: MapId) => Promise<void>
  state: () => Promise<any>
  teleport: (x: number, y: number, z: number, yaw?: number, pitch?: number) => Promise<void>
  /** Holds a key down for a while. */
  hold: (key: string, ms: number) => Promise<void>
}

/** Puts the daily gift out of the way (src/farm/daily.ts: it never opens by itself, nor waits in the corner menu; its
 *  card, if open, closes) for a test that is not about it (tests/e2e/35-daily never puts it away). Guarded: a page from
 *  before it has no such hook. */
export const quietDaily = (page: Page) => page.evaluate(() => (window as any).__home?.farm?.daily?.quiet?.(true))

/** Turns the week's events off (src/farm/events.ts: they follow the device's date; a ?debug page starts with them off
 *  unless it says &events=on, and 34-events sets dates of its own). Guarded: a page from before them has no such hook. */
export const quietEvents = (page: Page) => page.evaluate(() => (window as any).__home?.events?.set?.(null))

/** Opens the app with the debug hooks, waits for the intro button, enters, waits until you stand on the first map (a
 *  new farm: the farm, outdoors). The daily gift is put out of the way (`quietDaily`) and the week's events are off
 *  (`quietEvents`). */
export async function bootApp(page: Page, query = 'debug&quality=low') {
  await page.goto(`/?${query}`)
  const btn = page.locator('.intro .primary')
  await expect(btn).toBeEnabled({ timeout: 300_000 })
  await btn.click()
  await page.waitForFunction(
    () => {
      const s = (window as any).__home?.useHome.getState()
      // (and where you stand looked at once: in a room, or outdoors)
      return !!s && s.phase === 'playing' && s.mapReady && !s.curtain && (s.outdoors || s.room !== null)
    },
    null,
    { timeout: 120_000, polling: 500 },
  )
  await quietDaily(page)
  await quietEvents(page)
  // the season and the weather quiet (src/farm/state/season.ts): every spec stands in spring, in clear weather
  await page.evaluate(() => (window as any).__home?.season?.quiet?.(true))
  await learntControls(page)
  // the season road not fed (src/farm/state/seasonRoad.ts): no spec's coins or goods come from its stops
  await page.evaluate(() => (window as any).__home?.road?.quiet?.(true))
  // the market's mood quiet (src/farm/mood.ts): every price as fair, whatever the date
  await page.evaluate(() => (window as any).__home?.mood?.quiet?.(true))
  // the neighbours quiet (src/farm/state/neighbours.ts): no story, letter or neighbour comes by itself
  await page.evaluate(() => (window as any).__home?.neighbours?.quiet?.(true))
}

/** The controls marked learnt on this device (src/settings.ts, `learnt`): every spec sees today's controls — the three
 *  buttons over the stick, no ring and no hand teaching them, no keyboard line — but 07-phone's, which teaches them. */
export const learntControls = (page: Page) => page.evaluate(() => (window as any).__home?.settings?.getState?.().update?.({ learnt: { stick: true, look: true } }))

/** Puts the shared page on a map (the house yours first): the scene changes behind its curtain, you at that map's start.
 *  Nothing happens when you are on it already. */
export async function onMap(page: Page, map: MapId) {
  const there = await page.evaluate((map) => {
    const h = (window as any).__home
    const s = h.useHome.getState()
    if (s.map === map && s.mapReady && !s.curtain) return true
    h.maps.go(map)
    return false
  }, map)
  if (there) return
  await page.waitForFunction(
    (map) => {
      const s = (window as any).__home.useHome.getState()
      return s.map === map && s.mapReady && !s.curtain
    },
    map,
    { timeout: 180_000, polling: 250 },
  )
}

export function watchErrors(page: Page, errors: string[]) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const t = m.text()
    if (IGNORED.some((r) => r.test(t))) return
    errors.push(`console.error: ${t}`)
  })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
}

async function isPlaying(page: Page) {
  return page
    .evaluate(() => {
      const h = (window as any).__home
      return !!h && h.useHome.getState().phase === 'playing' && !!h.teleport && !!h.physics
    })
    .catch(() => false)
}

/** The drawing-free WebGL context (nullgl.js): what a frame draws is counted as by a real one (tests/e2e/26-counting
 *  checks it, side by side), at full speed instead of software rendering's few frames a second. */
export const NULL_GL = fileURLToPath(new URL('./nullgl.js', import.meta.url))

/** Every night, and with `E2E_DRAW=real`, every page draws. */
export const REAL = process.env.E2E_DRAW === 'real'

/** A page of a test's own (a phone's), that reads only the interface or the farm's state and no pixel of the game's: on
 *  the drawing-free context, as the `fast` project's shared page, but at night. Before its page is opened. */
export async function undrawn(context: BrowserContext) {
  if (!REAL) await context.addInitScript({ path: NULL_GL })
}

/** `PW_GPU=1` asks for the graphics card: a run that would quietly draw in software instead (a headless shell, a
 *  blocklisted driver, Windows' own software renderer) stops at once and says what it got. */
async function onGpu(page: Page) {
  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'no WebGL'
  })
  if (/swiftshader|llvmpipe|softpipe|software|basic render|no webgl/i.test(renderer)) throw new Error(`PW_GPU=1, but WebGL draws in software here: ${renderer}`)
}

/** A page with the game and the helpers round it (`ready`, `teleport`…), booted on its first `ready()`. `counting`: on
 *  the drawing-free context, for what only counts draws and triangles (the budget walk); nothing is drawn. */
export async function openGame(browser: Browser, counting = false): Promise<{ game: Game; close: () => Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, baseURL: BASE })
  const page = await context.newPage()
  if (counting) await page.addInitScript({ path: NULL_GL })
  else if (process.env.PW_GPU) await onGpu(page)
  const errors: string[] = []
  watchErrors(page, errors)

  const g: Game = {
    page,
    errors,
    state: () => page.evaluate(() => JSON.parse(JSON.stringify((window as any).__home.useHome.getState(), (_k, v) => (typeof v === 'function' ? undefined : v)))),
    teleport: async (x, y, z, yaw, pitch = 0) => {
      await page.evaluate(
        ([x, y, z, yaw, pitch]) => {
          const h = (window as any).__home
          h.teleport(x, y, z)
          if (yaw !== undefined) {
            if (typeof h.look === 'function') h.look({ yaw, pitch })
            else {
              h.look.yaw = yaw
              h.look.pitch = pitch
            }
          }
        },
        [x, y, z, yaw, pitch] as [number, number, number, number | undefined, number],
      )
    },
    hold: async (key, ms) => {
      await page.keyboard.down(key)
      await page.waitForTimeout(ms)
      await page.keyboard.up(key)
    },
    ready: async (map = 'home') => {
      if (!(await isPlaying(page))) await bootApp(page)
      await onMap(page, map)
      await page.evaluate(async (map) => {
        // the page's clock and its animations' timeline in step (read again on a new frame: the timeline moves on with
        // frames, and a slow one is a few seconds). A test that moves either apart (the clock moved on: 20-away's page
        // hidden; the timeline slowed through DevTools) cannot put it back, and Motion, which starts each animation on
        // the clock and plays it on the timeline, would start every one that much late: a page of its own for that
        const apart = () => Math.abs(performance.now() - Number(document.timeline.currentTime))
        if (apart() > 5000) await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        if (apart() > 5000) throw new Error(`the page's clock and its animations' timeline are ${Math.round(apart() / 1000)} s apart: a test that moves either needs a page of its own`)
        const h = (window as any).__home
        const s = h.useHome.getState()
        if (s.screen) s.closeScreen()
        if (s.panel) s.closePanel()
        if (s.settingsOpen) s.setSettingsOpen(false)
        if (s.editing) s.setEditing(false)
        // (read again: closing the wardrobe goes back to the view it was opened from)
        if (h.useHome.getState().view !== 'first') s.setView('first')
        // every pickup back where it started (the first reset after the page booted saw them all there): one left
        // somewhere by a test (the mug dropped in the yard) would stand in the next one's way
        h.itemsHome ??= Object.fromEntries(Object.entries(s.items).map(([id, it]: [string, any]) => [id, it.pos]))
        for (const [id, pos] of Object.entries(h.itemsHome as Record<string, number[]>)) {
          const now = s.items[id]?.pos
          if (now && now.some((v: number, k: number) => v !== pos[k])) s.placeItem(id, pos)
        }
        h.useHome.setState({
          carrying: null,
          lamps: Object.fromEntries(Object.keys(s.lamps).map((k) => [k, true])),
          doors: Object.fromEntries(Object.keys(s.doors).map((k) => [k, false])),
        })
        // the house: its living room, where it always started; the farm: on the path among the beds, looking south, where
        // a farm started before it faced the east beds (FARM_START): every spec's own poses are from there
        const at = map === 'home' ? [-3.5, 1.3] : [-1.2, 6.8]
        h.teleport(at[0], 1.4, at[1])
        if (typeof h.look === 'function') h.look({ yaw: Math.PI, pitch: -0.04 })
        else {
          h.look.yaw = Math.PI
          h.look.pitch = -0.04
        }
        // the farm's clock at noon, and stopped: the light never changes between two frames a test compares (16), nor
        // during a walk that is measured (05); only 24-day moves it, and puts it back (guarded: a page from before
        // the day's clock has no such hooks)
        h.farm?.setHour?.(12)
        h.farm?.freezeDay?.(true)
        // the week's events off (src/farm/events.ts: they follow the device's date, so a run on a Saturday or a
        // Thursday would change prices, gifts and speeds): a ?debug page starts with them off, and a spec that turned
        // them on (34-events) leaves them off for the next
        h.events?.set?.(null)
        // the levels' locks off (src/farm/unlocks.ts: everything open whatever the level), as a ?debug page starts: a
        // spec that turned them on (36-unlocks) leaves them off for the next
        h.farm?.unlocks?.all?.(true)
        // the daily gift out of the way: it would open over a test by itself once a day (35-daily tests it)
        h.farm?.daily?.quiet?.(true)
        // a new farm's first steps quiet (src/farm/firstSteps.ts), as a ?debug page starts: a spec that turned them on
        // (37-first-steps) leaves them quiet for the next
        h.farm?.steps?.quiet?.(true)
        // the season and the weather quiet (src/farm/state/season.ts: spring and clear), as a ?debug page starts: a spec
        // that turned them on or set its own leaves them quiet for the next
        h.season?.quiet?.(true)
        // the controls learnt (src/settings.ts): a spec that taught them leaves them learnt for the next
        h.settings?.getState?.().update?.({ learnt: { stick: true, look: true } })
        // the season road not fed (src/farm/state/seasonRoad.ts), as a ?debug page starts: a spec that fed it (44) leaves
        // it quiet for the next
        h.road?.quiet?.(true)
        // the market's mood quiet (src/farm/mood.ts: every price as fair), as a ?debug page starts: a spec that turned it
        // on (34-events, 41-computer) leaves it quiet for the next
        h.mood?.quiet?.(true)
        // the effects' clock at its own speed and the weather's drops at the device's count (a spec that set them,
        // 05's walk in the rain, 16's frozen poses, leaves them as they start)
        if (h.fx?.time) h.fx.time.speed = 1
        if (h.weatherFx) h.weatherFx.most = null
        // the neighbours quiet (src/farm/state/neighbours.ts: no story, letter or neighbour comes by itself), as a ?debug
        // page starts: a spec that turned them on (45-neighbours) leaves them quiet for the next
        h.neighbours?.quiet?.(true)
        // a whole visit for the cards that open by themselves (src/ui/cardQueue.ts), as a page starts: a spec whose farm
        // ended its first steps (03 skips them) or opened cards leaves none of its visit to the next, where it would let
        // a level's "Unlocked!" pass (36)
        h.cards?.newVisit?.()
      }, map)
    },
  }
  return { game: g, close: () => context.close() }
}

/** This worker's shared pages (the worker fixtures `game` below; not a test's own game page, 20's and 26's), once booted. */
const shared = new Set<Page>()

/** Holds a shared page still, or lets it go (`__home.frames`, src/scene/frameRate.tsx: its frames held and the page
 *  unpainted; let go, only what the hold stopped). */
// (let go, the farm's clock starts from now: the minutes the page stood are not time away. Counted, they opened the
// welcome back over the next test once 39-panels, on a page of its own, grew to thirteen minutes: 40's corner menu)
const holdShared = (page: Page, on: boolean) =>
  page
    .evaluate((on) => {
      const h = (window as any).__home
      if (!on) h?.farm?.heldTillNow?.()
      h?.frames?.hold(on)
    }, on)
    .catch(() => {})

/**
 * Every test: once it opens a page of its own (a boot, a reload, a phone), the shared page is held still until it ends,
 * then let go. Left in play in software it took most of the runner, and the test's own page ran three to five times
 * slower than alone, past its timeouts (11-startup, 19-walk-to's phone and 45 after it, on the nights of 27 and 28.11;
 * a retry passed, in a fresh worker with no shared page). A page of its own left open by a failure is closed then too:
 * it would go on drawing beside the next tests.
 */
const ownPages = async ({ browser }: { browser: Browser }, run: () => Promise<void>) => {
  const newContext = browser.newContext.bind(browser)
  let held = false
  browser.newContext = async (...args) => {
    if (!held && shared.size) {
      held = true
      for (const page of shared) await holdShared(page, true)
    }
    return newContext(...args)
  }
  try {
    await run()
  } finally {
    browser.newContext = newContext
    const keep = new Set([...shared].map((page) => page.context()))
    for (const context of browser.contexts()) if (!keep.has(context)) await context.close().catch(() => {})
    if (held) for (const page of shared) await holdShared(page, false)
  }
}

/**
 * One browser page is shared by the whole run: booting the software-rendered scene takes a minute or
 * more, so each test resets the world (`game.ready()`) instead of paying for a fresh page. Tests that
 * need a pristine page (boot, reload, no WebGL) create their own.
 */
export const test = base.extend<{ ownPages: void }, { game: Game; fast: boolean }>({
  ownPages: [ownPages, { auto: true }],
  // the `fast` project's specs (playwright.config.ts, the `fast` list of areas.json): those that read no pixel of the
  // game's canvas. Their shared page is the drawing-free context, where a frame costs what its script costs and
  // nothing is drawn in software; every night, and with `E2E_DRAW=real`, there is no such project and it is a real one
  fast: [false, { option: true, scope: 'worker' }],
  game: [
    async ({ browser, fast }, use) => {
      const { game, close } = await openGame(browser, fast)
      shared.add(game.page)
      await use(game)
      shared.delete(game.page)
      await close()
    },
    { scope: 'worker', timeout: 300_000 },
  ],
})

/** The same shared page, on the drawing-free context: for a spec that only counts (05-budget). Its own worker, so the
 *  specs that draw keep a real context. */
export const countingTest = base.extend<{ ownPages: void }, { game: Game }>({
  ownPages: [ownPages, { auto: true }],
  game: [
    async ({ browser }, use) => {
      const { game, close } = await openGame(browser, true)
      shared.add(game.page)
      await use(game)
      shared.delete(game.page)
      await close()
    },
    { scope: 'worker', timeout: 300_000 },
  ],
})

/** What `fillFarm` did: the heaviest piece for sale, and for each room how many went in, what the room then weighs, its
 *  limit and why one more is refused; the buyers in line; the herds. */
export interface FullFarm {
  heaviest: string
  rooms: Record<string, { added: number; weight: number; limit: number; reason: string }>
  line: number
  animals: Record<string, number>
  /** the decoration and fruit plants standing on the farm, by kind; and the kinds that found no room there */
  decor: Record<string, number>
  missing: string[]
  /** filled by this call (the furniture still merging, the animals going to their places) */
  fresh: boolean
}

/**
 * The farm at its fullest (05-budget, 16-view): each room filled with the heaviest piece for sale until the next one
 * is refused, every animal the shop sells and every animal's tool at its fence, fifteen buyers in line, a ripe crop in
 * every bed, the farm decorated (a hundred pieces, every fruit tree and bush hung full), four treasure chests on the
 * map, and the supermarket yours
 * with every place on its shelves open and full of the heaviest good (`fillShelves`). Once per page, until `emptyFarm`
 * (the shelves again on every call); waits for the furniture to merge again and the animals and buyers to take their
 * places.
 */
export async function fillFarm(page: Page): Promise<FullFarm> {
  await fillShelves(page)
  // the decoration with a folder of its own (src/content): each kind the list below does not name, one of it,
  // the widest first, while the garden is empty: a gazebo finds no room among a hundred small pieces
  const own: string[] = [...CONTENT_DECOR].sort((a, b) => b.feet.hx * b.feet.hz - a.feet.hx * a.feet.hz).map((d) => d.id)
  const done: FullFarm = await page.evaluate((own) => {
    const h = (window as any).__home
    if (h.__fullFarm) return { ...h.__fullFarm, fresh: false }
    h.farm.state.coins = 1_000_000
    // the house yours (the two maps: src/scene/Maps.tsx)
    h.farm.state.apartment.owned = true
    const pieces = h.home.pieces
    const heaviest = Object.keys(pieces)
      .filter((t) => pieces[t].price > 0)
      .sort((a, b) => pieces[b].weight - pieces[a].weight)[0]
    const centre: Record<string, number[]> = { living: [-3.5, 3], office: [-3.5, -3], kitchen: [3.5, -3], bedroom: [3.5, 3] }
    const rooms: FullFarm['rooms'] = {}
    // the bedroom first: the lightest room the busiest view (the kitchen's) looks into
    for (const room of ['bedroom', 'living', 'office', 'kitchen']) {
      let added = 0
      // (without the room limit, `?debug&nocap`, a room takes what fits on its floor)
      for (let spot = h.home.freeSpot(heaviest, room); spot && added < 200; spot = h.home.freeSpot(heaviest, room)) {
        if (!h.home.buy(heaviest) || !h.home.placeStored(heaviest, spot).ok) break
        added++
      }
      const next = h.home.canPlace({ id: 'one-more', type: heaviest, x: centre[room][0], z: centre[room][1], rot: 0 })
      rooms[room] = { added, weight: h.home.roomWeight(room), limit: h.home.roomLimit, reason: next.reason ?? '' }
    }
    const f = h.farm
    for (let i = 0; i < 10; i++) for (const id of ['hen', 'cow', 'sheep']) f.buy(id)
    // every animal's tool, at the top of both its ladders, each at its fence (src/farm/ToolStands.tsx) in its own skin
    // (a, the one with the most draws: src/farm/skins.ts); an egg or two in every nest of the coop, milk in the pail and
    // wool in the basket
    for (const kind of ['hens', 'cows', 'sheep']) for (const part of ['tool', 'hold', 'tap']) while (f.ladderOpen(`${kind}-${part}`) && f.buyLadder(`${kind}-${part}`));
    for (const kind of ['hens', 'cows', 'sheep']) f.state.producers[kind].stock = f.state.producers[kind].stock.map((n: number) => Math.max(2, n))
    for (let i = 0; i < 12; i++) f.buy('queue')
    // update v1's fields of beds (01b): the west and north-west meadows (the north one is 16-view-farm's to buy), the Meadow and Far beds on the west one, planted with the rest below; and three beehives
    for (const [land, field, hive] of [
      ['west', 'meadow', [-6, -3.5]],
      ['northWest', 'far', [-6, -2]],
      ['', '', [-6.5, -0.5]],
    ] as const)
      if ((land === '' || (f.buyLand(land) && f.buy(field))) && f.buyDecor('beehive')) f.placeDecor('beehive', f.freeDecorSpot('beehive', hive[0], hive[1]))
    for (let i = f.inLine().length; i < f.placesInLine(); i++) f.spawnVisitor({ queued: true })
    f.state.beds.forEach((b: any) => (b.built = true))
    const crops = ['lettuce', 'carrot', 'strawberry', 'tomato', 'corn', 'pumpkin', 'wheat', 'sugarcane']
    f.state.beds.forEach((_: any, i: number) => {
      if (f.plant(i, crops[i % crops.length])) f.state.beds[i].growth = 1e6
    })
    f.state.producers.tree.stock[0] = 3
    // the farm decorated (src/farm/decor.ts, the edit mode's shop), on the free land where the house stood and round
    // it, through the game's own rules (each where it fits, or the nearest free spot): a fenced garden with a path
    // across it, lamps, lanterns and the other lights, benches, trees and bushes, flowers, a bird bath, a well and the nine scarecrows,
    // and every kind of fruit tree and bush, hung full
    // (the kinds of src/content stand first, one of each, where second and third benches, bushes, planters, flowers and
    // stones stood: as many pieces as ever, every kind among them)
    const decor: [string, number, number, number][] = [
      // (two that need much room, before the rest takes it)
      ['festoon', 3.5, 5.5, 0],
      ['cherry-tree', 6, -8, 0],
      ...[-5, -3, -1, 1, 3, 5].map((x): [string, number, number, number] => ['fence', x, -6, 0]),
      ...[-5, -3, -1].flatMap((z): [string, number, number, number][] => [
        ['fence', -6, z, 1],
        ['fence', 6, z, 1],
      ]),
      ['fence', -5, 0, 0],
      ['fence', 5, 0, 0],
      // the path: 1.2 m tiles edge to edge (each put down near the last joins it), down the middle and across
      ...[-5.4, -4.2, -3, -1.8, -0.6, 0.6, 1.8, 3, 4.2].map((z): [string, number, number, number] => ['path', 0, z, 0]),
      ...[1.2, 2.4, 3.6, 4.8, -1.2, -2.4, -3.6, -4.8].map((x): [string, number, number, number] => ['path', x, -1.8, 0]),
      ...[-6.5, -4.5, -2.5, 2.5, 4.5, 6.5].map((x): [string, number, number, number] => ['hedge', x, 4, 0]),
      ...[
        [1, -4],
        [-1, -4],
        [1, 1],
        [-1, 1],
      ].map(([x, z]): [string, number, number, number] => ['lamp', x, z, 0]),
      // the other lights, where two more lamps and two more lanterns stood (as many pieces, a little heavier)
      ['firepit', -3.5, 5.5, 0],
      ...[-4, -2, 2, 4].map((x): [string, number, number, number] => ['lantern', x, -3, 0]),
      ['lantern', -4, -0.5, 0],
      ['torch', -2, -0.5, 0],
      ['paper-lantern', 2, -0.5, 0],
      ['lantern', 4, -0.5, 0],
      ['bench', -3, -5, 0],
      ['tree', -7.5, -3, 0],
      ['tree', 7.5, 2, 0],
      ['tree', -4, 7, 0],
      ['pine', -7.5, 1, 0],
      ['pine', 7.5, -5, 0],
      ['pine', 6, 6.5, 0],
      ...[-4.5, 4.5].map((x): [string, number, number, number] => ['bush', x, -4.5, 0]),
      ['bush', -5, 2.5, 0],
      ...[-4.5, 4.5].map((x): [string, number, number, number] => ['roses', x, 1.5, 0]),
      ...[-3.5, 3.5, 5].map((x): [string, number, number, number] => ['flowers', x, 2.8, 0]),
      ['planter', -1.5, -5.5, 0],
      ['birdbath', 3, -1, 0],
      ['well', -3, 6, 0],
      ['scarecrow-farmer', -5.5, 0.5, 0],
      ['scarecrow-haymaker', 0, 7.5, 0],
      ['scarecrow-sunflower', 5.5, -2.5, 0],
      ...[-5, -3, 1].map((x): [string, number, number, number] => ['stones', x, 6, 0]),
      ['apple-tree', 7.5, -2, 0],
      ['apple-tree', -6, -8, 0],
      ['orange-tree', 3, -8, 0],
      ['orange-tree', -8, 4, 0],
      ['cherry-tree', 2, 7, 0],
      ['blueberry-bush', -5, 9, 0],
      ['blueberry-bush', 6.5, 9, 0],
      ['blueberry-bush', -7.5, -5.5, 0],
      ['raspberry-bush', 7.5, 4.5, 0],
      ['raspberry-bush', -7.5, 6.5, 0],
      ['raspberry-bush', 4.5, 9, 0],
      // the other six scarecrows last, where there is room still (each a spot nothing above had)
      ['scarecrow-pumpkin', -2, 8.5, 0],
      ['scarecrow-witch', 2, 8.5, 0],
      ['scarecrow-crows', -5.5, -2.5, 0],
      ['scarecrow-ribbons', 5.5, 0.5, 0],
      ['scarecrow-pinwheel', -1.5, -7.5, 0],
      ['scarecrow-jingle', 1.5, -7.5, 0],
    ]
    const others = own.filter((kind) => !decor.some(([k]) => k === kind))
    const placed: Record<string, number> = {}
    for (const [kind, x, z, rot] of [...others.map((kind): (typeof decor)[number] => [kind, 0, 6, 0]), ...decor]) {
      // (one never sold, a villager's gift, comes into the farm's store as it does when it is given)
      if (!f.buyDecor(kind) && !others.includes(kind)) continue
      if (!f.state.layout.stored[kind]) f.state.layout = { ...f.state.layout, stored: { ...f.state.layout.stored, [kind]: f.state.layout.stored[kind] + 1 } }
      const spot = f.placeDecor(kind, { x, z, rot }).ok ? true : !!f.freeDecorSpot(kind, x, z) && f.placeDecor(kind, f.freeDecorSpot(kind, x, z)).ok
      if (spot) placed[kind] = (placed[kind] ?? 0) + 1
    }
    // (the most each bears: PRODUCERS in src/farm/data.ts)
    const most: Record<string, number> = { 'apple-tree': 8, 'orange-tree': 8, 'cherry-tree': 12, 'blueberry-bush': 8, 'raspberry-bush': 8 }
    for (const [k, n] of Object.entries(most)) f.state.producers[k].stock = f.state.producers[k].stock.map(() => n)
    // a letter in the mailbox by the gate: its flag up (src/farm/Mailbox.tsx)
    h.neighbours?.post?.('heart:baker:1')
    // the most treasure chests the map holds (src/farm/Chests.tsx; the treasure map at its top): in the garden's
    // corner by the gate, on the lane and two before the supermarket, all four inside the sun's box, where a chest
    // casts into the sun's map (the heaviest they can be for its pass; elsewhere a soft shadow lies under one)
    f.state.ladders.chests = 3
    f.state.chests = { at: ['garden-south-east', 'lane-parking', 'forecourt-west', 'forecourt-east'], wait: [], last: null, opened: f.state.chests.opened }
    f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    const animals = Object.fromEntries(['cows', 'sheep', 'hens'].map((k) => [k, f.state.producers[k].animals]))
    h.__fullFarm = { heaviest, rooms, line: f.inLine().length, animals, decor: placed, missing: [...new Set([...others, ...decor.map(([k]) => k)])].filter((k) => !placed[k]) }
    return { ...h.__fullFarm, fresh: true }
  }, own)
  // the furniture merged again, the animals and the buyers in their places
  if (done.fresh) await page.waitForTimeout(6000)
  await copiesMade(page)
  return done
}

/** Until what a finger or the mouse drags in the edit mode is shown at `to`, the drag's end: a browser hands a page its
 *  pointer's moves with the next frame, which one drawn in software may take a second to come to. */
export const dragShown = (page: Page, to: [number, number]) =>
  page.waitForFunction(
    ([x, z]) => {
      const at = (window as any).__home.farm.edit.useEdit.getState().drag?.at
      return !!at && Math.hypot(at.x - x, at.z - z) < 1.5
    },
    to,
    { timeout: 30_000, polling: 50 },
  )

/** Until every lighter copy asked for is made (src/lib/sculpt/lod.ts: made in idle time once a map can be played). They
 *  are made now (`copiesNow`): a page drawn in software has little idle time, and waiting for it took longer than the
 *  making itself (the same copies; a map still loading is waited for). */
export async function copiesMade(page: Page) {
  await page.waitForFunction(
    () => {
      const h = (window as any).__home
      h.copiesNow?.()
      return !(h.copies?.pending > 0)
    },
    null,
    { timeout: 120_000, polling: 250 },
  )
}

/**
 * The supermarket at its fullest (`fillFarm`; 05 and 16 fill it again before each view): the shop yours, every place on
 * its shelves open and full of corn, the heaviest good to draw (its kernels are geometry), as the rooms are filled with
 * the heaviest piece — and quiet: nobody about and no visits, so no shopper walking by opens its front door at random
 * (its shoppers are measured in the market's own views, standing still). And the farm's clock at noon and stopped, as
 * `ready()` leaves it. (Guarded: a page from before the supermarket and the day has no such hooks.)
 */
export async function fillShelves(page: Page) {
  await page.evaluate(() => {
    const f = (window as any).__home.farm
    f.setHour?.(12)
    f.freezeDay?.(true)
    f.marketFill?.('corn', { quiet: true })
  })
}

/**
 * Waits for the market's sliding doors to stand still (`__home.market.door()`: how far open, 0 shut to 1 open; they
 * open for you, a shopper or the manager within 2 m of the doorway, and take a moment), so that nothing compared or
 * measured near them is caught half way: at `want` (0 shut, 1 open), or at either. A page without them waits for nothing.
 */
export async function marketDoorStill(page: Page, want?: 0 | 1) {
  await page.waitForFunction(
    (want) => {
      const d = (window as any).__home.market?.door?.()
      return d === undefined || (want === null ? d === 0 || d === 1 : d === want)
    },
    want ?? null,
    { timeout: 90_000, polling: 250 },
  )
}

/** Today's farm again, after `fillFarm`, for the specs that follow (a new farm: the scene goes to the farm with it). */
export async function emptyFarm(page: Page) {
  await page.evaluate(() => {
    const h = (window as any).__home
    h.farm.reset()
    delete h.__fullFarm
  })
  await page.waitForFunction(
    () => {
      const h = (window as any).__home
      const s = h.useHome.getState()
      return s.map === h.farm.state.place && s.mapReady && !s.curtain
    },
    null,
    { timeout: 180_000, polling: 250 },
  )
}

/**
 * The house changed every way decorating can change its shell (05-budget, 16-view; src/home/shell.ts): the living room's
 * west window and the garden door on its west wall (its two pictures put away), the kitchen's north window round the
 * corner on its east wall, the doorway between the living room and the bedroom closed, the kitchen's door moved along
 * its wall (the bedroom's switch put away) and the studio's doorway to the kitchen too, the bedroom's south window
 * along its wall; every room painted and floored. Through the game's own rules (what fits): whatever was refused
 * comes back, with why (nothing, when all went). `restoreHouse` puts the house back as it was.
 */
export async function changeHouse(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const h = (window as any).__home.home
    h.__before ??= JSON.parse(JSON.stringify(h.layout))
    const out: string[] = []
    for (const id of ['picture-living-wide', 'picture-living-tall', 'switch-bedroom']) if (h.layout.pieces.some((p: any) => p.id === id) && !h.putAway(id)) out.push(`${id}: not put away`)
    const moves: [string, string, number, boolean][] = [
      ['win-living-west', 'w-living', 1.1, false],
      ['garden-door', 'w-living', 3.9, false],
      ['win-kitchen-north', 'e-kitchen', -4.4, false],
      ['livingBedroom', 'mid-s', 3, true],
      ['kitchenBedroom', 'mid-e', 2.0, false],
      ['officeKitchen', 'mid-n', -4.3, false],
      ['win-bedroom-south', 's-bedroom', 5.2, false],
    ]
    for (const [id, run, centre, closed] of moves) {
      const fit = h.moveOpening(id, { run, centre, closed })
      if (!fit.ok) out.push(`${id}: ${fit.reason}`)
    }
    const paint: Record<string, string> = { living: 'sage', office: 'slate', kitchen: 'butter', bedroom: 'blush' }
    const floors: Record<string, string> = { living: 'limestone', office: 'slate-stone', kitchen: 'terracotta', bedroom: 'walnut' }
    for (const room of Object.keys(paint)) if (!h.paint(room, paint[room]) || !h.floor(room, floors[room])) out.push(`${room}: not painted or floored`)
    return out
  })
}

/** The house back as it was before `changeHouse`. */
export async function restoreHouse(page: Page) {
  await page.evaluate(() => {
    const h = (window as any).__home.home
    if (h.__before) h.restore(h.__before)
    delete h.__before
  })
}

/** A view of the house made from one of its openings (`openingViews`). */
export interface OpeningView {
  name: string
  kind: 'doorway' | 'window' | 'garden'
  x: number
  z: number
  yaw: number
  pitch?: number
  /** the kitchen's door open or shut (the hinged doorway's views) */
  door?: boolean
  /** a view to compare the sun's map in too */
  shadow?: boolean
}

/**
 * The house's views made from its openings as the save has them (`__home.home.openings()`), so a moved, closed or
 * opened one is looked at where it is: each open doorway from 1.2 m out on both sides looking through it, and standing
 * in it (the kitchen's, with its door shut and open, from the bedroom 2.2 m out, clear of the door's swing); each open
 * window from 1.6 m into its room, looking at it; the garden door from 2.4 m in looking out, standing in it, and from
 * 2.5 m out looking in. Yaw 0 looks north (−z), π/2 west.
 */
export function openingViews(openings: any[]): OpeningView[] {
  const P = Math.PI
  const out: OpeningView[] = []
  const at = (o: any, across: number, along = 0) => (o.axis === 'x' ? { x: o.centre + along, z: o.at + across } : { x: o.at + across, z: o.centre + along })
  // looking across the wall towards its higher side (+z or +x), or its lower
  const look = (o: any, high: boolean) => (o.axis === 'x' ? (high ? P : 0) : high ? -P / 2 : P / 2)
  const name = (o: any) => (o.kind === 'garden' ? 'the garden door' : o.kind === 'window' ? `window ${o.id}` : `doorway ${o.sides.join(' ↔ ')}`)
  for (const o of openings) {
    if (o.closed) continue
    if (o.kind === 'doorway') {
      for (const door of o.hinged ? [false, true] : [undefined]) {
        const tag = door === undefined ? '' : door ? ', the door open' : ', the door shut'
        out.push({ name: `${name(o)}${tag}, from the ${o.sides[0]}`, kind: 'doorway', ...at(o, -1.2), yaw: look(o, true), door, shadow: door !== undefined })
        out.push({ name: `${name(o)}${tag}, from the ${o.sides[1]}`, kind: 'doorway', ...at(o, o.hinged ? 2.2 : 1.2), yaw: look(o, false), door })
      }
      out.push({ name: `${name(o)}, standing in it`, kind: 'doorway', ...at(o, 0.05, 0.1), yaw: look(o, false) - 0.6, door: o.hinged ? true : undefined })
    } else if (o.kind === 'window') {
      const inward = o.at > 0 ? -1 : 1
      out.push({ name: `${name(o)}, from its room`, kind: 'window', ...at(o, inward * 1.6), yaw: look(o, inward < 0), pitch: -0.05 })
    } else {
      const inward = o.at > 0 ? -1 : 1
      out.push({ name: `${name(o)}, looking out`, kind: 'garden', ...at(o, inward * 2.4), yaw: look(o, inward < 0), pitch: -0.05, shadow: true })
      out.push({ name: `${name(o)}, standing in it`, kind: 'garden', ...at(o, 0), yaw: look(o, inward < 0) - 0.3 })
      out.push({ name: `${name(o)}, looking in`, kind: 'garden', ...at(o, -inward * 2.5), yaw: look(o, inward > 0), pitch: -0.05 })
    }
  }
  return out
}

/** The house's openings as the game has them now. */
export const openingsNow = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as any).__home.home.openings())))

/** A view to compare or measure: where the player stands and where the camera looks. */
export interface Pose {
  name: string
  /** where the player stands (teleported, frames run until the camera is there) */
  x: number
  z: number
  /** the camera, set by hand for the comparison: yaw, pitch, and its height (the player's eyes by default) */
  yaw: number
  pitch?: number
  y?: number
  /** the kitchen's door */
  door?: boolean
  /** also compare the sun's shadow map */
  shadow?: boolean
  /** ms to wait once there, for something that moves as you come (the garden's gate swinging open) */
  wait?: number
  /** the market's sliding doors as the pose means them, waited for (0 shut, 1 open); still either way otherwise */
  marketDoor?: 0 | 1
}

/** Whether (x, z) is inside a rectangle, or within `margin` of it. */
export const inRect = (r: Rect, x: number, z: number, margin = 0) => x >= r.x0 - margin && x <= r.x1 + margin && z >= r.z0 - margin && z <= r.z1 + margin
/** The yaw that looks from (x, z) towards (tx, tz) (yaw 0 looks north, along −z; π/2 west). */
export const yawTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z))

/**
 * A walk-in building's poses, made from its row alone (nothing here names one: a new row is posed the same way). In
 * first person: outside, 2.5 m out from its outer door and facing it (with the sun's map); standing in each doorway,
 * looking into each room it opens on; each room from just inside its door, looking across to its far corner. In third
 * person: from that spot outside (its walls must hide what is in it) and from that spot inside its first room, facing
 * the door (the camera behind you held in the room).
 */
export function walkInPoses(w: WalkIn) {
  const first: Pose[] = []
  let outside: Pose | null = null
  // each room's way in: the middle of the first door that opens on it, and the way into the room from there
  const ways = new Map<WalkInRoom, { x: number; z: number; dx: number; dz: number }>()
  for (const d of w.doors) {
    const x = (d.x0 + d.x1) / 2
    const z = (d.z0 + d.z1) / 2
    // a door in a wall along x is passed through along z, and the other way round
    const [nx, nz] = d.x1 - d.x0 >= d.z1 - d.z0 ? [0, 1] : [1, 0]
    const side = (s: number) => w.rooms.find((r) => inRect(r, x + nx * s * 0.5, z + nz * s * 0.5)) ?? null
    for (const s of [1, -1]) {
      const room = side(s)
      if (!room) continue
      if (!ways.has(room)) ways.set(room, { x, z, dx: nx * s, dz: nz * s })
      first.push({ name: `${w.id}: in the doorway, into ${room.space}`, x, z, yaw: yawTo(x, z, x + nx * s, z + nz * s), pitch: -0.05 })
      if (!side(-s) && !outside) {
        const ox = x - nx * s * 2.5
        const oz = z - nz * s * 2.5
        outside = { name: `${w.id}: outside, facing its door`, x: ox, z: oz, yaw: yawTo(ox, oz, x, z), pitch: -0.03, shadow: true }
      }
    }
  }
  let inside: (Pose & { room: WalkInRoom }) | null = null
  for (const room of w.rooms) {
    const way = ways.get(room)
    if (!way) continue
    const x = way.x + way.dx * 0.45
    const z = way.z + way.dz * 0.45
    const corners = [
      [room.x0, room.z0],
      [room.x1, room.z0],
      [room.x0, room.z1],
      [room.x1, room.z1],
    ]
    const [cx, cz] = corners.sort((a, b) => Math.hypot(b[0] - x, b[1] - z) - Math.hypot(a[0] - x, a[1] - z))[0]
    first.push({ name: `${w.id}: ${room.space}, from its door across to the far corner`, x, z, yaw: yawTo(x, z, cx, cz), pitch: -0.1 })
    inside ??= { name: `${w.id}: third person in ${room.space}`, x, z, yaw: yawTo(x, z, way.x, way.z), room }
  }
  if (!outside || !inside) throw new Error(`${w.id}: no outer door, or no room with a door`)
  return { first: [outside, ...first], outside: { ...outside, name: `${w.id}: third person outside` }, inside }
}

/**
 * Presses a target the farm draws again or moves while a finger goes to it: an order's buttons (the board is drawn again
 * every second, its planks settling as goods go in), a compass mark (it slides as the view turns). It must be shown and
 * pressable (anything else is a failure of its own); then a real click, which waits for it to be still, in view and on
 * top; when it is replaced, still moving or covered at every try (a slow page's frames are long), the click goes to the
 * element itself, as the tap a player sees land on it. A click that landed as what it pressed went away (a card closing
 * on its last press, mid-click) reports an error all the same: gone, it was pressed (what the press does, the test
 * checks next). The last resort waits ten seconds at most: with none, it waited for a card that had closed until the
 * test's four minutes ran out (45-neighbours, once on a slow night and once here, after a long run).
 */
export async function press(target: Locator, tries = 2) {
  await expect(target).toBeVisible()
  await expect(target).toBeEnabled()
  for (let k = 0; k < tries; k++) {
    try {
      await target.click({ timeout: 10_000 })
      return
    } catch (e) {
      if (!/detached|stable|intercepts pointer events|Timeout/i.test(String(e))) throw e
      if ((await target.count()) === 0) return
    }
  }
  await target.dispatchEvent('click', undefined, { timeout: 10_000 })
}

export { expect }

/**
 * Closes the panel on top as a player does, with its ✕, and waits until it has gone: every panel is a sheet of
 * src/ui/PanelSheet.tsx, which goes out the way it came (about 0.2 s) before it closes (a card over a panel: the card
 * goes, the panel stays). On its way out it takes no touch, so the next press goes to what is under it.
 */
export async function closePanel(page: Page) {
  const sheets = page.locator('.farm-panel[role="dialog"]')
  const n = await sheets.count()
  expect(n, 'a panel open to close').toBeGreaterThan(0)
  await sheets
    .nth(n - 1)
    .getByRole('button', { name: 'Close (Esc)' })
    .click()
  await expect(sheets).toHaveCount(n - 1, { timeout: 15_000 })
  await expect(page.locator('.ps-leaving')).toHaveCount(0, { timeout: 15_000 })
}
