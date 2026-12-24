import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { Color, Group, MeshStandardMaterial, Vector3, type FogExp2 } from 'three'
import { hearWater } from '../audio/ambience'
import { GATES_WOOD } from '../data/gates'
import {
  BENCH_HALF,
  DECKS,
  DECK_TOP,
  FALL,
  LAMP_POST,
  RAMP_LONG,
  ROCK,
  SIGNPOST,
  STREET,
  STROLL_BENCHES,
  STROLL_LAMPS,
  STROLL_POSTS,
  STROLL_TREES,
  bankRocks,
  deckRamps,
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
import { hazeEye, hazeRule, showsNow, SHOWS } from './strollReach'
import { STROLLERS } from './strollers'

/** The street's and the park's trees, and the wood behind the old gates. */
const TREES = [...STROLL_TREES, ...GATES_WOOD]

// The world outside the farm (src/data/stroll.ts lays it out, src/models/stroll.ts shapes it): the street at the lane's
// west end, running on into the haze both ways, and the brook's park across it — a waterfall, a brook under a
// footbridge down to a pond, a meadow of flowers, paths, benches, lamp posts and trees. All of it stands still, so it
// is put once: the street as one short piece many times, the stones, trees, benches, lamps, flowers and reeds as
// crowds (each model left out of a frame it is not in, far ones as lighter copies, and none put that the haze hides:
// src/farm/strollReach.ts), none of it casting into the sun's map (it lies outside the sun's box: a soft shadow under
// each instead). Only the water moves (a clock in its
// material, run on in the frame), the flowers change with the season (their colours; none bloom in winter, when the
// pond freezes over), and the lamp posts light up in the evening as the farm's own do (src/farm/lampLight.ts). The
// people walking about are src/farm/strollPeople.ts. Nothing here is saved, and nothing here is a rule of play.

/** A crowd of the park: where each of its models stands, and how much of one must show through the haze for it to be
 *  drawn (src/farm/strollReach.ts). It is put again only when which of them show changes. */
interface Reached {
  group: Group
  /** every model of it, shown or not */
  all: number
  /** how many of them are put now */
  shown(): number
  /** puts the models the haze still shows, if they are not the ones put already */
  refresh(): void
  dispose(): void
}

/** A crowd whose models stand at `at` and are put by `put` (after their `at`), each only while it shows through the haze. */
function reached<K extends string, T extends { x: number; z: number }>(parts: Parts<K>, at: readonly T[], shows: number, place: (parts: Parts<K>, item: T, k: number) => void): Reached {
  const shown = new Uint8Array(at.length)
  let first = true
  return {
    group: parts.group,
    all: at.length,
    shown: () => shown.reduce((n, v) => n + v, 0),
    refresh() {
      let changed = first
      for (let k = 0; k < at.length; k++) {
        const now = showsNow(at[k].x, at[k].z, shows) ? 1 : 0
        if (now !== shown[k]) changed = true
        shown[k] = now
      }
      if (!changed) return
      first = false
      parts.begin()
      for (let k = 0; k < at.length; k++) if (shown[k]) place(parts, at[k], k)
      parts.end()
    },
    dispose: () => parts.dispose(),
  }
}

/** A crowd of a structure's model standing at each of `at` (turned by `heading`, scaled by `scale`), casting nothing. */
function crowd<K extends string>(model: Structure<K>, name: string, at: readonly { x: number; z: number; heading?: number; scale?: number }[], shows: number): Reached {
  const defs = {} as Record<K, PartDef>
  const keys = Object.keys(model) as K[]
  for (const k of keys) defs[k] = { geometry: partGeometry(model[k]), max: Math.max(1, at.length), material: model[k].material, castShadow: false, receiveShadow: true }
  return reached(new Parts<K>(defs, name), at, shows, (parts, p) => {
    parts.at(p.x, 0, p.z, p.heading ?? 0, p.scale ?? 1)
    for (const k of keys) parts.put(k, 0, 0, 0)
  })
}

/** A thing drawn as one mesh (the waterfall's rock, the decks): in the scene while any of `spots` shows through the haze. */
function single(made: { group: Group; dispose(): void }, spots: readonly { x: number; z: number; r: number }[], shows: number): Reached {
  return {
    group: made.group,
    all: 1,
    shown: () => (made.group.visible ? 1 : 0),
    refresh() {
      made.group.visible = spots.some((p) => showsNow(p.x, p.z, shows, p.r))
    },
    dispose: () => made.dispose(),
  }
}

/** The street's piece as a crowd of `n` (src/models/stroll.ts: in the world's x already, its middle at z = 0). */
function streetCrowd(n: number): Parts<'road' | 'walk'> {
  const model = streetPiece()
  const defs = {} as Record<'road' | 'walk', PartDef>
  for (const k of ['road', 'walk'] as const) defs[k] = { geometry: partGeometry(model[k]), max: n, material: model[k].material, castShadow: false, receiveShadow: true }
  return new Parts(defs, 'stroll-street')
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
function flowerCrowd(season: SeasonId): Reached {
  const model = wildflower()
  const spots = flowerSpots()
  const look = PETALS[season]
  const defs = {} as Record<'leaves' | 'petals', PartDef>
  for (const k of ['leaves', 'petals'] as const) defs[k] = { geometry: partGeometry(model[k]), max: spots.length, material: model[k].material, castShadow: false, receiveShadow: true }
  const colours = look.colours.map((c) => new Color(c))
  return reached(new Parts(defs, 'stroll-flowers'), spots, SHOWS.small, (parts, s, k) => {
    parts.at(s.x, 0, s.z, s.turn, s.scale)
    parts.put('leaves', 0, 0, 0)
    // (which clumps bloom in a thin season: the same ones every time, spread through the drifts)
    if (colours.length && (k * 0.618) % 1 < look.share) parts.put('petals', 0, 0, 0, 0, 0, 0, 1, colours[s.hue % colours.length])
  })
}

/** The water's shader: what is asked of a point's `flow` before its colour, its roughness and its normal are worked out. */
const WATER_HEAD = `#include <common>
varying vec3 vFlow;
uniform float waterTime;
uniform float waterIce;
/** which way the water's face leans here (across, along), its height from -1 to 1, and how far from its bank it is: 1 on it */
vec3 waterFace = vec3( 0.0 );
float waterBank = 0.0;
/** 1 where the bank's wet stones show instead of water */
float waterDry = 0.0;
float waterHash( vec2 p ) {
	vec3 q = fract( vec3( p.xyx ) * 0.1031 );
	q += dot( q, q.yzx + 33.33 );
	return fract( ( q.x + q.y ) * q.z );
}
/** Smooth noise: its slope each way, and its height (0 to 1). */
vec3 waterWave( vec2 p ) {
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 u = f * f * ( 3.0 - 2.0 * f );
	vec2 du = 6.0 * f * ( 1.0 - f );
	float a = waterHash( i );
	float b = waterHash( i + vec2( 1.0, 0.0 ) );
	float c = waterHash( i + vec2( 0.0, 1.0 ) );
	float d = waterHash( i + vec2( 1.0, 1.0 ) );
	float k = a - b - c + d;
	return vec3( du * ( vec2( b - a, c - a ) + k * u.yx ), a + ( b - a ) * u.x + ( c - a ) * u.y + k * u.x * u.y );
}`

/** Its colour. Every layer of waves is carried down the water whole, all of it at one speed: a layer quicker in the middle
 *  than at its banks is drawn out by the second, and after a minute of play the brook was all thin lines. */
const WATER_COLOUR = `#include <color_fragment>
	{
		float kind = vFlow.z;
		vec3 white = vec3( 0.86, 0.93, 0.95 );
		if ( kind > 3.5 ) {
			// foam: churning white
			float n = waterWave( vFlow.xy * 5.0 + vec2( 0.0, waterTime * 1.7 ) ).z * 0.6 + waterWave( vFlow.xy * 11.0 - vec2( waterTime * 2.3, 0.0 ) ).z * 0.4;
			diffuseColor.rgb = mix( diffuseColor.rgb, white, smoothstep( 0.25, 0.7, n ) );
		} else if ( kind > 2.5 ) {
			// the fall: white water in uneven ropes, broken up as they drop
			vec2 at = vec2( vFlow.y * 2.6, vFlow.x * 1.1 - waterTime * 2.6 );
			vec3 big = waterWave( at );
			float n = big.z * 0.55 + waterWave( vec2( vFlow.y * 7.0 + big.x * 0.5, vFlow.x * 2.3 - waterTime * 3.3 ) ).z * 0.45;
			waterFace = vec3( big.xy * vec2( 0.3, 0.1 ), 0.0 );
			diffuseColor.rgb = mix( diffuseColor.rgb * 0.9, white, smoothstep( 0.24, 0.72, n + smoothstep( 1.6, 2.7, vFlow.x ) * 0.16 ) );
		} else if ( kind > 0.5 ) {
			bool runs = kind > 1.5;
			// (metres both ways: across the brook, or over the ground of still water)
			vec2 at = runs ? vec2( vFlow.y * 0.65, vFlow.x ) : vFlow.xy;
			waterBank = runs ? abs( vFlow.y ) : ( kind - 1.0 ) * 2.5;
			// waves of two sizes that cross each other, and drift down the brook
			vec3 broad = runs ? waterWave( at * 2.3 + vec2( waterTime * 0.13, - waterTime * 1.05 ) ) : waterWave( at * 1.25 + vec2( waterTime * 0.16, waterTime * 0.1 ) );
			vec3 fine = runs ? waterWave( vec2( at.x * 5.6 + at.y * 1.3, at.y * 4.4 - at.x ) + vec2( - waterTime * 0.3, - waterTime * 2.5 ) ) : waterWave( vec2( at.x + at.y * 0.4, at.y - at.x * 0.4 ) * 3.6 - vec2( waterTime * 0.24, waterTime * 0.15 ) );
			// (finer than a pixel, far off, they are gone)
			float near = 1.0 - smoothstep( 0.25, 0.9, max( length( dFdx( at ) ), length( dFdy( at ) ) ) * 4.0 );
			waterFace = vec3( ( broad.xy * 0.5 + fine.xy * 0.5 * near ) * ( runs ? 0.26 : 0.05 ), broad.z * 1.2 + fine.z * 0.8 * near + 0.4 * ( 1.0 - near ) - 1.0 );
			waterFace *= 1.0 - waterIce * float( ! runs );
			// the bed shows through where it is shallow: pebbles, bent a little by the waves over them
			vec2 bed = at * 7.0 + waterFace.xy * 2.0;
			float pebble = waterWave( bed ).z;
			float shallow = smoothstep( 0.35, 0.98, waterBank + ( pebble - 0.5 ) * 0.25 );
			vec3 stones = mix( vec3( 0.2, 0.19, 0.13 ), vec3( 0.42, 0.39, 0.28 ), smoothstep( 0.25, 0.8, pebble ) );
			diffuseColor.rgb = mix( diffuseColor.rgb * mix( 0.62, 1.0, shallow ), stones, shallow * 0.7 );
			// light and shade on the waves
			diffuseColor.rgb *= 1.0 + waterFace.z * 0.26;
			// the water's edge wanders in and out over its stones, a thread of foam along it, and here and there a fleck
			// carried down the brook
			float lap = waterWave( at * 3.1 + vec2( 0.0, runs ? - waterTime * 0.25 : waterTime * 0.12 ) ).z;
			float edge = waterBank + lap * 0.13;
			waterDry = smoothstep( 1.035, 1.06, edge );
			float foam = smoothstep( 0.95, 1.02, edge ) * ( 0.35 + 0.4 * fine.z );
			if ( runs && near > 0.0 ) foam += smoothstep( 0.6, 0.78, waterWave( at * vec2( 15.0, 9.0 ) + broad.xy - vec2( 0.0, waterTime * 6.0 ) ).z ) * smoothstep( 0.62, 0.85, broad.z ) * 0.5 * near;
			diffuseColor.rgb = mix( diffuseColor.rgb, white, clamp( foam, 0.0, 0.8 ) * ( runs ? 1.0 : 0.55 * ( 1.0 - waterIce ) ) );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.157, 0.133, 0.089 ) * ( 0.8 + 0.4 * pebble ), waterDry );
			if ( ! runs && waterIce > 0.0 ) {
				// frozen over in winter
				float frost = waterWave( vFlow.xy * 2.3 ).z * 0.5 + waterWave( vFlow.xy * 9.0 ).z * 0.5;
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.74, 0.84, 0.9 ) + frost * 0.12, waterIce * ( 1.0 - waterDry ) );
			}
		}
	}`

const WATER_ROUGHNESS = `#include <roughnessmap_fragment>
	// the shore's stones are matt, ice nearly so
	if ( vFlow.z < 0.5 ) roughnessFactor = 0.9;
	else if ( vFlow.z < 1.5 ) roughnessFactor = mix( roughnessFactor, 0.6, waterIce );
	roughnessFactor = mix( roughnessFactor, 0.9, waterDry );`

/** Its normal leans with the waves (so the sky and the sun break up on them), and at a low look the sky covers the bed. */
const WATER_NORMAL = `#include <normal_fragment_maps>
	if ( vFlow.z > 0.5 && vFlow.z < 3.5 ) {
		vec3 lean = vFlow.z > 2.5 ? vec3( - waterFace.x, 0.0, 0.0 ) : vec3( - waterFace.x, 0.0, - waterFace.y );
		normal = normalize( normal + ( viewMatrix * vec4( lean * ( 1.0 - waterDry ), 0.0 ) ).xyz );
		if ( vFlow.z < 2.5 ) {
			float low = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 4.0 );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.5, 0.66, 0.76 ), low * 0.35 * ( 1.0 - waterDry ) * ( 1.0 - waterIce * float( vFlow.z < 1.5 ) ) );
		}
	}`

/** The water's material: the mesh's own colours (deep and shallow) with the bed showing through by the banks, waves that
 *  lean its face so that the sky and the sun break up on them, foam along its edge, white water down the fall: all of it
 *  from a clock. `ice` (0…1) freezes the still water over: pale, matt, nothing moving on it. */
export function waterMaterial() {
  const uniforms = { waterTime: { value: 0 }, waterIce: { value: 0 } }
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0 })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.waterTime = uniforms.waterTime
    shader.uniforms.waterIce = uniforms.waterIce
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 flow;\nvarying vec3 vFlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = flow;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', WATER_HEAD)
      .replace('#include <color_fragment>', WATER_COLOUR)
      .replace('#include <roughnessmap_fragment>', WATER_ROUGHNESS)
      .replace('#include <normal_fragment_maps>', WATER_NORMAL)
  }
  m.customProgramCacheKey = () => 'stroll-water-v2'
  return { material: m, uniforms }
}

