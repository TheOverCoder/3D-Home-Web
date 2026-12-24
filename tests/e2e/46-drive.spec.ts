/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { test, expect, bootApp, watchErrors, BASE, undrawn } from './helpers'
import { ARRIVE } from '../../src/data/maps'
import { BALES, GRID } from '../../src/drive/circuit'
import { OFFICE_STAND, tractorKnocks } from '../../src/farm/data'
import { RACE, SPECIAL, raceClock, tipFor } from '../../src/farm/special'
import { coinSum } from '../../src/ui/coinSum'

// Driving (src/drive): the track is a third map, where you sit in a vehicle from the moment it comes in until you
// leave. The car's sheet drives you there for the race: a card with the medals, Start, the count, two laps against the
// clock (driven here by the scripted driver, src/drive/driver.ts: the hands on the wheel are the test's), the medal and
// its prize, and Leave back to the farm on your feet. A special order on the board is driven in the tractor: one lap
// with its timer and the tip falling, paid three times an order's pay and the tip; three knocks lose the load, the
// goods go back into the stores and the card shows the way to the garage, which makes the tractor faster and stronger.
// The vehicle is a body of the game's own physics, told what the driver asks once a physics step, so it drives the
// same at any frame rate. `DRIVE_STILLS=<folder>` saves the phone's pictures there (upright and sideways).

const settled = (page: Page, map: 'home' | 'farm' | 'track') =>
  page.waitForFunction(
    (map) => {
      const s = (window as any).__home.useHome.getState()
      return s.map === map && s.mapReady && !s.curtain
    },
    map,
    { timeout: 180_000, polling: 100 },
  )
/** No film on the drives of a test (the film has its own spec, 29-maps); the returned function puts the game's back. */
const noFilm = (page: Page) => page.evaluate(() => void ((window as any).__noFilm ??= (window as any).__home.maps.setDriveFilm(async () => {})))
const filmAgain = (page: Page) =>
  page.evaluate(() => {
    ;(window as any).__noFilm?.()
    ;(window as any).__noFilm = null
  })
const driving = (page: Page) =>
  page.evaluate(() => {
    const h = (window as any).__home
    const s = h.useHome.getState()
    return { map: s.map, place: h.farm.state.place, body: h.ecctrl().body.isEnabled(), you: { ...h.playerState.position }, actions: s.actions.length, panel: s.panel?.kind ?? null, ...h.drive.state() }
  })
/** The panel open now, by its kind. */
const panelIs = (page: Page, kind: string, timeout = 60_000) => page.waitForFunction((kind) => (window as any).__home.useHome.getState().panel?.kind === kind, kind, { timeout, polling: 100 })
/** On the track, on the grid on its wheels, you where the car is (the frame after the car stands there: your place
 *  follows the seat's in the player's own frame — a night's run read it a frame early, 13 m away), the card of the
 *  drive open. */
async function onGrid(page: Page) {
  await settled(page, 'track')
  await page.waitForFunction(() => (window as any).__home.drive?.state().grounded === 4, null, { timeout: 60_000 })
  await page.waitForFunction(
    () => {
      const h = (window as any).__home
      const car = h.drive.state().pose
      const you = h.playerState.position
      return Math.hypot(you.x - car.x, you.z - car.z) < 0.3
    },
    null,
    { timeout: 60_000 },
  )
  await panelIs(page, 'drive')
}
/** Start on the card, the scripted driver's hands on the wheel, until the count is over. */
async function startDriven(page: Page) {
  await page.evaluate(() => (window as any).__home.drive.auto(true))
  await page.locator('.farm-panel').getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.run-chip')).toHaveAttribute('data-phase', /count|go/)
  await expect(page.locator('.run-chip')).toHaveAttribute('data-phase', 'go', { timeout: 30_000 })
}
/** The farm's driving as on a new farm (the shared page keeps its farm between tests): no special order, none sent, no
 *  race driven, the tractor as it came. */
const newToDriving = (page: Page) =>
  page.evaluate(() => {
    const f = (window as any).__home.farm.state
    f.special.order = null
    f.special.sent = 0
    f.race = { best: 0, medal: 0, runs: 0, paidDay: 0, paidN: 0 }
    f.ladders['tractor-speed'] = 0
    f.ladders['tractor-strength'] = 0
  })

