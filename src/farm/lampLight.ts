// The farm's lights that give real light at night (src/farm/decorScene.tsx, `LampLights`): the shop's lamps, lanterns,
// torches and fires, the pumpkin scarecrow, and a machine's fire while it works. A light costs every lit pixel
// of the picture, so only a few are real: the ones nearest you (how many is the graphics' `lamps`: src/lib/graphics.ts),
// each a point light in the lamp's glass, without a shadow of its own. The rest keep what every lamp had before, a
// glowing glass over a pool of light painted on the ground, which from that far looks the same. As you walk a light
// leaves one lamp and goes to a nearer one, faded out and in. Here: which lamps are lit, and the fade. Pure.

import { CONTENT_DECOR, tableOf } from '../content/lists'
import type { ContentDecorId } from '../content/rows'

/** A light standing on the farm: its piece's id (a machine's fire: a number under zero), where, and which kind; `y`
 *  and `colour` where they are its own and not its kind's (a fire in a machine; a paper lantern's paint). */
export interface LampSpot {
  id: number
  x: number
  z: number
  kind: LampKind
  y?: number
  colour?: number
}
/** What gives light: the lamps and lanterns of the shop, the pumpkin scarecrow's carved face, and a fire at work (the
 *  oven's hearth, the embers under the jam kettle); and a content folder's piece that gives light (src/content: its row's
 *  `light`; one without never comes here, DECOR_LIGHT names none for it). */
export type LampKind = ContentDecorId | 'lamp' | 'lantern' | 'festoon' | 'firepit' | 'paper-lantern' | 'pumpkin' | 'hearth'

/** The lamps' own colour: warm glass. */
export const LAMP_COLOUR = 0xffb86a

/** Each kind's light: how high it is (m), how bright, how far it reaches (m), how much nearer it counts than it is when
 *  the lights are chosen (a yard lamp lights four times the ground a path lantern does), its colour, how much a flame
 *  wavers (a share of its brightness; none: a steady glass), how far the pool painted on the ground reaches (m)
 *  where it has no real light (none: a light too small or too low for one), and how far from the piece's middle its
 *  glowing part hangs, along the piece's own x (m; none: over its middle). Heights and offsets are the models'
 *  (src/models/decor.ts): the middle of the part named `glass`. */
export interface LightDef {
  y: number
  at?: number
  intensity: number
  distance: number
  weight: number
  colour: number
  flicker?: number
  pool?: number
}
export const LAMP_LIGHT: Record<LampKind, LightDef> = {
  ...tableOf(CONTENT_DECOR, (d) => d.light),
  lamp: { y: 2.2, intensity: 30, distance: 12, weight: 1, colour: LAMP_COLOUR, pool: 2.6 },
  lantern: { y: 0.86, at: 0.22, intensity: 5, distance: 5, weight: 0.5, colour: LAMP_COLOUR, pool: 1.1 },
  // a string of bulbs between two posts: one light at its middle, as wide as a yard lamp's and a little softer
  festoon: { y: 1.97, intensity: 18, distance: 10, weight: 0.9, colour: 0xffd9a0, pool: 2.4 },
  // a fire on the ground: its light a metre up, over the flames (from among them the stones a hand away were bleached
  // white and the ground beside them lit edge on)
  firepit: { y: 1, intensity: 18, distance: 11, weight: 1, colour: 0xff8a3a, flicker: 0.28, pool: 2.6 },
  'paper-lantern': { y: 1.43, at: 0.3, intensity: 9, distance: 7, weight: 0.7, colour: 0xffc98a, pool: 1.6 },
  pumpkin: { y: 1.62, intensity: 5, distance: 4.5, weight: 0.4, colour: 0xff9a3a, flicker: 0.1 },
  hearth: { y: 0.8, intensity: 9, distance: 7, weight: 0.8, colour: 0xff7a30, flicker: 0.28 },
}
/** The light a kind of decoration gives (a kind not here gives none): a new lamp of the shop is a row here and in
 *  `LAMP_LIGHT` (`lampLight.test.ts` holds every kind of the shop's lights to one). */
export const DECOR_LIGHT: Readonly<Record<string, LampKind | undefined>> = {
  ...tableOf(CONTENT_DECOR, (d) => (d.light ? d.id : undefined)),
  lamp: 'lamp',
  lantern: 'lantern',
  festoon: 'festoon',
  firepit: 'firepit',
  'paper-lantern': 'paper-lantern',
  'scarecrow-pumpkin': 'pumpkin',
}
/** How the light falls off with distance (2 is a bare bulb's; a little less reads better across a yard). */
export const LAMP_DECAY = 1.6

/** A flame's brightness at `t` seconds, round 1 by at most `amount`: three slow and quick waves, each light on its own
 *  beat (`id`), so two torches never pulse together. */
export function flicker(t: number, id: number, amount: number): number {
  if (!amount) return 1
  return 1 + amount * (Math.sin(t * 5.1 + id * 2.3) * 0.2 + Math.sin(t * 11 + id * 1.7) * 0.5 + Math.sin(t * 23.3 + id * 0.9) * 0.3)
}

/** The colour of the light through a painted paper lantern (`hex`: its paint): the paint at its brightest, a third of
 *  the way to the lamps' warm glass, so a navy lantern gives blue light and not a dim one. */
export function lightTint(hex: number): number {
  const c = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]
  const top = Math.max(1, ...c)
  const warm = [(LAMP_COLOUR >> 16) & 255, (LAMP_COLOUR >> 8) & 255, LAMP_COLOUR & 255]
  const [r, g, b] = c.map((v, i) => Math.round(((v / top) * 255 * 2 + warm[i]) / 3))
  return (r << 16) | (g << 8) | b
}

