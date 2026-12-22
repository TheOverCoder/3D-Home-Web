import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { Color, Vector3 } from 'three'
import { personById, personLook } from '../data/people'
import { decorModel } from '../farm/decorModels'
import { LADDERS } from '../farm/data'
import { housesOpen } from '../farm/wilds'
import { farm, houseNow, ladderNextPrice, useFarm } from '../farm/state'
import { reducedMotion } from '../fx/fx'
import { useInteractable } from '../lib/interaction'
import { Parts, shadowPart, type PartDef } from '../lib/sculpt'
import { callMark } from '../models/callMark'
import { plaza } from '../models/gate'
import { PersonRig, personParts, sitAtDesk } from '../models/person'
import { partGeometry, structureParts, type Structure } from '../models/structures'
import { COTTAGE_TINTS, cottage, cottageRoom, noticeBoard, olive } from '../models/villageHouse'
import { useHome } from '../store'
import { coinSum } from '../ui/coinSum'
import { enterCottage, leaveCottage } from './enter'
import { COTTAGE, toScene, wilds } from './here'
import { useWildsRev } from './live'
import { COTTAGES, COTTAGE_HALF, ROOM, SQUARE, type CottageSpot } from './village'

// The village behind its gate: the square, six cottages with a "!" over each whose villager asks for something from the
// farm, and the one room behind every door, furnished for whoever lives there. What they ask for and pay is the farm's
// (src/farm/state/wilds.ts); its card is the `favour` panel.

/** A crowd of one model standing at each of `at` (scene metres), casting nothing. */
function standing<K extends string>(model: Structure<K>, name: string, at: readonly { x: number; z: number; heading?: number; scale?: number }[]): Parts<K> {
  const keys = Object.keys(model) as K[]
  const defs = {} as Record<K, PartDef>
  for (const k of keys) defs[k] = { geometry: partGeometry(model[k]), max: at.length, material: model[k].material, castShadow: false, receiveShadow: true }
  const parts = new Parts<K>(defs, name)
  parts.begin()
  for (const p of at) {
    parts.at(p.x, 0, p.z, p.heading ?? 0, p.scale ?? 1)
    for (const k of keys) parts.put(k, 0, 0, 0)
  }
  parts.end()
  return parts
}

const SIZE = new Vector3()

export function Village() {
  useWildsRev((s) => s.rev)
  const { x, z } = toScene(0, 0)
  return (
    <>
      <group position={[x, 0, z]}>
        <Square />
      </group>
      <RigidBody type="fixed" colliders={false} position={[x, 0, z]} key={`${x},${z}`}>
        {COTTAGES.map((c) => (
          <CuboidCollider key={c.k} args={[COTTAGE_HALF.x, 1.6, COTTAGE_HALF.z]} position={[c.x, 1.6, c.z]} rotation={[0, c.turn, 0]} />
        ))}
        <CylinderCollider args={[1, 0.8]} position={[SQUARE.well.x, 1, SQUARE.well.z]} />
        {SQUARE.lamps.map((l) => (
          <CylinderCollider key={`l${l.x}`} args={[1.2, 0.12]} position={[l.x, 1.2, l.z]} />
        ))}
        {SQUARE.trees.map((t) => (
          <CylinderCollider key={`t${t.x}`} args={[1.5, 0.3]} position={[t.x, 1.5, t.z]} />
        ))}
        {SQUARE.benches.map((b) => (
          <CuboidCollider key={`b${b.x}`} args={[0.75, 0.25, 0.25]} position={[b.x, 0.25, b.z]} rotation={[0, b.heading, 0]} />
        ))}
        <CuboidCollider args={[0.7, 0.9, 0.12]} position={[SQUARE.board.x, 0.9, SQUARE.board.z]} rotation={[0, SQUARE.board.turn, 0]} />
      </RigidBody>
      {COTTAGES.map((c) => (
        <Door key={c.k} at={c} />
      ))}
      <Board />
      <Room />
    </>
  )
}