/** How nearly the first-person view looks along `heading` (the cosine of the angle between them: 1 is dead on). */
const facing = (page: Page, heading: number) => page.evaluate((heading) => Math.cos((window as any).__home.look.yaw - heading), heading)

/** A special order on the board, the goods it asks for in store (and nothing else of them), coins to spend. Its lines
 *  and pay. */
const specialOrder = (page: Page, coins = 5000): Promise<{ coins: number; lines: { good: string; want: number }[] }> =>
  page.evaluate((coins) => {
    const h = (window as any).__home
    const o = h.special.come()
    for (const l of o.lines) h.farm.state.inv[l.good] = l.want
    h.farm.state.coins = coins
    return { coins: o.coins, lines: o.lines.map((l: any) => ({ good: l.good, want: l.want })) }
  }, coins)
/** What the track draws from the seat now, as 05-budget counts a view: the camera's pass on its own (the sun's map left
 *  as it is), then once more with the map redrawn — the difference is the sun's pass. */
const counted = (page: Page) =>
  page.evaluate(() => {
    const h = (window as any).__home
    const gl = h.gl
    const keep = { auto: gl.info.autoReset, shadows: gl.shadowMap.autoUpdate }
    gl.info.autoReset = false
    gl.shadowMap.autoUpdate = false
    try {
      gl.shadowMap.needsUpdate = false
      gl.info.reset()
      gl.render(h.scene, h.camera)
      const camera = { draws: gl.info.render.calls as number, triangles: gl.info.render.triangles as number }
      gl.shadowMap.needsUpdate = true
      gl.info.reset()
      gl.render(h.scene, h.camera)
      return { camera, shadow: { draws: gl.info.render.calls - camera.draws, triangles: gl.info.render.triangles - camera.triangles } }
    } finally {
      gl.info.autoReset = keep.auto
      gl.shadowMap.autoUpdate = keep.shadows
      gl.shadowMap.needsUpdate = true
    }
  })
/** The budget every view is held to (tests/e2e/05-budget-and-fallback.spec.ts, LIMITS): the track is far under it. */
const LIMITS = { camera: { triangles: 250_000, draws: 700 }, shadow: { triangles: 150_000, draws: 250 } }
async function underBudget(page: Page, what: string) {
  const c = await counted(page)
  console.log(`the track, ${what}: camera ${c.camera.draws} draws / ${c.camera.triangles} triangles, the sun's pass ${c.shadow.draws} / ${c.shadow.triangles}`)
  for (const pass of ['camera', 'shadow'] as const)
    for (const n of ['triangles', 'draws'] as const) {
      expect(c[pass][n], `${what}: the ${pass} pass's ${n}, something drawn`).toBeGreaterThanOrEqual(pass === 'camera' ? 1 : 0)
      expect(c[pass][n], `${what}: the ${pass} pass's ${n}, under the budget`).toBeLessThan(LIMITS[pass][n])
    }
}

/** The order board open on its Orders tab. */
const openBoard = (page: Page) => page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'orders' }))

