import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { Color, MeshStandardMaterial } from 'three'
import { CAR_PAINTS } from '../farm/carPaints'
import { farm, ladderLevel, useFarm } from '../farm/state'
import { lookOf } from '../film/cast'
import { EngineSound } from '../film/driveSound'
import { Parts, shadowPart } from '../lib/sculpt/parts'
import { decorModel } from '../models/decor'
import { PersonRig, personParts } from '../models/person'
import { TRACTOR_SHAPE, putTractor, seatDriver, tractorParts } from '../models/tractor'
import { useHome } from '../store'
import { surface } from '../lib/proceduralTextures'
import { seasonal } from '../lib/sculpt/material'
import { paintTint, putRollingCar, rollingCarParts } from '../models/car'
import { BALE, BALES, CIRCUIT, GRID, GROUND, LINE } from './circuit'
import { GANTRY, gantryGeometry, roadGeometry } from './shapes'
import { debugSet } from '../lib/debug'
import { Driven, lab } from './Driven'
import { scripted } from './driver'
import { along } from './path'
import { backOnRoad, held, moved, newRun, runMs, stepRun } from './run'
import { seat, sit, stand } from './seat'
import { live, runEvent, runSpecOf, useDrive } from './session'
import { CAR_SPEC, tractorSpec } from './specs'
import type { Vehicle } from './vehicle'

// The track (src/scene/Maps.tsx mounts it as the third map): flat ground as far as its invisible walls, one closed road
// (./circuit.ts), and the vehicle you came to drive. You sit in it from the moment the map is in until it goes
// (./seat.ts): there is no walking here, and nothing to press.

/** The gantry where it stands, casting its shadow on the line, its posts in the physics world. */
function Gantry() {
  const made = useMemo(() => ({ geometry: gantryGeometry(), material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }) }), [])
  useEffect(
    () => () => {
      made.geometry.dispose()
      made.material.dispose()
    },
    [made],
  )
  const line = useMemo(() => along(CIRCUIT, LINE), [])
  const { post, out, clear, beam } = GANTRY
  return (
    <group name="track-gantry" position={[line.x, 0, line.z]} rotation-y={line.heading}>
      <mesh geometry={made.geometry} material={made.material} castShadow receiveShadow />
      <RigidBody type="fixed" colliders={false}>
        {[-1, 1].map((side) => (
          <CuboidCollider key={side} args={[post, (clear + beam) / 2, post]} position={[side * out, (clear + beam) / 2, 0]} />
        ))}
      </RigidBody>
    </group>
  )
}

/** The ground: the lawn to the horizon, the road on it, and what holds a vehicle up and in (a slab, four walls). */
function Ground() {
  const grass = useMemo(() => surface('grass', 260, 260), [])
  const lawn = useMemo(() => seasonal(new MeshStandardMaterial({ map: grass.map, normalMap: grass.normalMap, roughnessMap: grass.roughnessMap, roughness: 1 }), { grass: true }), [grass])
  const road = useMemo(() => ({ geometry: roadGeometry(), material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }) }), [])
  useEffect(
    () => () => {
      lawn.dispose()
      road.geometry.dispose()
      road.material.dispose()
    },
    [lawn, road],
  )
  const { x, z, half, wall } = GROUND
  return (
    <group name="track-ground">
      <mesh rotation-x={-Math.PI / 2} position={[x, -0.01, z]} receiveShadow material={lawn}>
        <planeGeometry args={[800, 800]} />
      </mesh>
      <mesh name="track-road" geometry={road.geometry} material={road.material} receiveShadow />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[half, 0.5, half]} position={[x, -0.5, z]} />
        <CuboidCollider args={[1, 4, half]} position={[x - wall - 1, 4, z]} />
        <CuboidCollider args={[1, 4, half]} position={[x + wall + 1, 4, z]} />
        <CuboidCollider args={[half, 4, 1]} position={[x, 4, z - wall - 1]} />
        <CuboidCollider args={[half, 4, 1]} position={[x, 4, z + wall + 1]} />
      </RigidBody>
    </group>
  )
}

/** How high the car's box rides on its springs, standing (./vehicle.test.ts: the box's half height and a quarter metre). */
const CAR_REST = CAR_SPEC.half[1] + 0.257

/** Your car as it drives: the car of the lot and the film (src/models/car.ts), in the paint it wears, put each frame
 *  where the body of the physics world is drawn. */
