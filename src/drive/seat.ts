import { create } from 'zustand'
import type { DriveInput } from './vehicle'

// The driver's seat: who has the controls, the walking body or a vehicle. While you sit, src/scene/Player.tsx parks the
// walking body (out of the physics world, so nothing bumps into it), writes what the stick, the keys and the two buttons
// ask into `seat.input`, and holds the camera behind the vehicle; the vehicle (./Driven.tsx) reads the input once a
// physics step and writes where it is into `seat.pose` once a frame. Plain objects, read every frame without a render;
// `useSeat` is the one switch the interface draws from (the touch buttons, the top of the screen).

export const seat = {
  on: false,
  /** the vehicle now, as it is drawn this frame: its middle, the way its nose points (radians about y, 0 along +z),
   *  how far its nose is up (radians), metres a second ahead, and how upright it is (1 standing, 0 on its side) */
  pose: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, speed: 0, up: 1 },
  /** what the driver asks (./vehicle.ts, DriveInput), and the second button: put me back on the road */
  input: { steer: 0, pedal: 0, brake: false, reset: false },
  /** what the run asks (./run.ts, set by the track once a physics step): the vehicle held where it stands (before the
   *  start, after the finish), and the grass under it (it is slow off the road) */
  hold: false,
  slow: false,
  /** someone else's hands on the wheel: asked once a physics step instead of `input` (a ?debug page's scripted driver,
   *  ./driver.ts; null: yours) */
  auto: null as (() => DriveInput | null) | null,
  /** brings `pose` up to the frame being drawn (the vehicle sets it: ./Driven.tsx); whoever reads the pose in a frame
   *  asks first, so the camera never rides a frame behind */
  read: null as (() => void) | null,
  /** the chase camera: how far behind and how high, held sideways and upright */
  camera: { back: 6.2, up: 2.7, backTall: 8.4, upTall: 4.2 },
}

export const useSeat = create<{ on: boolean }>(() => ({ on: false }))

/** Takes the seat: the vehicle has the controls from the next frame. */
export function sit() {
  seat.on = true
  seat.input.steer = seat.input.pedal = 0
  seat.input.brake = seat.input.reset = false
  seat.hold = seat.slow = false
  seat.auto = null
  useSeat.setState({ on: true })
}

/** Leaves the seat: the walking body has them again (where it stands is the caller's: `playerState.moveTo`). */
export function stand() {
  seat.on = false
  useSeat.setState({ on: false })
}
