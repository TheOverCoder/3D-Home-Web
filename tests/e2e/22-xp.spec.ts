/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { test, expect, bootApp, closePanel, watchErrors, BASE, type Game, undrawn } from './helpers'
import { XP_FOR } from '../../src/farm/data'
import { levelReward, xpAt } from '../../src/farm/xp'
import { boxAt, boxCoins, boxXp } from '../../src/farm/gifts'

// Levels (src/farm/xp.ts, src/farm/XpChip.tsx, src/fx/xp.ts): what you do on the farm is worth XP (XP_FOR in
// src/farm/data.ts). Crystals fly up from where it happened into the level chip at the top; its bar fills with what has
// landed and the chip pulses as it grows. A level reached is shown once — a flash, a ring, the number — and its coins
// and its gift (a few building materials) come in by themselves, once, with no Claim; the level's card tells them.
// The card's bar has a gift box at each quarter (src/farm/gifts.ts): one tap opens a box reached, and one button opens
// every one waiting. Only play shows a level-up: never a save loaded or another farm switched to. Every number is read
// in the same call that changes it (the farm ticks every frame).

const until = (game: Game, fn: () => boolean, timeout = 30_000) => game.page.waitForFunction(fn, null, { timeout, polling: 200 })
const nearbyIs = (game: Game, id: string) => game.page.waitForFunction((want) => (window as any).__home.useHome.getState().nearby?.id === want, id, { timeout: 60_000, polling: 250 })
const xpNow = (page: Page) => page.evaluate(() => (window as any).__home.farm.xpNow() as { level: number; into: number; need: number; points: number; unpaid: number })
const coins = (page: Page) => page.evaluate(() => (window as any).__home.farm.state.coins as number)

/** A few frames of the game played and drawn from now (`__home.view.stats.renders`: its scene drawn by its camera). An
 *  XP gain is taken by the effects on the next one (src/fx/FarmFx.tsx): its crystals are in the page then, or never. */
async function frames(page: Page, n = 3) {
  const from = await page.evaluate(() => (window as any).__home.view.stats.renders as number)
  await page.waitForFunction((to) => (window as any).__home.view.stats.renders >= to, from + n, { timeout: 60_000, polling: 100 })
}

/** A new farm with no XP, everything shown at the top. */
const fresh = (game: Game) =>
  game.page.evaluate(() => {
    const h = (window as any).__home
    h.farm.setRandom(null)
    h.farm.reset()
    h.settings.getState().update({ hudMode: 'all' })
    h.farm.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
  })

/** What the top of the screen shows: everything, only the compass, or nothing. */
async function setHud(page: Page, mode: 'all' | 'compass' | 'clean') {
  await page.evaluate((mode) => (window as any).__home.settings.getState().update({ hudMode: mode }), mode)
  await page.waitForFunction((mode) => document.documentElement.dataset.hud === mode, mode)
}

/** XP for something done 3 m ahead of the camera (in view): `n` times the action's worth, as play gains it. */
const gain = (page: Page, action: string, n = 1) =>
  page.evaluate(
    ([action, n]) => {
      const h = (window as any).__home
      const c = h.camera
      const d = c.getWorldDirection(c.position.clone())
      h.farm.gainXp(action, n, { x: c.position.x + d.x * 3, y: c.position.y + d.y * 3, z: c.position.z + d.z * 3 })
      return { xp: h.farm.xpNow(), coins: h.farm.state.coins as number, events: h.farm.xpEventCount() as number, flights: h.fx.stats.xp as number }
    },
    [action, n] as [string, number],
  )

/** The level chip's bar: how far it is filled (its fill's width over its own), or null when it is not shown. */
const barFill = (page: Page) =>
  page.evaluate(() => {
    const bar = document.querySelector('.xp-bar')
    const fill = document.querySelector('.xp-bar-fill')
    if (!bar || !fill || bar.getClientRects().length === 0) return null
    const b = bar.getBoundingClientRect()
    return b.width > 0 ? fill.getBoundingClientRect().width / b.width : null
  })

interface Box {
  x: number
  y: number
  width: number
  height: number
}
interface Seen {
  /** crystals that took off, and the most in the air at once */
  flew: number
  most: number
  /** the most the level chip (or anything in it) was scaled and brightened */
  scale: number
  bright: number
  /** the least the bar was filled while crystals were in the air */
  lowFill: number
  /** the level-up show (`.level-up-show`, inside `.level-up`): in the page at all (the clear view keeps it in a part of
   *  the top it does not draw); seen, its words, where it stood */
  there: boolean
  show: boolean
  showText: string
  showBox: Box | null
}

/**
 * Watches the top of the screen from now, in the page, at every change to it and every frame: the crystals in the air,
 * the level chip's pulse, the bar while crystals fly, and the level-up show (shown: on the screen, not see-through, with
 * a number). `seen` reads what it saw so far; `stopWatching` also stops it.
 */
