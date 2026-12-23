import type { ProduceId } from '../farm/data'
import { CHUNK, SITE, cellOf, dice, roll } from './cells'
import { blocksOf, chunkOf, siteIn, sitesNear, type Site } from './generate'
import { WORLDS, type SiteId, type WorldId } from './worlds'

// What a player finds in the wilds, by name: the glades you plant in and the small things you pick (the wild country),
// the landmarks the album knows, and where a challenge of the desert is laid. The farm's rules (src/farm/wilds.ts) and
// the scene (./Wilds.tsx) both ask here, so neither knows how a world is made. A glade a farm planted is in its save by
// its cell: `places.test.ts` holds where they are, for a changed generator would lose what players planted.

/** A cell as the save writes it: "x,z". */
export type CellId = string
export const cellId = (x: number, z: number): CellId => `${x},${z}`
/** A cell read back, whole and within the save's bounds; null: not one. */
export function cellFrom(id: unknown): { x: number; z: number } | null {
  const m = typeof id === 'string' ? /^(-?\d{1,6}),(-?\d{1,6})$/.exec(id) : null
  if (!m) return null
  const x = Number(m[1])
  const z = Number(m[2])
  return cellId(x, z) === id ? { x, z } : null
}

/** The sites a farm's album remembers seeing (every site but the glades). */
export type LandmarkId = Exclude<SiteId, 'glade'>
export const LANDMARKS: readonly LandmarkId[] = ['oasis', 'camp', 'hamlet', 'pond', 'grove']

/** The glade in a site's cell of the wild country, or null: there is none there. */
export function gladeAt(id: CellId): Site | null {
  const c = cellFrom(id)
  const s = c && siteIn('nature', c.x, c.z)
  return s && s.kind === 'glade' ? s : null
}

/** The glades within `reach` metres, nearest first. */
export const gladesNear = (x: number, z: number, reach: number) => sitesNear('nature', x, z, reach).filter((s) => s.kind === 'glade')

/** The landmark whose ground a point is on (or just by it), or null. */
export function landmarkAt(world: WorldId, x: number, z: number): LandmarkId | null {
  const s = siteIn(world, cellOf(x, SITE), cellOf(z, SITE))
  return s && s.kind !== 'glade' && Math.hypot(s.x - x, s.z - z) < s.r + 4 ? s.kind : null
}

/** Open ground: nothing you bump into stands within `clear` metres, and it is in no site and not by the gate. */
export function openGround(world: WorldId, x: number, z: number, clear: number): boolean {
  if (Math.hypot(x, z) < WORLDS[world].clear) return false
  const s = siteIn(world, cellOf(x, SITE), cellOf(z, SITE))
  if (s && Math.hypot(s.x - x, s.z - z) < s.r + clear) return false
  const cx = cellOf(x, CHUNK)
  const cz = cellOf(z, CHUNK)
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) for (const t of chunkOf(world, cx + i, cz + j).things) for (const b of blocksOf(t)) if (Math.hypot(b.x - x, b.z - z) < b.r + clear) return false
  return true
}

/** The nearest open ground to a point (looked for in widening rings round it). */
function openNear(world: WorldId, x: number, z: number, clear: number): { x: number; z: number } {
  for (let r = 0; r < 40; r += 2) {
    const n = r === 0 ? 1 : 8
    for (let k = 0; k < n; k++) {
      const p = { x: x + Math.sin((k / n) * Math.PI * 2) * r, z: z + Math.cos((k / n) * Math.PI * 2) * r }
      if (openGround(world, p.x, p.z, clear)) return p
    }
  }
  return { x, z }
}

export interface Forage {
  /** its chunk */
  id: CellId
  x: number
  z: number
  good: Extract<ProduceId, 'mushroom' | 'blueberry' | 'raspberry' | 'log'>
  n: number
}
const FORAGE: readonly { good: Forage['good']; n: number; share: number }[] = [
  { good: 'mushroom', n: 2, share: 0.4 },
  { good: 'blueberry', n: 3, share: 0.25 },
  { good: 'raspberry', n: 3, share: 0.25 },
  { good: 'log', n: 1, share: 0.1 },
]
/** The share of the wild country's chunks that hold a small thing to pick. */
const FORAGE_SHARE = 0.22

/** Where a chunk of the wild country would have its small thing to pick, whether or not the ground there is open, or
 *  null: what comes into the country later keeps clear of all of these (./sights.ts). */
