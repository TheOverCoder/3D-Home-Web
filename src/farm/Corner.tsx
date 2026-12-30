import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { Color, Group, Vector3 } from 'three'
import { CORNER, CORNER_BENCHES, CORNER_LANTERN, CORNER_PLANTERS, CORNER_SEATS, CORNER_SOLIDS, PLANTER_HALF } from '../data/corner'
import { BENCH_HALF } from '../data/stroll'
import { farmFx } from '../fx/fx'
import { debugSet } from '../lib/debug'
import { useInteractable } from '../lib/interaction'
import { Parts, shadowPart } from '../lib/sculpt'
import { cornerParts } from '../models/corner'
import { cornerStep, sanitizeCorner } from './corner'
import { glowLevel, lightPool } from './decorScene'
import { LAMP_LIGHT } from './lampLight'
import { bump, cornerDone, farm, tendCorner, useFarm } from './state'
import { SHOWS, showsNow } from './strollReach'

// The old corner of the park (src/data/corner.ts lays it out, src/models/corner.ts shapes it, src/farm/state/corner.ts
// counts its presses): drawn whole as it is now in two or three meshes, made again at each press, with soft shadows
// under what stands there (it lies outside the sun's box, as all of the park) and, once it is finished, a pool of light
// under its lantern at night (no real light of its own). Not drawn while the haze hides it, as the park's benches.
// The action button offers the next press to whoever comes near on the path; no mark on the compass leads here.

/** How far from the corner's middle the button is offered: from the path's bend beside it, no further. */
const REACH = 2.6
/** The corner's own size, counted towards what the haze still shows of it. */
const SIZE = 2.5
const SHADES = [
  ...CORNER_BENCHES.map((b) => ({ ...b, hx: BENCH_HALF.long + 0.25, hz: BENCH_HALF.deep + 0.3 })),
  ...CORNER_PLANTERS.map((p) => ({ ...p, hx: PLANTER_HALF.long + 0.16, hz: PLANTER_HALF.deep + 0.16 })),
]
const SCALE = new Vector3()

export function Corner() {
  useFarm((s) => s.rev)
  const presses = farm.corner
  const root = useMemo(() => new Group(), [])

  // the corner as it is now
  useEffect(() => {
    const parts = cornerParts(presses)
    root.add(parts.group)
    return () => {
      root.remove(parts.group)
      parts.dispose()
    }
  }, [presses, root])

  // the soft shadows on the ground, and the lantern's light on it
  const pool = useMemo(() => {
    const { geometry, material } = lightPool()
    return new Parts({ pool: { geometry, max: 1, material, receiveShadow: false } }, 'corner-light', false)
  }, [])
  useEffect(() => {
    const shadows = new Parts({ shadow: shadowPart(SHADES.length, 0.24) }, 'corner-shadows', false)
    shadows.begin()
    for (const s of SHADES) {
      shadows.at(s.x, 0, s.z, s.heading)
      shadows.put('shadow', 0, 0.022, 0, 0, 0, 0, SCALE.set(s.hx, 1, s.hz))
    }
    shadows.end()
    const { at = 0, pool: wide = 1, colour } = LAMP_LIGHT.lantern
    pool.begin()
    pool.at(CORNER_LANTERN.x, 0, CORNER_LANTERN.z, CORNER_LANTERN.heading)
    pool.put('pool', at, 0.04, 0, 0, 0, 0, wide, new Color(colour))
    pool.end()
    root.add(shadows.group, pool.group)
    return () => {
      root.remove(shadows.group, pool.group)
      shadows.dispose()
      pool.dispose()
    }
  }, [root, pool])

  useEffect(() => {
    debugSet('corner', {
      /** its presses so far, and where to sit once it is finished */
      now: () => farm.corner,
      seats: CORNER_SEATS,
      shown: () => root.visible,
      /** tests and pictures: as after `n` presses */
      set: (n: number) => {
        farm.corner = sanitizeCorner(n)
        bump()
      },
    })
  }, [root])

  const seen = useRef(-1)
  useFrame(() => {
    root.visible = showsNow(CORNER.x, CORNER.z, SHOWS.bench, SIZE)
    const glow = cornerDone() ? glowLevel() : 0
    if (glow !== seen.current) pool.group.visible = glow > 0.001
    seen.current = glow
  })

  const now = () => cornerStep(farm.corner)
  useInteractable({
    id: 'corner',
    position: [CORNER.x, 0.4, CORNER.z],
    radius: REACH,
    enabled: () => !cornerDone(),
    label: () => now()?.step.label ?? 'The old corner',
    icon: () => {
      const s = now()?.step
      return { verb: s?.verb ?? 'pick', word: s?.word, art: s?.art }
    },
    run: () => {
      const s = now()
      if (!s || !tendCorner()) return
      const [x, z] = s.step.at[s.done]
      farmFx(s.step.puff, x, 0.15, z, { half: { x: 0.6, z: 0.5 } })
    },
  })

  return (
    <group name="park-corner">
      <primitive object={root} />
      <RigidBody type="fixed" colliders={false}>
        {CORNER_SOLIDS.map((s, k) => (
          <CuboidCollider key={k} args={[s.long, s.high / 2, s.deep]} position={[s.x, s.high / 2, s.z]} rotation={[0, s.heading, 0]} />
        ))}
      </RigidBody>
    </group>
  )
}
