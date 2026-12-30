import type { Thing } from '../base/thing'
import { markAt, type Place } from './engine'

// The doors people go in by: where each one's leaf is, for whoever goes through it and for the doorway that opens there.

/** The leaf's middle at the ground, which way it looks (out), its width, its sill and its height. */
export type Door = {
  at: [number, number]
  yaw: number
  wide: number
  sill: number
  high: number
  /** the leaf itself, where it hangs (none: it is one with its house, and only the opening is seen) */ hangs?: { thing: Thing; at: V; yaw: number; scale: number; hinge: V; swing: number }
}
type V = [number, number, number]
/** The name of the spot one goes in by at a thing's door: a home, or a booth in the yard. */
export const spotOf = (what: string, thing: string, k: number) => `${thing}:door${k}:${what === 'house' ? 'home' : 'toilet'}`
/** By the name of its spot in the world (../life/sites.ts). A door that does not say where its leaf is has none here. */
export function doorsOf(p: Place): Map<string, Door> {
  const out = new Map<string, Door>()
  for (const [a, i] of p.items.entries())
    for (const [b, s] of i.spots.entries())
      for (const [k, m] of (i.thing.marks ?? []).entries()) {
        if (m.kind !== 'door' || !m.leaf) continue
        const by = s.scale ?? 1
        const [x, , z] = markAt(s, m)
        const yaw = s.yaw + (m.turn ?? 0)
        const deep = m.leaf.deep * by
        out.set(spotOf(i.what, `${i.what}${a}.${b}`, k), {
          at: [x - Math.sin(yaw) * deep, z - Math.cos(yaw) * deep],
          yaw,
          wide: (m.room?.[0] ?? 0.45) * 2 * by,
          sill: m.leaf.sill * by,
          high: m.leaf.high * by,
          ...(i.thing.door ? { hangs: { ...i.thing.door, at: [s.at[0], s.y ?? 0, s.at[1]], yaw: s.yaw, scale: by } } : {}),
        })
      }
  return out
}
