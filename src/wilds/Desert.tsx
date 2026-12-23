import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { personLook } from '../data/people'
import { decorModel } from '../farm/decorModels'
import { endRun, farm, findInRun, tickRun, toast, useFarm } from '../farm/state'
import { runWhole, WILDS } from '../farm/wilds'
import { farmSound } from '../audio/sound'
import { reducedMotion } from '../fx/fx'
import { debugSet } from '../lib/debug'
import { useInteractable } from '../lib/interaction'
import { playerState } from '../lib/playerState'
import { Parts, shadowPart, type PartDef } from '../lib/sculpt'
import { clock } from '../lib/time'
import { callMark } from '../models/callMark'
import { camelParts, putCamel, type CamelPose } from '../models/camel'
import { CHEST_HINGE, CHEST_LID, chestModel } from '../models/chest'
import { datePalm, jar, nomadTent } from '../models/desert'
import { PersonRig, personParts } from '../models/person'
import { partGeometry, structureParts, type Structure } from '../models/structures'
import { busy, useHome } from '../store'
import { toScene, wilds } from './here'
import { useWildsRev } from './live'
import { Lamps } from './Lamps'
import { desertSites, trailLamps } from './places'
import { trail, warmth } from './chase'

// The desert's camp by the gate and what is asked there once in a while: five camels gone astray to walk home, an
// old map with a cross on it, or the lamps of the caravan's trail to light (./Lamps.tsx; src/farm/state/wilds.ts keeps
// the run, its clock and its prizes; ./chase.ts what the scene works out). The camp is the world's, east of the gate, on
// the ground ./worlds.ts keeps clear.

const CAMP = {
  tent: { x: 7.4, z: -1.6, turn: -1.9 },
  fire: { x: 4.6, z: 0.6 },
  jars: [
    { x: 5.9, z: -3.9 },
    { x: 6.5, z: -4.4 },
  ],
  palms: [
    { x: 9.6, z: 3.2, turn: 0.4 },
    { x: 10.4, z: -4.8, turn: 2.1 },
  ],
  leader: { x: 3.4, z: -1.5, turn: -2.4 },
  /** the caravan at rest: one lying, one standing */
  camels: [
    { x: 7.2, z: 3.4, turn: -2.2, pose: 'couched' as const },
    { x: 3.6, z: 5.2, turn: 2.6, pose: 'stand' as const },
  ],
} as const
/** Seconds till the caravan has something for you again. */
const startsIn = () => farm.wilds.desert.wait
/** This near the leader, a whole train is home (m). */
const HOME = 9
/** The last lamp of the trail lit, this long to see it before the card (seconds). */
const SEEN = 1.6
/** The most camels drawn at once: the camp's, and the five astray. */
const MOST = 7

export function Desert() {
  useWildsRev((s) => s.rev)
  const { x, z } = toScene(0, 0)
  return (
    <>
      <group position={[x, 0, z]}>
        <Camp />
      </group>
      <RigidBody key={`${x},${z}`} type="fixed" colliders={false} position={[x, 0, z]}>
        <CuboidCollider args={[2.1, 1, 1.2]} position={[CAMP.tent.x, 1, CAMP.tent.z]} rotation={[0, CAMP.tent.turn, 0]} />
        {[CAMP.fire, ...CAMP.jars].map((p) => (
          <CylinderCollider key={`${p.x}`} args={[0.4, 0.4]} position={[p.x, 0.4, p.z]} />
        ))}
        {CAMP.palms.map((p) => (
          <CylinderCollider key={`${p.x}`} args={[1.5, 0.3]} position={[p.x, 1.5, p.z]} />
        ))}
        <CylinderCollider args={[0.9, 0.3]} position={[CAMP.leader.x, 0.9, CAMP.leader.z]} />
        {CAMP.camels.map((c) => (
          <CuboidCollider key={`${c.x}`} args={[0.45, 0.9, 1]} position={[c.x, 0.9, c.z]} rotation={[0, c.turn, 0]} />
        ))}
      </RigidBody>
      <Leader />
      <Camels />
      <Lamps />
      <Search />
    </>
  )
}

