import { dice } from '../../lib/dice'
import { ground } from '../../life/ground'
import type { Box, Life, P, Person, Site, Sort, World } from '../../life/rows'
import { outLife } from '../life/rows'
import { hardGround } from '../life/world'
import { DAY_ROWS } from './dayRows'

// The farm as a world of the living world's brain (src/life), for the neighbours' visits: made out of a plain picture
// of the farm (`FarmPlan`: rectangles and points, src/farm/people/day.ts takes it off the layout), so that the worker
// which writes their days carries none of the farm's tables. The ground is what is free on the land you own, the lane
// from its west end, and the gate between them; a place to do something stands at each bed, pen, bench and planter
// that can be reached from the lane. Each who comes has one window of a few farm hours inside the hours they keep, by
// the day's own dice, never more of them at once than the plan allows. Pure.

export interface Rect {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}
/** The farm as the neighbours' days need it. */
export interface FarmPlan {
  /** the land that is yours */
  land: readonly Rect[]
  /** what stands on it and is not walked through: pens, buildings, beds, solid decoration, what never moves */
  solid: readonly Rect[]
  /** the built beds (among `solid`) */
  beds: readonly Rect[]
  /** the animals' pens (among `solid`), each with the ground before its way in (`far`: one stands at another side) */
  pens: readonly { id: string; pen: Rect; door: Rect; far?: true }[]
  /** benches and planters: their middle, which way their front looks, half their size along and across */
  benches: readonly Piece[]
  planters: readonly Piece[]
  /** the gate's gap in the south fence: its middle, half its width, the fence's z */
  gate: { x: number; half: number; z: number }
  /** the lane as it is walked: from its west end to past the gate, along this z */
  lane: { x0: number; x1: number; z: number }
  /** where the buyers stand in line: never crossed */
  line: Rect
  /** the mailbox's post */
  board: { x: number; z: number }
  /** who may come, with the hours they keep (farm hours, `close` past `open`) */
  who: readonly Comer[]
  /** how many of them at once */
  atOnce: number
}
export interface Piece {
  x: number
  z: number
  yaw: number
  hx: number
  hz: number
}
export interface Comer {
  id: string
  /** Hebrew: what they are */
  name: string
  open: number
  close: number
  kid?: true
  she?: true
}

/** A visit: so many farm hours from the lane's end and back to it (three to four minutes), and how long before their
 *  hours end it must be over. */
export const VISIT_HOURS = 3.6
const HOME_BY = 1
/** How far a body's middle keeps from what stands, from the land's edge, and how wide the walked strips are. */
const OFF = 0.22
const EDGE = 0.45
const STRIP = 0.45
/** How far from a pen's fence one stands to reach over it. */
const OUT = 0.45
/** A seat's height (the decoration's bench: its slats), and how far from the bench's middle the two sit. */
const SEAT = 0.46
const SEATS = 0.34

const inside = (r: Rect, x: number, z: number, by = 0) => x > r.minX - by && x < r.maxX + by && z > r.minZ - by && z < r.maxZ + by

/** Whether a body's middle may be here. */
export function walksOn(f: FarmPlan): (x: number, z: number) => boolean {
  const owned = (x: number, z: number) => f.land.some((r) => inside(r, x, z))
  return (x, z) => {
    if (inside(f.line, x, z)) return false
    // the lane, and from it through the gate (and up to the mailbox)
    if (Math.abs(z - f.lane.z) <= STRIP && x >= f.lane.x0 && x <= f.lane.x1) return true
    if (Math.abs(x - f.gate.x) <= Math.min(STRIP, f.gate.half - 0.15) && z >= f.gate.z - 1 && z <= f.lane.z) return true
    if (Math.abs(x - f.board.x) <= 0.3 && z >= f.board.z + 0.6 && z <= f.lane.z) return true
    // the land: a step in from its edge all round, off everything that stands
    if (!owned(x - EDGE, z - EDGE) || !owned(x + EDGE, z - EDGE) || !owned(x - EDGE, z + EDGE) || !owned(x + EDGE, z + EDGE)) return false
    return !f.solid.some((r) => inside(r, x, z, OFF))
  }
}

