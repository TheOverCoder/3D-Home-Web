import { CORNER, CORNER_BENCHES, CORNER_SEATS, CORNER_SOLIDS } from '../../data/corner'
import { BROOK_AREA } from '../../data/lot'
import { BENCH_HALF, BRIDGE, FALL, HIDING_SPOTS, JETTY, LAMP_POST, PLAZA, POND, STREET, STROLL_BENCHES, STROLL_LAMPS, STROLL_POSTS, VIEWPOINT, onDeck, onWay, wet } from '../../data/stroll'
import type { Box, P, Site, Sort, World } from '../../life/rows'
import { STROLL_PEOPLE, STROLL_ROWS } from './rows'

// The street and the brook's park as the living world's brain knows them (src/life): where one may walk, what stands in
// the way, and the spots where something is done, all out of the map's own rows (src/data/stroll.ts). People keep to
// what is paved: the two sidewalks, the zebra crossing, the lane's near side, the park's paths, its square, the decks,
// and a few small bays beside them where one stands without being in the way. Everything else is hard to the brain (a
// box): the roadway, the grass, the water, so its ways never leave the paths and it needs no rule of its own for it.
// They come and go by the far end of the west sidewalk, north in the haze, where nobody can follow them. Pure.

/** How far north the west sidewalk is walked: there they are out of sight (the haze shows people about 40 m off, and
 *  the nearest a player stands is the street's north end, 45 m from it). */
export const FAR_NORTH = -36
/** The world's middle and how far it reaches: round all that is walked. */
const MID: P = [-36.6, 1.6]
const R = 45.5
const CELL = 0.25

/** How high a bench's seat is (the decoration's bench: its slats, src/models/decor.ts). */
export const BENCH_SEAT = 0.46

const JETTY_Z = (JETTY.z0 + JETTY.z1) / 2
/** The sidewalks' south end as it is walked, the east one's north end (north of it a treasure may be hidden on it), and
 *  the lane's strip: its near side, as far as the car park's first bays. */
const SOUTH = 37.6
const EAST_NORTH = 11.2
const LANE = { x1: -15.2, z0: 14, z1: 15.3 }

type Rect = { x0: number; x1: number; z0: number; z1: number }
const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1

/** Along a bench (to the sitter's left) and out of it (the way they look). */
const along = (b: { heading: number }): P => [Math.cos(b.heading), -Math.sin(b.heading)]
const forth = (b: { heading: number }): P => [Math.sin(b.heading), Math.cos(b.heading)]

/** Small bays beside a path: room to stand off the line others walk. */
const BAYS: readonly Rect[] = [
  // the pond's south shore, between the path and the water
  { x0: -46, x1: -44.4, z0: 37.15, z1: 37.8 },
  // by the meadow's path, towards the brook
  { x0: -52, x1: -51, z0: 26.3, z1: 27.7 },
  // under the two poplars by the street: off the sidewalk, which everyone comes and goes by
  { x0: -36.05, x1: STREET.west.x0, z0: 20.2, z1: 21.4 },
  { x0: -36.15, x1: STREET.west.x0, z0: 26.8, z1: 28 },
  // by the lamp posts at the pond's bench and at the bridge
  { x0: -38.4, x1: -37.75, z0: 34, z1: 35.2 },
  { x0: -44.6, x1: -43.55, z0: 23.1, z1: 24.1 },
]
/** All that is walked lies in here: what is outside is not asked further. */
export const REACH: Rect = { x0: BROOK_AREA.x0, x1: -15, z0: -37.5, z1: BROOK_AREA.z1 }

/** Whether a body's middle may be here: on what is paved (to its very edge where it ends in grass, a step short of a
 *  kerb and of a deck's edge), out of the water and off every place a treasure may hide. `corner`: the park's old
 *  corner (src/data/corner.ts) is as good as new, and its stones are walked too. */
