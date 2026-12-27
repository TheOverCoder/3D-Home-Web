/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Game, type Pose, emptyFarm } from './helpers'
import { EYE, P, YARD, compareAt, off, setUp, standAt } from './16-view'

/** The season and the weather of the poses that follow (src/farm/state/season.ts: a test's own, standing), once the
 *  weather's renderer is there (it comes a moment after play, as the bursts' does). */
async function seasonAndWeather(game: Game, season: string, weather: { kind: string; amount: number; wind: number; rainbow: number } | null) {
  await game.page.evaluate(
    ([season, weather]) => {
      const h = (window as any).__home
      h.season.set(season)
      h.season.weather.set(weather)
    },
    [season, weather] as const,
  )
  await game.page.waitForFunction(() => (window as any).__home.weatherFx?.stats != null, null, { timeout: 60_000, polling: 250 })
}

/** What falls round where you stand now (its look and box set at once: a page drawn in software has few frames), its
 *  clock run on, and unless told otherwise its time stopped: how many drops and flakes there are. */
async function fallen(game: Game, stop = true) {
  return game.page.evaluate((stop) => {
    const h = (window as any).__home
    h.weatherFx.settle(4)
    if (stop) h.fx.time.speed = 0
    return h.weatherFx.stats
  }, stop)
}

/** Spring and clear again, what falls running on. */
async function quietAgain(game: Game) {
  await game.page.evaluate(() => {
    const h = (window as any).__home
    h.fx.time.speed = 1
    h.season.quiet(true)
  })
}

// 16, the drawing pass (16-view.ts says how), on the farm's map: the yard over it, where the house stood, the pasture
// and the gate with a full line; third person and the edit mode over it; the hedge and the woods in pieces; things
// reacting (src/fx/react.ts: a stretch of their own scale), held mid-way.

/** Where the reactions held mid-way are seen: the beds and the lemon tree from the path, the cows' pasture, and the
 *  fenced garden where the house stood. */
const HELD: Pose[] = [
  { name: 'held mid-way: the beds and the lemon tree, from the path', x: -1.2, z: 12.3, yaw: 0.35, pitch: -0.28 },
  { name: 'held mid-way: the cows, from the pasture’s fence', x: 9.5, z: -1, yaw: -Math.PI / 2, pitch: -0.05 },
  { name: 'held mid-way: a fence put down, where the house stood', x: 0, z: -2, yaw: 0, pitch: -0.1 },
]
/** The street west of the car park and the brook's park across it (src/data/stroll.ts): over the crossing into the
 *  park, down the street, back along the lane at the farm, the footbridge up at the waterfall and down to the pond,
 *  and from the meadow's far corner back over the park at the farm. */
const yawAt = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z))
const STROLL: Pose[] = [
  { name: 'the street, over the crossing to the park', x: -27.6, z: 15, yaw: yawAt(-27.6, 15, -45, 15.2), pitch: -0.05 },
  { name: 'the street, down its sidewalk', x: -28, z: 11, yaw: yawAt(-28, 11, -31, 40), pitch: -0.05 },
  { name: 'the street, back along the lane', x: -30.5, z: 15, yaw: yawAt(-30.5, 15, 5, 15), pitch: -0.04 },
  { name: 'the footbridge, up at the waterfall', x: -46.5, z: 23, yaw: yawAt(-46.5, 23, -50, 14), pitch: 0.02 },
  { name: 'the footbridge, down to the pond', x: -46.5, z: 23, yaw: yawAt(-46.5, 23, -45.5, 34), pitch: -0.12 },
  { name: 'the old gates, from the street', x: -30.8, z: 38, yaw: yawAt(-30.8, 38, -30.8, 48), pitch: -0.02 },
  { name: 'the old gates, back over the street at the farm', x: -30.5, z: 47, yaw: yawAt(-30.5, 47, -10, 10), pitch: -0.03 },
  { name: 'the meadow, back at the farm', x: -56, z: 36, yaw: yawAt(-56, 36, -10, 0), pitch: -0.03 },
]