const watch = (page: Page) =>
  page.evaluate(() => {
    const w = window as any
    w.__xpWatch?.stop()
    const got = { flew: 0, most: 0, scale: 1, bright: 1, lowFill: Infinity, there: false, show: false, showText: '', showBox: null as any }
    const flown = new Set<Element>()
    const look = () => {
      const flying = document.querySelectorAll('.xp-fly')
      flying.forEach((e) => flown.add(e))
      got.flew = flown.size
      got.most = Math.max(got.most, flying.length)
      const bar = document.querySelector('.xp-bar')
      const fill = document.querySelector('.xp-bar-fill')
      if (flying.length && bar && fill && bar.getBoundingClientRect().width > 0) got.lowFill = Math.min(got.lowFill, fill.getBoundingClientRect().width / bar.getBoundingClientRect().width)
      const chip = document.querySelector('.farm-chip-item.level')
      if (chip)
        for (const el of [chip, ...Array.from(chip.querySelectorAll('*'))]) {
          const cs = getComputedStyle(el)
          const m = /^matrix(?:3d)?\(([^,]+),\s*([^,]+)/.exec(cs.transform)
          if (m) got.scale = Math.max(got.scale, Math.hypot(+m[1], +m[2]))
          const s = parseFloat(cs.scale)
          if (s > 0) got.scale = Math.max(got.scale, s)
          const b = /brightness\(([\d.]+)\)/.exec(cs.filter)
          if (b) got.bright = Math.max(got.bright, +b[1])
        }
      for (const el of Array.from(document.querySelectorAll('.level-up .level-up-show'))) {
        got.there = true
        const cs = getComputedStyle(el)
        const r = el.getBoundingClientRect()
        const text = (el.textContent ?? '').trim()
        if (r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05 && /\d/.test(text)) {
          got.show = true
          got.showText = text
          got.showBox = { x: r.x, y: r.y, width: r.width, height: r.height }
        }
      }
    }
    const mo = new MutationObserver(look)
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] })
    let alive = true
    const frame = () => {
      look()
      if (alive) requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
    w.__xpWatch = {
      seen: got,
      stop: () => {
        alive = false
        mo.disconnect()
        return got
      },
    }
  })
const seen = (page: Page) => page.evaluate(() => ({ ...(window as any).__xpWatch.seen }) as Seen)
const stopWatching = (page: Page) => page.evaluate(() => ({ ...(window as any).__xpWatch.stop() }) as Seen)

/** Runs the page's animations (CSS, and the Web Animations API's) at `rate` times their speed, so the software
 *  renderer's few frames a second see a pulse of a quarter of a second. Each is slowed on its own as it starts, never
 *  the document's timeline (DevTools' playback rate): a timeline slowed falls behind the page's clock for good, and
 *  Motion, which gives each animation its start on that clock, then starts every one that much late (each card's way
 *  out waited ten seconds for the rest of the run). Returns what puts them back to full speed. */
async function slowAnimations(page: Page, rate: number) {
  await page.evaluate((rate) => {
    const slowed = new Set<Animation>()
    const slow = (a: Animation) => {
      if (slowed.has(a)) return
      slowed.add(a)
      a.playbackRate = rate
    }
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the element as `this` below
    const animate = Element.prototype.animate
    Element.prototype.animate = function (this: Element, ...args: Parameters<Element['animate']>) {
      const a = animate.apply(this, args)
      slow(a)
      return a
    }
    // CSS animations and transitions start with a change to the page: slowed before their first frame
    const css = () => document.getAnimations().forEach(slow)
    const changes = new MutationObserver(css)
    changes.observe(document.documentElement, { childList: true, subtree: true, attributes: true })
    css()
    ;(window as any).__fullSpeed = () => {
      Element.prototype.animate = animate
      changes.disconnect()
      for (const a of slowed) a.playbackRate = 1
    }
  }, rate)
  return () => page.evaluate(() => (window as any).__fullSpeed?.())
}

