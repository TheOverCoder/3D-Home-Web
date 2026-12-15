/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { FIRST_STEPS, longestOpen } from '../../src/farm/firstSteps'
import { FARM_START, expect, test } from './helpers'

// A new farm's first steps (src/farm/firstSteps.ts; the hint, src/farm/FirstSteps.tsx), as a player's farm has them (a
// ?debug page keeps them quiet: they run here, `steps.quiet(false)`, and `ready()` quiets them again): the farmer's
// bubble under the compass says the step (its line following the farm: a bed still wet, then dry), a tap on it walks
// you there, each step done moves it on and pays its reward,
// and after the last ("All set!") the slot is free and the daily gift comes; skipped (✕, then Skip) it is gone for good;
// it stands aside under a panel and in the house, and in its place in the top column, above a toast and the level-up.

/** A new farm, its steps running, the locks on as a player's (once the interface has seen it at level 1). */
async function newFarm(page: Page) {
  await page.evaluate(() => {
    const f = (window as any).__home.farm
    f.reset()
    // no surprise on the farm's dice: one found at the harvest (one in twenty) brings the barn's chip in beside the
    // toast this spec measures
    f.setRandom(() => 0.5)
    f.unlocks.all(false)
    f.steps.quiet(false)
    f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
  })
  await expect(page.locator('.top-road .xp-star b')).toHaveText('1')
}

const hint = (page: Page) => page.locator('.step-hint')
const bubble = (page: Page) => page.locator('.step-bubble:not(.ask)')
/** The step the farm is on and its coins, read together. */
const record = (page: Page) =>
  page.evaluate(() => {
    const f = (window as any).__home.farm
    return { step: f.steps.record().step as number, over: f.steps.record().over as boolean, coins: f.state.coins as number }
  })

/** A few frames of the game played and drawn from now (`__home.view.stats.renders`: its scene drawn by its camera). */
async function frames(page: Page, n = 3) {
  const from = await page.evaluate(() => (window as any).__home.view.stats.renders as number)
  await page.waitForFunction((to) => (window as any).__home.view.stats.renders >= to, from + n, { timeout: 60_000, polling: 100 })
}

/**
 * Until the page stands at its new size (`width` × `height`) and stands still: the dashboard lays itself out again on
 * the change (its `data-lay`, src/farm/TopDash.tsx: `tall` upright) and once more as its row's size changes, and the
 * game's picture follows a frame later. At rest: the picture and every box of the top the same, three frames running.
 */
const sized = (page: Page, size: { width: number; height: number }) =>
  page.evaluate(
    (size) =>
      new Promise<void>((done, fail) => {
        const boxes = () =>
          Array.from(document.querySelectorAll('canvas, .top-dash, .farm-chip .farm-chip-item, .xp-bar, .compass, .top-menu-btn'))
            .map((e) => {
              const r = e.getBoundingClientRect()
              return [r.x, r.y, r.width, r.height].map(Math.round).join(',')
            })
            .join(';')
        const upright = size.height > size.width
        const as = () => innerWidth === size.width && innerHeight === size.height && (document.querySelector<HTMLElement>('.top-dash')?.dataset.lay === 'tall') === upright
        let last = ''
        let same = 0
        // (a limit, not the wait: a page that never rests fails here and says so)
        const limit = setTimeout(() => fail(new Error(`the page never came to rest at ${size.width}×${size.height}`)), 60_000)
        const f = () => {
          const now = as() ? boxes() : ''
          same = now && now === last ? same + 1 : 0
          last = now
          if (same < 3) return requestAnimationFrame(f)
          clearTimeout(limit)
          done()
        }
        requestAnimationFrame(f)
      }),
    size,
  )

/** Does a step after the first (which is played: a bed planted) as src/farm/firstSteps.test.ts does: what doing it
 *  leaves in the farm's numbers, quick. The last sows the longest crop the farm's level has open. */