const partsOf = (model: Structure, name: string, max: number) => {
  const defs: Record<string, PartDef> = {}
  for (const k of Object.keys(model)) defs[k] = { geometry: partGeometry(model[k]), max, material: model[k].material, castShadow: false, receiveShadow: true }
  return new Parts(defs, name)
}

/** What stands still in the camp, with its soft shadows. */
function Camp() {
  const made = useMemo(() => {
    const put = (model: Structure, name: string, at: readonly { x: number; z: number; turn?: number }[]) => {
      const p = partsOf(model, name, at.length)
      p.begin()
      for (const a of at) {
        p.at(a.x, 0, a.z, a.turn ?? 0)
        for (const k of Object.keys(p.meshes)) p.put(k, 0, 0, 0)
      }
      p.end()
      return p
    }
    const shades = [{ ...CAMP.tent, r: 2.4 }, { ...CAMP.fire, r: 0.8 }, ...CAMP.palms.map((p) => ({ ...p, r: 1.7 })), ...CAMP.jars.map((p) => ({ ...p, r: 0.4 }))]
    const shadows = new Parts({ shadow: shadowPart(shades.length, 0.26) }, 'camp-shadows', false)
    shadows.begin()
    for (const s of shades) {
      shadows.at(s.x, 0, s.z)
      shadows.put('shadow', 0, 0.026, 0, 0, 0, 0, s.r)
    }
    shadows.end()
    return [
      put(nomadTent() as Structure, 'camp-tent', [CAMP.tent]),
      put(decorModel('firepit'), 'camp-fire', [CAMP.fire]),
      put(jar() as Structure, 'camp-jars', CAMP.jars),
      put(datePalm() as Structure, 'camp-palms', CAMP.palms),
      shadows as Parts,
    ]
  }, [])
  useEffect(() => () => made.forEach((p) => p.dispose()), [made])
  return (
    <>
      {made.map((p) => (
        <primitive key={p.group.name} object={p.group} />
      ))}
    </>
  )
}

/** The caravan's leader, by the fire: the way into a challenge, or how long the caravan rests. */
function Leader() {
  useFarm((s) => s.rev)
  const openPanel = useHome((s) => s.openPanel)
  const { parts, rig, mark } = useMemo(
    () => ({ parts: personParts(1, 1), rig: new PersonRig({ ...personLook('caravan')!, basket: false }), mark: structureParts(callMark() as Structure, 'caravan-mark') }),
    [],
  )
  useEffect(
    () => () => {
      parts.dispose()
      mark.dispose()
    },
    [parts, mark],
  )
  const at = toScene(CAMP.leader.x, CAMP.leader.z)
  useFrame((state) => {
    const t = reducedMotion() ? 0 : state.clock.elapsedTime
    rig.root.position.set(at.x, 0, at.z)
    // (turned to you as you come near)
    const p = playerState.position
    const near = Math.hypot(p.x - at.x, p.z - at.z) < 6
    const to = near ? Math.atan2(p.x - at.x, p.z - at.z) : CAMP.leader.turn
    const turn = Math.atan2(Math.sin(to - rig.root.rotation.y), Math.cos(to - rig.root.rotation.y))
    rig.root.rotation.y += turn * 0.08
    rig.head.rotation.y = Math.sin(t * 0.33) * 0.2
    rig.armL.rotation.set(-0.5, 0, 0.12)
    rig.elbowL.rotation.set(-1.1 + Math.sin(t * 0.9) * 0.06, 0, 0)
    rig.armR.rotation.set(0.03, 0, -0.1)
    parts.begin()
    rig.write(parts)
    parts.end()
    // the village's "!" over them while they have something for you
    mark.group.visible = !run() && startsIn() <= 0
    mark.group.position.set(at.x, 2.35 + Math.sin(t * 2) * 0.05, at.z)
    mark.group.rotation.y = Math.sin(t * 0.9) * 0.5
    mark.group.scale.setScalar(0.8)
  })
  const run = () => farm.wilds.desert.run
  useInteractable({
    id: 'caravan-leader',
    position: [at.x, 1, at.z],
    aim: [at.x, 1.4, at.z],
    radius: 1.9,
    label: () =>
      run()
        ? { map: 'Look at the map again', train: 'Bring the camels home', lamps: 'Light the lamps on the trail' }[run()!.kind]
        : startsIn() > 0
          ? `The caravan rests · ${clock(startsIn())}`
          : 'Talk to the caravan leader',
    icon: () => {
      if (run()?.kind === 'map') return { verb: 'watch', word: 'Map', art: 'open-book' }
      return run()
        ? { verb: 'wait', art: 'triangular-flag' }
        : startsIn() > 0
          ? { verb: 'wait', art: 'hourglass-done', seconds: Math.ceil(startsIn()) }
          : { verb: 'talk', word: 'Talk', art: 'triangular-flag' }
    },
    ready: () => (!run() && startsIn() <= 0 ? { item: 'stray', count: 1, name: 'The caravan leader has something for you' } : null),
    run: () => openPanel(run() ? { kind: 'sketch' } : { kind: 'desert-start' }),
  })
  return (
    <>
      <primitive object={parts.group} />
      <primitive object={mark.group} />
    </>
  )
}