export function walks(x: number, z: number, corner = false): boolean {
  if (!inRect(REACH, x, z) || !(paved(x, z) || (corner && stones(x, z)))) return false
  return !wet(x, z, 0.1) && !HIDING_SPOTS.some((h) => Math.hypot(x - h.x, z - h.z) < 0.7)
}
/** The corner's flagstones, the way in to them from the path's bend, and the step before each bench there. */
function stones(x: number, z: number): boolean {
  if (Math.hypot(x - CORNER.x, z - CORNER.z) <= CORNER.r) return true
  const [ux, uz] = [CORNER.x - WAY_IN[0], CORNER.z - WAY_IN[1]]
  const k = Math.min(1, Math.max(0, ((x - WAY_IN[0]) * ux + (z - WAY_IN[1]) * uz) / (ux * ux + uz * uz)))
  return Math.hypot(x - WAY_IN[0] - ux * k, z - WAY_IN[1] - uz * k) <= 0.5 || CORNER_BENCHES.some((b) => stepBefore(b, x, z))
}
const WAY_IN: P = [-39.4, 36.2]
const KERB = 0.05
function paved(x: number, z: number): boolean {
  const { east, west, road, crossing } = STREET
  if (x > road.x0 - KERB && x < road.x1 + KERB) return z >= crossing.z0 + KERB && z <= crossing.z1 - KERB
  // (the step before the street's bench is on its sidewalk)
  if (x >= east.x0 && x <= east.x1) return z >= EAST_NORTH && z <= SOUTH
  if (x > east.x1) return x <= LANE.x1 && z >= LANE.z0 && z <= LANE.z1
  if (x >= west.x0 && x <= west.x1) return z >= FAR_NORTH - 0.5 && z <= SOUTH
  if (z < BROOK_AREA.z0) return false
  if (onWay(x, z) || onDeck(x, z, -0.1) || BAYS.some((b) => inRect(b, x, z))) return true
  // the step before each bench
  return STROLL_BENCHES.some((b) => stepBefore(b, x, z))
}
function stepBefore(b: { x: number; z: number; heading: number }, x: number, z: number): boolean {
  const [dx, dz] = [x - b.x, z - b.z]
  const [a, f] = [along(b), forth(b)]
  const [side, out] = [dx * a[0] + dz * a[1], dx * f[0] + dz * f[1]]
  return Math.abs(side) <= BENCH_HALF.long + 0.05 && out >= -BENCH_HALF.deep && out <= 1
}

/** All that is not walked, as boxes, for any place whose ground is a few walked strips (`mid`, `r`: the world's middle and reach). The brain's ground is a grid of quarter metres (src/life/ground.ts, laid as here),
 *  and it keeps a body's middle out of every square that touches a box: so a square is hard only when neither it nor
 *  one beside it is walked, and where a middle may be is then exactly the squares that `walks` says. Joined into as few
 *  rectangles as comes easily (a run to the east, then down while the whole run goes on). */
export function hardGround(mid: Readonly<P>, r: number, walks: (x: number, z: number) => boolean): Box[] {
  const reach = r + 1
  const n = Math.ceil((2 * reach) / CELL)
  const [x0, z0] = [mid[0] - reach, mid[1] - reach]
  const open = new Uint8Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) open[j * n + i] = walks(x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL) ? 1 : 0
  /** 1: hard and in no box yet */
  const hard = new Uint8Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let near = false
      for (let b = Math.max(0, j - 1); b <= Math.min(n - 1, j + 1) && !near; b++) for (let a = Math.max(0, i - 1); a <= Math.min(n - 1, i + 1); a++) if (open[b * n + a]) near = true
      hard[j * n + i] = near ? 0 : 1
    }
  const out: Box[] = []
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      if (hard[j * n + i] !== 1) continue
      let w = 1
      while (i + w < n && hard[j * n + i + w] === 1) w++
      let h = 1
      const whole = (row: number) => {
        for (let k = 0; k < w; k++) if (hard[row * n + i + k] !== 1) return false
        return true
      }
      while (j + h < n && whole(j + h)) h++
      for (let a = 0; a < h; a++) hard.fill(2, (j + a) * n + i, (j + a) * n + i + w)
      out.push({ at: [x0 + (i + w / 2) * CELL, z0 + (j + h / 2) * CELL], half: [(w * CELL) / 2, (h * CELL) / 2], yaw: 0 })
    }
  return out
}

