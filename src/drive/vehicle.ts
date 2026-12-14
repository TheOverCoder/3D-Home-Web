import type { RapierContext, RapierRigidBody } from '@react-three/rapier'

// A vehicle you drive: a box on four wheels that are rays, on Rapier's own raycast vehicle
// (`world.createVehicleController`, the engine under @react-three/rapier: no package of its own). Nothing of React or
// three here: a unit test steps it in a world of its own (./vehicle.test.ts), and the scene steps the very same code
// once a physics step (never once a frame: a force put on once a frame is weak at a low frame rate, as the walking
// body's float spring was, src/scene/Player.tsx).
//
// The wiring follows isaac-mason/sketches' `use-vehicle-controller.ts` (MIT, © Isaac Mason: the controller made on the
// chassis, each wheel a ray down from where it hangs, the controller told the step's own time); the numbers started
// from three.js's `physics_rapier_vehicle_controller` example (MIT) and were tuned here.

type Rapier = RapierContext['rapier']
type World = RapierContext['world']

/** A wheel: where it hangs on the body (in the body's frame: x across, y up, z ahead; from the body's middle), how big,
 *  and whether it steers and whether the engine turns it. */
export interface WheelSpec {
  x: number
  y: number
  z: number
  r: number
  steers: boolean
  drives: boolean
}

/** A vehicle as numbers: its body (a box, half its size each way), its weight, its wheels and springs, its engine. */
export interface VehicleSpec {
  /** kg */
  mass: number
  /** the body's box, half its size each way (x across, y up, z ahead) */
  half: [number, number, number]
  /** how far under the box's middle its weight sits (a low one never rolls over in a bend) */
  low: number
  /** how far ahead of the box's middle its weight sits (a tractor's engine is over its front wheels); none: 0 */
  fore?: number
  wheels: WheelSpec[]
  /** the springs: how long at rest (m), how stiff, how they damp going in and coming out, how far they travel */
  rest: number
  stiffness: number
  compression: number
  relaxation: number
  travel: number
  /** how the tyres hold the road: ahead (braking, pulling away) and across (in a bend) */
  grip: number
  side: number
  /** the engine's push at a standstill (N, all driven wheels together), fading to none at `top` (m/s); backwards `back` */
  engine: number
  top: number
  back: number
  /** the brakes (the most impulse a wheel takes off a step) and what holds it still with no foot on anything */
  brake: number
  drag: number
  /** the front wheels' most angle standing (radians) and at top speed, and how fast they turn (radians a second) */
  steer: number
  steerFast: number
  steerRate: number
}

/** What the driver asks: the wheel (−1 left … 1 right), the pedal (−1 back … 1 ahead), the handbrake; and what the
 *  ground asks: off the road it is `slow` (the grass holds it back to a share of its top speed). */
export interface DriveInput {
  steer: number
  pedal: number
  brake: boolean
  slow?: boolean
}

/** The share of its top speed a vehicle keeps on the grass. */
export const GRASS = 0.45

export interface Vehicle {
  body: RapierRigidBody
  /** one physics step of driving, before the world steps: `dt` is the world's own step */
  step: (input: DriveInput, dt: number) => void
  /** metres a second ahead (below 0: backing) */
  speed: () => number
  /** how many wheels stand on something */
  grounded: () => number
  /** each wheel now, for drawing it: how far down its spring holds it, its steering angle, how far it has turned */
  wheel: (i: number) => { drop: number; steer: number; turn: number }
  /** takes it out of the world */
  remove: () => void
}

const DOWN = { x: 0, y: -1, z: 0 }
const AXLE = { x: -1, y: 0, z: 0 }
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Puts a vehicle into the world at (x, y, z) (its box's middle), its nose turned `heading` round y (0: along +z). */
export function makeVehicle(ctx: { rapier: Rapier; world: World }, spec: VehicleSpec, at: { x: number; y: number; z: number; heading: number }): Vehicle {
  const { rapier, world } = ctx
  const half = at.heading / 2
  const body = world.createRigidBody(
    rapier.RigidBodyDesc.dynamic()
      .setTranslation(at.x, at.y, at.z)
      .setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) })
      .setCanSleep(false),
  )
  const fitted = fitVehicle(ctx, body, spec)
  return { ...fitted, remove: () => (fitted.remove(), world.removeRigidBody(body)) }
}

/** Makes a body of the world a vehicle: its box, its weight, its wheels and its engine (the scene's own body, so that it
 *  is drawn between two steps as every body is: src/drive/Driven.tsx). `remove` takes the wheels off; the body is the
 *  caller's. */