function TheCar() {
  const parts = useMemo(() => rollingCarParts(), [])
  useEffect(() => () => parts.dispose(), [parts])
  const worn = useFarm(() => farm.car.worn)
  const paint = useMemo(() => new Color(...paintTint(CAR_PAINTS[worn].hex)), [worn])
  const rolled = useRef(0)
  useFrame((_, dt) => {
    seat.read?.()
    const p = seat.pose
    rolled.current += p.speed * Math.min(dt, 0.1)
    parts.begin()
    // (the model's yaw is the player's: 0 looks along −z)
    putRollingCar(parts, p.x, p.z, p.yaw - Math.PI, rolled.current, { pitch: p.pitch, lift: Math.max(-0.08, Math.min(0.08, p.y - CAR_REST)) }, paint)
    parts.end()
  })
  return <primitive object={parts.group} />
}

/** The farm's tractor as you drive it on a delivery: the yard's own model (src/models/tractor.ts), the order's crates
 *  on its carrier until they are delivered or lost, and you on its seat in what you wear. */
function TheTractor() {
  const parts = useMemo(() => tractorParts(TRACTOR_SHAPE.carrier.slots.length), [])
  const people = useMemo(() => personParts(1), [])
  const you = useMemo(() => new PersonRig(lookOf('player', farm.outfit)), [])
  useEffect(
    () => () => {
      parts.dispose()
      people.dispose()
    },
    [parts, people],
  )
  const rolled = useRef(0)
  const yaw = useRef(0)
  useFrame((_, dt) => {
    seat.read?.()
    const p = seat.pose
    rolled.current += p.speed * Math.min(dt, 0.1)
    // backing up, you look over a shoulder
    const turned = yaw.current
    yaw.current = p.yaw
    const { phase } = useDrive.getState()
    const aboard = phase === 'done' || phase === 'failed' || !farm.special.order ? 0 : TRACTOR_SHAPE.carrier.slots.length
    parts.begin()
    putTractor(parts, p.x, p.z, p.yaw, rolled.current, aboard)
    parts.end()
    people.begin()
    you.root.position.set(p.x, 0, p.z)
    you.root.rotation.set(0, p.yaw, 0)
    seatDriver(you, p.speed < -0.3 ? 1.2 : Math.max(-0.5, Math.min(0.5, (p.yaw - turned) * 6)))
    you.write(people)
    people.end()
  })
  return (
    <>
      <primitive object={parts.group} />
      <primitive object={people.group} />
    </>
  )
}

/** A delivery's bales on the road (./circuit.ts): the autumn decoration's hay (src/models/decor.ts), bigger, each a
 *  box of the physics world that stops a tractor dead. */
function Bales() {
  const parts = useMemo(() => {
    const hay = decorModel('hay-bales').hay
    return new Parts<'hay' | 'shadow'>(
      { hay: { geometry: hay.shape.geometry(), max: BALES.length, material: hay.material ?? { roughness: 0.95 } }, shadow: shadowPart(BALES.length, 0.3) },
      'track-bales',
    )
  }, [])
  useEffect(() => () => parts.dispose(), [parts])
  useFrame(() => {
    parts.begin()
    for (const b of BALES) {
      parts.at(b.x, 0, b.z, b.heading, BALE_SCALE)
      parts.put('hay', 0, 0, 0)
      parts.put('shadow', 0, 0.012, 0, 0, 0, 0, 0.62)
    }
    parts.end()
  })
  return (
    <>
      <primitive object={parts.group} />
      <RigidBody type="fixed" colliders={false}>
        {BALES.map((b, i) => (
          <CuboidCollider key={i} args={[BALE.half, BALE.height / 2, BALE.half]} position={[b.x, BALE.height / 2, b.z]} rotation={[0, b.heading, 0]} />
        ))}
      </RigidBody>
    </>
  )
}
/** The decoration's stack of bales is 0.9 m across: on the road it is drawn this much bigger. */
const BALE_SCALE = (BALE.half * 2) / 0.9

/** The engine's hum (the drive film's own: src/film/driveSound.ts), following the vehicle's speed. */
function Hum() {
  const sound = useRef<EngineSound | null>(null)
  const was = useRef(0)
  useEffect(() => {
    const s = new EngineSound()
    sound.current = s
    return () => s.stop()
  }, [])
  useFrame((_, dt) => {
    const v = Math.abs(seat.pose.speed)
    sound.current?.drive(v, dt > 0 ? (v - was.current) / Math.max(dt, 1 / 120) : 0, false)
    was.current = v
  })
  return null
}