test.describe('driving', () => {
  test.afterEach(async ({ game }) => {
    await filmAgain(game.page)
    await game.page.evaluate(() => {
      const h = (window as any).__home
      h.drive?.auto?.(false)
      h.special?.quiet?.(true)
    })
  })

  test('the race: the car drives you to the track, the card starts two laps against the clock, a medal pays, and Leave brings you back on your feet', async ({ game }) => {
    test.setTimeout(900_000)
    const { page } = game
    await game.ready('farm')
    await newToDriving(page)
    await noFilm(page)
    await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'car' }))
    await page.getByRole('button', { name: 'Drive to the track' }).click()
    await onGrid(page)
    const sat = await driving(page)
    expect(sat.place).toBe('track')
    expect(sat.on).toBe(true)
    // the walking body is out of the world, and you are where the car is: on the grid, on its four wheels
    expect(sat.body).toBe(false)
    expect(Math.hypot(sat.pose.x - GRID.x, sat.pose.z - GRID.z)).toBeLessThan(0.3)
    expect(Math.hypot(sat.you.x - sat.pose.x, sat.you.z - sat.pose.z)).toBeLessThan(0.3)
    expect(sat.pose.up).toBeGreaterThan(0.99)
    expect(sat.actions).toBe(0)
    // the race's card: its laps, the three medals with their times; the car is held until Start
    const card = page.locator('.farm-panel')
    await expect(card).toContainText('The race')
    await expect(card).toContainText(`${RACE.laps} laps`)
    await expect(card.locator('.drive-medal')).toHaveCount(3)
    for (const t of RACE.times) await expect(card).toContainText(raceClock(t))
    expect(sat.hold).toBe(true)
    await underBudget(page, 'the car on the grid')
    await page.keyboard.down('KeyW')
    const still = await page.evaluate(async () => {
      for (let i = 0; i < 30; i++) await new Promise((r) => requestAnimationFrame(r))
      return (window as any).__home.drive.state().speed
    })
    await page.keyboard.up('KeyW')
    expect(Math.abs(still)).toBeLessThan(0.2)
    const before = await page.evaluate(() => ({ coins: (window as any).__home.farm.state.coins, race: { ...(window as any).__home.farm.state.race } }))
    expect(before.race.best).toBe(0)

    // Start: the count, then the clock runs and the car goes; the lap is counted on the chip
    await startDriven(page)
    await expect(page.locator('.run-chip .run-clock')).toHaveText(/^\d:\d\d\.\d$/)
    await expect(page.locator('.run-chip')).toContainText(`Lap 1/${RACE.laps}`)
    await expect(page.locator('.run-chip')).toContainText(`Lap 2/${RACE.laps}`, { timeout: 240_000 })
    expect((await driving(page)).run.gate).toBeGreaterThanOrEqual(0)

    // the line after the last lap: the time, its medal (the scripted driver's own time is gold's; silver at the least),
    // the prizes paid and the record kept
    await panelIs(page, 'drive-result', 240_000)
    const done = await page.evaluate(() => {
      const h = (window as any).__home
      return { result: h.useHome.getState().panel.result, coins: h.farm.state.coins, race: { ...h.farm.state.race }, hold: h.drive.state().hold }
    })
    expect(done.result.what).toBe('race')
    expect(done.result.ms).toBeGreaterThan(RACE.floor)
    expect(done.result.ms).toBeLessThanOrEqual(RACE.times[1])
    expect(done.result.medal).toBeGreaterThanOrEqual(2)
    expect(done.result.best).toBe(true)
    expect(done.race).toMatchObject({ best: done.result.ms, medal: done.result.medal, runs: 1 })
    const prize = done.result.prizes.reduce((n: number, p: any) => n + (p.coins ?? 0), 0)
    expect(prize).toBeGreaterThan(0)
    expect(done.coins).toBeGreaterThanOrEqual(before.coins + prize)
    expect(done.hold).toBe(true)
    await expect(card).toContainText(raceClock(done.result.ms))
    await expect(card).toContainText('New best')
    await expect(card.getByRole('button', { name: 'Again' })).toBeVisible()

    // Leave: back to the farm, out of the car where a drive there always ends, walking
    await card.getByRole('button', { name: 'Leave' }).click()
    await settled(page, 'farm')
    await page.waitForFunction(() => (window as any).__home.ecctrl().body.isEnabled())
    const now = await page.evaluate(() => {
      const h = (window as any).__home
      return { place: h.farm.state.place, on: h.drive.seat.on, body: h.ecctrl().body.isEnabled() }
    })
    expect(now).toMatchObject({ place: 'farm', on: false, body: true })
    await page.waitForFunction((at) => Math.hypot((window as any).__home.playerState.position.x - at.x, (window as any).__home.playerState.position.z - at.z) < 1.5, ARRIVE.farm, { timeout: 30_000 })
    // looking where a drive there always leaves you looking, not where the car pointed on the track
    expect(await facing(page, ARRIVE.farm.heading)).toBeGreaterThan(0.99)
    await expect(page.locator('.run-chip')).toHaveCount(0)
  })

  test('a special order: put in on the board, driven in the tractor with its timer, paid three times over and a tip for the time; the garage makes the tractor faster', async ({ game }) => {
    test.setTimeout(900_000)
    const { page } = game
    await game.ready('farm')
    await newToDriving(page)
    await noFilm(page)
    const order = await specialOrder(page)
    // delivery day (the week's events: a Tuesday of the test's own): the order on the board takes the day's strength on
    // the farm's next frame and keeps it once the day is over — the events off again, the plank, the run's chip and the
    // pay below are all twice the tip ("a deal made is kept")
    await page.evaluate(() => (window as any).__home.events.set(new Date(2026, 10, 17, 10).getTime()))
    await page.waitForFunction(() => (window as any).__home.special.now().tips === 2, null, { timeout: 30_000 })
    expect(
      await page.evaluate(() => {
        const h = (window as any).__home
        h.events.set(null)
        h.farm.tick(1)
        return h.special.now().tips
      }),
    ).toBe(2)

    // the garage, at the tractor in its yard: a step of speed bought on its card (the rest of the ladder by the game's
    // own buy, to keep the drive short)
    const garage = await page.evaluate(() => {
      const h = (window as any).__home
      const def = h.interactables().find((d: any) => d.id === 'farm-garage')
      const label = typeof def.label === 'function' ? def.label() : def.label
      const on = !def.enabled || def.enabled()
      def.run()
      return { label, on }
    })
    expect(garage).toEqual({ label: 'Garage', on: true })
    const panel = page.locator('.farm-panel')
    await expect(panel).toContainText('Garage')
    await expect(panel).toContainText('32 km/h')
    await panel.getByRole('button', { name: /^A stronger engine/ }).click()
    await panel.getByRole('button', { name: /^Buy/ }).click()
    await panelIs(page, 'garage')
    await expect(panel).toContainText('Level 2')
    const fast = await page.evaluate(() => {
      const h = (window as any).__home
      while (h.farm.buyLadder('tractor-speed'));
      const f = h.farm.state
      f.coins = 100
      h.useHome.getState().closePanel()
      return f.ladders['tractor-speed']
    })
    expect(fast).toBe(4)

    // the board: the special order's plank over the places, Put in, then Drive
    await openBoard(page)
    const plank = page.locator('.farm-special')
    await expect(plank).toContainText('Special order')
    const base = Math.round(order.coins / SPECIAL.pay)
    expect(order.coins).toBe(base * SPECIAL.pay)
    const tip = tipFor(base, 0, 2)
    expect(tip).toBe(2 * tipFor(base, 0))
    await expect(plank.locator('.ob-tip')).toHaveText(new RegExp(`^×2 tip up to\\s*${coinSum(tip)}$`))
    await plank.getByRole('button', { name: /^Put in/ }).click()
    const drive = plank.getByRole('button', { name: /^Drive this order yourself/ })
    await expect(drive).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => (window as any).__home.special.now().drive)).toBe('go')
    await drive.click()
    await onGrid(page)
    await expect(panel).toContainText('Special delivery')
    await expect(panel).toContainText(`${tractorKnocks(0)} knocks lose the load`)
    await underBudget(page, 'the tractor on the grid, the bales out')

    // the drive: the timer counts up in minutes and seconds, the tip beside it, the knocks the load can take
    await startDriven(page)
    const chip = page.locator('.run-chip')
    await expect(chip.locator('.run-clock')).toHaveText(/^\d:\d\d$/)
    await expect(chip.locator('.run-tip')).toHaveText(`+${coinSum(tip)}`)
    await expect(chip.locator('.run-knocks')).toHaveText(String(tractorKnocks(0)))
    await expect(chip.getByRole('button')).toHaveCount(0)
    await panelIs(page, 'drive-result', 240_000)
    const done = await page.evaluate(() => {
      const h = (window as any).__home
      const f = h.farm.state
      return { result: h.useHome.getState().panel.result, coins: f.coins, special: { order: f.special.order, sent: f.special.sent }, inv: { ...f.inv } }
    })
    expect(done.result.what).toBe('delivered')
    // the garage's fastest tractor, round the bales with no knock, earns the whole tip
    expect(done.result.knocks).toBe(0)
    expect(done.result.seconds).toBeLessThan(SPECIAL.fast)
    expect(done.result.tip).toBe(tipFor(base, done.result.seconds, 2))
    expect(done.result.tip).toBe(tip)
    expect(done.result.coins).toBe(order.coins)
    expect(done.coins).toBeGreaterThanOrEqual(100 + order.coins + done.result.tip)
    expect(done.special).toEqual({ order: null, sent: 1 })
    for (const l of order.lines) expect(done.inv[l.good]).toBe(0)
    await expect(panel).toContainText('Delivered!')
    await expect(panel).toContainText('No knock')

    // back to the farm: out of the tractor by the order office, and the board counts down to the next
    await panel.getByRole('button', { name: 'Back to the farm' }).click()
    await settled(page, 'farm')
    await page.waitForFunction((at) => Math.hypot((window as any).__home.playerState.position.x - at.x, (window as any).__home.playerState.position.z - at.z) < 1.5, OFFICE_STAND, { timeout: 30_000 })
    // facing the office's computer (src/drive/session.ts, AT_OFFICE), not the way the tractor ended on the track
    expect(await facing(page, Math.PI / 2)).toBeGreaterThan(0.99)
    await openBoard(page)
    await expect(page.locator('.farm-special.waiting')).toContainText('Special order in')
  })

  test('three knocks lose the load: the goods go back into the stores, and the card shows the way to the garage for a tougher frame', async ({ game }) => {
    test.setTimeout(900_000)
    const { page } = game
    await game.ready('farm')
    await newToDriving(page)
    await noFilm(page)
    const order = await specialOrder(page)
    expect(await page.evaluate(() => (window as any).__home.special.fill())).toBe(order.lines.reduce((n, l) => n + l.want, 0))
    await openBoard(page)
    await page
      .locator('.farm-special')
      .getByRole('button', { name: /^Drive this order yourself/ })
      .click()
    await onGrid(page)
    await page.locator('.farm-panel').getByRole('button', { name: 'Start' }).click()
    await expect(page.locator('.run-chip')).toHaveAttribute('data-phase', 'go', { timeout: 30_000 })
    // two knocks taken already (the test's), then the tractor is put before a stack of bales and driven into it
    const bale = BALES[0]
    await page.evaluate(
      ([s, off]) => {
        const h = (window as any).__home
        const run = h.drive.run()
        run.knocks = run.spec.knocks - 1
        h.drive.put(s - 11, off)
      },
      [bale.s, bale.off] as const,
    )
    await page.keyboard.down('KeyW')
    await panelIs(page, 'drive-result', 120_000)
    await page.keyboard.up('KeyW')
    const lost = await page.evaluate(() => {
      const h = (window as any).__home
      const f = h.farm.state
      return { result: h.useHome.getState().panel.result, coins: f.coins, order: f.special.order, sent: f.special.sent, inv: { ...f.inv } }
    })
    const goods = order.lines.reduce((n, l) => n + l.want, 0)
    expect(lost.result).toEqual({ what: 'failed', knocks: tractorKnocks(0), back: goods })
    expect(lost.coins).toBe(5000)
    expect(lost.sent).toBe(0)
    // the order is still on the board, empty again, and its goods are in store
    expect(lost.order.lines.map((l: any) => l.have)).toEqual(order.lines.map(() => 0))
    for (const l of order.lines) expect(lost.inv[l.good]).toBe(l.want)
    const card = page.locator('.farm-panel')
    await expect(card).toContainText('The load is lost')
    await expect(card).toContainText(`The tractor took ${tractorKnocks(0)} knocks. The goods are back in your stores.`)
    await expect(card).toContainText('A tougher frame')

    // Garage: the drive home, and the garage's panel open there; a step of the frame takes one more knock
    await card.getByRole('button', { name: 'Garage' }).click()
    await settled(page, 'farm')
    await panelIs(page, 'garage')
    await expect(card.locator('.tag', { hasText: new RegExp(`^${tractorKnocks(0)} knocks$`) }).first()).toBeVisible()
    await card.getByRole('button', { name: /^A tougher frame/ }).click()
    await card.getByRole('button', { name: /^Buy/ }).click()
    await panelIs(page, 'garage')
    await expect(card.locator('.sheet-sub .tag, .tag', { hasText: new RegExp(`^${tractorKnocks(1)} knocks$`) }).first()).toBeVisible()
    await expect(card.locator('.tag', { hasText: new RegExp(`^${tractorKnocks(0)} knocks$`) })).toHaveCount(0)
    expect(await page.evaluate(() => (window as any).__home.farm.state.ladders['tractor-strength'])).toBe(1)
  })
})

