import type { Box, P, Site, Sort } from '../../../src/life/rows'
import { spotOf } from '../place/doors'

// Where there is something to do: a table from the kind of thing that stands in a place to the sorts of spot round it, on
// which side, how far and how many. A thing's own seats and doors come first. Here a spot is only wished for, with a few
// places it may be at; which of them is free and can be reached is of-place.ts's to say.

/** A thing as it stands, in the place's own metres. */
export type Stood = {
  id: string
  /** what it was put there as (house, yard, seat, chair, thing, tree, stone, fence…), and its kind there */
  what: string
  kind: string
  at: P
  yaw: number
  tall: number
  /** what one bumps into, along its own sides: from, to */
  x: [number, number]
  z: [number, number]
  marks: readonly { kind: string; at: P; y: number; yaw: number; wide: number; act?: string }[]
}
export type Try = { foot: P; at: P; yaw: number }
export type Want = Pick<Site, 'id' | 'sort' | 'thing' | 'many' | 'seat'> & {
  tries: readonly Try[]
  /** what is wished for first is taken first */
  first: number
  /** how far from others of its sort */
  spread?: number
  /** a place of the thing's own (a door, a bench): to stand elsewhere than at its first try is a mend */
  own?: true
  /** whoever stands there leaves the way open from here to there: out of a toilet, past who waits for it */
  leaves?: readonly [P, P]
}

const turn = (x: number, z: number, yaw: number): P => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)]
const plus = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]]
/** How far a point is from a box; below nothing, inside it. */
export function gap(b: Box, p: P): number {
  const [dx, dz, c, s] = [p[0] - b.at[0], p[1] - b.at[1], Math.cos(b.yaw), Math.sin(b.yaw)]
  const [x, z] = [Math.abs(dx * c - dz * s) - b.half[0], Math.abs(dx * s + dz * c) - b.half[1]]
  return Math.hypot(Math.max(x, 0), Math.max(z, 0)) + Math.min(Math.max(x, z), 0)
}

/** from a thing's side to the middle of whoever stands at it: half a body and an arm that is bent */
const BY = 0.4
/** Which side of a thing one stands on (its front is where it looks), all of them looking at it. `n`: so many spots; `many`:
 *  so many together at each (one alone has it to themselves; a scene stands round it). */
type Round = { sort: Sort; side: 'front' | 'back' | 'ends' | 'round'; n?: number; off?: number; many?: number }
const water = (side: Round['side'], n = 2): Round[] => [{ sort: 'well', side, n }]
const looked = (side: Round['side'], n = 1, off = 0.55): Round[] => [{ sort: 'lamp', side, n, off, many: 2 }]
const stared = (n: number, off: number): Round[] => [{ sort: 'statue', side: 'round', n, off, many: 2 }]
const played: Round[] = [{ sort: 'play', side: 'round', n: 2, off: 0.75, many: 2 }]
/** What stands outside (buildings/yard.ts). Not here: a boat and a jetty are the pond's, a hammock is lain in (and lying is
 *  done on the ground only), a pergola and a picnic have their seats, a tent is somebody's. */
