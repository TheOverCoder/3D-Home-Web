// What this device gets: one place that decides the graphics budget per kind of device, so the phone build and the
// desktop build are tuned separately and new features read their limits from here instead of guessing.
// Plain data, no three.js: the page shell (intro, loader) imports it before the 3D engine has downloaded.
import type { Quality } from '../store'

export type DeviceClass = 'phone' | 'tablet' | 'desktop'

/** Per quality tier (the frame-rate governor moves between tiers; the profile says what a tier means here). */
type PerTier<T> = Record<Quality, T>
/** How a picture's edges are smoothed after it is drawn. */
export type Smooth = false | 'smaa' | 'fxaa'

export interface Profile {
  device: DeviceClass
  /** a phone or tablet with little memory (≤ 4 GB) or few cores: start lighter, keep textures small */
  lowMemory: boolean
  /** the lightest settings: chosen by the player, or used after the graphics failed to start */
  light: boolean
  /** a tier to start on before the frame-rate governor has measured anything */
  startQuality: Quality
  /** pixels per CSS pixel (capped by the screen's own ratio) */
  dpr: PerTier<number>
  /** the most pixels a frame draws (a tablet's screen is three phones': the same ratio there is three times the work);
   *  Infinity where the ratio alone decides */
  pixels: PerTier<number>
  /** the far copies of the crowds (src/lib/sculpt/lod.ts) are chosen for a picture of at most this many pixels a CSS
   *  pixel, however sharp it is drawn (Infinity: for the picture as it is) */
  copiesAt: number
  /** multisampling in the post-processing chain (0 = none) */
  msaa: PerTier<number>
  /** edges smoothed by a pass over the finished picture where nothing is multisampled: SMAA (finer), FXAA (one cheap
   *  pass), or not at all */
  smooth: PerTier<Smooth>
  /** the farm's lamps that give real light at night, the nearest ones (the rest keep their glow and their pool) */
  lamps: PerTier<number>
  /** ambient occlusion: off, or N8AO's quality */
  ao: PerTier<false | 'performance' | 'medium'>
  /** the sun's shadow map, texels per side */
  shadowMap: PerTier<number>
  bloomLevels: PerTier<number>
  /** depth of field and the lens fringe on the highest tier */
  lensEffects: boolean
  /** generated surfaces (wood, tile, fabric…): texels per side */
  surfaceSize: number
  /** downloaded textures (and those inside models) are scaled down to at most this many texels per side */
  maxTexture: number
  /** image-based lighting from the HDR file (else a small generated sky probe, far less memory) */
  hdri: boolean
  /** the farm's particle effects (src/fx): the share of each burst's particles drawn (1 all of them, 0 none) */
  particles: number
  /** the weather (src/fx/quarks.ts, `weatherFx`): raindrops falling round you at the full (snow: four fifths as many
   *  flakes), each two triangles in one draw */
  weather: PerTier<number>
  powerPreference: WebGLPowerPreference
}

const LIGHT_KEY = '3d-home:light:v1'

function detectDevice(): { device: DeviceClass; lowMemory: boolean } {
  if (typeof window === 'undefined') return { device: 'desktop', lowMemory: false }
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const fine = window.matchMedia?.('(any-pointer: fine)').matches ?? false
  const ua = navigator.userAgent
  const mobileUa = /Android|iPhone|iPod|Mobile|Silk|Kindle|Opera Mini/i.test(ua)
  const ipad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const short = Math.min(screen.width, screen.height)
  let device: DeviceClass = 'desktop'
  if (coarse && !fine) device = short >= 600 || ipad ? 'tablet' : 'phone'
  else if (mobileUa) device = 'phone'
  else if (ipad) device = 'tablet'
  const memory = (navigator as { deviceMemory?: number }).deviceMemory
  const cores = navigator.hardwareConcurrency ?? 8
  const lowMemory = device !== 'desktop' && ((memory !== undefined && memory <= 4) || cores <= 4)
  return { device, lowMemory }
}

/** The player's (or the last failed start's) choice of the lightest settings, kept between visits. */
export function lightModeWanted(): boolean {
  try {
    if (new URLSearchParams(location.search).has('light')) return true
    const v = localStorage.getItem(LIGHT_KEY)
    return v === '1' || v === 'auto'
  } catch {
    return false
  }
}

/** Light graphics were switched on by a start that ran short of graphics memory (not by the player). */
export function lightModeAutomatic(): boolean {
  try {
    return localStorage.getItem(LIGHT_KEY) === 'auto'
  } catch {
    return false
  }
}

export function setLightMode(on: boolean, automatic = false) {
  try {
    if (on) localStorage.setItem(LIGHT_KEY, automatic ? 'auto' : '1')
    else localStorage.removeItem(LIGHT_KEY)
  } catch {
    /* storage blocked: for this visit only */
  }
}

