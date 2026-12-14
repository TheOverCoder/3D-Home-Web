import RAPIER from '@dimforge/rapier3d-compat'
import { beforeAll, describe, expect, it } from 'vitest'
import { CAR_SPEC } from './specs'
import { BOX_CAR, makeVehicle, type DriveInput, type Vehicle, type VehicleSpec } from './vehicle'

// The vehicle you drive, stepped in a physics world of its own with no browser: the very code the scene steps
// (./vehicle.ts on Rapier's raycast vehicle), on flat ground, sixty steps a second as the game's world runs. What a
// driver feels is held here as numbers: it stands on its wheels, pulls away, tops out, brakes, holds a bend without
// rolling over, and a crash is a step that takes its speed. The last test is why it is stepped with the physics and
// never once a frame.

const DT = 1 / 60
const REST: DriveInput = { steer: 0, pedal: 0, brake: false }
const GO: DriveInput = { steer: 0, pedal: 1, brake: false }

beforeAll(async () => {
  await RAPIER.init()
})

/** Flat ground and a vehicle on it, at rest height. */
function scene(spec: VehicleSpec = BOX_CAR) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = DT
  world.createCollider(RAPIER.ColliderDesc.cuboid(500, 0.5, 500).setTranslation(0, -0.5, 0))
  const car = makeVehicle({ rapier: RAPIER as never, world: world as never }, spec, { x: 0, y: 0.9, z: 0, heading: 0 })
  return { world, car }
}
type Scene = ReturnType<typeof scene>

/** Drives for `seconds`: the driver's input given every `every`-th step (1: every physics step, as the scene does). */
function run(s: Scene, seconds: number, input: DriveInput, each?: (t: number) => void, every = 1) {
  const n = Math.round(seconds / DT)
  for (let i = 0; i < n; i++) {
    if (i % every === 0) s.car.step(input, DT)
    s.world.step()
    each?.(i * DT)
  }
}

/** How upright it is: 1 standing, 0 on its side. */
const up = (car: Vehicle) => {
  const q = car.body.rotation()
  return 1 - 2 * (q.x * q.x + q.z * q.z)
}

