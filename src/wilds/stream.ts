import { CHUNK, cellOf } from './cells'
import type { Chunk } from './generate'
import { chunkWithSights } from './sights'
import type { WorldId } from './worlds'

// The chunks round you: seven by seven of them, made nearest first, one a frame at most, and kept a while after you leave
// them (walking back over a border makes nothing again). Data only — the crowds are put from it (./Wilds.tsx) — so a
// chunk costs well under a millisecond and nothing is downloaded, compiled or uploaded as you walk.

/** Chunks alive on each side of yours: 3 is seven by seven, so there is always more than 96 m of world made round you. */
export const RING = 3
/** Chunks kept in memory. */
const KEPT = 110
/** The scene's origin moves (by whole cells) once you are this far from it (m): a graphics card counts in single
 *  precision, and a world with no end must not shake at its far end. */
export const RECENTRE = 4096

export class Stream {
  private made = new Map<string, Chunk>()
  private cx = NaN
  private cz = NaN
  /** the chunks alive now, nearest first; made again when one comes or goes */
  alive: Chunk[] = []
  /** goes up whenever `alive` changes */
  version = 0

  constructor(
    readonly world: WorldId,
    private readonly make: typeof chunkWithSights = chunkWithSights,
  ) {}

  /** Brings what is alive up to date with you at a point of the world (metres); at most `most` chunks are made now.
   *  Whether anything changed. */
  update(x: number, z: number, most = 1): boolean {
    const cx = cellOf(x, CHUNK)
    const cz = cellOf(z, CHUNK)
    const moved = cx !== this.cx || cz !== this.cz
    if (!moved && this.alive.length === (RING * 2 + 1) ** 2) return false
    this.cx = cx
    this.cz = cz
    const want: [number, number, number][] = []
    for (let i = -RING; i <= RING; i++) for (let j = -RING; j <= RING; j++) want.push([cx + i, cz + j, Math.hypot((cx + i + 0.5) * CHUNK - x, (cz + j + 0.5) * CHUNK - z)])
    want.sort((a, b) => a[2] - b[2])
    const next: Chunk[] = []
    let left = most
    for (const [i, j] of want) {
      const key = `${i},${j}`
      let c = this.made.get(key)
      if (c) {
        // (the newest asked for last: the oldest is let go first)
        this.made.delete(key)
        this.made.set(key, c)
      } else if (left > 0) {
        left--
        c = this.make(this.world, i, j)
        this.made.set(key, c)
      }
      if (c) next.push(c)
    }
    for (const key of this.made.keys()) {
      if (this.made.size <= KEPT) break
      this.made.delete(key)
    }
    const same = next.length === this.alive.length && next.every((c) => this.alive.includes(c))
    this.alive = next
    if (!same) this.version++
    return !same || moved
  }

  /** Every chunk round a point, now (behind the curtain, and for the tests). */
  settle(x: number, z: number) {
    this.update(x, z, Infinity)
    return this
  }

  /** The chunks you may bump into: yours and the eight round it. */
  near(): Chunk[] {
    return this.alive.filter((c) => Math.abs(c.cx - this.cx) <= 1 && Math.abs(c.cz - this.cz) <= 1)
  }

  /** How many chunks are kept (for the tests). */
  get kept() {
    return this.made.size
  }
}

/** Where the scene's origin should be for you at a point of the world: where it is, until you are `RECENTRE` metres
 *  from it; then the corner of the chunk you stand in. */
export function originFor(origin: { x: number; z: number }, x: number, z: number): { x: number; z: number } {
  if (Math.abs(x - origin.x) < RECENTRE && Math.abs(z - origin.z) < RECENTRE) return origin
  return { x: cellOf(x, CHUNK) * CHUNK, z: cellOf(z, CHUNK) * CHUNK }
}