const doStep = async (page: Page, id: string) => {
  const points = await page.evaluate(() => (window as any).__home.farm.state.xp.points as number)
  const crop = longestOpen({ xp: { points } } as Parameters<typeof longestOpen>[0])
  return page.evaluate(
    ([id, crop]) => {
      const f = (window as any).__home.farm.state
      if (id === 'long') {
        const bed = f.beds.find((b: any) => b.built && !b.crop)
        Object.assign(bed, { crop, growth: 0, water: 999 })
      } else if (id === 'eggs') f.got.egg = 1
      else if (id === 'water') f.stats.watered = 1
      else if (id === 'harvest') f.got.lettuce = 4
      else if (id === 'sell') f.stats.sold = 4
      else if (id === 'shear') f.got.wool = 1
      else if (id === 'weave') f.got.cloth = 1
      else if (id === 'order') f.stats.sent = 1
      else throw new Error(`a step with no way to do it here: ${id}`)
    },
    [id, crop] as const,
  )
}

/** A step just done with a harvest's toast coming in (in the page, as the tick is stamped): at 0.3, 0.6 and 0.9 s the
 *  bubble has not moved (the toast's slot is under the step's, src/ui/TopStack.tsx), the toast is clear of it, and the
 *  done line is whole (Typed: a tick on a half-typed line cannot be read). What is wrong, or nothing. */
