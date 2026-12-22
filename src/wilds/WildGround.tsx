import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, CuboidCollider, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial, Vector2 } from 'three'
import { surface } from '../lib/proceduralTextures'
import { CHUNK } from './cells'
import { blocksOf, groundAt } from './generate'
import { COTTAGE, wilds } from './here'
import { live, useWildsRev } from './live'
import { WORLDS, type WorldId, type WorldRow } from './worlds'

// The ground of a world: one flat sheet that goes with you a chunk at a time, its colour worked out from where it is
// (the moods, and their patches), its grain fixed to the world, its last row drawn out past the haze to the horizon.
// Under it a slab you stand on, and round you what you bump into: the trunks, rocks and walls of the nine chunks
// nearest you.

/** The sheet's lines each way from its middle (m): fine near you, coarse in the haze, and out to the horizon. */
const LINES = (() => {
  const half: number[] = []
  for (let v = 4; v <= 48; v += 4) half.push(v)
  for (let v = 56; v <= 96; v += 8) half.push(v)
  half.push(900)
  return [...half.map((v) => -v).reverse(), 0, ...half]
})()
/** The grain's repeats in a chunk (whole, so it stays put as the sheet moves). */
const GRAIN = { grass: 10, stone: 8 } as const
const TINT = new Color()
const MIXED = new Color()

/** The wind's ripples on the sand (whole numbers of them to a repeat, so they too stay put as the sheet moves), fading
 *  out where they would be finer than a pixel. */
const RIPPLES = `	vec2 at = vMapUv * 6.2831853;
	float r = at.x * 9.0 + at.y * 4.0 + sin( at.x * 0.5 ) * 2.2 + sin( at.y + sin( at.x ) ) * 1.6;
	float fine = 1.0 - smoothstep( 0.6, 2.2, fwidth( r ) );
	diffuseColor.rgb *= 1.0 + fine * 0.075 * sin( r );
`

/** A sheet's material: the vertices' colour, with the grain's light and dark on it (not its colour). */
function groundMaterial({ grain, ripples, ground }: WorldRow) {
  const s = surface(ground.surface, 1, 1)
  const m = new MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, normalScale: new Vector2(grain, grain), roughnessMap: s.roughnessMap, roughness: 1, vertexColors: true })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `{
	vec3 grey = vec3( 0.3, 0.59, 0.11 );
	float mean = max( dot( textureLod( map, vMapUv, 12.0 ).rgb, grey ), 0.02 );
	diffuseColor.rgb *= mix( 1.0, clamp( dot( texture2D( map, vMapUv ).rgb, grey ) / mean, 0.55, 1.5 ), ${grain.toFixed(2)} );
${ripples ? RIPPLES : ''}}`,
    )
  }
  m.customProgramCacheKey = () => `wilds-ground-v2|${grain}|${!!ripples}`
  return m
}