export default function Track() {
  const kind = useDrive((s) => s.kind)
  const vehicle = useRef<Vehicle | null>(null)
  const spec = useMemo(() => (kind === 'race' ? CAR_SPEC : tractorSpec(ladderLevel('tractor-speed'))), [kind])
  // you sit in it for as long as the track is in the scene, and the run waits on the grid
  useEffect(() => {
    live.run = newRun(runSpecOf(kind))
    sit()
    seat.hold = true
    return () => {
      live.run = null
      stand()
    }
  }, [kind])
  // the card before the drive, once the map is in (the race's medals, or the order aboard)
  const here = useHome((s) => s.map === 'track' && s.mapReady)
  useEffect(() => {
    if (here) useHome.getState().openPanel({ kind: 'drive', what: kind })
  }, [here, kind])
  // R puts you back on the road, as the second touch button does
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'KeyR' && !e.repeat && seat.on && !useHome.getState().panel) seat.input.reset = true
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const keep = useMemo(() => (v: Vehicle | null) => void (vehicle.current = v), [])
  /** once a physics step: the run's rules, with the vehicle as the step left it */
  const onStep = useMemo(
    () => (v: Vehicle) => {
      const run = live.run
      // (the curtain falling: you are on your way out, perhaps to another farm, and the run is over)
      if (!run || useHome.getState().curtain) return
      const p = v.body.translation()
      const q = v.body.rotation()
      const l = v.body.linvel()
      const events = stepRun(run, { x: p.x, z: p.z, vx: l.x, vz: l.z, up: 1 - 2 * (q.x * q.x + q.z * q.z) })
      seat.hold = held(run)
      seat.slow = run.off
      for (const e of events) runEvent(run, e)
    },
    [],
  )
  /** where the second button puts it: back at the last gate while the run goes, else on the grid */
  const backAt = useMemo(
    () => () => {
      const run = live.run
      if (!run) return null
      moved(run)
      return run.phase === 'go' ? backOnRoad(run) : GRID
    },
    [],
  )
  useEffect(() => {
    // tests and the console: window.__home.drive
    debugSet('drive', {
      seat,
      /** starts (and empties) the log of every physics step: [pedal, speed] */
      log: () => (lab.log = []),
      steps: () => lab.log ?? [],
      state: () => {
        const v = vehicle.current
        const run = live.run
        return {
          on: seat.on,
          pose: { ...seat.pose },
          input: { ...seat.input },
          hold: seat.hold,
          slow: seat.slow,
          grounded: v?.grounded() ?? 0,
          speed: v?.speed() ?? 0,
          run: run ? { phase: run.phase, ms: runMs(run), lap: run.lap, gate: run.gate, knocks: run.knocks } : null,
        }
      },
      /** the run itself, and the scripted driver's hands on the wheel (true: it drives; false: yours again) */
      run: () => live.run,
      auto: (on: boolean) => {
        seat.auto = on
          ? () => {
              const v = vehicle.current
              if (!v) return null
              const t = v.body.translation()
              const r = v.body.rotation()
              return scripted(
                { x: t.x, z: t.z, heading: Math.atan2(2 * (r.x * r.z + r.w * r.y), 1 - 2 * (r.x * r.x + r.y * r.y)), speed: v.speed() },
                undefined,
                useDrive.getState().kind === 'delivery' ? BALES : [],
              )
            }
          : null
      },
      /** puts the vehicle somewhere on the loop, standing (`s` metres along it, `off` to its right) */
      put: (s: number, off = 0) => {
        const v = vehicle.current
        if (!v) return
        const at = along(CIRCUIT, s)
        const t = v.body.translation()
        v.body.setTranslation({ x: at.x - Math.cos(at.heading) * off, y: t.y, z: at.z + Math.sin(at.heading) * off }, true)
        v.body.setRotation({ x: 0, y: Math.sin(at.heading / 2), z: 0, w: Math.cos(at.heading / 2) }, true)
        v.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        v.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
        if (live.run) moved(live.run)
      },
    })
  }, [])
  return (
    <group name="track">
      <Ground />
      <Gantry />
      <Driven spec={spec} at={GRID} onVehicle={keep} onStep={onStep} backAt={backAt} />
      {kind === 'race' ? <TheCar /> : <TheTractor />}
      {kind === 'delivery' && <Bales />}
      <Hum />
    </group>
  )
}
