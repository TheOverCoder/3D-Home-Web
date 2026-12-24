/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { test, expect, BASE, bootApp, closePanel, onMap, watchErrors, yawTo, type Game, undrawn } from './helpers'
import { CHEST_FOOT, CHEST_SPOTS, chestStand, type ChestSpot } from '../../src/data/chestSpots'
import { CHEST, chestCoins } from '../../src/farm/chests'
import { LADDERS } from '../../src/farm/data'
import { ladderPrice } from '../../src/farm/market'
import { UNLOCKS } from '../../src/farm/unlocks'

// Treasure chests (src/farm/Chests.tsx, chests.ts, state/chests.ts; src/data/chestSpots.ts): one stands hidden on the
// farm's map (up to four with the estate agent's treasure map), is found by walking (no mark on the compass: a glint
// over it within a few metres), is opened with the action button beside it, and another appears at another spot
// after a wait. Here: every hiding spot asked of the farm as it is built (the physics world: nothing in the chest's
// way, room to stand before it, a way to it), one found and opened on the shared page, the treasure map bought at the
// estate office, and one opened with the round button on a phone, upright and sideways.
//
// The farm's time is moved by its own `tick` in the call that reads it, and its dice are set where a prize or a spot
// must come up (tests.md).

const spotOf = (id: string) => CHEST_SPOTS.find((s) => s.id === id)!
/** Where a player stands to open a chest: before its lock, a step off it (its lock faces `heading`: 0 south, +z). */
const before = (s: ChestSpot, far = 0.75) => ({ x: s.x + Math.sin(s.heading) * (CHEST_FOOT.hz + far), z: s.z + Math.cos(s.heading) * (CHEST_FOOT.hz + far) })

/** A new farm at noon, the clock stopped, with `coins`, the dice the game's own. */
const reset = (page: Page, coins = 0) =>
  page.evaluate((coins) => {
    const f = (window as any).__home.farm
    f.reset()
    f.setRandom(null)
    f.setHour(12)
    f.freezeDay(true)
    f.state.coins = coins
    f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
  }, coins)

/** These chests standing (the tests' door: `__home.chests.stand`), each with its offer registered and no other. */
async function stand(page: Page, ids: string[]) {
  await page.evaluate((ids) => (window as any).__home.chests.stand(ids), ids)
  await page.waitForFunction(
    (ids) => {
      const there = ((window as any).__home.interactables() as { id: string }[]).map((d) => d.id).filter((id) => id.startsWith('chest-'))
      return there.length === ids.length && ids.every((id) => there.includes(`chest-${id}`))
    },
    ids,
    { timeout: 60_000, polling: 200 },
  )
}

const chests = (page: Page) =>
  page.evaluate(() => {
    const h = (window as any).__home
    const c = h.farm.state.chests
    return {
      at: [...c.at] as string[],
      wait: [...c.wait] as number[],
      last: c.last as string | null,
      opened: c.opened as number,
      opening: h.chests.opening() as string | null,
      glints: h.chests.glints() as number,
      coins: h.farm.state.coins as number,
      toast: (h.useHome.getState().toast?.text ?? null) as string | null,
      nearby: (h.useHome.getState().nearby?.id ?? null) as string | null,
      compass: (h.useHome.getState().compass as { id: string }[]).map((m) => m.id),
    }
  })

const nearbyIs = (page: Page, id: string) => page.waitForFunction((want) => (window as any).__home.useHome.getState().nearby?.id === want, id, { timeout: 60_000, polling: 200 })
const panelIs = (page: Page, kind: string | null) => page.waitForFunction((kind) => ((window as any).__home.useHome.getState().panel?.kind ?? null) === kind, kind, { timeout: 30_000, polling: 200 })
/** Before a chest's lock, looking down at it. */
const goTo = (game: Game, s: ChestSpot, far?: number) => {
  const p = before(s, far)
  return game.teleport(p.x, 1.4, p.z, yawTo(p.x, p.z, s.x, s.z), -0.5)
}

