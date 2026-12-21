import { BRIDGE, JETTY, PLAZA, STREET, STROLL_BENCHES, VIEWPOINT, WAYS, type Spot } from '../data/stroll'
import type { PersonLook } from '../models/person'
import { scriptSeconds, stepScript, walker, type Step, type Walker } from './script'

// The people out walking on the street and in the brook's park: a couple going round the paths, someone on the bench by
// the pond who walks out onto the jetty now and then, a jogger doing laps of the sidewalks, a passer-by who comes up
// the street out of the haze and goes back into it, someone from down the street who sits a while on the square, and
// one who walks from the car park to the waterfall and back. Life only: they buy nothing, say nothing, are never
// saved, and none of them goes east of the car park's far end, so the buyers' line and the market's shoppers never
// meet them. Each is a row: a look (a roll of the people engine on dice of their own: `steadyLook`), a speed, and a
// movement script (src/farm/script.ts) that ends where it began, walked round and round. Pure: src/farm/strollPeople.ts
// draws them with the buyers' crowd.

export interface Stroller {
  id: string
  /** the dice their look is rolled on, and the traits fixed over the roll */
  seed: number
  over: Partial<PersonLook>
  /** metres a second */
  speed: number
  /** jogging: a runner's stride and arms */
  runs?: boolean
  /** where the round begins, and which way they face there */
  start: Spot
  heading: number
  /** the round: it ends at `start` */
  steps: Step[]
  /** the seconds into the round they are when the map opens (and where they stand where the game is tested) */
  from: number
}

const to = (p: Spot): Step => ({ to: { x: p.x, z: p.z } })
const NORTH = Math.PI
const WEST = -Math.PI / 2

const way = (id: string) => WAYS.find((w) => w.id === id)!.points
const BRIDGE_Z = (BRIDGE.z0 + BRIDGE.z1) / 2
const JETTY_Z = (JETTY.z0 + JETTY.z1) / 2

/** The round of the park: from the square down to the bridge, over it, and the long way back round the pond. */
const ROUND: readonly Spot[] = [...way('bridge-east'), { x: (BRIDGE.x0 + BRIDGE.x1) / 2, z: BRIDGE_Z }, ...way('bridge-west'), ...way('round').slice(1)]
/** Where on it the couple stop to look: the middle of the bridge (up at the waterfall), the pond's south shore. */
const LOOKS: Record<number, { wait: number; face: number }> = { 4: { wait: 8, face: NORTH }, 10: { wait: 6, face: NORTH } }

/** The round as one of the couple walks it, `off` metres to the side of the path's middle: a closed ring (the round
 *  ends where it begins, so its first point's neighbours are its second and its last but one); a positive `off` is
 *  the left-hand side as it is walked. */
function coupleRing(off: number): Spot[] {
  const ring = ROUND.slice(0, -1)
  const n = ring.length
  return ring.map((p, k) => {
    const a = ring[(k + n - 1) % n]
    const b = ring[(k + 1) % n]
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
    return { x: p.x + ((b.z - a.z) / len) * off, z: p.z - ((b.x - a.x) / len) * off }
  })
}
const ringLength = (ring: readonly Spot[]) => ring.reduce((sum, p, k) => sum + Math.hypot(ring[(k + 1) % ring.length].x - p.x, ring[(k + 1) % ring.length].z - p.z), 0)

/** The couple's round, one of them `off` metres to the side of the path's middle. */
function coupleRound(off: number): Step[] {
  const ring = coupleRing(off)
  return [...ring.slice(1), ring[0]].flatMap((p, k): Step[] => (LOOKS[k + 1] ? [to(p), { ...LOOKS[k + 1] }] : [to(p)]))
}
/** Their speeds: the one on the outside of the round's bends has further to go, so walks that much faster, and the
 *  two rounds take the same seconds (else they would drift apart, a few metres more every round). */
const coupleSpeed = (off: number) => ringLength(coupleRing(off)) / ringLength(coupleRing(0))

const bench = (id: string) => STROLL_BENCHES.find((b) => b.id === id)!
/** Where someone sits on a bench (their feet's place: a little forward of its middle), and where they stand before it. */
export const seatOf = (id: string): Spot & { heading: number } => {
  const b = bench(id)
  return { x: b.x + Math.sin(b.heading) * 0.05, z: b.z + Math.cos(b.heading) * 0.05, heading: b.heading }
}
const before = (id: string): Spot => {
  const b = bench(id)
  return { x: b.x + Math.sin(b.heading) * 0.6, z: b.z + Math.cos(b.heading) * 0.6 }
}
const sit = (id: string, seconds: number): Step[] => [to(before(id)), to(seatOf(id)), { wait: seconds, face: seatOf(id).heading, pose: 'sit' }, to(before(id))]

/** The sidewalks' walking lines, and the crossing's two ends on them. */
const EAST = (STREET.east.x0 + STREET.east.x1) / 2 - 0.2
const FAR_WEST = (STREET.west.x0 + STREET.west.x1) / 2
const CROSS_Z = (STREET.crossing.z0 + STREET.crossing.z1) / 2
const crossWest: Step[] = [to({ x: EAST, z: CROSS_Z + 0.4 }), to({ x: FAR_WEST, z: CROSS_Z - 0.4 })]
const crossEast: Step[] = [to({ x: FAR_WEST, z: CROSS_Z + 0.4 }), to({ x: EAST, z: CROSS_Z - 0.4 })]

