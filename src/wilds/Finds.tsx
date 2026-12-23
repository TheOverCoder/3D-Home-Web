import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { produceById } from '../farm/data'
import { bagRoom, findThere, takeFind, useFarm } from '../farm/state'
import { noRoomWords } from '../farm/wilds'
import { useInteractable } from '../lib/interaction'
import { Parts, type PartDef } from '../lib/sculpt'
import { partGeometry } from '../models/structures'
import { SIGHT_FINDS } from '../models/wildSights'
import { toScene, wilds } from './here'
import { live, useWildsRev } from './live'
import { findOf, SIGHTS, type Sight } from './sights'
import type { SightId } from './worlds'

// The finds of the wild country's sights (./sights.ts): what lies in each until your farm has taken it, and the press
// that takes it. The sights themselves are drawn with everything else that stands there (./Crowds.tsx).

export function SightFinds() {
  const rev = useWildsRev((s) => s.rev)
  // (one taken comes back while you are out there: the farm says so)
  const farmRev = useFarm((s) => s.rev)
  const shown = useMemo(() => {
    void rev
    void farmRev
    return (live.stream?.alive ?? []).flatMap((c) => (c.sight && findThere(c.sight.id) ? [c.sight] : []))
  }, [rev, farmRev])
  const finds = useMemo(() => {
    const defs = {} as Record<SightId, PartDef>
    for (const kind of Object.keys(SIGHT_FINDS) as SightId[]) {
      const [part] = Object.values(SIGHT_FINDS[kind]())
      defs[kind] = { geometry: partGeometry(part), max: 3, material: part.material, castShadow: false, receiveShadow: true }
    }
    return new Parts<SightId>(defs, 'wilds-finds')
  }, [])
  useEffect(() => () => finds.dispose(), [finds])
  const done = useRef('')
  useFrame(() => {
    const key = `${shown.map((s) => s.id).join(' ')}|${wilds.origin.x},${wilds.origin.z}`
    if (done.current === key) return
    done.current = key
    finds.begin()
    for (const s of shown) {
      const f = findOf(s)
      const { x, z } = toScene(f.x, f.z)
      finds.at(x, f.y, z, s.turn)
      finds.put(s.kind, 0, 0, 0)
    }
    finds.end()
  })
  return (
    <>
      <primitive object={finds.group} />
      {shown.map((s) => (
        <Find key={`${s.id}|${wilds.origin.x},${wilds.origin.z}`} at={s} />
      ))}
    </>
  )
}

function Find({ at }: { at: Sight }) {
  const f = findOf(at)
  const { x, z } = toScene(f.x, f.z)
  const good = produceById(f.good)
  const full = () => bagRoom() < f.n
  useInteractable({
    id: `sight-${at.id}`,
    position: [x, f.y + 0.3, z],
    radius: 1.7,
    label: () => (full() ? noRoomWords(bagRoom()) : `Take ${f.n} ${good.plural} from ${SIGHTS[at.kind].name}`),
    icon: () => (full() ? { verb: 'wait', item: f.good } : { verb: 'pick', word: 'Take', item: f.good, count: f.n }),
    run: () => void takeFind(at.id),
  })
  return null
}