export const YARD: Record<string, readonly Round[]> = {
  well: water('round'),
  fountain: water('round'),
  trough: water('front'),
  pump: water('front', 1),
  bath: stared(1, 0.55),
  stall: [{ sort: 'stall', side: 'back' }, { sort: 'counter', side: 'front', n: 2 }], // prettier-ignore
  cart: [{ sort: 'crates', side: 'ends', n: 2 }],
  barrow: [{ sort: 'crates', side: 'ends' }],
  hay: [{ sort: 'heap', side: 'ends' }],
  compost: [{ sort: 'heap', side: 'front' }],
  coop: [{ sort: 'animals', side: 'front', n: 2 }],
  dog: [{ sort: 'animals', side: 'front', off: 0.6 }],
  nest: [{ sort: 'animals', side: 'front' }],
  hives: [{ sort: 'hives', side: 'front', n: 2 }],
  mail: [{ sort: 'board', side: 'front' }],
  sign: [{ sort: 'board', side: 'front', off: 0.8 }],
  board: [{ sort: 'board', side: 'front', n: 2, off: 0.7, many: 2 }],
  bus: [{ sort: 'board', side: 'ends', off: 0.5 }],
  lamp: looked('round', 1, 0.4),
  statue: stared(2, 0.8),
  flag: looked('round'),
  bikes: [{ sort: 'bikes', side: 'front', off: 0.5 }],
  scare: stared(1, 0.6),
  fire: [{ sort: 'fire', side: 'round', n: 2, off: 0.6 }],
  oven: [{ sort: 'oven', side: 'front' }],
  laundry: [{ sort: 'line', side: 'front', off: 0.35 }],
  arch: [{ sort: 'arch', side: 'ends', off: 0.45 }],
  firewood: [{ sort: 'wood', side: 'front', n: 2 }],
  planter: [{ sort: 'pots', side: 'round', n: 2, many: 2 }],
  swing: played,
  slide: played,
  seesaw: played,
  sand: played,
  tree: played,
}
/** The furniture that stands by the walls. */
export const THINGS: Record<string, readonly Round[]> = {
  crates: [{ sort: 'crates', side: 'front' }],
  trunk: [{ sort: 'crates', side: 'front' }],
  basket: [{ sort: 'crates', side: 'front' }],
  urn: [{ sort: 'pots', side: 'front' }],
  plant: [{ sort: 'pots', side: 'front' }],
  menu: [{ sort: 'board', side: 'front', off: 0.7 }],
  easel: [{ sort: 'easel', side: 'front', off: 0.45 }],
}
/** Kinds of building someone lives in, and those where something is sold (whoever sells there lives there). */
export const LIVED: ReadonlySet<string> = new Set(['house', 'row', 'castle', 'court', 'aframe', 'hut', 'shroom', 'stump', 'float'])
export const SHOPS: ReadonlySet<string> = new Set(['shop', 'cafe'])
/** Seats in what one does not sit in: at a height, in the water, on a slide. */
const NO_SEAT = new Set(['boat', 'jetty', 'cart', 'stall', 'slide', 'seesaw', 'tent', 'tree', 'firewood', 'sand'])
/** Rims and stones, as against benches, chairs and logs. */
const RIMS = new Set(['fountain', 'planter', 'rock', 'stump', 'mushroom'])
/** What a place says its people do things at (place/themes.ts, `by`), as a sort. */
export const AT: Record<'bed' | 'wood' | 'water' | 'wall' | 'easel', Sort> = { bed: 'bed', wood: 'wood', water: 'pond', wall: 'wall', easel: 'easel' }

