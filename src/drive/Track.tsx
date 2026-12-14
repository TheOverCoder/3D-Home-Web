import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial } from 'three'
import { CAR_PAINTS } from '../farm/carPaints'
import { farm, useFarm } from '../farm/state'
import { surface } from '../lib/proceduralTextures'
import { seasonal } from '../lib/sculpt/material'
import { paintTint, putRollingCar, rollingCarParts } from '../models/car'
import { CIRCUIT, GRID, GROUND, LINE, ROAD } from './circuit'
import { debugSet } from '../lib/debug'
import { Driven, lab } from './Driven'
import { along } from './path'
import { seat, sit, stand } from './seat'
import { CAR_SPEC } from './specs'
import type { Vehicle } from './vehicle'

// The track (src/scene/Maps.tsx mounts it as the third map): flat ground as far as its invisible walls, one closed road
// (./circuit.ts), and the vehicle you came to drive. You sit in it from the moment the map is in until it goes
// (./seat.ts): there is no walking here, and nothing to press.

type V3 = [number, number, number]

const ASPHALT: V3 = [0.2, 0.21, 0.23]
const WHITE: V3 = [0.86, 0.86, 0.84]
const RED: V3 = [0.62, 0.13, 0.1]
/** The kerb's width, and how many of the road's points a block of its colour runs (as the dashes down the middle). */
const KERB = 0.7
const BLOCK = 3
const DASH = 0.14

/** The road as one mesh, coloured by its corners: the asphalt, a red and white kerb along each edge, dashes down the
 *  middle, and the start line across it. Flat, a hair over the lawn. */
function roadGeometry(): BufferGeometry {
  const n = CIRCUIT.xs.length
  const pos: number[] = []
  const col: number[] = []
  const quad = (a: V3, b: V3, c: V3, d: V3, tint: V3) => {
    for (const p of [a, b, c, a, c, d]) {
      pos.push(...p)
      col.push(...tint)
    }
  }
  /** a point of the road: `i` along it, `off` metres to its right, `y` up */
  const at = (i: number, off: number, y: number): V3 => {
    const j = (i + 1) % n
    const k = (i + n - 1) % n
    const dx = CIRCUIT.xs[j] - CIRCUIT.xs[k]
    const dz = CIRCUIT.zs[j] - CIRCUIT.zs[k]
    const len = Math.hypot(dx, dz) || 1
    return [CIRCUIT.xs[i % n] + (-dz / len) * off, y, CIRCUIT.zs[i % n] + (dx / len) * off]
  }
  const half = ROAD.width / 2
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    // (a strip from the left edge to the right, wound to face up)
    const strip = (from: number, to: number, y: number, tint: V3) => quad(at(i, from, y), at(j, from, y), at(j, to, y), at(i, to, y), tint)
    strip(-half, half, 0.02, ASPHALT)
    const block = Math.floor(i / BLOCK) % 2 === 0
    strip(-half - KERB, -half, 0.025, block ? RED : WHITE)
    strip(half, half + KERB, 0.025, block ? RED : WHITE)
    if (block) strip(-DASH, DASH, 0.026, WHITE)
  }
  // the start line: a white band across the road
  const line = along(CIRCUIT, LINE)
  const fx = Math.sin(line.heading)
  const fz = Math.cos(line.heading)
  const corner = (ahead: number, off: number): V3 => [line.x + fx * ahead - fz * off, 0.03, line.z + fz * ahead + fx * off]
  quad(corner(-0.5, -half), corner(0.5, -half), corner(0.5, half), corner(-0.5, half), WHITE)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  g.computeVertexNormals()
  return g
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

export default function Track() {
  const vehicle = useRef<Vehicle | null>(null)
  // you sit in it for as long as the track is in the scene
  useEffect(() => {
    sit()
    return stand
  }, [])
  const keep = useMemo(() => (v: Vehicle | null) => void (vehicle.current = v), [])
  useEffect(() => {
    // tests and the console: window.__home.drive
    debugSet('drive', {
      seat,
      /** starts (and empties) the log of every physics step: [pedal, speed] */
      log: () => (lab.log = []),
      steps: () => lab.log ?? [],
      state: () => {
        const v = vehicle.current
        return { on: seat.on, pose: { ...seat.pose }, input: { ...seat.input }, grounded: v?.grounded() ?? 0, speed: v?.speed() ?? 0 }
      },
    })
  }, [])
  return (
    <group name="track">
      <Ground />
      <Driven spec={CAR_SPEC} at={GRID} onVehicle={keep} />
      <TheCar />
    </group>
  )
}