test.describe('levels', () => {
  test('a harvest: crystals fly up from the beds into the level chip, its bar fills with what landed, and it pulses', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await fresh(game)
    // four beds of ripe lettuce by the path (one press harvests every one in reach), the lemon tree picked
    await page.evaluate(() => {
      const f = (window as any).__home.farm.state
      f.beds.forEach((b: any, i: number) => {
        if (i < 4) Object.assign(b, { built: true, crop: 'lettuce', growth: 1e6, water: 20 })
      })
      f.producers.tree.stock[0] = 0
    })
    // on the path, looking down at the first bed
    await game.teleport(-1.2, 1.4, 9.0, Math.PI / 2, -0.7)
    await nearbyIs(game, 'farm-bed-0')
    await expect(page.locator('.farm-chip-item.level')).toBeVisible()
    // (none of the test's before still in the air: they would be taken for these)
    await page.waitForFunction(() => document.querySelectorAll('.xp-fly').length === 0, null, { timeout: 60_000 })
    const flights = await page.evaluate(() => (window as any).__home.fx.stats.xp as number)
    const restore = await slowAnimations(page, 0.1)
    try {
      await watch(page)
      await page.keyboard.press('KeyE')
      await until(game, () => (window as any).__home.farm.state.inv.lettuce > 0)
      const got = await page.evaluate(() => {
        const f = (window as any).__home.farm
        return { xp: f.xpNow(), harvested: f.state.beds.slice(0, 4).filter((b: any) => !b.crop).length as number }
      })
      // XP for every bed harvested, once
      expect(got.harvested).toBeGreaterThan(1)
      expect(got.xp.points).toBe(XP_FOR.harvest * got.harvested)
      expect(got.xp.level).toBe(1)
      // the crystals took off from the beds (in view), and every one landed
      await page
        .waitForFunction((n) => (window as any).__home.fx.stats.xp > n && (window as any).__xpWatch.seen.flew > 0 && document.querySelectorAll('.xp-fly').length === 0, flights, {
          timeout: 120_000,
          polling: 250,
        })
        .catch(async (e) => {
          // what the effects did meanwhile, for the night's log (src/fx/FarmFx.tsx: a request dropped as stale, none asked…)
          const fx = await page.evaluate(() => ({ stats: (window as any).__home.fx.stats, seen: (window as any).__xpWatch?.seen, inAir: document.querySelectorAll('.xp-fly').length }))
          console.log(`the crystals did not all fly and land: ${JSON.stringify(fx)}`)
          throw e
        })
      // the bar: what has landed, of what the next level needs
      await expect.poll(() => barFill(page), { timeout: 60_000 }).toBeCloseTo(got.xp.into / got.xp.need, 1)
      const s = await stopWatching(page)
      expect(await page.evaluate(() => (window as any).__home.fx.stats.xp)).toBeGreaterThan(flights)
      expect(s.most, 'at most 12 crystals in the air').toBeLessThanOrEqual(12)
      // while they flew, the bar showed the points less what was still in the air
      expect(s.lowFill).toBeLessThan(got.xp.into / got.xp.need - 0.05)
      // the chip pulsed as it grew: bigger and brighter for a moment
      expect(s.scale, 'the level chip pulses: scaled up').toBeGreaterThan(1.05)
      expect(s.bright, 'the level chip pulses: brighter').toBeGreaterThan(1.1)
      expect(s.show, 'no level reached, no level-up show').toBe(false)
    } finally {
      await restore()
    }
  })

  test('a level reached: shown once, its coins and its gift come in by themselves (no Claim), each once; its card tells what came in — two levels at once: both', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await fresh(game)
    // outdoors, where the chips at the top are
    await game.teleport(-1.2, 1.4, 8.5, 0, 0)
    await page.evaluate(
      (points) => {
        const f = (window as any).__home.farm
        f.state.xp.points = points
        f.state.xp.paid = 1
        f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
      },
      xpAt(2) - 3,
    )
    const chip = page.locator('.farm-chip-item.level')
    await expect(chip).toBeVisible()
    const before = await page.evaluate(() => ({ coins: (window as any).__home.farm.state.coins as number, events: (window as any).__home.farm.xpEventCount() as number }))
    const restore = await slowAnimations(page, 0.25)
    try {
      await watch(page)
      // a step that builds something: level 2, its coins in at once (read in the same call), nothing left to claim
      const g = await gain(page, 'build')
      expect(g.xp.level).toBe(2)
      expect(g.coins).toBe(before.coins + levelReward(2))
      expect(g.xp.unpaid).toBe(0)
      expect(g.events).toBe(before.events + 1)
      // its gift came in by itself: a few of a building material, in the barn
      const came = await page.evaluate(() => (window as any).__home.farm.state.gifts.came as { level: number; coins: number; prize: { item: string; n: number } }[])
      expect(came.map((c) => [c.level, c.coins])).toEqual([[2, levelReward(2)]])
      expect(came[0].prize.n).toBeGreaterThanOrEqual(2)
      await expect.poll(async () => (await seen(page)).show, { timeout: 60_000, message: 'the level-up show' }).toBe(true)
      expect((await stopWatching(page)).showText).toContain('2')
    } finally {
      await restore()
    }
    // the chip asks for no Claim; a tap opens the level's card: the level reached with what came in (its coins and its
    // gift), the bar to level 3 and what it brings, and no Claim anywhere
    await expect(chip).not.toHaveAttribute('aria-label', /coins/)
    await chip.click()
    const card = page.locator('.farm-panel[aria-label="Level 2"]')
    await expect(card).toBeVisible()
    const now = await xpNow(page)
    await expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(now.into))
    await expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuemax', String(now.need))
    await expect(card.locator('.lf-reached')).toContainText('Level 2 reached!')
    await expect(card.locator('.lf-reached')).toContainText(`+${levelReward(2)}`)
    await expect(card.locator('.lf-reached .item-pic')).toBeVisible()
    await expect(card.locator('.level-next')).toContainText(`+${levelReward(3)}`)
    await expect(card.getByRole('button', { name: /^Claim/ })).toHaveCount(0)
    // its Close pays nothing more
    await closePanel(page)
    await expect(card).toHaveCount(0)
    expect(await coins(page)).toBe(before.coins + levelReward(2))
    expect(await page.evaluate(() => (window as any).__home.farm.state.xp.paid)).toBe(2)
    // told once: opened again, the card no longer says it
    await chip.click()
    await expect(card).toBeVisible()
    await expect(card.locator('.lf-reached')).toHaveCount(0)
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
    await expect(card).toHaveCount(0)
    // a goal's worth fifteen times over: two levels at once, one show, both levels' coins in
    const target = xpAt(4) - (await xpNow(page)).points
    const g = await gain(page, 'goal', Math.ceil(target / XP_FOR.goal))
    expect(g.xp.level).toBe(4)
    expect(g.coins).toBe(before.coins + levelReward(2) + levelReward(3) + levelReward(4))
    expect(g.xp.unpaid).toBe(0)
    expect(g.events).toBe(before.events + 2)
    expect(await page.evaluate(() => (window as any).__home.farm.state.xp.paid)).toBe(4)
    // and nothing more for them later: not on the farm's next frames, nor as its time goes on (a second of it, read in
    // the same call)
    await frames(page)
    const later = await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.tick(1)
      return f.state.coins as number
    })
    expect(later).toBe(before.coins + levelReward(2) + levelReward(3) + levelReward(4))
  })

  test("the level's card: what the next level brings — a garment every fifth level, big; otherwise the level of the next one; at the top, no next", async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await fresh(game)
    await game.teleport(-1.2, 1.4, 8.5, 0, 0)
    const open = async (points: number) => {
      await page.evaluate((points) => {
        const h = (window as any).__home
        h.useHome.getState().closePanel()
        h.farm.state.xp.points = points
        h.farm.state.xp.paid = h.farm.xpNow().level
        h.farm.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
      }, points)
      await page.locator('.farm-chip-item.level').click()
      return page.locator('.farm-panel[aria-label^="Level"]')
    }
    // level 4: level 5 brings the first garment, shown big with its name
    let card = await open(xpAt(4))
    await expect(card.locator('.level-next.gift')).toContainText('Cobalt shirt')
    await expect(card.locator('.level-next.gift .garment-pic img')).toHaveAttribute('src', /cobalt/)
    await expect(card.locator('.level-later')).toHaveCount(0)
    // level 6: no garment at level 7; the next one is at level 10
    card = await open(xpAt(6) + 1)
    await expect(card.locator('.level-next')).not.toHaveClass(/gift/)
    await expect(card.locator('.level-later')).toContainText('level 10')
    // the top level: no next
    card = await open(xpAt(500) + 10)
    await expect(card.locator('.lf-next.top')).toContainText('The top level')
    await expect(card.locator('.level-next')).toHaveCount(0)
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test("the level's gift boxes: one reached opens with a tap in the middle of the card, Collect sends it home; Open all opens every one waiting, earlier levels' too, each once and for no XP", async ({
    game,
  }) => {
    await game.ready('farm')
    const { page } = game
    await fresh(game)
    await game.teleport(-1.2, 1.4, 8.5, 0, 0)
    // level 7 with its first two boxes reached, its coins paid; level 6's last box never opened (the first levels have
    // one box each, on the full bar: from level 5, one at each quarter)
    const points = boxXp(boxAt(7, 1))
    await page.evaluate(
      ({ points, open }) => {
        const h = (window as any).__home
        h.farm.setRandom(() => 0) // every box: coins
        h.farm.state.xp.points = points
        h.farm.state.xp.paid = 7
        h.farm.state.gifts = { open, also: [], gave: [], came: [], seen: 7 }
        h.farm.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
      },
      { points, open: boxAt(6, 3) },
    )
    const start = await page.evaluate(() => ({ coins: (window as any).__home.farm.state.coins as number, xp: (window as any).__home.farm.xpNow().points as number }))
    // the level's road at the top glows with the three boxes waiting, their count at its end
    const chip = page.locator('.farm-chip-item.level')
    await expect(chip).toHaveAttribute('aria-label', 'Level 7: 3 gifts to open')
    await expect(chip).toHaveClass(/\bready\b/)
    await expect(chip.locator('.top-road-gifts')).toHaveText('3')
    await chip.click()
    const card = page.locator('.farm-panel[aria-label="Level 7"]')
    await expect(card).toBeVisible()
    // two boxes ready on the bar, two locked (the next one says how far); one button for all three waiting
    await expect(card.locator('.lf-box.ready')).toHaveCount(2)
    await expect(card.locator('.lf-box.locked')).toHaveCount(2)
    await expect(card.locator('.lf-box-xp')).toHaveText(`${boxXp(boxAt(7, 2)) - points} XP`)
    // its "?": what a box can hold and how likely, then closed again
    await card.locator('.lf-odds .odds-btn').click()
    await expect(card.locator('.lf-odds .odds-sheet')).toContainText('Coins55 %')
    await card.locator('.lf-odds .odds-btn').click()
    await expect(card.locator('.lf-odds .odds-sheet')).toHaveCount(0)
    const all = card.getByRole('button', { name: 'Open 3 gifts' })
    await expect(all).toContainText('1 from earlier levels')
    // one tap: the box opens in the middle of the card, its coins given at once; Collect sends them home
    await card.getByRole('button', { name: 'Open gift 1' }).click()
    const gift = page.getByRole('dialog', { name: 'Your gift' })
    await expect(gift).toBeVisible()
    await expect(gift).toContainText(`${boxCoins(7, 0)} coins`)
    expect(await page.evaluate(() => (window as any).__home.farm.state.coins)).toBe(start.coins + boxCoins(7, 0))
    await gift.getByRole('button', { name: 'Collect' }).click()
    await expect(gift).toHaveCount(0)
    // on the bar: what it gave, taken; two still waiting
    await expect(card.locator('.lf-box.open')).toHaveAttribute('aria-label', `Gift 1: ${boxCoins(7, 0)} coins, taken`)
    await card.getByRole('button', { name: 'Open 2 gifts' }).click()
    const both = page.getByRole('dialog', { name: '2 gifts' })
    await both.getByRole('button', { name: 'Collect all' }).click()
    await expect(both).toHaveCount(0)
    const end = await page.evaluate(() => ({
      coins: (window as any).__home.farm.state.coins as number,
      xp: (window as any).__home.farm.xpNow().points as number,
      waiting: (window as any).__home.farm.giftsWaiting() as number[],
    }))
    expect(end.coins).toBe(start.coins + boxCoins(7, 0) + boxCoins(7, 1) + boxCoins(6, 3))
    expect(end.waiting).toEqual([])
    expect(end.xp, 'a gift is not XP').toBe(start.xp)
    // nothing waits: no button, the next gift and how far it is instead; and nothing is given twice
    await expect(card.getByRole('button', { name: /^Open \d+ gifts?$|^Open your gift$/ })).toHaveCount(0)
    await expect(card.locator('.lf-hint')).toContainText('Next gift: 75%')
    expect(await page.evaluate((boxes) => (window as any).__home.farm.openGifts(boxes), [boxAt(6, 3), boxAt(7, 0), boxAt(7, 1), boxAt(7, 2)])).toEqual([])
    await closePanel(page)
    await expect(card).toHaveCount(0)
    // none left: the road no longer glows, and its end shows the next level's prize again
    await expect(chip).toHaveAttribute('aria-label', 'Level 7: what the next level brings')
    await expect(chip).not.toHaveClass(/\bready\b/)
    await expect(chip.locator('.top-road-gifts')).toHaveCount(0)
    await expect(chip.locator('.top-road-prize')).toBeVisible()
    await page.evaluate(() => (window as any).__home.farm.setRandom(null))
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('the top of the screen: hidden, no crystals fly; cleared, no level-up shows; with less motion none fly and the bar fills at once', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await fresh(game)
    await game.teleport(-1.2, 1.4, 8.5, 0, 0)
    await expect(page.locator('.farm-chip-item.level')).toBeVisible()
    // (a level-up shown by the test before has gone)
    await expect(page.locator('.level-up-show')).toHaveCount(0, { timeout: 10_000 })
    try {
      // only the compass: the chip is hidden, so nothing flies to it (the points still count)
      await setHud(page, 'compass')
      await watch(page)
      const a = await gain(page, 'harvest', 2)
      await frames(page)
      expect(a.xp.points).toBe(2 * XP_FOR.harvest)
      expect((await stopWatching(page)).flew).toBe(0)
      expect(await page.evaluate(() => (window as any).__home.fx.stats.xp)).toBe(a.flights)
      // the clear view: a level reached is not shown (it happened: the count of gains went up)
      await setHud(page, 'clean')
      await watch(page)
      const b = await gain(page, 'goal', Math.ceil((xpAt(2) - a.xp.points) / XP_FOR.goal))
      expect(b.xp.level).toBe(2)
      expect(b.events).toBe(a.events + 1)
      // its show is in the page for its two and a half seconds, in a part of the top the clear view does not draw:
      // watched from its first frame until it has gone
      await expect.poll(async () => (await seen(page)).there, { timeout: 30_000, message: "the level's show in the page, not drawn" }).toBe(true)
      await expect(page.locator('.level-up-show')).toHaveCount(0, { timeout: 30_000 })
      const s = await stopWatching(page)
      expect(s.show, 'no level-up in the clear view').toBe(false)
      expect(s.flew).toBe(0)
      // everything shown again, but the player asked for less motion: no crystals, and the bar shows it all at once
      await setHud(page, 'all')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await watch(page)
      const c = await gain(page, 'harvest', 3)
      await expect.poll(() => barFill(page), { timeout: 30_000 }).toBeCloseTo(c.xp.into / c.xp.need, 1)
      await frames(page)
      expect((await stopWatching(page)).flew).toBe(0)
      expect(await page.evaluate(() => (window as any).__home.fx.stats.xp)).toBe(c.flights)
    } finally {
      await page.emulateMedia({ reducedMotion: null })
      await setHud(page, 'all')
    }
  })
})