/** Where one may stand on a side of a thing, the best first. */
function sides(t: Stood, { side, n = 1, off = BY }: Round): Try[] {
  const [x0, x1, z0, z1] = [...t.x, ...t.z]
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0]
  const put = (x: number, z: number, look: number): Try => {
    const at = plus(t.at, turn(Math.min(x1, Math.max(x0, x)), Math.min(z1, Math.max(z0, z)), t.yaw))
    return { foot: plus(t.at, turn(x, z, t.yaw)), at, yaw: t.yaw + look }
  }
  const along = n > 1 ? [-0.3, 0.3, 0, -0.5, 0.5] : [0, -0.3, 0.3, -0.5, 0.5]
  const front = (): Try[] => along.map((k) => put(cx + k * w, z1 + off, Math.PI))
  const back = (): Try[] => along.map((k) => put(cx + k * w, z0 - off, 0))
  const ends = (): Try[] => [0, -0.3, 0.3].flatMap((k) => [put(x1 + off, cz + k * d, -Math.PI / 2), put(x0 - off, cz + k * d, Math.PI / 2)])
  if (side === 'front') return front()
  if (side === 'back') return back()
  if (side === 'ends') return [...ends(), ...front()]
  return [0, 2, -2, 4, 1, -1, 3, -3].map((k) => {
    const [s, c] = [Math.sin((k * Math.PI) / 4), Math.cos((k * Math.PI) / 4)]
    const far = Math.min(w / 2 / Math.max(1e-6, Math.abs(s)), d / 2 / Math.max(1e-6, Math.abs(c))) + off
    return put(cx + s * far, cz + c * far, (k * Math.PI) / 4 + Math.PI)
  })
}
/** Whoever looks after a table or a bench stands at it. */
const TENDED = new Set(['picnic'])
/** The seats a thing has: the feet before it, or, with a table there, beside or behind it. */
function seats(t: Stood, mid: P): Want[] {
  if (NO_SEAT.has(t.kind)) return []
  const tops = t.marks.filter((m) => m.kind === 'top' && m.y > 0.3 && m.y < 0.9)
  const wild = t.what === 'stone' || t.what === 'shore'
  const out: Want[] = []
  for (const [k, m] of t.marks.entries()) {
    if (m.kind !== 'sit' || m.y < 0.3 || m.y > 0.65) continue
    const table = t.what === 'chair' || tops.some((o) => Math.hypot(o.at[0] - m.at[0], o.at[1] - m.at[1]) < 1.1)
    // (a long one seats two)
    for (const [j, by] of (m.wide > 0.55 ? [-0.55 * m.wide, 0.55 * m.wide] : [0]).entries()) {
      const at = plus(m.at, turn(by, 0, m.yaw))
      const step = (x: number, z: number): Try => ({ foot: plus(at, turn(x, z, m.yaw)), at, yaw: m.yaw })
      const side = by ? Math.sign(by) : 1
      const round = [step(side * 0.62, 0), step(-side * 0.62, 0), step(0, -0.45), step(0, -0.6), step(0, -0.75), step(side * 0.55, -0.45), step(-side * 0.55, -0.45), step(side * 0.55, 0.45), step(-side * 0.55, 0.45)] // prettier-ignore
      // (a stone or a log has no front: one sits looking at the yard, on its edge)
      const stone = [0, 0.7, -0.7, 1.4, -1.4].map((e): Try => {
        const yaw = Math.atan2(mid[0] - at[0], mid[1] - at[1]) + e
        const [a, b] = [Math.sin(yaw - t.yaw), Math.cos(yaw - t.yaw)]
        const edge = Math.min((t.x[1] - t.x[0]) / 2 / Math.max(1e-6, Math.abs(a)), (t.z[1] - t.z[0]) / 2 / Math.max(1e-6, Math.abs(b)))
        const on = Math.max(0, edge - 0.22)
        return { foot: plus(at, [Math.sin(yaw) * (on + 0.5), Math.cos(yaw) * (on + 0.5)]), at: plus(at, [Math.sin(yaw) * on, Math.cos(yaw) * on]), yaw }
      })
      out.push({
        id: `${t.id}:sit${k}${j ? 'b' : ''}`,
        sort: table ? 'table' : RIMS.has(t.kind) ? 'rock' : 'seat',
        thing: t.id,
        many: 1,
        seat: m.y,
        first: 2,
        ...(table || wild ? {} : { own: true as const }),
        tries: table ? round : wild ? stone : [step(0, 0.5), step(0, 0.45), step(0, 0.55), step(0, 0.65), ...round.slice(0, 2)],
      })
    }
  }
  return out
}
/** A building's doors and front: who lives there goes in, who sells stands beside the door and who buys before them. */
function house(t: Stood): Want[] {
  const out: Want[] = []
  const shop = SHOPS.has(t.kind)
  const doors = t.marks.map((m, k) => ({ m, k })).filter(({ m }) => m.kind === 'door' && m.y < 0.6)
  for (const { m, k } of doors) {
    const thing = `${t.id}:door${k}`
    const step = (x: number, z: number, look: number, to: P = [0, -0.4]): Try => ({ foot: plus(m.at, turn(x, z, m.yaw)), at: plus(m.at, turn(...to, m.yaw)), yaw: m.yaw + look })
    if (shop || LIVED.has(t.kind)) out.push({ id: `${thing}:home`, sort: 'home', thing, many: 9, first: 0, own: true, tries: [0, 0.2, 0.4, 0.7, 1, 1.4].map((z) => step(0, z, Math.PI)) })
    if (LIVED.has(t.kind)) {
      // (two may stand there: under the eaves is where one talks in the rain)
      out.push({ id: `${thing}:step`, sort: 'step', thing, many: 2, first: 4, tries: [1, -1].flatMap((e) => [step(e * 0.75, 0.55, 0), step(e * 0.95, 0.3, 0), step(e * 1.1, 0.8, 0)]) })
      // (at the door itself, beside whoever goes in: hinges, paint, a knock)
      const side = (e: number, x: number) => step(e * x, 0.5, Math.PI + e * 0.5, [e * 0.35, -0.1])
      out.push({ id: `${thing}:side`, sort: 'door', thing: `${thing}:side`, many: 1, first: 6, tries: [-1, 1].flatMap((e) => [side(e, 0.72), side(e, 0.85)]) })
    }
    if (shop) {
      for (const e of [1, -1])
        for (const x of [1, 1.3, 1.7]) {
          // (the two stand as at a counter: both, or neither)
          const id = `${t.id}:front${k}${e > 0 ? 'r' : 'l'}${x}`
          const [seller, buyer] = [step(e * x, 0.1, 0, [e * x, 0.7]), step(e * x, 1.35, Math.PI, [e * x, 0.7])]
          out.push({ id: `${id}:stall`, sort: 'stall', thing: id, many: 1, first: 1, tries: [seller] }, { id: `${id}:counter`, sort: 'counter', thing: id, many: 1, first: 1, tries: [buyer] })
        }
    }
  }
  // (at a wall of it, away from the door)
  const free = (x: number) => doors.every(({ m }) => Math.abs(turn(m.at[0] - t.at[0], m.at[1] - t.at[1], -t.yaw)[0] - x) > 1.3)
  const front = [-0.8, 0.8, -0.55, 0.55, -0.3, 0.3].map((k) => (t.x[0] + t.x[1]) / 2 + (k * (t.x[1] - t.x[0])) / 2).filter(free)
  const tries = front.map((x): Try => ({ foot: plus(t.at, turn(x, t.z[1] + 0.45, t.yaw)), at: plus(t.at, turn(x, t.z[1], t.yaw)), yaw: t.yaw + Math.PI }))
  out.push({ id: `${t.id}:wall`, sort: 'wall', thing: `${t.id}:wall`, many: 2, first: 5, tries: [...tries, ...sides(t, { sort: 'wall', side: 'ends', off: 0.45 }).slice(0, 6)] })
  return out
}
/** A booth in the yard: its door, by which one goes in and is not seen, two who wait beside it, and the basin at its side.
 *  (Out of the way of the door as it swings.) */
