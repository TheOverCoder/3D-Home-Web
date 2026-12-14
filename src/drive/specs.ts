import { CAR_SHAPE } from '../models/car'
import { BOX_CAR, type VehicleSpec } from './vehicle'

// The vehicles you drive, as numbers (./vehicle.ts): your car on the track.

const W = CAR_SHAPE.wheel

/** Your car: the spike's box with the car's own wheels, quicker (./vehicle.test.ts holds how it drives). */
export const CAR_SPEC: VehicleSpec = {
  ...BOX_CAR,
  half: [CAR_SHAPE.width / 2, 0.35, CAR_SHAPE.length / 2],
  wheels: [-1, 1].flatMap((sx) => [W.z, -W.z].map((z) => ({ x: sx * W.x, y: -0.1, z, r: W.r, steers: z > 0, drives: true }))),
  engine: 6400,
  top: 20,
}
