import { useEffect, useRef } from 'react'
import { RigidBody, useAfterPhysicsStep, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { Quaternion, Vector3, type Group } from 'three'
import { seat } from './seat'
import { fitVehicle, type DriveInput, type Vehicle, type VehicleSpec } from './vehicle'

// A vehicle in the scene: a body of the physics world (the scene's own, so it is drawn between two steps like every
// body) fitted with wheels and an engine (./vehicle.ts), told what the driver asks once a physics step, and where it is
// written to the seat once a frame for the camera and everything that asks where you are.

const PARKED: DriveInput = { steer: 0, pedal: 0, brake: true }
/** What the driver asks this step, with what the ground asks (one object, written every step). */
const asked: DriveInput = { steer: 0, pedal: 0, brake: false, slow: false }
const q = new Quaternion()
const nose = new Vector3()
const UPRIGHT = new Vector3(0, 1, 0)

export interface DrivenAt {
  x: number
  z: number
  /** the way its nose points: radians about y, 0 along +z */
  heading: number
}

/** A vehicle of `spec` standing at `at`; while you sit (./seat.ts) it is yours to drive. `children` is how it looks, in
 *  its body's frame (the box's middle at the origin, its nose along +z); `onVehicle` is given the vehicle
 *  once it is fitted (null as it goes). */
export function Driven({
  spec,
  at,
  children,
  onVehicle,
  onStep,
  backAt,
}: {
  spec: VehicleSpec
  at: DrivenAt
  children?: React.ReactNode
  onVehicle?: (v: Vehicle | null) => void
  /** once a physics step, after the vehicle was told what the driver asks */
  onStep?: (v: Vehicle) => void
  /** where the second button puts it back on the road (none: where it is, on its wheels) */
  backAt?: () => DrivenAt | null
}) {
  const body = useRef<RapierRigidBody>(null)
  const drawn = useRef<Group>(null)
  const vehicle = useRef<Vehicle | null>(null)
  const { rapier, world } = useRapier()
  // its box's middle as it stands on its wheels: a little over where the springs settle, so it drops a few centimetres
  const y = spec.half[1] + 0.32

  useEffect(() => {
    const b = body.current
    if (!b) return
    const v = fitVehicle({ rapier, world }, b, spec)
    vehicle.current = v
    onVehicle?.(v)
    return () => {
      vehicle.current = null
      onVehicle?.(null)
      v.remove()
    }
  }, [rapier, world, spec, onVehicle, y])

  // once a physics step, never once a frame (./vehicle.test.ts: told once a frame it sags and crawls at a low frame
  // rate). After the step, not before it: the wheels are rays cast into the world as its last step left it, so on the
  // first frame of a map they meet that map's ground and never what stood there before. What it asks of the wheels is
  // used by the next step. (The physics stopping for good at a change of map was another thing: `WORLD_ANCHORS`,
  // src/data/maps.ts.)
  useAfterPhysicsStep((w) => {
    const v = vehicle.current
    if (!v) return
    if (seat.on && seat.input.reset) {
      // back on its wheels, standing still: on the road where the run says, or where it is, facing the way it faced
      const back = backAt?.()
      const t = v.body.translation()
      const r = v.body.rotation()
      const yaw = back ? back.heading : Math.atan2(2 * (r.x * r.z + r.w * r.y), 1 - 2 * (r.x * r.x + r.y * r.y))
      v.body.setTranslation({ x: back ? back.x : t.x, y, z: back ? back.z : t.z }, true)
      v.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
      v.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      v.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      seat.input.reset = false
    }
    const driving = seat.on && !seat.hold
    if (driving) {
      const hands = seat.auto?.() ?? seat.input
      asked.steer = hands.steer
      asked.pedal = hands.pedal
      asked.brake = hands.brake
      asked.slow = seat.slow
    }
    v.step(driving ? asked : PARKED, w.timestep)
    if (lab.log) lab.log.push([driving ? seat.input.pedal : 0, v.speed()])
    onStep?.(v)
  })

  // where it is drawn this frame (the scene's body, between two steps), for whoever asks: the camera and the player,
  // both after the physics step
  useEffect(() => {
    const read = () => {
      const g = drawn.current
      const v = vehicle.current
      if (!g || !v) return
      g.getWorldPosition(nose)
      seat.pose.x = nose.x
      seat.pose.y = nose.y
      seat.pose.z = nose.z
      g.getWorldQuaternion(q)
      seat.pose.up = UPRIGHT.set(0, 1, 0).applyQuaternion(q).y
      nose.set(0, 0, 1).applyQuaternion(q)
      seat.pose.yaw = Math.atan2(nose.x, nose.z)
      seat.pose.pitch = Math.asin(Math.max(-1, Math.min(1, nose.y)))
      seat.pose.speed = v.speed()
    }
    seat.read = read
    return () => {
      if (seat.read === read) seat.read = null
    }
  }, [])

  return (
    <RigidBody ref={body} type="dynamic" colliders={false} canSleep={false} position={[at.x, y, at.z]} rotation={[0, at.heading, 0]}>
      <group ref={drawn}>{children}</group>
    </RigidBody>
  )
}

/** For a ?debug page: every physics step's pedal and speed, while a test asks for them (`__home.drive.log()` starts
 *  and empties it, `steps()` reads it: ./Track.tsx). */
export const lab: { log: [number, number][] | null } = { log: null }
