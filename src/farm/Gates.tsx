import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { ARCH, GATE_SPOTS, PLAZA } from '../data/gates'
import { debugSet } from '../lib/debug'
import { useInteractable } from '../lib/interaction'
import { plaza } from '../models/gate'
import { structureParts } from '../models/structures'
import { useHome } from '../store'
import { enterWilds } from '../wilds/enter'
import { OldGate } from '../wilds/Gate'
import { WORLDS, WORLD_IDS, type WorldId } from '../wilds/worlds'
import { farm, useFarm, wildsOpen, wildsStatus } from './state'
import { SHOWS, showsNow } from './strollReach'

// The old gates past the street's south end (src/data/gates.ts): a round of worn paving, and three weathered arches,
// dark until their level, then each lit in the colour of the world behind it. One mark on the farm's compass for all of
// them, when something waits behind one: a ripe glade, a villager you can help, the caravan.

export function Gates() {
  useFarm((s) => s.rev)
  const paving = useMemo(() => structureParts(plaza(), 'gates-plaza'), [])
  useEffect(() => () => paving.dispose(), [paving])
  useEffect(() => debugSet('gates', { enter: enterWilds }), [])
  const root = useRef<Group>(null)
  useFrame(() => {
    // (the whole plaza is hidden once the haze hides it: ./strollReach.ts, the eye ./Stroll.tsx keeps)
    if (root.current) root.current.visible = showsNow(PLAZA.x, PLAZA.z, SHOWS.tall, PLAZA.r + 1)
  })
  const lit = wildsOpen()
  return (
    <>
      <group ref={root} name="old-gates">
        {/* (its paving lies over the end of the street, whose kerbs stand 5½ cm high) */}
        <group position={[PLAZA.x, 0, PLAZA.z]} scale-y={3.2}>
          <primitive object={paving.group} />
        </group>
        {WORLD_IDS.map((w) => (
          <OldGate key={w} world={w} {...GATE_SPOTS[w]} lit={lit} />
        ))}
      </group>
      {WORLD_IDS.map((w) => (
        <Way key={w} world={w} />
      ))}
    </>
  )
}

/** What waits behind a gate, for the compass (one gate marks one thing). */
function waiting(world: WorldId) {
  if (!wildsOpen()) return null
  const s = wildsStatus()
  if (world === 'nature') return s.ripe ? { item: 'gates', count: s.ripe, name: 'Ripe in the wild country' } : null
  if (world === 'village') return s.canGive ? { item: 'gates', count: s.canGive, name: 'The village asks for what you have' } : null
  // (once you have met them: no mark stands there for a player who never went)
  return farm.wilds.desert.last && s.wait <= 0 && !s.run ? { item: 'gates', count: 1, name: 'The caravan has a new challenge' } : null
}

function Way({ world }: { world: WorldId }) {
  const openPanel = useHome((s) => s.openPanel)
  const at = GATE_SPOTS[world]
  useInteractable({
    id: `gate-${world}`,
    position: [at.x, 0.5, at.z],
    aim: [at.x, 1.6, at.z],
    box: { x: ARCH.half * Math.abs(Math.cos(at.turn)) + 0.3, z: ARCH.half * Math.abs(Math.sin(at.turn)) + 0.3 },
    radius: 1.5,
    label: () => (wildsOpen() ? `Through the gate: ${WORLDS[world].name.toLowerCase()}` : `An old gate: ${WORLDS[world].name.toLowerCase()}`),
    icon: { verb: 'door', word: 'Go', art: 'glowing-star' },
    ready: () => waiting(world),
    run: () => openPanel({ kind: 'gate', world }),
  })
  return null
}
