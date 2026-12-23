import type { ProduceId } from '../farm/data'
import { CHUNK, SITE, cellOf, dice } from './cells'
import { chunkOf, siteIn, type Chunk, type Thing } from './generate'
import { cellFrom, cellId, forageSpot, type CellId } from './places'
import { KINDS, WORLDS, type KindId, type SightId, type WorldId } from './worlds'

// The wild country's places worth walking to: the hollow oak, the fallen mill, the stone ring and the bee tree, one of
// them in every cell of `SIGHT_CELL` metres, each with a find in it that a farm takes once in a while. They came into a
// world players already knew, so nothing they knew has moved for them: they have dice of their own, they stand only where
// ./generate.ts leaves the ground clear of a site, of anywhere a small thing may be picked and of every tree, rock and
// log, and only flowers, ferns, mushrooms and bushes give way to them. `chunkOf` itself knows nothing of them
// (./today.test.ts holds it); the scene's chunks are `chunkWithSights`. From now on these may not move either
// (./sights.test.ts): a farm remembers by its cell which find it has taken.

/** A sight's cell (m): whole chunks, so a chunk asks one cell only. */
export const SIGHT_CELL = CHUNK * 5
/** A sight stands this far inside its cell at least (m), so two are never side by side. */
const INSIDE = 24
/** Clear ground left between a sight and a site (m): past where the site's own landmark is known (./places.ts). */
const APART = 5
/** Clear of the gate's own ground by this much more (m). */
const OFF_GATE = 22
/** How many places in a cell are tried before it goes without. */
const TRIES = 40
const SALT = { where: 601, which: 607 }

export const SIGHT_IDS: readonly SightId[] = ['hollow-oak', 'old-mill', 'stone-ring', 'bee-tree']

export interface SightRow {
  /** as the game says it */
  name: string
  /** how far it reaches (m): no tree, rock or log stands in it, and what small growth did is gone */
  r: number
  /** what is found there, whole into the bag, and where it lies about the sight's middle (m) */
  find: { good: ProduceId; n: number; x: number; y: number; z: number }
}
/** Each find is worth about a glade's harvest of a quick crop: a few times what lies about to pick. */
export const SIGHTS: Record<SightId, SightRow> = {
  'hollow-oak': { name: 'the hollow oak', r: 6, find: { good: 'mushroom', n: 8, x: 0, y: 0.02, z: -1 } },
  'old-mill': { name: 'the fallen mill', r: 7, find: { good: 'plank', n: 4, x: -4.6, y: 0, z: -0.9 } },
  'stone-ring': { name: 'the stone ring', r: 8, find: { good: 'sunflower', n: 3, x: 0, y: 0, z: 0 } },
  'bee-tree': { name: 'the bee tree', r: 5, find: { good: 'honey', n: 3, x: 0.95, y: 0, z: 1.05 } },
}

export interface Sight {
  /** its cell of `SIGHT_CELL`, as the save names it */
  id: CellId
  kind: SightId
  x: number
  z: number
  /** which way the side you come to it from looks (0: +z) */
  turn: number
  r: number
  things: Thing[]
}

/** What gives way to a sight: what grows low and is walked through or round without a thought. */
const GIVES_WAY = new Set<KindId>(['flowers', 'fern', 'mushrooms', 'bush'])

/** Which sight a cell has: the four cells of a block have the four of them, in an order of the block's own, and the four
 *  cells that meet at the gate are one block. */
function kindIn(cx: number, cz: number): SightId {
  const bx = Math.floor((cx + 1) / 2)
  const bz = Math.floor((cz + 1) / 2)
  const d = dice(WORLDS.nature.seed, bx, bz, SALT.which)
  const left = [...SIGHT_IDS]
  const order = SIGHT_IDS.map(() => left.splice(Math.floor(d() * left.length), 1)[0])
  return order[cx + 1 - bx * 2 + (cz + 1 - bz * 2) * 2]
}

/** Whether today's world leaves this ground free for a sight reaching `r` metres. */
function free(x: number, z: number, r: number, things: (cx: number, cz: number) => readonly Thing[]): boolean {
  if (Math.hypot(x, z) < WORLDS.nature.clear + r + OFF_GATE) return false
  const reach = r + APART
  // (no site reaches out of its own cell)
  for (let sx = cellOf(x - reach, SITE); sx <= cellOf(x + reach, SITE); sx++)
    for (let sz = cellOf(z - reach, SITE); sz <= cellOf(z + reach, SITE); sz++) {
      const s = siteIn('nature', sx, sz)
      if (s && Math.hypot(s.x - x, s.z - z) < s.r + reach) return false
    }
  for (let cx = cellOf(x - reach, CHUNK); cx <= cellOf(x + reach, CHUNK); cx++)
    for (let cz = cellOf(z - reach, CHUNK); cz <= cellOf(z + reach, CHUNK); cz++) {
      const f = forageSpot(cellId(cx, cz))
      if (f && Math.hypot(f.x - x, f.z - z) < r + 1.5) return false
      if (things(cx, cz).some((t) => !GIVES_WAY.has(t.kind) && Math.hypot(t.x - x, t.z - z) < r + KINDS[t.kind].room * t.scale * 0.6)) return false
    }
  return true
}