function booth(t: Stood): Want[] {
  const out: Want[] = []
  for (const [k, m] of t.marks.entries()) {
    const step = (x: number, z: number, to: P): Try => {
      const [foot, at] = [plus(m.at, turn(x, z, m.yaw)), plus(m.at, turn(...to, m.yaw))]
      return { foot, at, yaw: Math.atan2(at[0] - foot[0], at[1] - foot[1]) }
    }
    if (m.kind === 'stand' && m.act === 'wash') out.push({ id: `${t.id}:basin`, sort: 'basin', thing: t.id, many: 1, first: 2, tries: [0, -0.06, -0.12, -0.18].map((z) => step(0, z, [0, 0.45])) })
    if (m.kind !== 'door') continue
    out.push({ id: spotOf(t.what, t.id, k), sort: 'toilet', thing: t.id, many: 1, first: 1, own: true, tries: [0.95, 1.05, 1.2].map((z) => step(0, z, [0, 0])) })
    for (const e of [-1, 1])
      out.push({
        id: `${t.id}:wait${e > 0 ? 'r' : 'l'}`,
        sort: 'wait',
        thing: t.id,
        many: 1,
        first: 2,
        tries: [step(e * 1.05, 0.7, [0, 0.35]), step(e * 1.15, 0.95, [0, 0.35]), step(e * 1.3, 0.6, [0, 0.35])],
      })
  }
  return out
}
/** All that is wished for round one thing. `mid`: the yard's middle, from where one comes. */
export function round(t: Stood, mid: P): Want[] {
  const out = [...(t.what === 'house' ? house(t) : t.kind === 'privy' ? booth(t) : []), ...seats(t, mid)]
  const list = t.what === 'yard' ? YARD[t.kind] : t.what === 'thing' ? THINGS[t.kind] : undefined
  for (const r of list ?? []) for (let k = 0; k < (r.n ?? 1); k++) out.push({ id: `${t.id}:${r.sort}${k}`, sort: r.sort, thing: t.id, many: r.many ?? 1, first: 3, tries: sides(t, r) })
  const [dx, dz] = [mid[0] - t.at[0], mid[1] - t.at[1]]
  /** on the side of it one comes from, `off` from its middle */
  const near = (off: number, look: number, from = [0, 0.6, -0.6, 1.3, -1.3]): Try[] =>
    from.map((e) => {
      const a = Math.atan2(dx, dz) + e
      return { foot: plus(t.at, [Math.sin(a) * off, Math.cos(a) * off]), at: t.at, yaw: a + look }
    })
  if (t.what === 'tree' && t.tall > 2) out.push({ id: `${t.id}:tree`, sort: 'tree', thing: t.id, many: 2, first: 7, spread: 2.5, tries: near((t.x[1] - t.x[0]) / 2 + 0.6, 0) })
  // (what is done to it: from another side than where one leans on it)
  if (t.what === 'tree' && t.tall > 2)
    out.push({ id: `${t.id}:trunk`, sort: 'trunk', thing: t.id, many: 1, first: 9, spread: 2.5, tries: near((t.x[1] - t.x[0]) / 2 + 0.45, Math.PI, [1.6, -1.6, 2.3, -2.3, Math.PI]) })
  if ((t.what === 'seat' || (t.what === 'yard' && TENDED.has(t.kind))) && !RIMS.has(t.kind) && !NO_SEAT.has(t.kind))
    out.push({
      id: `${t.id}:beside`,
      sort: 'beside',
      thing: t.id,
      many: 1,
      first: 9,
      tries: [...sides(t, { sort: 'beside', side: 'ends' }), ...sides(t, { sort: 'beside', side: 'back' }), ...sides(t, { sort: 'beside', side: 'round' })],
    })
  if (t.what === 'flower') out.push({ id: `${t.id}:flowers`, sort: 'flowers', thing: t.id, many: 2, first: 8, spread: 2.5, tries: near(0.5, Math.PI) })
  if (t.what === 'fence') out.push({ id: `${t.id}:rail`, sort: 'fence', thing: t.id, many: 2, first: 7, spread: 4, tries: sides(t, { sort: 'fence', side: 'front' }) })
  return out
}