export function WildGround({ world }: { world: WorldId }) {
  const rev = useWildsRev((s) => s.rev)
  const row = WORLDS[world]
  const mesh = useMemo(() => {
    const n = LINES.length
    const p = new Float32Array(n * n * 3)
    const uv = new Float32Array(n * n * 2)
    const up = new Float32Array(n * n * 3)
    const idx: number[] = []
    const per = GRAIN[row.ground.surface] / CHUNK
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i
        p.set([LINES[i], 0, LINES[j]], k * 3)
        up.set([0, 1, 0], k * 3)
        uv.set([LINES[i] * per, -LINES[j] * per], k * 2)
        if (i && j) idx.push(k - n - 1, k - 1, k, k - n - 1, k, k - n)
      }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(p, 3))
    g.setAttribute('normal', new BufferAttribute(up, 3))
    g.setAttribute('uv', new BufferAttribute(uv, 2))
    g.setAttribute('color', new BufferAttribute(new Float32Array(n * n * 3), 3))
    g.setIndex(idx)
    const m = new Mesh(g, groundMaterial(row))
    m.name = 'wilds-ground'
    m.receiveShadow = true
    m.frustumCulled = false
    return m
  }, [row])
  useEffect(
    () => () => {
      mesh.geometry.dispose()
      ;(mesh.material as MeshStandardMaterial).dispose()
    },
    [mesh],
  )
  const moods = useMemo(() => row.ground.moods.map((m) => m.map((c) => new Color(c))), [row])
  // the colours worked out so far, by the point of the world they are of: walking on asks only for the new row
  const known = useMemo(() => ({ world, at: new Map<string, [number, number, number]>() }), [world])
  const done = useRef<{ rev: number; mesh: Mesh | null }>({ rev: -1, mesh: null })
  const slab = useRef<RapierRigidBody>(null)
  const lay = () => {
    const { x, z } = wilds.at
    mesh.position.set(x, -0.03, z)
    const colour = mesh.geometry.getAttribute('color') as BufferAttribute
    if (known.at.size > 12_000) known.at.clear()
    LINES.forEach((lz, j) =>
      LINES.forEach((lx, i) => {
        // (the outermost row, lost in the haze, takes the colour of the one before it)
        const wx = x + wilds.origin.x + Math.max(-96, Math.min(96, lx))
        const wz = z + wilds.origin.z + Math.max(-96, Math.min(96, lz))
        const key = `${wx},${wz}`
        let c = known.at.get(key)
        if (!c) {
          const g = groundAt(world, wx, wz)
          const of = (mood: number, out: Color) => out.copy(moods[mood][0]).lerp(moods[mood][1], g.k)
          c = of(g.from, TINT).lerp(of(g.to, MIXED), g.m).toArray() as [number, number, number]
          known.at.set(key, c)
        }
        colour.setXYZ(j * LINES.length + i, c[0], c[1], c[2])
      }),
    )
    colour.needsUpdate = true
  }
  useFrame(() => {
    if (done.current.rev === rev && done.current.mesh === mesh) return
    done.current = { rev, mesh }
    if (wilds.inside === null) lay()
    const b = slab.current
    if (b) b.setTranslation(wilds.inside === null ? { x: wilds.at.x, y: 0, z: wilds.at.z } : { x: (COTTAGE.minX + COTTAGE.maxX) / 2, y: 0, z: (COTTAGE.minZ + COTTAGE.maxZ) / 2 }, true)
  })
  return (
    <>
      <primitive object={mesh} />
      <RigidBody ref={slab} type="fixed" colliders={false} position={[wilds.at.x, 0, wilds.at.z]}>
        <CuboidCollider args={[120, 0.25, 120]} position={[0, -0.27, 0]} />
      </RigidBody>
      <Blocks />
    </>
  )
}

/** What you bump into round you: a fixed body a chunk, made as it comes near and let go as you leave it. */
function Blocks() {
  const rev = useWildsRev((s) => s.rev)
  const { world, rapier } = useRapier()
  const made = useRef(new Map<string, ReturnType<typeof world.createRigidBody>>())
  const at = useRef('')
  useEffect(() => {
    const bodies = made.current
    const origin = `${wilds.origin.x},${wilds.origin.z}`
    const near = live.stream?.near() ?? []
    const keep = new Set(near.map((c) => `${c.cx},${c.cz}`))
    for (const [key, body] of bodies)
      if (!keep.has(key) || at.current !== origin) {
        world.removeRigidBody(body)
        bodies.delete(key)
      }
    at.current = origin
    for (const c of near) {
      const key = `${c.cx},${c.cz}`
      if (bodies.has(key)) continue
      const body = world.createRigidBody(rapier.RigidBodyDesc.fixed())
      for (const t of c.things) for (const b of blocksOf(t)) world.createCollider(rapier.ColliderDesc.cylinder(1.5, b.r).setTranslation(b.x - wilds.origin.x, 1.5, b.z - wilds.origin.z), body)
      bodies.set(key, body)
    }
  }, [rev, world, rapier])
  useEffect(() => {
    const bodies = made.current
    return () => {
      for (const b of bodies.values()) world.removeRigidBody(b)
      bodies.clear()
    }
  }, [world])
  return null
}
