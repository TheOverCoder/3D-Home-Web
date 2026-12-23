/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { test, expect, press, yawTo } from './helpers'
import { GATE_SPOTS } from '../../src/data/gates'
import { LADDERS, VILLAGE_LADDERS } from '../../src/farm/data'
import { COTTAGES, ROOM, SQUARE } from '../../src/wilds/village'
import { WORLDS, WORLD_IDS, type WorldId } from '../../src/wilds/worlds'

// The old gates and what is behind them (src/wilds), played as a player does: a gate's card on the farm, through it,
// and home again before the same gate. In the wild country a glade planted, found ripe, gathered into the bag, and the
// bag put away at home; the hollow oak walked into and its find taken. In the village a house that asks, its room, the
// goods given out of the silo and the barn. In the desert the five camels walked home, the buried chest dug up by the old
// map, and the caravan's lamps lit. The rules themselves are unit tests' (src/farm/wilds.test.ts). `WILDS_STILLS=<folder>`
// saves a phone's pictures there, upright and sideways.

const H = (page: Page, f: string, ...a: unknown[]) =>
  page.evaluate(([f, a]) => (f as string).split('.').reduce((o: any, k) => (typeof o[k] === 'function' ? o[k].bind(o) : o[k]), (window as any).__home)(...(a as unknown[])), [f, a] as const)

const settled = (page: Page, map: string, inside: number | null = null) =>
  page.waitForFunction(
    ([map, inside]) => {
      const h = (window as any).__home
      const s = h.useHome.getState()
      return s.map === map && s.mapReady && !s.curtain && !h.playerState.moveTo && !h.playerState.hold && (map !== 'wilds' || h.wild?.state().inside === inside)
    },
    [map, inside] as const,
    { timeout: 180_000, polling: 100 },
  )

/** On the farm, the gates open, the village quiet, coins to spend. */
const ready = (page: Page) =>
  page.evaluate(() => {
    const h = (window as any).__home
    const f = h.farm.state
    if (h.useHome.getState().panel) h.useHome.getState().closePanel()
    f.coins = 5000
    h.wilds.quiet(true)
    const w = f.wilds
    w.bag = {}
    w.spots = []
    w.picked = []
    w.taken = []
    w.desert = { wait: 0, run: null, last: null }
    for (let k = 0; k < w.houses.length; k++) w.houses[k] = { ask: null, left: 3600 }
  })

/** Through a gate, behind its curtain. */
async function through(page: Page, world: WorldId) {
  await page.evaluate((w) => (window as any).__home.wild?.enter?.(w) ?? (window as any).__home.gates.enter(w), world)
  await settled(page, 'wilds')
}
async function home(page: Page) {
  await H(page, 'wild.leave')
  await settled(page, 'farm')
}
/** The action offered under this id, there to be pressed; then pressed. */
async function act(page: Page, id: string) {
  await page.waitForFunction((id) => (window as any).__home.useHome.getState().actions.some((a: any) => a.id === id), id, { timeout: 30_000, polling: 50 })
  await page.evaluate(
    (id) =>
      (window as any).__home
        .interactables()
        .find((d: any) => d.id === id)
        .run(),
    id,
  )
}
const stand = (page: Page, x: number, z: number, tx: number, tz: number) =>
  page.evaluate(
    async ([x, z, tx, tz]) => {
      const h = (window as any).__home
      h.wild.stand(x, z)
      h.look.yaw = Math.atan2(-(tx - x), -(tz - z))
      h.look.pitch = -0.15
      const t = performance.now()
      while (h.playerState.moveTo && performance.now() - t < 20_000) await new Promise((r) => requestAnimationFrame(r))
    },
    [x, z, tx, tz] as const,
  )

/** Lets this many frames be drawn (the crowds put for where you stand now). */
const frames = (page: Page, n: number) =>
  page.evaluate(async (n) => {
    for (let k = 0; k < n; k++) await new Promise((r) => requestAnimationFrame(r))
  }, n)