/** Two boxes share no point. */
const apart = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y

// A phone of its own (touch, a coarse pointer), upright then sideways: the seat's controls — the stick on the left
// steers and is the pedal; on the right BRAKE, and ROAD (back on the road) — inside the screen and clear of one another
// and of the run's chip; the brake under a thumb stops the tractor.
test.describe('driving on a phone', { tag: '@boot' }, () => {
  test('the seat on a touch screen: the stick, BRAKE and ROAD, upright and sideways, with the run chip clear of them', async ({ browser }) => {
    test.setTimeout(1_500_000)
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, baseURL: BASE })
    // (where the boxes stand is read, and no pixel of the game's: nothing is drawn, but for a still)
    const stills = process.env.DRIVE_STILLS
    if (!stills) await undrawn(context)
    const page = await context.newPage()
    const errors: string[] = []
    watchErrors(page, errors)
    if (stills) mkdirSync(stills, { recursive: true })
    const SIZES = [
      { name: 'upright', width: 390, height: 844 },
      { name: 'sideways', width: 844, height: 390 },
    ]
    /** A picture of the page as it stands, at both sizes (only where they are asked for). */
    const still = async (name: string, each?: (size: string) => Promise<void>) => {
      for (const s of SIZES) {
        await page.setViewportSize({ width: s.width, height: s.height })
        await page.evaluate(async () => {
          for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r))
        })
        await each?.(s.name)
        if (stills) await page.screenshot({ path: `${stills}/${name}-${s.name}.png` })
      }
      await page.setViewportSize(SIZES[0])
    }
    try {
      await bootApp(page)
      await noFilm(page)
      // the Orders tab with the special order's plank: counting down to the next, then one waiting
      await page.evaluate(() => {
        const h = (window as any).__home
        h.farm.state.special.next = 754
        h.farm.state.coins = 5000
      })
      await openBoard(page)
      await expect(page.locator('.farm-special.waiting')).toContainText('12:34')
      await still('orders-special-next')
      const order = await specialOrder(page)
      await expect(page.locator('.farm-special')).toContainText('Special order')
      /** The special plank's own things inside it and clear of one another: its name, what it pays (or READY), the ✕
       *  and its press — on the wide plank of a phone upright and the narrow one sideways. */
      const plankFits = (pays: string, press: string) => async (size: string) => {
        const plank = page.locator('.farm-special')
        await plank.scrollIntoViewIfNeeded()
        // (as it stays: READY is stamped on large and comes down to its place)
        await plank.evaluate((p) =>
          Promise.allSettled(
            p
              .getAnimations({ subtree: true })
              .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
              .map((a) => a.finished),
          ).then(() => {}),
        )
        const box = (await plank.boundingBox())!
        const parts: Record<string, { x: number; y: number; width: number; height: number }> = {}
        for (const [name, css] of Object.entries({ name: '.ob-sender b', pays, no: '.ob-no', press })) {
          const b = await plank.locator(css).first().boundingBox()
          expect(b, `${size}: the special plank's ${name} is drawn`).toBeTruthy()
          parts[name] = b!
          expect(b!.x >= box.x - 1 && b!.x + b!.width <= box.x + box.width + 1, `${size}: the special plank's ${name} inside it sideways`).toBe(true)
          expect(b!.y >= box.y - 1 && b!.y + b!.height <= box.y + box.height + 1, `${size}: the special plank's ${name} inside it up and down`).toBe(true)
        }
        for (const [a, b] of [
          ['name', 'pays'],
          ['pays', 'no'],
          ['name', 'no'],
          ['pays', 'press'],
        ])
          expect(apart(parts[a], parts[b]), `${size}: the special plank's ${a} clear of its ${b}`).toBe(true)
      }
      await still('orders-special-waiting', plankFits('.ob-coins', '.ob-put'))
      await page.evaluate(() => (window as any).__home.special.fill())
      await expect(page.locator('.farm-special').getByRole('button', { name: /^Drive this order yourself/ })).toBeVisible({ timeout: 30_000 })
      await still('orders-special-ready', plankFits('.ob-ready', '.ob-drive'))
      // the garage
      await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'garage' }))
      await expect(page.locator('.farm-panel')).toContainText('Garage')
      await still('garage')

      // the delivery: its card, then the drive with the timer and the tip
      await openBoard(page)
      await page
        .locator('.farm-special')
        .getByRole('button', { name: /^Drive this order yourself/ })
        .tap()
      await onGrid(page)
      await still('delivery-card')
      await startDriven(page)
      const brake = page.locator('#ecctrl-virtual-button', { hasText: 'BRAKE' })
      const road = page.locator('#ecctrl-virtual-button', { hasText: 'ROAD' })
      await page.waitForFunction(() => (window as any).__home.drive.state().run.ms > 9000, null, { timeout: 120_000 })
      await still('delivery-drive', async (size) => {
        const chip = (await page.locator('.run-chip').boundingBox())!
        const view = page.viewportSize()!
        const boxes = { brake: (await brake.boundingBox())!, road: (await road.boundingBox())! }
        for (const [name, b] of Object.entries(boxes)) {
          expect(b, `${size}: ${name} is drawn`).toBeTruthy()
          expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= view.width && b.y + b.height <= view.height, `${size}: ${name} inside the screen`).toBe(true)
          expect(b.width, `${size}: ${name} a thumb wide`).toBeGreaterThanOrEqual(48)
          expect(apart(b, chip), `${size}: ${name} clear of the run's chip`).toBe(true)
        }
        expect(apart(boxes.brake, boxes.road), `${size}: BRAKE clear of ROAD`).toBe(true)
        expect(chip.x >= 0 && chip.x + chip.width <= view.width, `${size}: the chip inside the screen`).toBe(true)
        // the right-hand side is theirs (the left is the stick's), and nothing of walking is offered while you sit
        expect(Math.min(boxes.brake.x, boxes.road.x), `${size}: the buttons on the right`).toBeGreaterThan(view.width / 2)
        expect(await page.locator('.act-btn, .stick-tool').count(), `${size}: no action button, no walking tools`).toBe(0)
      })
      // the brake under a thumb: the driver's own hands, and the tractor stops
      await page.evaluate(() => (window as any).__home.drive.auto(false))
      const box = (await brake.boundingBox())!
      const cdp = await context.newCDPSession(page)
      const touch = (type: string, points: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points } as any)
      await touch('touchStart', [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }])
      await page.waitForFunction(() => Math.abs((window as any).__home.drive.state().speed) < 0.1, null, { timeout: 60_000 })
      expect((await driving(page)).input.brake).toBe(true)
      await touch('touchEnd', [])

      // the load lost: its card
      await page.evaluate(
        ([s, off]) => {
          const h = (window as any).__home
          const run = h.drive.run()
          run.knocks = run.spec.knocks - 1
          h.drive.put(s - 11, off)
          h.drive.seat.auto = () => ({ steer: 0, pedal: 1, brake: false })
        },
        [BALES[0].s, BALES[0].off] as const,
      )
      await panelIs(page, 'drive-result', 120_000)
      await page.evaluate(() => (window as any).__home.drive.auto(false))
      await expect(page.locator('.farm-panel')).toContainText('The load is lost')
      await still('delivery-failed')
      await page.locator('.farm-panel').getByRole('button', { name: 'Leave' }).tap()
      await settled(page, 'farm')
      expect(order.lines.length).toBeGreaterThan(0)

      // the race: its card, the car mid-lap with the top slot, and the result's card
      await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'car' }))
      await page.getByRole('button', { name: 'Drive to the track' }).tap()
      await onGrid(page)
      await still('race-card')
      await startDriven(page)
      await page.waitForFunction(() => (window as any).__home.drive.state().run.ms > 12_000, null, { timeout: 120_000 })
      await still('race-drive')
      await panelIs(page, 'drive-result', 600_000)
      await still('race-result')
      expect(errors).toEqual([])
    } finally {
      await context.close()
    }
  })
})