/** A spot where one stands: its sort, where the feet are, which way they look (as headings: 0 is south). */
type Stand = { id: string; sort: Sort; foot: P; yaw: number; many?: number }
const towards = (from: P, to: P) => Math.atan2(to[0] - from[0], to[1] - from[1])
const WEST = -Math.PI / 2
const EAST = Math.PI / 2
const NORTH = Math.PI
/** The sidewalks' walking lines. */
const EAST_WALK = (STREET.east.x0 + STREET.east.x1) / 2
const WEST_WALK = (STREET.west.x0 + STREET.west.x1) / 2

const VIEW: P = [VIEWPOINT.x, VIEWPOINT.z - 0.3]
const lamp = (k: number): P => [STROLL_LAMPS[k].x, STROLL_LAMPS[k].z]
const STANDS: readonly Stand[] = [
  // the far end of the street, in the haze: where everyone comes from and goes home to (two files, side by side)
  { id: 'road:kerb', sort: 'road', foot: [STREET.west.x1 - 0.2, FAR_NORTH], yaw: 0, many: 99 },
  { id: 'road:wall', sort: 'road', foot: [STREET.west.x0 + 0.15, FAR_NORTH], yaw: 0, many: 99 },
  // the water: the jetty's end, the bridge's rail (up the brook to the waterfall), before the waterfall, the pond's shore
  { id: 'water:jetty', sort: 'pond', foot: [JETTY.x0 + 0.9, JETTY_Z], yaw: WEST },
  { id: 'water:bridge', sort: 'pond', foot: [(BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.z0 + 0.3], yaw: NORTH },
  { id: 'water:falls', sort: 'pond', foot: VIEW, yaw: towards(VIEW, [FALL.x, FALL.z]) },
  { id: 'water:shore', sort: 'pond', foot: [-45.2, 37.5], yaw: towards([-45.2, 37.5], [POND.x, POND.z]) },
  // the square: room for two or three to stand and talk, off the lines that cross it
  { id: 'square', sort: 'square', foot: [PLAZA.x - 1.3, PLAZA.z - 1.1], yaw: 0, many: 3 },
  // the signpost, read from the square
  { id: 'sign', sort: 'board', foot: [-41.85, 14.75], yaw: WEST },
  // under a lamp post: on the near sidewalk, on the lane, by the square, by the pond's bench and at the bridge (none on
  // the far sidewalk: whoever stood there would be in the way of all who come and go)
  { id: 'lamp:east', sort: 'lamp', foot: [STREET.east.x1 - 0.2, lamp(2)[1] + 1], yaw: WEST, many: 2 },
  { id: 'lamp:lane', sort: 'lamp', foot: [lamp(5)[0], 14.55], yaw: NORTH, many: 2 },
  { id: 'lamp:square', sort: 'lamp', foot: [-38.5, 13.95], yaw: towards([-38.5, 13.95], [PLAZA.x, PLAZA.z]), many: 2 },
  { id: 'lamp:pond', sort: 'lamp', foot: [-38.1, 34.95], yaw: WEST },
  { id: 'lamp:bridge', sort: 'lamp', foot: [-44.08, 23.6], yaw: WEST },
  // where a run turns round: the sidewalks' ends and the lane's
  { id: 'turn:south-east', sort: 'fence', foot: [EAST_WALK, SOUTH - 0.7], yaw: NORTH },
  { id: 'turn:south-west', sort: 'fence', foot: [WEST_WALK, SOUTH - 0.7], yaw: NORTH },
  { id: 'turn:north', sort: 'arch', foot: [EAST_WALK - 0.1, EAST_NORTH + 0.7], yaw: 0 },
  { id: 'turn:lane', sort: 'arch', foot: [LANE.x1 - 0.7, (LANE.z0 + LANE.z1) / 2], yaw: WEST },
  // open paving for a few minutes of exercise
  { id: 'open:walk', sort: 'grass', foot: [STREET.east.x1 - 0.2, 31], yaw: WEST },
  { id: 'open:promenade', sort: 'grass', foot: [-37, PLAZA.z - 0.75], yaw: 0 },
  // flowers: the street's verge, the meadow's drift by the brook
  { id: 'flowers:verge', sort: 'flowers', foot: [STREET.east.x1 - 0.2, 27.5], yaw: EAST },
  { id: 'flowers:meadow', sort: 'flowers', foot: [-51.45, 27], yaw: towards([-51.45, 27], [-49.4, 25.2]) },
  // out of the rain: under the street's two poplars
  { id: 'tree:north', sort: 'tree', foot: [-35.7, 20.8], yaw: EAST },
  { id: 'tree:south', sort: 'tree', foot: [-35.75, 27.4], yaw: EAST },
]

/** The benches where two sit side by side as one (the couple), in their middle; on the others there are two seats. */
const FOR_TWO = ['meadow', 'south']

function sites(corner: boolean): Site[] {
  const out: Site[] = STANDS.map((s) => ({ id: s.id, sort: s.sort, thing: s.id.split(':')[0] === 'road' ? 'road' : s.id, foot: s.foot, yaw: s.yaw, at: s.foot, many: s.many ?? 1 }))
  for (const b of STROLL_BENCHES) {
    const [a, f] = [along(b), forth(b)]
    const seat = (id: string, sort: Sort, side: number): Site => ({
      id,
      sort,
      thing: `bench:${b.id}`,
      foot: [b.x + f[0] * 0.05 + a[0] * side, b.z + f[1] * 0.05 + a[1] * side],
      yaw: b.heading,
      at: [b.x, b.z],
      many: 1,
      seat: BENCH_SEAT,
    })
    if (FOR_TWO.includes(b.id)) out.push(seat(`bench:${b.id}`, 'rock', 0))
    else out.push(seat(`bench:${b.id}:a`, 'seat', 0.34), seat(`bench:${b.id}:b`, 'seat', -0.34))
  }
  if (corner) {
    // (the bench by the fence: two seats, and a sort of its own, that more people want; the one by the oak: a couple's)
    for (const q of CORNER_SEATS.filter((q) => q.id.startsWith('corner-0')))
      out.push({ id: `bench:${q.id}`, sort: 'table', thing: 'bench:corner-0', foot: [q.x, q.z], yaw: q.heading, at: [q.x, q.z], many: 1, seat: BENCH_SEAT })
    const oak = CORNER_BENCHES[1]
    const f = forth(oak)
    out.push({ id: 'bench:corner-1', sort: 'rock', thing: 'bench:corner-1', foot: [oak.x + f[0] * 0.05, oak.z + f[1] * 0.05], yaw: oak.heading, at: [oak.x, oak.z], many: 1, seat: BENCH_SEAT })
  }
  return out
}

/** What stands on the paving itself: the benches, and the posts (lamp posts, the signpost, a trunk) as small squares. */
function things(): Box[] {
  const benches = STROLL_BENCHES.map((b): Box => ({ at: [b.x, b.z], half: [BENCH_HALF.long, BENCH_HALF.deep], yaw: b.heading }))
  const posts = STROLL_POSTS.map((p): Box => ({ at: [p.x, p.z], half: [Math.max(p.r, LAMP_POST), Math.max(p.r, LAMP_POST)], yaw: 0 }))
  const corner = CORNER_SOLIDS.map((s): Box => ({ at: [s.x, s.z], half: [s.long, s.deep], yaw: s.heading }))
  return [...benches, ...posts, ...corner]
}

type Place = Pick<World, 'mid' | 'r' | 'boxes' | 'pond' | 'sites'>
const places: { old?: Place; new?: Place } = {}
/** The street and the park as a world of the brain's, its chances out of `n`; `corner`: the old corner is done, and its
 *  benches are for sitting on. The place itself is worked out once each way. */
export function strollWorld(n: number, corner = false): World {
  const place = (places[corner ? 'new' : 'old'] ??= { mid: MID, r: R, boxes: [...hardGround(MID, R, (x, z) => walks(x, z, corner)), ...things()], pond: null, sites: sites(corner) })
  return { n, ...place, people: STROLL_PEOPLE, rows: STROLL_ROWS }
}
