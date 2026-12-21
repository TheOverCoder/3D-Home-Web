import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { Color, Group, MeshStandardMaterial, Vector3 } from 'three'
import { hearWater } from '../audio/ambience'
import {
  BENCH_HALF,
  DECKS,
  FALL,
  LAMP_POST,
  ROCK,
  STREET,
  STROLL_BENCHES,
  STROLL_LAMPS,
  STROLL_POSTS,
  STROLL_TREES,
  bankRocks,
  flowerSpots,
  pondPlants,
  wetBlocksOnce,
  type StrollTree,
} from '../data/stroll'
import { debugSet } from '../lib/debug'
import { onHere } from '../lib/quiet'
import { floorHere } from '../lib/world'
import { Parts, shadowPart, type PartDef } from '../lib/sculpt'
import { bankRock, fallsRock, lilyPad, reedModel, strollGround, strollWood, streetPiece, waterGeometry, wildflower } from '../models/stroll'
import { partGeometry, structureParts, type Structure } from '../models/structures'
import { bigTreeModel } from '../models/trees'
import { decorModel } from './decorModels'
import { glowLevel, lightPool } from './decorScene'
import { LAMP_LIGHT, litLamps, setWorldLamps, type LampSpot } from './lampLight'
import type { SeasonId } from './season'
import { seasonNow } from './state'
import { strollersNow, useStrollers } from './strollPeople'
import { STROLLERS } from './strollers'

// The world outside the farm (src/data/stroll.ts lays it out, src/models/stroll.ts shapes it): the street at the lane's
// west end, running on into the haze both ways, and the brook's park across it — a waterfall, a brook under a
// footbridge down to a pond, a meadow of flowers, paths, benches, lamp posts and trees. All of it stands still, so it
// is put once: the street as one short piece many times, the stones, trees, benches, lamps, flowers and reeds as
// crowds (each model left out of a frame it is not in, far ones as lighter copies), none of it casting into the sun's
// map (it lies outside the sun's box: a soft shadow under each instead). Only the water moves (a clock in its
// material, run on in the frame), the flowers change with the season (their colours; none bloom in winter, when the
// pond freezes over), and the lamp posts light up in the evening as the farm's own do (src/farm/lampLight.ts). The
// people walking about are src/farm/strollPeople.ts. Nothing here is saved, and nothing here is a rule of play.

/** A crowd of a structure's model standing at each of `at` (turned by `heading`, scaled by `scale`), casting nothing. */
function crowd<K extends string>(model: Structure<K>, name: string, at: readonly { x: number; z: number; heading?: number; scale?: number }[]): Parts<K> {
  const defs = {} as Record<K, PartDef>
  for (const k of Object.keys(model) as K[]) defs[k] = { geometry: partGeometry(model[k]), max: Math.max(1, at.length), material: model[k].material, castShadow: false, receiveShadow: true }
  const parts = new Parts<K>(defs, name)
  parts.begin()
  for (const p of at) {
    parts.at(p.x, 0, p.z, p.heading ?? 0, p.scale ?? 1)
    for (const k of Object.keys(model) as K[]) parts.put(k, 0, 0, 0)
  }
  parts.end()
  return parts
}

/** The trees' models: one of each kind, grown to these heights (each tree of the park is one of them, scaled and turned). */
const TREE_HEIGHT: Record<StrollTree, number> = { oak: 6.6, birch: 6.2, pine: 7.4, poplar: 8.6 }
const TREE_SEED: Record<StrollTree, number> = { oak: 131, birch: 137, pine: 139, poplar: 149 }
/** How far a kind's crown shades the ground round its trunk (m, at scale 1). */
const TREE_SHADE: Record<StrollTree, number> = { oak: 2.5, birch: 1.7, pine: 1.6, poplar: 1.2 }