/** Two boxes overlap (by more than a pixel each way). */
const overlap = (a: Box, b: Box) => a.x + 1 < b.x + b.width && b.x + 1 < a.x + a.width && a.y + 1 < b.y + b.height && b.y + 1 < a.y + a.height

/** In the page: the boxes of what is shown at the top of the screen and of the touch controls. With `crowded`, a toast
 *  and the busy card are shown first (each time: a toast lasts two seconds), and measured once both stand. (The controls
 *  are taught where they are, src/ui/TouchControls.tsx: no line of words in the column.) */
const boxes = (page: Page, crowded = false) =>
  page.evaluate(async (crowded) => {
    if (crowded) {
      const h = (window as any).__home
      h.useHome.getState().showToast('+ 4 lettuces', 'lettuce')
      // the busy card (src/farm/Busy.tsx) in its own slot, at the column's end
      h.busy?.show?.()
      for (let i = 0; i < 100 && !(document.querySelector('.toast') && document.querySelector('.busy-card')); i++) await new Promise((r) => setTimeout(r, 20))
    }
    const shown = (sel: string) =>
      Array.from(document.querySelectorAll(sel))
        .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
        .map((e) => {
          const r = e.getBoundingClientRect()
          return { what: `${sel} ${typeof e.className === 'string' ? e.className : ''}`.trim(), x: r.x, y: r.y, width: r.width, height: r.height }
        })
    return {
      width: innerWidth,
      height: innerHeight,
      chips: shown('.farm-chip .farm-chip-item'),
      bar: shown('.xp-bar'),
      compass: shown('.compass'),
      // the rest of the top column (src/ui/TopStack.tsx)
      column: [...shown('.toast'), ...shown('.level-up-show'), ...shown('.busy-card')],
      // its slots under the compass's, each with its place in the order (the compass's stands in the dashboard's hole)
      slots: Array.from(document.querySelectorAll<HTMLElement>('.top-stack > .top-slot:not(.top-slot-compass)'))
        .filter((e) => e.getClientRects().length > 0 && e.getBoundingClientRect().height > 0)
        .map((e) => ({ what: e.className, order: Number(e.style.order), top: e.getBoundingClientRect().top, bottom: e.getBoundingClientRect().bottom })),
      corner: shown('.top-menu-btn'),
      touch: [...shown('.stick-zone'), ...shown('.stick-tool'), ...shown('#ecctrl-virtual-button'), ...shown('.act-btn')],
    }
  }, crowded)

