import { mixRgb, rgb, Shape, type V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import type { Values } from '../base/rows'
import type { Thing } from '../base/thing'
import { smallFlower, spike } from './bush'
import { add, atGround, ball, clamp, cross, deep, GOLDEN, hex, len, pipe, round, shades, sizeOf, sub, thinMaterial, unit } from './kit'

// What keeps its water: ribbed cacti (a column with its arms, a barrel, a clump of organ pipes), prickly pears of flat pads,
// and rosettes of thick leaves (agave, aloe, house leek).

type Tones = ReturnType<typeof shades>
const num = (v: Values, k: string) => v[k] as number

/** A ribbed column with a round top: deep between its ribs, pale along them, spines on their edges. */
function column(out: Shape, spines: Shape, points: V3[], radii: number[], ribs: number, g: Tones, d: Dice, o: { spines: number; open?: boolean }) {
  // (its round top: rings closing in)
  const n = points.length
  const way = unit(sub(points[n - 1], points[n - 2]))
  const r = radii[n - 1]
  const pts = [...points, add(points[n - 1], way, r * 0.55), add(points[n - 1], way, r * 0.88), add(points[n - 1], way, r * 0.98)]
  const rs = [...radii, r * 0.82, r * 0.42, 0]
  const seg = ribs * 2
  const s = pipe(pts, rs, { seg, ...(points[0][1] < 0 ? { foot: points[0][1] } : {}), ring: (_i, a) => (Math.round((a / (Math.PI * 2)) * seg) % 2 ? 0.84 : 1.04), ends: ['open', 'point'] })
  const low = points[0][1]
  const high = pts[pts.length - 1][1]
  for (let k = 0; k < s.count; k++) {
    const rib = k % 2 === 0
    const y = clamp((s.p[k * 3 + 1] - low) / Math.max(0.01, high - low))
    const c = deep(g, (rib ? 0.62 : 0.2) + 0.2 * y)
    for (let j = 0; j < 3; j++) s.c[k * 3 + j] = s.c2[k * 3 + j] = c[j]
  }
  out.add(s)
  const pale = rgb(0xf0e6c4)
  const rows = Math.round(o.spines * 7)
  const thick = Math.max(...radii)
  for (let i = 1; i < pts.length - 1; i++)
    for (let k = 0; k < seg; k += 2) {
      if ((i * 5 + k) % 7 >= rows) continue
      const q = (i * seg + k) * 3
      const p: V3 = [s.p[q], s.p[q + 1], s.p[q + 2]]
      const n2 = unit(sub(p, pts[i]))
      const side = unit(cross(n2, way), [1, 0, 0])
      const l = clamp(thick * 0.42, 0.012, 0.08) * d.in(0.8, 1.2)
      for (const e of [-0.7, 0.7]) {
        const v = (a: V3, c: V3) => spines.vertex(...a, c, 0)
        spines.tri(v(add(p, way, l * 0.09), pale), v(add(p, way, -l * 0.09), pale), v(add(add(add(p, n2, l), side, e * l), way, l * 0.25), pale))
      }
    }
}

export function cactus(v: Values, seed: number, fine = 1): Thing {
  const d = dice(seed).of('cactus')
  const form = v.cactusForm as string
  const H = num(v, 'cactusTall')
  const g = shades(hex(v.leaf), num(v, 'sun') * 0.8)
  const g2 = shades(hex(v.leaf2), num(v, 'sun'))
  const b = shades(hex(v.bloom), 0.6)
  const body = new Shape()
  const thin = new Shape()
  const spiny = num(v, 'spines')
  const blooms = Math.round(num(v, 'cactusBloom') * 7)
  const flower = (at: V3, n: V3, r: number, turn: number) => {
    const f = new Shape()
    smallFlower(f, at, n, r, 7, b, rgb(0xf5d060), turn)
    thin.add(f)
  }
  if (form === 'column' || form === 'barrel' || form === 'organ') {
    const ribs = Math.max(6, Math.round((v.ribsMany as number) * (0.6 + 0.4 * fine)))
    if (form === 'barrel') {
      // one round one, small ones at its foot
      const many = 1 + Math.round(num(v, 'arms') * 0.6)
      for (let i = 0; i < many; i++) {
        const r = H * 0.56 * (i ? d.in(0.32, 0.55) : 1)
        const h = r * 1.75
        const a = i * GOLDEN + 0.6
        const c = i ? round(a, H * 0.52 + r * 0.6) : ([0, 0, 0] as V3)
        column(body, thin, [add(c, [0, -0.015, 0]), add(c, [0, h * 0.24, 0]), add(c, [0, h * 0.55, 0])], [r * 0.62, r * 0.98, r], i ? 7 : ribs + 1, g, d, { spines: spiny })
        for (let q = 0; q < (i ? 0 : blooms); q++) {
          const w = q * GOLDEN
          flower(add(c, round(w, r * 0.36, h * 0.55 + r * 0.8)), unit(add(round(w, 0.6), [0, 1, 0])), H * 0.13, w)
        }
      }
    } else if (form === 'organ') {
      const many = 3 + Math.round(num(v, 'arms') * 1.2)
      for (let i = 0; i < many; i++) {
        const a = i * GOLDEN
        const k = Math.sqrt(i / many)
        const h = H * (1 - 0.5 * k * d.in(0.5, 1.1))
        const r = H * 0.062 * d.in(0.85, 1.1)
        const c = round(a, H * 0.3 * k)
        const top = add(c, round(a, H * 0.1 * k, h - r))
        column(body, thin, [add(c, [0, -0.015, 0]), add(add(c, round(a, H * 0.03 * k)), [0, h * 0.4, 0]), top], [r * 0.8, r, r * 0.95], 5, g, d, { spines: spiny * 0.5 })
        if (i < blooms) flower(add(top, [0, r * 0.88, 0]), [0, 1, 0], r * 1.1, a)
      }
    } else {
      const r = H * num(v, 'cactusThick')
      const lean = d.bell() * 0.03 * H
      column(body, thin, [[0, -0.015, 0], [0, H * 0.12, 0], [lean * 0.4, H * 0.45, 0], [lean, H * 0.72, 0], [lean, H - r, 0]], [r * 0.82, r * 0.95, r * 1.06, r, r * 0.86], ribs, g, d, { spines: spiny }) // prettier-ignore
      const arms = v.arms as number
      for (let i = 0; i < arms; i++) {
        // out of its side, an elbow, and up
        const a = i * GOLDEN + d.bell() * 0.4
        const y = H * (0.2 + 0.42 * d())
        const out = r + H * d.in(0.09, 0.2)
        const up = Math.min(H * 0.97, y + H * d.in(0.1, 0.5))
        const q = r * d.in(0.52, 0.8)
        const x = lean * 0.6
        const at = (o: number, h: number): V3 => add([x, h, 0], round(a, o))
        column(body, thin, [at(r * 0.35, y - H * 0.015), at(r + q * 0.6, y), at(out - q * 0.15, y + q * 0.45), at(out + q * 0.25, y + q * 1.5), at(out + q * 0.2, Math.max(up, y + q * 2.2))], [q * 0.8, q * 0.9, q, q, q * 0.9], fine < 0.6 || arms > 2 ? 5 : 7, g, d, { spines: spiny * 0.6 }) // prettier-ignore
        if (blooms > i + 1) flower(add(at(out + q * 0.2, Math.max(up, y + q * 2.2)), [0, q * 0.84, 0]), [0, 1, 0], q * 0.9, a)
      }
      for (let i = 0; i < Math.min(4, blooms); i++) {
        const w = i * 1.6
        flower(add([lean, H - r * 0.32, 0], round(w, r * 0.5)), unit(add(round(w, 0.8), [0, 1, 0])), r * 0.7, w)
      }
    }
  } else if (form === 'pads') {
    // each pad stands on the edge of another
    type Pad = { c: V3; up: V3; n: V3; r: number }
    const pads: Pad[] = []
    const many = 4 + Math.round(num(v, 'arms') * 1.6)
    const R = H * 0.2
    const make = (foot: V3, up: V3, n: V3, r: number) => {
      const p: Pad = { c: add(foot, up, r * 1.12), up, n, r }
      pads.push(p)
      const side = cross(up, n)
      const s = new Shape()
      const seg = fine < 0.6 ? 7 : 9
      // two bulging faces and an edge between them
      const rim = Array.from({ length: seg }, (_, k) => {
        const a = (k / seg) * Math.PI * 2 - Math.PI / 2
        const w = 0.86 - 0.16 * (1 - Math.sin(a)) * 0.5
        return add(add(p.c, side, Math.cos(a) * r * w), up, Math.sin(a) * r * 1.2)
      })
      const base = deep(g, 0.42 + d.bell() * 0.14)
      for (const e of [1, -1]) {
        const mid = s.vertex(...add(p.c, n, e * r * 0.2), mixRgb(base, g.light, 0.12), 0)
        const ring = rim.map((q) => s.vertex(...add(add(p.c, sub(q, p.c), 0.66), n, e * r * 0.15), base, 0))
        const edge = rim.map((q) => s.vertex(...q, mixRgb(base, g.light, 0.35), 0))
        for (let k = 0; k < seg; k++) {
          const j = (k + 1) % seg
          const t = (x: number, y: number, z: number) => (e > 0 ? s.tri(x, y, z) : s.tri(x, z, y))
          t(mid, ring[k], ring[j])
          t(ring[k], edge[k], edge[j])
          t(ring[k], edge[j], ring[j])
        }
      }
      body.add(s)
      return p
    }
    const face = round(d() * 3, 1)
    make([0, -0.06 * R, 0], [0, 1, 0], face, R * 1.05)
    // (an old one stands on more than one)
    for (let i = 1; i < 1 + Math.round(num(v, 'arms') * 0.45); i++) {
      const a = i * 2.4 + d()
      make(round(a, R * 1.5, -0.12 * R), unit(add(round(a, 0.35), [0, 1, 0])), unit(add(round(a + 1.2, 1), [0, 0, 0])), R * d.in(0.75, 1))
    }
    let k = 0
    while (pads.length < many && k++ < 60) {
      const from = pads[Math.min(pads.length - 1, Math.floor(d() * d() * pads.length + (pads.length > 2 ? d() * 2 : 0)))]
      const a = d.in(-1.25, 1.25) + (d.yes() ? 0.3 : -0.3)
      const side = cross(from.up, from.n)
      const edge = add(add(from.c, side, Math.sin(a) * from.r * 0.78), from.up, Math.cos(a) * from.r * 1.1)
      const up = unit(add(add(add([0, 0, 0], from.up, Math.cos(a * 0.85)), side, Math.sin(a * 0.85)), [0, 0.5, 0]))
      const r = from.r * d.in(0.74, 0.95)
      const c = add(edge, up, r * 1.12)
      if (c[1] + r > H || c[1] < R || pads.some((p) => len(sub(p.c, c)) < (p.r + r) * 0.8)) continue
      const n = unit(add(add(from.n, side, d.bell() * 1.4), up, 0))
      make(add(edge, up, -r * 0.2), up, unit(add(n, up, -(n[0] * up[0] + n[1] * up[1] + n[2] * up[2]))), r)
    }
    // on the edges of the outer pads: flowers and red pears
    const pear = rgb(0xb83a4a)
    let left = 3 + blooms * 2
    for (const [i, p] of [...pads].reverse().entries()) {
      const side = cross(p.up, p.n)
      for (let q = 0; q < 3 && left > 0; q++, left--) {
        const a = -0.6 + q * 0.6 + d.bell() * 0.1
        const at = add(add(p.c, side, Math.sin(a) * p.r * 0.84), p.up, Math.cos(a) * p.r * 1.17)
        const n = unit(add(add([0, 0, 0], side, Math.sin(a)), p.up, Math.cos(a)))
        body.add(ball(add(at, n, p.r * -0.02), [p.r * 0.12, p.r * 0.19, p.r * 0.12], (i + q) % 3 ? pear : mixRgb(pear, g.light, 0.5), 5, 3))
        if (blooms > (i * 3 + q) % 7) flower(add(at, n, p.r * 0.028), n, p.r * 0.28, a)
      }
    }
    const pale = rgb(0xf0e6c4)
    const each = Math.round(spiny * 9)
    for (const p of pads)
      for (const e of [1, -1])
        for (let q = 0; q < each; q++) {
          const a = q * GOLDEN + p.r * 9
          const r = Math.sqrt((q + 0.5) / each) * 0.78
          const side = cross(p.up, p.n)
          const at = add(add(add(p.c, side, Math.cos(a) * r * p.r * 0.8), p.up, Math.sin(a) * r * p.r * 1.12), p.n, e * p.r * (0.115 - 0.055 * r))
          const w = p.r * 0.018
          thin.tri(thin.vertex(...add(at, side, -w), pale, 0), thin.vertex(...add(at, side, w), pale, 0), thin.vertex(...add(add(at, p.n, e * p.r * 0.17), p.up, p.r * 0.09), pale, 0))
        }
  } else {
    // a rosette of thick leaves
    const n = v.leavesMany as number
    const agave = form === 'agave'
    const aloe = form === 'aloe'
    const wide = agave ? 0.17 : aloe ? 0.12 : 0.42
    const L = H * (agave ? 1.05 : aloe ? 1.02 : 1.25)
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n
      const a = i * GOLDEN
      const rise = (agave ? 1.42 : aloe ? 1.4 : 1.35) - k * (agave ? 1.12 : aloe ? 0.9 : 1.15)
      const l = L * (agave || aloe ? 0.72 + 0.3 * Math.sin(Math.PI * (0.2 + 0.7 * k)) : 0.35 + 0.65 * k) * d.in(0.93, 1.06)
      const out = round(a, 1)
      const side = round(a + Math.PI / 2, 1)
      const bow = aloe ? -0.5 : agave ? 0.18 : 0.55
      const way = (t: number): V3 => add([0, Math.sin(rise + bow * t), 0], out, Math.cos(rise + bow * t))
      const foot = add(round(a, l * 0.05), [0, H * 0.02, 0])
      const m1 = add(foot, way(0), l * (agave || aloe ? 0.4 : 0.55))
      const m2 = add(m1, way(0.6), l * (agave || aloe ? 0.34 : 0.3))
      const tip = add(m2, way(1), l * (agave || aloe ? 0.26 : 0.17))
      const c0 = mixRgb(deep(g, 0.12 + 0.25 * k), g.dark, 0.3)
      const c1 = mixRgb(deep(g, 0.5 + 0.12 * d.bell()), g2.mid, num(v, 'mixed') * 0.5)
      const edge = mixRgb(c1, g2.light, 0.55)
      const w = l * wide
      const V = (p: V3, c: V3) => thin.vertex(...p, c, 0)
      const drop = (p: V3, t: number, q: number) => add(p, cross(side, way(t)), -q)
      const [f0, a1, b1, a2, b2, e] = [
        V(foot, c0),
        V(add(m1, side, -w * 0.5), edge),
        V(add(m1, side, w * 0.5), edge),
        V(add(m2, side, -w * (agave || aloe ? 0.34 : 0.5)), edge),
        V(add(m2, side, w * (agave || aloe ? 0.34 : 0.5)), edge),
        V(tip, agave ? rgb(0x4a2c20) : mixRgb(edge, b.mid, aloe ? 0.1 : 0.55)),
      ]
      const [c, c2] = [V(drop(m1, 0.4, -w * 0.16), c1), V(drop(m2, 0.7, -w * 0.12), c1)]
      thin.tri(f0, c, a1)
      thin.tri(f0, b1, c)
      thin.tri(a1, c, a2)
      thin.tri(c, c2, a2)
      thin.tri(c, b1, c2)
      thin.tri(b1, b2, c2)
      thin.tri(a2, c2, e)
      thin.tri(c2, b2, e)
    }
    body.add(ball([0, H * 0.03, 0], [H * 0.09, H * 0.06, H * 0.09], g.dark, 6, 3))
    // its flower: a tall spike in the middle
    for (let i = 0; i < Math.min(3, Math.ceil(blooms / 3)) && form !== 'leek'; i++) {
      const top = round(i * 2.2, H * (i ? 0.3 : 0.05), H * d.in(1.45, 1.85))
      spike(thin, round(i * 2.2, H * 0.03), top, [0, 0, 0], H * 0.06, 0.5, b, mixRgb(g.mid, b.mid, 0.25), 13, d)
    }
    if (form === 'leek' && blooms > 3) {
      body.add(
        pipe(
          [
            [0, 0, 0],
            [0, H * 0.8, 0],
          ],
          [H * 0.05, H * 0.03],
          { seg: 4 },
        ).fill(g.mid, 0),
      )
      flower([0, H * 0.8, 0], [0, 1, 0], H * 0.3, 0)
    }
  }
  atGround(body, -0.015)
  for (let k = 1; k < thin.p.length; k += 3) thin.p[k] = Math.max(0, thin.p[k])
  const parts: Thing['parts'] = { body: { is: 'leaf', shape: body, material: { roughness: 0.65, detail: { scale: 14, bump: 0.012, shade: 0.16 } } } }
  if (thin.i.length)
    parts.thin = {
      is: 'leaf',
      shape: thin,
      material: { ...thinMaterial(false), roughness: 0.6 },
      ...(form === 'agave' || form === 'aloe' || form === 'leek' ? { soft: { centre: [0, 0, 0] as V3, radii: [H, H, H] as V3, k: 0.35 } } : { castShadow: false }),
    }
  const size = sizeOf(...Object.values(parts).map((q) => q.shape))
  return { parts, size, solids: H > 0.5 ? [{ at: [0, H * 0.4, 0], half: [Math.min(size[0], H * 0.22), H * 0.4, Math.min(size[2], H * 0.22)] }] : [] }
}
