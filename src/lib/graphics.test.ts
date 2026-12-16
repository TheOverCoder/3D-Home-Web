import { describe, expect, it } from 'vitest'
import { GFX_ROWS, LAMP_LIGHTS, SHADOWS, SHARP, dprFor, gfxOf, picksOf, shownPicks, squeezeSteps, tierGfx, type GfxPicks } from './graphics'
import { makeProfile } from './profile'

// The graphics switches (src/lib/graphics.ts): what a preset gives on a device, the player's pins over it, how sharp a
// frame is drawn, and the rows Settings → Graphics shows. Pure.

const phone = makeProfile('phone', false, false)
const tablet = makeProfile('tablet', false, false)
const desktop = makeProfile('desktop', false, false)
const TIERS = ['low', 'medium', 'high'] as const
// a phone's screen in CSS pixels (390×844) at three pixels each; a tablet's (820×1180) at two
const PHONE = { device: 3, css: 390 * 844 }
const TABLET = { device: 2, css: 820 * 1180 }

describe('how sharp a frame is drawn', () => {
  it('a phone is drawn sharper than the 1.25 that stretched it, a step up with every preset, never past its screen', () => {
    const at = TIERS.map((t) => dprFor(tierGfx(phone, t), PHONE.device, PHONE.css))
    expect(at).toEqual([1.25, 1.5, 2])
    // a screen of two pixels a CSS pixel is never asked for more
    for (const t of TIERS) expect(dprFor(tierGfx(phone, t), 1.5, PHONE.css)).toBeLessThanOrEqual(1.5)
  })

  it("a tablet's far bigger screen is held by the count of pixels: about what it drew before, not four times a phone", () => {
    for (const t of TIERS) {
      const g = tierGfx(tablet, t)
      const dpr = dprFor(g, TABLET.device, TABLET.css)
      expect(dpr * dpr * TABLET.css, t).toBeLessThanOrEqual(g.pixels * 1.001)
      expect(dpr, t).toBeGreaterThanOrEqual(1)
    }
    expect(dprFor(tierGfx(tablet, 'high'), TABLET.device, TABLET.css)).toBeCloseTo(1.5, 1)
  })

  it('a computer is drawn as it always was: the ratio alone, no count', () => {
    expect(TIERS.map((t) => dprFor(tierGfx(desktop, t), 2, 1920 * 1080))).toEqual([1, 1.25, 1.5])
    expect(dprFor(tierGfx(desktop, 'high'), 1, 1920 * 1080)).toBe(1)
  })

  it('the last resort steps under the preset one at a time, and only where there is a step down', () => {
    const low = tierGfx(phone, 'low')
    expect([0, 1, 2, 3].map((n) => dprFor(low, PHONE.device, PHONE.css, n))).toEqual([1.25, 1, 0.8, 0.8])
    expect(squeezeSteps(1.25)).toBe(2)
    // a computer's lowest preset is already at one pixel a CSS pixel: one step
    expect(squeezeSteps(1)).toBe(1)
    expect(dprFor(tierGfx(desktop, 'low'), 2, 1e6, 1)).toBe(0.8)
  })

  it('a sharpness the player pinned is drawn as pinned: no last resort, the screen still the limit', () => {
    const g = gfxOf(phone, 'low', { sharp: 'full' })
    expect(dprFor(g, PHONE.device, PHONE.css)).toBe(2)
    expect(dprFor(g, PHONE.device, PHONE.css, 2)).toBe(2)
    expect(dprFor(gfxOf(phone, 'high', { sharp: 'soft' }), PHONE.device, PHONE.css)).toBe(1)
    expect(dprFor(g, 1.5, PHONE.css)).toBe(1.5)
  })
})

