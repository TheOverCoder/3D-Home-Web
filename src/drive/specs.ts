import { tractorTop } from '../farm/data'
import { CAR_SHAPE } from '../models/car'
import { TRACTOR_SHAPE } from '../models/tractor'
import { BOX_CAR, type VehicleSpec } from './vehicle'

// The vehicles you drive, as numbers (./vehicle.ts): your car on the track, and the farm's tractor on a delivery.

const W = CAR_SHAPE.wheel

/** Your car: the spike's box with the car's own wheels, quicker (./vehicle.test.ts holds how it drives). */
export const CAR_SPEC: VehicleSpec = {
  ...BOX_CAR,
  half: [CAR_SHAPE.width / 2, 0.35, CAR_SHAPE.length / 2],
  wheels: [-1, 1].flatMap((sx) => [W.z, -W.z].map((z) => ({ x: sx * W.x, y: -0.1, z, r: W.r, steers: z > 0, drives: true }))),
  engine: 6400,
  top: 20,
}

/** The farm's tractor with its load, as the garage has made it (src/farm/data.ts, TRACTOR_DRIVE: `speed` steps of its
 *  engine): heavy, its big wheels behind and the engine over the small ones that steer, slow — and never rolling
 *  over, whatever it meets. */
export function tractorSpec(speed: number): VehicleSpec {
  const { rear, front } = TRACTOR_SHAPE
  return {
    ...BOX_CAR,
    mass: 1400,
    half: [0.72, 0.4, 1.82],
    low: 0.22,
    fore: 0.62,
    wheels: [
      ...[-1, 1].map((sx) => ({ x: sx * rear.x, y: 0.1, z: rear.z, r: rear.r, steers: false, drives: true })),
      // (the small wheels hang lower by what they are smaller, so it stands level)
      ...[-1, 1].map((sx) => ({ x: sx * front.x, y: 0.1 - (rear.r - front.r), z: front.z, r: front.r, steers: true, drives: false })),
    ],
    engine: 9000,
    top: tractorTop(speed),
    back: 4,
    steer: 0.6,
    steerFast: 0.3,
  }
}
