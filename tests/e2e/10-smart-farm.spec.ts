/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, levelPay, type Game } from './helpers'

// What is within reach (and turning towards it), the sheep and the loom, and the line of buyers at the gate at its
// fullest: its prompt, its panel, selling to everyone (its rules: src/farm/state.buyers.test.ts).
// Time is fast-forwarded with __home.farm.tick.

const until = (game: Game, fn: () => boolean, timeout = 30_000) => game.page.waitForFunction(fn, null, { timeout, polling: 200 })
const nearbyIs = (game: Game, id: string) => game.page.waitForFunction((want) => (window as any).__home.useHome.getState().nearby?.id === want, id, { timeout: 60_000, polling: 250 })
const nearby = (game: Game) => game.page.evaluate(() => (window as any).__home.useHome.getState().nearby)

test.describe('smart actions, sheep and the line at the gate', () => {
  test('a ripe bed behind you is offered by reach, with a hand and a lettuce; E turns you round to it and harvests', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.reset()
      f.plant(0, 'lettuce')
      for (let i = 0; i < 12; i++) {
        f.water(0)
        f.tick(5)
      }
    })
    // on the path beside the bed (it is to the west), looking east and up at the sky: nothing in view
    await game.teleport(-1.2, 1.4, 9.0, -Math.PI / 2, 0.5)
    await nearbyIs(game, 'farm-bed-0')
    const offer = await nearby(game)
    expect(offer).toMatchObject({ label: 'Harvest 4 lettuces', icon: { verb: 'pick', item: 'lettuce', count: 4 }, reach: true, side: 'back' })
    // the prompt says which way round it is; it shows the lettuce (with the verb's mark: no round button on a
    // computer) and ×4, not the sentence
    await expect(game.page.locator('.prompt.turn-back')).toBeVisible()
    await expect(game.page.locator('.prompt .prompt-pic .act-face-mark')).toHaveCount(1)
    await expect(game.page.locator('.prompt .prompt-count')).toHaveText('×4')
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.farm.state.inv.lettuce === 4)
    // the view swings round to the bed (west)
    await until(game, () => {
      const y = (window as any).__home.look.yaw - Math.PI / 2
      return Math.abs(Math.atan2(Math.sin(y), Math.cos(y))) < 0.2
    })
  })

  test('sheep: shear one for her fleece; the loom weaves fleeces into cloth', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.reset()
      // hold the first sheep still in the fold, the other one out of the way
      Object.assign(h.flock[0], { x: 0.0, z: -10.0, tx: 0.0, tz: -10.0, heading: -Math.PI / 2, mode: 'idle', timer: 600 })
      Object.assign(h.flock[1], { x: -4.4, z: -9.6, tx: -4.4, tz: -9.6, mode: 'idle', timer: 600 })
    })
    // inside the fold, facing her
    await game.teleport(-1.5, 1.4, -10.0, -Math.PI / 2, -0.35)
    await nearbyIs(game, 'farm-sheep-0')
    expect(await nearby(game)).toMatchObject({ label: 'Shear Dolly · 1 fleece', icon: { verb: 'shear', item: 'wool' } })
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.farm.state.inv.wool === 1)
    expect(await page.evaluate(() => (window as any).__home.farm.state.producers.sheep.stock[0])).toBe(0)
    // the fleece grows back
    await page.evaluate(() => (window as any).__home.farm.tick(61))
    expect(await page.evaluate(() => (window as any).__home.farm.state.producers.sheep.stock[0])).toBe(1)

    // the loom stands beside the fold: E opens its queue, the fleece goes on from there (key 1), and once woven E
    // takes the cloth off
    await game.teleport(4.9, 1.4, -8.6, 0, -0.3)
    await nearbyIs(game, 'farm-loom')
    expect(await nearby(game)).toMatchObject({ label: 'Weave · add to the queue', icon: { verb: 'make', item: 'cloth' } })
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.useHome.getState().panel?.kind === 'machine')
    expect(await page.evaluate(() => (window as any).__home.farm.state.inv.wool)).toBe(1)
    await page.keyboard.press('Digit1')
    await until(game, () => (window as any).__home.farm.loomStage() === 'working')
    expect(await page.evaluate(() => (window as any).__home.farm.state.inv.wool)).toBe(0)
    await page.keyboard.press('Escape')
    await until(game, () => (window as any).__home.useHome.getState().panel === null)
    await page.evaluate(() => (window as any).__home.farm.tick(7))
    await until(game, () => (window as any).__home.useHome.getState().nearby?.label === 'Take 1 roll of cloth off the loom')
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.farm.state.inv.cloth === 1)
  })

  test('the line at its fullest: the gate offers all fifteen, its panel shows them, Sell all sells to each', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    // the line's rules (its places, how often buyers come, the upgrades for both, kept in the save, sell to all) are
    // src/farm/state.buyers.test.ts's: here its prompt and its panel, the line at its fullest. Buyers walk up the lane:
    // small steps so they get to their places, read in the same call (the farm runs on in real time between two)
    const waiting = await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.reset()
      f.state.started = true
      f.state.coins = 5000
      for (const id of Object.keys(f.state.inv)) f.state.inv[id] = 100
      for (let i = 0; i < 10; i++) f.buy('queue')
      for (let i = 0; i < 6; i++) f.buy('pace')
      f.state.nextVisitorIn = 0.1
      for (let t = 0; t < 15 * 30 + 60; t += 0.25) f.tick(0.25)
      return f.waiting().length
    })
    expect(waiting).toBe(15)

    // sell to everyone at once, from the panel at the gate
    // (with the level paid: the sale's XP reaches levels, whose coins come in by themselves)
    const { coins: coins0, paid: paid0 } = await page.evaluate(() => ({ coins: (window as any).__home.farm.state.coins as number, paid: (window as any).__home.farm.state.xp.paid as number }))
    const offers = await page.evaluate(() => (window as any).__home.farm.waiting().reduce((s: number, v: any) => s + v.offer, 0))
    await game.teleport(5.6, 1.4, 12.3, Math.PI, -0.05)
    await nearbyIs(game, 'farm-queue')
    expect((await nearby(game)).icon).toMatchObject({ verb: 'sell', art: 'people-queue', count: 15, of: 15 })
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.useHome.getState().panel?.kind === 'queue')
    await expect(page.locator('.farm-buyer')).toHaveCount(15)
    await page.locator('.farm-sell-all').click()
    await until(game, () => (window as any).__home.farm.waiting().length === 0)
    const sold = await page.evaluate(() => ({ coins: (window as any).__home.farm.state.coins as number, paid: (window as any).__home.farm.state.xp.paid as number }))
    expect(sold.coins - levelPay(paid0, sold.paid)).toBe(coins0 + offers)
    await page.keyboard.press('Escape')
    await until(game, () => (window as any).__home.useHome.getState().panel === null)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })
})
