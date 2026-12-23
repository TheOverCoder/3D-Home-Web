import { CHUNK, SITE, cellOf, dice, field, hash, roll } from './cells'
import type { Sight } from './sights'
import { CHUNK_MOST, KINDS, WORLDS, type KindId, type SiteId, type WorldId, type WorldRow } from './worlds'

// A chunk of a world, worked out from its place alone (pure: the same chunk whenever, in whatever order, on whatever
// device): the site its cell may hold, and what is thrown over the ground between. Positions are the world's metres, as
// doubles; the scene's are these less its origin (./stream.ts).

export interface Thing {
  kind: KindId
  x: number
  z: number
  /** which way it faces (radians about y; 0 along +z) and how big it is */
  turn: number
  scale: number
  /** a whole number to choose a colour or a look by */
  hue: number
}

export interface Site {
  /** its cell, as the save names it: "x,z" */
  id: string
  kind: SiteId
  x: number
  z: number
  /** how far it reaches: nothing of the scatter stands in it */
  r: number
  things: Thing[]
}

export interface Chunk {
  cx: number
  cz: number
  things: Thing[]
  /** the site whose middle is in this chunk */
  site: Site | null
  /** the sight whose middle is in this chunk, in a chunk the scene has (./sights.ts: `chunkOf` knows of none) */
  sight?: Sight | null
}

const SALT = { mood: 11, site: 23, siteKind: 29, layer: 101, ground: 71 }

/** How far a site may reach (m): kept inside its cell. */
const SITE_R: Record<SiteId, number> = { oasis: 11, camp: 9, hamlet: 15, glade: 6.5, pond: 7.5, grove: 11 }

/** Which mood a point is in: 0 at the first, 1 at the second… and between them, their share of each (a point near a
 *  border is thrown to one or the other, so two moods' things mix over the band). */
export function moodAt(w: WorldRow, x: number, z: number): number {
  const n = w.ground.moods.length - 1
  // (the field gathers round its middle: spread, so the first and the last mood have ground of their own)
  const v = (field(w.seed, x, z, w.mood, SALT.mood) - 0.5) * 2.1 + 0.5
  return Math.max(0, Math.min(n, v * (n + 1) - 0.5))
}

/** The ground's colour at a point: `m` of the way from mood `from` to mood `to`, and in each `k` of the way from its
 *  bare ground to its patches. */
export function groundAt(id: WorldId, x: number, z: number): { from: number; to: number; m: number; k: number } {
  const w = WORLDS[id]
  const mood = moodAt(w, x, z)
  const from = Math.min(w.ground.moods.length - 2, Math.floor(mood))
  return { from, to: from + 1, m: mood - from, k: Math.max(0, Math.min(1, (field(w.seed, x, z, 26, SALT.ground) - 0.35) * 3)) }
}

const RING = Math.PI * 2