/** What is wrong at the top of the screen now: everything there on the screen and clear of each other, the touch
 *  controls clear of all of it; the level-up show (where it stood) on the screen and clear of the touch controls.
 *  `crowded`: with a toast and the busy card as well, each in its place in the top column and clear of the rest. */
async function layoutProblems(page: Page, show: Box | null, crowded = false) {
  const b = await boxes(page, crowded)
  const out: string[] = []
  if (crowded) {
    if (!b.column.some((x) => /toast/.test(x.what))) out.push('no toast')
    if (!b.column.some((x) => /busy-card/.test(x.what))) out.push('no busy card')
    const top = [...b.chips, ...b.bar, ...b.compass, ...b.corner]
    for (const c of b.column) {
      if (!(c.x >= -1 && c.y >= -1 && c.x + c.width <= b.width + 1 && c.y + c.height <= b.height + 1)) out.push(`${c.what} off the screen`)
      for (const x of top) if (overlap(c, x)) out.push(`${c.what} over ${x.what}`)
      for (const t of b.touch) if (overlap(c, t)) out.push(`${c.what} over ${t.what}`)
    }
    for (let i = 0; i < b.column.length; i++) for (let j = i + 1; j < b.column.length; j++) if (overlap(b.column[i], b.column[j])) out.push(`${b.column[i].what} over ${b.column[j].what}`)
    // one under another in the column's order: the step, the toast, the level-up, the busy card
    const slots = [...b.slots].sort((x, y) => x.order - y.order)
    for (let i = 1; i < slots.length; i++) if (slots[i].top + 1 < slots[i - 1].bottom) out.push(`${slots[i].what} above ${slots[i - 1].what}`)
  }
  const on = (x: Box) => x.x >= -1 && x.y >= -1 && x.x + x.width <= b.width + 1 && x.y + x.height <= b.height + 1
  if (b.chips.filter((c) => /\blevel\b/.test(c.what)).length !== 1) out.push('no level chip')
  if (b.chips.filter((c) => /\bday\b/.test(c.what)).length !== 1) out.push('no day chip')
  if (b.bar.length !== 1) out.push("no level's bar")
  for (const x of [...b.chips, ...b.bar, ...b.compass, ...b.corner]) if (!on(x)) out.push(`${x.what} off the screen`)
  for (let i = 0; i < b.chips.length; i++) for (let j = i + 1; j < b.chips.length; j++) if (overlap(b.chips[i], b.chips[j])) out.push(`${b.chips[i].what} over ${b.chips[j].what}`)
  for (const c of b.compass) for (const x of [...b.chips, ...b.bar]) if (overlap(c, x)) out.push(`the compass over ${x.what}`)
  for (const t of b.touch) for (const x of [...b.chips, ...b.bar, ...b.compass, ...b.corner]) if (overlap(t, x)) out.push(`${t.what} over ${x.what}`)
  if (show) {
    if (!on(show)) out.push('the level-up show off the screen')
    for (const t of b.touch) if (overlap(show, t)) out.push(`the level-up show over ${t.what}`)
  }
  return out
}

