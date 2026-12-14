import RAPIER from '@dimforge/rapier3d-compat'
import { beforeAll, describe, expect, it } from 'vitest'
import { WORLD_ANCHORS } from './maps'

// Changes of map as the physics world sees them, with no browser: the map's colliders go, your body stays (or is out
// of the world, in a driver's seat), a step or two run (a frame drawn while the next map's code is still coming), the
// next map's colliders come in, and the world steps on. Without `WORLD_ANCHORS` Rapier 0.19.2 fails inside one of
// those steps for many of the counts below and never works again (seen by leaving the anchors out of `drives`, which
// turns this test red); with them it steps on whatever the counts are.

beforeAll(async () => {
  await RAPIER.init()
})

interface Drives {
  /** how many colliders a map has */
  grounds: number
  /** steps between your body and the first map coming in, and on that map before the first drive */
  early: number
  before: number
  /** steps with no map at all */
  gap: number
  /** your walking body through a change: in the world, out of it for the change, or put out as the next map comes in */
  seat: 'walking' | 'seated' | 'sits down'
}

/** Three changes of map, one after another; where your body is at the end. */
function drives({ grounds, early, before, gap, seat }: Drives) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = 1 / 60
  const steps = (n: number) => {
    for (let i = 0; i < n; i++) world.step()
  }
  for (const a of WORLD_ANCHORS)
    world.createCollider(
      RAPIER.ColliderDesc.ball(a.radius)
        .setSensor(true)
        .setTranslation(...a.at),
    )
  // you: a capsule that cannot fall over, a little over the ground
  const you = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0.7, 0.9, -0.4).lockRotations())
  world.createCollider(RAPIER.ColliderDesc.capsule(0.35, 0.3), you)
  steps(early)
  const map = (n: number) =>
    Array.from({ length: n }, () => {
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0))
      world.createCollider(RAPIER.ColliderDesc.cuboid(200, 0.5, 200), body)
      return body
    })
  let here = map(grounds)
  steps(before)
  for (let trip = 0; trip < 3; trip++) {
    if (seat === 'seated') you.setEnabled(false)
    for (const body of here) world.removeRigidBody(body)
    steps(gap)
    here = map(trip % 2 ? grounds : 2)
    if (seat === 'seated') {
      steps(1)
      you.setEnabled(true)
    }
    if (seat === 'sits down') {
      you.setEnabled(false)
      steps(2)
      you.setEnabled(true)
    }
    steps(3 + trip)
  }
  const y = you.translation().y
  world.free()
  return y
}

describe('the physics world across a change of map', () => {
  it('steps on when the next map comes in a step or two after the last one went, whatever the counts', () => {
    expect(WORLD_ANCHORS.length).toBeGreaterThanOrEqual(2)
    for (const seat of ['walking', 'seated', 'sits down'] as const)
      for (const grounds of [1, 2, 3, 6])
        for (const early of [0, 1])
          for (const gap of [1, 2])
            for (let before = 1; before <= 4; before++) {
              const d = { grounds, early, before, gap, seat }
              expect(Number.isFinite(drives(d)), JSON.stringify(d)).toBe(true)
            }
  })
})