/** Everything of the square that stands still, and the marks over the houses that ask. */
function Square() {
  useFarm((s) => s.rev)
  const open = housesOpen(farm.ladders)
  // (the houses still to open have their shutters closed)
  const homes = useMemo(
    () =>
      ([0, 1, 2] as const).flatMap((tint) =>
        [false, true].flatMap((shut) => {
          const at = COTTAGES.filter((c) => c.tint === tint && c.k >= open === shut).map((c) => ({ x: c.x, z: c.z, heading: c.turn }))
          return at.length ? [standing(cottage(tint, { shut }), `village-cottage-${tint}${shut ? '-shut' : ''}`, at) as Parts] : []
        }),
      ),
    [open],
  )
  useEffect(() => () => homes.forEach((p) => p.dispose()), [homes])
  const { still, marks } = useMemo(() => {
    const still = [
      standing(plaza(), 'village-paving', [{ x: 0, z: 0, scale: 1.5 }]),
      standing(decorModel('well'), 'village-well', [SQUARE.well]),
      standing(decorModel('lamp'), 'village-lamps', SQUARE.lamps),
      standing(decorModel('bench'), 'village-benches', SQUARE.benches),
      standing(olive(), 'village-olives', SQUARE.trees),
      standing(noticeBoard(), 'village-board', [{ ...SQUARE.board, heading: SQUARE.board.turn }]),
    ] as Parts[]
    const shades = [
      ...COTTAGES.map((c) => ({ x: c.x, z: c.z, hx: COTTAGE_HALF.x + 0.9, hz: COTTAGE_HALF.z + 0.9, heading: c.turn })),
      ...SQUARE.trees.map((t) => ({ x: t.x, z: t.z, hx: 1.7, hz: 1.7, heading: 0 })),
      ...SQUARE.lamps.map((l) => ({ x: l.x, z: l.z, hx: 0.42, hz: 0.42, heading: 0 })),
      ...SQUARE.benches.map((b) => ({ x: b.x, z: b.z, hx: 1, hz: 0.5, heading: b.heading })),
      { ...SQUARE.well, hx: 1.2, hz: 1.2, heading: 0 },
    ]
    const shadows = new Parts({ shadow: shadowPart(shades.length, 0.26) }, 'village-shadows', false)
    shadows.begin()
    for (const s of shades) {
      shadows.at(s.x, 0, s.z, s.heading)
      shadows.put('shadow', 0, 0.026, 0, 0, 0, 0, SIZE.set(s.hx, 1, s.hz))
    }
    shadows.end()
    still.push(shadows as Parts)
    const model = callMark() as Structure
    const defs: Record<string, PartDef> = {}
    for (const k of Object.keys(model)) defs[k] = { geometry: partGeometry(model[k]), max: COTTAGES.length, material: model[k].material, castShadow: false, receiveShadow: false }
    return { still, marks: new Parts(defs, 'village-marks') }
  }, [])
  useEffect(
    () => () => {
      for (const p of still) p.dispose()
      marks.dispose()
    },
    [still, marks],
  )
  useFrame((state) => {
    const t = reducedMotion() ? 0 : state.clock.elapsedTime
    marks.begin()
    for (const c of COTTAGES) {
      if (!houseNow(c.k).ask) continue
      marks.at(c.x, 5.6 + Math.sin(t * 2 + c.k) * 0.12, c.z, c.turn + Math.sin(t * 0.9 + c.k) * 0.5, 1.9)
      for (const k of Object.keys(marks.meshes)) marks.put(k, 0, 0, 0)
    }
    marks.end()
  })
  return (
    <group name="village">
      {[...homes, ...still].map((p) => (
        <primitive key={p.group.name} object={p.group} />
      ))}
      <primitive object={marks.group} />
    </group>
  )
}

/** A cottage's door: open to you, the way in (and on the compass while its villager asks); the next one to open, a
 *  price tag on it; the ones after it shut. */
function Door({ at }: { at: CottageSpot }) {
  useFarm((s) => s.rev)
  const openPanel = useHome((s) => s.openPanel)
  const p = toScene(at.door.x, at.door.z)
  const now = () => houseNow(at.k)
  const next = () => at.k === housesOpen(farm.ladders)
  const { name } = personById(at.who)
  useInteractable({
    id: `cottage-${at.k}`,
    position: [p.x, 1, p.z],
    aim: [p.x, 1.2, p.z],
    radius: 1.6,
    enabled: () => now().open,
    label: () => (now().ask ? `Go in: ${name} is asking for something` : `Visit ${name}`),
    icon: () => ({ verb: 'door', word: 'Go in', art: now().ask ? 'waving-hand' : 'house' }),
    // (not from inside a room: its people are before you, the doors nowhere to walk to)
    ready: () => (wilds.inside === null && now().open && now().ask ? { item: 'call', count: 1, name: `${name} is asking for something` } : null),
    tag: () => {
      if (now().open || !next()) return null
      const price = ladderNextPrice('village')
      return { kind: 'price', label: `${LADDERS.village.name} · ${coinSum(price)} coins`, price, at: { x: p.x, y: 1.5, z: p.z }, open: () => openPanel({ kind: 'ladder', id: 'village' }) }
    },
    run: () => enterCottage(at.k),
  })
  return null
}

const WALLS = COTTAGE_TINTS.map((c) => new Color(c.plaster))

/** The notice board by the way in: what the village sells, its houses and its patience. */
function Board() {
  useWildsRev((s) => s.rev)
  const openPanel = useHome((s) => s.openPanel)
  const { x, z } = toScene(SQUARE.board.x, SQUARE.board.z)
  useInteractable({
    id: 'village-board',
    position: [x, 1, z],
    aim: [x, 1.4, z],
    box: { x: 0.7, z: 0.25 },
    radius: 1.3,
    enabled: () => wilds.inside === null,
    label: 'Read the notice board',
    icon: { verb: 'watch', word: 'Read', art: 'open-book' },
    run: () => openPanel({ kind: 'cottages' }),
  })
  return null
}

