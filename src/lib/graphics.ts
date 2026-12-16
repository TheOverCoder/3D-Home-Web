// What the picture is drawn with, switch by switch. A preset (the quality tier: Fast, Balanced, Best, or Auto, which
// moves between them with the frame rate) gives every switch its value for this device (src/lib/profile.ts); the player
// may pin any one of them in Settings → Graphics, and a pinned switch stays where it was put whatever the preset does.
// The scene reads only the result (`gfxOf`): the sharpness, the smoothing, the shadows, the lamps, the soft shading, the
// glow. Plain data, no three.js: the rows of the settings are read from here too, heaviest first.
import type { Quality } from '../store'
import type { Profile, Smooth } from './profile'

/** How sharp the picture is drawn: pixels per CSS pixel (the screen's own ratio caps it). */
export const SHARP = { soft: 1, medium: 1.25, sharp: 1.5, full: 2 } as const
export type Sharp = keyof typeof SHARP
/** The sun's shadow map, texels a side for the house's box (0: the sun casts none). */
export const SHADOWS = { off: 0, soft: 1024, sharp: 2048 } as const
export type Shadows = keyof typeof SHADOWS
/** How many of the farm's lamps give real light at night, the nearest ones. */
export const LAMP_LIGHTS = { off: 0, few: 2, some: 4, many: 8 } as const
export type LampLights = keyof typeof LAMP_LIGHTS

/** What the player pinned (Settings → Graphics): each over what the preset gives; one left out follows the preset. */
export interface GfxPicks {
  sharp?: Sharp
  shadows?: Shadows
  shade?: boolean
  lamps?: LampLights
  smooth?: boolean
  glow?: boolean
}
export type GfxKey = keyof GfxPicks

/** What the scene draws with now. */
export interface Gfx {
  /** the most pixels per CSS pixel */
  dpr: number
  /** the most pixels a frame draws (Infinity: the ratio alone decides) */
  pixels: number
  /** the player pinned the sharpness: the frame rate's last resort (drawing under the screen's size) leaves it alone */
  pinnedSharp: boolean
  msaa: number
  smooth: Smooth
  ao: false | 'performance' | 'medium'
  /** the sun's shadow map (0: no shadow from the sun) */
  shadowMap: number
  /** the glow's blur levels (0: no glow) */
  bloom: number
  /** the farm's lamps lit for real */
  lamps: number
}

/** A preset's own values on this device. */
export function tierGfx(p: Profile, q: Quality): Gfx {
  return { dpr: p.dpr[q], pixels: p.pixels[q], pinnedSharp: false, msaa: p.msaa[q], smooth: p.smooth[q], ao: p.ao[q], shadowMap: p.shadowMap[q], bloom: p.bloomLevels[q], lamps: p.lamps[q] }
}

/** The preset's values with the player's pins over them. */
export function gfxOf(p: Profile, q: Quality, picks: GfxPicks): Gfx {
  const g = tierGfx(p, q)
  if (picks.sharp) {
    g.dpr = SHARP[picks.sharp]
    // a pinned sharpness is held only by the most this kind of device is ever asked for, half as much again
    g.pixels = p.pixels.high * 1.5
    g.pinnedSharp = true
  }
  if (picks.shadows) g.shadowMap = SHADOWS[picks.shadows]
  if (picks.shade !== undefined) g.ao = picks.shade ? g.ao || 'performance' : false
  if (picks.lamps) g.lamps = LAMP_LIGHTS[picks.lamps]
  if (picks.smooth !== undefined) {
    // on: what the preset smooths with, or the finer pass where it smooths nothing; off: neither kind
    if (!picks.smooth) {
      g.msaa = 0
      g.smooth = false
    } else if (!g.msaa && !g.smooth) g.smooth = 'smaa'
  }
  if (picks.glow !== undefined) g.bloom = picks.glow ? g.bloom || p.bloomLevels.low : 0
  return g
}

/** The name on a row whose number is nearest `value` (what a row shows while the preset decides it). */
function nearest<K extends string>(table: Record<K, number>, value: number): K {
  let best: K | null = null
  for (const k of Object.keys(table) as K[]) if (best === null || Math.abs(table[k] - value) < Math.abs(table[best] - value)) best = k
  return best!
}

/** What every row shows now: the player's pin, or what the preset gives (the nearest name to its number). */
export function shownPicks(p: Profile, q: Quality, picks: GfxPicks): Required<GfxPicks> {
  const g = gfxOf(p, q, picks)
  return {
    sharp: picks.sharp ?? nearest(SHARP, g.dpr),
    shadows: picks.shadows ?? nearest(SHADOWS, g.shadowMap),
    shade: g.ao !== false,
    lamps: picks.lamps ?? nearest(LAMP_LIGHTS, g.lamps),
    smooth: g.msaa > 0 || g.smooth !== false,
    glow: g.bloom > 0,
  }
}

