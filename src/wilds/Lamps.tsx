import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CylinderCollider, RigidBody } from '@react-three/rapier'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshBasicMaterial, Vector3 } from 'three'
import { farmSound } from '../audio/sound'
import { glowLevel, lightPool } from '../farm/decorScene'
import { farm, findInRun, toast, useFarm } from '../farm/state'
import { lampGives } from '../farm/wilds'
import { reducedMotion } from '../fx/fx'
import { useInteractable } from '../lib/interaction'
import { Parts, shadowPart, type PartDef } from '../lib/sculpt'
import { TRAIL_GLASS, trailLamp } from '../models/trailLamp'
import { partGeometry, type Structure } from '../models/structures'
import { LAMP_REACH, beamLook } from './chase'
import { toScene, wilds } from './here'
import { trailLamps } from './places'

// The caravan's lamps (src/farm/wilds.ts has their rules, ./places.ts where they stand): the ones lit, glowing, and the
// next, which calls from far off — a glow and a tall soft beam over it that the haze does not hide. Those after it are
// not there to be seen yet. The trail stays lit once the challenge is over, till you leave or the caravan has another.

/** The glass while a lamp is out, and lit; the light about a lit one, and about the next. */
const OUT = new Color(0x4c5a66)
const LIT = new Color(0xffc258)
const GLOW = new Color(0xffd27a)
const CALL = new Color(0xff9412)
/** The beam's height and half its width (m). */
const BEAM = { high: 38, half: 1.35 } as const
const SIZE = new Vector3()
const shade = new Color()

/** A flat thing that faces you, its light thinning out to nothing at its edges: `solid` at (u, v), each 0…1. */
function lightSheet(cols: number, rows: number, at: (u: number, v: number) => [x: number, y: number], solid: (u: number, v: number) => number): BufferGeometry {
  const p: number[] = []
  const c: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const [u, v] = [i / cols, j / rows]
      p.push(...at(u, v), 0)
      c.push(1, 1, 1, solid(u, v))
    }
  const w = cols + 1
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) idx.push(j * w + i, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i, j * w + i + 1, (j + 1) * w + i + 1)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(c), 4))
  g.setIndex(idx)
  return g
}
const soft = (t: number) => t * t * (3 - 2 * t)
/** The beam: 1 high from its foot, wider as it rises, brightest along its middle and fading up into the sky. */
const beamSheet = () =>
  lightSheet(
    8,
    8,
    (u, v) => [(u * 2 - 1) * BEAM.half * (0.45 + 0.55 * v), v],
    (u, v) => soft(1 - Math.abs(u * 2 - 1)) * (1 - v) ** 0.9,
  )
/** The glow: a round of light 1 in radius, `u` round it and `v` out from its middle. */
const glowSheet = () =>
  lightSheet(
    20,
    4,
    (u, v) => [Math.cos(u * Math.PI * 2) * v, Math.sin(u * Math.PI * 2) * v],
    (_u, v) => (1 - v) ** 1.8,
  )
// (light by day as well as by night: laid over what is behind it, not added to it — added to a bright sky it was not to
// be seen — and never lost in the haze)
const lightMaterial = () => new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false })