/** The land itself, as plain numbers. */
export type Lay = {
  mid: P
  r: number
  paths: readonly { line: readonly P[]; wide: number }[]
  beds: readonly Box[]
  /** the water's middle, and its edge with its rim */
  water: { at: P; ring: readonly P[] } | null
}
/** What the land has: the far end of its ways, beds of earth, the water's edge. */
export function ofLand(l: Lay): Want[] {
  const out: Want[] = []
  // (a way goes out where its end comes near the edge, and to a door it does not; of a place none of them leaves, by the end
  // that is farthest out, straight on)
  const outer = (q: P) => Math.hypot(q[0] - l.mid[0], q[1] - l.mid[1])
  const ends = l.paths.flatMap(({ line }, k) => [line, [...line].reverse()].map((way, e) => ({ id: `way${k}${e ? 'b' : ''}`, way, far: outer(way[way.length - 1]) })))
  const most = Math.max(...ends.map((q) => q.far))
  for (const { id, way, far } of ends) {
    if (far < Math.min(most, l.r - 2.2)) continue
    const [a, end] = way.slice(-2)
    const yaw = Math.atan2(end[0] - a[0], end[1] - a[1])
    const on = Array.from({ length: Math.ceil(l.r / 0.6) }, (_, j): P => plus(end, [Math.sin(yaw) * j * 0.6, Math.cos(yaw) * j * 0.6]))
    const inner = [...way.slice(0, -1), ...on].filter((q) => outer(q) < l.r - 0.45).reverse()
    out.push({
      id: `${id}:road`,
      sort: 'road',
      thing: id,
      many: 9,
      first: 1,
      own: true,
      tries: inner.slice(0, 10).map((foot): Try => ({ foot, at: plus(foot, [Math.sin(yaw) * 0.8, Math.cos(yaw) * 0.8]), yaw })),
    })
  }
  for (const [k, b] of l.beds.entries()) {
    const t: Stood = { id: `bed${k}`, what: 'bed', kind: 'bed', at: b.at, yaw: b.yaw, tall: 0.1, x: [-b.half[0], b.half[0]], z: [-b.half[1], b.half[1]], marks: [] }
    const both = [sides(t, { sort: 'bed', side: 'front', n: 2 }), sides(t, { sort: 'bed', side: 'back', n: 2 })]
    for (const j of [0, 1]) out.push({ id: `bed${k}:${j}`, sort: 'bed', thing: t.id, many: 1, first: 3, tries: [...both[j], ...both[1 - j]] })
  }
  if (l.water) {
    const { at, ring } = l.water
    // (from the front round to both sides: there it is open)
    const tries = ring
      .map((q): Try => {
        const a = Math.atan2(q[0] - at[0], q[1] - at[1])
        return { foot: plus(q, [Math.sin(a) * 0.3, Math.cos(a) * 0.3]), at: q, yaw: a + Math.PI }
      })
      .toSorted((a, b) => b.foot[1] - a.foot[1])
    for (let k = 0; k < 3; k++) out.push({ id: `pond:${k}`, sort: 'pond', thing: 'pond', many: 1, first: 5, spread: 1.6, tries })
  }
  return out
}