/** The flowers' colours by season, a drift's `mix` choosing among them; how many of the clumps bloom. */
const PETALS: Record<SeasonId, { colours: number[]; share: number }> = {
  spring: { colours: [0xffffff, 0xf29ac0, 0xf7d54a, 0xb79ae8, 0x9cc3f0], share: 1 },
  summer: { colours: [0xffffff, 0xe6482e, 0xf5c430, 0x4f74dc, 0xee7fb0], share: 1 },
  autumn: { colours: [0xf3ead2, 0xc9622b, 0xe0a82e, 0x7e55b8, 0xa04a78], share: 0.55 },
  winter: { colours: [], share: 0 },
}

/** The flowers as the season has them: every clump's leaves, and the petals of those that bloom. */
function flowerCrowd(season: SeasonId): Parts<'leaves' | 'petals'> {
  const model = wildflower()
  const spots = flowerSpots()
  const look = PETALS[season]
  const defs = {} as Record<'leaves' | 'petals', PartDef>
  for (const k of ['leaves', 'petals'] as const) defs[k] = { geometry: partGeometry(model[k]), max: spots.length, material: model[k].material, castShadow: false, receiveShadow: true }
  const parts = new Parts(defs, 'stroll-flowers')
  const colours = look.colours.map((c) => new Color(c))
  parts.begin()
  spots.forEach((s, k) => {
    parts.at(s.x, 0, s.z, s.turn, s.scale)
    parts.put('leaves', 0, 0, 0)
    // (which clumps bloom in a thin season: the same ones every time, spread through the drifts)
    if (colours.length && (k * 0.618) % 1 < look.share) parts.put('petals', 0, 0, 0, 0, 0, 0, 1, colours[s.hue % colours.length])
  })
  parts.end()
  return parts
}

/** The water's material: the mesh's own colours (deep and shallow), glossy, with what moves painted over them from a
 *  clock — ripples drifting on the pond and the pool, streaks running down the brook, white water down the fall and
 *  foam where it lands. `ice` (0…1) freezes the still water over: pale, matt, nothing moving on it. */
