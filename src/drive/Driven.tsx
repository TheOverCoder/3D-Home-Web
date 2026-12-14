import { useEffect, useRef } from 'react'
import { RigidBody, useAfterPhysicsStep, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { Quaternion, Vector3, type Group } from 'three'
import { seat } from './seat'
import { fitVehicle, type DriveInput, type Vehicle, type VehicleSpec } from './vehicle'

// A vehicle in the scene: a body of the physics world (the scene's own, so it is drawn between two steps like every
// body) fitted with wheels and an engine (./vehicle.ts), told what the driver asks once a physics step, and where it is
// written to the seat once a frame for the camera and everything that asks where you are.

const PARKED: DriveInput = { steer: 0, pedal: 0, brake: true }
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
export function Driven({ spec, at, children, onVehicle }: { spec: VehicleSpec; at: DrivenAt; children?: React.ReactNode; onVehicle?: (v: Vehicle | null) => void }) {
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
  }, [rapier, world, spec, onVehicle])

  // once a physics step, never once a frame (./vehicle.test.ts: told once a frame it sags and crawls at a low frame
  // rate). After the step, not before it: the wheels are rays cast into the world as its last step left it, and a ray
  // cast before the first step that follows a change of map still finds the old map's colliders, which are gone (Rapier
  // stops there for good: every body is out of reach from then on). What it asks of the wheels is used by the next step.
  useAfterPhysicsStep((w) => {
    const v = vehicle.current
    if (!v) return
    if (seat.on && seat.input.reset) {
      // back on its wheels where it is, facing the way it faced, standing still
      const t = v.body.translation()
      const r = v.body.rotation()
      const yaw = Math.atan2(2 * (r.x * r.z + r.w * r.y), 1 - 2 * (r.x * r.x + r.y * r.y))
      v.body.setTranslation({ x: t.x, y, z: t.z }, true)
      v.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
      v.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      v.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      seat.input.reset = false
    }
    v.step(seat.on ? seat.input : PARKED, w.timestep)
    if (lab.log) lab.log.push([seat.on ? seat.input.pedal : 0, v.speed()])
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
