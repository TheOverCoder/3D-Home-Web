import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color } from 'three'
import { Parts } from '../lib/sculpt'
import { coverClump } from '../models/wildwood'
import { partGeometry } from '../models/structures'
import { hash } from './cells'
import { bare } from './bare'
import { groundAt } from './generate'
import { wilds } from './here'
import { live, useWildsRev } from './live'
import { WORLDS, type WorldId } from './worlds'

// What covers the ground near you: a clump of grass (or the desert's dry stalks) in most cells of a fine grid, in the
// ground's own colour, growing up out of it as you come nearer. For the eye only: it is worked out from where you are
// and is no part of the world (./generate.ts), so it may change at any time. One draw.

/** The grid (m), how far it is put, and where it starts to shrink into the ground. */
const CELL = 1
const REACH = 25
const FULL = 15
const MOST = Math.ceil((Math.PI * (REACH + 1) ** 2) / CELL ** 2)
const TINT = new Color()
const OTHER = new Color()

export function Cover({ world }: { world: WorldId }) {
  const rev = useWildsRev((s) => s.rev)
  const row = WORLDS[world]
  const parts = useMemo(() => {
    const { clump } = coverClump()
    return new Parts({ clump: { geometry: partGeometry(clump), max: MOST, material: clump.material, castShadow: false, receiveShadow: true } }, 'wilds-cover')
  }, [])
  useEffect(() => () => parts.dispose(), [parts])
  const moods = useMemo(() => row.ground.moods.map((m) => m.map((c) => new Color(c))), [row])
  const put = useRef({ x: Infinity, z: 0, rev: -1 })
  useFrame((state) => {
    const eye = state.camera.position
    const was = put.current
    if (wilds.inside !== null || (was.rev === rev && Math.hypot(eye.x - was.x, eye.z - was.z) < 0.8)) return
    put.current = { x: eye.x, z: eye.z, rev }
    const wx = eye.x + wilds.origin.x
    const wz = eye.z + wilds.origin.z
    const sites = (live.stream?.alive ?? []).flatMap((c) => (c.site ? [c.site] : []))
    const sights = (live.stream?.alive ?? []).flatMap((c) => (c.sight ? [c.sight] : []))
    const n = Math.ceil(REACH / CELL)
    const [cx, cz] = [Math.floor(wx / CELL), Math.floor(wz / CELL)]
    parts.begin()
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const h = hash(row.seed, cx + i, cz + j, 907)
        const x = (cx + i + (h & 255) / 255) * CELL
        const z = (cz + j + ((h >>> 8) & 255) / 255) * CELL
        const d = Math.hypot(x - wx, z - wz)
        if (d > REACH || ((h >>> 16) & 255) / 255 > row.cover || bare(world, x, z, sites, sights)) continue
        const g = groundAt(world, x, z)
        const of = (mood: number, out: Color) => out.copy(moods[mood][0]).lerp(moods[mood][1], g.k)
        const c = of(g.from, TINT).lerp(of(g.to, OTHER), g.m)
        const grown = Math.min(1, (REACH - d) / (REACH - FULL))
        const size = (0.7 + ((h >>> 24) & 127) / 200) * grown
        parts.at(x - wilds.origin.x, 0, z - wilds.origin.z, (h >>> 4) & 7, size)
        parts.put('clump', 0, 0, 0, 0, 0, 0, 1, c.multiplyScalar(0.94 + ((h >>> 12) & 15) / 90))
      }
    parts.end()
  })
  return <primitive object={parts.group} />
}
