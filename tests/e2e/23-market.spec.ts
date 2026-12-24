/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { test, expect, bootApp, fillShelves, levelPay, watchErrors, BASE, type Game, undrawn } from './helpers'
import { bounds, WALK_INS, type Rect } from '../../src/data/buildings'
import { BAYS, CONTRACTOR_STAND, DESK_STAND, HALL, LOT, MANAGER_SPOT, MANAGER_STAND, SCREEN, TILL } from '../../src/data/market'
import { LADDERS, MANAGER, SHOP, XP_FOR, produceById } from '../../src/farm/data'
import { SELLING, buyChance, clerkEvery, ladderPrice, managerPct, placeHolds, sellingAt, unitPrice } from '../../src/farm/market'
import { xpForSale } from '../../src/farm/xp'

// The supermarket across the lane, behind the buyers' line (src/data/market.ts; src/farm/market.ts, Market.tsx,
// MarketPanel.tsx): through the garden's gate onto the lane and in at its door. Before it is yours, its manager buys
// what the farm makes at his share of the fair price (rounded down); his rate is a ladder, and at its top he sells you
// the shop. Then its places on the shelves are yours to stock from the silo and the barn and to price; shoppers come
// by, take what they like (the farm's dice) and pay into the till, which pays you coins and XP. Time is moved on with
// __home.farm.tick, and every number is read in the same call that moves it (the farm ticks every frame).

const MARKET = WALK_INS.find((w) => w.id === 'market')!
const P = Math.PI
const EYE = 1.62

const until = (game: Game, fn: () => boolean, timeout = 30_000) => game.page.waitForFunction(fn, null, { timeout, polling: 200 })
const nearbyIs = (game: Game, id: string) => game.page.waitForFunction((want) => (window as any).__home.useHome.getState().nearby?.id === want, id, { timeout: 60_000, polling: 250 })
const panelIs = (game: Game, kind: string) => game.page.waitForFunction((kind) => (window as any).__home.useHome.getState().panel?.kind === kind, kind, { timeout: 30_000, polling: 200 })
const closePanel = (page: Page) => page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
const farm = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as any).__home.farm.state, (k, v) => (k === 'visitors' ? undefined : v))))
const xp = (page: Page) => page.evaluate(() => (window as any).__home.farm.xpNow().points as number)
/** The yaw that looks from (x, z) towards (tx, tz) (yaw 0 looks north, along −z; π/2 west). */
const yawTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z))

/** A few frames of the game played and drawn from now (`__home.view.stats.renders`: its scene drawn by its camera). */
async function frames(page: Page, n: number) {
  const from = await page.evaluate(() => (window as any).__home.view.stats.renders as number)
  await page.waitForFunction((to) => (window as any).__home.view.stats.renders >= to, from + n, { timeout: 60_000, polling: 100 })
}

/** Until the first-person camera is over (x, z): a teleport moves the body at once, and the eyes follow on a frame. */
const eyesAt = (page: Page, x: number, z: number) =>
  page.waitForFunction(
    ([x, z]) => {
      const c = (window as any).__home.camera.position
      return Math.hypot(c.x - x, c.z - z) < 0.5
    },
    [x, z] as const,
    { timeout: 60_000, polling: 100 },
  )

/**
 * Until the game has looked round from (x, z), where you were just put (src/scene/Player.tsx: ten times a second it
 * works out what is offered here and the tag of the thing you look at). The eyes are there first; then a tag of the
 * test's own stands in the store, and the next look round writes what it found over it (nothing: none).
 */
async function lookedRound(page: Page, x: number, z: number) {
  await eyesAt(page, x, z)
  await page.evaluate(() => (window as any).__home.useHome.getState().setTag({ id: 'the-test-waits', kind: 'gear', label: '' }))
  await page.waitForFunction(() => (window as any).__home.useHome.getState().tag?.id !== 'the-test-waits', null, { timeout: 60_000, polling: 100 })
}

/** Until the camera has come to rest (a flight to another view over): slower than 5 cm a second, over four frames of
 *  the game running. */
const cameraStill = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done, fail) => {
        const h = (window as any).__home
        const c = h.camera.position
        let last = { x: c.x, y: c.y, z: c.z, frame: h.view.stats.renders as number, at: performance.now() }
        let still = 0
        // (a limit, not the wait: a camera that never rests fails here and says so)
        const limit = setTimeout(() => fail(new Error('the camera never came to rest')), 60_000)
        const f = (now: number) => {
          const frame = h.view.stats.renders as number
          if (frame !== last.frame) {
            const speed = (Math.hypot(c.x - last.x, c.y - last.y, c.z - last.z) * 1000) / Math.max(1, now - last.at)
            still = speed < 0.05 ? still + 1 : 0
            last = { x: c.x, y: c.y, z: c.z, frame, at: now }
          }
          if (still < 4) return requestAnimationFrame(f)
          clearTimeout(limit)
          done()
        }
        requestAnimationFrame(f)
      }),
  )

/** A new farm at noon, its silo and barn holding `inv`, `coins` to spend, the dice the farm's own. */
const reset = (game: Game, inv: Record<string, number> = {}, coins = 200) =>
  game.page.evaluate(
    ([inv, coins]) => {
      const f = (window as any).__home.farm
      f.setRandom(null)
      f.reset()
      f.setHour?.(12)
      f.tick(0.01)
      Object.assign(f.state.inv, inv)
      f.state.coins = coins
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    },
    [inv, coins] as const,
  )

