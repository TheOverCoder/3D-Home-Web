/* eslint-disable @typescript-eslint/no-explicit-any */
import { CROPS, orderWait } from '../../src/farm/data'
import { clock } from '../../src/lib/time'
import { test, expect, press, type Game } from './helpers'

// The silo and the barn (what is in them, how full, made bigger with building materials), the surprises (a building
// material from a buyer, an animal, a harvest), and the order office with its tractor. Time is fast-forwarded with
// __home.farm.tick; the dice is set with __home.farm.setRandom where a surprise must come up.

const until = (game: Game, fn: () => boolean, timeout = 30_000) => game.page.waitForFunction(fn, null, { timeout, polling: 200 })
const nearbyIs = (game: Game, id: string) => game.page.waitForFunction((want) => (window as any).__home.useHome.getState().nearby?.id === want, id, { timeout: 60_000, polling: 250 })
/** Sets how many of a good the farm has, and redraws what shows it. */
const give = (game: Game, good: string, n: number) =>
  game.page.evaluate(
    ([good, n]) => {
      const f = (window as any).__home.farm
      f.state.inv[good] = n
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    },
    [good, n] as const,
  )
const state = (game: Game) => game.page.evaluate(() => JSON.parse(JSON.stringify((window as any).__home.farm.state, (k, v) => (k === 'visitors' ? undefined : v))))
const reset = (game: Game, inv: Record<string, number> = {}, coins = 200) =>
  game.page.evaluate(
    ([inv, coins]) => {
      const f = (window as any).__home.farm
      f.setRandom(null)
      f.reset()
      f.tick(0.01)
      Object.assign(f.state.inv, inv)
      f.state.coins = coins
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    },
    [inv, coins] as const,
  )

