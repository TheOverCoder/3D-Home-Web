import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { AdditiveBlending, Color, DoubleSide, Group, MathUtils, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three'
import { placeSound } from '../audio/ambience'
import { farmSound } from '../audio/sound'
import { CHEST_FOOT, CHEST_SPOTS, chestSpot, type ChestSpot } from '../data/chestSpots'
import { inSunShadow } from '../data/layout'
import { reducedMotion } from '../fx/fx'
import { debugSet } from '../lib/debug'
import { useInteractable } from '../lib/interaction'
import { playerState } from '../lib/playerState'
import { Parts, shadowPart } from '../lib/sculpt'
import { castAsOne, type CastAsOne } from '../lib/sculpt/sun'
import { CHEST_HEIGHT, CHEST_HINGE, CHEST_LID, chestModel, glintGeometry } from '../models/chest'
import { partGeometry } from '../models/structures'
import { CHEST, chestsMost } from './chests'
import { LADDERS } from './data'
import { bump, chestHint, chestsStanding, farm, openChest, useFarm } from './state'

// The treasure chests on the farm's map (the rules: ./chests.ts and ./state/chests.ts; where one may hide:
// src/data/chestSpots.ts). Each chest standing is drawn shut at its spot, with a body to walk round and the action
// button's "Open" beside it; pressed, the farm opens it (its prize, its toast and its sounds are the farm's) and the
// chest is drawn once more as its box and its lid thrown open, for CHEST.opening seconds, then is gone.
//
// Nothing marks a chest from afar: no compass mark, no light. Within CHEST.near of one, a small star glints over it
// (unlit, additive: it lights nothing) and a quiet tink is heard now and then.
//
// Drawn as crowds (src/lib/sculpt/parts.ts): the chests where the sun's shadow map reaches cast into it, through one
// mesh while none is opening (castAsOne); the others (most of the lot lies outside the sun's box) have a soft shadow
// on the ground instead. Outdoors, on the farm's map only (src/scene/Maps.tsx).

/** The most chests the map holds: the ladder's top. */
const MOST = chestsMost(LADDERS.chests.levels)
/** How long the lid takes to swing open, and how long the chest takes to go at the end of its opening (seconds). */
const SWING = 0.45
const GOING = 0.3
/** A chest's glint: how far over the lid, how big across, and how often its tink is heard while you stay near (s). */
const GLINT_UP = 0.2
const GLINT_SIZE = 0.24
const TINK_EVERY = 9
/** A soft shadow's size against the chest's footprint. */
const SOFT = 1.55

/** A chest casts a real shadow where its foot and its top are inside the sun's shadow box, its own width in from the
 *  box's sides (as the decoration: src/farm/decorScene.tsx); elsewhere a soft one lies under it. */
const sunny = (s: ChestSpot) => inSunShadow(s.x, 0, s.z, CHEST_FOOT.hx + 0.5) && inSunShadow(s.x, CHEST_HEIGHT, s.z, CHEST_FOOT.hx + 0.5)

/** A spot's footprint as it faces, for the button's reach (half its size each way along the map's axes). */
const boxOf = (s: ChestSpot) => (Math.abs(Math.sin(s.heading)) > 0.5 ? { x: CHEST_FOOT.hz, z: CHEST_FOOT.hx } : { x: CHEST_FOOT.hx, z: CHEST_FOOT.hz })

const SCALE = new Vector3()
const LOCAL = new Matrix4()
const QUAT = new Quaternion()
const SPIN = new Quaternion()
const AXIS = new Vector3(0, 0, 1)
const ZERO = new Vector3()
const TINT = new Color()
const easeOutBack = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2

/** The body of a chest (the player walks round it) at its spot. */
function ChestBody({ spot }: { spot: ChestSpot }) {
  return (
    <RigidBody type="fixed" colliders={false} position={[spot.x, 0, spot.z]} rotation={[0, spot.heading, 0]}>
      <CuboidCollider args={[CHEST_FOOT.hx, CHEST_HEIGHT / 2, CHEST_FOOT.hz]} position={[0, CHEST_HEIGHT / 2, 0]} />
    </RigidBody>
  )
}

/** A chest standing shut: its body, and the action button's offer beside it. No `ready()`: the compass never marks a
 *  chest (it is found, not pointed at). */
function ChestHere({ spot, open }: { spot: ChestSpot; open: (spot: ChestSpot) => void }) {
  useInteractable({
    id: `chest-${spot.id}`,
    position: [spot.x, 0.3, spot.z],
    aim: [spot.x, CHEST_HEIGHT * 0.7, spot.z],
    box: boxOf(spot),
    radius: CHEST.reach,
    label: 'Open the treasure chest',
    icon: { verb: 'pick', word: 'Open', art: 'gem-stone' },
    run: () => open(spot),
  })
  return <ChestBody spot={spot} />
}

export function Chests() {
  useFarm((s) => s.rev)
  const standing = chestsStanding()
  /** the chest being opened (its body stays until it is gone) */
  const [opening, setOpening] = useState<ChestSpot | null>(null)
  const anim = useRef<{ spot: ChestSpot; t: number } | null>(null)

  const { cast, soft, glints, castRoot, root } = useMemo(() => {
    const model = chestModel()
    const part = (key: 'closed' | 'base' | 'lid', max: number, castShadow: boolean) => ({ geometry: partGeometry(model[key]), max, material: model[key].material, castShadow, receiveShadow: true })
    const cast = new Parts({ closed: part('closed', MOST, true), base: part('base', 1, true), lid: part('lid', 1, true) }, 'chests')
    const soft = new Parts({ closed: part('closed', MOST, false), base: part('base', 1, false), lid: part('lid', 1, false), shadow: shadowPart(MOST + 1, 0.3) }, 'chests-out')
    // the glint: an unlit star, added to what is behind it (it lights nothing and writes no depth)
    const glint = new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false })
    const glints = new Parts({ glint: { geometry: glintGeometry(), max: 2 * (MOST + 1), material: glint, receiveShadow: false } }, 'chest-glints', false)
    const castRoot = new Group()
    castRoot.name = 'chests-cast'
    castRoot.add(cast.group)
    const root = new Group()
    root.name = 'chests'
    root.add(castRoot, soft.group, glints.group)
    return { cast, soft, glints, castRoot, root, glint }
  }, [])
  const sun = useRef<CastAsOne | null>(null)
  /** what was last put: the chests standing, and whether one was opening */
  const put = useRef<{ key: string | null; moving: boolean }>({ key: null, moving: false })
  /** the glints shown at the last frame, and when each chest's tink was last heard */
  const shown = useRef(0)
  const heard = useRef(new Map<string, number>())

  useEffect(() => {
    // ?debug: the chests standing, the one opening and its lid, the glints shown, and whether they cast as one mesh
    debugSet('chests', {
      standing: () => farm.chests.at.slice(),
      opening: () => anim.current?.spot.id ?? null,
      glints: () => shown.current,
      castsAsOne: () => !!sun.current,
      near: CHEST.near,
      reach: CHEST.reach,
      wait: CHEST.wait,
      height: CHEST_HEIGHT,
      spots: CHEST_SPOTS,
      hint: chestHint,
      open: openChest,
      // tests: these chests standing now (the ladder as high as they need), every other place a whole wait away
      stand: (ids: string[]) => {
        const at = ids.filter((id) => chestSpot(id)).slice(0, MOST)
        farm.ladders.chests = Math.max(farm.ladders.chests, at.length - 1)
        const c = farm.chests
        farm.chests = { at, wait: Array.from({ length: chestsMost(farm.ladders.chests) - at.length }, () => CHEST.wait), last: c.last && !at.includes(c.last) ? c.last : null, opened: c.opened }
        bump()
      },
    })
    return () => {
      sun.current?.release()
      sun.current = null
      cast.dispose()
      soft.dispose()
      glints.dispose()
    }
  }, [cast, soft, glints])

  const open = useCallback((spot: ChestSpot) => {
    if (!openChest(spot.id)) return
    anim.current = { spot, t: 0 }
    setOpening(spot)
  }, [])

  /** Every chest standing, shut, and the one opening with its lid at `angle` and at `size` of itself. */
  const pose = (angle: number, size: number) => {
    cast.begin()
    soft.begin()
    for (const s of chestsStanding()) {
      const crowd = sunny(s) ? cast : soft
      crowd.at(s.x, 0, s.z, s.heading)
      crowd.put('closed', 0, 0, 0)
      if (crowd === soft) soft.put('shadow', 0, 0.012, 0, 0, 0, 0, SCALE.set(CHEST_FOOT.hx * SOFT, 1, CHEST_FOOT.hz * SOFT))
    }
    const a = anim.current
    if (a) {
      const crowd = sunny(a.spot) ? cast : soft
      crowd.at(a.spot.x, 0, a.spot.z, a.spot.heading, size)
      crowd.put('base', 0, 0, 0)
      crowd.put('lid', CHEST_HINGE[0], CHEST_HINGE[1], CHEST_HINGE[2], angle)
      if (crowd === soft) soft.put('shadow', 0, 0.012, 0, 0, 0, 0, SCALE.set(CHEST_FOOT.hx * SOFT, 1, CHEST_FOOT.hz * SOFT))
    }
    cast.end()
    soft.end()
  }

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const a = anim.current
    const key = farm.chests.at.join('|')
    if (a) {
      // the lid swings open, the chest stands open, then it goes
      a.t += dt
      if (a.t >= CHEST.opening) {
        anim.current = null
        setOpening(null)
      }
    }
    const now = anim.current
    if (now || put.current.moving || key !== put.current.key) {
      // something changed: the casting ones cast on their own until all stand still again
      sun.current?.release()
      sun.current = null
      const angle = now ? MathUtils.lerp(CHEST_LID.shut, CHEST_LID.open, reducedMotion() ? 1 : easeOutBack(Math.min(1, now.t / SWING))) : CHEST_LID.shut
      const size = now ? MathUtils.smoothstep(CHEST.opening - now.t, 0, GOING) : 1
      pose(angle, Math.max(0.001, size))
      put.current = { key, moving: !!now }
    }
    if (!sun.current && !now) {
      root.updateMatrixWorld(true)
      sun.current = castAsOne(castRoot)
    }

    // the glints: over each chest within CHEST.near of the player, and a burst
    // over the one opening; a tink as you come near, and now and then while you stay
    const p = playerState.position
    const t = state.clock.elapsedTime
    const still = reducedMotion()
    let n = 0
    QUAT.copy(state.camera.quaternion)
    const star = (x: number, y: number, z: number, size: number, bright: number, turn: number) => {
      glints.at(x, y, z)
      LOCAL.compose(ZERO, SPIN.setFromAxisAngle(AXIS, turn).premultiply(QUAT), SCALE.set(size, size, size))
      // (added to what is behind it: a warm gold that leaves the scene's own colour showing through)
      glints.putMatrix('glint', LOCAL, TINT.setRGB(bright * 0.85, bright * 0.66, bright * 0.22))
      n++
    }
    const nearOnes: { s: ChestSpot; k: number }[] = []
    for (const s of chestsStanding()) {
      const d = Math.hypot(s.x - p.x, s.z - p.z)
      if (d > CHEST.near + 3) heard.current.delete(s.id)
      if (d >= CHEST.near) continue
      // (fading in over the last two metres of CHEST.near, and down again beside it: there the chest itself is the find)
      nearOnes.push({ s, k: Math.min(1, (CHEST.near - d) / 2) * MathUtils.lerp(0.45, 1, MathUtils.smoothstep(d, 1.2, 3)) })
      if (t - (heard.current.get(s.id) ?? -Infinity) >= TINK_EVERY) {
        heard.current.set(s.id, t)
        const where = placeSound(s.x, s.z)
        farmSound('tink', where.pan, where.near, null)
      }
    }
    if (!nearOnes.length && !now && !shown.current) return
    glints.begin()
    nearOnes.forEach(({ s, k }, i) => {
      // one slow star over the lid and a quick small one beside it, out of step
      const slow = still ? 0.8 : 0.55 + 0.45 * Math.abs(Math.sin(t * 1.7 + i * 1.3))
      const quick = still ? 0 : Math.max(0, Math.sin(t * 3.1 + i * 2.1))
      star(s.x, CHEST_HEIGHT + GLINT_UP, s.z, GLINT_SIZE * slow, k * slow, still ? 0 : t * 0.5)
      if (quick > 0.05) star(s.x + 0.17, CHEST_HEIGHT + GLINT_UP * 0.45, s.z + 0.06, GLINT_SIZE * 0.45 * quick, k * quick, still ? 0.4 : -t * 0.8)
    })
    if (now) {
      // the burst as the lid flies open: a star that grows and fades
      const k = Math.min(1, now.t / (SWING * 2.4))
      if (k < 1) star(now.spot.x, CHEST_HEIGHT + GLINT_UP * 0.6, now.spot.z, GLINT_SIZE * (0.8 + 2.2 * k), 1 - k, still ? 0 : now.t * 2)
    }
    glints.end()
    shown.current = n
  })

  return (
    <group name="farm-chests">
      <primitive object={root} />
      {standing.map((s) => (
        <ChestHere key={s.id} spot={s} open={open} />
      ))}
      {opening && <ChestBody spot={opening} />}
    </group>
  )
}