describe('a vehicle you drive', () => {
  it('stands on its four wheels and stays where it is put', () => {
    const s = scene()
    run(s, 10, REST)
    const p = s.car.body.translation()
    expect(s.car.grounded()).toBe(4)
    expect(Math.hypot(p.x, p.z)).toBeLessThan(0.001)
    // on its springs: its box clear of the ground, its wheels not at the end of their travel
    expect(p.y).toBeGreaterThan(BOX_CAR.half[1] + 0.2)
    expect(p.y).toBeLessThan(BOX_CAR.half[1] + 0.35)
    expect(Math.abs(s.car.speed())).toBeLessThan(0.01)
  })

  it('pulls away briskly, straight, and tops out at its top speed', () => {
    const s = scene()
    run(s, 1, REST)
    let to10 = -1
    let most = 0
    run(s, 12, GO, (t) => {
      most = Math.max(most, s.car.speed())
      if (to10 < 0 && s.car.speed() >= 10) to10 = t
    })
    expect(to10).toBeGreaterThan(1.5)
    expect(to10).toBeLessThan(3.2)
    expect(most).toBeLessThanOrEqual(BOX_CAR.top)
    expect(most).toBeGreaterThan(BOX_CAR.top * 0.95)
    expect(Math.abs(s.car.body.translation().x)).toBeLessThan(0.01)
  })

  it('brakes from its top speed within a dozen metres, upright; the pedal back is the brake, then reverse', () => {
    const s = scene()
    run(s, 8, GO)
    const from = s.car.body.translation().z
    let low = 1
    let stopped = -1
    run(s, 4, { steer: 0, pedal: 0, brake: true }, (t) => {
      low = Math.min(low, up(s.car))
      if (stopped < 0 && Math.abs(s.car.speed()) < 0.2) stopped = t
    })
    expect(stopped).toBeGreaterThan(0.8)
    expect(stopped).toBeLessThan(2.2)
    expect(s.car.body.translation().z - from).toBeLessThan(14)
    expect(low).toBeGreaterThan(0.98)
    run(s, 4, { steer: 0, pedal: -1, brake: false })
    expect(s.car.speed()).toBeLessThan(-BOX_CAR.back * 0.8)
    expect(s.car.speed()).toBeGreaterThanOrEqual(-BOX_CAR.back)
  })

  it('holds a bend at full lock and full pedal: a circle, all four wheels down, never rolling over', () => {
    const s = scene()
    run(s, 6, GO)
    let low = 1
    let fewest = 4
    const xs: number[] = []
    run(s, 10, { steer: 1, pedal: 1, brake: false }, () => {
      low = Math.min(low, up(s.car))
      fewest = Math.min(fewest, s.car.grounded())
      xs.push(s.car.body.translation().x)
    })
    const lap = xs.slice(-360)
    const radius = (Math.max(...lap) - Math.min(...lap)) / 2
    expect(radius).toBeGreaterThan(8)
    expect(radius).toBeLessThan(18)
    // to the right: the circle's middle is on its right (the nose along +z, so right is −x)
    expect(Math.min(...lap)).toBeLessThan(-10)
    expect(low).toBeGreaterThan(0.97)
    expect(fewest).toBe(4)
    // and slowly it turns tightly enough for a hairpin
    const t = scene()
    const slow: number[] = []
    run(t, 12, { steer: 1, pedal: 0.25, brake: false }, () => slow.push(t.car.body.translation().x))
    expect((Math.max(...slow.slice(-360)) - Math.min(...slow.slice(-360))) / 2).toBeLessThan(7)
  })

  it('a crash is a step that takes its speed: into a wall it loses nearly all of it at once, and stays upright', () => {
    const s = scene()
    s.world.createCollider(RAPIER.ColliderDesc.cuboid(10, 2, 0.5).setTranslation(0, 2, 60))
    let lost = 0
    let before = 0
    let low = 1
    run(s, 10, GO, () => {
      const v = s.car.speed()
      lost = Math.max(lost, before - v)
      before = v
      low = Math.min(low, up(s.car))
    })
    expect(lost).toBeGreaterThan(8)
    expect(low).toBeGreaterThan(0.95)
    // (and driving alone never loses that much in a step: braking takes a third of a metre a second)
    const free = scene()
    let most = 0
    let last = 0
    run(free, 6, GO)
    last = free.car.speed()
    run(free, 3, { steer: 0, pedal: 0, brake: true }, () => {
      most = Math.max(most, last - free.car.speed())
      last = free.car.speed()
    })
    expect(most).toBeLessThan(1)
  })

  it('is stepped with the physics, never once a frame: told only every fourth step (a frame at 15 a second) it sinks onto its box and hardly moves', () => {
    const drive = (every: number) => {
      const s = scene()
      run(s, 2, REST, undefined, every)
      const height = s.car.body.translation().y
      run(s, 4, GO, undefined, every)
      return { height, speed: s.car.speed() }
    }
    const each = drive(1)
    const half = drive(2)
    const quarter = drive(4)
    expect(each.speed).toBeGreaterThan(12)
    // at 30 frames a second it would already sag and lose a third of its pull; at 15 it lies on its box
    expect(half.height).toBeLessThan(each.height - 0.04)
    expect(half.speed).toBeLessThan(each.speed * 0.8)
    expect(quarter.height).toBeLessThan(BOX_CAR.half[1] + 0.02)
    expect(quarter.speed).toBeLessThan(each.speed * 0.3)
  })

  it('your car, quicker than the box: it reaches its top, and holds a full-lock circle there on four wheels', () => {
    const s = scene(CAR_SPEC)
    run(s, 1, REST)
    let most = 0
    run(s, 16, GO, () => (most = Math.max(most, s.car.speed())))
    expect(most).toBeGreaterThan(CAR_SPEC.top * 0.95)
    expect(most).toBeLessThanOrEqual(CAR_SPEC.top)
    let least = 1
    let wheels = 4
    const xs: number[] = []
    const zs: number[] = []
    run(s, 14, { steer: 1, pedal: 1, brake: false }, (t) => {
      least = Math.min(least, up(s.car))
      if (t > 4) wheels = Math.min(wheels, s.car.grounded())
      if (t > 6) {
        const p = s.car.body.translation()
        xs.push(p.x)
        zs.push(p.z)
      }
    })
    const radius = (Math.max(...xs) - Math.min(...xs) + Math.max(...zs) - Math.min(...zs)) / 4
    console.log(`car: top ${most.toFixed(2)} m/s, circle radius ${radius.toFixed(1)} m at ${s.car.speed().toFixed(1)} m/s, least upright ${least.toFixed(3)}, wheels down ${wheels}`)
    expect(least).toBeGreaterThan(0.97)
    expect(wheels).toBe(4)
    expect(radius).toBeGreaterThan(8)
    expect(radius).toBeLessThan(30)
  })
})
