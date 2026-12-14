import { useCallback, useEffect, useRef, useState } from 'react'
import { RigidBody, useBeforePhysicsStep, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { Quaternion, Vector3, type Group } from 'three'
import { debugSet } from '../lib/debug'
import { playerState } from '../lib/playerState'
import { seat, sit, stand } from './seat'
import { BOX_CAR, fitVehicle, type DriveInput, type Vehicle, type VehicleSpec } from './vehicle'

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

  // once a physics step, never once a frame (./vehicle.test.ts: told once a frame it sags and crawls at a low frame rate)
  useBeforePhysicsStep((w) => {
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

/** For a ?debug page: every physics step's pedal and speed, while a test asks for them. */
const lab: { log: [number, number][] | null } = { log: null }

/** The spike's box on wheels, for a ?debug page: `__home.drive.box(x, z, heading)` puts one on the map you are on and
 *  seats you in it, `out()` gets you out beside it. Nothing of it is in the scene until then. */
export function DriveLab() {
  const [at, setAt] = useState<DrivenAt | null>(null)
  const vehicle = useRef<Vehicle | null>(null)
  const keep = useCallback((v: Vehicle | null) => void (vehicle.current = v), [])
  useEffect(() => {
    debugSet('drive', {
      seat,
      box: (x: number, z: number, heading = 0) => {
        setAt({ x, z, heading })
        sit()
      },
      out: () => {
        const p = seat.pose
        stand()
        setAt(null)
        // beside its left door
        playerState.moveTo = { x: p.x + Math.cos(p.yaw) * 1.8, y: 1.4, z: p.z - Math.sin(p.yaw) * 1.8 }
      },
      /** starts (and empties) the log of every physics step: [pedal, speed] */
      log: () => (lab.log = []),
      steps: () => lab.log ?? [],
      state: () => {
        const v = vehicle.current
        return { on: seat.on, pose: { ...seat.pose }, input: { ...seat.input }, grounded: v?.grounded() ?? 0, speed: v?.speed() ?? 0 }
      },
    })
  }, [])
  if (!at) return null
  const [hx, hy, hz] = BOX_CAR.half
  return (
    <Driven spec={BOX_CAR} at={at} onVehicle={keep}>
      <mesh castShadow>
        <boxGeometry args={[hx * 2, hy * 2, hz * 2]} />
        <meshStandardMaterial color="#d4402f" />
      </mesh>
      <mesh position={[0, hy + 0.25, -0.2]}>
        <boxGeometry args={[hx * 1.7, 0.5, hz * 1.0]} />
        <meshStandardMaterial color="#1d2a35" />
      </mesh>
    </Driven>
  )
}
