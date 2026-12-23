import { describe, expect, it } from 'vitest'
import type { Thing } from './generate'
import { KIND_MODELS } from './kindModels'
import { kindsOf, reachOfKind } from './kinds'
import { CHUNK } from './cells'
import { chunkWithSights } from './sights'
import { RING } from './stream'
import { WORLDS, WORLD_IDS, type KindId, type WorldId } from './worlds'

// Every crowd of the wilds holds as many as can be put at once (src/wilds/Crowds.tsx draws no more than it was made
// for): counted over places near the gate and far out.

/** The haze's density in play (src/scene/Lighting.tsx), on a world with its share. */
const DENSITY = 0.04

function most(world: WorldId, places: { x: number; z: number }[]): Partial<Record<KindId, number>> {
  const chunks = new Map<string, readonly Thing[]>()
  const things = (cx: number, cz: number) => {
    const id = `${cx},${cz}`
    let t = chunks.get(id)
    if (!t) chunks.set(id, (t = chunkWithSights(world, cx, cz).things))
    return t
  }
  const density = DENSITY * WORLDS[world].haze
  const top: Partial<Record<KindId, number>> = {}
  for (const p of places) {
    const n: Partial<Record<KindId, number>> = {}
    const [cx, cz] = [Math.floor(p.x / CHUNK), Math.floor(p.z / CHUNK)]
    for (let i = -RING; i <= RING; i++)
      for (let j = -RING; j <= RING; j++) for (const t of things(cx + i, cz + j)) if (Math.hypot(t.x - p.x, t.z - p.z) <= reachOfKind(t.kind, density, 1)) n[t.kind] = (n[t.kind] ?? 0) + 1
    for (const k of Object.keys(n) as KindId[]) top[k] = Math.max(top[k] ?? 0, n[k]!)
  }
  return top
}

describe('the wilds’ crowds', () => {
  it.each(WORLD_IDS)('hold all of what can stand round you in the %s', (world) => {
    const places = []
    for (const from of [0, 40_000]) for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) places.push({ x: from + (i - 12) * 21, z: (j - 12) * 21 })
    const kinds = kindsOf(world)
    for (const [k, n] of Object.entries(most(world, places)) as [KindId, number][]) {
      expect(kinds, k).toContain(k)
      expect(n, `${k}: ${n} at once`).toBeLessThanOrEqual(KIND_MODELS[k].most)
    }
  })
})