/** A new farm whose supermarket is yours: the manager's rate at its top, the shop bought from him. */
async function ownShop(game: Game, inv: Record<string, number> = {}, coins = 200) {
  await reset(game, inv, MANAGER.shopPrice)
  const bought = await game.page.evaluate(
    ([top, coins]) => {
      const f = (window as any).__home.farm
      f.state.ladders.rate = top
      const ok = f.buyMarket()
      f.state.coins = coins
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
      return ok
    },
    [LADDERS.rate.levels, coins] as const,
  )
  expect(bought, 'the shop bought from the manager').toBe(true)
}

/** Holds W until the body's x or z is past `at` (beyond it, or short of it), within a minute. */
async function walkUntil(game: Game, axis: 'x' | 'z', beyond: boolean, at: number) {
  await game.page.keyboard.down('KeyW')
  try {
    await game.page.waitForFunction(
      ([axis, beyond, at]) => {
        const v = (window as any).__home.playerState.position[axis] as number
        return beyond ? v > at : v < at
      },
      [axis, beyond, at] as const,
      { timeout: 60_000, polling: 200 },
    )
  } finally {
    await game.page.keyboard.up('KeyW')
  }
}

/** Whether `id` is offered — on the button, among the actions, or as a status — at any moment in the next `ms`. */
const everOffered = (page: Page, id: string, ms: number) =>
  page.evaluate(
    ([id, ms]) =>
      new Promise<boolean>((done) => {
        const h = (window as any).__home
        const hit = (s: any) => s.nearby?.id === id || s.status?.id === id || s.actions.some((a: any) => a.id === id)
        let seen = hit(h.useHome.getState())
        const off = h.useHome.subscribe((s: any) => {
          if (hit(s)) seen = true
        })
        setTimeout(() => {
          off()
          done(seen)
        }, ms)
      }),
    [id, ms] as const,
  )

/** For each thing, whether it is within reach of where you stand, measured as the action button measures it: on the
 *  ground, from the edge of its footprint. */
const inReach = (page: Page, ids: string[]) =>
  page.evaluate((ids) => {
    const h = (window as any).__home
    const p = h.playerState.position
    return ids.map((id) => {
      const t = h.walk.target(id)
      if (!t) return false
      const d = Math.hypot(Math.max(0, Math.abs(p.x - t.position.x) - (t.box?.x ?? 0)), Math.max(0, Math.abs(p.z - t.position.z) - (t.box?.z ?? 0)))
      return d <= t.radius
    })
  }, ids)

/** Where the camera is, every frame for `ms`. */
const cameraFor = (page: Page, ms: number) =>
  page.evaluate(
    (ms) =>
      new Promise<{ x: number; y: number; z: number }[]>((done) => {
        const c = (window as any).__home.camera.position
        const out: { x: number; y: number; z: number }[] = []
        const end = performance.now() + ms
        const f = () => {
          out.push({ x: c.x, y: c.y, z: c.z })
          if (performance.now() < end) requestAnimationFrame(f)
          else done(out)
        }
        requestAnimationFrame(f)
      }),
    ms,
  )
const within = (r: Rect, p: { x: number; z: number }, margin = 0) => p.x >= r.x0 - margin && p.x <= r.x1 + margin && p.z >= r.z0 - margin && p.z <= r.z1 + margin

/** Standing in front of the manager (behind his desk in the back room), looking at him. */
const atManager = (game: Game) => game.teleport(MANAGER_STAND.x, 1.4, MANAGER_STAND.z, yawTo(MANAGER_STAND.x, MANAGER_STAND.z, MANAGER_SPOT.x, MANAGER_SPOT.z), -0.15)
/** Standing at the desk, looking at the computer's screen. */
const atComputer = (game: Game) =>
  game.teleport(DESK_STAND.x, 1.4, DESK_STAND.z, yawTo(DESK_STAND.x, DESK_STAND.z, SCREEN.x, SCREEN.z), Math.atan2(SCREEN.y - EYE, Math.hypot(SCREEN.x - DESK_STAND.x, SCREEN.z - DESK_STAND.z)))
/** Standing at the counter, looking at the till on it. */
const TILL_STAND = { x: TILL.x - 0.1, z: HALL.z0 + 1.1 }
/** Before the contractor's window: his counter board stops you a little east of CONTRACTOR_STAND (within reach). */
const AT_WINDOW = { x: CONTRACTOR_STAND.x + 0.1, z: CONTRACTOR_STAND.z }
const atTill = (game: Game) => game.teleport(TILL_STAND.x, 1.4, TILL_STAND.z, yawTo(TILL_STAND.x, TILL_STAND.z, TILL.x, TILL.z), -0.4)

