import { surprise } from '../base/engine'
import type { Values } from '../base/rows'
import type { Mark } from '../base/thing'
import { ROOMS, type RoomId } from '../furniture/groups'
import { laid, room, type Fit } from '../furniture/room'
import type { Item, Spot } from '../place/engine'
import { ground } from '../../../src/life/ground'
import { areaTag, type AreaTagId } from '../../../src/life/areas'
import type { Box, P } from '../../../src/life/rows'
import { hallOf } from './out'
import { indoors, LIVED, type Piece, type Want } from './sites'

// A home's room as part of the place's own ground (update-v1/behaviour/E-rooms.md). It stands inside its house's box, made
// to that measure, turned so that its door is the house's door; the house's box gives way to it, its walls and pieces
// are boxes, its marks are wishes for spots as any thing's. So a way home goes on through the door to the sofa, by the
// same ways and under the same judge. A house too small for a room, or whose door is not in its front, stays as it was.

/** a room's wall and floor, as furniture/room.ts builds them */
export const [T, FY] = [0.12, 0.1]
/** what is stepped over and walked under, over the room's floor (as of-place.ts) */
const [LOW, HIGH] = [0.25, 1.7]
/** how far outside the floor's two open edges the unseen walls stand: the room keeps a way free up to the edge itself */
const OUT = 0.3
/** half the body a room is kept open for: the ground's own, and the slack of its coarser squares */
const BODY = 0.3
/** the least floor a room is made on, and how far inside the house's box it keeps */
const LEAST: P = [3.0, 2.7]
const IN = 0.05
/** from a door's middle to its wall's end, at least */
const END = 0.64
/** Which room a house may have, the first that its measure allows (`ROOMS`, a little under their least) and that is open. */
const KINDS = ['living', 'cabin', 'farm', 'kitchen', 'study', 'hall'] as const
/** One house of a place may have a room of another kind, where its measure allows: a bar or a party's room instead of a
 *  living room, a bathroom, or a bedroom. Two places in three have such a house; which house and which kind go by the place's number.
 *  Off: no house has one. */
const VENUES = true
const OTHER: readonly RoomId[] = ['bar', 'party', 'bathroom', 'bedroom']
/** The house of a place whose room is tried as another kind first, and the kind; none: this place has no such house.
 *  `houses`: the names of those that are lived in, in the place's order. */
export function otherOf(n: number, houses: readonly string[]): { house: string; kind: RoomId } | null {
  const k = Math.abs(n) % 6
  return VENUES && houses.length && k < OTHER.length ? { house: houses[Math.abs(n) % houses.length], kind: OTHER[k] } : null
}
/** Is it a house that somebody may live in, as large as it was made? */
export const livedIn = (i: Item, s: Spot) => i.what === 'house' && LIVED.has(i.recipe.values.kind as string) && (s.scale ?? 1) === 1

export type RoomIn = {
  /** its house's name in the world (`house3.0`), and the home's spot */
  house: string
  home: string
  kind: string
  /** what the room is for (`ROOMS`, src/life/areas.ts): the words go with it into the world, for the rule on who does what there */
  tags: readonly AreaTagId[]
  /** where its middle is and how it is turned about y: its own +z is the house's back */
  at: P
  yaw: number
  /** half its floor */
  half: P
  /** the middle of its doorway, and the way out of it */
  door: P
  /** where its television's screen is, and how high (none: it has none) */
  tv?: [x: number, y: number, z: number]
  /** the floor behind its folding screen (../furniture/folding.ts), and which way that opens */
  fold?: { at: P; yaw: number }
  /** the pieces one stands at (a sink, a stove, a counter), by where one stands: how high its edge is and how far before the
   *  feet (metres), for the mover (`before`) */
  edges: { at: P; rim: number; front: number }[]
  /** what it is made again from, for whoever draws it (`furnish(values, seed, undefined, ask)`) */
  values: Values
  seed: number
  ask: Fit
}
export type Fitted = { room: RoomIn; boxes: Box[]; wants: Want[] }
type Rect = [x0: number, x1: number, z0: number, z1: number]
/** A rect without another: at most four. */
const minus = ([x0, x1, z0, z1]: Rect, [a0, a1, b0, b1]: Rect): Rect[] => {
  if (a0 >= x1 || a1 <= x0 || b0 >= z1 || b1 <= z0) return [[x0, x1, z0, z1]]
  const out: Rect[] = [
    [x0, Math.min(x1, a0), z0, z1],
    [Math.max(x0, a1), x1, z0, z1],
    [Math.max(x0, a0), Math.min(x1, a1), z0, Math.min(z1, b0)],
    [Math.max(x0, a0), Math.min(x1, a1), Math.max(z0, b1), z1],
  ]
  return out.filter((r) => r[1] - r[0] > 0.02 && r[3] - r[2] > 0.02)
}
const turn = (x: number, z: number, yaw: number): P => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)]
const plus = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]]
/** the ground's step (src/life/ground.ts) */
/** room to lie before a screen: half its width, and its length away from the screen */
const LIE = [0.35, 1.9]
const CELL = 0.25