export function fitVehicle(ctx: { rapier: Rapier; world: World }, body: RapierRigidBody, spec: VehicleSpec): Vehicle {
  const { rapier, world } = ctx
  const [hx, hy, hz] = spec.half
  // its weight low in the box (a box's own inertia about its middle, the weight moved down)
  const inertia = { x: (spec.mass / 3) * (hy * hy + hz * hz), y: (spec.mass / 3) * (hx * hx + hz * hz), z: (spec.mass / 3) * (hx * hx + hy * hy) }
  const box = world.createCollider(
    rapier.ColliderDesc.cuboid(hx, hy, hz)
      .setMassProperties(spec.mass, { x: 0, y: -spec.low, z: spec.fore ?? 0 }, inertia, { x: 0, y: 0, z: 0, w: 1 })
      .setFriction(0.3),
    body,
  )
  const controller = world.createVehicleController(body)
  controller.indexUpAxis = 1
  controller.setIndexForwardAxis = 2
  spec.wheels.forEach((w, i) => {
    controller.addWheel({ x: w.x, y: w.y, z: w.z }, DOWN, AXLE, spec.rest, w.r)
    controller.setWheelSuspensionStiffness(i, spec.stiffness)
    controller.setWheelSuspensionCompression(i, spec.compression)
    controller.setWheelSuspensionRelaxation(i, spec.relaxation)
    controller.setWheelMaxSuspensionTravel(i, spec.travel)
    controller.setWheelFrictionSlip(i, spec.grip)
    controller.setWheelSideFrictionStiffness(i, spec.side)
  })
  const driven = spec.wheels.filter((w) => w.drives).length || 1
  let steer = 0
  /** metres a second along its nose (the controller's own reading carries the springs' work: 6 cm/s standing still) */
  const speed = () => {
    const q = body.rotation()
    const v = body.linvel()
    return v.x * 2 * (q.x * q.z + q.w * q.y) + v.y * 2 * (q.y * q.z - q.w * q.x) + v.z * (1 - 2 * (q.x * q.x + q.y * q.y))
  }

  return {
    body,
    step(input, dt) {
      const v = speed()
      const pedal = clamp(input.pedal, -1, 1)
      // the wheel turns at its own pace, and less far the faster it goes
      const most = spec.steer + (spec.steerFast - spec.steer) * clamp(Math.abs(v) / spec.top, 0, 1)
      const want = -clamp(input.steer, -1, 1) * most
      steer += clamp(want - steer, -spec.steerRate * dt, spec.steerRate * dt)
      // the pedal against the way it rolls is the brake; with it, the engine: full push standing, none at its top
      const against = Math.abs(v) > 0.5 && Math.sign(pedal) === -Math.sign(v)
      const limit = (pedal >= 0 ? spec.top : spec.back) * (input.slow ? GRASS : 1)
      const push = against || input.brake ? 0 : (pedal * spec.engine * clamp(1 - (Math.sign(pedal) * v) / limit, 0, 1)) / driven
      // (over what the grass lets it keep, the grass takes it off: a few times what rolling does)
      const grass = input.slow && Math.abs(v) > limit ? spec.drag * 3 : 0
      const hold = input.brake ? spec.brake : against ? spec.brake * Math.abs(pedal) : pedal === 0 ? Math.max(spec.drag, grass) : grass
      spec.wheels.forEach((w, i) => {
        controller.setWheelSteering(i, w.steers ? steer : 0)
        controller.setWheelEngineForce(i, w.drives ? push : 0)
        controller.setWheelBrake(i, hold)
      })
      controller.updateVehicle(dt)
    },
    speed,
    grounded: () => spec.wheels.reduce((n, _w, i) => n + (controller.wheelIsInContact(i) ? 1 : 0), 0),
    wheel: (i) => ({ drop: controller.wheelSuspensionLength(i) ?? spec.rest, steer: controller.wheelSteering(i) ?? 0, turn: controller.wheelRotation(i) ?? 0 }),
    remove() {
      world.removeVehicleController(controller)
      world.removeCollider(box, true)
    },
  }
}

/** The spike's box on four wheels: a small car's size and weight. */
export const BOX_CAR: VehicleSpec = {
  mass: 800,
  half: [0.8, 0.35, 1.7],
  low: 0.25,
  wheels: [-1, 1].flatMap((sx) => [1.14, -1.14].map((z) => ({ x: sx * 0.74, y: -0.1, z, r: 0.3, steers: z > 0, drives: true }))),
  rest: 0.3,
  stiffness: 30,
  compression: 4.4,
  relaxation: 5.3,
  travel: 0.25,
  grip: 2.2,
  side: 1,
  engine: 5200,
  top: 16,
  back: 5,
  brake: 30,
  drag: 4,
  steer: 0.55,
  steerFast: 0.16,
  steerRate: 2.4,
}