const toastOnTheTick = (page: Page) =>
  page.evaluate(async () => {
    const h = (window as any).__home
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
    for (let i = 0; i < 500 && !document.querySelector('.step-bubble.done'); i++) await wait(20)
    const bubbleBox = () => document.querySelector('.step-bubble')?.getBoundingClientRect()
    // where the layout puts the bubble, without its own motion: it pops in on a spring (a scale), and a tick stamped
    // while that still runs gave a box a few pixels off its place — the toast had moved nothing
    const bubbleTop = () => {
      let y = 0
      for (let e = document.querySelector<HTMLElement>('.step-bubble'); e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop
      return y
    }
    if (!bubbleBox()) return ['no bubble with its tick']
    const before = bubbleTop()
    h.useHome.getState().showToast('+ 4 lettuces', 'lettuce')
    const out: string[] = []
    const t0 = performance.now()
    for (const at of [300, 600, 900]) {
      await wait(Math.max(0, t0 + at - performance.now()))
      const b = bubbleBox()
      const t = document.querySelector('.toast')?.getBoundingClientRect()
      if (!b) {
        out.push(`${at} ms: no bubble`)
        continue
      }
      if (Math.abs(bubbleTop() - before) > 1) out.push(`${at} ms: the bubble moved ${Math.round(bubbleTop() - before)} px`)
      if (t && t.width && t.left + 1 < b.right && b.left + 1 < t.right && t.top + 1 < b.bottom && b.top + 1 < t.bottom) out.push(`${at} ms: the toast over the bubble`)
      const done = document.querySelector('.step-bubble.done')
      if (done && done.querySelector('.step-ghost')?.textContent) out.push(`${at} ms: the done line half typed`)
    }
    return out
  })

test.describe("a new farm's first steps", () => {
  test('the hint walks you to each step, each done moves it on and pays its reward; after the last the daily gift comes', async ({ game }) => {
    test.setTimeout(400_000)
    const { page } = game
    await game.ready('farm')
    await newFarm(page)

    // the first: its words, and a tap walks to an empty bed (the walk ends there)
    await expect(bubble(page)).toHaveAttribute('aria-label', `${FIRST_STEPS[0].say} — walk there`, { timeout: 30_000 })
    await bubble(page).click()
    await expect.poll(() => page.evaluate(() => (window as any).__home.walk.state().id), { timeout: 10_000 }).toMatch(/^farm-bed-\d+$/)
    await expect.poll(() => page.evaluate(() => (window as any).__home.walk.state().ended), { timeout: 90_000 }).toBe('arrived')
    // the daily gift waits while they run
    await page.evaluate(() => (window as any).__home.farm.daily.quiet(false))
    const before = await record(page)
    const seeds = await page.evaluate(() => {
      const f = (window as any).__home.farm
      const bed = f.state.beds.findIndex((b: any) => b.built && !b.crop)
      const coins = f.state.coins
      f.plant(bed, 'lettuce')
      return coins - f.state.coins
    })
    await expect.poll(async () => (await record(page)).step, { timeout: 15_000 }).toBe(1)
    expect((await record(page)).coins).toBe(before.coins - seeds + (FIRST_STEPS[0].reward as { coins: number }).coins)
    expect(await page.evaluate(() => (window as any).__home.farm.daily.waiting())).toBe(false)

    // each next step: the bubble says it (its own line, or the turn the farm is at), the farm does it, the step moves
    // on and pays its reward
    for (let k = 1; k < FIRST_STEPS.length; k++) {
      const s = FIRST_STEPS[k]
      await expect(bubble(page)).toHaveAttribute('data-step', s.id, { timeout: 15_000 })
      await expect(bubble(page)).toHaveAttribute('aria-label', / — walk there$/)
      await expect(bubble(page)).toContainText(`+${(s.reward as { coins: number }).coins}`)
      // the line follows the farm: the lettuce still wet from its soak, then dry
      if (s.id === 'water') {
        await expect(bubble(page)).toHaveAttribute('aria-label', "Water it once it's dry — walk there")
        // (dried as the farm dries it, within a frame of its own: a frame tells the interface what changed in it, so
        // water set to nothing between two frames is seen by neither — on a slow page some other change came soon)
        await page.evaluate(() => {
          const f = (window as any).__home.farm
          for (const b of f.state.beds) if (b.crop) b.water = 0.001
          f.tick(0.1)
        })
        await expect(bubble(page)).toHaveAttribute('aria-label', `${s.say} — walk there`, { timeout: 15_000 })
        await expect(bubble(page)).toHaveAttribute('data-turn', '-1')
      }
      const was = await record(page)
      await doStep(page, s.id)
      if (s.id === 'harvest') expect(await toastOnTheTick(page)).toEqual([])
      await expect.poll(async () => (await record(page)).step, { timeout: 15_000 }).toBe(k + 1)
      expect((await record(page)).coins - was.coins, s.id).toBe((s.reward as { coins: number }).coins)
    }
    // the last: "All set!", then the slot is free and the daily gift waits for the player
    expect((await record(page)).over).toBe(true)
    await expect(page.locator('.step-final .reveal')).toHaveAttribute('aria-label', /^All set/, { timeout: 15_000 })
    await expect(hint(page)).toHaveCount(0, { timeout: 20_000 })
    expect(await page.evaluate(() => (window as any).__home.farm.daily.waiting())).toBe(true)
    await page.evaluate(() => (window as any).__home.farm.daily.quiet(true))
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('skipped from the hint (✕, then Skip): gone, and stays gone; Keep keeps it', async ({ game }) => {
    const { page } = game
    await game.ready('farm')
    await newFarm(page)
    await expect(bubble(page)).toBeVisible({ timeout: 30_000 })
    // ✕ asks; Keep: the step again
    await page.locator('.step-x').click()
    await expect(page.locator('.step-bubble.ask')).toContainText('Skip the tips?')
    await page.getByRole('button', { name: 'Keep', exact: true }).click()
    await expect(bubble(page)).toHaveAttribute('aria-label', `${FIRST_STEPS[0].say} — walk there`)
    await expect(page.locator('.step-bubble.ask')).toHaveCount(0)
    // ✕ again, Skip: over, nothing more shown or paid
    await page.locator('.step-x').click()
    await page.getByRole('button', { name: 'Skip', exact: true }).click()
    await expect(hint(page)).toHaveCount(0)
    expect(await record(page)).toMatchObject({ step: 0, over: true })
    // (a bed planted, the first step's deed, and the farm's own frames after it — where a step done is passed and paid
    // — in the same call as the record is read: only the seeds were paid for)
    const after = await page.evaluate(() => {
      const f = (window as any).__home.farm
      const coins = f.state.coins as number
      f.plant(
        f.state.beds.findIndex((b: any) => b.built && !b.crop),
        'lettuce',
      )
      const seeds = coins - (f.state.coins as number)
      f.tick(0.1)
      f.tick(0.1)
      return { seeds, paid: (f.state.coins as number) - (coins - seeds), step: f.steps.record().step as number, over: f.steps.record().over as boolean }
    })
    expect(after.seeds).toBeGreaterThan(0)
    expect(after).toMatchObject({ paid: 0, step: 0, over: true })
    // and the interface, a few frames on, shows nothing of it
    await frames(page)
    await expect(hint(page)).toHaveCount(0)
  })

  test('aside under a panel and in the house; in its place in the top column, above a toast and the level-up, upright and sideways at phone size', async ({ game }) => {
    test.setTimeout(400_000)
    const { page } = game
    await game.ready('farm')
    await newFarm(page)
    await expect(bubble(page)).toBeVisible({ timeout: 30_000 })
    // a panel over the game: aside; closed: back
    await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'shop' }))
    await expect(hint(page)).toHaveCount(0)
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
    await expect(bubble(page)).toBeVisible()
    // the clear view: aside
    await page.evaluate(() => document.documentElement.setAttribute('data-hud', 'clean'))
    await expect(hint(page)).toBeHidden()
    await page.evaluate(() => document.documentElement.setAttribute('data-hud', 'all'))

    // the column full: the step, a toast, the level's show — one under another, none over another, on the screen
    // (measured in the page the first moment all three stand: a toast lasts two seconds)
    for (const size of [
      { width: 844, height: 390 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size)
      await sized(page, size)
      await page.evaluate(() => {
        const f = (window as any).__home.farm
        f.reset()
        f.steps.quiet(false)
        f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
      })
      await expect(page.locator('.top-road .xp-star b')).toHaveText('1')
      await expect(bubble(page)).toBeVisible({ timeout: 30_000 })
      await page.evaluate(() => {
        const w = window as any
        const h = w.__home
        w.__column = null
        w.__watch = window.setInterval(() => {
          const box = (sel: string) => {
            const r = document.querySelector(sel)?.getBoundingClientRect()
            return r && r.width ? r : null
          }
          const [toast, level, step] = ['.toast', '.level-up-show', '.step-talk'].map(box)
          if (!toast || !level || !step || w.__column) return
          const out: string[] = []
          // the step right under the compass, then the toast, then the level-up (src/ui/TopStack.tsx)
          if (step.bottom > toast.top + 1) out.push('the step over the toast')
          if (toast.bottom > level.top + 1) out.push('the toast over the level-up')
          if (step.left < 0 || step.right > innerWidth || step.bottom > innerHeight)
            out.push(`the step off the screen (${Math.round(step.left)}–${Math.round(step.right)}, ${Math.round(step.top)}–${Math.round(step.bottom)})`)
          w.__column = out
        }, 30)
        for (let i = 0; i < 200 && h.farm.xpNow().level < 2; i++) h.farm.gainXp('sale', 10)
      })
      // the toast once the level's show stands (its XP lands first, slower on a page drawn in software): both together
      await expect(page.locator('.level-up-show')).toBeVisible({ timeout: 20_000 })
      await page.evaluate(() => (window as any).__home.useHome.getState().showToast('+ 8 lettuces', 'lettuce'))
      await expect.poll(() => page.evaluate(() => (window as any).__column), { timeout: 20_000, message: `${size.width}×${size.height}: the top column` }).toEqual([])
      await page.evaluate(() => window.clearInterval((window as any).__watch))
    }
    await page.setViewportSize({ width: 640, height: 360 })

    // in the house: aside (the farm's steps are the farm's)
    await game.ready('home')
    // (the steps running again with a step to say and nothing over the game, read as they are turned on: only the map
    // holds the hint aside)
    const house = await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.steps.quiet(false)
      const s = h.useHome.getState()
      return { map: s.map, step: h.farm.steps.now() !== null, free: s.phase === 'playing' && s.mapReady && !s.curtain && !(s.panel || s.editing || s.decorating || s.screen || s.settingsOpen) }
    })
    expect(house).toEqual({ map: 'home', step: true, free: true })
    // (the hint is drawn, or not, from the farm's change itself: a few frames of the game on, it is not there)
    await frames(page)
    await expect(hint(page)).toHaveCount(0)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('the first frame: facing a bed, two taps plant it with no walk; the top holds back what does not matter yet, the barn comes with the eggs, everything with Skip', async ({ game }) => {
    const { page } = game
    await game.ready('farm')
    await newFarm(page)
    // where a new farm starts: the east beds in front, planting offered
    await game.teleport(FARM_START.x, FARM_START.y, FARM_START.z, FARM_START.heading, FARM_START.pitch)
    const from = await page.evaluate(() => ({ ...(window as any).__home.playerState.position }))
    await expect(bubble(page)).toBeVisible({ timeout: 30_000 })
    // the top on the first frame: the coins, the level, the menu with no badge, the compass; no tank, no line, no
    // trophy, no gifts' glow
    const dash = page.locator('.top-dash')
    await expect(dash.locator('.coins')).toBeVisible()
    await expect(dash.locator('.top-gauge')).toHaveCount(0)
    await expect(dash.locator('.top-road-gifts')).toHaveCount(0)
    await expect(page.locator('.top-menu-btn .top-badge')).toHaveCount(0)
    // two taps: the button (the prompt, E), then a seed packet — no walk
    await page.waitForFunction(() => ((window as any).__home.useHome.getState().nearby?.id ?? '').startsWith('farm-bed-'), null, { timeout: 30_000, polling: 250 })
    await page.locator('.hud-prompt .prompt').click()
    await expect(page.locator('.farm-panel .farm-grid .farm-card:not(.locked)').first()).toBeVisible({ timeout: 10_000 })
    await page.locator('.farm-panel .farm-grid .farm-card:not(.locked)').first().click()
    await expect.poll(() => page.evaluate(() => (window as any).__home.farm.state.planted.length), { timeout: 10_000 }).toBeGreaterThan(0)
    const to = await page.evaluate(() => ({ ...(window as any).__home.playerState.position }))
    expect(Math.hypot(to.x - from.x, to.z - from.z), 'planted where the farm starts, with no walk').toBeLessThan(0.3)
    // the line comes in with the first planting (buyers come from then on)
    await expect(dash.locator('.top-gauge.line')).toHaveCount(1, { timeout: 10_000 })
    // the barn's tank with the first eggs; the silo's waits for the first harvest
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.state.got.egg = 1
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    })
    await expect(dash.locator('.top-gauge.store.barn')).toHaveCount(1, { timeout: 10_000 })
    await expect(dash.locator('.top-gauge.store.silo')).toHaveCount(0)
    await expect(dash.locator('.top-gauge.goals')).toHaveCount(0)
    // skipped: everything at once
    await page.evaluate(() => (window as any).__home.farm.steps.skip())
    await expect(dash.locator('.top-gauge.store')).toHaveCount(2, { timeout: 10_000 })
    await expect(dash.locator('.top-gauge.goals')).toHaveCount(1)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('skipped, Settings brings the tips back on the step they were skipped at (Show the tips again)', async ({ game }) => {
    const { page } = game
    await game.ready('farm')
    await newFarm(page)
    await expect(bubble(page)).toBeVisible({ timeout: 30_000 })
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.plant(
        f.state.beds.findIndex((b: any) => b.built && !b.crop),
        'lettuce',
      )
    })
    await expect.poll(async () => (await record(page)).step, { timeout: 15_000 }).toBe(1)
    await page.locator('.step-x').click()
    await page.getByRole('button', { name: 'Skip', exact: true }).click()
    await expect(hint(page)).toHaveCount(0)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => (window as any).__home.useHome.getState().settingsOpen === true, null, { timeout: 30_000 })
    await page.locator('#set-tips').click()
    await page.waitForFunction(() => (window as any).__home.useHome.getState().settingsOpen === false, null, { timeout: 30_000 })
    expect(await record(page)).toMatchObject({ step: 1, over: false })
    await expect(bubble(page)).toHaveAttribute('data-step', FIRST_STEPS[1].id, { timeout: 30_000 })
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test("afterwards: today's farm, the steps quiet", async ({ game }) => {
    await game.ready('farm')
    await game.page.evaluate(() => {
      const f = (window as any).__home.farm
      f.setRandom(null)
      f.reset()
    })
    await game.ready()
  })
})