/** The room of one house where it stands, or none. `grid`: the place's middle and reach, so that the room is tried on the
 *  very squares the place's ground will have. `seed`: the place's. `other`: a kind that is tried before the usual ones. */
export function roomFor(i: Item, s: Spot, id: string, seed: number, grid: { mid: P; r: number }, other?: RoomId): Fitted | null {
  if (!livedIn(i, s)) return null
  const k = (i.thing.marks ?? []).findIndex((m) => m.kind === 'door' && m.at[1] < 0.6)
  const door = i.thing.marks?.[k]
  // (a door that looks another way than the front, or says nothing of its leaf)
  if (!door?.leaf || Math.abs(Math.sin((door.turn ?? 0) / 2)) > 0.1) return null
  const solids = (i.thing.solids ?? [])
    .filter((q) => q.at[1] - q.half[1] < HIGH && q.at[1] + q.half[1] > 0.08)
    .map((q): Rect => [q.at[0] - q.half[0], q.at[0] + q.half[0], q.at[2] - q.half[2], q.at[2] + q.half[2]])
  const leaf = door.at[2] - door.leaf.deep
  const [dx, dw] = [door.at[0], 0.44]
  // the box the door is in: the largest that holds it
  const main = solids.filter((q) => q[0] < dx - dw && q[1] > dx + dw && q[3] > leaf - 0.6 && q[2] < leaf - 1).toSorted((a, b) => (b[1] - b[0]) * (b[3] - b[2]) - (a[1] - a[0]) * (a[3] - a[2]))[0]
  if (!main) return null
  // the room's front (its door wall's outer face) on the leaf, or on the box's front where that is further in
  const front = Math.min(main[3], leaf + T / 2)
  // (in the house's own metres the room's whole right wall is at the low x, its open left edge at the high one)
  const [lo, hi] = [main[0] + IN + T, main[1] - IN - OUT - T]
  // (three homes in five are a living room first, the others a cabin or a farm kitchen: a stove, a table, a bed)
  const turnOf = Math.abs(Math.round(s.at[0] * 7 + s.at[1] * 13) + seed) % 5
  const usual = turnOf < 3 ? KINDS : [...KINDS.slice(turnOf - 2, turnOf), ...KINDS.filter((_, e) => e < turnOf - 2 || e >= turnOf)]
  const kinds: readonly RoomId[] = other ? [other, ...usual] : usual
  for (const [n, kind] of kinds.entries()) {
    const size = ROOMS.find((r) => r.id === kind)!
    const w = Math.min(size.w[1], hi - lo)
    const d = Math.min(size.d[1], front - main[2] - IN - 2 * T - OUT)
    if (w < Math.max(LEAST[0], size.w[0] - 0.4) || d < Math.max(LEAST[1], size.d[0] - 0.4)) continue
    // as near the box's middle as leaves the door in the wall
    const x0 = Math.max(lo, dx + END - w, Math.min(hi - w, dx - END, (main[0] + main[1]) / 2 - w / 2))
    if (x0 + w > hi + 1e-6 || dx - x0 < END - 1e-6 || x0 + w - dx < END - 1e-6) continue
    const [hx, hz] = [w / 2, d / 2]
    const [ox, oz] = [x0 + hx, front - T - hz]
    const ask: Fit = { fit: [w, d], door: ox - dx, body: BODY, home: true, apart: true, ...(kind === 'living' && { must: 'television' }) }
    const made = surprise(room, seed * 31 + n + Math.round(s.at[0] * 7 + s.at[1] * 13))
    const values = room.settle!({ ...made.values, room: kind, shape: 'plain', entry: 'back', season: 'none' })
    const R = laid(values, made.seed, ask)
    /** from the room's own metres to the place's, and a turn of its own to the place's */
    const out = (x: number, z: number): P => plus(s.at, turn(ox - x, oz - z, s.yaw))
    const yaw = s.yaw + Math.PI
    const boxOf = ([a, b, c, e]: Rect): Box => ({ at: out((a + b) / 2, (c + e) / 2), half: [(b - a) / 2, (e - c) / 2], yaw: s.yaw })
    const hole = R.L.holes.back.find((q) => q.door)!
    const closet = R.L.holes.right.find((q) => q.door)
    const walls: Rect[] = [
      [-hx - OUT - T, hole.x0, -hz - T, -hz],
      [hole.x1, hx + T, -hz - T, -hz],
      [hx, hx + T, -hz, hz + OUT],
      // (the two that are cut away for the eye are there for the feet)
      [-hx - OUT - T, hx + T, hz + OUT, hz + OUT + T],
      [-hx - OUT - T, -hx - OUT, -hz, hz + OUT],
      // (the leaf of the front door, which stands open into the room: furniture/shell.ts)
      [hole.x0 - 0.02, hole.x0 + 0.02, -hz, -hz + hole.x1 - hole.x0 - 0.05],
    ]
    const pieces = R.L.items.filter((q) => !q.soft && q.y0 < FY + HIGH && q.y1 > FY + LOW).map((q): Rect => [q.x0, q.x1, q.z0, q.z1])
    // the house's boxes give way to the room and to the step before its door (in the room's metres)
    const whole: Rect = [-hx - OUT - T, hx + T, -hz - T, hz + OUT + T]
    const step: Rect = [hole.x0 - 0.1, hole.x1 + 0.1, oz - door.at[2] - 0.1, -hz - T]
    const rest = solids.map((q): Rect => [ox - q[1], ox - q[0], oz - q[3], oz - q[2]]).flatMap((q) => minus(q, whole).flatMap((e) => minus(e, step)))
    const boxes = [...rest, ...walls, ...pieces].map(boxOf)

    // the spots: the rest of the house at an open edge, the toilet at the shut door with whoever waits beside it, the pieces
    const look = (x: number, z: number, to: number, at: [number, number] = [x, z]) => ({ foot: out(x, z), at: out(...at), yaw: yaw + to })
    const mid = out(0, 0)
    const home = `${id}:door${k}`
    const inner = [hz - 0.5, 0, hz * 0.5, -hz * 0.5].map((z) => look(-hx + 0.4, z, -Math.PI / 2, [-hx - 0.25, z]))
    const edge = [0, -hx * 0.5, hx * 0.5, -hx + 0.5, hx - 0.6].map((x) => look(x, hz - 0.4, 0, [x, hz + 0.25]))
    // (the rest of the home is behind its inner door: whoever goes home goes on through it, out of sight (play.ts). Where
    // it cannot be stood before, or there is none, they go into the frame of the front door, where the wall hides them;
    // over a cut edge, in plain view, only where that cannot be either. The spot's `at` is where they are seen no more)
    const c = closet ? (closet.x0 + closet.x1) / 2 : 0
    const fx = (hole.x0 + hole.x1) / 2
    const frame = [0.5, 0.65, 0.8].map((z) => look(fx, -hz + z, Math.PI, [fx, -hz - T / 2]))
    const through = closet ? [[0.45, 0], [0.6, 0], [0.8, 0], [1, 0], [0.7, -0.3], [0.9, -0.3]].map(([x, z]) => look(hx - x, c - 0.32 + z, Math.PI / 2, [hx + T / 2, c - 0.32])) : [] // prettier-ignore
    // (a room is one only if it is walked into: as far as its inner door or its open edges)
    const deep = [...through, ...inner.slice(0, 2), ...edge, ...inner.slice(2)]
    const wants: Want[] = [{ id: `${home}:home`, sort: 'home', thing: home, many: 9, first: 0, tries: [...through, ...frame, ...deep.slice(through.length)] }]
    /** out of the toilet and out of the house */
    const leaves = [out(hx - 0.45, c + 0.32), out(fx, -hz - 0.4)] as const
    if (closet) {
      const thing = `${id}:in:toilet`
      wants.push({ id: thing, sort: 'toilet', thing, many: 1, first: 1, tries: [0.45, 0.6].map((x) => look(hx - x, c + 0.32, Math.PI / 2, [hx, c + 0.32])) })
      // (beside the door, their back to the wall; or a step back from it, looking at it)
      const beside = [0.85, 1.05, 1.3, 1.6].map((z) => look(hx - 0.45, c - z, -Math.PI / 2))
      const back = [
        [1.3, 0],
        [1.3, -0.5],
        [1.5, -0.9],
      ].map(([x, z]) => look(hx - x, c + z, Math.PI / 2, [hx, c]))
      wants.push({ id: `${id}:in:wait`, sort: 'wait', thing: `${id}:in:wait`, many: 1, first: 3, tries: [...beside, ...back] })
    }
    const marked = (l: readonly Mark[]): Piece['marks'] =>
      l.flatMap((m) =>
        m.kind === 'sit' || m.kind === 'lie' || (m.kind === 'stand' && m.act) ? [{ kind: m.kind, at: out(m.at[0], m.at[2]), y: m.at[1] - FY, yaw: yaw + (m.turn ?? 0), act: m.act }] : [],
      )
    // (the places to stand are the room's, not a piece's: furniture/acts.ts `doings`)
    const all: Piece[] = [...R.L.items.map((q) => ({ kind: q.kind, group: q.group, at: out(q.x, q.z), marks: marked(q.marks) })), { kind: 'floor', group: 'floor', at: mid, marks: marked(R.stands) }]
    wants.push(...indoors(id, all, mid))
    const halls = size.tags.some((q) => areaTag(q)?.own)
    const dance = R.L.keep.find((q) => q.of === 'dance')
    const ways: P[] = [
      [fx, -hz + 0.4],
      ...(closet
        ? ([
            [hx - 0.45, c + 0.32],
            [hx - 0.45, c - 0.85],
            [hx - 1.3, c],
          ] as P[])
        : []),
    ]
    if (halls) wants.push(...hallOf({ id, half: [hx, hz], pieces: R.L.items, hard: pieces, look, ways, ...(dance && { floor: [dance.x0, dance.x1, dance.z0, dance.z1] as const }) }))
    const screen = R.L.items.find((q) => q.kind === 'television')
    const tv = screen && { tv: [out(screen.x, screen.z)[0], (screen.y0 + screen.y1) / 2 - FY, out(screen.x, screen.z)[1]] as [number, number, number] }
    if (screen) {
      // free floor before the screen, turned to it: 1.2 to 2 m from it, with room to lie there, feet away from it
      const [dx, dz] = [Math.sin(screen.turn), Math.cos(screen.turn)]
      const lies = (x: number, z: number) => {
        const ends = [[x - dz * LIE[0], z + dx * LIE[0]], [x + dz * LIE[0], z - dx * LIE[0]], [x - dz * LIE[0] + dx * LIE[1], z + dx * LIE[0] + dz * LIE[1]], [x + dz * LIE[0] + dx * LIE[1], z - dx * LIE[0] + dz * LIE[1]]] // prettier-ignore
        const bed: Rect = [Math.min(...ends.map((e) => e[0])), Math.max(...ends.map((e) => e[0])), Math.min(...ends.map((e) => e[1])), Math.max(...ends.map((e) => e[1]))]
        return bed[0] > -hx && bed[1] < hx && bed[2] > -hz && bed[3] < hz && pieces.every((q) => q[0] > bed[1] || q[1] < bed[0] || q[2] > bed[3] || q[3] < bed[2])
      }
      const tries = [1.6, 1.3, 1.9]
        .flatMap((far) => [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2].map((side): [number, number] => [screen.x + dx * far - dz * side, screen.z + dz * far + dx * side]))
        .filter((q) => lies(...q))
      if (tries.length)
        wants.push({
          id: `${id}:in:screen`,
          sort: 'screen',
          thing: `${id}:in:screen`,
          many: 1,
          first: 2,
          tries: tries.map(([x, z]) => look(x, z, Math.atan2(screen.x - x, screen.z - z), [screen.x, screen.z])),
        })
    }
    const fold = R.L.keep.find((q) => q.of === 'change')?.at
    // the edge of what one stands at: the nearest piece before the feet, a chest high at most (over that it is a hood)
    const stands: [x: number, z: number, turn: number][] = R.stands.map((m) => [m.at[0], m.at[2], m.turn ?? 0])
    // (and of what one stands or sits high at in a hall)
    for (const w of halls ? wants : [])
      if (['stall', 'counter', 'beside'].includes(w.sort) || (w.seat ?? 0) > 0.65) for (const q of w.tries) stands.push([...within({ at: mid, yaw }, ...q.foot), q.yaw - yaw])
    const edges = stands.flatMap(([x, z, t]) => {
      const near = (q: (typeof R.L.items)[number]) => Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.z0 - z, 0, z - q.z1))
      const piece = R.L.items.filter((q) => !q.soft && q.y1 - FY > 0.5 && near(q) < 0.6 && (q.x - x) * Math.sin(t) + (q.z - z) * Math.cos(t) > 0).sort((a, b) => near(a) - near(b))[0]
      return piece ? [{ at: out(x, z), rim: piece.y1 - FY > 1.2 ? 0.9 : piece.y1 - FY, front: Math.max(0.2, near(piece)) }] : []
    })
    const fitted: Fitted = {
      room: {
        house: id,
        home: `${home}:home`,
        kind,
        tags: size.tags,
        at: mid,
        yaw,
        half: [hx, hz],
        door: out((hole.x0 + hole.x1) / 2, -hz - T / 2),
        ...tv,
        ...(fold && { fold: { at: out(fold[0], fold[1]), yaw: yaw + fold[2] } }),
        edges,
        values,
        seed: made.seed,
        ask,
      },
      boxes,
      // (nobody is shut in at the toilet, whoever sits and stands about: a spot too few rather; but a kitchen keeps its stove)
      wants: wants.map((w) => (closet && w.id.includes(':in:') && w.sort !== 'toilet' && w.sort !== 'stove' ? { ...w, leaves, first: w.sort === 'basin' || w.sort === 'screen' ? 1 : w.first } : w)),
    }
    if (opens(fitted, grid, deep)) return fitted
  }
  return null
}
/** The room's own ground, on the squares the place's ground will have: its boxes and nothing else. */
export function landOf(f: Fitted, grid: { mid: P; r: number }) {
  const R = Math.ceil(Math.hypot(...f.room.half)) + 3
  const snap = (v: number, c: 0 | 1) => v - ((((v - R - (grid.mid[c] - grid.r - 1)) % CELL) + CELL) % CELL)
  return ground({ boxes: f.boxes, pond: null, mid: [snap(f.room.at[0], 0), snap(f.room.at[1], 1)], r: R - 1 })
}
/** One can come from before the door to the rest of the house, into the room's depth, and to a seat or a bed. */
function opens(f: Fitted, grid: { mid: P; r: number }, deep: Want['tries']): boolean {
  const land = landOf(f, grid)
  const before = outside(f.room)
  const reached = (w: Pick<Want, 'tries'>) => w.tries.some((t) => land.free(t.foot) && land.clear(t.foot) && !!land.way(before, t.foot))
  return land.free(before) && reached(f.wants[0]) && reached({ tries: deep }) && f.wants.some((w) => w.seat !== undefined && reached(w))
}
/** A step outside the room's door. */
export const outside = (r: RoomIn): P => plus(r.door, turn(0, -0.75, r.yaw))

