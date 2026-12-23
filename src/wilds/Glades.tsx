import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { cropById, produceById, type CropId } from '../farm/data'
import { bagRoom, eventSpeed, farm, harvestWild, pickWild, sawLandmark, useFarm, wildSpotNow } from '../farm/state'
import { noRoomWords, wildSeconds } from '../farm/wilds'
import { useInteractable } from '../lib/interaction'
import { playerState } from '../lib/playerState'
import { Parts, type PartDef } from '../lib/sculpt'
import { CONTENT_CROPS } from '../content/lists'
import { cropParts } from '../models/crops'
import { GROWERS, hash } from '../models/plants'
import { fruitPlantModel, fruitSpots, fruitParts, putFruit } from '../models/fruit'
import { partGeometry, type Structure } from '../models/structures'
import { SOIL_PLACES, fallenLog, soilPatch, wildMushrooms } from '../models/wildwood'
import { useHome } from '../store'
import type { Site } from './generate'
import { toScene, wilds } from './here'
import { live, useWildsRev } from './live'
import { forageAt, gladeAt, landmarkAt, type CellId, type Forage } from './places'

// What a farm does in the wild country: the glades it plants (four dug places with the crop in them as it has grown),
// and the small things it picks. Where they are is the world's (./places.ts); what is planted and picked is the save's
// (src/farm/state/wilds.ts).

/** The plants of a crop in one dug place: the big ones alone, the small ones three together (a content folder's
 *  crop by its bed: three or fewer in it are big ones). */
const BIG = new Set<CropId>(['tomato', 'pumpkin', 'sunflower', 'cucumber', ...CONTENT_CROPS.filter((c) => c.bed.cols * c.bed.rows <= 3).map((c) => c.id)])
const TRIO = [0, 1, 2].map((k) => ({ x: Math.sin((k / 3) * Math.PI * 2) * 0.17, z: Math.cos((k / 3) * Math.PI * 2) * 0.17 }))
const ONE = [{ x: 0, z: 0 }]

export function Glades() {
  const rev = useWildsRev((s) => s.rev)
  // (the glades of the chunks made: the crowds hold no more than that many)
  const glades = useMemo(() => {
    void rev
    return (live.stream?.alive ?? []).flatMap((c) => (c.site?.kind === 'glade' ? [c.site] : []))
  }, [rev])
  const { soil, plants } = useMemo(() => {
    const model = soilPatch() as Structure
    const defs: Record<string, PartDef> = {}
    for (const k of Object.keys(model)) defs[k] = { geometry: partGeometry(model[k]), max: 6, material: model[k].material, castShadow: false, receiveShadow: true }
    return { soil: new Parts(defs, 'wilds-soil'), plants: cropParts() }
  }, [])
  useEffect(
    () => () => {
      soil.dispose()
      plants.dispose()
    },
    [soil, plants],
  )
  const last = useRef(-1)
  const put = useRef<unknown>(null)
  useFrame((state) => {
    // (as the farm's own beds: a few times a second as things grow)
    const t = state.clock.elapsedTime
    if (put.current === glades && Math.abs(t - last.current) < 0.5) return
    last.current = t
    if (put.current !== glades) {
      put.current = glades
      soil.begin()
      for (const g of glades.slice(0, 6)) {
        soil.at(g.x - wilds.origin.x, 0, g.z - wilds.origin.z)
        for (const k of Object.keys(soil.meshes)) soil.put(k, 0, 0, 0)
      }
      soil.end()
    }
    // (the seconds left are told as the clock will count them: fewer on a harvest festival's day)
    const speed = eventSpeed('crops')
    plants.begin()
    glades.slice(0, 6).forEach((g) => {
      const now = wildSpotNow(g.id)
      if (!now.crop) return
      const { crop } = now
      SOIL_PLACES.slice(0, now.n).forEach(([lx, ly, lz], place) =>
        (BIG.has(crop) ? ONE : TRIO).forEach((p, k) => {
          plants.at(g.x + lx + p.x - wilds.origin.x, ly, g.z + lz + p.z - wilds.origin.z, 0)
          GROWERS[crop](plants, 0, 0, 0, now.stage === 'ripe' ? 1 : 1 - (now.seconds * speed) / wildSeconds(crop), hash(place * 7 + 1, k + 1))
        }),
      )
    })
    plants.end()
  })
  return (
    <>
      <primitive object={soil.group} />
      <primitive object={plants.group} />
      {glades.map((g) => (
        <Glade key={`${g.id}|${wilds.origin.x},${wilds.origin.z}`} at={g} />
      ))}
    </>
  )
}

