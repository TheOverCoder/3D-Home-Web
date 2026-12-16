// The farm's lamps that give real light at night (src/farm/decorScene.tsx, `LampLights`). A light costs every lit pixel
// of the picture, so only a few are real: the ones nearest you (how many is the graphics' `lamps`: src/lib/graphics.ts),
// each a point light in the lamp's glass, without a shadow of its own. The rest keep what every lamp had before, a
// glowing glass over a pool of light painted on the ground, which from that far looks the same. As you walk a light
// leaves one lamp and goes to a nearer one, faded out and in. Here: which lamps are lit, and the fade. Pure.

/** A lamp standing on the farm: its piece's id, where, and which kind. */
export interface LampSpot {
  id: number
  x: number
  z: number
  kind: LampKind
}
export type LampKind = 'lamp' | 'lantern'

/** Each kind's light: how high its glass is (m), how bright, how far it reaches (m), and how much nearer it counts than
 *  it is when the lamps to light are chosen (a yard lamp lights four times the ground a path lantern does). */
export const LAMP_LIGHT: Record<LampKind, { y: number; intensity: number; distance: number; weight: number }> = {
  lamp: { y: 2.2, intensity: 30, distance: 12, weight: 1 },
  lantern: { y: 0.86, intensity: 5, distance: 5, weight: 0.5 },
}
/** How the light falls off with distance (2 is a bare bulb's; a little less reads better across a yard). */
export const LAMP_DECAY = 1.6
/** The lamps' colour: the pools' on the ground. */
export const LAMP_COLOUR = 0xffb86a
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
    if (!slot.on && slot.k < 0.02) {
      slot.k = 0
      slot.spot = null
    }
  }
}

/** The lamps lit for real now (their pieces' ids): the pools on the ground are drawn only round the others. */
export const litLamps = { ids: new Set<number>(), rev: 0 }
