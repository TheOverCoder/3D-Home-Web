import { describe, expect, it } from 'vitest'
import { DECOR, DECOR_KINDS } from '../farm/decor'
import { DECOR_LIGHT, LAMP_LIGHT } from '../farm/lampLight'
import { DECOR_FEET } from '../farm/layout'
import { DECOR_GLOW, FESTOON_BULBS, FESTOON_HALF, decorModel } from './decor'

// The farm's lights (src/models/decor.ts): what glows at night is the part `glass` on a glowing material, the kinds
// that have one are DECOR_GLOW, and a painted light's paint lies on all of its paper.

describe("the decoration's lights", () => {
  it('every kind of the lights set glows: its part `glass` on a glowing material, casting no shadow; no other kind has one', () => {
    expect([...DECOR_GLOW].sort()).toEqual(DECOR_KINDS.filter((k) => DECOR[k].set === 'lights').sort())
    for (const kind of DECOR_KINDS) {
      const glass = decorModel(kind).glass
      expect(!!glass, kind).toBe(DECOR_GLOW.includes(kind))
      if (!glass) continue
      expect(glass.material?.glow, kind).toBeGreaterThan(0)
      expect(glass.castShadow, kind).toBe(false)
    }
  })

  it('the paper lantern is painted on its glowing part, all of it (tint 1); the other lights’ glass takes no tint', () => {
    expect(DECOR['paper-lantern'].paint).toBe('glass')
    for (const kind of DECOR_GLOW) {
      const tints = decorModel(kind).glass.shape.t
      expect(new Set(tints), kind).toEqual(new Set([DECOR[kind].paint === 'glass' ? 1 : 0]))
    }
  })

  it('the string lights: a post at each end of its ground, so a run shares one; seven bulbs evenly along it, the same step across a shared post', () => {
    expect(DECOR_FEET.festoon).toMatchObject({ hx: FESTOON_HALF, run: true })
    const post = decorModel('festoon').post.shape.p
    let far = 0
    for (let k = 0; k < post.length; k += 3) far = Math.max(far, Math.abs(post[k]))
    // (the post's foot is the widest of it, and inside the ground's `ends`)
    expect(far - FESTOON_HALF).toBeGreaterThan(0)
    expect(far - FESTOON_HALF).toBeLessThanOrEqual(DECOR_FEET.festoon.ends! + 1e-9)
    const xs = FESTOON_BULBS.map((b) => b[0])
    expect(xs).toHaveLength(7)
    const step = (2 * FESTOON_HALF) / xs.length
    for (let k = 1; k < xs.length; k++) expect(xs[k] - xs[k - 1]).toBeCloseTo(step, 9)
    // from this section's last bulb to the next section's first
    expect(xs[0] + 2 * FESTOON_HALF - xs[xs.length - 1]).toBeCloseTo(step, 9)
    // each bulb's middle is where the model's glass is: the glass spans them, a bulb's own size past the first and last
    const glass = decorModel('festoon').glass.shape.p
    let lo = Infinity
    let hi = -Infinity
    for (let k = 0; k < glass.length; k += 3) {
      lo = Math.min(lo, glass[k])
      hi = Math.max(hi, glass[k])
    }
    expect((lo + hi) / 2).toBeCloseTo(0, 6)
    expect(hi - xs[xs.length - 1]).toBeGreaterThan(0.05)
    expect(hi - xs[xs.length - 1]).toBeLessThan(0.1)
  })

  it("each light is where its glowing part is: over the glass's middle along the piece, at the glass's height (the fire pit's over its flames)", () => {
    // src/farm/lampLight.ts: a row's `at` and `y` are read off the model here, so a model moved moves its light's row
    for (const kind of DECOR_GLOW) {
      const def = LAMP_LIGHT[DECOR_LIGHT[kind]!]
      const p = decorModel(kind).glass.shape.p
      const lo = [Infinity, Infinity, Infinity]
      const hi = [-Infinity, -Infinity, -Infinity]
      for (let k = 0; k < p.length; k++) {
        lo[k % 3] = Math.min(lo[k % 3], p[k])
        hi[k % 3] = Math.max(hi[k % 3], p[k])
      }
      expect(Math.abs((lo[0] + hi[0]) / 2 - (def.at ?? 0)), `${kind}: along x`).toBeLessThan(0.05)
      expect(Math.abs((lo[2] + hi[2]) / 2), `${kind}: across`).toBeLessThan(0.05)
      if (kind === 'firepit') {
        // over the flames, within a metre of their top: a light among the stones bleached them
        expect(def.y, kind).toBeGreaterThan(hi[1])
        expect(def.y - hi[1], kind).toBeLessThan(1)
      } else {
        expect(def.y, `${kind}: height`).toBeGreaterThan(lo[1])
        expect(def.y, `${kind}: height`).toBeLessThan(hi[1])
      }
    }
  })
})
