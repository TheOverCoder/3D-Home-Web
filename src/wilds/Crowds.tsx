import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Vector3, type FogExp2 } from 'three'
import { waterMaterial } from '../farm/Stroll'
import { hazeReach, SHOWS } from '../farm/strollReach'
import { Parts, shadowPart, type PartDef } from '../lib/sculpt'
import { partGeometry } from '../models/structures'
import { poolWater } from '../models/wildwood'
import type { Thing } from './generate'
import { wilds } from './here'
import { KIND_MODELS } from './kindModels'
import { GROWS, kindsOf, reachOfKind, SMALL_REACH } from './kinds'
import { live, useWildsRev } from './live'
import { KINDS, type KindId, type WorldId } from './worlds'

// Everything that grows and stands round you in the wilds: a crowd a kind (one instanced draw a part, whatever is
// round you), each thing put only while the haze still shows it, with a soft shadow under it (nothing here casts into
// the sun's map). Put again when a chunk comes or goes, or you have walked a metre; between, nothing is worked out.

/** You walk this far before the crowds are looked at again (m): they are put this much further than they show. */
const STEP = 1
/** Room for the soft shadows. */
const SHADES = 420
const SIZE = new Vector3()

export function Crowds({ world }: { world: WorldId }) {
  const rev = useWildsRev((s) => s.rev)
  const water = useMemo(() => waterMaterial(), [])
  const { root, crowds, shades } = useMemo(() => {
    const root = new Group()
    root.name = 'wilds-crowds'
    const crowds = {} as Partial<Record<KindId, { parts: Parts; keys: string[] }>>
    for (const kind of kindsOf(world)) {
      const row = KIND_MODELS[kind]
      const model = row.model()
      const keys = Object.keys(model)
      const defs: Record<string, PartDef> = {}
      for (const k of keys) defs[k] = { geometry: partGeometry(model[k]), max: row.most, material: model[k].material, castShadow: false, receiveShadow: true }
      if (kind === 'pool') {
        keys.push('water')
        defs.water = { geometry: poolWater(), max: row.most, material: water.material, castShadow: false, receiveShadow: true }
      }
      const parts = new Parts(defs, `wilds-${kind}`)
      crowds[kind] = { parts, keys }
      root.add(parts.group)
    }
    const shades = new Parts({ shadow: shadowPart(SHADES, 0.24) }, 'wilds-shadows', false)
    root.add(shades.group)
    return { root, crowds, shades }
  }, [world, water])
  useEffect(
    () => () => {
      for (const c of Object.values(crowds)) c.parts.dispose()
      shades.dispose()
    },
    [crowds, shades],
  )
  useEffect(() => () => water.material.dispose(), [water])

  const put = useRef({ x: Infinity, z: 0, density: -1, rev: -1 })
  useFrame((state, dt) => {
    water.uniforms.waterTime.value += Math.min(dt, 0.1)
    const eye = state.camera.position
    const density = (state.scene.fog as FogExp2 | null)?.density ?? 0
    const was = put.current
    if (was.rev === rev && Math.hypot(eye.x - was.x, eye.z - was.z) < STEP && Math.abs(density - was.density) < 0.0005) return
    put.current = { x: eye.x, z: eye.z, density, rev }
    const byKind: Partial<Record<KindId, Thing[]>> = {}
    const small = Math.min(SMALL_REACH, hazeReach(density, SHOWS.small)) + STEP
    shades.begin()
    let n = 0
    for (const c of live.stream?.alive ?? [])
      for (const t of c.things) {
        const x = t.x - wilds.origin.x
        const z = t.z - wilds.origin.z
        const d = Math.hypot(x - eye.x, z - eye.z)
        if (d > reachOfKind(t.kind, density, STEP)) continue
        ;(byKind[t.kind] ??= []).push(t)
        const shade = KINDS[t.kind].shade
        if (!shade || d > small || n >= SHADES) continue
        n++
        shades.at(x, 0, z)
        shades.put('shadow', 0, 0.022, 0, 0, 0, 0, SIZE.set(shade * t.scale, 1, shade * t.scale))
      }
    shades.end()
    for (const [kind, { parts, keys }] of Object.entries(crowds) as [KindId, { parts: Parts; keys: string[] }][]) {
      const row = KIND_MODELS[kind]
      parts.begin()
      for (const t of (byKind[kind] ?? []).slice(0, row.most)) {
        const x = t.x - wilds.origin.x
        const z = t.z - wilds.origin.z
        const grown = KINDS[kind].shows === 'small' ? Math.min(1, Math.max(0.02, (SMALL_REACH - Math.hypot(x - eye.x, z - eye.z)) / GROWS)) : 1
        parts.at(x, 0, z, t.turn, t.scale * grown)
        for (const k of keys) parts.put(k, 0, 0, 0, 0, 0, 0, 1, row.tint?.part === k ? row.tint.colours[t.hue % row.tint.colours.length] : undefined)
      }
      parts.end()
    }
  })
  return <primitive object={root} />
}