function waterMaterial() {
  const uniforms = { waterTime: { value: 0 }, waterIce: { value: 0 } }
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0 })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.waterTime = uniforms.waterTime
    shader.uniforms.waterIce = uniforms.waterIce
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 flow;\nvarying vec3 vFlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = flow;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vFlow;
uniform float waterTime;
uniform float waterIce;
float waterHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float waterNoise( vec2 p ) {
	vec2 i = floor( p );
	vec2 f = fract( p );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( waterHash( i ), waterHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( waterHash( i + vec2( 0.0, 1.0 ) ), waterHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
	{
		float kind = vFlow.z;
		vec3 white = vec3( 0.86, 0.93, 0.95 );
		if ( kind > 3.5 ) {
			// foam: churning white
			float n = waterNoise( vFlow.xy * 5.0 + vec2( 0.0, waterTime * 1.7 ) ) * 0.6 + waterNoise( vFlow.xy * 11.0 - vec2( waterTime * 2.3, 0.0 ) ) * 0.4;
			diffuseColor.rgb = mix( diffuseColor.rgb, white, smoothstep( 0.25, 0.7, n ) );
		} else if ( kind > 2.5 ) {
			// the fall: long white streaks running down
			float n = waterNoise( vec2( vFlow.y * 7.0, vFlow.x * 1.3 - waterTime * 2.6 ) ) * 0.65 + waterNoise( vec2( vFlow.y * 17.0, vFlow.x * 2.1 - waterTime * 3.4 ) ) * 0.35;
			diffuseColor.rgb = mix( diffuseColor.rgb, white, smoothstep( 0.3, 0.75, n ) );
		} else if ( kind > 1.5 ) {
			// the brook: glints carried downstream, quicker in the middle
			float n = waterNoise( vec2( vFlow.y * 5.0, vFlow.x * 1.6 - waterTime * ( 1.3 - 0.5 * abs( vFlow.y ) ) ) );
			diffuseColor.rgb = mix( diffuseColor.rgb, white, smoothstep( 0.62, 0.9, n ) * 0.55 );
		} else if ( kind > 0.5 ) {
			// still water: slow ripples; frozen over in winter
			float n = waterNoise( vFlow.xy * 1.7 + vec2( waterTime * 0.12, waterTime * 0.07 ) ) * 0.6 + waterNoise( vFlow.xy * 4.1 - vec2( waterTime * 0.09, 0.0 ) ) * 0.4;
			diffuseColor.rgb = mix( diffuseColor.rgb, white, smoothstep( 0.6, 0.95, n ) * 0.3 * ( 1.0 - waterIce ) );
			float frost = waterNoise( vFlow.xy * 2.3 ) * 0.5 + waterNoise( vFlow.xy * 9.0 ) * 0.5;
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.74, 0.84, 0.9 ) + frost * 0.12, waterIce );
		}
	}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
	// the shore's stones are matt, ice nearly so
	if ( vFlow.z < 0.5 ) roughnessFactor = 0.9;
	else if ( vFlow.z < 1.5 ) roughnessFactor = mix( roughnessFactor, 0.6, waterIce );`,
      )
  }
  m.customProgramCacheKey = () => 'stroll-water-v1'
  return { material: m, uniforms }
}

/** The lamp posts as lights (src/farm/lampLight.ts): their ids under −100. */
const LAMP_SPOTS: readonly LampSpot[] = STROLL_LAMPS.map((l, k) => ({ id: -101 - k, x: l.x, z: l.z, kind: 'lamp' }))
/** The lamp posts give real light while you are out on the street or in the park: west of this line (m, the car
 *  park's west end; a little further east once they are lit, so a step back and forth switches nothing). Inside the
 *  farm and on the lane by the gate they are glowing glass over painted pools, and the farm's views cost what they
 *  did. `LIGHT_FADE`: the seconds the lights stay in the scene after, while they fade out. */
const LIGHT_IN = -25
const LIGHT_OUT = -23
const LIGHT_FADE = 2
const POOL_TINT = new Color()
const SHADE = new Vector3()

/** How many models each crowd standing there holds, by its name (for the specs: a crowd's meshes hold only those in
 *  view). */
const standing = new Map<string, number>()

/** The clock the water runs on: the frames' in play; where the game is tested (a ?debug page unless `&stroll=on`) it
 *  stands still, so every picture there is the same, until a spec lets it run or sets it (`__home.stroll.water`). */
const waterClock = { t: 7.3, held: !onHere('stroll') }

export function Stroll() {
  const root = useMemo(() => new Group(), [])
  const [season, setSeason] = useState<SeasonId>(() => seasonNow())
  const water = useMemo(() => ({ geometry: waterGeometry(), ...waterMaterial() }), [])
  useStrollers()

  // everything that stands still, put once
  useEffect(() => {
    const made: { group: Group; dispose(): void }[] = []
    // the street: its piece every few metres from end to end
    const pieces: { x: number; z: number }[] = []
    for (let z = STREET.from + STREET.piece / 2; z < STREET.to; z += STREET.piece) pieces.push({ x: 0, z })
    made.push(crowd(streetPiece(), 'stroll-street', pieces))
    made.push(structureParts(strollGround(), 'stroll-ground'))
    made.push(structureParts(fallsRock(), 'stroll-falls'))
    made.push(structureParts(strollWood(), 'stroll-wood'))
    const rocks = bankRocks()
    for (const kind of [0, 1] as const)
      made.push(
        crowd(
          bankRock(kind),
          `stroll-rock-${kind}`,
          rocks.filter((r) => r.kind === kind).map((r) => ({ x: r.x, z: r.z, heading: r.turn, scale: r.scale })),
        ),
      )
    for (const kind of Object.keys(TREE_HEIGHT) as StrollTree[]) {
      const trees = STROLL_TREES.filter((t) => t.kind === kind)
      if (trees.length)
        made.push(
          crowd(
            bigTreeModel({ height: TREE_HEIGHT[kind], seed: TREE_SEED[kind], index: 0, corner: false }, kind),
            `stroll-${kind}`,
            trees.map((t) => ({ x: t.x, z: t.z, heading: t.turn, scale: t.scale })),
          ),
        )
    }
    made.push(crowd(decorModel('bench'), 'stroll-bench', STROLL_BENCHES))
    made.push(crowd(decorModel('lamp'), 'stroll-lamp', STROLL_LAMPS))
    const plants = pondPlants()
    made.push(
      crowd(
        reedModel(),
        'stroll-reeds',
        plants.reeds.map((r) => ({ x: r.x, z: r.z, heading: r.turn, scale: r.scale })),
      ),
    )
    // a soft shadow under each tree, bench and lamp post, and round the rock's foot
    const shadows = new Parts({ shadow: shadowPart(STROLL_TREES.length + STROLL_BENCHES.length + STROLL_LAMPS.length + 1, 0.24) }, 'stroll-shadows', false)
    shadows.begin()
    const shade = (x: number, z: number, hx: number, hz: number, heading = 0) => {
      shadows.at(x, 0, z, heading)
      shadows.put('shadow', 0, 0.022, 0, 0, 0, 0, new Vector3(hx, 1, hz))
    }
    for (const t of STROLL_TREES) shade(t.x, t.z, TREE_SHADE[t.kind] * t.scale, TREE_SHADE[t.kind] * t.scale)
    for (const b of STROLL_BENCHES) shade(b.x, b.z, BENCH_HALF.long + 0.25, BENCH_HALF.deep + 0.3, b.heading)
    for (const l of STROLL_LAMPS) shade(l.x, l.z, 0.42, 0.42)
    shade(ROCK.x, ROCK.z + 0.2, ROCK.rx + 0.9, ROCK.rz + 0.9)
    shadows.end()
    made.push(shadows)
    for (const p of made) {
      root.add(p.group)
      if (p instanceof Parts) standing.set(p.group.name, p.models)
    }
    return () => {
      for (const p of made) {
        root.remove(p.group)
        standing.delete(p.group.name)
        p.dispose()
      }
    }
  }, [root])

  // what the season changes: the flowers' petals, the lilies on the pond (none on its ice)
  useEffect(() => {
    const flowers = flowerCrowd(season)
    const plants = pondPlants()
    const made: { group: Group; dispose(): void }[] = [flowers]
    if (season !== 'winter') {
      for (const flower of [false, true])
        made.push(
          crowd(
            lilyPad(flower),
            `stroll-lily-${flower ? 'flower' : 'pad'}`,
            plants.pads.filter((p) => p.flower === flower && (!flower || season !== 'autumn')).map((p) => ({ x: p.x, z: p.z, heading: p.turn, scale: p.scale })),
          ),
        )
      // the pads lie on the water
      for (const p of made.slice(1)) p.group.position.y = 0.032
    }
    for (const p of made) {
      root.add(p.group)
      if (p instanceof Parts) standing.set(p.group.name, p.models)
    }
    return () => {
      for (const p of made) {
        root.remove(p.group)
        standing.delete(p.group.name)
        p.dispose()
      }
    }
  }, [root, season])

  // the pools of light on the ground under the lamp posts (each fading as its real light comes in)
  const pools = useMemo(() => {
    const { geometry, material } = lightPool()
    return new Parts({ pool: { geometry, max: STROLL_LAMPS.length, material, receiveShadow: false } }, 'stroll-light', false)
  }, [])
  // a soft shadow under each of the people walking about (nothing casts here), following them
  const walkers = useMemo(() => new Parts({ shadow: shadowPart(STROLLERS.length, 0.22) }, 'stroll-people-shadows', false), [])
  useEffect(() => {
    root.add(pools.group, walkers.group)
    return () => {
      root.remove(pools.group, walkers.group)
      pools.dispose()
      walkers.dispose()
    }
  }, [pools, walkers, root])

  useEffect(() => {
    hearWater({ x: FALL.x, z: FALL.z, reach: 16 })
    debugSet('stroll', {
      /** the water's clock held at `t` seconds (null: running again) */
      water: (t: number | null) => {
        waterClock.held = t !== null
        if (t !== null) waterClock.t = t
      },
      /** each crowd's models, by its name */
      crowds: () => Object.fromEntries(standing),
      /** what is underfoot at a point of the farm's map (the footsteps' sound) */
      floor: (x: number, z: number) => floorHere(x, z),
      /** the water's clock now, in seconds */
      waterNow: () => waterClock.t,
      lamps: () => LAMP_SPOTS.map((s) => ({ ...s, lit: litLamps.k.get(s.id) ?? 0 })),
      season: () => seasonShown.current,
    })
    return () => {
      hearWater(null)
      setWorldLamps([], false)
    }
  }, [])

  const seasonShown = useRef(season)
  seasonShown.current = season
  const since = useRef(Infinity)
  const poolsRev = useRef(-1)
  const near = useRef(false)
  /** the seconds since you left the lamp posts (their lights fade out meanwhile) */
  const away = useRef(Infinity)
  useFrame((state, dt) => {
    walkers.begin()
    for (const p of strollersNow()) {
      walkers.at(p.x, 0, p.z, p.heading)
      walkers.put('shadow', 0, 0.036, 0, 0, 0, 0, SHADE.set(0.34, 1, p.pose === 'sit' ? 0.5 : 0.3))
    }
    walkers.end()
    if (!waterClock.held) waterClock.t += Math.min(dt, 0.1)
    water.uniforms.waterTime.value = waterClock.t
    const level = glowLevel()
    pools.group.visible = level > 0.001
    since.current += dt
    if (since.current >= 0.4) {
      since.current = 0
      const now = seasonNow()
      if (now !== seasonShown.current) setSeason(now)
      // the lamp posts' real light: wanted while it is dark and you are out among them
      const eye = state.camera.position
      near.current = level > 0.001 && eye.x < (near.current ? LIGHT_OUT : LIGHT_IN)
      away.current = near.current ? 0 : away.current + 0.4
      setWorldLamps(LAMP_SPOTS, near.current, away.current < LIGHT_FADE)
    }
    // the pond's ice comes and goes with the season, over a few seconds
    const ice = water.uniforms.waterIce
    const want = seasonShown.current === 'winter' ? 1 : 0
    ice.value += (want - ice.value) * Math.min(1, dt * 0.8)
    if (Math.abs(want - ice.value) < 0.004) ice.value = want
    if (pools.group.visible && poolsRev.current !== litLamps.rev) {
      poolsRev.current = litLamps.rev
      const def = LAMP_LIGHT.lamp
      pools.begin()
      for (const s of LAMP_SPOTS) {
        pools.at(s.x, 0, s.z)
        pools.put('pool', 0, 0.034, 0, 0, 0, 0, def.pool ?? 2.6, POOL_TINT.setHex(def.colour).multiplyScalar(1 - (litLamps.k.get(s.id) ?? 0)))
      }
      pools.end()
    }
  })

  const blocks = wetBlocksOnce()
  return (
    <group name="stroll">
      <primitive object={root} />
      <mesh name="stroll-water" geometry={water.geometry} material={water.material} receiveShadow={false} />
      <RigidBody type="fixed" colliders={false}>
        {/* the water and the rock: unseen walls as high as the lot's own */}
        {blocks.map((r, k) => (
          <CuboidCollider key={`w${k}`} args={[(r.x1 - r.x0) / 2, 1.2, (r.z1 - r.z0) / 2]} position={[(r.x0 + r.x1) / 2, 1.2, (r.z0 + r.z1) / 2]} />
        ))}
        {/* the decks: low enough to step onto and to walk a route over */}
        {DECKS.map((d, k) => (
          <CuboidCollider key={`d${k}`} args={[(d.x1 - d.x0) / 2, 0.045, (d.z1 - d.z0) / 2]} position={[(d.x0 + d.x1) / 2, 0.045, (d.z0 + d.z1) / 2]} />
        ))}
        {STROLL_POSTS.map((p, k) => (
          <CylinderCollider key={`p${k}`} args={[1.25, Math.max(p.r, LAMP_POST)]} position={[p.x, 1.25, p.z]} />
        ))}
        {STROLL_BENCHES.map((b) => (
          <CuboidCollider key={b.id} args={[BENCH_HALF.long, 0.25, BENCH_HALF.deep]} position={[b.x, 0.25, b.z]} rotation={[0, b.heading, 0]} />
        ))}
      </RigidBody>
    </group>
  )
}