/** What stands in a site, from its middle out. */
export function furnish(kind: SiteId, x: number, z: number, d: () => number): Thing[] {
  const out: Thing[] = []
  const put = (k: KindId, a: number, r: number, turn = d() * RING, scale = 0.9 + d() * 0.25) =>
    out.push({ kind: k, x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, turn, scale, hue: Math.floor(d() * 97) })
  const start = d() * RING
  if (kind === 'oasis') {
    put('pool', 0, 0, start, 1.15)
    for (let i = 0; i < 9; i++) put('palm', start + (i / 9) * RING + d() * 0.3, 5.4 + d() * 3.6)
    for (let i = 0; i < 14; i++) put('reeds', start + (i / 14) * RING + d() * 0.2, 4.1 + d() * 0.7)
    for (let i = 0; i < 6; i++) put('tuft', d() * RING, 6 + d() * 4)
    for (let i = 0; i < 2; i++) put('camel', start + 1 + i * 0.75, 8.6)
  } else if (kind === 'camp') {
    put('fire', 0, 0)
    // (a tent's opening faces the fire)
    for (let i = 0; i < 3; i++) {
      const a = start + (i / 3) * RING * 0.72
      put('tent', a, 5.8, a + Math.PI, 1)
      put('jar', a + 0.52, 4.6)
    }
    for (let i = 0; i < 3; i++) put('camel', start - 0.55 - i * 0.42, 6.6 + d())
    put('palm', start - 1.75, 7.4)
  } else if (kind === 'hamlet') {
    put('well', 0, 0)
    const houses: KindId[] = ['house-flat', 'house-dome', 'house-two', 'house-flat', 'house-dome']
    const n = 4 + Math.floor(d() * 2)
    for (let i = 0; i < n; i++) {
      const a = start + ((i + 0.5) / (n + 0.6)) * RING
      put(houses[(i + Math.floor(start * 3)) % houses.length], a, 9.8, a + Math.PI, 1)
      put('jar', a + 0.34, 6.9)
    }
    for (let i = 0; i < 3; i++) put('palm', start + ((i + 0.05) / 3) * RING, 5 + d() * 0.8)
    put('camel', start - 0.2, 7.6)
  } else if (kind === 'glade') {
    // (the ground to plant is drawn by what is planted there: ./Glades.tsx)
    for (let i = 0; i < 16; i++) put('flowers', start + (i / 16) * RING, 4 + d() * 1.6)
    for (let i = 0; i < 5; i++) put('bush', start + 0.4 + (i / 5) * RING * 0.82, 5.3 + d() * 0.4)
    put('log', start, 3.6, start + Math.PI / 2, 1)
  } else if (kind === 'pond') {
    put('pool', 0, 0, start, 1.4)
    for (let i = 0; i < 18; i++) put('reeds', start + (i / 18) * RING * 0.7, 4.8 + d() * 0.6)
    for (let i = 0; i < 6; i++) put('rock-flat', d() * RING, 5 + d() * 1)
    for (let i = 0; i < 2; i++) put('birch', start - 0.7 - i * 0.9, 6.6)
  } else {
    // a grove: great old trees in a ring round a stone
    put('rock', 0, 0, start, 1.7)
    for (let i = 0; i < 6; i++) put(i % 2 ? 'oak' : 'birch', start + (i / 6) * RING, 7.6 + d() * 1.2, d() * RING, 1.2 + d() * 0.2)
    for (let i = 0; i < 8; i++) put('fern', d() * RING, 2 + d() * 3)
  }
  return out
}

/** The site in a cell of `SITE` metres (none in the cells round the middle, but for the one each world promises near
 *  its gate). */
export function siteIn(id: WorldId, sx: number, sz: number): Site | null {
  const w = WORLDS[id]
  const first = promised(w)
  const here = first && first.sx === sx && first.sz === sz
  let kind: SiteId | null = here ? first.kind : null
  if (!kind) {
    // the four cells that meet in the middle are the world's own (the gate, the camp, the village)
    if (sx >= -1 && sx <= 0 && sz >= -1 && sz <= 0) return null
    let v = roll(w.seed, sx, sz, SALT.siteKind)
    for (const [k, share] of Object.entries(w.sites) as [SiteId, number][]) {
      if (v < share) {
        kind = k
        break
      }
      v -= share
    }
    if (!kind) return null
  }
  const d = dice(w.seed, sx, sz, SALT.site)
  const r = SITE_R[kind]
  const x = sx * SITE + r + d() * (SITE - 2 * r)
  const z = sz * SITE + r + d() * (SITE - 2 * r)
  return { id: `${sx},${sz}`, kind, x, z, r, things: furnish(kind, x, z, d) }
}

/** The site a world always has beside the middle, so the first walk out finds one: straight ahead as you come out. */
function promised(w: WorldRow): { sx: number; sz: number; kind: SiteId } | null {
  const kind = w.id === 'desert' ? 'oasis' : w.id === 'nature' ? 'glade' : null
  return kind ? { sx: 0, sz: 1, kind } : null
}

