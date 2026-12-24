/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { test, expect, type Game } from './helpers'
import { CONTRACTOR_SPOT, CONTRACTOR_STAND } from '../../src/data/market'
import { CONTRACTOR, DAY, LADDERS, XP_FOR } from '../../src/farm/data'
import { offersPerDay, piecePrice } from '../../src/farm/contractor'
import { levelOf, xpAt, xpForSale } from '../../src/farm/xp'

// The farm's day (src/farm/day.ts, DAY and HOURS in src/farm/data.ts): 24 farm hours in DAY.length real seconds —
// morning, noon, evening, night — on a chip at the top (the phase's picture and the hour), in the light, and in the
// contractor's hours (src/farm/contractor.ts, ContractorPanel.tsx): at his cabin's window behind the market in the
// morning, at noon and in the evening, he buys building materials and sells a few pieces a day; at night he walks off.
// Every other spec runs at noon with the clock stopped (helpers.ts); here the clock is set and moved, and put back.
// Every number is read in the same call that moves the clock (the farm ticks every frame).

const HOUR = DAY.length / 24

const until = (game: Game, fn: () => boolean, timeout = 30_000) => game.page.waitForFunction(fn, null, { timeout, polling: 200 })
const nearbyIs = (game: Game, id: string) => game.page.waitForFunction((want) => (window as any).__home.useHome.getState().nearby?.id === want, id, { timeout: 60_000, polling: 250 })
const panelIs = (game: Game, kind: string) => game.page.waitForFunction((kind) => (window as any).__home.useHome.getState().panel?.kind === kind, kind, { timeout: 30_000, polling: 200 })
const closePanel = (page: Page) => page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
/** The farm's clock at an hour of today, stopped. */
const setHour = (page: Page, h: number) =>
  page.evaluate((h) => {
    const f = (window as any).__home.farm
    f.setHour(h)
    f.freezeDay(true)
  }, h)
/** Back to noon, the clock stopped (as every other spec has it). */
const noon = (page: Page) => setHour(page, 12)

/** A new farm at noon, its silo and barn holding `inv`, `coins` to spend, the dice the farm's own. */
const reset = (game: Game, inv: Record<string, number> = {}, coins = 200) =>
  game.page.evaluate(
    ([inv, coins]) => {
      const f = (window as any).__home.farm
      f.setRandom(null)
      f.reset()
      f.setHour(12)
      f.freezeDay(true)
      f.tick(0.01)
      Object.assign(f.state.inv, inv)
      f.state.coins = coins
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    },
    [inv, coins] as const,
  )

/** At the contractor's window, outside his cabin, looking at him (his counter board stops you a little east of
 *  CONTRACTOR_STAND, within reach). */
const AT_WINDOW = { x: CONTRACTOR_STAND.x + 0.1, z: CONTRACTOR_STAND.z }
const atWindow = (game: Game) => game.teleport(AT_WINDOW.x, 1.4, AT_WINDOW.z, Math.atan2(-(CONTRACTOR_SPOT.x - AT_WINDOW.x), -(CONTRACTOR_SPOT.z - AT_WINDOW.z)), -0.1)

/** The mean brightness of the screen (0 black … 1 white), from a screenshot decoded in the page (no image library). */
async function brightness(page: Page) {
  const shot = (await page.screenshot()).toString('base64')
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, c.width, c.height).data
    let sum = 0
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
    return sum / (d.length / 4) / 255
  }, shot)
}