export function forageSpot(id: CellId): Forage | null {
  const c = cellFrom(id)
  if (!c) return null
  const { seed } = WORLDS.nature
  if (roll(seed, c.x, c.z, 301) >= FORAGE_SHARE) return null
  let v = roll(seed, c.x, c.z, 302)
  const row = FORAGE.find((f) => (v -= f.share) < 0) ?? FORAGE[0]
  const x = (c.x + 0.15 + roll(seed, c.x, c.z, 303) * 0.7) * CHUNK
  const z = (c.z + 0.15 + roll(seed, c.x, c.z, 304) * 0.7) * CHUNK
  return { id, x, z, good: row.good, n: row.n }
}

/** The small thing to pick in a chunk of the wild country, or null. */
export function forageAt(id: CellId): Forage | null {
  const f = forageSpot(id)
  // (never moved to open ground: a chunk whose spot is taken has none, so it stays in its own chunk)
  return f && openGround('nature', f.x, f.z, 0.7) ? f : null
}

/** How many camels stray, and how far from the gate the desert's challenges are laid (m). */
export const CAMELS = 5
export const STRAY = { from: 60, to: 200 } as const
export const BURIED = { from: 90, to: 180 } as const

/** Where a challenge of the desert is laid, from its own seed (saved with it): the camels that strayed, each its own way
 *  out, and the buried chest. All on open ground. */
export function desertSites(seed: number): { camels: { x: number; z: number }[]; chest: { x: number; z: number } } {
  const d = dice(seed, 0, 0, 401)
  const from = d() * Math.PI * 2
  const out = (a: number, r: number, clear: number) => openNear('desert', Math.sin(a) * r, Math.cos(a) * r, clear)
  const camels = Array.from({ length: CAMELS }, (_, k) => out(from + ((k + d() * 0.5) / CAMELS) * Math.PI * 1.5, STRAY.from + ((k * 2) % CAMELS) * ((STRAY.to - STRAY.from) / CAMELS) + d() * 24, 1.6))
  return { camels, chest: out(d() * Math.PI * 2, BURIED.from + d() * (BURIED.to - BURIED.from), 1.4) }
}

/** Where the last of the caravan's lamps stands: by the camp's fire, clear of all that is there (./Desert.tsx, CAMP). */
export const CAMP_LAMP = { x: -1.6, z: 2.8 } as const
/** Each leg of the trail as an angle of its ring: the first lamp stands in sight of the camp, each next one a little
 *  farther and round a bend, the last back at the camp: a leg for each of WILDS.lamps, a whole turn in all. */
const LEGS = [22, 40, 47, 53, 59, 66, 73].map((a) => (a * Math.PI) / 180)
/** The ring's radius (m: from, to), the ground kept clear about a lamp, and how much longer each leg is at least. */
export const RING = { from: 62, to: 68, clear: 1.6, more: 1 } as const

/** Where the caravan's lamps stand, in the order they are lit, from the run's seed: a ring laid any way round out of the
 *  camp and back to it. Each on open ground; laid again (a few times at most) where a site in the way has pushed one so
 *  far that a leg would be no longer than the one before. */
export function trailLamps(seed: number): { x: number; z: number }[] {
  const d = dice(seed, 0, 0, 402)
  let best: { x: number; z: number }[] = []
  let least = -Infinity
  for (let k = 0; k < 24 && least < RING.more; k++) {
    const r = RING.from + d() * (RING.to - RING.from)
    const out = d() * Math.PI * 2
    const way = d() < 0.5 ? 1 : -1
    const middle = { x: CAMP_LAMP.x + Math.sin(out) * r, z: CAMP_LAMP.z + Math.cos(out) * r }
    let a = out + Math.PI
    const lamps = LEGS.map((leg, i) => {
      a += leg * way
      return i === LEGS.length - 1 ? { ...CAMP_LAMP } : openNear('desert', middle.x + Math.sin(a) * r, middle.z + Math.cos(a) * r, RING.clear)
    })
    const legs = lamps.map((l, i) => Math.hypot(l.x - (lamps[i - 1] ?? CAMP_LAMP).x, l.z - (lamps[i - 1] ?? CAMP_LAMP).z))
    const grows = Math.min(...legs.slice(1).map((m, i) => m - legs[i]))
    if (grows > least) {
      best = lamps
      least = grows
    }
  }
  return best
}