/** In the clear view: the photo button on the screen, a finger's size, and clear of the menu and the touch controls. */
async function photoProblems(page: Page) {
  const b = await page.evaluate(() => {
    const box = (sel: string) =>
      Array.from(document.querySelectorAll(sel))
        .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
        .map((e) => {
          const r = e.getBoundingClientRect()
          return { what: sel, x: r.x, y: r.y, width: r.width, height: r.height }
        })
    return {
      width: innerWidth,
      height: innerHeight,
      photo: box('.photo-btn'),
      others: [...box('.top-menu-btn'), ...box('.stick-zone'), ...box('.stick-tool'), ...box('#ecctrl-virtual-button'), ...box('.act-btn')],
    }
  })
  const out: string[] = []
  if (b.photo.length !== 1) return ['no photo button']
  const p = b.photo[0]
  if (!(p.x >= -1 && p.y >= -1 && p.x + p.width <= b.width + 1 && p.y + p.height <= b.height + 1)) out.push('the photo button off the screen')
  if (p.width < 44 || p.height < 44) out.push(`the photo button ${Math.round(p.width)}×${Math.round(p.height)}`)
  for (const o of b.others) if (overlap(p, o)) out.push(`the photo button over ${o.what}`)
  return out
}

/** The top of the screen, once its layout has settled (a chip that grows wraps the row, and the compass under it
 *  follows on the next frame), has nothing wrong. */