// ── for whoever plays and draws it (play.ts, ../place/homes.ts) ──

/** A point of the place in the room's own metres: x to its whole right wall, z from its door wall to its open front. */
export const within = (r: Pick<RoomIn, 'at' | 'yaw'>, x: number, z: number): P => turn(x - r.at[0], z - r.at[1], -r.yaw)
/** A point of the room's own metres, in the place. */
export const placed = (r: RoomIn, x: number, z: number): P => plus(r.at, turn(x, z, r.yaw))
/** Is a point in the room: on its floor, in its walls, or on the strip outside its two open edges? */
export function inRoom(r: RoomIn, x: number, z: number): boolean {
  const [a, b] = within(r, x, z)
  return a > -r.half[0] - OUT - T && a < r.half[0] + T && b > -r.half[1] - T / 2 && b < r.half[1] + OUT + T
}
/** How far the front door stands open (0 to 1) for whoever is about: wide while somebody is in the doorway, shut once the
 *  nearest is a metre and a quarter from it. */
export function ajarFor(r: RoomIn, bodies: readonly P[]): number {
  let near = Infinity
  for (const b of bodies) near = Math.min(near, Math.hypot(b[0] - r.door[0], b[1] - r.door[1]))
  return Math.max(0, Math.min(1, (1.25 - near) / 0.7))
}
/** How high somebody stands on the steps before the door of a home that is shut to the eye, its sill `sill` high: up from
 *  a metre before the leaf. */
export function stepUp(r: RoomIn, sill: number, x: number, z: number): number {
  const [a, b] = within(r, x, z)
  const before = -r.half[1] - T / 2 - b
  const [mid] = within(r, ...r.door)
  return before < 0 || before > 1 || Math.abs(a - mid) > 0.8 ? 0 : sill * Math.min(1, (1 - before) / 0.75)
}
/** The rooms of a world that was made with them, for the page: kept by its list of spots, which every copy of a world shares. */
const KEPT = new WeakMap<object, readonly RoomIn[]>()
export const keepRooms = (sites: object, rooms: readonly RoomIn[]) => void KEPT.set(sites, rooms)
export const roomsOf = (w: { sites: object }): readonly RoomIn[] => KEPT.get(w.sites) ?? []