export function Lamps() {
  useFarm((s) => s.rev)
  const run = farm.wilds.desert.run
  /** the trail as last lit, for when its challenge is over */
  const kept = useRef<{ seed: number; lit: number } | null>(null)
  if (run) kept.current = run.kind === 'lamps' ? { seed: run.seed, lit: run.found.length } : null
  const trail = kept.current
  const seed = trail?.seed
  const lamps = useMemo(() => (seed === undefined ? [] : trailLamps(seed)), [seed])
  const lit = trail?.lit ?? 0
  const next = run?.kind === 'lamps' && lit < lamps.length ? lit : -1

  const { crowd, light, shadows, beam, pool, spent } = useMemo(() => {
    const model = trailLamp() as Structure
    const defs: Record<string, PartDef> = {}
    for (const k of Object.keys(model)) defs[k] = { geometry: partGeometry(model[k]), max: 7, material: model[k].material, castShadow: false, receiveShadow: model[k].receiveShadow ?? true }
    const disc = lightPool()
    const [beam, glow, pool] = [lightMaterial(), lightMaterial(), disc.material.clone()]
    const sheets = [beamSheet(), glowSheet()]
    return {
      crowd: new Parts(defs, 'trail-lamps'),
      beam,
      pool,
      // (what is this scene's own, to let go with it)
      spent: [beam, glow, pool, ...sheets],
      light: new Parts(
        {
          beam: { geometry: sheets[0], max: 1, material: beam, receiveShadow: false },
          glow: { geometry: sheets[1], max: 7, material: glow, receiveShadow: false },
          pool: { geometry: disc.geometry, max: 7, material: pool, receiveShadow: false },
        },
        'trail-light',
        false,
      ),
      shadows: new Parts({ shadow: shadowPart(7, 0.24) }, 'trail-shadows', false),
    }
  }, [])
  useEffect(
    () => () => {
      for (const p of [crowd, light, shadows, ...spent]) p.dispose()
    },
    [crowd, light, shadows, spent],
  )
  /** the seconds the next lamp has been calling: its beam rises */
  const called = useRef({ next: -1, t: 0 })
  useFrame((state, dt) => {
    const calm = reducedMotion()
    const t = state.clock.elapsedTime
    const eye = state.camera.position
    const night = glowLevel()
    const c = called.current
    if (c.next !== next) called.current = { next, t: 0 }
    else c.t += Math.min(dt, 0.1)
    crowd.begin()
    light.begin()
    shadows.begin()
    pool.opacity = 0.5 * night
    // (all glass glows from the evening, src/lib/sculpt: one that is out must not)
    const out = shade.copy(OUT).multiplyScalar(1 - 0.85 * night)
    lamps.forEach((l, k) => {
      if (k >= lit && k !== next) return
      const { x, z } = toScene(l.x, l.z)
      const turn = k * 2.1 + 0.6
      crowd.at(x, 0, z, turn)
      crowd.put('post', 0, 0, 0)
      crowd.put('glass', 0, 0, 0, 0, 0, 0, 1, k < lit ? LIT : out)
      shadows.at(x, 0, z)
      shadows.put('shadow', 0, 0.022, 0, 0, 0, 0, 0.5)
      // (the light hangs with the lantern, and turns to you)
      const gx = x + Math.cos(turn) * TRAIL_GLASS.x
      const gz = z - Math.sin(turn) * TRAIL_GLASS.x
      const d = Math.hypot(eye.x - gx, eye.z - gz)
      const to = Math.atan2(eye.x - gx, eye.z - gz)
      if (k < lit) {
        light.at(gx, TRAIL_GLASS.y, gz, to)
        light.put('glow', 0, 0, 0, 0, 0, 0, 0.45 + 0.4 * night, GLOW)
        if (night > 0.01) {
          light.at(gx, 0, gz)
          light.put('pool', 0, 0.025, 0, 0, 0, 0, 2.6, GLOW)
        }
        return
      }
      const look = beamLook(d, calm ? 2 : called.current.t, calm ? 0 : t)
      beam.opacity = look.solid
      light.at(gx, TRAIL_GLASS.y, gz, to)
      light.put('glow', 0, 0, 0, 0, 0, 0, look.glow, CALL)
      light.put('beam', 0, 0, 0, 0, 0, 0, SIZE.set(look.wide, BEAM.high * look.rise, 1), CALL)
    })
    crowd.end()
    light.end()
    shadows.end()
  })
  const origin = `${wilds.origin.x},${wilds.origin.z}`
  return (
    <>
      <primitive object={crowd.group} />
      <primitive object={shadows.group} />
      <primitive object={light.group} />
      {lamps.map((l, k) => (k < lit || k === next) && <Post key={`${seed}|${k}|${origin}`} at={l} />)}
      {next >= 0 && <NextLamp key={`${seed}|${next}|${origin}`} k={next} at={lamps[next]} />}
    </>
  )
}

function Post({ at }: { at: { x: number; z: number } }) {
  const { x, z } = toScene(at.x, at.z)
  return (
    <RigidBody type="fixed" colliders={false} position={[x, 0, z]}>
      <CylinderCollider args={[1.1, 0.12]} position={[0, 1.1, 0]} />
    </RigidBody>
  )
}

/** The lamp to light now: on the compass from anywhere, and in reach the button lights it. */
function NextLamp({ k, at }: { k: number; at: { x: number; z: number } }) {
  const { x, z } = toScene(at.x, at.z)
  useInteractable({
    id: `trail-lamp-${k}`,
    position: [x, 1, z],
    aim: [x, 1.5, z],
    radius: LAMP_REACH,
    label: 'Light the lamp',
    icon: { verb: 'switch', word: 'Light', art: 'fire' },
    ready: () => ({ item: 'trail-lamp', count: 1, name: 'The next lamp on the trail' }),
    run: () => {
      if (!findInRun(k)) return
      farmSound('chime')
      const more = lampGives(k)
      toast(more ? `Lit! ${more} more seconds` : 'The whole trail is lit!', 'fire')
    },
  })
  return null
}
