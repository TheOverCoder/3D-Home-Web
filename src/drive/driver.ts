import { CIRCUIT } from './circuit'
import { along, nearest } from './path'
import type { DriveInput } from './vehicle'

// A scripted driver: it follows the road's middle, a point a little ahead of it, and lifts for a bend its speed cannot
// hold. Nobody plays against it; it measures the track (./driver.test.ts): the lap a careful driver makes sets the
// race's medal times and the time a delivery's tip is counted from (src/farm/special.ts), so that a change to a
// vehicle or to the road shows up there as a number.

const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** How far from a thing on the road the scripted driver keeps its own middle (a bale's half, the tractor's, and room). */
const CLEAR = 2.4

/** How far to the right of the road's middle the driver aims at `s` along the loop, to pass the things standing on it
 *  (`round`: each how far along and how far to the right): the free side of the nearest, eased in before it and out
 *  after. */
function passing(s: number, round: readonly { s: number; off: number }[]) {
  let most = 0
  let side = 0
  for (const b of round) {
    let d = (b.s - s) % CIRCUIT.length
    if (d > CIRCUIT.length / 2) d -= CIRCUIT.length
    if (d < -CIRCUIT.length / 2) d += CIRCUIT.length
    const w = d > 8 ? (22 - d) / 14 : d < -4 ? (d + 8) / 4 : 1
    if (w <= most) continue
    most = w
    side = b.off > 0 ? Math.min(0, b.off - CLEAR) : Math.max(0, b.off + CLEAR)
  }
  return side * Math.max(0, most)
}

/** What the scripted driver asks of a vehicle at (x, z), its nose along `heading`, at `speed` m/s; `hold` is the most
 *  sideways pull it trusts its tyres with in a bend (m/s²); `round`: what stands on the road, to drive round. */
export function scripted(at: { x: number; z: number; heading: number; speed: number }, hold = 13, round: readonly { s: number; off: number }[] = []): DriveInput {
  const here = nearest(CIRCUIT, at.x, at.z)
  const ahead = here.s + 4 + Math.max(0, at.speed) * 0.5
  const mid = along(CIRCUIT, ahead)
  const off = round.length ? passing(ahead, round) : 0
  // (the right of a way along `heading` is (−cos, sin))
  const aim = { x: mid.x - Math.cos(mid.heading) * off, z: mid.z + Math.sin(mid.heading) * off }
  const err = turn(Math.atan2(aim.x - at.x, aim.z - at.z) - at.heading)
  // (a heading grows turning left; the wheel's right is above 0)
  const steer = Math.max(-1, Math.min(1, -err * 2.2))
  // the tightest of the road over the next stretch: how fast it may be taken
  let most = Infinity
  for (let d = 4; d <= 34; d += 6) {
    const a = along(CIRCUIT, here.s + d)
    const b = along(CIRCUIT, here.s + d + 6)
    const bend = Math.abs(turn(b.heading - a.heading))
    if (bend > 1e-4) most = Math.min(most, Math.sqrt((hold * 6) / bend))
  }
  return { steer, pedal: at.speed > most + 0.5 ? -1 : at.speed > most ? 0 : 1, brake: false }
}