/** What stands in a sight: itself, and the flowers in the stone ring. */
function furnish(kind: SightId, x: number, z: number, turn: number, d: () => number): Thing[] {
  const out: Thing[] = [{ kind, x, z, turn, scale: 1, hue: 0 }]
  if (kind === 'stone-ring')
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + d() * 0.3
      const r = 1 + (k % 3) * 0.75 + d() * 0.4
      out.push({ kind: 'flowers', x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, turn: d() * 6, scale: 0.95 + d() * 0.35, hue: Math.floor(d() * 97) })
    }
  return out
}

/** The sights worked out, kept: a cell costs a millisecond or two the first time it is asked. */
const known = new Map<CellId, Sight | null>()

/** The sight in a cell of `SIGHT_CELL` metres of the wild country, or null: no ground there was free (rare). */
export function sightIn(cx: number, cz: number): Sight | null {
  const id = cellId(cx, cz)
  let s = known.get(id)
  if (s === undefined) {
    if (known.size >= 400) known.clear()
    known.set(id, (s = make(id, cx, cz)))
  }
  return s
}
function make(id: CellId, cx: number, cz: number): Sight | null {
  const kind = kindIn(cx, cz)
  const { r } = SIGHTS[kind]
  const chunks = new Map<string, readonly Thing[]>()
  const things = (i: number, j: number) => {
    const key = `${i},${j}`
    let t = chunks.get(key)
    if (!t) chunks.set(key, (t = chunkOf('nature', i, j).things))
    return t
  }
  const d = dice(WORLDS.nature.seed, cx, cz, SALT.where)
  for (let k = 0; k < TRIES; k++) {
    const x = cx * SIGHT_CELL + INSIDE + d() * (SIGHT_CELL - 2 * INSIDE)
    const z = cz * SIGHT_CELL + INSIDE + d() * (SIGHT_CELL - 2 * INSIDE)
    if (!free(x, z, r, things)) continue
    // (it looks towards the gate, more or less: the way most who come upon it come from)
    const turn = Math.atan2(-x, -z) + (d() - 0.5) * 1.2
    return { id, kind, x, z, turn, r, things: furnish(kind, x, z, turn, d) }
  }
  return null
}

/** The sight a save names by its cell, or null: there is none. */
export function sightAt(id: unknown): Sight | null {
  const c = cellFrom(id)
  return c && sightIn(c.x, c.z)
}

/** The sights within `reach` metres of a point of the wild country, nearest first. */
export function sightsNear(x: number, z: number, reach: number): Sight[] {
  const out: Sight[] = []
  for (let cx = cellOf(x - reach, SIGHT_CELL); cx <= cellOf(x + reach, SIGHT_CELL); cx++)
    for (let cz = cellOf(z - reach, SIGHT_CELL); cz <= cellOf(z + reach, SIGHT_CELL); cz++) {
      const s = sightIn(cx, cz)
      if (s && Math.hypot(s.x - x, s.z - z) <= reach) out.push(s)
    }
  return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
}

/** A point given about a sight's middle, in the world. */
export function inSight(s: Pick<Sight, 'x' | 'z' | 'turn'>, x: number, z: number): { x: number; z: number } {
  const c = Math.cos(s.turn)
  const n = Math.sin(s.turn)
  return { x: s.x + x * c + z * n, z: s.z + z * c - x * n }
}

/** Where its find lies, and what it is. */
export const findOf = (s: Sight) => ({ ...inSight(s, SIGHTS[s.kind].find.x, SIGHTS[s.kind].find.z), y: SIGHTS[s.kind].find.y, good: SIGHTS[s.kind].find.good, n: SIGHTS[s.kind].find.n })

/** A chunk as the scene has it: `chunkOf`'s, and in the wild country the sight whose ground reaches into it, what small
 *  growth stood there gone. */
export function chunkWithSights(id: WorldId, cx: number, cz: number): Chunk {
  const c = chunkOf(id, cx, cz)
  if (id !== 'nature') return c
  const s = sightIn(cellOf(cx * CHUNK, SIGHT_CELL), cellOf(cz * CHUNK, SIGHT_CELL))
  if (!s) return c
  const here = (p: { x: number; z: number }) => cellOf(p.x, CHUNK) === cx && cellOf(p.z, CHUNK) === cz
  const things = c.things.filter((t) => Math.hypot(t.x - s.x, t.z - s.z) >= s.r)
  return { ...c, things: [...things, ...s.things.filter(here)], sight: here(s) ? s : null }
}