/** The room behind the door you went through: its walls in the house's own plaster, its villager at the table. */
function Room() {
  useWildsRev((s) => s.rev)
  const k = wilds.inside
  const room = useMemo(() => structureParts(cottageRoom() as Structure, 'cottage-room'), [])
  useEffect(() => () => room.dispose(), [room])
  useEffect(() => {
    const tint = k === null ? WALLS[0] : WALLS[COTTAGES[k].tint]
    room.begin()
    room.at(0, 0, 0)
    for (const part of Object.keys(room.meshes)) room.put(part, 0, 0, 0, 0, 0, 0, 1, part === 'walls' ? tint : undefined)
    room.end()
  }, [room, k])
  const mid = { x: (COTTAGE.maxX - COTTAGE.minX) / 2, z: (COTTAGE.maxZ - COTTAGE.minZ) / 2 }
  return (
    <group visible={k !== null} name="cottage-inside">
      <group position={[ROOM.x, 0, ROOM.z]}>
        <primitive object={room.group} />
      </group>
      {/* (its walls only while you are in it: out of doors the same ground is open country) */}
      {k !== null && (
        <RigidBody type="fixed" colliders={false} position={[ROOM.x, 0, ROOM.z]}>
          {[-1, 1].map((s) => (
            <CuboidCollider key={`x${s}`} args={[0.2, 1.6, mid.z + 0.4]} position={[s * (mid.x + 0.2), 1.6, 0]} />
          ))}
          {[-1, 1].map((s) => (
            <CuboidCollider key={`z${s}`} args={[mid.x + 0.4, 1.6, 0.2]} position={[0, 1.6, s * (mid.z + 0.2)]} />
          ))}
          <CuboidCollider args={[ROOM.table.hx, 0.4, ROOM.table.hz]} position={[0, 0.4, ROOM.table.z - ROOM.z]} />
          <CuboidCollider args={[0.3, 0.5, 0.3]} position={[0, 0.5, ROOM.chair.z - ROOM.z]} />
          {/* the chair at the side, the hearth, the cupboard and the chest (src/models/cottageRoom.ts) */}
          <CuboidCollider args={[0.25, 0.5, 0.25]} position={[-1.08, 0.5, -0.42]} />
          <CuboidCollider args={[0.45, 1.4, 0.74]} position={[2.45, 1.4, -0.2]} />
          <CuboidCollider args={[0.66, 1, 0.26]} position={[1.3, 1, -2.18]} />
          <CuboidCollider args={[0.28, 0.4, 0.54]} position={[-2.62, 0.4, 0.75]} />
        </RigidBody>
      )}
      {k !== null && <Villager key={k} k={k} />}
    </group>
  )
}

/** Whoever lives here, sitting at the table, a "!" over them while they ask; and the door out. */
function Villager({ k }: { k: number }) {
  const { who } = COTTAGES[k]
  const { name } = personById(who)
  const openPanel = useHome((s) => s.openPanel)
  const { parts, rig, mark } = useMemo(() => {
    const look = personLook(who)!
    const parts = personParts(1, 1)
    const rig = new PersonRig({ ...look, basket: false, seated: true })
    rig.root.position.set(ROOM.chair.x, 0, ROOM.chair.z)
    return { parts, rig, mark: structureParts(callMark() as Structure, 'cottage-mark') }
  }, [who])
  useEffect(
    () => () => {
      parts.dispose()
      mark.dispose()
    },
    [parts, mark],
  )
  useFrame((state) => {
    const t = reducedMotion() ? 0 : state.clock.elapsedTime
    sitAtDesk(rig, ROOM.seat, Math.sin(t * 0.33 + k) * 0.18)
    rig.hips.position.y += Math.sin(t * 1.6) * 0.003
    parts.begin()
    rig.write(parts)
    parts.end()
    mark.group.visible = !!houseNow(k).ask
    mark.group.position.set(ROOM.chair.x, 1.85 + Math.sin(t * 2) * 0.04, ROOM.chair.z)
    mark.group.rotation.y = Math.sin(t * 0.9) * 0.5
    mark.group.scale.setScalar(0.62)
  })
  useInteractable({
    id: 'villager',
    position: [ROOM.table.x, 1, ROOM.table.z],
    aim: [ROOM.chair.x, 1.2, ROOM.chair.z],
    box: { x: ROOM.table.hx, z: ROOM.table.hz },
    // (from the doorway on: whoever lives here is what you came for)
    radius: 2.2,
    label: `Talk to ${name}`,
    icon: { verb: 'talk', word: 'Talk', art: 'waving-hand' },
    run: () => openPanel({ kind: 'favour', house: k }),
  })
  useInteractable({
    id: 'cottage-out',
    position: [ROOM.door.x, 1, ROOM.door.z],
    aim: [ROOM.door.x, 1.2, ROOM.door.z],
    radius: 1.1,
    label: 'Go out',
    icon: { verb: 'door', word: 'Go out', art: 'sun' },
    run: () => void leaveCottage(),
  })
  return (
    <>
      <primitive object={parts.group} />
      <primitive object={mark.group} />
    </>
  )
}