/** A lamp already lit counts this much nearer (m): two lamps as far as each other do not swap as you turn. */
const KEEP = 1.5
/** A light fades out and in at this rate (a second⁻¹: most of the way in a third of a second). */
const FADE = 7

/** The `n` lamps to light for an eye at (ex, ez): the nearest, a path lantern counted as twice as far, one already lit
 *  (`held`) as `KEEP` nearer. */
export function nearestLamps(spots: readonly LampSpot[], ex: number, ez: number, n: number, held: ReadonlySet<number>): LampSpot[] {
  if (n <= 0) return []
  const far = (s: LampSpot) => Math.hypot(s.x - ex, s.z - ez) / LAMP_LIGHT[s.kind].weight - (held.has(s.id) ? KEEP : 0)
  return spots
    .map((s) => ({ s, d: far(s) }))
    .sort((a, b) => a.d - b.d || a.s.id - b.s.id)
    .slice(0, n)
    .map((x) => x.s)
}

/** One real light: the lamp it is in (null: none), how far it has faded in (0 to 1), and whether it is on its way in. */
export interface LightSlot {
  spot: LampSpot | null
  k: number
  on: boolean
}
export const emptySlots = (n: number): LightSlot[] => Array.from({ length: n }, () => ({ spot: null, k: 0, on: false }))

/**
 * Gives the lights to the lamps wanted: one whose lamp is no longer wanted (or has moved) fades out where it is, and is
 * free once dark; a lamp wanted that has none takes a free one. Says whether which lamps are lit changed.
 */
export function assignLights(slots: LightSlot[], want: readonly LampSpot[]): boolean {
  let changed = false
  const wanted = new Map(want.map((s) => [s.id, s]))
  for (const slot of slots) {
    if (!slot.spot) continue
    const w = wanted.get(slot.spot.id)
    // (a lamp dragged a little stays lit and is followed; one carried far is lit again where it is put)
    if (w && Math.hypot(w.x - slot.spot.x, w.z - slot.spot.z) < 3) {
      slot.spot = w
      wanted.delete(w.id)
      // (wanted again while it was fading out: it comes back in where it is)
      if (!slot.on) {
        slot.on = true
        changed = true
      }
    } else if (slot.on) {
      slot.on = false
      changed = true
    }
  }
  for (const w of wanted.values()) {
    const free = slots.find((s) => !s.on && s.k < 0.02)
    if (!free) break
    free.spot = w
    free.k = 0
    free.on = true
    changed = true
  }
  return changed
}

/** The fade, a frame of `dt` seconds on; a light that has faded out lets go of its lamp. */
export function fadeLights(slots: LightSlot[], dt: number) {
  const step = 1 - Math.exp(-FADE * dt)
  for (const slot of slots) {
    slot.k += ((slot.on ? 1 : 0) - slot.k) * step
    if (slot.on && slot.k > 0.995) slot.k = 1
    if (!slot.on && slot.k < 0.02) {
      slot.k = 0
      slot.spot = null
    }
  }
}

/** How far each lamp's real light has come in (its piece's id → 0 to 1; none: it has no real light): the pool painted on
 *  the ground round it fades out as much, so one gives way to the other with no step. `rev` moves when any changed. */
export const litLamps = { k: new Map<number, number>(), rev: 0 }

/** Writes the slots' levels into `litLamps`; says whether any moved (by a hundredth or more, or to an end). */
export function publishLit(slots: readonly LightSlot[]): boolean {
  const next = new Map<number, number>()
  for (const s of slots) if (s.spot && s.k > 0) next.set(s.spot.id, Math.max(next.get(s.spot.id) ?? 0, s.k))
  let moved = next.size !== litLamps.k.size
  for (const [id, k] of next) {
    const was = litLamps.k.get(id)
    if (was === undefined || Math.abs(was - k) >= 0.01 || (k !== was && (k >= 0.999 || k <= 0.001))) moved = true
  }
  if (!moved) return false
  litLamps.k = next
  litLamps.rev++
  return true
}

/** The lamp posts that stand in the world whatever the farm owns (the street's and the brook's park's: src/farm/Stroll.tsx
 *  tells them here, their ids under −100). They give real light only while you are out among them (`near`): only then
 *  are they among the lights chosen from, and only then (and a moment after, while they fade: `lights`) are the real
 *  lights in the scene for a farm with no light of its own. Inside the farm such a farm keeps the day's programs alone,
 *  as it always did, and the posts are glowing glass over their painted pools. */
export const worldLamps: { spots: readonly LampSpot[]; near: boolean; lights: boolean } = { spots: [], near: false, lights: false }
const worldListeners = new Set<() => void>()
/** Tells the world's lamps, whether you are among them, and whether the real lights are still wanted in the scene. */
export function setWorldLamps(spots: readonly LampSpot[], near: boolean, lights = near) {
  if (spots === worldLamps.spots && near === worldLamps.near && lights === worldLamps.lights) return
  worldLamps.spots = spots
  worldLamps.near = near
  worldLamps.lights = lights
  for (const f of worldListeners) f()
}
/** Calls `f` when the world's lamps change (or you come among them, or leave); returns how to stop. */
export function onWorldLamps(f: () => void) {
  worldListeners.add(f)
  return () => void worldListeners.delete(f)
}
/** Whether the world's lamps are among the lights chosen from now. */
export const worldLampsLit = () => worldLamps.near && worldLamps.spots.length > 0
/** Whether the real lights are wanted in the scene for the world's lamps (lit, or fading out). */
export const worldLightsWanted = () => (worldLamps.near || worldLamps.lights) && worldLamps.spots.length > 0
