/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { BROOK_AREA, GATES_AREA, STREET_AREA } from '../../src/data/lot'
import { GATES_WOOD } from '../../src/data/gates'
import {
  BRIDGE,
  FALL,
  HIDING_SPOTS,
  JETTY,
  PLAZA,
  POND,
  STREET,
  STROLL_BENCHES,
  STROLL_LAMPS,
  STROLL_TREES,
  VIEWPOINT,
  bankRocks,
  flowerSpots,
  inWater,
  onDeck,
  pondPlants,
  strollGap,
  wet,
} from '../../src/data/stroll'
import { STROLLERS } from '../../src/farm/strollers'
import { test, expect, press, yawTo } from './helpers'

// The street west of the car park and the brook's park across it (src/data/stroll.ts, src/farm/Stroll.tsx): somewhere to
// walk to outside the farm. You get there on your own feet — off the lane's end, over the zebra crossing, along the
// gravel to the footbridge and over it — the water and the rock stop you, the map's edge holds, and a mark on the
// compass walks you home from the far side of the brook. What stands there is drawn in crowds, one model a tree, a
// bench, a lamp post, a clump of flowers; people stroll it (life only: they stand still where the game is tested,
// until a test walks them); its lamp posts give real light at night while you are out among them, and none inside the
// farm. No pixel is read here: the pictures are the budget walk's (05) and the drawing pass's (16).

const pos = (page: Page) => page.evaluate(() => ({ ...(window as any).__home.playerState.position }) as { x: number; y: number; z: number })

/** A line across the way: reached once you are past it (`x` or `z` below the number, or above it). */
type Line = { x: number; past: 'below' | 'above' } | { z: number; past: 'below' | 'above' }

/** Walks forward (the W key held) from where you stand until you are past `there`, or you have come to rest against
 *  something (not a centimetre in thirty frames, having set off): where you ended, and the lowest and highest your
 *  feet were on the way. Read in the page, frame by frame (the line goes there as numbers: the page knows no name
 *  of the spec's). */
async function walkOn(page: Page, there: Line) {
  // (put there half a metre above the ground: landed first — come down from where it was put, on the ground, and at
  // one height ten frames running; the body may not have been moved yet in the frame the walk is asked in)
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const h = (window as any).__home
        let last = h.playerState.position.y
        let same = 0
        const step = () => {
          const y = h.playerState.position.y
          same = Math.abs(y - last) < 0.002 ? same + 1 : 0
          last = y
          if (same >= 10 && y < 1.2 && h.playerState.grounded) return done()
          requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
  )
  await page.keyboard.down('KeyW')
  try {
    return await page.evaluate(
      (line) =>
        new Promise<{ x: number; z: number; arrived: boolean; low: number; high: number; moved: number }>((done) => {
          const reached = (p: { x: number; z: number }) => {
            const [at, mark] = 'x' in line ? [p.x, line.x] : [p.z, line.z]
            return line.past === 'below' ? at < mark : at > mark
          }
          const h = (window as any).__home
          const from = { ...h.playerState.position }
          let last = { ...from }
          let still = 0
          let low = Infinity
          let high = -Infinity
          const step = () => {
            const p = h.playerState.position
            const moved = Math.hypot(p.x - from.x, p.z - from.z)
            low = Math.min(low, p.y)
            high = Math.max(high, p.y)
            still = Math.hypot(p.x - last.x, p.z - last.z) < 0.01 ? still + 1 : 0
            last = { ...p }
            if (reached(p)) return done({ x: p.x, z: p.z, arrived: true, low, high, moved })
            if (moved > 0.3 && still >= 30) return done({ x: p.x, z: p.z, arrived: false, low, high, moved })
            requestAnimationFrame(step)
          }
          requestAnimationFrame(step)
        }),
      there,
    )
  } finally {
    await page.keyboard.up('KeyW')
  }
}

/** The crowds of the new places by name: how many models each holds (whether in view or not). */
const crowds = (page: Page) => page.evaluate(() => ((window as any).__home.stroll?.crowds() ?? {}) as Record<string, number>)