describe("a preset's values and the player's pins", () => {
  it('with nothing pinned the scene draws with the preset as the profile has it', () => {
    for (const p of [phone, tablet, desktop])
      for (const t of TIERS) {
        expect(gfxOf(p, t, {})).toEqual(tierGfx(p, t))
        expect(tierGfx(p, t)).toMatchObject({ msaa: p.msaa[t], ao: p.ao[t], shadowMap: p.shadowMap[t], bloom: p.bloomLevels[t], lamps: p.lamps[t] })
      }
  })

  it('a phone smooths its edges on every preset (no multisampled buffers), light graphics too', () => {
    for (const t of TIERS) {
      expect(tierGfx(phone, t).msaa).toBe(0)
      expect(tierGfx(phone, t).smooth).not.toBe(false)
      expect(tierGfx(makeProfile('phone', true, true), t).smooth).toBe('fxaa')
    }
  })

  it('a pin holds whatever the preset is, and changes only its own switch', () => {
    const picks: GfxPicks = { shadows: 'off', lamps: 'many', shade: true, glow: false, smooth: false }
    for (const t of TIERS) {
      const g = gfxOf(phone, t, picks)
      expect(g).toMatchObject({ shadowMap: 0, lamps: 8, bloom: 0, msaa: 0, smooth: false })
      expect(g.ao).not.toBe(false)
      expect(g.dpr).toBe(tierGfx(phone, t).dpr)
    }
    // switched on where the preset has none: the lightest kind there is
    expect(gfxOf(phone, 'low', { shade: true }).ao).toBe('performance')
    expect(gfxOf(desktop, 'low', { smooth: true }).smooth).toBe('smaa')
    expect(gfxOf(desktop, 'high', { smooth: true })).toMatchObject({ msaa: 4, smooth: false })
    expect(gfxOf(desktop, 'high', { glow: true }).bloom).toBe(desktop.bloomLevels.high)
  })

  it('every row shows the pin, or what the preset gives', () => {
    expect(shownPicks(phone, 'medium', {})).toEqual({ sharp: 'sharp', shadows: 'soft', shade: false, lamps: 'some', smooth: true, glow: true })
    expect(shownPicks(phone, 'high', {})).toMatchObject({ sharp: 'full', shadows: 'sharp', shade: true })
    expect(shownPicks(desktop, 'low', {})).toMatchObject({ sharp: 'soft', smooth: false, lamps: 'some' })
    expect(shownPicks(phone, 'medium', { sharp: 'soft', shade: true })).toMatchObject({ sharp: 'soft', shade: true })
  })
})

describe('the rows of Settings → Graphics', () => {
  it('one row a switch, heaviest first, each choice a value the switch has', () => {
    const order = { heavy: 0, medium: 1, light: 2 }
    const costs = GFX_ROWS.map((r) => order[r.cost])
    expect(costs).toEqual([...costs].sort((a, b) => a - b))
    expect(new Set(GFX_ROWS.map((r) => r.key)).size).toBe(GFX_ROWS.length)
    const tables: Record<string, object> = { sharp: SHARP, shadows: SHADOWS, lamps: LAMP_LIGHTS }
    for (const r of GFX_ROWS) {
      if (r.kind !== 'choice') continue
      expect(r.options.map((o) => o.value)).toEqual(Object.keys(tables[r.key]))
    }
    // whatever a row can show is one of its choices, on every device and preset
    for (const p of [phone, tablet, desktop, makeProfile('phone', true, true)])
      for (const t of TIERS) {
        const shown = shownPicks(p, t, {})
        for (const r of GFX_ROWS) if (r.kind === 'choice') expect(r.options.map((o) => o.value)).toContain(shown[r.key])
      }
  })

  it('pins are kept as they were set, and anything else kept is no pin', () => {
    const picks: GfxPicks = { sharp: 'full', shadows: 'off', lamps: 'few', shade: false, smooth: true, glow: false }
    expect(picksOf(JSON.parse(JSON.stringify(picks)))).toEqual(picks)
    expect(picksOf({ sharp: 'huge', shadows: 3, lamps: null, shade: 'yes', toString: 'x' })).toEqual({})
    expect(picksOf(null)).toEqual({})
    expect(picksOf('full')).toEqual({})
  })
})
