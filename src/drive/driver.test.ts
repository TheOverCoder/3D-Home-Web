import RAPIER from '@dimforge/rapier3d-compat'
import { appendFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { LADDERS } from '../farm/data'
import { RACE, SPECIAL, tipFor } from '../farm/special'
import { BALE, BALES, CIRCUIT, GATES, GRID } from './circuit'
import { scripted } from './driver'
import { newRun, runMs, startRun, stepRun, type RunEvent, type RunSpec } from './run'
import { CAR_SPEC, tractorSpec } from './specs'
import { makeVehicle, type VehicleSpec } from './vehicle'

// The track measured by a driver who makes no mistake and takes no risk (./driver.ts), in a physics world of its own:
// the very vehicle, road and run rules the game steps. Its times are what the race's medals and the delivery's tip are
// set from (src/farm/special.ts); a change to a vehicle or the road that moves them fails here until they are set again.

const DT = 1 / 60

beforeAll(async () => {
  await RAPIER.init()
})

/** Drives a run with the scripted driver from the grid: its time (ms), what happened, and how it drove. */
function drive(spec: VehicleSpec, what: RunSpec, bales = false, most = 400, round = bales) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = DT
  world.createCollider(RAPIER.ColliderDesc.cuboid(500, 0.5, 500).setTranslation(0, -0.5, 0))
  // a delivery's bales stand on the road, as in the game (./Track.tsx), and the driver goes round them
  if (bales)
    for (const b of BALES)
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(BALE.half, BALE.height / 2, BALE.half)
          .setTranslation(b.x, BALE.height / 2, b.z)
          .setRotation({ x: 0, y: Math.sin(b.heading / 2), z: 0, w: Math.cos(b.heading / 2) }),
      )
  const car = makeVehicle({ rapier: RAPIER as never, world: world as never }, spec, { x: GRID.x, y: spec.half[1] + 0.32, z: GRID.z, heading: GRID.heading })
  const run = newRun(what)
  startRun(run)
  const seen: Record<string, number> = {}
  let least = 1
  let wide = 0
  let grass = 0
  for (let i = 0; i < most * 60 && run.phase !== 'done' && run.phase !== 'failed'; i++) {
    const p = car.body.translation()
    const q = car.body.rotation()
    const v = car.body.linvel()
    const heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y))
    const up = 1 - 2 * (q.x * q.x + q.z * q.z)
    least = Math.min(least, up)
    const events: RunEvent[] = stepRun(run, { x: p.x, z: p.z, vx: v.x, vz: v.z, up })
    for (const e of events) seen[e] = (seen[e] ?? 0) + 1
    if (run.off) grass += 1
    const input = run.phase === 'go' ? { ...scripted({ x: p.x, z: p.z, heading, speed: car.speed() }, undefined, round ? BALES : []), slow: run.off } : { steer: 0, pedal: 0, brake: true }
    car.step(input, DT)
    world.step()
    wide = Math.max(wide, Math.hypot(v.x, v.z))
  }
  return { ms: runMs(run), phase: run.phase, seen, least, top: wide, grass }
}

const note = (line: string) => process.env.DRIVE_LOG && appendFileSync(process.env.DRIVE_LOG, line + '\n')

describe('the scripted driver', () => {
  it('races two laps in your car through every gate, on the road and on its wheels: the medal times are set from its time', () => {
    const r = drive(CAR_SPEC, { laps: RACE.laps, knocks: null })
    note(`race ${r.ms} ms, top ${r.top.toFixed(1)} m/s, least upright ${r.least.toFixed(3)}, steps on grass ${r.grass}`)
    expect(r.phase).toBe('done')
    expect(r.seen).toMatchObject({ count: 2, go: 1, gate: RACE.laps * (GATES.length - 1), lap: RACE.laps - 1, done: 1 })
    expect(r.least).toBeGreaterThan(0.95)
    expect(r.grass).toBe(0)
    // faster than a lap at its top speed all the way cannot be
    expect(r.ms).toBeGreaterThan(((RACE.laps * CIRCUIT.length) / CAR_SPEC.top) * 1000)
    // gold is the scripted driver's own time (within a couple of seconds), silver and bronze a good way behind
    const [bronze, silver, gold] = RACE.times
    expect(Math.abs(gold - r.ms)).toBeLessThan(2000)
    expect(silver / r.ms).toBeGreaterThan(1.08)
    expect(silver / r.ms).toBeLessThan(1.16)
    expect(bronze / r.ms).toBeGreaterThan(1.25)
    expect(bronze / r.ms).toBeLessThan(1.35)
    expect(RACE.floor).toBeLessThan(r.ms * 0.8)
  })

  it('delivers in the tractor with no knock: the whole tip for the garage’s fastest, most of it lost for the first one', () => {
    const basic = drive(tractorSpec(0), { laps: 1, knocks: 3 }, true)
    const full = drive(tractorSpec(LADDERS['tractor-speed'].levels), { laps: 1, knocks: 3 }, true)
    note(
      `tractor basic ${basic.ms} ms (top ${basic.top.toFixed(1)}, upright ${basic.least.toFixed(3)}, grass ${basic.grass}), full ${full.ms} ms (top ${full.top.toFixed(1)}, upright ${full.least.toFixed(3)}, grass ${full.grass})`,
    )
    for (const r of [basic, full]) {
      expect(r.phase).toBe('done')
      expect(r.seen.knock ?? 0).toBe(0)
      expect(r.least).toBeGreaterThan(0.95)
      expect(r.grass).toBe(0)
    }
    // (the same driver straight down the middle clips the bales that stand nearest it: they are in the way)
    const blind = drive(tractorSpec(0), { laps: 1, knocks: 99 }, true, 400, false)
    note(`tractor down the middle: ${blind.seen.knock ?? 0} knocks`)
    expect(blind.seen.knock ?? 0).toBeGreaterThan(0)
    expect(full.ms).toBeLessThan(basic.ms * 0.85)
    // the whole tip waits a little past the fastest tractor's clean lap, and is gone well after the first one's
    expect(SPECIAL.fast * 1000).toBeGreaterThan(full.ms)
    expect(SPECIAL.fast * 1000).toBeLessThan(full.ms * 1.12)
    expect(SPECIAL.slow * 1000).toBeGreaterThan(basic.ms * 1.3)
    expect(SPECIAL.slow * 1000).toBeLessThan(basic.ms * 1.7)
    // a clean drive in the first tractor still earns over half of it
    expect(tipFor(100, basic.ms / 1000)).toBeGreaterThan(50)
    expect(tipFor(100, full.ms / 1000)).toBe(100)
    note(`tip of 100: basic ${tipFor(100, basic.ms / 1000)}, full ${tipFor(100, full.ms / 1000)}`)
  })
})