/** What the scene draws now, as 05-budget counts a view (and 46-drive the track): the camera's pass, then the sun's. */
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
/** What a view in the wilds may draw: a phone measured held sixty frames a second at about twice these. */
const MOST = { draws: 250, triangles: 120_000 }

test.describe('the old gates', () => {
  test('stand past the street’s end: a gate’s card, through it, and home again before the same gate', async ({ game }) => {
    test.setTimeout(420_000)
    await game.ready('farm')
    const { page } = game
    await ready(page)
    for (const world of WORLD_IDS) {
      const g = GATE_SPOTS[world]
      await game.teleport(g.arrive.x, 1.4, g.arrive.z, yawTo(g.arrive.x, g.arrive.z, g.x, g.z), 0)
      await act(page, `gate-${world}`)
      const card = page.locator('.farm-panel')
      await expect(card).toBeVisible()
      await press(card.getByRole('button', { name: 'Go in' }))
      await settled(page, 'wilds')
      const s = await page.evaluate(() => ({ wild: (window as any).__home.wild.state(), place: (window as any).__home.farm.state.place, you: { ...(window as any).__home.playerState.position } }))
      expect(s.wild.world).toBe(world)
      expect(s.place).toBe('wilds')
      expect(s.wild.things).toBeGreaterThan(20)
      expect(Math.hypot(s.you.x - WORLDS[world].start.x, s.you.z - WORLDS[world].start.z)).toBeLessThan(1.5)
      // turned round and a step nearer, the gate home is in reach
      const { gate, start } = WORLDS[world]
      await stand(page, gate.x + (start.x - gate.x) * 0.5, gate.z + (start.z - gate.z) * 0.5, gate.x, gate.z)
      await act(page, 'wilds-gate')
      await settled(page, 'farm')
      const you = await page.evaluate(() => ({ ...(window as any).__home.playerState.position }))
      expect(Math.hypot(you.x - g.arrive.x, you.z - g.arrive.z)).toBeLessThan(1)
    }
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('the wild country: a glade planted, found ripe, gathered into the bag, and put away at home', async ({ game }) => {
    test.setTimeout(420_000)
    await game.ready('farm')
    const { page } = game
    await ready(page)
    await through(page, 'nature')
    const { start } = WORLDS.nature
    const glade = (await page.evaluate(([x, z]) => (window as any).__home.wild.sites(x, z, 600), [start.x, start.z] as const)).find((s: any) => s.kind === 'glade')
    expect(glade).toBeTruthy()
    await stand(page, glade.x, glade.z + 2.2, glade.x, glade.z)
    await act(page, `glade-${glade.id}`)
    const card = page.locator('.farm-panel')
    await expect(card).toBeVisible()
    await press(card.getByRole('button', { name: /^Plant/ }))
    await expect.poll(async () => (await H(page, 'wilds.spot', glade.id)).stage).toBe('growing')
    const { crop, n } = await H(page, 'wilds.spot', glade.id)
    expect(n).toBe(4)
    // grown while you are elsewhere: ripe, on the compass from a hundred metres off, and there to gather
    await page.evaluate((id) => ((window as any).__home.farm.state.wilds.spots.find((s: any) => s.at === id).t = 1e9), glade.id)
    await stand(page, glade.x + 200, glade.z, glade.x, glade.z)
    await page.waitForFunction((id) => (window as any).__home.useHome.getState().compass.some((m: any) => m.id === `glade-${id}`), glade.id, { timeout: 30_000 })
    await stand(page, glade.x, glade.z + 2.2, glade.x, glade.z)
    await act(page, `glade-${glade.id}`)
    const got = await page.evaluate((crop) => (window as any).__home.farm.state.wilds.bag[crop] ?? 0, crop)
    expect(got).toBeGreaterThan(0)
    // home: the bag into the silo by itself
    const had = await page.evaluate((crop) => (window as any).__home.farm.state.inv[crop], crop)
    await home(page)
    await expect.poll(() => page.evaluate((crop) => [(window as any).__home.farm.state.inv[crop], (window as any).__home.farm.state.wilds.bag[crop] ?? 0], crop)).toEqual([had + got, 0])
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('the wild country: into the hollow oak on foot, what is found there taken into the bag, once', async ({ game }) => {
    test.setTimeout(300_000)
    await game.ready('farm')
    const { page } = game
    await ready(page)
    await through(page, 'nature')
    const oak = (await H(page, 'wild.sights', 0, 0, 330)).find((s: any) => s.kind === 'hollow-oak')
    expect(oak).toBeTruthy()
    const id = `sight-${oak.id}`
    const offered = (id: string) => (window as any).__home.useHome.getState().actions.some((a: any) => a.id === id)
    // from before its open side, walking straight on: in through the cleft, to the mushrooms at the back of the hollow
    const out = 6
    await stand(page, oak.x + Math.sin(oak.turn) * out, oak.z + Math.cos(oak.turn) * out, oak.x, oak.z)
    expect(await page.evaluate(offered, id)).toBe(false)
    await page.keyboard.down('KeyW')
    try {
      await page.waitForFunction(
        ([x, z]) => {
          const h = (window as any).__home
          const at = h.wild.toWorld(h.playerState.position.x, h.playerState.position.z)
          return Math.hypot(at.x - x, at.z - z) < 1
        },
        [oak.x, oak.z] as const,
        { timeout: 60_000, polling: 50 },
      )
    } finally {
      await page.keyboard.up('KeyW')
    }
    await act(page, id)
    const { good, n } = oak.find
    expect(await page.evaluate((good) => (window as any).__home.farm.state.wilds.bag[good], good)).toBe(n)
    // it is gone: nothing to press where you stand, and nothing more in the bag
    await page.waitForFunction((id) => !(window as any).__home.interactables().some((d: any) => d.id === id), id, { timeout: 30_000 })
    expect(await H(page, 'wilds.take', oak.id)).toBe(0)
    await home(page)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('the wild country has no end: four kilometres on, the ground, the way home and the numbers still hold', async ({ game }) => {
    test.setTimeout(300_000)
    await game.ready('farm')
    const { page } = game
    await ready(page)
    await through(page, 'nature')
    await stand(page, 4090, 40, 5000, 40)
    // as far again in one step, over the edge where the scene's origin moves: it moves under you, and you stand on at the
    // same place of the world, near the scene's own middle again
    const from = await page.evaluate(() => {
      const h = (window as any).__home
      const p = h.playerState.position
      const at = { x: p.x + 4100, y: 1.2, z: p.z }
      h.playerState.moveTo = at
      return { goal: h.wild.toWorld(at.x, at.z).x }
    })
    const now = () =>
      page.evaluate(() => {
        const h = (window as any).__home
        const p = h.playerState.position
        return { ...h.wild.state(), scene: p.x, at: h.wild.toWorld(p.x, p.z), y: p.y, moving: !!h.playerState.moveTo }
      })
    await expect
      .poll(
        async () => {
          const s = await now()
          return !s.moving && Math.abs(s.scene) < 200 && Math.abs(s.at.x - from.goal) < 8 && s.things > 20
        },
        { timeout: 30_000 },
      )
      .toBe(true)
    const s = await now()
    expect(s.things).toBeGreaterThan(20)
    expect(s.y).toBeGreaterThan(0)
    await page.waitForFunction(() => (window as any).__home.useHome.getState().compass.some((m: any) => m.id === 'wilds-gate'), null, { timeout: 30_000 })
    await home(page)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('the village: a house that asks, its room, and the goods given out of the silo and the barn', async ({ game }) => {
    test.setTimeout(420_000)
    await game.ready('farm')
    const { page } = game
    await ready(page)
    await page.evaluate(() => {
      const f = (window as any).__home.farm.state
      f.wilds.houses[0] = { ask: { lines: [{ good: 'egg', want: 3 }], coins: 321, thing: { item: 'nail', n: 2 } }, left: 5000 }
      f.inv.egg = Math.max(5, f.inv.egg)
    })
    await through(page, 'village')
    // the notice board by the way in sells the village's two upgrades: another house, and people who wait longer
    const { board } = SQUARE
    await stand(page, board.x + Math.sin(board.turn) * 1.1, board.z + Math.cos(board.turn) * 1.1, board.x, board.z)
    await act(page, 'village-board')
    for (const id of VILLAGE_LADDERS) await expect(page.locator('.farm-panel').getByText(LADDERS[id].name, { exact: true })).toBeVisible()
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
    const c = COTTAGES[0]
    await stand(page, c.out.x, c.out.z, c.x, c.z)
    // the next house is shut, with a price on its door
    await act(page, 'cottage-0')
    await settled(page, 'wilds', 0)
    const before = await page.evaluate(() => ({ coins: (window as any).__home.farm.state.coins, egg: (window as any).__home.farm.state.inv.egg }))
    // from the doorway on they can be talked to, and the hint of where to knock is gone
    await page.waitForFunction(() => (window as any).__home.useHome.getState().actions.some((a: any) => a.id === 'villager'), null, { timeout: 30_000 })
    await expect(page.getByText('Knock where you see a !')).toHaveCount(0)
    // (and nothing out of doors is on the compass)
    await page.waitForFunction(() => !(window as any).__home.useHome.getState().compass.some((m: any) => /^cottage-\d/.test(m.id)), null, { timeout: 30_000 })
    // (up to the table: the room is small, the stick walks it)
    await page.evaluate(
      ([x, z]) => {
        const h = (window as any).__home
        h.playerState.moveTo = { x, y: 1.2, z }
        h.look.yaw = 0
        h.look.pitch = -0.1
      },
      [ROOM.table.x, ROOM.table.z + ROOM.table.hz + 0.7] as const,
    )
    await act(page, 'villager')
    const card = page.locator('.farm-panel')
    await expect(card).toBeVisible()
    await press(card.getByRole('button', { name: /^Give/ }))
    await expect.poll(() => page.evaluate(() => (window as any).__home.farm.state.inv.egg)).toBe(before.egg - 3)
    // (at least: this farm's first levels bring coins of their own)
    expect(await page.evaluate(() => (window as any).__home.farm.state.coins)).toBeGreaterThanOrEqual(before.coins + 321)
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
    await H(page, 'wild.leaveCottage')
    await settled(page, 'wilds')
    const you = await page.evaluate(() => ({ ...(window as any).__home.playerState.position }))
    expect(Math.hypot(you.x - c.out.x, you.z - c.out.z)).toBeLessThan(1)
    // out of doors the room is nowhere: where it lies, 300 m north, the country is open (its walls once stood there unseen)
    await stand(page, ROOM.x, ROOM.z + 10, ROOM.x, ROOM.z)
    await page.keyboard.down('w')
    try {
      await page.waitForFunction((z) => (window as any).__home.playerState.position.z < z, ROOM.z - 1, { timeout: 60_000, polling: 100 })
    } finally {
      await page.keyboard.up('w')
    }
    await home(page)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('the desert: the five camels walked home, then the chest dug up by the old map', async ({ game }) => {
    test.setTimeout(420_000)
    await game.ready('farm')
    const { page } = game
    await ready(page)
    await through(page, 'desert')
    const start = async () => {
      await stand(page, 2.9, -0.2, 3.4, -1.5)
      await act(page, 'caravan-leader')
      await press(page.locator('.farm-panel').getByRole('button', { name: /go/i }))
      await expect.poll(() => page.evaluate(() => (window as any).__home.farm.state.wilds.desert.run?.kind ?? null)).not.toBeNull()
      await page.evaluate(() => {
        const s = (window as any).__home.useHome.getState()
        if (s.panel) s.closePanel()
      })
      return page.evaluate(() => (window as any).__home.desert.sites())
    }
    const { camels } = await start()
    for (const [k, at] of camels.entries()) {
      await stand(page, at.x + 1.8, at.z, at.x, at.z)
      await act(page, `stray-${k}`)
    }
    await expect.poll(() => page.evaluate(() => (window as any).__home.farm.state.wilds.desert.run.found.length)).toBe(5)
    const card = page.locator('.farm-panel')
    await stand(page, 2.9, -0.2, 3.4, -1.5)
    await expect(card).toBeVisible({ timeout: 60_000 })
    expect(await page.evaluate(() => (window as any).__home.useHome.getState().panel)).toMatchObject({ kind: 'desert-end', run: 'train', found: 5 })
    await page.evaluate(() => {
      const h = (window as any).__home
      h.useHome.getState().closePanel()
      h.farm.state.wilds.desert.wait = 0
    })
    const { chest } = await start()
    await stand(page, chest.x, chest.z + 1.4, chest.x, chest.z)
    for (let k = 0; k < 3; k++) await act(page, 'buried-chest')
    await page.waitForFunction(() => (window as any).__home.useHome.getState().panel?.kind === 'desert-end', null, { timeout: 60_000 })
    expect(await page.evaluate(() => (window as any).__home.useHome.getState().panel.prizes.length)).toBeGreaterThan(0)
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
    await home(page)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test("the desert: the caravan's lamps lit one after another round the trail, each showing the next; out of time, those lit are paid", async ({ game }) => {
    test.setTimeout(420_000)
    await game.ready('farm')
    const { page } = game
    await ready(page)
    await page.evaluate(() => ((window as any).__home.farm.state.wilds.desert.last = 'map'))
    await through(page, 'desert')
    const start = async () => {
      await stand(page, 2.9, -0.2, 3.4, -1.5)
      await act(page, 'caravan-leader')
      await press(page.locator('.farm-panel').getByRole('button', { name: /go/i }))
      await expect.poll(() => page.evaluate(() => (window as any).__home.farm.state.wilds.desert.run?.kind ?? null)).toBe('lamps')
      await page.evaluate(() => {
        const s = (window as any).__home.useHome.getState()
        if (s.panel) s.closePanel()
      })
      return page.evaluate(() => (window as any).__home.desert.sites().lamps as { x: number; z: number }[])
    }
    /** Lights lamp `k`, its clock wound up first (a page drawn in software takes longer over a frame than a player over
     *  a leg: the clock itself is the unit tests'); then the lamps left to see: the next alone is offered. */
    const light = async (at: { x: number; z: number }, k: number) => {
      await page.evaluate(() => ((window as any).__home.farm.state.wilds.desert.run.left = 60))
      await stand(page, at.x + 1.3, at.z, at.x, at.z)
      expect(
        await page.evaluate(() =>
          (window as any).__home
            .interactables()
            .map((d: any) => d.id)
            .filter((id: string) => id.startsWith('trail-lamp-')),
        ),
      ).toEqual([`trail-lamp-${k}`])
      await act(page, `trail-lamp-${k}`)
      await expect.poll(() => page.evaluate(() => (window as any).__home.farm.state.wilds.desert.run?.found.length)).toBe(k + 1)
    }
    const lamps = await start()
    expect(lamps.length).toBe(7)
    for (const [k, at] of lamps.entries()) {
      await light(at, k)
      // (the farthest look back along the trail, with every lamp but the last lit)
      if (k === 5) {
        await stand(page, at.x, at.z + 3, lamps[6].x, lamps[6].z)
        await frames(page, 3)
        const c = await counted(page)
        expect(c.camera.draws, 'draws').toBeLessThan(MOST.draws)
        expect(c.camera.triangles, 'triangles').toBeLessThan(MOST.triangles)
      }
    }
    const end = () => page.waitForFunction(() => (window as any).__home.useHome.getState().panel?.kind === 'desert-end', null, { timeout: 60_000 })
    const panel = () => page.evaluate(() => (window as any).__home.useHome.getState().panel)
    await end()
    expect(await panel()).toMatchObject({ kind: 'desert-end', run: 'lamps', found: 7 })
    expect((await panel()).prizes.length).toBeGreaterThan(0)
    // again, and the clock runs out after two
    await page.evaluate(() => {
      const h = (window as any).__home
      h.useHome.getState().closePanel()
      h.farm.state.wilds.desert = { wait: 0, run: null, last: 'map' }
    })
    const again = await start()
    for (const k of [0, 1]) await light(again[k], k)
    await page.evaluate(() => ((window as any).__home.farm.state.wilds.desert.run.left = 0.1))
    await end()
    expect(await panel()).toMatchObject({ kind: 'desert-end', run: 'lamps', found: 2 })
    await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
    await home(page)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('every world is light enough for a phone’s sixty frames a second: by its gate, at its places, far out, all the way round', async ({ game }) => {
    test.setTimeout(420_000)
    await game.ready('farm')
    const { page } = game
    const stills = process.env.WILDS_STILLS
    if (stills) mkdirSync(stills, { recursive: true })
    const rows: string[] = []
    for (const world of WORLD_IDS) {
      await ready(page)
      await through(page, world)
      const { start } = WORLDS[world]
      const sites = await page.evaluate(([x, z]) => (window as any).__home.wild.sites(x, z, 400), [start.x, start.z] as const)
      const kinds = new Map<string, any>()
      for (const s of sites) if (!kinds.has(s.kind)) kinds.set(s.kind, s)
      // (and the wild country's sights round the gate: the first ten)
      const sights = (await H(page, 'wild.sights', start.x, start.z, 330))
        .slice(0, 10)
        .map((s: any) => ({ name: `${s.kind} at ${s.id}`, x: s.x + Math.sin(s.turn) * (s.r + 5), z: s.z + Math.cos(s.turn) * (s.r + 5) }))
      const views = [
        { name: 'gate', x: start.x, z: start.z },
        { name: 'open', x: 230, z: -170 },
        ...[...kinds.values()].map((s) => ({ name: s.kind as string, x: s.x, z: s.z + (s.r ?? 4) + 5 })),
        ...sights,
      ]
      for (const v of views)
        for (let turn = 0; turn < 4; turn++) {
          const yaw = turn * (Math.PI / 2)
          await stand(page, v.x, v.z, v.x - Math.sin(yaw), v.z - Math.cos(yaw))
          await frames(page, 3)
          const c = await counted(page)
          rows.push(`${world}, ${v.name} ${turn}: ${c.camera.draws} draws / ${c.camera.triangles} triangles, the sun's ${c.shadow.draws} / ${c.shadow.triangles}`)
          expect.soft(c.camera.triangles, `${world}, ${v.name}, something drawn`).toBeGreaterThan(500)
          expect.soft(c.camera.draws, `${world}, ${v.name} ${turn}: draws`).toBeLessThan(MOST.draws)
          expect.soft(c.camera.triangles, `${world}, ${v.name} ${turn}: triangles`).toBeLessThan(MOST.triangles)
        }
      if (stills)
        for (const size of [
          { width: 390, height: 844 },
          { width: 844, height: 390 },
        ]) {
          await page.setViewportSize(size)
          for (const v of views) {
            await stand(page, v.x, v.z, v.name === 'gate' ? v.x + 0.6 : v.x, v.z - 1)
            await frames(page, 30)
            await page.screenshot({ path: `${stills}/${world}-${v.name}-${size.width}.png` })
          }
        }
      if (stills) await page.setViewportSize({ width: 640, height: 360 })
      await home(page)
    }
    console.log(rows.join('\n'))
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })
})