/** The site whose cell a chunk is in. */
export const siteOfChunk = (id: WorldId, cx: number, cz: number) => siteIn(id, cellOf(cx * CHUNK, SITE), cellOf(cz * CHUNK, SITE))

/** The chunk at a cell of the chunks' grid. */
export function chunkOf(id: WorldId, cx: number, cz: number): Chunk {
  const w = WORLDS[id]
  const x0 = cx * CHUNK
  const z0 = cz * CHUNK
  const inChunk = (p: { x: number; z: number }) => cellOf(p.x, CHUNK) === cx && cellOf(p.z, CHUNK) === cz
  const site = siteOfChunk(id, cx, cz)
  const things: Thing[] = site ? site.things.filter(inChunk) : []
  // what is big enough to keep clear of (a trunk, a rock), of this chunk's own
  const big: { x: number; z: number; room: number }[] = []
  w.layers.forEach((layer, l) => {
    const n = CHUNK / layer.every
    const salt = SALT.layer * (l + 1)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        if (things.length >= CHUNK_MOST) return
        const gx = cx * n + i
        const gz = cz * n + j
        // (within its cell, a tenth off its sides: two of a layer never stand in one another at the border of two chunks)
        const x = x0 + (i + 0.1 + roll(w.seed, gx, gz, salt) * 0.8) * layer.every
        const z = z0 + (j + 0.1 + roll(w.seed, gx, gz, salt + 1) * 0.8) * layer.every
        const near = Math.hypot(x, z)
        if (near < w.clear) continue
        if (site && Math.hypot(x - site.x, z - site.z) < site.r + 1) continue
        const mood = moodAt(w, x, z)
        const of = layer.of[Math.min(layer.of.length - 1, Math.floor(mood + roll(w.seed, gx, gz, salt + 2)))]
        const thick = Math.max(0, Math.min(1, (field(w.seed, x, z, layer.patch, salt + 3) - 0.34) * 3.4))
        let v = roll(w.seed, gx, gz, salt + 5)
        for (const [kind, share] of Object.entries(of) as [KindId, number][]) {
          const p = share * (0.12 + 0.88 * thick)
          if (v >= p) {
            v -= p
            continue
          }
          const scale = layer.scale[0] + roll(w.seed, gx, gz, salt + 6) * (layer.scale[1] - layer.scale[0])
          const room = KINDS[kind].room * scale
          // clear of the bigger things, of the chunk's own sides where it is big itself, and of the middle
          if (near < w.clear + room) break
          if (big.some((b) => Math.hypot(b.x - x, b.z - z) < b.room + (KINDS[kind].blocks ? room * 0.6 : 0.15))) break
          things.push({ kind, x, z, turn: roll(w.seed, gx, gz, salt + 7) * RING, scale, hue: hash(w.seed, gx, gz, salt + 8) % 97 })
          if (KINDS[kind].blocks) big.push({ x, z, room: room * 0.6 })
          break
        }
      }
  })
  return { cx, cz, things, site: site && inChunk(site) ? site : null }
}

/** What you bump into of a thing, as circles in the world. */
export function blocksOf(t: Thing): { x: number; z: number; r: number }[] {
  const rows = KINDS[t.kind].blocks
  if (!rows) return []
  const c = Math.cos(t.turn)
  const s = Math.sin(t.turn)
  return rows.map(([x, z, r]) => ({ x: t.x + (x * c + z * s) * t.scale, z: t.z + (z * c - x * s) * t.scale, r: r * t.scale }))
}

/** The sites within `reach` metres of a point, nearest first: what a challenge is laid among, what a compass may show. */
export function sitesNear(id: WorldId, x: number, z: number, reach: number): Site[] {
  const out: Site[] = []
  for (let sx = cellOf(x - reach, SITE); sx <= cellOf(x + reach, SITE); sx++)
    for (let sz = cellOf(z - reach, SITE); sz <= cellOf(z + reach, SITE); sz++) {
      const s = siteIn(id, sx, sz)
      if (s && Math.hypot(s.x - x, s.z - z) <= reach) out.push(s)
    }
  return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
}