const STANDING: CamelPose = { gait: 0, stride: 0, head: 0, couched: 0 }

/** Every camel there is: the two at rest in the camp, and in a run the ones astray, each following you in a line once
 *  you have found it. */
function Camels() {
  useFarm((s) => s.rev)
  const run = farm.wilds.desert.run
  const train = run?.kind === 'train' ? run : null
  const sites = useMemo(() => (train ? desertSites(train.seed).camels : []), [train])
  const { parts, shadows } = useMemo(() => ({ parts: camelParts(MOST), shadows: new Parts({ shadow: shadowPart(MOST, 0.24) }, 'camel-shadows', false) }), [])
  useEffect(
    () => () => {
      parts.dispose()
      shadows.dispose()
    },
    [parts, shadows],
  )
  /** the way you walked, in the world's metres, and each following camel on it */
  const way = useMemo(() => trail(), [])
  useEffect(() => way.clear(), [way, train?.seed])
  useFrame((state, dt) => {
    const t = reducedMotion() ? 0 : state.clock.elapsedTime
    const p = playerState.position
    way.walk(p.x + wilds.origin.x, p.z + wilds.origin.z)
    parts.begin()
    shadows.begin()
    const put = (k: number, x: number, z: number, turn: number, pose: CamelPose, loaded: boolean) => {
      const at = toScene(x, z)
      putCamel(parts, at.x, at.z, turn, pose, { coat: k % 2, loaded })
      shadows.at(at.x, 0, at.z, turn)
      shadows.put('shadow', 0, 0.026, 0, 0, 0, 0, [0.75, 1, 1.25] as never)
    }
    CAMP.camels.forEach((c, k) => put(k, c.x, c.z, c.turn, { ...STANDING, head: Math.sin(t * 0.5 + k * 2) * 0.12, couched: c.pose === 'couched' ? 1 : 0 }, k === 1))
    sites.forEach((s, k) => {
      const order = train!.found.indexOf(k)
      if (order < 0) {
        put(k, s.x, s.z, k * 1.7, { ...STANDING, head: Math.sin(t * 0.4 + k) * 0.15 }, true)
        return
      }
      const at = way.follower(k, order, s, Math.min(dt, 0.1))
      put(k, at.x, at.z, at.turn, { gait: at.gait, stride: at.stride, head: Math.sin(at.gait * 2) * 0.05, couched: 0 }, true)
    })
    parts.end()
    shadows.end()
  })
  return (
    <>
      <primitive object={parts.group} />
      <primitive object={shadows.group} />
      {sites.map((s, k) => train && !train.found.includes(k) && <Stray key={`${k}|${wilds.origin.x},${wilds.origin.z}`} k={k} at={s} />)}
    </>
  )
}

function Stray({ k, at }: { k: number; at: { x: number; z: number } }) {
  const { x, z } = toScene(at.x, at.z)
  useInteractable({
    id: `stray-${k}`,
    position: [x, 1, z],
    aim: [x, 1.4, z],
    box: { x: 0.6, z: 0.6 },
    radius: 1.8,
    label: 'Take the camel along',
    icon: { verb: 'pick', word: 'Come!', art: 'triangular-flag' },
    ready: () => ({ item: 'stray', count: 1, name: 'A camel gone astray' }),
    run: () => {
      if (findInRun(k)) farmSound('bell')
    },
  })
  return null
}