/** The way from the crossing's park side to the bench before the waterfall, and back. */
const TO_FALLS: readonly Spot[] = [
  { x: STREET.west.x0, z: 15 },
  ...way('bridge-east'),
  { x: BRIDGE.x0, z: BRIDGE_Z },
  ...way('bridge-west').slice(1),
  way('falls')[1],
  { x: VIEWPOINT.x, z: VIEWPOINT.z + 0.5 },
]

export const STROLLERS: readonly Stroller[] = [
  {
    id: 'couple-a',
    seed: 7411,
    over: { sex: 'f', hat: true, basket: false, shirt: '#e9d9a6', trousers: '#5b6f8a' },
    speed: coupleSpeed(0.33),
    start: coupleRing(0.33)[0],
    heading: 0.5,
    steps: coupleRound(0.33),
    from: 22,
  },
  {
    id: 'couple-b',
    seed: 7423,
    over: { sex: 'm', hat: false, basket: false, shirt: '#4f7f6a', trousers: '#3a3f4a' },
    speed: coupleSpeed(-0.33),
    start: coupleRing(-0.33)[0],
    heading: 0.5,
    steps: coupleRound(-0.33),
    from: 22,
  },
  {
    // on the bench by the pond; out to the end of the jetty to look at the water, and back
    id: 'sitter',
    seed: 7451,
    over: { sex: 'f', hat: 'beanie', basket: false, seated: true, shirt: '#7a5fa8', trousers: '#3b4252' },
    speed: 0.95,
    start: before('pond'),
    heading: WEST,
    steps: [...sit('pond', 50), to({ x: -38.9, z: JETTY_Z }), to({ x: JETTY.x0 + 0.9, z: JETTY_Z }), { wait: 12, face: WEST }, to({ x: -38.9, z: JETTY_Z }), to(before('pond'))],
    from: 14,
  },
  {
    // laps of the sidewalks: down the east one, over the crossing, the west one to its ends, and back over
    id: 'jogger',
    seed: 7477,
    over: { sex: 'm', hat: 'cap', basket: false, shirt: '#e8552e', trousers: '#2b3140' },
    speed: 2.7,
    runs: true,
    start: { x: EAST, z: 36.6 },
    heading: NORTH,
    steps: [...crossWest, to({ x: FAR_WEST, z: 10.6 }), to({ x: FAR_WEST, z: 37 }), ...crossEast, to({ x: EAST, z: 10.6 }), to({ x: EAST, z: 36.6 })],
    from: 19,
  },
  {
    // up the street out of the haze, as far as the lane, and back into it
    id: 'passer',
    seed: 7489,
    over: { sex: 'm', hat: false, basket: true, shirt: '#3f6fb0', trousers: '#6a5a48' },
    speed: 1.2,
    start: { x: EAST + 0.15, z: 84 },
    heading: NORTH,
    steps: [to({ x: EAST + 0.15, z: 17.4 }), { wait: 5, face: -Math.PI / 2 - 0.4 }, to({ x: EAST + 0.15, z: 84 }), { wait: 16 }],
    from: 46,
  },
  {
    // from down the street on its far side, into the park to sit on the square a while
    id: 'visitor',
    seed: 7507,
    over: { sex: 'f', hat: false, basket: false, seated: true, shirt: '#d98a9c', trousers: '#4a5568' },
    speed: 1.1,
    start: { x: FAR_WEST, z: 86 },
    heading: NORTH,
    steps: [
      to({ x: FAR_WEST, z: 16.4 }),
      to({ x: STREET.west.x0 - 0.6, z: 15.2 }),
      to({ x: PLAZA.x + 1.2, z: PLAZA.z - 0.6 }),
      ...sit('plaza', 40),
      to({ x: STREET.west.x0 - 0.6, z: 15.2 }),
      to({ x: FAR_WEST, z: 16.4 }),
      to({ x: FAR_WEST, z: 86 }),
      { wait: 20 },
    ],
    from: 78,
  },
  {
    // from the car park along the lane, over the crossing, to the bench before the waterfall and back
    id: 'walker',
    seed: 7517,
    over: { sex: 'm', hat: true, basket: false, seated: true, shirt: '#f0efe8', trousers: '#5a6b48' },
    speed: 1.15,
    start: { x: -15.5, z: 14.5 },
    heading: WEST,
    steps: [
      to({ x: EAST, z: 14.6 }),
      to({ x: FAR_WEST, z: 15 }),
      ...TO_FALLS.map(to),
      ...sit('falls', 35),
      ...[...TO_FALLS].reverse().map(to),
      to({ x: FAR_WEST, z: 15 }),
      to({ x: EAST, z: 14.6 }),
      to({ x: -15.5, z: 14.5 }),
      { wait: 9, face: 0.3 },
    ],
    from: 6,
  },
]

/** A stroller's walker, `from` seconds into their round. */
export function strollerAt(s: Stroller, from = s.from): Walker {
  const w = walker(s.start.x, s.start.z, s.heading, s.steps)
  stepScript(w, from, s.speed)
  return w
}

/** Walks a stroller on for `dt` seconds; a round done begins again (whatever of `dt` the round's end did not use is
 *  let go: a frame's worth). */
export function strollOn(s: Stroller, w: Walker, dt: number) {
  if (!stepScript(w, dt, s.speed)) return
  w.at = 0
  w.waited = 0
}

/** The seconds a stroller's whole round takes. */
export const roundSeconds = (s: Stroller) => scriptSeconds(s.start.x, s.start.z, s.steps, s.speed)