test.describe('the street and the brook’s park', () => {
  test('what stands there is on the farm’s map, each kind a crowd; what is underfoot sounds as it looks', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await game.teleport(PLAZA.x, 1.4, PLAZA.z, yawTo(PLAZA.x, PLAZA.z, FALL.x, FALL.z), -0.05)
    await expect.poll(async () => (await crowds(page))['stroll-lamp'], { timeout: 60_000 }).toBe(STROLL_LAMPS.length)
    const c = await crowds(page)
    const plants = pondPlants()
    expect(c['stroll-street']).toBe((STREET.to - STREET.from) / STREET.piece)
    expect(c['stroll-bench']).toBe(STROLL_BENCHES.length)
    expect(c['stroll-reeds']).toBe(plants.reeds.length)
    // (spring: every clump of the meadow in flower)
    expect(c['stroll-flowers']).toBe(flowerSpots().length)
    expect(['oak', 'birch', 'pine', 'poplar'].reduce((n, kind) => n + (c[`stroll-${kind}`] ?? 0), 0)).toBe(STROLL_TREES.length + GATES_WOOD.length)
    expect(c['stroll-rock-0'] + c['stroll-rock-1']).toBe(bankRocks().length)
    expect(c['stroll-lily-pad'] + c['stroll-lily-flower']).toBe(plants.pads.length)
    // the whole of it is the lot's: the lane's space (no room, no walls of its own), on the route's and the camera's ground
    const where = await page.evaluate(
      (spots) => {
        const h = (window as any).__home
        return spots.map(([x, z]) => ({ space: h.maps.space(x, z), floor: h.stroll.floor(x, z) }))
      },
      [
        [-31, 15], // the zebra crossing
        [-27.8, 30], // the east sidewalk
        [PLAZA.x, PLAZA.z], // the square's gravel
        [(BRIDGE.x0 + BRIDGE.x1) / 2, (BRIDGE.z0 + BRIDGE.z1) / 2], // the footbridge's planks
        [JETTY.x0 + 1, (JETTY.z0 + JETTY.z1) / 2], // the jetty's
        [-55, 30], // the meadow's grass
        [0, 14.6], // the lane by the gate, as it always was
      ] as [number, number][],
    )
    expect(where.map((w) => w.floor)).toEqual(['tile', 'tile', 'stone', 'wood', 'wood', 'grass', where[6].floor])
    expect(new Set(where.map((w) => w.space)).size, JSON.stringify(where)).toBe(1)
    // what the haze hides is not put (src/farm/strollReach.ts): from the farm's yard none of the meadow's flowers, of
    // the banks' stones or of the reeds; with the rule off all of them; out on the square the flowers near you again
    const shown = (name: string) => page.evaluate((name) => (window as any).__home.stroll.shown()[name] as number, name)
    try {
      await game.teleport(0, 1.4, 0, 0, 0)
      for (const name of ['stroll-flowers', 'stroll-rock-0', 'stroll-reeds']) await expect.poll(() => shown(name), { message: name }).toBe(0)
      await page.evaluate(() => (window as any).__home.stroll.haze(0))
      await expect.poll(() => shown('stroll-flowers')).toBe(flowerSpots().length)
      await expect.poll(() => shown('stroll-reeds')).toBe(plants.reeds.length)
    } finally {
      await page.evaluate(() => (window as any).__home.stroll.haze(1))
    }
    await expect.poll(() => shown('stroll-flowers')).toBe(0)
    await game.teleport(PLAZA.x, 1.4, PLAZA.z, yawTo(PLAZA.x, PLAZA.z, FALL.x, FALL.z), -0.05)
    await expect.poll(() => shown('stroll-flowers')).toBeGreaterThan(flowerSpots().length / 2)
    await expect.poll(() => shown('stroll-bench')).toBe(STROLL_BENCHES.length)
    // the water's clock stands still where the game is tested, and runs when a test lets it
    const water = await page.evaluate(
      () =>
        new Promise<{ held: number[]; ran: number[] }>((done) => {
          const s = (window as any).__home.stroll
          const held = [s.waterNow()]
          let n = 0
          const step = () => {
            n++
            if (n === 3) {
              held.push(s.waterNow())
              s.water(null)
            }
            if (n < 8) return requestAnimationFrame(step)
            const ran = [held[1], s.waterNow()]
            s.water(held[0])
            done({ held, ran })
          }
          requestAnimationFrame(step)
        }),
    )
    expect(water.held[1]).toBe(water.held[0])
    expect(water.ran[1]).toBeGreaterThan(water.ran[0])
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('you walk there: off the lane’s end over the crossing, and over the footbridge; the water, the rock and the map’s edge stop you', async ({ game }) => {
    test.setTimeout(420_000)
    await game.ready('farm')
    const { page } = game
    const cz = (STREET.crossing.z0 + STREET.crossing.z1) / 2
    // from the lane's end, west: over the sidewalk, the zebra crossing and the far sidewalk onto the park's gravel
    await game.teleport(-25.5, 1.4, cz, yawTo(-25.5, cz, -60, cz), -0.05)
    const over = await walkOn(page, { x: -37.2, past: 'below' })
    expect(over.arrived, `stopped at ${JSON.stringify(over)}`).toBe(true)
    expect(Math.abs(over.z - cz)).toBeLessThan(0.6)
    // (flat: a kerb is a few centimetres, never a step to jump)
    expect(over.high - over.low).toBeLessThan(0.12)
    // over the footbridge, from the east bank to the west: the brook runs under it
    const bz = (BRIDGE.z0 + BRIDGE.z1) / 2
    await game.teleport(BRIDGE.x1 + 0.9, 1.4, bz, yawTo(BRIDGE.x1 + 0.9, bz, -70, bz), -0.05)
    const bridge = await walkOn(page, { x: -49.4, past: 'below' })
    expect(bridge.arrived, `stopped at ${JSON.stringify(bridge)}`).toBe(true)
    expect(inWater((BRIDGE.x0 + BRIDGE.x1) / 2, bz)).toBe(true)
    expect(bridge.high - bridge.low).toBeLessThan(0.2)
    // beside the bridge the brook stops you: on its bank, never in it
    await game.teleport(-44.4, 1.4, 26, yawTo(-44.4, 26, -60, 26), -0.05)
    const bank = await walkOn(page, { x: -48.5, past: 'below' })
    expect(bank.arrived, JSON.stringify(bank)).toBe(false)
    expect(wet(bank.x, bank.z), JSON.stringify(bank)).toBe(false)
    expect(bank.x).toBeGreaterThan(-46.3)
    // the pond: out along the jetty to its rail, and no further
    const jz = (JETTY.z0 + JETTY.z1) / 2
    await game.teleport(JETTY.x1 + 0.8, 1.4, jz, yawTo(JETTY.x1 + 0.8, jz, -70, jz), -0.05)
    const jetty = await walkOn(page, { x: JETTY.x0 - 0.5, past: 'below' })
    expect(jetty.arrived, JSON.stringify(jetty)).toBe(false)
    expect(onDeck(jetty.x, jetty.z), JSON.stringify(jetty)).toBe(true)
    expect(jetty.x).toBeLessThan(JETTY.x0 + 0.9)
    expect(inWater(jetty.x, jetty.z)).toBe(true)
    // the waterfall: from the viewpoint north, up to the pool's edge
    await game.teleport(VIEWPOINT.x, 1.4, VIEWPOINT.z, yawTo(VIEWPOINT.x, VIEWPOINT.z, FALL.x, FALL.z), 0.05)
    const falls = await walkOn(page, { z: FALL.z, past: 'below' })
    expect(falls.arrived, JSON.stringify(falls)).toBe(false)
    expect(wet(falls.x, falls.z), JSON.stringify(falls)).toBe(false)
    // the map's edge, west of the meadow and south of the old gates (past them, between two arches): an unseen wall, as round the lot
    await game.teleport(-55, 1.4, 30, yawTo(-55, 30, -90, 30), -0.05)
    const west = await walkOn(page, { x: BROOK_AREA.x0 - 1, past: 'below' })
    expect(west.arrived, JSON.stringify(west)).toBe(false)
    expect(west.x).toBeGreaterThan(BROOK_AREA.x0)
    await game.teleport(-33, 1.4, 45, yawTo(-33, 45, -33, 90), -0.05)
    const south = await walkOn(page, { z: GATES_AREA.z1 + 1, past: 'above' })
    expect(south.arrived, JSON.stringify(south)).toBe(false)
    expect(south.z).toBeLessThan(GATES_AREA.z1)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('a low step walked and run onto lifts you its own height, never into the air; a jump still jumps', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    // the footbridge's nine centimetres with its unseen ramps out of the way: the step itself
    const ramps = (on: boolean) =>
      page.evaluate((on) => {
        let n = 0
        ;(window as any).__home.physics.world.forEachCollider((c: any) => {
          const t = c.translation()
          const r = c.rotation()
          if (Math.abs(r.x) + Math.abs(r.z) < 0.005 || t.x > -40 || t.y > 0.3) return
          c.setEnabled(on)
          n++
        })
        return n
      }, on)
    const z = (BRIDGE.z0 + BRIDGE.z1) / 2
    expect(await ramps(false)).toBeGreaterThanOrEqual(2)
    try {
      for (const run of [false, true]) {
        await game.teleport(BRIDGE.x1 + 1.2, 1.4, z, yawTo(BRIDGE.x1 + 1.2, z, -70, z), -0.05)
        if (run) await page.keyboard.down('ShiftLeft')
        const up = await walkOn(page, { x: BRIDGE.x1 - 2.5, past: 'below' }).finally(() => page.keyboard.up('ShiftLeft'))
        expect(up.arrived, JSON.stringify(up)).toBe(true)
        // (0.11 m; it threw the body 0.44 m up at any frame rate)
        expect(up.high - up.low, `${run ? 'run' : 'walked'}: ${JSON.stringify(up)}`).toBeLessThan(0.2)
      }
    } finally {
      await ramps(true)
    }
    const jump = await page.evaluate(async () => {
      const h = (window as any).__home
      const key = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ', bubbles: true }))
      const from = h.playerState.position.y
      let high = 0
      key('keydown')
      for (const t0 = performance.now(); performance.now() - t0 < 1500;) {
        await new Promise(requestAnimationFrame)
        high = Math.max(high, h.playerState.position.y - from)
      }
      key('keyup')
      return high
    })
    expect(jump).toBeGreaterThan(1.1)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('from the far side of the brook a mark on the compass walks you home: a way over the water, across the street, through the gate', async ({ game }) => {
    test.setTimeout(420_000)
    await game.ready('farm')
    const { page } = game
    // only the nest is ready: six eggs, on the compass wherever you are on the farm's map
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.reset()
      for (const p of Object.values(f.state.producers) as any[]) p.stock.fill(0)
      f.state.producers.hens.stock[0] = 6
    })
    await game.teleport(VIEWPOINT.x, 1.4, VIEWPOINT.z + 0.4, 0, 0)
    const mark = page.getByRole('button', { name: /^6 eggs ready/ })
    await expect(mark).toBeVisible()
    await page.waitForFunction(
      ([x, z]) => !!(window as any).__home.walk && Math.hypot((window as any).__home.playerState.position.x - x, (window as any).__home.playerState.position.z - z) < 1,
      [VIEWPOINT.x, VIEWPOINT.z + 0.4],
    )
    // the way planned from here: found, over the brook by the footbridge or round the pond's south, never through water
    const plan = await page.evaluate(() => (window as any).__home.walk.plan('farm-nest'))
    expect(plan?.found, JSON.stringify(plan)).toBe(true)
    const pts = plan.pts as { x: number; z: number }[]
    for (let k = 1; k < pts.length; k++)
      for (let t = 0; t <= 1; t += 0.05) {
        const [x, z] = [pts[k - 1].x + (pts[k].x - pts[k - 1].x) * t, pts[k - 1].z + (pts[k].z - pts[k - 1].z) * t]
        expect(wet(x, z), `the way goes through the water or the rock at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false)
      }
    const overBridge = pts.some((p) => onDeck(p.x, p.z, 0.4))
    const roundPond = pts.some((p) => p.z > POND.z + POND.rz)
    expect(overBridge || roundPond, JSON.stringify(pts)).toBe(true)
    // and walked, every step of it, to within reach of the nest
    await press(mark)
    await page.waitForFunction(() => (window as any).__home.walk.state().ended !== null, null, { timeout: 360_000, polling: 250 })
    const w = await page.evaluate(() => {
      const h = (window as any).__home
      return { ...h.walk.state(), stats: { ...h.walk.stats }, at: { ...h.playerState.position } }
    })
    expect(w.ended, JSON.stringify(w)).toBe('arrived')
    expect(w.stats.walked).toBeGreaterThan(w.stats.length * 0.9)
    expect(w.stats.length).toBeGreaterThan(50)
    expect(w.stats.longestStep).toBeLessThan(2.4)
    // home: inside the farm's garden, east of the street
    expect(w.at.x).toBeGreaterThan(STREET_AREA.x1)
    await page.waitForFunction(() => (window as any).__home.useHome.getState().nearby?.id === 'farm-nest', null, { timeout: 30_000, polling: 200 })
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('people live a day of their own there: still where the game is tested, living on when a test lets them, and they notice you', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await game.teleport(PLAZA.x, 1.4, PLAZA.z, 0, 0)
    // (their morning is written as the eye comes where they could show: at least as many are out as ever walked there)
    await page.waitForFunction(() => (window as any).__home.strollers?.now().length >= 7, null, { timeout: 60_000 })
    const run = (seconds: number) =>
      page.evaluate((seconds) => {
        const s = (window as any).__home.strollers
        const before = s.now()
        s.run(seconds)
        return { before, after: s.now() }
      }, seconds)
    // their hour stands still: two frames on, nobody has moved
    const still = await page.evaluate(
      () =>
        new Promise<{ a: any[]; b: any[] }>((done) => {
          const s = (window as any).__home.strollers
          const a = s.now()
          requestAnimationFrame(() => requestAnimationFrame(() => done({ a, b: s.now() })))
        }),
    )
    expect(still.b).toEqual(still.a)
    const ids = STROLLERS.map((s) => s.id)
    for (const p of still.a) expect(ids).toContain(p.id)
    // somebody is sitting on a bench as the map opens
    expect(still.a.filter((p) => p.pose === 'sit').length).toBeGreaterThanOrEqual(1)
    // twenty seconds on: several have covered ground, and all of them are clear of the water
    const on = await run(20)
    const was = (id: string) => on.before.find((p: any) => p.id === id)
    const moved = on.after.filter((p: any) => was(p.id) && Math.hypot(p.x - was(p.id).x, p.z - was(p.id).z) > 1)
    expect(moved.length).toBeGreaterThanOrEqual(3)
    for (const p of on.after) expect(wet(p.x, p.z), `${p.id} is in the water at ${p.x}, ${p.z}`).toBe(false)
    // their hour runs once a test lets it: frames on, somebody has walked on
    const walked = await page.evaluate(
      () =>
        new Promise<number>((done) => {
          const s = (window as any).__home.strollers
          const from: any[] = s.now()
          s.walk(true)
          let n = 0
          const step = () => {
            const d = Math.max(0, ...s.now().map((p: any) => { const a = from.find((q) => q.id === p.id); return a ? Math.hypot(p.x - a.x, p.z - a.z) : 0 })) // prettier-ignore
            if (d > 0.5 || ++n > 900) {
              s.walk(false)
              return done(d)
            }
            requestAnimationFrame(step)
          }
          requestAnimationFrame(step)
        }),
    )
    expect(walked).toBeGreaterThan(0.5)
    // they notice you: stand a step and a half before someone who is sitting, and soon one of those about looks at
    // you (src/life/notice.ts; nothing of it begins while their hour stands still)
    const sitter = await page.evaluate(() => {
      const s = (window as any).__home.strollers
      s.hour(10.5)
      const p = s.now().find((q: any) => q.pose === 'sit')
      return { x: p.x + Math.sin(p.heading) * 1.5, z: p.z + Math.cos(p.heading) * 1.5 }
    })
    await game.teleport(sitter.x, 1.4, sitter.z, 0, 0)
    const quiet = await page.evaluate(() => new Promise<number>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done((window as any).__home.strollers.gaze().length)))))
    expect(quiet).toBe(0)
    const looks = await page.evaluate(
      () =>
        new Promise<any[]>((done) => {
          const s = (window as any).__home.strollers
          s.walk(true)
          let n = 0
          const step = () => {
            const g = s.gaze()
            if (g.length || ++n > 1500) {
              s.walk(false)
              return done(g)
            }
            requestAnimationFrame(step)
          }
          requestAnimationFrame(step)
        }),
    )
    expect(looks.length).toBeGreaterThanOrEqual(1)
    expect(['look', 'nod', 'wave']).toContain(looks[0].does)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('at night its lamp posts give real light while you are out among them, and none inside the farm', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    const lights = () =>
      page.evaluate(() => {
        const h = (window as any).__home
        let count = 0
        let shown = false
        const lit: { x: number; z: number }[] = []
        h.scene.getObjectByName('farm-decor')?.traverse((o: any) => {
          if (!o.isPointLight) return
          count++
          shown = o.parent.visible
          if (shown && o.intensity > 1) lit.push({ x: +o.position.x.toFixed(2), z: +o.position.z.toFixed(2) })
        })
        return { count, shown, lit, posts: h.stroll.lamps().filter((l: any) => l.lit > 0.9).length }
      })
    const hour = (h: number, running: boolean) =>
      page.evaluate(
        ([h, running]) => {
          const f = (window as any).__home.farm
          f.freezeDay(!running)
          f.setHour(h)
        },
        [h, running] as const,
      )
    try {
      await page.evaluate(() => {
        const h = (window as any).__home
        h.farm.reset()
        h.settings.getState().update({ gfx: { lamps: 'few' } })
      })
      // noon on the square: no light in the scene (a farm with no lamp of its own: the day's programs alone)
      await game.teleport(PLAZA.x, 1.4, PLAZA.z, 0, 0)
      await hour(12, false)
      expect((await lights()).count).toBe(0)
      // night, the clock running: the two posts nearest you are lit, each light at a post
      await hour(23, true)
      await expect.poll(async () => (await lights()).lit.length, { timeout: 60_000 }).toBe(2)
      const night = await lights()
      expect(night.shown).toBe(true)
      for (const l of night.lit) expect(Math.min(...STROLL_LAMPS.map((p) => Math.hypot(p.x - l.x, p.z - l.z))), JSON.stringify(l)).toBeLessThan(0.05)
      const nearest = [...STROLL_LAMPS].sort((a, b) => Math.hypot(a.x - PLAZA.x, a.z - PLAZA.z) - Math.hypot(b.x - PLAZA.x, b.z - PLAZA.z)).slice(0, 2)
      for (const post of nearest) expect(Math.min(...night.lit.map((l) => Math.hypot(post.x - l.x, post.z - l.z))), JSON.stringify(night.lit)).toBeLessThan(0.05)
      await expect.poll(async () => (await lights()).posts, { timeout: 30_000 }).toBe(2)
      // back inside the farm, by the first beds: the lights fade and leave the scene (the posts glow on, over their pools)
      await game.teleport(-1.2, 1.4, 7.4, 0, 0)
      await expect.poll(async () => (await lights()).count, { timeout: 60_000 }).toBe(0)
      expect((await lights()).posts).toBe(0)
    } finally {
      await hour(12, false)
      await page.evaluate(() => {
        const h = (window as any).__home
        h.settings.getState().update({ gfx: {} })
        h.farm.reset()
      })
    }
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('the hiding places handed to the treasure chests are open ground you can stand on', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    expect(HIDING_SPOTS.length).toBeGreaterThanOrEqual(10)
    for (const s of HIDING_SPOTS) expect(strollGap(s.x, s.z), `${s.x}, ${s.z}`).toBeGreaterThanOrEqual(0.6)
    // each is on the route's ground: a way is found from it to the nest
    const found = await page.evaluate(
      (spots) => {
        const h = (window as any).__home
        return spots.map((s) => !!h.walk.plan('farm-nest', { x: s.x, z: s.z })?.found)
      },
      HIDING_SPOTS.map((s) => ({ x: s.x, z: s.z })),
    )
    expect(found, JSON.stringify(found)).toEqual(HIDING_SPOTS.map(() => true))
    // and standing on one, you stay on it (no collider under you pushes you off)
    const s = HIDING_SPOTS[0]
    await game.teleport(s.x, 1.4, s.z, 0, 0)
    await page.waitForFunction(
      ([x, z]) => Math.hypot((window as any).__home.playerState.position.x - x, (window as any).__home.playerState.position.z - z) < 0.3 && (window as any).__home.playerState.position.y < 1.2,
      [s.x, s.z],
      {
        timeout: 60_000,
        polling: 200,
      },
    )
    expect((await pos(page)).y).toBeGreaterThan(0.5)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })
})