test.describe('the silo, the barn, surprises and orders', () => {
  test('the gauges at the top show how full the silo and the barn are; a tap tells the number, and Open opens what is inside', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, { lettuce: 12, lemon: 3, egg: 7, brick: 1 })
    await game.teleport(-1.2, 1.4, 8.0, Math.PI, -0.1)
    await expect(page.locator('.farm-chip-item.store.silo')).toHaveAttribute('aria-label', /^Silo: 15 of 50 /)
    await expect(page.locator('.farm-chip-item.store.barn')).toHaveAttribute('aria-label', /^Barn: 8 of 50 /)
    await page.locator('.farm-chip-item.store.silo').click()
    await expect(page.locator('.top-pop')).toContainText('15 / 50')
    await page.locator('.top-pop-open').click()
    await until(game, () => (window as any).__home.useHome.getState().panel?.store === 'silo')
    await expect(page.locator('.farm-panel .farm-basket-item')).toHaveCount(2)
    await expect(page.locator('.farm-panel .farm-basket-item .qty')).toHaveText(['12', '3'])
    // its next level: its coins (there are plenty), then iron, bolts and logs, one of each; none here, so no upgrade,
    // and each short material says so with a cross, not by its colour alone
    await expect(page.locator('.farm-panel .farm-need')).toHaveCount(4)
    await expect(page.locator('.farm-panel .farm-need .tag.ok')).toHaveCount(1)
    await expect(page.locator('.farm-panel .farm-need .tag.short svg')).toHaveCount(3)
    // pressed all the same (a price button that cannot buy is never simply grey: src/ui/PriceButton.tsx), it says what
    // is missing, opens no card and spends nothing
    const go = page.locator('.farm-panel .farm-upgrade-go')
    await expect(go).toHaveAttribute('aria-disabled', 'true')
    await expect(go.locator('.farm-coins')).toHaveCount(1)
    const coins = await page.evaluate(() => (window as any).__home.farm.state.coins)
    await go.click({ force: true })
    await expect(go.locator('.price-says')).toHaveText(/^Needs 1 (iron bar|bolt|log)$/)
    expect(await page.evaluate(() => ({ panel: (window as any).__home.useHome.getState().panel.kind, coins: (window as any).__home.farm.state.coins }))).toEqual({ panel: 'store', coins })
    await expect(go.locator('.price-says')).toHaveCount(0, { timeout: 10_000 })
    // the contractor's row answers on the spot: whether he has a piece it lacks among today's
    const link = page.locator('.farm-panel .contractor-link')
    const today = (offers: { item: string; sold: boolean }[]) =>
      page.evaluate((offers) => {
        const f = (window as any).__home.farm
        f.contractorOffers()
        f.state.contractor.offers = offers
        f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
      }, offers)
    await today([{ item: 'bolt', sold: false }])
    await expect(link).toContainText('Has bolts today')
    await today([
      { item: 'bolt', sold: true },
      { item: 'nail', sold: false },
    ])
    await expect(link).toContainText('Not today')
    await expect(link.getByRole('button', { name: 'Go there' })).toHaveCount(1)
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
  })

  test('a harvest the silo has no room for waits in its bed: a status says so, and the full silo is on the compass', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, { wheat: 48 })
    // the first bed ripe, the others growing (nothing else to do there), the lemon tree picked
    await page.evaluate(() => {
      const f = (window as any).__home.farm.state
      f.beds.forEach((b: any, i: number) => {
        if (i < 4) Object.assign(b, { built: true, crop: 'lettuce', growth: i === 0 ? 1e6 : 1, water: 20 })
      })
      f.producers.tree.stock[0] = 0
    })
    // beside the first bed, looking at it
    await game.teleport(-1.2, 1.4, 9.0, Math.PI / 2, -0.7)
    await until(game, () => (window as any).__home.useHome.getState().status?.icon?.full === 'silo')
    const s = await game.state()
    expect(s.nearby).toBe(null)
    expect(s.status.label).toMatch(/^No room in the silo · 4 lettuces waiting/)
    await expect(page.locator('.prompt.status .prompt-full')).toContainText('48/50')
    // the button does nothing: the lettuces stay in their bed (a press is taken as its key goes down, and what it
    // started would play on the game's next frames: a few of them, not a clock)
    await page.keyboard.press('KeyE')
    const pressed = await page.evaluate(() => (window as any).__home.view.stats.renders as number)
    await page.waitForFunction((to) => (window as any).__home.view.stats.renders >= to, pressed + 3, { timeout: 30_000, polling: 100 })
    const kept = await state(game)
    expect(kept.inv.lettuce).toBe(0)
    expect(kept.beds[0].crop, 'still in its bed').toBe('lettuce')
    // the silo needs you: a red mark on the compass, with how many wait (the lettuces, and any lemon grown meanwhile)
    await until(game, () => (window as any).__home.useHome.getState().compass.some((m: any) => m.item === 'silo' && m.alert && m.count >= 4))
    await expect(page.locator('.compass-mark.alert')).toHaveCount(1)
    // the status itself is the way to make room: a finger's size, it opens the silo's panel (the only status that can
    // be pressed), and nothing is harvested by it
    const pill = page.getByRole('button', { name: /^No room in the silo .* Open the silo$/ })
    expect((await pill.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await press(pill)
    await until(game, () => (window as any).__home.useHome.getState().panel?.store === 'silo')
    expect((await state(game)).inv.lettuce).toBe(0)
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
    // room again: the harvest is on the button
    await page.evaluate(() => ((window as any).__home.farm.state.inv.wheat = 40))
    await nearbyIs(game, 'farm-bed-0')
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.farm.state.inv.lettuce === 4)
  })

  test('the barn is made bigger with a brick, a plank, a nail and its coins, from its panel, through a card that asks first', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, { brick: 1, plank: 1, nail: 1 })
    // at the barn's doors, in the west yard
    await game.teleport(-8.2, 1.4, -5.4, Math.PI / 2, -0.05)
    await nearbyIs(game, 'farm-barn')
    expect((await game.state()).nearby.label).toBe('Barn · 3/50')
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.useHome.getState().panel?.store === 'barn')
    const price = await page.evaluate(() => (window as any).__home.farm.nextStoreLevel('barn').coins as number)
    await page.locator('.farm-panel .farm-upgrade-go').click()
    await until(game, () => (window as any).__home.useHome.getState().panel?.kind === 'store-upgrade')
    // the card's Upgrade carries the coins, and the card both prices: the coins, then the three materials
    await expect(page.locator('.farm-confirm .farm-buy .farm-coins')).toHaveText(String(price))
    await expect(page.locator('.farm-panel .farm-need .qty')).toHaveText(['1', '1', '1'])
    // its Upgrade button arms a moment after the card opens
    await page.locator('.farm-confirm .farm-buy:not(.arming)').click()
    await until(game, () => (window as any).__home.farm.state.storage.barn === 2)
    const f = await state(game)
    expect([f.inv.brick, f.inv.plank, f.inv.nail]).toEqual([0, 0, 0])
    // and its coins (STORE_COINS: a few at the first levels; the build's XP reaches no level that would pay)
    expect(f.coins).toBe(200 - price)
    expect(await page.evaluate(() => (window as any).__home.farm.capacity('barn'))).toBe(100)
    // back on the barn's panel, its next level asks for two of each
    await until(game, () => (window as any).__home.useHome.getState().panel?.kind === 'store')
    await expect(page.locator('.farm-panel .farm-need .qty')).toHaveText(['2', '2', '2'])
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
  })

  test('surprises: a buyer with one gives it as you sell, each egg can turn one up; they fly to the barn', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, { egg: 2 })
    await game.teleport(5.6, 1.4, 11.6, Math.PI, -0.05)
    const before = await page.evaluate(() => (window as any).__home.fx.stats.items)
    // every chance comes up, and the material is the first of the six (a brick)
    await page.evaluate(() => (window as any).__home.farm.setRandom(() => 0.01))
    const id = await page.evaluate(() => {
      const f = (window as any).__home.farm
      const v = f.spawnVisitor({ want: 'egg', qty: 1, offer: 3, queued: true })
      return v.gift ? v.id : -1
    })
    expect(id).toBeGreaterThan(0)
    // (the toast goes after a moment: read in the same call as the sale)
    const toast = await page.evaluate((id) => {
      const h = (window as any).__home
      h.farm.acceptOffer(id)
      return h.useHome.getState().toast?.text as string
    }, id)
    expect(toast).toMatch(/Surprise: 1 brick/)
    expect((await state(game)).inv.brick).toBe(1)
    // it popped up over the buyer and flew to the barn's chip
    // (counted from what earlier tests on the shared page flew: the effect starts a frame or more after the sale)
    await page.waitForFunction((before) => (window as any).__home.fx.stats.items > before, before, { timeout: 30_000, polling: 200 })
    // three eggs collected: three chances
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.state.producers.hens.stock[0] = 3
      f.collect('hens')
    })
    expect((await state(game)).inv.brick).toBe(4)
    await page.evaluate(() => (window as any).__home.farm.setRandom(null))
  })

  test('orders at the office: goods go in partly, a full order is sent and paid, a declined one gives its goods back', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, {}, 100)
    await game.teleport(-8.0, 1.4, 6.3, Math.PI / 2, -0.1)
    await nearbyIs(game, 'farm-office')
    await page.keyboard.press('KeyE')
    await until(game, () => (window as any).__home.useHome.getState().panel?.kind === 'orders')
    await expect(page.locator('.farm-order:not(.waiting)')).toHaveCount(3)
    const first = await page.evaluate(() => (window as any).__home.farm.orderAt(0))
    // one of what the first order's first good asks for: it goes in, and leaves the silo or the barn
    const good = first.lines[0].good
    await give(game, good, 1)
    await press(page.locator('.farm-order').nth(0).getByRole('button', { name: 'Put in' }))
    await until(game, () => (window as any).__home.farm.orderAt(0).lines[0].have === 1)
    expect((await state(game)).inv[good]).toBe(0)
    // the rest of it: then Send, paid at once, and a new order in its place
    await page.evaluate((o) => {
      const f = (window as any).__home.farm
      for (const l of o.lines) f.state.inv[l.good] = l.want
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    }, first)
    await press(page.locator('.farm-order').nth(0).getByRole('button', { name: 'Put in' }))
    await press(
      page
        .locator('.farm-order')
        .nth(0)
        .getByRole('button', { name: /^Send this order/ }),
    )
    await until(game, () => (window as any).__home.farm.state.coins > 100)
    const sent = await state(game)
    expect(sent.coins).toBe(100 + first.coins)
    expect(sent.orders[0].order.lines.every((l: any) => l.have === 0)).toBe(true)
    expect(sent.dispatch.waiting + sent.dispatch.aboard).toBeGreaterThan(0)
    // the second order half filled, then declined: its goods come back, and the next comes in ten minutes (its first
    // line made to want at least two, so that one put in leaves it half filled: an order drawn wanting one is ready)
    const second = await page.evaluate(() => {
      const f = (window as any).__home.farm
      const line = f.state.orders[1].order.lines[0]
      line.want = Math.max(2, line.want)
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
      return f.orderAt(1)
    })
    await give(game, second.lines[0].good, 1)
    await press(page.locator('.farm-order').nth(1).getByRole('button', { name: 'Put in' }))
    await until(game, () => (window as any).__home.farm.orderAt(1).lines[0].have === 1)
    await press(page.locator('.farm-order').nth(1).getByRole('button', { name: 'Decline this order' }))
    await until(game, () => (window as any).__home.farm.orderAt(1) === null)
    expect((await state(game)).inv[second.lines[0].good]).toBe(1)
    // a slip: its place offers Undo for a few seconds, and it is back as it was; then declined for good
    await press(page.locator('.farm-order.waiting').getByRole('button', { name: 'Undo' }))
    await until(game, () => (window as any).__home.farm.orderAt(1)?.lines[0].have === 1)
    expect((await state(game)).inv[second.lines[0].good]).toBe(0)
    await press(page.locator('.farm-order').nth(1).getByRole('button', { name: 'Decline this order' }))
    await until(game, () => (window as any).__home.farm.orderAt(1) === null)
    // its place counts down from the office's wait, written as the game's clock writes it: what the board shows and the
    // farm's own wait read in one call (the farm ticks every frame), until the board has drawn the second it is on
    const board = () =>
      page.evaluate(() => ({
        shown: document.querySelector('.farm-order.waiting .ob-wait-words')?.textContent ?? '',
        wait: (window as any).__home.farm.state.orders[1].wait as number,
      }))
    await expect
      .poll(async () => {
        const b = await board()
        return b.shown === `New order in ${clock(b.wait)}` && b.wait > orderWait(0) - 60
      })
      .toBe(true)
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
  })

  test('"Show me" on a good an order wants and the store lacks: the board closes and you walk to where it is made', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, { egg: 0 }, 100)
    // the first order asks for three eggs; there are none in the barn
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.state.orders[0] = { order: { id: 9001, lines: [{ good: 'egg', want: 3, have: 0 }], coins: 12, surprise: false } }
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    })
    await game.teleport(-8.0, 1.4, 6.3, Math.PI / 2, -0.1)
    const from = await page.evaluate(() => ({ ...(window as any).__home.playerState.position }))
    await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'orders' }))
    // its eggs touched: their bubble, and Show me in it
    await press(page.locator('.farm-order').nth(0).locator('[data-good="egg"]'))
    await press(page.getByRole('button', { name: 'Show me', exact: true }))
    await until(game, () => (window as any).__home.useHome.getState().panel === null)
    // walking by yourself to the nest (the eggs' mark), as from the compass: the body moves off towards it
    await until(game, () => (window as any).__home.walk.state().id === 'farm-nest' && (window as any).__home.useHome.getState().guide?.id === 'farm-nest')
    await page.waitForFunction((a) => Math.hypot((window as any).__home.playerState.position.x - a.x, (window as any).__home.playerState.position.z - a.z) > 0.4, from, {
      timeout: 120_000,
      polling: 200,
    })
    // a step of your own takes over
    await page.keyboard.press('KeyW')
    await until(game, () => (window as any).__home.walk.state().ended === 'key')
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('an order with nothing in store to put in shows "Show me" at its foot: the board closes and you walk to the cows', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, { milk: 0, egg: 0 }, 100)
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.state.orders[0] = { order: { id: 9002, lines: [{ good: 'milk', want: 2, have: 0 }], coins: 14, surprise: false } }
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    })
    await game.teleport(-8.0, 1.4, 6.3, Math.PI / 2, -0.1)
    await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'orders' }))
    const plank = page.locator('.farm-order').nth(0)
    // the milk short in store wears the walker; the foot is the way there, not a press that cannot do anything
    await expect(plank.locator('[data-good="milk"] .good-way')).toHaveCount(1)
    await expect(plank.getByRole('button', { name: /None in store/ })).toHaveCount(0)
    const show = plank.locator('.ob-show-me')
    await expect(show).toContainText('Show me')
    await expect(show.locator('.item-pic')).toHaveCount(1)
    await press(show)
    await until(game, () => (window as any).__home.useHome.getState().panel === null)
    await until(game, () => ((window as any).__home.walk.state().id ?? '').startsWith('farm-cow'))
    // it gets there: the walk ends as arrived, a cow in reach
    await until(game, () => (window as any).__home.walk.state().ended === 'arrived', 120_000)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('"Show me" goes down to the first thing that can be done, and the order is followed at the top until it is sent', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, {}, 100)
    // flour, with no wheat for the mill and none growing: the wheat is planted first
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.state.orders[0] = { order: { id: 9003, lines: [{ good: 'flour', want: 2, have: 0 }], coins: 30, surprise: false } }
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    })
    const chip = page.locator('.follow-chip')
    const go = page.locator('.follow-go')
    const bump = (inv: Record<string, number>) =>
      page.evaluate((goods) => {
        const f = (window as any).__home.farm
        Object.assign(f.state.inv, goods)
        f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
      }, inv)
    await game.teleport(-8.0, 1.4, 6.3, Math.PI / 2, -0.1)
    await expect(chip).toHaveCount(0)
    await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'orders' }))
    const show = page.locator('.farm-order').nth(0).locator('.ob-show-me')
    await expect(show).toHaveAttribute('aria-label', /^Show me: Plant .*wheat$/)
    await press(show)
    await until(game, () => (window as any).__home.useHome.getState().panel === null)
    await until(game, () => ((window as any).__home.walk.state().id ?? '').startsWith('farm-bed-'))
    // its chip: the flour, none of two, and the wheat to plant
    await expect(chip).toBeVisible()
    await expect(page.locator('.follow-count')).toHaveText('0/2')
    await expect(go).toHaveAttribute('data-do', 'plant')
    await expect(go).toHaveAttribute('aria-pressed', 'true')
    // both of it a finger's size, the chip inside the screen
    for (const el of ['.follow-go', '.follow-x']) {
      await expect.poll(async () => (await page.locator(el).boundingBox())!.height, { timeout: 15_000 }).toBeGreaterThanOrEqual(43.9)
    }
    // it moves on as the farm does: the wheat in, the mill; the flour in, sending it, a walk to the office
    await bump({ wheat: 9 })
    await expect(go).toHaveAttribute('data-do', 'make')
    await press(go)
    await until(game, () => (window as any).__home.walk.state().id === 'farm-mill')
    await bump({ flour: 2 })
    await expect(chip).toContainText('Send it')
    // (from the garden path: beside the office the walk would be over as it starts)
    await game.teleport(-1.2, 1.4, 9.0, Math.PI / 2, -0.1)
    await press(go)
    await until(game, () => (window as any).__home.walk.state().id === 'farm-office')
    // away in the edit mode; sent, it goes with its order
    await page.evaluate(() => (window as any).__home.useHome.getState().setEditing(true))
    await expect(chip).toHaveCount(0)
    await page.evaluate(() => (window as any).__home.useHome.getState().setEditing(false))
    await expect(chip).toBeVisible()
    await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.fillOrder(0)
      h.farm.sendOrder(0)
    })
    await expect(chip).toHaveCount(0)
    expect(await page.evaluate(() => (window as any).__home.follow.now())).toBe(null)
    // another followed, and dropped by its cross: the order stays
    await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.state.orders[1] = { order: { id: 9004, lines: [{ good: 'egg', want: 3, have: 0 }], coins: 12, surprise: false } }
      h.farm.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
      h.follow.start(9004)
    })
    await expect(chip).toBeVisible()
    await press(page.getByRole('button', { name: 'Stop following this order' }))
    await expect(chip).toHaveCount(0)
    expect((await state(game)).orders[1].order.id).toBe(9004)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('the tractor loads the crates, drives them off through the gate in the hedge and backs into its yard again', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game)
    await game.teleport(-7.6, 1.4, 9.3, 1.18, 0.02)
    const tractorX = () =>
      page.evaluate(() => {
        const m = (window as any).__home.scene.getObjectByName('tractor-body')
        const a = new Float32Array(16)
        m.instanceMatrix.array.slice(0, 16).forEach((v: number, i: number) => (a[i] = v))
        return { x: a[12], z: a[14], drawn: m.count }
      })
    // (drawn at home again on the next frames after the reset)
    await page.waitForFunction(
      () => {
        const m = (window as any).__home.scene.getObjectByName('tractor-body')
        return m.count === 1 && Math.abs(m.instanceMatrix.array[12] - -11.95) < 0.05
      },
      null,
      { timeout: 30_000, polling: 200 },
    )
    const home = await tractorX()
    await page.evaluate(() => ((window as any).__home.farm.state.dispatch.waiting = 2))
    await until(game, () => (window as any).__home.farm.state.dispatch.aboard === 2)
    // a few seconds on: loaded, and on its way west along the track (still in sight: on the software renderer a few
    // seconds more can pass before the next frame is drawn)
    await page.evaluate(() => (window as any).__home.farm.tick(4.5))
    // (held at the fifth second of its trip until it is drawn there: the farm ticks a slow frame's whole time before it is
    // drawn, so on a slow runner every frame found it further on, out of sight, where it is not drawn)
    const hold = (on: boolean) =>
      page.evaluate((on) => {
        const trip = (window as any).__home.farm.state.dispatch
        const how = on ? { get: () => 5, set: () => {} } : { value: 5, writable: true }
        Object.defineProperty(trip, 'trip', { ...how, configurable: true, enumerable: true })
      }, on)
    await hold(true)
    const out = await (
      await page.waitForFunction(
        () => {
          const m = (window as any).__home.scene.getObjectByName('tractor-body')
          const a = m.instanceMatrix.array
          return a[12] < -13 && m.count === 1 ? { x: a[12], z: a[14], drawn: m.count } : null
        },
        null,
        { timeout: 30_000, polling: 100 },
      )
    ).jsonValue()
    await hold(false)
    expect(out!.drawn).toBe(1)
    expect(out!.z).toBeCloseTo(7.9, 1)
    // the trip done, it stands in its yard again
    await page.evaluate(() => (window as any).__home.farm.tick(120))
    await until(game, () => (window as any).__home.farm.state.dispatch.trip === -1)
    // (drawn there on the next frame: on the software renderer one can take more than a second)
    const back = await (
      await page.waitForFunction(
        (x) => {
          const m = (window as any).__home.scene.getObjectByName('tractor-body')
          const a = m.instanceMatrix.array
          return Math.abs(a[12] - x) < 0.05 ? { x: a[12], z: a[14], drawn: m.count } : null
        },
        home.x,
        { timeout: 30_000, polling: 100 },
      )
    ).jsonValue()
    expect(back!.x).toBeCloseTo(home.x, 1)
    expect(back!.drawn).toBe(1)
  })

  test('the tractor is solid: walking into it in its yard, you stop at it', async ({ game }) => {
    await game.ready('farm')
    await reset(game)
    // east of its carrier, walking west along its track towards the gate
    await game.teleport(-8.9, 1.4, 7.9, Math.PI / 2, 0)
    await game.hold('KeyW', 2500)
    const x = await game.page.evaluate(() => (window as any).__home.playerState.position.x)
    expect(x).toBeGreaterThan(-10.4)
  })

  test('the office sells a fourth place on the board, through a card that asks first', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, {}, 500)
    await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'orders' }))
    // the office is the board's second tab
    await page.getByRole('tab', { name: 'Office' }).click()
    await page.locator('.farm-office .farm-shop-item').nth(0).getByRole('button').click()
    await until(game, () => (window as any).__home.useHome.getState().panel?.kind === 'office-upgrade')
    // (its Buy arms a moment after the card opens)
    await page.locator('.farm-confirm .farm-buy:not(.arming)').click()
    await until(game, () => (window as any).__home.farm.state.office.slots === 1)
    const f = await state(game)
    expect(f.coins).toBe(420)
    expect(f.orders.length).toBe(4)
    await until(game, () => (window as any).__home.useHome.getState().panel?.kind === 'orders')
    await expect(page.locator('.farm-order:not(.waiting)')).toHaveCount(4)
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
  })

  test('the seed packets show how many of each crop are in the silo', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await reset(game, { lettuce: 7, tomato: 2 })
    await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'seeds', bed: 0 }))
    // every crop's packet, the long crops' and the content folders' too (src/farm/data.ts, CROPS)
    await expect(page.locator('.farm-card .farm-stock')).toHaveText(CROPS.map((c) => (c.id === 'lettuce' ? '7' : c.id === 'tomato' ? '2' : '0')))
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
    expect(game.errors).toEqual([])
  })
})
