import { ellipsoid, loft, merge, rgb, type Shape, type V3 } from '../lib/sculpt'
import type { Structure } from './structures'

// The mark over a villager who has something for you: a plump golden "!" with a dark amber rim round it, 0.62 m high,
// its middle at the origin (the scene floats it, turns it and makes it bob). One part, glowing its own colour at the
// level the lamps do (`setSculptGlow`), so it reads at night as by day.

const GOLD = rgb(0xffb61a)
const GOLD_LIGHT = rgb(0xffd23c)
const RIM = rgb(0x8a4a0c)

/** The mark's height (m). */
export const CALL_MARK_HEIGHT = 0.62

/** The mark's two pieces: the stroke and its dot, `grow` bigger all round and `deep` thick (half, m). */
function strokes(grow: number, deep: number, seg: number): [Shape, Shape] {
  const ring = (y: number, r: number) => ({ c: [0, y, 0] as V3, rx: r + grow, ry: deep * (0.55 + (0.45 * r) / 0.095) })
  const stroke = loft([{ c: [0, 0.31 - 0.03 + grow, 0], rx: 0, ry: 0 }, ring(0.255, 0.07), ring(0.19, 0.095), ring(-0.05, 0.048), { c: [0, -0.095 - grow, 0], rx: 0, ry: 0 }], { seg, steps: 1, up: [0, 0, 1] }) // prettier-ignore
  const dot = ellipsoid(0.074 + grow * 0.85, 0.074 + grow * 0.85, deep * 0.95, seg, 4).place([0, -0.21, 0])
  return [stroke, dot]
}

export function callMark(): Structure<'mark'> {
  const plump = strokes(0, 0.085, 9).map((s) => s.paint((_x, y, z) => (z > 0.05 || z < -0.05 || y > 0.2 ? GOLD_LIGHT : GOLD), 0))
  // the rim: the same two pieces wider and thinner, so it shows all round them (and holds the dot to the stroke)
  const rim = strokes(0.03, 0.04, 9).map((s) => s.fill(RIM, 0))
  return { mark: { shape: merge(...plump, ...rim), material: { roughness: 0.45, glow: 1.2 }, castShadow: false, receiveShadow: false } }
}
