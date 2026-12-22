import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { Group } from 'three'
import { headHome } from '../farm/wildscards/Cards'
import { reducedMotion } from '../fx/fx'
import { ARCH } from '../data/gates'
import { useInteractable } from '../lib/interaction'
import { playerState } from '../lib/playerState'
import { gateVeil, oldGate } from '../models/gate'
import { structureParts } from '../models/structures'
import { toScene, wilds } from './here'
import { useWildsRev } from './live'
import { veilMaterial } from './veil'
import { WORLDS, type WorldId } from './worlds'

/** This far from the gate the way home is marked on the compass (m). */
const FAR = 14

/** An old gate as it stands anywhere: its arch, the light in its opening, its two piers to bump into. */
export function OldGate({ world, x, z, turn, lit }: { world: WorldId; x: number; z: number; turn: number; lit: boolean }) {
  const { arch, veil, light } = useMemo(() => {
    const arch = structureParts(oldGate(world), `gate-${world}`)
    const light = veilMaterial(world)
    const model = gateVeil()
    const veil = structureParts({ veil: { ...model[Object.keys(model)[0] as keyof typeof model], castShadow: false, receiveShadow: false } }, `gate-${world}-veil`)
    for (const m of Object.values(veil.meshes)) m.material = light.material
    return { arch, veil, light }
  }, [world])
  useEffect(
    () => () => {
      arch.dispose()
      veil.dispose()
      light.material.dispose()
    },
    [arch, veil, light],
  )
  useFrame((_, dt) => {
    if (!reducedMotion()) light.uniforms.veilTime.value += Math.min(dt, 0.1)
  })
  const pier = (ARCH.half - ARCH.opening) / 2
  return (
    <>
      <group position={[x, 0, z]} rotation-y={turn}>
        <primitive object={arch.group} />
        <primitive object={veil.group} visible={lit} />
      </group>
      <RigidBody type="fixed" colliders={false} position={[x, 0, z]} rotation={[0, turn, 0]}>
        {[-1, 1].map((s) => (
          <CuboidCollider key={s} args={[pier, 1.6, ARCH.deep]} position={[s * (ARCH.opening + pier), 1.6, 0]} />
        ))}
        {/* (the light itself: you go through by the button) */}
        <CuboidCollider args={[ARCH.opening, 1.35, 0.06]} position={[0, 1.35, 0]} />
      </RigidBody>
    </>
  )
}

/** The gate you came through: the way back to the farm, on the compass once it is out of reach. */
export function GateHome({ world }: { world: WorldId }) {
  useWildsRev((s) => s.rev)
  const { gate, name } = WORLDS[world]
  const { x, z } = toScene(gate.x, gate.z)
  const root = useRef<Group>(null)
  useInteractable({
    id: 'wilds-gate',
    position: [x, 0.5, z],
    aim: [x, 1.6, z],
    box: { x: ARCH.half, z: 0.5 },
    radius: 1.7,
    label: 'Go back to the farm',
    icon: { verb: 'door', word: 'Home', art: 'house-with-garden' },
    ready: () =>
      wilds.inside === null && Math.hypot(playerState.position.x - x, playerState.position.z - z) > FAR ? { item: 'way-home', count: 1, name: `The way home from ${name.toLowerCase()}` } : null,
    run: headHome,
  })
  useFrame(() => {
    // (a kilometre off it is nowhere to be seen)
    if (root.current) root.current.visible = Math.hypot(playerState.position.x - x, playerState.position.z - z) < 90
  })
  return (
    <group ref={root}>
      <OldGate world={world} x={x} z={z} turn={gate.heading} lit />
    </group>
  )
}