const middle = (r: Rect): P => [(r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2]
const towards = (from: P, to: P) => Math.atan2(to[0] - from[0], to[1] - from[1])

/** The places where something is done, before any is tried for a way to it. */
function sitesOf(f: FarmPlan, walks: (x: number, z: number) => boolean): Site[] {
  const stand = (id: string, sort: Sort, foot: P, yaw: number, many = 1): Site => ({ id, sort, thing: id, foot, yaw, at: foot, many })
  const out: Site[] = [stand('road', 'road', [f.lane.x0 + 0.4, f.lane.z], Math.PI / 2, 9)]
  // a bed: beside it, on the first of its sides that is free; the six nearest the gate
  const gate: P = [f.gate.x, f.gate.z]
  const far = (r: Rect) => Math.hypot(middle(r)[0] - gate[0], middle(r)[1] - gate[1])
  const beds = f.beds
    .map((r, k) => ({ r, k }))
    .sort((a, b) => far(a.r) - far(b.r))
    .slice(0, 6)
  for (const { r, k } of beds) {
    const [x, z] = middle(r)
    const sides: P[] = [[x, r.maxZ + 0.5], [x, r.minZ - 0.5], [r.minX - 0.5, z], [r.maxX + 0.5, z]] // prettier-ignore
    const foot = sides.find((p) => walks(...p))
    if (foot) out.push(stand(`bed:${k}`, 'bed', foot, towards(foot, [x, z])))
  }
  // a pen: outside the side its way in is on, looking over the fence
  for (const p of f.pens) {
    const [x, z] = middle(p.door)
    const sides: [number, P, P][] = [
      [p.pen.minX - p.door.minX, [p.pen.minX - OUT, z], [p.pen.minX, z]],
      [p.door.maxX - p.pen.maxX, [p.pen.maxX + OUT, z], [p.pen.maxX, z]],
      [p.pen.minZ - p.door.minZ, [x, p.pen.minZ - OUT], [x, p.pen.minZ]],
      [p.door.maxZ - p.pen.maxZ, [x, p.pen.maxZ + OUT], [x, p.pen.maxZ]],
    ]
    // the side its way in is on; `far`: any other, at the pen's middle (the one across from it first)
    const [mx, mz] = middle(p.pen)
    const byDoor = sides.toSorted((a, b) => b[0] - a[0])
    const open: [P, P][] = p.far
      ? byDoor.toReversed().slice(0, 3).map(([, foot, fence]): [P, P] => (foot[0] === x ? [[mx, foot[1]], [mx, fence[1]]] : [[foot[0], mz], [fence[0], mz]])) // prettier-ignore
      : [[byDoor[0][1], byDoor[0][2]]]
    const at = open.find(([foot]) => walks(...foot))
    if (at) out.push(stand(`pen:${p.id}`, 'animals', at[0], towards(...at)))
  }
  // a bench: two seats, stepped up to from the front
  f.benches.forEach((b, k) => {
    const [fx, fz] = [Math.sin(b.yaw), Math.cos(b.yaw)]
    if (!walks(b.x + fx * (b.hz + 0.45), b.z + fz * (b.hz + 0.45))) return
    for (const [name, side] of [
      ['a', SEATS],
      ['b', -SEATS],
    ] as const)
      // prettier-ignore
      out.push({ id: `bench:${k}:${name}`, sort: 'seat', thing: `bench:${k}`, foot: [b.x + fx * 0.05 + fz * side, b.z + fz * 0.05 - fx * side], yaw: b.yaw, at: [b.x, b.z], many: 1, seat: SEAT })
  })
  // a planter: before either long side
  f.planters.forEach((b, k) => {
    const [fx, fz] = [Math.sin(b.yaw), Math.cos(b.yaw)]
    const foot = ([1, -1] as const).map((s): P => [b.x + fx * s * (b.hz + 0.5), b.z + fz * s * (b.hz + 0.5)]).find((p) => walks(...p))
    if (foot) out.push(stand(`planter:${k}`, 'pots', foot, towards(foot, [b.x, b.z])))
  })
  // the mailbox, from the lane; and a look about just inside the gate
  out.push(stand('mailbox', 'board', [f.board.x, f.board.z + 0.75], Math.PI))
  const yard: P = [f.gate.x, f.gate.z - 2.2]
  if (walks(...yard)) out.push(stand('yard', 'grass', yard, Math.PI))
  return out
}

/** A bench is a thing one sits on: its box, turned as it stands (the ground round it is already hard). */
const benchBox = (b: Piece): Box => ({ at: [b.x, b.z], half: [b.hx, b.hz], yaw: b.yaw })

type Place = Pick<World, 'mid' | 'r' | 'boxes' | 'pond' | 'sites'> & { comes: boolean }
/** The place itself: the ground, and every site a way leads to from the lane's end. `comes`: there is something to
 *  come for inside the gate (else nobody does). */
export function farmPlace(f: FarmPlan): Place {
  const walks = walksOn(f)
  const all = [...f.land, { minX: f.lane.x0, maxX: f.lane.x1, minZ: f.lane.z - 1, maxZ: f.lane.z + 1 }]
  const [x0, x1, z0, z1] = [Math.min(...all.map((r) => r.minX)), Math.max(...all.map((r) => r.maxX)), Math.min(...all.map((r) => r.minZ)), Math.max(...all.map((r) => r.maxZ))]
  const mid: P = [(x0 + x1) / 2, (z0 + z1) / 2]
  const r = Math.hypot(x1 - x0, z1 - z0) / 2 + 1
  const bare = { mid, r, boxes: [...hardGround(mid, r, walks), ...f.benches.map(benchBox)], pond: null }
  const land = ground(bare)
  const found = sitesOf(f, walks)
  const home = found[0].foot
  const reached = found.filter((s, k) => k === 0 || ((s.seat !== undefined ? true : land.free(s.foot) && land.clear(s.foot)) && !!land.way(home, s.foot)))
  return { ...bare, sites: reached, comes: reached.some((s) => s.id !== 'road' && s.id !== 'mailbox') }
}

/** When each comes on day `n`: a window inside their hours, by the day's dice, at most `atOnce` at a time; who finds no
 *  room that day does not come. */
export function visitTimes(f: Pick<FarmPlan, 'who' | 'atOnce'>, n: number): { id: string; from: number; to: number }[] {
  const d = dice(n).of('visits')
  const out: { id: string; from: number; to: number }[] = []
  // (in an order of the day's own, so that it is not always the same one who is left out)
  const order = f.who.map((w) => ({ w, at: d.of(w.id)() })).sort((a, b) => a.at - b.at)
  for (const { w } of order) {
    const last = w.close - HOME_BY - VISIT_HOURS
    if (last < w.open) continue
    const steps = Math.floor((last - w.open) * 2) + 1
    const first = Math.min(steps - 1, Math.floor(d.of(w.id).of('hour')() * steps))
    for (let k = 0; k < steps; k++) {
      const from = w.open + ((first + k) % steps) / 2
      const to = from + VISIT_HOURS
      // (how many are here at some moment of it: counted at each one's beginning inside it, and at its own)
      const marks = [from, ...out.map((o) => o.from).filter((t) => t > from && t < to)]
      if (marks.every((t) => out.filter((o) => o.from <= t && o.to > t).length < f.atOnce)) {
        out.push({ id: w.id, from, to })
        break
      }
    }
  }
  return out
}

const places = new Map<FarmPlan, Place>()
/** The farm as a world of the brain's on day `n`: who comes that day and when. */
export const farmWorld =
  (f: FarmPlan) =>
  (n: number): World => {
    let place = places.get(f)
    if (!place) places.set(f, (place = farmPlace(f)))
    const times = place.comes ? visitTimes(f, n) : []
    const lives: Life[] = times.map((t) => outLife(t.id, 'ביקור בחווה', [t.from, t.to]))
    const people: Person[] = times.map((t) => {
      const w = f.who.find((q) => q.id === t.id)!
      return {
        id: w.id,
        name: w.name,
        life: w.id,
        traits: [],
        home: 'road',
        likes: [],
        friends: {},
        walk: w.kid ? 1.0 : 1.15,
        ...(w.kid ? { kid: true as const } : {}),
        ...(w.she ? { she: true as const } : {}),
      }
    })
    return { n, mid: place.mid, r: place.r, boxes: place.boxes, pond: place.pond, sites: place.sites, people, rows: { ...DAY_ROWS, lives } }
  }