test.describe('the supermarket', () => {
  test('through the gate onto the lane and back; the lot holds you in at its edges; inside, nothing puts you back', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game)
    // in the garden, a few steps north of the gate, facing it (south): the gate opens as you come, out onto the lane
    await game.teleport(5.6, 1.4, 11.8, P, 0)
    await walkUntil(game, 'z', true, 14.2)
    // and back in
    await game.teleport(5.6, 1.4, 14.4, 0, 0)
    await walkUntil(game, 'z', false, 12.2)
    // the lot's edges, where no wall of the market, the estate office or the dealer stands: west (the lane runs on
    // over the street into the brook's park, whose far side is the lot's west edge now: its meadow), east (past the
    // dealer's forecourt), south of the lane between the car park and the office, the car park's south, and round the
    // contractor's corner
    const [lane, , corner, park, , brook] = LOT
    for (const [name, x, z, yaw, ok] of [
      ['west', brook.x0 + 0.7, 30, P / 2, (p: any) => p.x > brook.x0 - 0.05],
      ['east', lane.x1 - 0.7, 15, -P / 2, (p: any) => p.x < lane.x1 + 0.05],
      ['south, between the car park and the estate office', park.x1 + 1.6, lane.z1 - 0.8, P, (p: any) => p.z < lane.z1 + 0.05],
      ["the car park's south", (park.x0 + park.x1) / 2, park.z1 - 0.8, P, (p: any) => p.z < park.z1 + 0.05],
      ["the corner's south", AT_WINDOW.x, corner.z0 + 0.5, P, (p: any) => p.z < corner.z1 + 0.05],
      ["the corner's east", AT_WINDOW.x, AT_WINDOW.z, -P / 2, (p: any) => p.x < corner.x1 + 0.05],
    ] as const) {
      await game.teleport(x, 1.4, z, yaw, 0)
      await game.hold('KeyW', 2500)
      const p = await page.evaluate(() => ({ ...(window as any).__home.playerState.position }))
      expect(ok(p), `the lot's ${name} edge holds you in: at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBe(true)
    }
    // anywhere inside either room, the corner and the lane, the safety net leaves you where you are
    for (const [name, x, z] of [
      ['the hall', 10.0, 18.8],
      ['the back room', 12.6, 24.4],
      ["the contractor's corner", AT_WINDOW.x, AT_WINDOW.z],
      ['the lane', 10.0, 15.0],
    ] as const) {
      await game.teleport(x, 1.4, z, 0, 0)
      // (the net looks at where the body is every frame: a few frames there, and it has had its say)
      await frames(page, 6)
      const p = await page.evaluate(() => ({ ...(window as any).__home.playerState.position }))
      expect(Math.hypot(p.x - x, p.z - z), `${name}: still there`).toBeLessThan(0.5)
    }
  })

  test("the manager's panel: buying the shop is there from the first visit, shut below 40 %; holding bricks, Go there walks you to the contractor", async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, { lettuce: 5, brick: 2 }, MANAGER.shopPrice + 100)
    await atManager(game)
    await nearbyIs(game, 'farm-market-manager')
    await page.keyboard.press('KeyE')
    await panelIs(game, 'manager')
    const panel = page.locator('.farm-panel[aria-label="The manager"]')
    await expect(panel).toBeVisible()
    // the shop's row: its price, shut, and what it waits for (his rate at 40 %)
    const buy = panel.getByRole('button', { name: /Buy the shop/ })
    await expect(buy).toBeVisible()
    await expect(buy).toHaveAttribute('aria-disabled', 'true')
    // (pressed all the same, it says why, and opens nothing)
    await buy.click({ force: true })
    await expect(buy.locator('.price-says')).toHaveText('His best rate first')
    await panelIs(game, 'manager')
    await expect(panel).toContainText(MANAGER.shopPrice.toLocaleString('en-US'))
    await expect(panel).toContainText(`${managerPct(LADDERS.rate.levels)}%`)
    // a building material in the barn: the way to the contractor, who buys them
    await panel.getByRole('button', { name: /Go there/ }).click()
    await until(game, () => (window as any).__home.useHome.getState().panel === null)
    expect(await page.evaluate(() => (window as any).__home.walk.state().id)).toBe('farm-contractor')
    await page.waitForFunction(() => (window as any).__home.walk.state().ended !== null, null, { timeout: 240_000, polling: 250 })
    expect(await page.evaluate(() => (window as any).__home.walk.state().ended)).toBe('arrived')
    // he is there at noon: his window offers his panel
    await nearbyIs(game, 'farm-contractor')
  })

  test('his rate to its top, then the shop bought — its price tag on the computer, or his panel, through a card that asks; its film plays once, a tap skips it to its end card; he walks out and the computer is yours', async ({
    game,
  }) => {
    await game.ready('farm')
    const { page } = game
    const ladder = Array.from({ length: LADDERS.rate.levels }, (_, k) => ladderPrice('rate', k))
    const total = ladder.reduce((a, b) => a + b, 0) + MANAGER.shopPrice + 100
    await reset(game, {}, total)
    // below the top, the computer has no price tag
    await atComputer(game)
    await lookedRound(page, DESK_STAND.x, DESK_STAND.z)
    expect(await page.evaluate(() => (window as any).__home.useHome.getState().tag?.id ?? null)).not.toBe('farm-market-computer')
    // the first step from its card (the rate's row opens it): its Buy arms a moment after it opens
    await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'ladder', id: 'rate' }))
    await panelIs(game, 'ladder')
    await page.locator('.farm-confirm .farm-buy:not(.arming)').click()
    await until(game, () => (window as any).__home.farm.state.ladders.rate === 1)
    // (a new farm, at level 1: the coins of the levels the XP reaches come in by themselves, apart from the prices)
    let f = await farm(game.page)
    expect(f.coins - levelPay(1, f.xp.paid)).toBe(total - ladder[0])
    expect(await xp(page)).toBe(XP_FOR.build)
    await closePanel(page)
    // the rest at once, to the top
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      while (f.ladderOpen('rate')) f.buyLadder('rate')
    })
    f = await farm(game.page)
    expect(f.ladders.rate).toBe(LADDERS.rate.levels)
    expect(f.coins - levelPay(1, f.xp.paid)).toBe(total - ladder.reduce((a, b) => a + b, 0))
    // at the top: the computer carries the shop's price tag; it offers nothing itself (it is for sale)
    await until(game, () => (window as any).__home.useHome.getState().tag?.id === 'farm-market-computer')
    const tag = await page.evaluate(() => (window as any).__home.useHome.getState().tag)
    expect(tag).toMatchObject({ kind: 'price', price: MANAGER.shopPrice })
    expect(await everOffered(page, 'farm-market-computer', 1500)).toBe(false)
    // G opens the card that asks; closed, nothing spent
    await page.keyboard.press('KeyG')
    await panelIs(game, 'market-buy')
    await closePanel(page)
    expect((await farm(game.page)).market.owned).toBe(false)
    // the manager stays at his desk, and his panel's row now opens the same card: bought there
    await atManager(game)
    await nearbyIs(game, 'farm-market-manager')
    await page.keyboard.press('KeyE')
    await panelIs(game, 'manager')
    const xp0 = await xp(page)
    await page
      .locator('.farm-panel[aria-label="The manager"]')
      .getByRole('button', { name: /Buy the shop/ })
      .click()
    await panelIs(game, 'market-buy')
    // (armed a moment after the card opens, as the ladder's)
    await page.locator('.farm-confirm .farm-buy:not(.arming)').click()
    await until(game, () => (window as any).__home.farm.state.market.owned === true)
    // (the card goes back to his panel, opened from it)
    await closePanel(page)
    // bought before its film starts: the coins, the shop, the XP
    f = await farm(game.page)
    expect(f.coins - levelPay(1, f.xp.paid)).toBe(100)
    expect(await xp(page)).toBe(xp0 + XP_FOR.shop)
    // its film plays once (src/film/films.ts), in the game's canvas, the rest of the page hidden; a tap skips it to its
    // end card (what is yours now, the XP it gave), and Continue gives the game back as it was
    // (the page hides round it a frame of React's later than the film's own step: waited for with it, not read after it)
    await page.waitForFunction(() => (window as any).__home.story.state()?.step === 'film' && document.documentElement.dataset.film === 'story', null, { timeout: 120_000, polling: 100 })
    const film = await page.evaluate(() => ({ ...(window as any).__home.story.state(), hidden: document.documentElement.dataset.film ?? null }))
    expect(film).toMatchObject({ id: 'shop', step: 'film', xp: [xp0, xp0 + XP_FOR.shop], hidden: 'story' })
    await expect(page.locator('.film-skip')).toBeVisible()
    await page.mouse.click(320, 180)
    await page.waitForFunction(() => (window as any).__home.story.state()?.step === 'card', null, { timeout: 30_000, polling: 100 })
    const end = page.getByRole('dialog', { name: 'The shop is yours' })
    await expect(end).toBeVisible()
    await expect(end).toContainText(`+${XP_FOR.shop} XP`)
    await expect(end.locator('.film-own')).toHaveCount(3)
    await end.getByRole('button', { name: 'Continue' }).click()
    await page.waitForFunction(() => (window as any).__home.story.state() === null, null, { timeout: 10_000, polling: 100 })
    expect(await page.evaluate(() => document.documentElement.dataset.film ?? null)).toBe(null)
    expect(await page.evaluate(() => (window as any).__home.useHome.getState().panel)).toBe(null)
    // he waves, walks out through the hall and the front door onto the lane, and is gone
    const out = await page.evaluate(() => {
      const f = (window as any).__home.farm
      let walked = false
      let north = Infinity
      let s = 0
      for (; s < 720 && f.managerNow(); s++) {
        f.tick(0.25)
        const m = f.managerNow()
        if (m?.walking) walked = true
        if (m) north = Math.min(north, m.z)
      }
      return { walked, north, gone: f.managerNow() === null, seconds: s / 4 }
    })
    expect(out.walked).toBe(true)
    expect(out.north, 'he left by the front door').toBeLessThan(HALL.z0)
    expect(out.gone).toBe(true)
    // the computer is yours: it opens your shop
    await atComputer(game)
    await nearbyIs(game, 'farm-market-computer')
    await page.keyboard.press('KeyE')
    await panelIs(game, 'market')
    await expect(page.locator('.farm-panel[aria-label="Your shop"]')).toBeVisible()
    await closePanel(page)
  })

  test('a bay: never set, it opens its card; sold out, one press restocks every sold-out bay in reach', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await ownShop(game, { lettuce: 9 })
    // in the hall before the shelves along its south wall, looking at the middle bays
    await game.teleport(7.8, 1.4, 19.3, P, -0.35)
    await page.waitForFunction(() => /^farm-market-bay-\d+$/.test((window as any).__home.useHome.getState().nearby?.id ?? ''), null, { timeout: 60_000, polling: 250 })
    const first = await page.evaluate(() => (window as any).__home.useHome.getState().nearby.id as string)
    await page.keyboard.press('KeyE')
    await panelIs(game, 'market-place')
    expect(await page.evaluate(() => (window as any).__home.useHome.getState().panel.place)).toBe(Number(first.split('-').pop()))
    await closePanel(page)
    // the three places facing the door set to lettuce and sold out
    await page.evaluate((pct) => {
      const f = (window as any).__home.farm
      for (const k of [0, 1, 2]) f.state.market.shelves[k] = { good: 'lettuce', units: 0, pct }
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    }, SHOP.pct.start)
    await page.waitForFunction(
      () => {
        const n = (window as any).__home.useHome.getState().nearby
        return /^farm-market-bay-\d+$/.test(n?.id ?? '') && n.icon?.item === 'lettuce'
      },
      null,
      { timeout: 60_000, polling: 250 },
    )
    const ids = [0, 1, 2].map((k) => `farm-market-bay-${k}`)
    const reach = await inReach(page, ids)
    const n = reach.filter(Boolean).length
    expect(n, 'more than one sold-out bay in reach').toBeGreaterThan(1)
    // the button shows the good and how many go up with one press
    expect(await page.evaluate(() => (window as any).__home.useHome.getState().nearby.icon.count)).toBe(n * SHOP.units)
    const xp0 = await xp(page)
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.farm.state.market.shelves.some((s: any) => s.units > 0))
    const f = await farm(page)
    for (const [k, near] of reach.entries()) expect(f.market.shelves[k].units, `bay ${k}${near ? ' (in reach)' : ''}`).toBe(near ? SHOP.units : 0)
    expect(f.inv.lettuce).toBe(9 - n * SHOP.units)
    expect(await xp(page), 'restocking gives no XP').toBe(xp0)
  })

  test('your shop in few presses: the tag and the plate of the place you face; on its card a tap on a good sets the place and stocks it, the price says how it sells, Take back, Fill the free places, Stock all, Done', async ({
    game,
  }) => {
    await game.ready('farm')
    const { page } = game
    // plenty of three goods, and five places open: the fifth is the one back to back with the first
    await ownShop(game, { lettuce: 30, carrot: 30, egg: 30 }, 5000)
    const places = await page.evaluate(() => {
      const f = (window as any).__home.farm
      // (the shoppers who come by meanwhile take nothing: the dice say no; the next test's farm has its own again)
      f.setRandom(() => 0.999)
      f.buyLadder('places')
      f.buyLadder('places')
      return f.placesNow() as number
    })
    expect(places).toBe(SHOP.places + 2)
    // every open place has a plate, and each says it is free
    expect(await page.evaluate(() => (window as any).__home.market.plates().map((p: any) => p.kind))).toEqual(Array(places).fill('free'))
    // before the first place, looking at it: the button and the gear are that place's, never the one behind its back
    const b = BAYS[0]
    const at = { x: b.x - 0.8, z: b.z }
    await game.teleport(at.x, 1.4, at.z, yawTo(at.x, at.z, b.x, b.z), -0.2)
    await nearbyIs(game, 'farm-market-bay-0')
    await lookedRound(page, at.x, at.z)
    await until(game, () => (window as any).__home.useHome.getState().tag?.id === 'farm-market-bay-0')
    await page.keyboard.press('KeyE')
    await panelIs(game, 'market-place')
    const card = page.locator('.market-place-card')
    await expect(card.getByRole('heading', { name: 'Free place' })).toBeVisible()
    // a tap on a good: the place sells it and holds it, in that one press
    const xp0 = await xp(page)
    await card.locator('.market-good[title="Lettuces"]').click()
    await until(game, () => (window as any).__home.farm.state.market.shelves[0].units > 0)
    let f = await farm(page)
    expect(f.market.shelves[0]).toMatchObject({ good: 'lettuce', units: SHOP.units, pct: SHOP.pct.start })
    expect(f.inv.lettuce).toBe(30 - SHOP.units)
    await expect(card.getByRole('heading', { name: 'Lettuces' })).toBeVisible()
    await expect(card).toContainText(`${SHOP.units}/${SHOP.units} on the shelf`)
    await expect(card).toContainText(`${30 - SHOP.units} in store`)
    expect(await page.evaluate(() => (window as any).__home.market.plates()[0])).toMatchObject({ kind: 'stocked', good: 'lettuce', units: SHOP.units })
    // the price, a step dearer: the chip beside it says in words how that sells
    const words = (pct: number) => SELLING[sellingAt(buyChance(pct))].words
    await expect(card.locator('.market-sells')).toHaveText(words(SHOP.pct.start))
    await card.getByRole('button', { name: 'Price: more' }).click()
    await until(game, () => (window as any).__home.farm.state.market.shelves[0].pct !== (window as any).__home.farm.state.market.shelves[1].pct)
    expect((await farm(page)).market.shelves[0].pct).toBe(SHOP.pct.start + SHOP.pct.step)
    await expect(card.locator('.market-sells')).toHaveText(words(SHOP.pct.start + SHOP.pct.step))
    // another good tapped: the lettuces go back, the carrots go up, the price stays
    await card.locator('.market-good[title="Carrots"]').click()
    await until(game, () => (window as any).__home.farm.state.market.shelves[0].good === 'carrot')
    f = await farm(page)
    expect(f.market.shelves[0]).toMatchObject({ good: 'carrot', units: SHOP.units, pct: SHOP.pct.start + SHOP.pct.step })
    expect([f.inv.lettuce, f.inv.carrot]).toEqual([30, 30 - SHOP.units])
    // Fill the free places: each of the other four takes a good the farm can spare, a place's fill of it
    await card.getByRole('button', { name: `Fill ${places - 1} free places` }).click()
    await until(game, () => (window as any).__home.farm.state.market.shelves.slice(0, 5).every((s: any) => s.good && s.units > 0))
    f = await farm(page)
    for (let k = 1; k < places; k++) expect(f.market.shelves[k].units, `place ${k}`).toBe(SHOP.units)
    expect(f.inv.lettuce + f.inv.carrot + f.inv.egg, 'what went up came out of the stores').toBe(90 - places * SHOP.units)
    await expect(card.getByRole('button', { name: /^Fill \d+ free/ })).toHaveCount(0)
    await expect(card.getByRole('button', { name: 'Nothing to stock' })).toBeDisabled()
    // Take back: the place's units are in the stores again and the place is free
    await card.getByRole('button', { name: 'Take back' }).click()
    await until(game, () => (window as any).__home.farm.state.market.shelves[0].good === null)
    expect((await farm(page)).inv.carrot).toBe(f.inv.carrot + SHOP.units)
    await expect(card.getByRole('heading', { name: 'Free place' })).toBeVisible()
    // two places sold out (shoppers): their plates say so, and Stock all fills both from here in one press
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.state.market.shelves[1].units = 0
      f.state.market.shelves[2].units = 1
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    })
    expect(await page.evaluate(() => (window as any).__home.market.plates().map((p: any) => p.kind))).toEqual(['free', 'empty', 'stocked', 'stocked', 'stocked'])
    await card.getByRole('button', { name: `Stock all: ${2 * SHOP.units - 1} on 2 places` }).click()
    await until(game, () => (window as any).__home.farm.state.market.shelves[1].units > 0)
    f = await farm(page)
    expect([f.market.shelves[1].units, f.market.shelves[2].units]).toEqual([SHOP.units, SHOP.units])
    expect(await xp(page), 'setting, pricing and stocking give no XP').toBe(xp0)
    // Done: opened at the shelf, the card closes onto the game
    await card.getByRole('button', { name: 'Done' }).click()
    await until(game, () => (window as any).__home.useHome.getState().panel === null)
  })

  test("the shop's late upgrades: shut on the computer until their level; deeper shelves bought there, a place holds one more; the assistant, hired, fills a place that ran short and stands in the shop", async ({
    game,
  }) => {
    await game.ready('farm')
    const { page } = game
    const price = { depth: ladderPrice('depth', 0), clerk: ladderPrice('clerk', 0) }
    await ownShop(game, { lettuce: 30 }, price.depth + price.clerk)
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      // (the shoppers who come by meanwhile take nothing: the dice say no; the next test's farm has its own again)
      f.setRandom(() => 0.999)
      f.fillPlace(0, 'lettuce', 3)
    })
    // a farm at level 1 with the levels' locks on: each row says the level it opens at, and nothing buys it
    await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.unlocks.all(false)
      h.useHome.getState().openPanel({ kind: 'market' })
    })
    await panelIs(game, 'market')
    const shop = page.locator('.farm-panel[aria-label="Your shop"]')
    for (const id of ['depth', 'fame', 'clerk'] as const) {
      const row = shop.locator('.ladder-row.locked', { hasText: LADDERS[id].name })
      await expect(row).toContainText(`${LADDERS[id].level}`)
      await expect(row.getByRole('button')).toHaveCount(0)
    }
    expect(await page.evaluate(() => ['depth', 'fame', 'clerk'].map((id) => (window as any).__home.farm.buyLadder(id)))).toEqual([false, false, false])
    // the levels reached: deeper shelves from its row, through the card that asks
    await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.unlocks.all(true)
      h.farm.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    })
    await shop.getByRole('button', { name: new RegExp(`^${LADDERS.depth.name}, level 1`) }).click()
    await panelIs(game, 'ladder')
    await page.locator('.farm-confirm .farm-buy:not(.arming)').click()
    await until(game, () => (window as any).__home.farm.state.ladders.depth === 1)
    await closePanel(page)
    // a place holds one more now: Stock all tops the first place up, and its plate counts to the new fill
    const deep = placeHolds(1)
    expect(deep).toBe(SHOP.units + SHOP.deeper)
    const r = await page.evaluate(() => {
      const h = (window as any).__home
      const f = h.farm
      const short = f.stockShort()
      f.stockShelves()
      return { short, units: f.state.market.shelves[0].units, plate: h.market.plates()[0] }
    })
    expect(r.short).toEqual({ places: 1, units: SHOP.deeper })
    expect(r.units).toBe(deep)
    expect(r.plate).toMatchObject({ kind: 'stocked', units: deep, holds: deep })
    // the assistant hired: he stands in the shop, and a place that ran short is full again within his round, for no XP
    const c = await page.evaluate(
      ([every]) => {
        const f = (window as any).__home.farm
        const hired = f.buyLadder('clerk')
        const xp0 = f.xpNow().points
        f.state.market.shelves[0].units = 0
        const before = f.state.inv.lettuce
        for (let s = 0; s < every + 2 && f.state.market.shelves[0].units === 0; s++) f.tick(1)
        f.setRandom(null)
        return { hired, here: !!f.clerkNow(), units: f.state.market.shelves[0].units, took: before - f.state.inv.lettuce, xp: f.xpNow().points - xp0 }
      },
      [clerkEvery(1)] as const,
    )
    expect(c.hired).toBe(true)
    expect(c.here, 'the assistant is in the shop').toBe(true)
    expect(c.units).toBe(deep)
    expect(c.took).toBe(deep)
    expect(c.xp, 'what he does is not your doing: no XP').toBe(0)
  })

  test('shoppers (the dice always yes) buy everything on the shelves into the till; through the wall the till is not offered; it pays coins and XP', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await ownShop(game, { lettuce: 3 * SHOP.units })
    const r = await page.evaluate((units) => {
      const f = (window as any).__home.farm
      for (const k of [0, 1, 2]) f.fillPlace(k, 'lettuce', units)
      const xp0 = f.xpNow().points
      f.setRandom(() => 0)
      try {
        // time runs on until a shopper has been and paid
        let most = 0
        let s = 0
        for (; s < 1200 && f.state.market.till.coins === 0; s++) {
          f.tick(0.5)
          most = Math.max(most, f.shoppersNow().length)
        }
        const shelves = f.state.market.shelves.slice(0, 3).map((x: any) => ({ ...x }))
        return { seconds: s / 2, most, till: { ...f.state.market.till }, shelves, xp: f.xpNow().points - xp0 }
      } finally {
        f.setRandom(null)
      }
    }, SHOP.units)
    const price = unitPrice(produceById('lettuce').price, SHOP.pct.start)
    expect(r.most, 'a shopper came').toBeGreaterThan(0)
    expect(r.till).toEqual({ coins: 3 * SHOP.units * price, goods: 3 * SHOP.units })
    // sold out: each place keeps its good, for the next press to restock
    expect(r.shelves.map((s: any) => [s.good, s.units])).toEqual([0, 1, 2].map(() => ['lettuce', 0]))
    expect(r.xp, 'what shoppers buy is not your doing: no XP until you take the till').toBe(0)
    // outside, against the hall's north wall right by the till: not offered through the wall, but on the compass
    await game.teleport(TILL.x, 1.4, HALL.z0 - 0.6, P, -0.3)
    // (watched from the game's first look round from there, for four seconds of them)
    await lookedRound(page, TILL.x, HALL.z0 - 0.6)
    expect(await everOffered(page, 'farm-market-till', 4000), 'the till through the wall').toBe(false)
    await until(game, () => (window as any).__home.useHome.getState().compass.some((m: any) => m.id === 'farm-market-till'))
    // inside at the counter: E takes the till
    await atTill(game)
    await nearbyIs(game, 'farm-market-till')
    const before = await farm(page)
    const xp0 = await xp(page)
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.farm.state.market.till.coins === 0)
    const after = await farm(page)
    // (the till's XP can reach a level, whose coins come in by themselves)
    expect(after.coins - levelPay(before.xp.paid, after.xp.paid)).toBe(before.coins + r.till.coins)
    expect(after.stats.sold).toBe(before.stats.sold + r.till.goods)
    expect(after.stats.earned).toBe(before.stats.earned + r.till.coins)
    expect(after.market.till).toEqual({ coins: 0, goods: 0 })
    expect(await xp(page)).toBe(xp0 + xpForSale(r.till.coins))
  })

  test('the till on the compass: tapped in the garden, it walks you through the gate and in at the door to the till', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await ownShop(game)
    // the till full enough to be worth the walk; nothing else ready anywhere
    await page.evaluate((coins) => {
      const f = (window as any).__home.farm
      for (const p of Object.values(f.state.producers) as any[]) p.stock.fill(0)
      f.state.market.till = { coins, goods: 20 }
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    }, SHOP.readyAt + 50)
    // in the garden by the gate, looking towards the market
    await game.teleport(4.2, 1.4, 10.8, yawTo(4.2, 10.8, TILL.x, TILL.z), 0)
    await until(game, () => (window as any).__home.useHome.getState().compass.some((m: any) => m.id === 'farm-market-till' && m.item === 'coin'))
    const mark = page.locator('.compass .compass-mark:not(.compass-more)')
    await expect(mark).toHaveCount(1)
    await mark.click()
    expect(await page.evaluate(() => (window as any).__home.walk.state().id)).toBe('farm-market-till')
    await page.waitForFunction(() => (window as any).__home.walk.state().ended !== null, null, { timeout: 240_000, polling: 250 })
    expect(await page.evaluate(() => (window as any).__home.walk.state().ended)).toBe('arrived')
    await nearbyIs(game, 'farm-market-till')
    const before = await farm(page)
    const xp0 = await xp(page)
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.farm.state.market.till.coins === 0)
    // (the till's XP reaches a level, whose coins come in by themselves)
    const end = await farm(page)
    expect(end.coins - levelPay(before.xp.paid, end.xp.paid)).toBe(before.coins + SHOP.readyAt + 50)
    expect(await xp(page)).toBe(xp0 + xpForSale(SHOP.readyAt + 50))
  })

  test('time away: shoppers buy on while you are gone, the welcome-back card says what they left in the till; no XP for it', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await ownShop(game, { lettuce: 3 * SHOP.units })
    const r = await page.evaluate((units) => {
      const h = (window as any).__home
      const f = h.farm
      for (const k of [0, 1, 2]) f.fillPlace(k, 'lettuce', units)
      const xp0 = f.xpNow().points
      f.setRandom(() => 0)
      try {
        f.cameBack(30 * 60)
      } finally {
        f.setRandom(null)
      }
      return { shop: f.awaySummary()?.shop ?? null, till: { ...f.state.market.till }, xp: f.xpNow().points - xp0 }
    }, SHOP.units)
    const coins = 3 * SHOP.units * unitPrice(produceById('lettuce').price, SHOP.pct.start)
    expect(r.shop).toEqual({ goods: 3 * SHOP.units, coins })
    expect(r.till).toEqual({ coins, goods: 3 * SHOP.units })
    expect(r.xp).toBe(0)
    await panelIs(game, 'away')
    const card = page.locator('.farm-panel[aria-label="Welcome back"]')
    await expect(card).toContainText(coins.toLocaleString('en-US'))
    await card.getByRole('button', { name: 'Close', exact: true }).click()
    await until(game, () => (window as any).__home.useHome.getState().panel === null)
  })

  test('the walls hide what is inside from the lane; third person, the camera stays in the room your body is in, and out of the building from outside', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await ownShop(game)
    await fillShelves(page)
    // on the lane before the hall's north wall, looking at it: the shelves and the goods behind it are left out
    await game.teleport(11.0, 1.4, 15.6, P, 0)
    await expect
      .poll(() => page.evaluate(() => (window as any).__home.view.stats.wallCulled + (window as any).__home.view.stats.wallModels), { timeout: 60_000, message: 'things behind the wall left out' })
      .toBeGreaterThan(0)
    const third = async (x: number, z: number, yaw: number) => {
      await game.teleport(x, 1.4, z, yaw, 0)
      await eyesAt(page, x, z)
      await page.evaluate(() => (window as any).__home.useHome.getState().setView('third'))
      // its flight there over (the camera at rest), then a few seconds of frames
      await cameraStill(page)
      return cameraFor(page, 2500)
    }
    try {
      // in each room, by its north wall facing it: the camera behind you is held in that room, under its top
      for (const room of MARKET.rooms) {
        const x = (room.x0 + room.x1) / 2 + 0.6
        const z = room.z0 + 0.45
        const seen = await third(x, z, 0)
        expect(seen.length).toBeGreaterThan(1)
        for (const c of seen) {
          expect(within(room, c, 0.02), `${room.space}: the camera at ${c.x.toFixed(2)}, ${c.z.toFixed(2)} inside the room`).toBe(true)
          expect(c.y, `${room.space}: the camera under the room's top`).toBeLessThanOrEqual(room.top + 0.02)
        }
        await page.evaluate(() => (window as any).__home.useHome.getState().setView('first'))
      }
      // outside on the lane, your back to the hall's north wall: the camera behind you is kept out of the building
      const outside = await third(10.0, HALL.z0 - 0.15 - 0.6, 0)
      const box = bounds(MARKET)
      for (const c of outside) expect(within(box, c), `the camera at ${c.x.toFixed(2)}, ${c.z.toFixed(2)} out of the building`).toBe(false)
    } finally {
      await page.evaluate(() => (window as any).__home.useHome.getState().setView('first'))
    }
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })
})