/** A glade: plant in it, wait for it, gather it into the bag. */
function Glade({ at }: { at: Site }) {
  useFarm((s) => s.rev)
  const openPanel = useHome((s) => s.openPanel)
  const { x, z } = toScene(at.x, at.z)
  const now = () => wildSpotNow(at.id)
  const full = () => now().stage === 'ripe' && bagRoom() < cropById(now().crop!).yield
  useInteractable({
    id: `glade-${at.id}`,
    position: [x, 0.2, z],
    box: { x: 1.1, z: 1.1 },
    radius: 1.5,
    label: () => {
      const n = now()
      if (n.stage === 'empty') return 'Plant here'
      if (full()) return noRoomWords(bagRoom())
      const good = produceById(n.crop!)!
      return n.stage === 'ripe' ? `Gather ${n.n * cropById(n.crop!).yield} ${good.plural} into your bag` : `${good.plural} growing`
    },
    icon: () => {
      const n = now()
      if (n.stage === 'empty') return { verb: 'plant', word: 'Plant', art: 'seedling' }
      if (n.stage === 'growing' || full()) return { verb: 'wait', item: n.crop, ...(n.stage === 'growing' ? { seconds: n.seconds } : {}) }
      return { verb: 'pick', word: 'Gather', item: n.crop, count: n.n * cropById(n.crop!).yield }
    },
    ready: () => {
      const n = now()
      return n.stage === 'ripe' && !full() ? { item: n.crop!, count: n.n * cropById(n.crop!).yield } : null
    },
    run: () => {
      if (now().stage === 'empty') openPanel({ kind: 'wild-spot', at: at.id })
      else harvestWild(at.id)
    },
  })
  return null
}

/** The ripe glades you planted that lie past what is made round you: a mark on the compass all the same. */
export function FarGlades() {
  useFarm((s) => s.rev)
  useWildsRev((s) => s.rev)
  const near = new Set((live.stream?.alive ?? []).flatMap((c) => (c.site ? [c.site.id] : [])))
  return (
    <>
      {farm.wilds.spots
        .filter((s) => !near.has(s.at))
        .map((s) => (
          <FarGlade key={`${s.at}|${wilds.origin.x},${wilds.origin.z}`} id={s.at} />
        ))}
    </>
  )
}
function FarGlade({ id }: { id: CellId }) {
  const site = useMemo(() => gladeAt(id), [id])
  const { x, z } = toScene(site?.x ?? 0, site?.z ?? 0)
  useInteractable({
    id: `glade-${id}`,
    position: [x, 0.2, z],
    box: { x: 1.1, z: 1.1 },
    radius: 1.5,
    label: 'A glade you planted',
    enabled: () => !!site,
    ready: () => {
      const n = wildSpotNow(id)
      return n.stage === 'ripe' ? { item: n.crop!, count: n.n * cropById(n.crop!).yield } : null
    },
    run: () => {},
  })
  return null
}