test.describe('the day', () => {
  test('the chip at the top shows the phase — its picture — and the hour', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await page.evaluate(() => (window as any).__home.settings.getState().update({ hudMode: 'all' }))
    // outdoors, where the chips at the top are
    await game.teleport(-1.2, 1.4, 8.5, 0, 0)
    const chip = page.locator('.farm-chip-item.day')
    await expect(chip).toBeVisible()
    try {
      for (const phase of DAY.phases) {
        const hour = phase.from + 1
        await setHour(page, hour)
        expect(await page.evaluate(() => (window as any).__home.farm.dayNow())).toMatchObject({ hour, phase: phase.id })
        // (the chip reads the clock once a second)
        await expect(chip).toContainText(`${String(hour).padStart(2, '0')}:00`, { timeout: 10_000 })
        await expect(chip.locator('img')).toHaveAttribute('src', new RegExp(`/${phase.art}-`), { timeout: 10_000 })
      }
    } finally {
      await noon(page)
    }
  })

  test('the contractor at night: his window says how long until morning, nothing to press; in the day it opens his panel', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game)
    try {
      // his hours hour by hour, his walk off into the night and back in the morning: src/farm/state.contractor.test.ts.
      // Here his window as the button shows it. Deep in the night a status: how long until he is back at it (the
      // morning, and his walk back in its first minute)
      const hour = 23.5
      await setHour(page, hour)
      await atWindow(game)
      await until(game, () => (window as any).__home.useHome.getState().status?.id === 'farm-contractor')
      const s = await page.evaluate(() => {
        const h = (window as any).__home
        return { status: h.useHome.getState().status, nearby: h.useHome.getState().nearby?.id ?? null }
      })
      expect(s.status.icon.verb).toBe('wait')
      const morning = (24 - hour + DAY.phases[0].from) * HOUR
      expect(s.status.icon.seconds).toBeGreaterThanOrEqual(morning - 2)
      expect(s.status.icon.seconds).toBeLessThanOrEqual(morning + 60)
      expect(s.nearby).not.toBe('farm-contractor')
      // at noon he is there: his window opens his panel
      await noon(page)
      await nearbyIs(game, 'farm-contractor')
    } finally {
      await noon(page)
    }
  })

  test('he buys building materials at 10 coins each, the whole stack, only while he is there; a sale gives XP', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, { brick: 4 }, 100)
    try {
      await atWindow(game)
      await nearbyIs(game, 'farm-contractor')
      await page.keyboard.press('KeyE')
      await panelIs(game, 'contractor')
      const panel = page.locator('.farm-panel[aria-label="The contractor"]')
      await expect(panel).toBeVisible()
      const xp0 = await page.evaluate(() => (window as any).__home.farm.xpNow().points)
      // the bricks' row: Sell, the whole stack
      await panel
        .getByRole('button', { name: /^Sell\b/ })
        .first()
        .click()
      await until(game, () => (window as any).__home.farm.state.inv.brick === 0)
      const f = await page.evaluate(() => {
        const f = (window as any).__home.farm
        return { coins: f.state.coins, sold: f.state.stats.sold, earned: f.state.stats.earned, xp: f.xpNow().points }
      })
      expect(CONTRACTOR.buys).toBe(10)
      expect(f.coins).toBe(100 + 4 * CONTRACTOR.buys)
      expect(f.sold).toBe(4)
      expect(f.earned).toBe(4 * CONTRACTOR.buys)
      expect(f.xp).toBe(xp0 + xpForSale(4 * CONTRACTOR.buys))
      await closePanel(page)
      // he buys no goods, and nothing at night
      const r = await page.evaluate(() => {
        const f = (window as any).__home.farm
        f.state.inv.lettuce = 3
        f.state.inv.plank = 2
        const lettuce = f.sellToContractor('lettuce')
        f.setHour(23.5)
        const night = f.sellToContractor('plank')
        return { lettuce, night, inv: { lettuce: f.state.inv.lettuce, plank: f.state.inv.plank } }
      })
      expect(r).toEqual({ lettuce: 0, night: 0, inv: { lettuce: 3, plank: 2 } })
    } finally {
      await noon(page)
    }
  })

  test('his two ladders, open only while he is there: one more piece today, and 10 coins off each', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, {}, 2000)
    try {
      // at night neither can be bought
      const night = await page.evaluate(() => {
        const f = (window as any).__home.farm
        f.setHour(23.5)
        const r = { stock: f.ladderOpen('stock'), discount: f.ladderOpen('discount'), buy: f.buyLadder('stock') }
        f.setHour(12)
        return r
      })
      expect(night).toEqual({ stock: false, discount: false, buy: false })
      // at noon: the stock ladder's first step from its card (the row opens it), its Buy armed a moment after
      expect(await page.evaluate(() => (window as any).__home.farm.contractorOffers().length)).toBe(offersPerDay(0))
      const xp0 = await page.evaluate(() => (window as any).__home.farm.xpNow().points)
      await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'ladder', id: 'stock' }))
      await panelIs(game, 'ladder')
      await page.waitForTimeout(600)
      await page.locator('.farm-confirm .farm-buy').click()
      await until(game, () => (window as any).__home.farm.state.ladders.stock === 1)
      const stock = await page.evaluate(() => {
        const f = (window as any).__home.farm
        return { coins: f.state.coins, offers: f.contractorOffers().length, xp: f.xpNow().points }
      })
      expect(stock.coins).toBe(2000 - LADDERS.stock.price[0])
      expect(stock.offers, 'one more piece today').toBe(offersPerDay(1))
      expect(stock.xp).toBe(xp0 + XP_FOR.build)
      await closePanel(page)
      // a step of the discount: his pieces cost 10 less, at once
      const deal = await page.evaluate(() => {
        const f = (window as any).__home.farm
        const ok = f.buyLadder('discount')
        const coins = f.state.coins
        const k = f.contractorOffers().findIndex((o: any) => !o.sold)
        const bought = f.buyFromContractor(k)
        return { ok, bought, paid: coins - f.state.coins }
      })
      expect(deal.ok).toBe(true)
      expect(deal.bought).toBe(true)
      expect(deal.paid).toBe(piecePrice(1))
      expect(piecePrice(1)).toBe(CONTRACTOR.sells - 10)
    } finally {
      await noon(page)
    }
  })

  test('at night it is darker, never black: the canvas is lit above a floor', async ({ game }) => {
    // at the house (the farm's clock runs there too): in its garden, looking back at it; nothing over the scene
    await game.ready()
    const { page } = game
    await game.teleport(0, 1.4, 12.5, 0, 0.02)
    await page.evaluate(() => (window as any).__home.settings.getState().update({ hudMode: 'clean' }))
    try {
      await setHour(page, 12)
      await page.waitForTimeout(3000)
      const day = await brightness(page)
      // (the clock stopped is noon's light, whatever the hour: running, the night's)
      await page.evaluate(() => {
        const f = (window as any).__home.farm
        f.setHour(23.5)
        f.freezeDay(false)
      })
      await page.waitForTimeout(3000)
      const night = await brightness(page)
      console.log(`mean brightness: noon ${day.toFixed(3)}, night ${night.toFixed(3)}`)
      expect(night, 'night is darker than noon').toBeLessThan(day * 0.97)
      expect(night, 'never black: lit at least a third as much as noon').toBeGreaterThan(day * 0.3)
      expect(night, 'never black').toBeGreaterThan(0.08)
    } finally {
      await noon(page)
      await page.evaluate(() => (window as any).__home.settings.getState().update({ hudMode: 'all' }))
    }
  })

  test("the farm's lamps give real light from the evening: the nearest ones, as many as the graphics ask for, none by day; a carved pumpkin and the oven's fire too", async ({ game }) => {
    // src/farm/lampLight.ts, `LampLights` in src/farm/decorScene.tsx: a point light in the glass of each of the nearest
    // lamps, out of the scene by day (the day's picture costs what it did), in it at night at the level the glass glows
    await game.ready('farm')
    const { page } = game
    await reset(game)
    await game.teleport(-1.2, 1.4, 7.4, Math.PI + 0.7, -0.25)
    /** The lamps' lights in the scene: whether they are in it, and where the lit ones are. */
    const lights = () =>
      page.evaluate(() => {
        const h = (window as any).__home
        const lit: { x: number; z: number; y: number }[] = []
        let count = 0
        let shown = false
        h.scene.getObjectByName('farm-decor')?.traverse((o: any) => {
          if (!o.isPointLight) return
          count++
          shown = o.parent.visible
          if (shown && o.intensity > 1) lit.push({ x: +o.position.x.toFixed(2), y: +o.position.y.toFixed(2), z: +o.position.z.toFixed(2) })
        })
        return { count, shown, lit: lit.sort((a, b) => a.x - b.x) }
      })
    const pin = (gfx: Record<string, string>) => page.evaluate((gfx) => (window as any).__home.settings.getState().update({ gfx }), gfx)
    try {
      // no lamp on the farm: no light is made for one
      expect((await lights()).count).toBe(0)
      // three lamps and a path lantern, the lantern and one lamp far off
      await page.evaluate(() => {
        const f = (window as any).__home.farm
        const l = f.state.layout
        l.decor = [
          ...l.decor,
          { id: 9001, kind: 'lamp', x: 0, z: 10, rot: 0 },
          { id: 9002, kind: 'lamp', x: 3, z: 11, rot: 0 },
          { id: 9003, kind: 'lamp', x: 12, z: 2, rot: 0 },
          { id: 9004, kind: 'lantern', x: -12, z: -6, rot: 0 },
        ]
        f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
      })
      await pin({ lamps: 'few' })
      await page.waitForFunction(() => {
        let n = 0
        ;(window as any).__home.scene.getObjectByName('farm-decor')?.traverse((o: any) => (n += o.isPointLight ? 1 : 0))
        return n === 2
      })
      // noon, the clock stopped: there, and out of the scene
      expect(await lights()).toEqual({ count: 2, shown: false, lit: [] })
      // the night's shaders are made now, by day, as the frames will draw them (src/scene/Warmup.tsx's `warmVariantNow`
      // through src/lib/programsFor.ts, a program at a time): the programs there are once no set is being made and
      // their number has stood still for ten frames. (The sun's map has two small ones of its own, depth only: three makes
      // them as the map is next drawn with both kinds of casters in it, by day or at dusk as it falls. Ten milliseconds the
      // two, once, drawn in software: no stall, and not counted)
      const programs = () =>
        page.evaluate(async () => {
          const h = (window as any).__home
          const frame = () => new Promise((done) => requestAnimationFrame(() => done(0)))
          for (let still = 0, n = -1; still < 10; await frame()) {
            const now = h.gl.info.programs.length
            still = now === n && h.warming() === 0 ? still + 1 : 0
            n = now
          }
          return h.gl.info.programs.filter((p: any) => p.type !== 'MeshDepthMaterial').map((p: any) => p.id as number)
        })
      const byDay = await programs()
      // night, the clock running: the two nearest lamps are lit, each light in its lamp's glass
      await page.evaluate(() => {
        const f = (window as any).__home.farm
        f.freezeDay(false)
        f.setHour(23)
      })
      await expect.poll(lights, { timeout: 30_000 }).toEqual({
        count: 2,
        shown: true,
        lit: [
          { x: 0, y: 2.2, z: 10 },
          { x: 3, y: 2.2, z: 11 },
        ],
      })
      // night came and nothing was compiled for it: every program the lit farm draws with was there by day (compiled
      // for the screen instead of the effects' buffer they were programs no frame used, and dusk stalled for seconds)
      const atNight = await programs()
      expect(
        atNight.filter((id: number) => !byDay.includes(id)),
        'shaders compiled as night fell',
      ).toEqual([])
      // asked for more: every lamp there is, the lantern's light lower and in its own glass, off its crook
      // (dark until their shaders are made, on a slow runner more than half a minute: waited for first)
      await pin({ lamps: 'many' })
      await programs()
      await expect
        .poll(async () => (await lights()).lit, { timeout: 30_000 })
        .toEqual([
          { x: -11.78, y: 0.86, z: -6 },
          { x: 0, y: 2.2, z: 10 },
          { x: 3, y: 2.2, z: 11 },
          { x: 12, y: 2.2, z: 2 },
        ])
      // not only lamps: a pumpkin scarecrow's carved face is a small light of its own, and the oven's fire lights the
      // yard before its mouth while it bakes (src/farm/lampLight.ts: `DECOR_LIGHT`, the hearths)
      const fire = await page.evaluate(() => {
        const f = (window as any).__home.farm
        const l = f.state.layout
        l.decor = [...l.decor, { id: 9005, kind: 'scarecrow-pumpkin', x: 6, z: 14, rot: 0 }]
        Object.assign(f.state.inv, { flour: 1, sugar: 1, egg: 2, milk: 1, lemon: 2 })
        const queued = f.addJob('oven', 'lemon_cake')
        f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
        return { queued, stage: f.machineStage('oven'), oven: l.places.oven }
      })
      expect(fire.stage, JSON.stringify(fire)).toBe('working')
      await expect.poll(async () => (await lights()).lit, { timeout: 30_000 }).toEqual(expect.arrayContaining([{ x: 6, y: 1.62, z: 14 }]))
      const lit = (await lights()).lit
      expect(lit).toHaveLength(6)
      const hearth = lit.filter((l) => l.y === 0.8)
      expect(hearth, JSON.stringify(lit)).toHaveLength(1)
      expect(Math.hypot(hearth[0].x - fire.oven.x, hearth[0].z - fire.oven.z)).toBeCloseTo(1.6, 1)
      // asked for none: the lamps keep their glow and their pools, and no light is in the scene
      await pin({ lamps: 'off' })
      await expect.poll(async () => (await lights()).count, { timeout: 30_000 }).toBe(0)
      // back at noon they go out
      await pin({ lamps: 'few' })
      await expect.poll(async () => (await lights()).shown, { timeout: 30_000 }).toBe(true)
      await noon(page)
      await expect.poll(async () => (await lights()).shown, { timeout: 30_000 }).toBe(false)
    } finally {
      await pin({})
      await reset(game)
    }
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('another farm switched to shows its own hour and level, with no level-up show; and back', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await game.teleport(-1.2, 1.4, 8.5, 0, 0)
    const points = xpAt(5) + 3
    const night = 22
    // this farm as a file, moved on to the night and to level 5, loaded into the third slot and played, then back
    const r = await page.evaluate(
      ([points, t]) => {
        const h = (window as any).__home
        const { slots, farm: f } = h
        f.reset()
        f.setHour(12)
        f.saveFarm()
        const file = JSON.parse(slots.exportSlot(1).text)
        // (keeping the save's mark of the curve it was counted on: a save without one is from before, and converted)
        file.save.xp = { ...file.save.xp, points, paid: 1 }
        file.save.day = { t }
        const events = f.xpEventCount()
        const here = { day: f.dayNow(), level: f.xpNow().level }
        slots.importSlot(3, JSON.stringify(file))
        slots.switchSlot(3)
        const there = { day: f.dayNow(), level: f.xpNow().level, events: f.xpEventCount() }
        return { events, here, there }
      },
      [points, (night - DAY.start) * HOUR] as const,
    )
    try {
      expect(r.here.day.phase).toBe('noon')
      // (loaded, the farm goes on for the moment since it was saved: time away passes with the clock stopped too)
      expect(r.there.day.phase).toBe('night')
      expect(r.there.day.hour).toBeCloseTo(night, 2)
      expect(r.there.level).toBe(levelOf(points))
      expect(r.there.events, 'switching farms is not play: no level-up').toBe(r.events)
      await expect(page.locator('.farm-chip-item.day')).toContainText(`${night}:00`, { timeout: 10_000 })
      await expect(page.locator('.farm-chip-item.day img')).toHaveAttribute('src', /\/crescent-moon-/)
    } finally {
      const back = await page.evaluate(() => {
        const { slots, farm: f } = (window as any).__home
        slots.switchSlot(1)
        slots.deleteSlot(3)
        return { slot: slots.currentSlot(), events: f.xpEventCount(), level: f.xpNow().level }
      })
      expect(back).toMatchObject({ slot: 1, events: r.events, level: r.here.level })
      await noon(page)
    }
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })
})