/** The steps under the screen's own size the frame rate may fall back on, each used only where it is a step down. */
const SQUEEZE = [1, 0.8]
/** How many such steps there are under `dpr`. */
export const squeezeSteps = (dpr: number) => SQUEEZE.filter((s) => s < dpr - 0.01).length

/**
 * The pixels per CSS pixel a frame is drawn at: the switch's, never more than the screen's own (`device`), nor than the
 * count of pixels allows on a screen of `cssPixels`; `squeeze` steps under it (the frame rate's last resort on the
 * lowest preset), unless the player pinned the sharpness.
 */
export function dprFor(g: Gfx, device: number, cssPixels: number, squeeze = 0): number {
  let dpr = Math.min(device, g.dpr)
  if (Number.isFinite(g.pixels) && cssPixels > 0) dpr = Math.min(dpr, Math.sqrt(g.pixels / cssPixels))
  // (never under one pixel a CSS pixel for the count's sake: only the last resort goes there)
  dpr = Math.max(Math.min(1, device), dpr)
  if (squeeze > 0 && !g.pinnedSharp) {
    const steps = SQUEEZE.filter((s) => s < dpr - 0.01)
    if (steps.length) dpr = steps[Math.min(squeeze, steps.length) - 1]
  }
  return dpr
}

/** How much a switch costs in speed: what the settings write beside it, and the order of the rows. */
export type Cost = 'heavy' | 'medium' | 'light'
export const COST_WORD: Record<Cost, string> = { heavy: 'Heavy', medium: 'Medium', light: 'Light' }

interface RowBase {
  key: GfxKey
  label: string
  /** one line: what it is, in a player's words */
  hint: string
  cost: Cost
}
export type GfxRow = (RowBase & { kind: 'switch' }) | (RowBase & { kind: 'choice'; options: { value: string; label: string }[] })

/** The rows of Settings → Graphics a player may pin, heaviest first. */
export const GFX_ROWS: GfxRow[] = [
  {
    key: 'sharp',
    kind: 'choice',
    label: 'Sharpness',
    hint: 'How finely the picture is drawn',
    cost: 'heavy',
    options: [
      { value: 'soft', label: 'Soft' },
      { value: 'medium', label: 'Normal' },
      { value: 'sharp', label: 'Sharp' },
      { value: 'full', label: 'Full' },
    ],
  },
  {
    key: 'shadows',
    kind: 'choice',
    label: 'Shadows',
    hint: 'The shadows the sun casts',
    cost: 'heavy',
    options: [
      { value: 'off', label: 'Off' },
      { value: 'soft', label: 'Soft' },
      { value: 'sharp', label: 'Sharp' },
    ],
  },
  { key: 'shade', kind: 'switch', label: 'Soft shading', hint: 'A soft dark where things meet', cost: 'heavy' },
  {
    key: 'lamps',
    kind: 'choice',
    label: 'Lamp light',
    hint: 'The lamps near you light the farm at night',
    cost: 'medium',
    options: [
      { value: 'off', label: 'Off' },
      { value: 'few', label: '2' },
      { value: 'some', label: '4' },
      { value: 'many', label: '8' },
    ],
  },
  { key: 'smooth', kind: 'switch', label: 'Smooth edges', hint: 'No staircases along edges', cost: 'medium' },
  { key: 'glow', kind: 'switch', label: 'Glow', hint: 'Bright things shine softly', cost: 'medium' },
]

const isOneOf = <K extends string>(table: Record<K, unknown>, x: unknown): x is K => typeof x === 'string' && Object.hasOwn(table, x)

/** The pins as kept (anything else is no pin). */
export function picksOf(x: unknown): GfxPicks {
  const o = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>
  const out: GfxPicks = {}
  if (isOneOf(SHARP, o.sharp)) out.sharp = o.sharp
  if (isOneOf(SHADOWS, o.shadows)) out.shadows = o.shadows
  if (isOneOf(LAMP_LIGHTS, o.lamps)) out.lamps = o.lamps
  for (const k of ['shade', 'smooth', 'glow'] as const) if (typeof o[k] === 'boolean') out[k] = o[k]
  return out
}

/** The presets by name: the tier each one is, as Settings writes them (Auto moves between them). */
export const PRESETS: { value: Quality; label: string }[] = [
  { value: 'low', label: 'Fast' },
  { value: 'medium', label: 'Balanced' },
  { value: 'high', label: 'Best' },
]
export const presetName = (q: Quality) => PRESETS.find((p) => p.value === q)!.label
