import { useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { glowLevel } from '../farm/decorScene'
import { debugSet } from '../lib/debug'
import { playerState } from '../lib/playerState'
import { setSculptGlow } from '../lib/sculpt'
import { Cover } from './Cover'
import { Crowds } from './Crowds'
import { Desert } from './Desert'
import { enterCottage, enterWilds, leaveCottage, leaveWilds } from './enter'
import { GateHome } from './Gate'
import { sitesNear } from './generate'
import { FarGlades, ForageRound, Glades, Landmarks } from './Glades'
import { toScene, toWorld, wilds } from './here'
import { Horizon } from './Horizon'
import { bumpWilds, closeWorld, followWorld, live, openWorld } from './live'
import { findOf, sightsNear } from './sights'
import { SightFinds } from './Finds'
import { Village } from './Village'
import { WildGround } from './WildGround'
import { WORLDS } from './worlds'

// The map behind the old gates: one of the worlds of ./worlds.ts, made round you as you walk and without an end. What
// every world has is here (its ground, what grows, what you bump into, the gate home); what one of them has of its own
// is its own piece: the desert's camp and challenges, the wild country's glades, the village. Downloaded the first time
// a gate is gone through (src/scene/Maps.tsx).

export default function Wilds() {
  const { world } = wilds
  if (!live.stream || live.stream.world !== world) openWorld(playerState.position.x, playerState.position.z)
  useEffect(() => {
    bumpWilds()
    // tests and the console: window.__home.wild (the farm's side of it is __home.wilds)
    debugSet('wild', {
      state: () => ({ ...wilds, chunks: live.stream?.alive.length ?? 0, things: live.stream?.alive.reduce((n, c) => n + c.things.length, 0) ?? 0 }),
      enter: enterWilds,
      leave: leaveWilds,
      enterCottage,
      leaveCottage,
      /** the sites round a point of the world, nearest first */
      sites: (x: number, z: number, reach: number) => sitesNear(wilds.world, x, z, reach).map((s) => ({ id: s.id, kind: s.kind, x: s.x, z: s.z, r: s.r })),
      /** the wild country's sights round a point, nearest first, and where each one's find lies */
      sights: (x: number, z: number, reach: number) =>
        (wilds.world === 'nature' ? sightsNear(x, z, reach) : []).map((s) => ({ id: s.id, kind: s.kind, x: s.x, z: s.z, r: s.r, turn: s.turn, find: findOf(s) })),
      toScene,
      toWorld,
      /** you at a point of the world (metres), everything round it made at once; where that is in the scene */
      stand: (x: number, z: number) => {
        const far = Math.hypot(x - wilds.origin.x, z - wilds.origin.z)
        if (far > 2000) wilds.origin = { x: Math.floor(x / 32) * 32, z: Math.floor(z / 32) * 32 }
        const at = toScene(x, z)
        openWorld(at.x, at.z)
        playerState.moveTo = { x: at.x, y: 1.2, z: at.z }
        return at
      },
    })
    return closeWorld
  }, [])
  useFrame(() => {
    followWorld()
    setSculptGlow(glowLevel())
  }, -0.4)
  return (
    <group name={`wilds-${WORLDS[world].id}`}>
      <WildGround world={world} />
      <Horizon world={world} />
      <Cover world={world} />
      <Crowds world={world} />
      <GateHome world={world} />
      <Landmarks />
      {world === 'desert' && <Desert />}
      {world === 'nature' && (
        <>
          <Glades />
          <FarGlades />
          <ForageRound />
          <SightFinds />
        </>
      )}
      {world === 'village' && <Village />}
    </group>
  )
}