test.describe('the drawing pass leaves out only what cannot be seen: the farm', () => {
  test('640×360: the farm — the yard over it, where the house stood, the pasture, the gate with a full line', async ({ game }) => {
    await setUp(game, 'farm')
    const log: string[] = []
    for (const p of YARD) await compareAt(game, p, log)
    console.log(log.join('\n'))
  })

  test('640×360: the street and the brook’s park — the crossing, the sidewalk, the footbridge, back at the farm', async ({ game }) => {
    await setUp(game, 'farm')
    const log: string[] = []
    for (const p of STROLL) await compareAt(game, p, log)
    console.log(log.join('\n'))
  })

  test('third person and the edit mode on the farm: the rooms and the sun are not used', async ({ game }) => {
    await setUp(game, 'farm')
    const log: string[] = []
    await off(game, log, 'third person, the yard', 'third', -6, 9)
    await off(game, log, 'third person, where the house stood', 'third', 0, 1)
    await off(game, log, 'the edit mode over the farm', 'edit', 2, 9)
    console.log(log.join('\n'))
  })

  test('the hedge and the woods in pieces: the same frame and sun as one mesh each, built again when land is bought', async ({ game }) => {
    await setUp(game, 'farm')
    const { page } = game
    const log: string[] = []
    /** At a pose (the player there, the camera set by hand): the land drawn both ways, every pixel and texel the same. */
    const landAt = async (p: Pose) => {
      await page.evaluate(
        ([x, z, yaw]) => {
          const h = (window as any).__home
          h.teleport(x, 1.4, z)
          if (typeof h.look === 'function') h.look({ yaw, pitch: 0 })
          else {
            h.look.yaw = yaw
            h.look.pitch = 0
          }
        },
        [p.x, p.z, p.yaw],
      )
      await page.waitForFunction(([x, z]) => Math.hypot((window as any).__home.camera.position.x - x, (window as any).__home.camera.position.z - z) < 1.2, [p.x, p.z], {
        timeout: 60_000,
        polling: 250,
      })
      const r = await page.evaluate((pose) => (window as any).__viewProbe.land(pose), [p.x, p.y ?? EYE, p.z, p.yaw, p.pitch ?? 0])
      log.push(
        `${p.name} (${r.size.join('×')}): one mesh each ${r.whole.calls} draws / ${r.whole.triangles} triangles, in pieces ${r.pieces.calls} / ${r.pieces.triangles} (camera and sun); ${r.differ} pixels and ${r.texels} sun texels differ${r.differ ? ` ${JSON.stringify(r.pixels)}` : ''}`,
      )
      expect(r.differ, `${p.name}: pixels ${JSON.stringify(r.pixels)}`).toBe(0)
      expect(r.texels, `${p.name}: the sun's map`).toBe(0)
      return r
    }
    // from the yard over the farm, where the house stood and at the gate
    const poses = [YARD[0], YARD[1], YARD[4]]
    for (const p of poses) await landAt(p)

    // buying the north meadow moves the hedge and the woods out round it: the pieces are built again and the old ones let
    // go of (each geometry disposed)
    const old = await page.evaluate(() => {
      const w = window as any
      const h = w.__home
      w.__landDisposed = 0
      const pieces = h.land.pieces()
      for (const m of pieces) m.geometry.addEventListener('dispose', () => w.__landDisposed++)
      h.farm.state.coins += 1000
      return { pieces: pieces.length, bought: h.farm.buyLand('north') }
    })
    expect(old.bought).toBe(true)
    await page.waitForFunction((n) => (window as any).__landDisposed === n, old.pieces, { timeout: 30_000, polling: 250 })
    const now = await page.evaluate(() =>
      (window as any).__home.land.pieces().map((m: any) => {
        m.geometry.computeBoundingBox()
        const b = m.geometry.boundingBox
        return { name: m.name, box: [b.min.x, b.min.z, b.max.x, b.max.z] }
      }),
    )
    log.push(`the north meadow bought: ${old.pieces} pieces let go, ${now.length} built`)
    const hedges = now.filter((p: any) => p.name === 'hedge')
    // the hedge along the meadow's north edge (z = −25), none left along the garden's (z = −13)
    expect(hedges.some((p: any) => p.box[3] < -24 && p.box[1] > -25.6)).toBe(true)
    expect(hedges.some((p: any) => p.box[3] - p.box[1] < 1.5 && Math.abs((p.box[1] + p.box[3]) / 2 + 13) < 0.6)).toBe(false)
    // no tree stands on the meadow
    for (const c of now.filter((p: any) => p.name === 'crown')) {
      const [x, z] = [(c.box[0] + c.box[2]) / 2, (c.box[1] + c.box[3]) / 2]
      expect(x > -14 && x < 14 && z > -25 && z < -13, `a tree at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false)
    }
    // and the new pieces draw the same as one mesh too
    for (const p of [YARD[0], { name: 'the north meadow, looking north', x: 0, z: -16, yaw: 0, pitch: -0.05 }]) await landAt(p)
    console.log(log.join('\n'))
  })

  // The farm's year and its weather (update-v1/missions/10-seasons-weather.md): winter's look (snow on what faces the sky,
  // the leaves turned) on the materials there are, and what falls (src/fx/quarks.ts, `weatherFx`: the outside, for the
  // pass), each frame drawn both ways the same. What falls is set round you by hand and its time stopped (`settle`,
  // `__home.fx.time`), so the frames compared show it.
  test('winter: the yard over the farm, where the house stood, and the hedge and the woods in pieces as one mesh each', async ({ game }) => {
    await setUp(game, 'farm')
    const { page } = game
    const log: string[] = []
    try {
      await seasonAndWeather(game, 'winter', null)
      for (const p of [YARD[0], YARD[1]]) await compareAt(game, { ...p, name: `winter: ${p.name}` }, log)
      // the land drawn both ways in winter: every crown turned by its own tree's place, the same in one mesh
      await standAt(game, YARD[0])
      const r = await page.evaluate((pose) => (window as any).__viewProbe.land(pose), [YARD[0].x, YARD[0].y ?? EYE, YARD[0].z, YARD[0].yaw, YARD[0].pitch ?? 0])
      log.push(
        `winter, the land (${r.size.join('×')}): one mesh each ${r.whole.calls} / ${r.whole.triangles}, in pieces ${r.pieces.calls} / ${r.pieces.triangles}; ${r.differ} pixels and ${r.texels} sun texels differ`,
      )
      expect(r.differ, `pixels ${JSON.stringify(r.pixels)}`).toBe(0)
      expect(r.texels).toBe(0)
    } finally {
      await quietAgain(game)
    }
    console.log(log.join('\n'))
  })

  test('snow over the yard and at the gate, its time stopped', async ({ game }) => {
    await setUp(game, 'farm')
    const log: string[] = []
    try {
      await seasonAndWeather(game, 'winter', { kind: 'snow', amount: 1, wind: 0.3, rainbow: 0 })
      for (const p of [YARD[0], YARD[4]]) {
        await standAt(game, p)
        expect((await fallen(game)).snow, `${p.name}: snow falls round you`).toBeGreaterThan(100)
        await compareAt(game, { ...p, name: `snow: ${p.name}` }, log)
      }
    } finally {
      await quietAgain(game)
    }
    console.log(log.join('\n'))
  })

  test('third person in the rain on the farm', async ({ game }) => {
    await setUp(game, 'farm')
    const log: string[] = []
    try {
      await seasonAndWeather(game, 'spring', { kind: 'rain', amount: 1, wind: 0.5, rainbow: 0 })
      await standAt(game, { name: 'the yard', x: -6, z: 9, yaw: P })
      expect((await fallen(game, false)).rain, 'rain falls round you').toBeGreaterThan(100)
      // (the rain runs on during the camera's flight: the two frames compared are drawn with no frame between them)
      await off(game, log, 'third person in the rain, the yard', 'third', -6, 9)
    } finally {
      await quietAgain(game)
    }
    console.log(log.join('\n'))
  })

  test('reactions held mid-way (a harvest plucked, a bed watered, one sown, lemons picked, a cow milked, a bed and a fence put down): the same frame', async ({ game }) => {
    await setUp(game, 'farm')
    const { page } = game
    const log: string[] = []
    // (fillFarm planted every bed and ripened it, filled the tree and the animals, and fenced a garden where the house
    // stood)
    const started = await page.evaluate(() => {
      const h = (window as any).__home
      const f = h.farm
      f.state.coins += 1000
      // (room for what is picked and milked: a spec before this one on the same page may leave the buildings full, as 10 does)
      for (const good of Object.keys(f.state.inv)) f.state.inv[good] = 0
      const harvested = f.harvest(0)
      const watered = f.water(1)
      Object.assign(f.state.beds[2], { crop: null, growth: 0, water: 0 })
      const sown = f.plant(2, 'lettuce')
      const picked = f.collect('tree', 0)
      f.state.producers.cows.stock[0] = Math.max(1, f.state.producers.cows.stock[0])
      const milked = f.collect('cows', 0)
      // a bed with its crop, and a section of the fence, each put down again where it stands (the edit mode's drop)
      const bed = f.state.layout.beds[3]
      f.edit.dragTo({ kind: 'bed', index: 3 }, bed.x, bed.z, bed.rot)
      const bedDown = f.edit.drop()?.ok
      const fence = f.state.layout.decor.filter((d: any) => d.kind === 'fence').sort((a: any, b: any) => Math.hypot(a.x, a.z + 6) - Math.hypot(b.x, b.z + 6))[0]
      f.edit.dragTo({ kind: 'decor', id: fence.id }, fence.x, fence.z, fence.rot)
      const fenceDown = f.edit.drop()?.ok
      // every reaction held 120 ms into itself, frame after frame
      h.react.freeze(120)
      const r = h.react
      return { harvested, watered, sown, picked, milked, bedDown, fenceDown, plants: r.reacting('plant'), fruit: r.reacting('fruit'), animal: r.reacting('animal'), thing: r.reacting('thing') }
    })
    expect(started).toMatchObject({ watered: true, sown: true, bedDown: true, fenceDown: true, plants: true, fruit: true, animal: true, thing: true })
    expect(started.harvested).toBeGreaterThan(0)
    expect(started.picked).toBeGreaterThan(0)
    expect(started.milked).toBeGreaterThan(0)
    try {
      for (const p of HELD) await compareAt(game, p, log)
    } finally {
      await page.evaluate(() => {
        const r = (window as any).__home.react
        r.freeze(null)
        r.stopReactions()
      })
    }
    console.log(log.join('\n'))
  })

  // update v1's buildings and fields (01b): the dairy by the pasture, the jam kettle by the kitchen, the beehives, and the
  // beds on the west meadow (fillFarm buys it), each with its shadow
  test("update v1's dairy, jam kettle, beehives and meadow beds", async ({ game }) => {
    await setUp(game, 'farm')
    const log: string[] = []
    for (const p of [
      { name: 'the dairy, from its open side', x: 4.2, z: -6.3, yaw: -P / 2, pitch: -0.05, shadow: true },
      { name: 'the jam kettle, the oven beyond', x: 4.6, z: 9.4, yaw: -P / 2, pitch: -0.05, shadow: true },
      { name: 'the beehives', x: -3.2, z: -2.4, yaw: P / 2, pitch: -0.08, shadow: true },
      { name: 'the beds on the west meadow', x: -13.5, z: 2, yaw: 0.6 * P, pitch: -0.08, shadow: true },
    ] satisfies Pose[])
      await compareAt(game, p, log)
    console.log(log.join('\n'))
  })

  test('the mailbox by the gate, a letter waiting: its flag up, cast into the sun as one mesh', async ({ game }) => {
    await setUp(game, 'farm')
    const { page } = game
    const log: string[] = []
    // (fillFarm put a letter in it: the flag swings up, then casts as one again)
    await page.waitForFunction(
      () => {
        const m = (window as any).__home.mailbox
        return !!m && m.flag() === m.up && m.castsAsOne()
      },
      null,
      { timeout: 30_000, polling: 250 },
    )
    await compareAt(game, { name: 'lane, the mailbox by the gate', x: 2.6, z: 16, yaw: -0.69, pitch: -0.1, shadow: true }, log)
    console.log(log.join('\n'))
  })

  // the treasure chests (src/farm/Chests.tsx; fillFarm stands four): one in the garden's corner, inside the sun's box
  // (cast as one mesh), and one on the lane outside it (a soft shadow instead), each with its glint, the player near
  test('the treasure chests: in the garden’s corner, cast into the sun as one mesh, and on the lane', async ({ game }) => {
    await setUp(game, 'farm')
    const { page } = game
    const log: string[] = []
    await page.waitForFunction(
      () => {
        const c = (window as any).__home.chests
        return !!c && c.standing().length === 4 && c.castsAsOne()
      },
      null,
      { timeout: 30_000, polling: 250 },
    )
    for (const p of [
      { name: 'a chest in the garden’s south-east corner', x: 10.8, z: 10.4, yaw: -2.244, pitch: -0.35, shadow: true },
      { name: 'a chest on the lane, by the parking', x: -4.6, z: 15.7, yaw: 0, pitch: -0.45, shadow: true },
    ] satisfies Pose[])
      await compareAt(game, p, log)
    // near them, their glints are drawn (the frames above held them)
    await expect.poll(() => page.evaluate(() => (window as any).__home.chests.glints()), { message: 'a glint over the chest you stand by' }).toBeGreaterThan(0)
    console.log(log.join('\n'))
  })

  test('afterwards: the house as it was, no console errors', async ({ game }) => {
    await game.ready()
    await emptyFarm(game.page)
    expect(game.errors).toEqual([])
  })
})