const DESKTOP: Omit<Profile, 'device' | 'lowMemory' | 'light' | 'startQuality'> = {
  dpr: { high: 1.5, medium: 1.25, low: 1 },
  pixels: { high: Infinity, medium: Infinity, low: Infinity },
  copiesAt: Infinity,
  msaa: { high: 4, medium: 2, low: 0 },
  smooth: { high: false, medium: false, low: false },
  lamps: { high: 8, medium: 6, low: 4 },
  ao: { high: 'medium', medium: 'performance', low: false },
  shadowMap: { high: 2048, medium: 2048, low: 1024 },
  bloomLevels: { high: 8, medium: 6, low: 5 },
  lensEffects: true,
  surfaceSize: 512,
  maxTexture: 2048,
  hdri: true,
  particles: 1,
  weather: { high: 3000, medium: 2000, low: 1000 },
  powerPreference: 'high-performance',
}

// Phones and tablets: the screen is small and sharp, so fewer texels go a long way, while memory and heat are
// the real limits — a browser that runs out of graphics memory drops the whole 3D context (a blank or
// "graphics reset" screen). Multisampling and AO buffers, the 2k shadow map and 512² generated surfaces were
// the biggest spends; they shrink here, the look stays.
// The picture itself is drawn sharp: a phone's screen has two to three pixels a CSS pixel, and one drawn at 1.25
// (a sixth of the screen's own pixels) is stretched until every edge is a staircase. So the ratio goes up to 2, held
// by a count of pixels (a tablet's far bigger screen stays where it was), and the edges are smoothed by a pass over
// the finished picture, which needs no multisampled buffers.
const MOBILE: typeof DESKTOP = {
  dpr: { high: 2, medium: 1.5, low: 1.25 },
  pixels: { high: 2_200_000, medium: 1_500_000, low: 1_000_000 },
  // (the size the budget walks a phone at, tests/e2e/05: 487×1055)
  copiesAt: 1.25,
  msaa: { high: 0, medium: 0, low: 0 },
  smooth: { high: 'smaa', medium: 'smaa', low: 'fxaa' },
  lamps: { high: 4, medium: 4, low: 2 },
  ao: { high: 'performance', medium: false, low: false },
  shadowMap: { high: 2048, medium: 1024, low: 1024 },
  bloomLevels: { high: 6, medium: 5, low: 4 },
  lensEffects: false,
  surfaceSize: 256,
  maxTexture: 1024,
  hdri: true,
  particles: 1,
  weather: { high: 2000, medium: 2000, low: 1000 },
  powerPreference: 'default',
}

/** The sun's shadow map at its sharpest, on any device and tier (texels per side): what the sun's lighter copies of
 *  casters are made for (src/lib/sculpt/lod.ts). */
export const FINEST_SHADOW_MAP = Math.max(...Object.values(DESKTOP.shadowMap), ...Object.values(MOBILE.shadowMap))

/** The most raindrops a phone draws, on any tier: what the budget measures the heaviest weather with (tests/e2e/05). */
export const PHONE_WEATHER_MOST = Math.max(...Object.values(MOBILE.weather))

export function makeProfile(device: DeviceClass, lowMemory: boolean, light: boolean): Profile {
  const base = device === 'desktop' ? DESKTOP : MOBILE
  const startQuality: Quality = light ? 'low' : device === 'desktop' ? 'high' : lowMemory ? 'low' : 'medium'
  const p: Profile = { ...base, device, lowMemory, light, startQuality }
  if (lowMemory) p.maxTexture = 512
  if (light) {
    // the lightest start that still looks like the house: every tier behaves like "low", small textures, no HDR
    p.dpr = { high: 1, medium: 1, low: 1 }
    p.pixels = { high: Infinity, medium: Infinity, low: Infinity }
    p.msaa = { high: 0, medium: 0, low: 0 }
    // one cheap pass and no buffer of its own: at one pixel a CSS pixel the staircases are at their worst
    p.smooth = { high: 'fxaa', medium: 'fxaa', low: 'fxaa' }
    p.lamps = { high: 2, medium: 2, low: 2 }
    p.ao = { high: false, medium: false, low: false }
    p.shadowMap = { high: 1024, medium: 1024, low: 1024 }
    p.bloomLevels = { high: 4, medium: 4, low: 4 }
    p.lensEffects = false
    p.surfaceSize = 256
    p.maxTexture = 512
    p.hdri = false
    p.particles = 0.5
    p.weather = { high: 600, medium: 600, low: 600 }
    p.powerPreference = 'default'
  }
  return p
}

const detected = detectDevice()

/** This device's profile; replaced (before the scene mounts again) when the graphics restart in light mode. */
export let profile: Profile = makeProfile(detected.device, detected.lowMemory, lightModeWanted())

/** Switches to (or from) the lightest settings for the next start of the 3D scene. */
export function switchLightProfile(on: boolean, automatic = false) {
  setLightMode(on, automatic)
  profile = makeProfile(detected.device, detected.lowMemory, on)
}

export const deviceLabel = () => `${profile.device === 'phone' ? 'Phone' : profile.device === 'tablet' ? 'Tablet' : 'Computer'}${profile.light ? ' · light graphics' : ''}`