const checkLayout = (page: Page, show: Box | null, size: string, crowded = false) =>
  expect.poll(() => layoutProblems(page, show, crowded), { timeout: 15_000, message: `${size}: the top of the screen${crowded ? ', with a toast and the busy card' : ''}` }).toEqual([])

/**
 * Until the top of the screen and the touch controls stand as the phone is now held (`upright` or not) and stand still:
 * on a turn the dashboard lays itself out again (its `data-lay`, src/farm/TopDash.tsx: `tall` upright) and once more as
 * its row's size changes, and the controls are placed again on React's next render (src/ui/TouchControls.tsx). At rest:
 * every box the same, three frames of the page running.
 */
const turned = (page: Page, upright: boolean) =>
  page.evaluate(
    (upright) =>
      new Promise<void>((done, fail) => {
        const boxes = () =>
          Array.from(document.querySelectorAll('.top-dash, .farm-chip .farm-chip-item, .xp-bar, .compass, .top-menu-btn, .stick-zone, .stick-tool, #ecctrl-virtual-button, .act-btn'))
            .map((e) => {
              const r = e.getBoundingClientRect()
              return [r.x, r.y, r.width, r.height].map(Math.round).join(',')
            })
            .join(';')
        const as = () => innerHeight > innerWidth === upright && (document.querySelector<HTMLElement>('.top-dash')?.dataset.lay === 'tall') === upright
        let last = ''
        let same = 0
        // (a limit, not the wait: a top that never rests fails here and says so)
        const limit = setTimeout(() => fail(new Error(`the top of the screen never came to rest ${upright ? 'upright' : 'sideways'}`)), 60_000)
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
    upright,
  )

// A phone held upright and turned sideways: a page of its own with touch (coarse pointer), and opened again.
test.describe('levels on a phone', { tag: '@boot' }, () => {
  test('the level and the day chips clear of each other, the compass and the stick, both ways; a level reached is paid by itself, once, and stays paid when the farm is opened again, with no show', async ({
    browser,
  }) => {
    // two phone boots under software rendering (CI): four to five minutes each
    test.setTimeout(1_500_000)
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, baseURL: BASE })
    await undrawn(context)
    const page = await context.newPage()
    const errors: string[] = []
    watchErrors(page, errors)
    try {
      await bootApp(page)
      // a new farm two XP short of level 3 (level 2 paid), outdoors where the chips are
      await page.evaluate(
        (points) => {
          const h = (window as any).__home
          h.farm.reset()
          h.farm.state.xp.points = points
          h.farm.state.xp.paid = 2
          h.settings.getState().update({ hudMode: 'all' })
          h.teleport(-1.2, 1.4, 8.5)
          h.look.yaw = 0
          h.look.pitch = 0
        },
        xpAt(3) - 2,
      )
      await expect(page.locator('.farm-chip-item.level')).toBeVisible({ timeout: 60_000 })
      await expect(page.locator('.farm-chip-item.day')).toBeVisible()
      const restore = await slowAnimations(page, 0.25)
      let show: Box | null = null
      // (the coins before the level: its own come in with it, in the same call)
      const start = await coins(page)
      try {
        await watch(page)
        const g = await gain(page, 'build')
        expect(g.xp.level).toBe(3)
        expect([g.coins, g.xp.unpaid]).toEqual([start + levelReward(3), 0])
        await expect.poll(async () => (await seen(page)).show, { timeout: 60_000, message: 'the level-up show' }).toBe(true)
        show = (await stopWatching(page)).showBox
      } finally {
        await restore()
      }
      await checkLayout(page, show, '390×844')
      await checkLayout(page, null, '390×844', true)
      // the clear view: only its menu and the photo button, clear of the touch controls (none in the other views)
      expect(await page.locator('.photo-btn').count()).toBe(0)
      await setHud(page, 'clean')
      await expect.poll(() => photoProblems(page), { timeout: 15_000, message: '390×844: the photo button' }).toEqual([])
      await setHud(page, 'all')
      // turned sideways
      await page.setViewportSize({ width: 844, height: 390 })
      await turned(page, false)
      await checkLayout(page, null, '844×390')
      await checkLayout(page, null, '844×390', true)
      await setHud(page, 'clean')
      await expect.poll(() => photoProblems(page), { timeout: 15_000, message: '844×390: the photo button' }).toEqual([])
      await setHud(page, 'all')
      await page.setViewportSize({ width: 390, height: 844 })
      await turned(page, true)
      // the level's card the chip opens tells what came in, with nothing to claim
      await page.locator('.farm-chip-item.level').tap()
      const card = page.locator('.farm-panel[aria-label="Level 3"]')
      await expect(card.locator('.lf-reached')).toContainText(`+${levelReward(3)}`)
      await expect(card.getByRole('button', { name: /^Claim/ })).toHaveCount(0)
      await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
      expect(await coins(page)).toBe(start + levelReward(3))
      // opened again: the same XP, level 3 paid, its coins kept and not paid again, and no show (a load is not play)
      await bootApp(page)
      await watch(page)
      await page.evaluate(() => {
        const h = (window as any).__home
        h.teleport(-1.2, 1.4, 8.5)
        h.look.yaw = 0
      })
      await expect(page.locator('.farm-chip-item.level')).toBeVisible({ timeout: 60_000 })
      // the chip shows the farm as it was loaded, and a few frames on. A level-up for it would have begun by now: its
      // crystals in the air or, with none to fly, its show in the page at once (src/farm/XpChip.tsx, src/fx/FarmFx.tsx)
      await expect(page.locator('.farm-chip-item.level')).toHaveAttribute('aria-label', /^Level 3\b/)
      await frames(page)
      const again = await page.evaluate(() => {
        const f = (window as any).__home.farm
        return { xp: f.xpNow(), paid: f.state.xp.paid, coins: f.state.coins, events: f.xpEventCount() }
      })
      expect(again.xp.points).toBe(xpAt(3) - 2 + XP_FOR.build)
      expect(again.xp.level).toBe(3)
      expect(again.paid).toBe(3)
      expect(again.xp.unpaid).toBe(0)
      expect(again.coins).toBe(start + levelReward(3))
      expect(again.events).toBe(0)
      // (neither has: no crystal took off, and no show is in the page, shown or about to be)
      const opened = await stopWatching(page)
      expect(opened.flew, 'no crystals fly when the farm is opened again').toBe(0)
      expect(opened.there, 'no level-up show when the farm is opened again').toBe(false)
      await expect(page.locator('.farm-chip-item.level')).not.toHaveAttribute('aria-label', /coins/)
      expect(errors, errors.join('\n')).toEqual([])
    } finally {
      await context.close()
    }
  })
})