// ── a home's room (rooms.ts): the same wishes, from the room's pieces ──

/** A piece of a room where it stands in the place, with the marks one sits or lies at, and a place to stand with its word. */
export type Piece = { kind: string; group: string; at: P; marks: readonly { kind: 'sit' | 'lie' | 'stand'; at: P; y: number; yaw: number; act?: string }[] }
/** What one sits in before a television, and the chairs that stand at a table, or at a desk. */
const LOUNGE = new Set(['sofa', 'armchair', 'rocker', 'daybed', 'pouf'])
const CHAIRS = new Set(['chair', 'barstool', 'stool', 'office', 'carver'])
/** The words of furniture/acts.ts that are cooking; washing is `wash`. */
const COOKS = new Set(['stir', 'fry', 'taste', 'knead', 'roll'])
/** All that is wished for in one room. `id`: its house's name; `mid`: the room's middle. A seat that looks at the room's
 *  television is a `tv` spot, a bed `bedin`, the stove and the sink `stove` and `basin`. */
export function indoors(id: string, pieces: readonly Piece[], mid: P): Want[] {
  const out: Want[] = []
  const tv = pieces.find((p) => p.kind === 'television')?.at
  for (const [k, p] of pieces.entries()) {
    const thing = `${id}:in:${p.group}`
    for (const [j, m] of p.marks.entries()) {
      const name = `${id}:in:${k}.${j}`
      const step = (x: number, z: number): Try => ({ foot: plus(m.at, turn(x, z, m.yaw)), at: m.at, yaw: m.yaw })
      if (m.kind === 'stand') {
        const sort: Sort | null = m.act === 'wash' ? 'basin' : m.act === 'choose' ? 'wardrobe' : m.act === 'change' ? 'changing' : COOKS.has(m.act ?? '') ? 'stove' : null
        if (sort) out.push({ id: `${name}:${sort}`, sort, thing: name, many: 1, first: 3, tries: [{ foot: m.at, at: plus(m.at, turn(0, 0.4, m.yaw)), yaw: m.yaw }] })
        continue
      }
      if (m.kind === 'lie') {
        // (beside the bed, at either side of where one lies; never the upper bunk)
        if (m.y < 0.9) out.push({ id: `${name}:bed`, sort: 'bedin', thing, many: 1, seat: Math.min(0.6, m.y), first: 2, tries: [0.75, -0.75, 0.9, -0.9].map((x) => step(x, 0)) })
        continue
      }
      const t: Stood = { id: name, what: CHAIRS.has(p.kind) ? 'chair' : 'seat', kind: p.kind, at: p.at, yaw: m.yaw, tall: 1, x: [-0.3, 0.3], z: [-0.3, 0.3], marks: [{ ...m, wide: 0 }] }
      // (a high stool: its feet are beside it, and it is a seat at the counter)
      if (p.kind === 'barstool') {
        out.push({ id: `${name}:sit`, sort: 'table', thing, many: 1, seat: m.y, first: 2, tries: [step(0, -0.45), step(0.45, -0.2), step(-0.45, -0.2), step(0, -0.6), step(0.5, 0), step(-0.5, 0)] })
        continue
      }
      // (it looks at the television: by no more than a quarter turn off it)
      const off = tv ? Math.atan2(tv[0] - m.at[0], tv[1] - m.at[1]) - m.yaw : Math.PI
      const looks = LOUNGE.has(p.kind) && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 1.3
      // (a low table often stands before a seat indoors: the feet may be at its corner, or beside the seat)
      const more = [step(0.3, 0.6), step(-0.3, 0.6), step(0.55, 0.45), step(-0.55, 0.45), step(0, 0.75), step(0.7, 0.3), step(-0.7, 0.3), step(0.62, 0), step(-0.62, 0)]
      for (const { own: _, ...w } of seats(t, mid)) out.push({ ...w, tries: [...w.tries, ...more], id: `${name}:sit`, thing, ...(looks ? { sort: 'tv' as const } : {}) })
    }
  }
  return out
}