/** The small things to pick in the nine chunks round you: looked for a chunk a frame, and remembered. */
const found = new Map<CellId, Forage | null>()
export function ForageRound() {
  const rev = useWildsRev((s) => s.rev)
  const farmRev = useFarm((s) => s.rev)
  const crowds = useMemo(() => {
    const of = (model: Structure, name: string) => {
      const defs: Record<string, PartDef> = {}
      for (const k of Object.keys(model)) defs[k] = { geometry: partGeometry(model[k]), max: 9, material: model[k].material, castShadow: false, receiveShadow: true }
      return new Parts(defs, `forage-${name}`)
    }
    return {
      mushroom: of(wildMushrooms() as Structure, 'mushroom'),
      blueberry: of(fruitPlantModel('blueberry-bush') as Structure, 'blueberry'),
      raspberry: of(fruitPlantModel('raspberry-bush') as Structure, 'raspberry'),
      log: of(fallenLog() as Structure, 'log'),
      fruit: fruitParts(9 * 8),
    }
  }, [])
  useEffect(
    () => () => {
      for (const p of Object.values(crowds)) p.dispose()
    },
    [crowds],
  )
  const wanted = useRef<CellId[]>([])
  const done = useRef('')
  if (found.size > 400) found.clear()
  const here = (live.stream?.near() ?? []).map((c) => `${c.cx},${c.cz}`)
  wanted.current = here.filter((id) => !found.has(id))
  const picked = new Set(farm.wilds.picked.map((p) => p.at))
  const shown = here.flatMap((id) => (found.get(id) && !picked.has(id) ? [found.get(id)!] : []))
  useFrame(() => {
    const next = wanted.current.shift()
    if (next !== undefined) {
      const f = forageAt(next)
      found.set(next, f)
      if (f || !wanted.current.length) useWildsRev.setState((s) => ({ rev: s.rev + 1 }))
      return
    }
    const key = `${rev}|${farmRev}|${shown.map((f) => f.id).join(' ')}|${wilds.origin.x},${wilds.origin.z}`
    if (done.current === key) return
    done.current = key
    for (const p of Object.values(crowds)) p.begin()
    for (const f of shown) {
      const { x, z } = toScene(f.x, f.z)
      const parts = crowds[f.good] as Parts
      parts.at(x, 0, z, f.x)
      for (const k of Object.keys(parts.meshes)) parts.put(k, 0, 0, 0)
      if (f.good !== 'blueberry' && f.good !== 'raspberry') continue
      const { good } = f
      crowds.fruit.at(x, 0, z, f.x)
      fruitSpots(`${good}-bush`, 8).forEach(([fx, fy, fz], k) => putFruit(crowds.fruit, good, fx, fy, fz, k))
    }
    for (const p of Object.values(crowds)) p.end()
  })
  return (
    <>
      {Object.entries(crowds).map(([k, p]) => (
        <primitive key={k} object={p.group} />
      ))}
      {shown.map((f) => (
        <Pick key={`${f.id}|${wilds.origin.x},${wilds.origin.z}`} at={f} />
      ))}
    </>
  )
}
function Pick({ at }: { at: Forage }) {
  const { x, z } = toScene(at.x, at.z)
  const good = produceById(at.good)!
  const full = () => bagRoom() < at.n
  useInteractable({
    id: `forage-${at.id}`,
    position: [x, 0.3, z],
    radius: 1.5,
    label: () => (full() ? noRoomWords(bagRoom()) : `Pick ${at.n} ${at.n === 1 ? good.name : good.plural}`),
    icon: () => (full() ? { verb: 'wait', item: at.good } : { verb: 'pick', word: 'Pick', item: at.good, count: at.n }),
    run: () => void pickWild(at.id),
  })
  return null
}

/** The landmarks the album remembers: seen once you stand by one. */
export function Landmarks() {
  const since = useRef(0)
  useFrame((_, dt) => {
    since.current += dt
    if (since.current < 0.5 || wilds.inside !== null) return
    since.current = 0
    const p = playerState.position
    const id = landmarkAt(wilds.world, p.x + wilds.origin.x, p.z + wilds.origin.z)
    if (id && !farm.wilds.seen.includes(id)) sawLandmark(id)
  })
  return null
}