/** The old map's cross: nothing shows it at first; after a while you are told how warm you are, later the compass marks
 *  it. Three digs, and the chest comes up. */
function Search() {
  useFarm((s) => s.rev)
  const openPanel = useHome((s) => s.openPanel)
  const run = farm.wilds.desert.run
  const map = run?.kind === 'map' ? run : null
  const spot = useMemo(() => (map ? desertSites(map.seed).chest : null), [map])
  const said = useRef(0)
  const digs = map?.found.length ?? 0
  /** the seconds of the search so far, and since the trail's last lamp was lit */
  const sought = useRef(0)
  const lit = useRef(0)
  useEffect(() => {
    sought.current = 0
    said.current = 0
  }, [map?.seed])
  const chest = useMemo(() => {
    const m = chestModel()
    return partsOf({ base: m.base, lid: m.lid } as Structure, 'buried-chest', 1)
  }, [])
  useEffect(() => () => chest.dispose(), [chest])

  useFrame((_, dt) => {
    const now = farm.wilds.desert.run
    // the run's clock stands still while something is open over the game (and while the page is hidden: no frames)
    const s = useHome.getState()
    if (now && s.phase === 'playing' && !busy(s) && !s.curtain) {
      tickRun(Math.min(dt, 0.25))
      sought.current += Math.min(dt, 0.25)
      const whole = runWhole(now)
      lit.current = whole && now.kind === 'lamps' ? lit.current + Math.min(dt, 0.25) : 0
      // over: the chest up, the train home by the leader's fire, the trail lit (it ends at the camp), or its time up —
      // paid for what was found
      const leader = toScene(CAMP.leader.x, CAMP.leader.z)
      const home = Math.hypot(playerState.position.x - leader.x, playerState.position.z - leader.z) < HOME
      const over = { map: whole, train: now.left <= 0 || (whole && home), lamps: whole ? lit.current > SEEN : now.left <= 0 }[now.kind]
      if (over) openPanel({ kind: 'desert-end', run: now.kind, found: now.found.length, prizes: endRun() })
    }
    chest.begin()
    if (spot && digs > 0) {
      const at = toScene(spot.x, spot.z)
      chest.at(at.x, -0.55 + (digs / WILDS.digs) * 0.55, at.z)
      chest.put('base', 0, 0, 0)
      chest.put('lid', CHEST_HINGE[0], CHEST_HINGE[1], CHEST_HINGE[2], CHEST_LID.shut)
    }
    chest.end()
    if (!spot || !now) return
    const p = toScene(spot.x, spot.z)
    const w = warmth(Math.hypot(playerState.position.x - p.x, playerState.position.z - p.z), sought.current)
    if (w.level > said.current) toast(w.say, 'fire')
    said.current = Math.max(said.current, w.level)
  })
  const at = spot ? toScene(spot.x, spot.z) : { x: 0, z: -900 }
  useInteractable({
    id: 'buried-chest',
    position: [at.x, 0.2, at.z],
    radius: 2.2,
    enabled: () => !!spot,
    label: 'Dig here',
    icon: () => ({ verb: 'pick', word: 'Dig', art: 'key', count: digs + 1, of: WILDS.digs }),
    ready: () => (spot && warmth(99, sought.current).marked ? { item: 'cross', count: 1, name: 'The cross on the map' } : null),
    run: () => {
      if (findInRun(digs)) farmSound('thud')
    },
  })
  useEffect(() => {
    // tests: where the run's camels, its chest and its lamps are, in the scene's metres
    debugSet('desert', {
      sites: () => {
        const r = farm.wilds.desert.run
        if (!r) return null
        const s = desertSites(r.seed)
        return { camels: s.camels.map((c) => toScene(c.x, c.z)), chest: toScene(s.chest.x, s.chest.z), lamps: trailLamps(r.seed).map((l) => toScene(l.x, l.z)) }
      },
    })
  }, [])
  return <primitive object={chest.group} />
}