/** The lamp posts as lights (src/farm/lampLight.ts): their ids under −100. */
const LAMP_SPOTS: readonly LampSpot[] = STROLL_LAMPS.map((l, k) => ({ id: -101 - k, x: l.x, z: l.z, kind: 'lamp' }))
/** The lamp posts give real light while you are out on the street or in the park: west of this line (m, the car
 *  park's west end; a little further east once they are lit, so a step back and forth switches nothing). Inside the
 *  farm and on the lane by the gate they are glowing glass over painted pools, and the farm's views cost what they
 *  did. `LIGHT_FADE`: the seconds the lights stay in the scene after, while they fade out. */
/** The ramps up to the decks' ends on land. */
const RAMPS = deckRamps()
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

  /** the crowds standing now, and whether they must be looked at again whatever the eye did (new ones came) */
  const crowds = useRef(new Set<Reached>())
  const fresh = useRef(true)
  const stand = (made: Reached[]) => {
    for (const p of made) {
      root.add(p.group)
      crowds.current.add(p)
      standing.set(p.group.name, p.all)
    }
    fresh.current = true
    return () => {
      for (const p of made) {
        root.remove(p.group)
        crowds.current.delete(p)
        standing.delete(p.group.name)
        p.dispose()
      }
    }
  }

  // everything that stands still
  useEffect(() => {
    const made: Reached[] = []
    // the street: its piece every few metres from end to end
    const pieces: { x: number; z: number }[] = []
    for (let z = STREET.from + STREET.piece / 2; z < STREET.to; z += STREET.piece) pieces.push({ x: (STREET.west.x0 + STREET.east.x1) / 2, z })
    const mid = pieces[0].x
    made.push(
      reached(streetCrowd(pieces.length), pieces, SHOWS.tall, (parts, p) => {
        parts.at(p.x - mid, 0, p.z)
        parts.put('road', 0, 0, 0)
        parts.put('walk', 0, 0, 0)
      }),
    )
    // (the paths: one flat mesh over the whole park, always there)
    made.push(single(structureParts(strollGround(), 'stroll-ground'), [{ x: 0, z: 0, r: Infinity }], SHOWS.tall))
    made.push(single(structureParts(fallsRock(), 'stroll-falls'), [{ x: ROCK.x, z: ROCK.z, r: ROCK.rx + 0.5 }], SHOWS.tall))
    made.push(single(structureParts(strollWood(), 'stroll-wood'), [...DECKS.map((d) => ({ x: (d.x0 + d.x1) / 2, z: (d.z0 + d.z1) / 2, r: (d.x1 - d.x0) / 2 })), { ...SIGNPOST, r: 0.8 }], SHOWS.bench))
    const rocks = bankRocks()
    for (const kind of [0, 1] as const)
      made.push(
        crowd(
          bankRock(kind),
          `stroll-rock-${kind}`,
          rocks.filter((r) => r.kind === kind).map((r) => ({ x: r.x, z: r.z, heading: r.turn, scale: r.scale })),
          SHOWS.small,
        ),
      )
    for (const kind of Object.keys(TREE_HEIGHT) as StrollTree[]) {
      const trees = TREES.filter((t) => t.kind === kind)
      if (trees.length)
        made.push(
          crowd(
            bigTreeModel({ height: TREE_HEIGHT[kind], seed: TREE_SEED[kind], index: 0, corner: false }, kind),
            `stroll-${kind}`,
            trees.map((t) => ({ x: t.x, z: t.z, heading: t.turn, scale: t.scale })),
            SHOWS.tall,
          ),
        )
    }
    made.push(crowd(decorModel('bench'), 'stroll-bench', STROLL_BENCHES, SHOWS.bench))
    made.push(crowd(decorModel('lamp'), 'stroll-lamp', STROLL_LAMPS, SHOWS.lamp))
    const plants = pondPlants()
    made.push(
      crowd(
        reedModel(),
        'stroll-reeds',
        plants.reeds.map((r) => ({ x: r.x, z: r.z, heading: r.turn, scale: r.scale })),
        SHOWS.small,
      ),
    )
    // a soft shadow under each tree, bench and lamp post, and round the rock's foot
    const shades = [
      ...TREES.map((t) => ({ x: t.x, z: t.z, hx: TREE_SHADE[t.kind] * t.scale, hz: TREE_SHADE[t.kind] * t.scale, heading: 0 })),
      ...STROLL_BENCHES.map((b) => ({ x: b.x, z: b.z, hx: BENCH_HALF.long + 0.25, hz: BENCH_HALF.deep + 0.3, heading: b.heading })),
      ...STROLL_LAMPS.map((l) => ({ x: l.x, z: l.z, hx: 0.42, hz: 0.42, heading: 0 })),
      { x: ROCK.x, z: ROCK.z + 0.2, hx: ROCK.rx + 0.9, hz: ROCK.rz + 0.9, heading: 0 },
    ]
    made.push(
      reached(new Parts({ shadow: shadowPart(shades.length, 0.24) }, 'stroll-shadows', false), shades, SHOWS.small, (parts, p) => {
        parts.at(p.x, 0, p.z, p.heading)
        parts.put('shadow', 0, 0.022, 0, 0, 0, 0, SHADE.set(p.hx, 1, p.hz))
      }),
    )
    return stand(made)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root])

  // what the season changes: the flowers' petals, the lilies on the pond (none on its ice)
  useEffect(() => {
    const plants = pondPlants()
    const made: Reached[] = [flowerCrowd(season)]
    if (season !== 'winter') {
      for (const flower of [false, true])
        made.push(
          crowd(
            lilyPad(flower),
            `stroll-lily-${flower ? 'flower' : 'pad'}`,
            plants.pads.filter((p) => p.flower === flower && (!flower || season !== 'autumn')).map((p) => ({ x: p.x, z: p.z, heading: p.turn, scale: p.scale })),
            SHOWS.small,
          ),
        )
      // the pads lie on the water
      for (const p of made.slice(1)) p.group.position.y = 0.032
    }
    return stand(made)
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      /** each crowd's models, by its name: all that stand there */
      crowds: () => Object.fromEntries(standing),
      /** each crowd's models put now: those the haze still shows from where the eye is */
      shown: () => Object.fromEntries([...crowds.current].map((c) => [c.group.name, c.shown()])),
      /** how much of the fog the rule counts (1 as it is, 0: everything drawn however far) */
      haze: (counts: number) => {
        hazeRule.counts = counts
      },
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
  /** where the eye and the fog were when the crowds were last looked at */
  const seen = useRef({ x: Infinity, y: 0, z: 0, density: -1 })
  useFrame((state, dt) => {
    // the eye and the haze now; what the haze has come to hide, or to show, since you moved
    const eye = state.camera.position
    const fog = state.scene.fog as FogExp2 | null
    Object.assign(hazeEye, { x: eye.x, y: eye.y, z: eye.z, density: (fog?.density ?? 0) * hazeRule.counts })
    const was = seen.current
    if (fresh.current || Math.hypot(eye.x - was.x, eye.y - was.y, eye.z - was.z) > 0.4 || Math.abs(hazeEye.density - was.density) > Math.max(0, was.density) * 0.02) {
      fresh.current = false
      Object.assign(was, hazeEye)
      for (const c of crowds.current) c.refresh()
      poolsRev.current = -1
    }
    walkers.begin()
    for (const p of strollersNow()) {
      if (!showsNow(p.x, p.z, SHOWS.small)) continue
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
        if (!showsNow(s.x, s.z, SHOWS.lamp)) continue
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
          <CuboidCollider key={`d${k}`} args={[(d.x1 - d.x0) / 2, DECK_TOP / 2, (d.z1 - d.z0) / 2]} position={[(d.x0 + d.x1) / 2, DECK_TOP / 2, (d.z0 + d.z1) / 2]} />
        ))}
        {/* and an unseen ramp up to each of their ends on land: a thin slab from the ground to the planks, so the
            walking body (it floats on a spring) is carried up over a stride and not thrown by the step */}
        {RAMPS.map((r, k) => (
          <CuboidCollider
            key={`r${k}`}
            args={[Math.hypot(RAMP_LONG, DECK_TOP) / 2, 0.01, r.half]}
            position={[r.x + (r.out * RAMP_LONG) / 2, DECK_TOP / 2 - 0.01, r.z]}
            rotation={[0, 0, -r.out * Math.atan2(DECK_TOP, RAMP_LONG)]}
          />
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