test.describe('treasure chests', () => {
  test('every hiding spot is bare ground: nothing of the farm touches a chest there, there is room to stand before its lock, and a way leads to it', async ({ game }) => {
    test.setTimeout(420_000)
    await game.ready('farm')
    const { page } = game
    await reset(page)
    // no chest standing: the farm as it is built, asked of the physics world (as the route's cells ask it)
    await stand(page, [])
    const found = await page.evaluate(
      ([spots, foot]) => {
        const h = (window as any).__home
        const { world, rapier } = h.physics
        const H = h.chests.height as number
        const flags = rapier.QueryFilterFlags.ONLY_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS
        const still = { x: 0, y: 0, z: 0, w: 1 }
        const wrong: string[] = []
        /** A body in the way, for the message: where its middle is and half its size. */
        const what = (c: any) => {
          const t = c.translation()
          const half = c.halfExtents?.()
          const n = (v: number) => Math.round(v * 100) / 100
          return `a body at ${n(t.x)}, ${n(t.y)}, ${n(t.z)}${half ? ` (half ${n(half.x)} × ${n(half.y)} × ${n(half.z)})` : ''}`
        }
        for (const s of spots) {
          const turned = { x: 0, y: Math.sin(s.heading / 2), z: 0, w: Math.cos(s.heading / 2) }
          // the chest itself, a hair over the ground: in nothing
          const hit = world.intersectionWithShape({ x: s.x, y: H / 2 + 0.06, z: s.z }, turned, new rapier.Cuboid(foot.hx + 0.03, H / 2, foot.hz + 0.03), flags)
          if (hit) wrong.push(`${s.id}: the chest stands in ${what(hit)}`)
          // the ground under it: there, and level with the farm's
          const ray = world.castRay(new rapier.Ray({ x: s.x, y: 1.5, z: s.z }, { x: 0, y: -1, z: 0 }), 4, true, flags)
          const y = ray ? 1.5 - ray.timeOfImpact : NaN
          if (!(Math.abs(y) < 0.1)) wrong.push(`${s.id}: the ground under it is at ${y}`)
          // room for the player before its lock (the walker's own size)
          const at = { x: s.stand.x, y: 0.75, z: s.stand.z }
          const inWay = world.intersectionWithShape(at, still, new rapier.Capsule(0.35, 0.3), flags)
          if (inWay) wrong.push(`${s.id}: no room to stand before its lock: ${what(inWay)}`)
        }
        return wrong
      },
      [CHEST_SPOTS.map((s) => ({ ...s, stand: chestStand(s) })), CHEST_FOOT] as const,
    )
    expect(found, found.join('\n')).toEqual([])
    // a way to each (src/lib/route: cells asked of the physics world, the chests standing): the garden's from among
    // the beds, the lot's from the lane before the gate; four at a time, the most the map holds
    for (let k = 0; k < CHEST_SPOTS.length; k += 4) {
      const batch = CHEST_SPOTS.slice(k, k + 4)
      await stand(
        page,
        batch.map((s) => s.id),
      )
      const ways = await page.evaluate(
        (batch) => batch.map((s) => ({ id: s.id, found: !!(window as any).__home.walk.plan(`chest-${s.id}`, s.ground === 'garden' ? { x: -1.2, z: 6.8 } : { x: 5.6, z: 15.1 })?.found })),
        batch.map((s) => ({ id: s.id, ground: s.ground })),
      )
      expect(
        ways.filter((w) => !w.found).map((w) => w.id),
        'no way to these',
      ).toEqual([])
    }
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('a chest is found by walking, never marked: a glint within a few metres, Open beside it; opened, its prize comes with a toast, it goes, and after its wait another stands at another spot', async ({
    game,
  }) => {
    test.setTimeout(300_000)
    await game.ready('farm')
    const { page } = game
    // (a few coins: a farm with none is left six at the gate, src/farm/state/tick.ts)
    await reset(page, 50)
    const spot = spotOf('lane-parking')
    await stand(page, [spot.id])
    // far from it (the farm's start, in the garden): nothing on the compass, no glint, nothing offered
    await page.waitForFunction(() => (window as any).__home.chests.glints() === 0, null, { timeout: 30_000 })
    let s = await chests(page)
    expect(s.compass.filter((id) => id.startsWith('chest-'))).toEqual([])
    expect(s.nearby).not.toBe(`chest-${spot.id}`)
    expect(await page.evaluate((id) => !!((window as any).__home.interactables() as any[]).find((d) => d.id === id)?.ready, `chest-${spot.id}`), 'a chest has no compass mark').toBe(false)
    // within a few metres, out of reach: it glints, and still nothing is offered
    await goTo(game, spot, CHEST.near - 3)
    await page.waitForFunction(() => (window as any).__home.chests.glints() > 0, null, { timeout: 30_000 })
    s = await chests(page)
    expect(s.nearby).not.toBe(`chest-${spot.id}`)
    expect(s.compass.filter((id) => id.startsWith('chest-'))).toEqual([])
    // beside it: Open, a thing to take (the button's own glyph), no coins on it
    await goTo(game, spot)
    await nearbyIs(page, `chest-${spot.id}`)
    const offer = await page.evaluate(() => (window as any).__home.useHome.getState().nearby)
    expect(offer).toMatchObject({ label: 'Open the treasure chest', icon: { verb: 'pick', word: 'Open' } })
    expect(offer.icon.coins).toBeUndefined()
    // opened (the dice say coins, then the least of them): the prize is in, the toast says so, the chest is opening
    // (a new farm: level 1)
    const level = 1
    const had = await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.setRandom(() => 0)
      return h.farm.state.coins as number
    })
    await page.keyboard.press('KeyE')
    await page.waitForFunction(() => (window as any).__home.farm.state.chests.opened === 1, null, { timeout: 30_000 })
    s = await chests(page)
    expect(s).toMatchObject({ at: [], last: spot.id, coins: had + chestCoins(level, 0), toast: `Treasure: ${chestCoins(level, 0)} coins` })
    // (the farm runs on: its place's wait has begun)
    expect(s.wait).toHaveLength(1)
    expect(s.wait[0]).toBeGreaterThan(CHEST.wait - 120)
    expect(s.wait[0]).toBeLessThanOrEqual(CHEST.wait)
    // its lid thrown open for a moment, then it is gone, and nothing is offered there
    await page.waitForFunction(() => (window as any).__home.chests.opening() === null, null, { timeout: 60_000 })
    await page.waitForFunction((id) => !((window as any).__home.interactables() as any[]).some((d) => d.id === id), `chest-${spot.id}`, { timeout: 30_000 })
    // the wait, a second short: none yet; over: one stands at another spot (the farm's own time, in the call that reads)
    const after = await page.evaluate((wait) => {
      const h = (window as any).__home
      h.farm.setRandom(null)
      h.farm.state.chests.wait = [wait]
      h.farm.tick(wait - 1)
      const early = [...h.farm.state.chests.at]
      h.farm.tick(2)
      return { early, at: [...h.farm.state.chests.at] as string[], wait: [...h.farm.state.chests.wait] as number[] }
    }, CHEST.wait)
    expect(after.early).toEqual([])
    expect(after.at).toHaveLength(1)
    expect(after.at[0]).not.toBe(spot.id)
    expect(CHEST_SPOTS.map((x) => x.id)).toContain(after.at[0])
    expect(after.wait).toEqual([])
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test("the estate agent's treasure map: a step locked until its level, bought on its card for its price, one more chest at once; and his hint says where one hides", async ({ game }) => {
    test.setTimeout(300_000)
    await game.ready('farm')
    const { page } = game
    const price = ladderPrice('chests', 0)
    await reset(page, price + 100)
    await stand(page, ['park-walkway'])
    // the levels' locks on (a new farm, level 1): the map wears the level its first step opens at, and has no button
    await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.unlocks.all(false)
      h.useHome.getState().openPanel({ kind: 'estate' })
    })
    await panelIs(page, 'estate')
    const row = page.locator('.farm-panel .ladder-row').filter({ hasText: LADDERS.chests.name })
    await expect(row).toContainText(`Level ${UNLOCKS['chests:2']}`)
    await expect(row.getByRole('button')).toHaveCount(0)
    // his hint: where the chest hides
    await expect(page.locator('.farm-panel .treasure-hint')).toHaveText(`A chest is hidden ${spotOf('park-walkway').where}.`)
    // the locks off (as the tests' pages start): its price, which opens the ladder's card; Buy takes the coins and one
    // more chest stands at once
    await page.evaluate(() => (window as any).__home.farm.unlocks.all(true))
    await expect(row).toContainText('1 chest')
    await expect(row).toContainText('2 chests')
    const had = (await chests(page)).coins
    await row.getByRole('button').click()
    await panelIs(page, 'ladder')
    const buy = page.locator('.farm-panel .farm-buy')
    await expect(buy).toBeEnabled({ timeout: 30_000 })
    await buy.click()
    await panelIs(page, 'estate')
    const s = await chests(page)
    expect(had - s.coins, 'its price paid').toBe(price)
    expect(s.at).toHaveLength(2)
    expect(s.at[0]).toBe('park-walkway')
    expect(new Set(s.at).size).toBe(2)
    expect(await page.evaluate(() => (window as any).__home.farm.state.ladders.chests)).toBe(1)
    await expect(page.locator('.farm-panel .treasure-hint')).toHaveText(`One chest is hidden ${spotOf('park-walkway').where}.`)
    await closePanel(page)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  // A phone: its own page with touch (a coarse pointer), upright and sideways.
  test('a phone: beside a chest the round button says Open, a tap opens it, upright and sideways, the toast on the screen', { tag: '@boot' }, async ({ browser }) => {
    test.setTimeout(900_000)
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, baseURL: BASE })
    const pics = process.env.CHEST_PICS
    if (!pics) await undrawn(context)
    const page = await context.newPage()
    const errors: string[] = []
    watchErrors(page, errors)
    await bootApp(page)
    await onMap(page, 'farm')
    await reset(page, 50)
    const shot = async (name: string) => {
      if (pics) await page.screenshot({ path: `${pics}/${name}.png` })
    }
    const sizes = [
      { width: 390, height: 844, spot: spotOf('garden-south-east') },
      { width: 844, height: 390, spot: spotOf('park-walkway') },
    ]
    await stand(
      page,
      sizes.map((x) => x.spot.id),
    )
    for (const [k, { width, height, spot }] of sizes.entries()) {
      await page.setViewportSize({ width, height })
      const tag = `${width}x${height}`
      const look = (far: number, pitch: number) =>
        page.evaluate(
          ([x, z, yaw, pitch]) => {
            const h = (window as any).__home
            h.teleport(x, 1.4, z)
            h.look.yaw = yaw
            h.look.pitch = pitch
          },
          [before(spot, far).x, before(spot, far).z, yawTo(before(spot, far).x, before(spot, far).z, spot.x, spot.z), pitch] as const,
        )
      // coming near: it glints, and the round button does not offer it yet
      await look(3.2, -0.22)
      await page.waitForFunction(() => (window as any).__home.chests.glints() > 0, null, { timeout: 60_000 })
      const main = page.locator('.act-btn.main')
      const offered = page.locator('.act-btn[aria-label*="treasure chest"]')
      await expect(offered).toHaveCount(0)
      await shot(`near-${tag}`)
      // beside it: the round button is Open, a finger's size, on the screen
      await look(0.7, -0.55)
      await expect(main).toHaveAttribute('aria-label', /Open the treasure chest/, { timeout: 60_000 })
      await expect(main).toHaveAttribute('data-verb', 'pick')
      const box = (await main.boundingBox())!
      expect(Math.min(box.width, box.height), 'a finger’s size').toBeGreaterThanOrEqual(44)
      expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, 'on the screen').toBe(true)
      await shot(`beside-${tag}`)
      // a tap opens it (the dice: coins), the toast is on the screen, and the chest goes
      // (the toast stays two seconds, and a page drawn in software may not answer in that time: it is read from
      // inside the page, in the frame it is drawn)
      await page.evaluate(() => {
        const w = window as any
        w.__home.farm.setRandom(() => 0)
        w.__treasure = null
        const look = () => {
          const el = document.querySelector('.toast')
          if (!el?.textContent?.includes('Treasure:')) return void requestAnimationFrame(look)
          const b = el.getBoundingClientRect()
          w.__treasure = { text: el.textContent, x: b.x, y: b.y, width: b.width, height: b.height }
        }
        look()
      })
      await main.tap()
      await shot(`opening-${tag}`)
      await page.waitForFunction((n) => (window as any).__home.farm.state.chests.opened === n, k + 1, { timeout: 30_000 })
      const t = (await (await page.waitForFunction(() => (window as any).__treasure, null, { timeout: 30_000 })).jsonValue()) as { text: string; x: number; y: number; width: number; height: number }
      expect(t.text).toContain('Treasure:')
      expect(t.width > 0 && t.x >= 0 && t.y >= 0 && t.x + t.width <= width && t.y + t.height <= height, 'the toast on the screen').toBe(true)
      await page.waitForFunction(() => (window as any).__home.chests.opening() === null, null, { timeout: 60_000 })
      await expect(offered).toHaveCount(0)
      await shot(`gone-${tag}`)
      await page.evaluate(() => (window as any).__home.farm.setRandom(null))
    }
    expect((await chests(page)).at).toEqual([])
    expect(errors, errors.join('\n')).toEqual([])
    await context.close()
  })
})