test.describe('the supermarket while the farm is closed', { tag: '@boot' }, () => {
  test('closed an hour with the shelves stocked: after Play the card says what the shoppers left in the till, and that the contractor has new pieces', async ({ browser }) => {
    test.setTimeout(900_000)
    const context = await browser.newContext({ viewport: { width: 640, height: 360 }, baseURL: BASE })
    await undrawn(context)
    const page = await context.newPage()
    const errors: string[] = []
    watchErrors(page, errors)
    try {
      await bootApp(page)
      // the shop yours, three places of lettuce; saved as if an hour ago
      const before = await page.evaluate(
        ([price, top, units]) => {
          const f = (window as any).__home.farm
          f.reset()
          f.state.coins = price
          f.state.ladders.rate = top
          if (!f.buyMarket()) throw new Error('the shop was not bought')
          f.state.inv.lettuce = 3 * units
          for (const k of [0, 1, 2]) f.fillPlace(k, 'lettuce', units)
          window.dispatchEvent(new Event('pagehide'))
          const key = Object.keys(localStorage).find((x) => /^3d-home:farm:v1(:slot\d)?$/.test(x))!
          const save = JSON.parse(localStorage.getItem(key)!)
          save.time = Date.now() - 3600_000
          return { key, saved: JSON.stringify(save), xp: f.xpNow().points as number }
        },
        [MANAGER.shopPrice, LADDERS.rate.levels, SHOP.units] as const,
      )
      // put back as the next page starts (the page going away saves the farm as it is then)
      await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [before.key, before.saved] as [string, string])
      // the farm's dice always yes from the next page's first roll (as 23's other shoppers, setRandom(() => 0)): the
      // hour away is played as that page starts, before a test could set them, so they are on the page before it
      // (`window.__homeDice`, read on a ?debug page: switchesByPage in src/farm/state/core.ts)
      await page.addInitScript(() => ((window as any).__homeDice = () => 0))
      await page.reload()
      const play = page.locator('.intro .primary')
      await expect(play).toBeEnabled({ timeout: 300_000 })
      await play.click()
      const card = page.locator('.farm-panel[aria-label="Welcome back"]')
      await expect(card).toBeVisible({ timeout: 120_000 })
      const r = await page.evaluate(() => {
        const f = (window as any).__home.farm
        return { away: f.awaySummary(), till: { ...f.state.market.till }, xp: f.xpNow().points as number }
      })
      // an hour of shoppers (one every two and a half minutes, each saying yes): every unit sold
      const coins = 3 * SHOP.units * unitPrice(produceById('lettuce').price, SHOP.pct.start)
      expect(r.away.shop).toEqual({ goods: 3 * SHOP.units, coins })
      expect(r.till).toEqual({ coins, goods: 3 * SHOP.units })
      // an hour is three of the farm's days: the contractor has new pieces
      expect(r.away.pieces).toBe(true)
      expect(r.xp, 'no XP for what happened while away').toBe(before.xp)
      await expect(card).toContainText(coins.toLocaleString('en-US'))
      expect(errors, errors.join('\n')).toEqual([])
    } finally {
      await context.close()
    }
  })
})
