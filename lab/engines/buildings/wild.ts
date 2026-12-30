import type { V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import type { Values } from '../base/rows'
import { pipe, unit } from '../nature/kit'
import { flowerBox, logBetween, outline, pane, pot, rail, ring, steps, type RailLook } from './dress'
import { bring } from './guest'
import type { Built, House } from './house'
import { as, at, bar, dark, face, mix, moved, plate, stick, turned, WHITE, type Frame, type P2 } from './mesh'
import { doorOf, IRON, num, raise, start, txt, volume, yes, type RoofLook } from './raise'
import { leafy } from './town'
import { hoop, lantern, ROPE, STRAW, tube } from './yard-kit'

// Buildings out of a tale and out in the open: a mushroom, a hollow tree, round huts, a roof that comes down to the
// ground, a house on a boat, a water tower.

/** A flat round spot on something round: a low bump, its edge in what it lies on. */
function spot(h: House, p: V3, n: V3, r: number, c: V3) {
  const s = h.put.roof
  const x = unit([n[2], 0, -n[0]], [1, 0, 0])
  const y: V3 = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]]
  const k = 7
  const ringOf = (q: number, up: number) => Array.from({ length: k }, (_, i) => {
    const a = (i / k) * Math.PI * 2
    return [0, 1, 2].map((j) => p[j] + (x[j] * Math.cos(a) + y[j] * Math.sin(a)) * q + n[j] * up) as V3
  }) // prettier-ignore
  const [a, b] = [ringOf(r, -0.07 - r * 0.36), ringOf(r * 0.8, 0.04)]
  for (let i = 0; i < k; i++) {
    const j = (i + 1) % k
    face(s, [a[i], a[j], b[j], b[i]], dark(c, 0.92), 0)
  }
  const top = [0, 1, 2].map((j) => p[j] + n[j] * (0.05 + r * 0.12)) as V3
  for (let i = 0; i < k; i++) face(s, [b[i], b[(i + 1) % k], top], c, 0)
  // (closed behind: on a pointed cap a big one stands off its hollow side)
  if (h.thrift < 3) face(s, [...a].reverse(), dark(c, 0.7), 0)
}
type Cap = { x: number; z: number; r: number; y: number; high: number; sharp: boolean }
/** A mushroom's cap over a stem whose top is at `y`: its gills under it, its spots on it. */
function cap(h: House, q: Cap, spots: number, d: Dice) {
  const { look, put } = h
  const { r, y, high, sharp } = q
  const n = h.thrift > 1 ? 12 : 16
  const pale = mix(look.wall, [0.86, 0.78, 0.62], 0.55)
  const top: P2[] = sharp
    ? [[r, -0.3], [r * 0.98, -0.12], [r * 0.8, high * 0.3], [r * 0.52, high * 0.72], [r * 0.24, high * 1.2], [r * 0.08, high * 1.55], [0, high * 1.66]]
    : [[r, -0.3], [r * 0.99, -0.06], [r * 0.9, high * 0.36], [r * 0.7, high * 0.68], [r * 0.42, high * 0.9], [r * 0.16, high * 0.99], [0, high]] // prettier-ignore
  const under: P2[] = [[r * 0.4, 0.05], [r * 0.7, -0.12], [r * 0.93, -0.34]] // prettier-ignore
  const all = [...under, ...top].map(([a, b]): P2 => [a, y + b])
  turned(put.roof, q.x, q.z, all, n, (i) => (i < 2 ? dark(pale, 0.62) : i === 2 ? dark(pale, 0.85) : dark(look.roof, 0.86 + (i - 3) * 0.045)), { foot: true })
  // the gills: ribs from the stem to the rim
  if (h.thrift < 3)
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * Math.PI * 2
      const p = (u: number, v: number): V3 => [q.x + Math.sin(a) * u, y + v, q.z + Math.cos(a) * u]
      stick(put.roof, p(r * 0.46, 0.0), p(r * 0.9, -0.295), 0.04, dark(pale, 0.95))
    }
  // the spots, bigger low down, never two on one another
  const put2: V3[] = []
  const white: V3 = mix(look.trim, [0.88, 0.83, 0.72], 0.6)
  for (let k = 0; k < 60 && put2.length < spots; k++) {
    const t = d.in(0.3, top.length - 1.7)
    const [i, f] = [Math.floor(t) + 1, t % 1]
    if (i + 1 >= top.length) continue
    const [u, v] = [0, 1].map((j) => top[i][j] + (top[i + 1][j] - top[i][j]) * f)
    const a = d() * Math.PI * 2
    const w = Math.hypot(top[i + 1][0] - top[i][0], top[i + 1][1] - top[i][1])
    const [nr, ny] = [(top[i + 1][1] - top[i][1]) / w, (top[i][0] - top[i + 1][0]) / w]
    const p: V3 = [q.x + Math.sin(a) * u, y + v, q.z + Math.cos(a) * u]
    const size = r * d.in(0.09, 0.17) * (0.55 + (0.6 * u) / r)
    if (u < size * 1.1 || put2.some((o) => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < size * 2.7)) continue
    put2.push(p)
    spot(h, p, unit([Math.sin(a) * nr, ny, Math.cos(a) * nr]), size, white)
  }
}
/** A chimney that comes out of a cap crooked, with a hat. */
function crookedPipe(h: House, x: number, y: number, z: number, high: number, lean: number) {
  const { put, look } = h
  const c = dark(look.stone, 0.95)
  const pts: V3[] = [[x, y, z], [x, y + high * 0.45, z], [x + lean, y + high * 0.7, z], [x + lean, y + high, z]] // prettier-ignore
  put.stone.add(pipe(pts, [0.21, 0.19, 0.18, 0.19], { seg: 7, ends: ['open', 'flat'], colour: () => c, cut: () => [0.03, 0.025, 0.02] }))
  const top = y + high
  turned(put.stone, x + lean, z, [[0.17, top - 0.03], [0.25, top - 0.02], [0.25, top + 0.06], [0.15, top + 0.07]], 7, dark(c, 1.1), { foot: true, top: true, surf: 0.3 }) // prettier-ignore
  for (const a of [0, 2.1, 4.2])
    stick(as(put, 'trim', 'iron'), [x + lean + Math.sin(a) * 0.15, top + 0.05, z + Math.cos(a) * 0.15], [x + lean + Math.sin(a) * 0.15, top + 0.2, z + Math.cos(a) * 0.15], 0.018, IRON, false)
  turned(as(put, 'trim', 'iron'), x + lean, z, [[0.24, top + 0.18], [0, top + 0.34]], 7, look.accent, { foot: true }) // prettier-ignore
}
/** A small mushroom on the ground. */
function sprout(h: House, p: V3, k: number, c: V3) {
  turned(as(h.put, 'trim', 'food'), p[0], p[2], [[0.1 * k, -0.005], [0.07 * k, 0.12 * k], [0.065 * k, 0.24 * k]], 6, [0.8, 0.72, 0.56], { foot: true }) // prettier-ignore
  turned(as(h.put, 'trim', 'food'), p[0], p[2], [[0.06 * k, 0.24 * k], [0.22 * k, 0.2 * k], [0.19 * k, 0.32 * k], [0.1 * k, 0.4 * k], [0, 0.42 * k]], 8, (i) => (i < 1 ? [0.6, 0.5, 0.36] : dark(c, 0.8 + i * 0.07)), { foot: true }) // prettier-ignore
}

export function shroom(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look } = h
  const m = yes(v, 'mirror') ? -1 : 1
  const r = num(v, 'wide') / 2
  const [floors, fh, base] = [Math.min(2, num(v, 'floors')), num(v, 'high'), Math.min(0.2, num(v, 'base'))]
  h.made = { wall: 'bark', roof: 'bark' }
  const sharp = txt(v, 'roof') === 'cone'
  // (a stem is pale, whatever the walls of its village are)
  look.wall = mix(look.wall, [0.86, 0.78, 0.62], 0.62)
  // (and a cap has a colour: a roof of grey slates would make none)
  const bright = (c: V3) => Math.max(...c) - Math.min(...c)
  if (bright(look.roof) < 0.3) look.roof = [look.accent, look.door, look.flower].reduce((a, b) => (bright(b) > bright(a) ? b : a))
  const stem = (o: Partial<Built>) => h.add(volume(h, { n: 12, hw: r, hd: r, base, floors, fh, open: 'all', taper: r * 0.14, ...o }, { kind: 'dome', over: 0, ends: [0, 0] }))
  const b = stem({ door: { ...doorOf(v, 0.88), at: 0, arch: 1, kind: 'planks', w: 0.88, h: 2.05 } })
  // a small one grown out of its side
  const kin = r > 1.75 ? stem({ id: 'kin', x: m * (r + 0.62), z: -r * 0.25, hw: r * 0.62, hd: r * 0.62, floors: 1, less: floors > 1 ? 0 : 0.55, taper: 0.1 }) : null
  raise(h, v)
  // (the stem's own foot is thicker, as a mushroom's is)
  turned(h.put.wall, 0, 0, [[r + 0.02, 0], [r * 1.0, 0.3], [r * 0.95, 0.55]], 12, dark(b.wall, 0.82), { surf: 0.6, spin: 0.5 }) // prettier-ignore
  const R = r * (sharp ? 1.55 : 1.72)
  cap(h, { x: 0, z: 0, r: R, y: b.top + 0.04, high: R * (sharp ? 0.85 : 0.68), sharp }, thrift > 2 ? 8 : 15, d.of('spots'))
  if (kin) cap(h, { x: kin.x, z: kin.z, r: r * 1.02, y: kin.top + 0.03, high: r * (sharp ? 0.8 : 0.6), sharp }, 7, d.of('spots two'))
  if (num(v, 'chimneys') > 0) crookedPipe(h, -m * R * 0.42, b.top + R * 0.4, -R * 0.2, 1.25, -m * 0.16)
  h.threshold(b, false, false)
  // a lantern under the rim, small ones round about
  if (yes(v, 'lamp')) bring(h, [Math.sin(m * 0.5) * R * 0.88, b.top - 0.2, Math.cos(m * 0.5) * R * 0.88], 0, (y) => lantern(y, [0, 0, 0], 1.15), { fine: 0.6 })
  const g = d.of('sprouts')
  const count = Math.round(3 + num(v, 'yard') * 5)
  for (let k = 0; k < count; k++) {
    const a = m * -0.62 + (k % 2 ? 1 : -1) * g.in(0.0, 0.4) + (k > 3 ? Math.PI : 0)
    const q = r + g.in(0.4, 0.95)
    sprout(h, [Math.sin(a) * q, 0, Math.cos(a) * q], g.in(0.7, 1.6), k % 3 ? look.roof : look.accent)
  }
  if (num(v, 'yard') > 0.4) for (const e of [-1, 1]) pot(h, [e * 0.85, 0, r + 0.3], 0.85, e > 0 ? 2 : 0)
  h.yard(b, 0, txt(v, 'climb') as 'none', num(v, 'grown') * 0.7, 130)
  return h
}

export function stump(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  h.wall = h.upper = 'bark'
  const m = yes(v, 'mirror') ? -1 : 1
  const r = num(v, 'wide') / 2
  const [floors, fh, base] = [Math.max(2, Math.min(3, num(v, 'floors'))), num(v, 'high'), Math.min(0.25, num(v, 'base'))]
  const bark = mix(look.wood, [0.2, 0.13, 0.075], 0.55)
  look.wall = bark
  const hat = txt(v, 'roof') === 'cone'
  const b = h.add(volume(h, { n: 12, hw: r, hd: r, base, floors, fh, open: 'all', taper: r * 0.17, door: { ...doorOf(v, 0.9), at: 0, arch: 1, kind: 'planks', w: 0.9, h: 2.05 } }, hat ? { kind: 'cone', slope: d.in(1.25, 1.7), over: 0.5, ends: [0, 0], flare: true } : { kind: 'parapet', parapet: 0.12, over: 0, ends: [0, 0] })) // prettier-ignore
  raise(h, v)
  const g = d.of('roots')
  // the roots, out from the trunk and into the ground; none before the door
  const n = 8
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI * 2 + g.in(-0.12, 0.12)
    const out = r + g.in(0.7, 1.35)
    const e = a + g.in(-0.25, 0.25)
    const p = (t: number, y: number, w: number): V3 => [Math.sin(w) * t, y, Math.cos(w) * t]
    const pts = [p(r * 0.86, g.in(0.95, 1.35), a), p(r + 0.02, 0.6, a), p((r + out) / 2, 0.2, (a + e) / 2), p(out, 0.02, e)]
    put.wall.add(pipe(pts, [0.12, 0.27, 0.2, 0.05], { seg: 6, ends: ['flat', 'flat'], colour: (_, i) => dark(bark, 0.85 + i * 0.06), cut: () => bark }))
  }
  // the grain of the trunk: long ridges between its windows
  for (let k = 0; k < 12; k++) {
    if (b.cuts.some((c) => c.side === k)) continue
    const s = b.sides[k]
    const f = moved(s.f, 0, 0, 0)
    const [y0, y1] = [0.7, b.top - g.in(0.1, 0.9)]
    const back = (y: number) => -b.taper * (y / b.top) - 0.05
    const u = g.in(-0.2, 0.2)
    put.wall.add(pipe([at(f, u, y0, back(y0) - 0.04), at(f, u + 0.05, (y0 + y1) / 2, back((y0 + y1) / 2) + 0.03), at(f, u - 0.03, y1, back(y1) - 0.05)], [0.05, 0.12, 0.05], { seg: 5, ends: ['flat', 'flat'], colour: () => dark(bark, g.in(0.75, 1.1)), cut: () => bark })) // prettier-ignore
  }
  // its branches, each with its leaves; the way they go follows the eye from the door up
  const T = b.hw - b.taper
  const arm = (a: number, y: number, long: number, up: number, thick: number, leaf: number) => {
    const p = (t: number, z: number): V3 => [Math.sin(a) * t, z, Math.cos(a) * t]
    const end = p(T * 0.8 + long, y + up)
    put.wall.add(pipe([p(T * 0.6, y - 0.25), p(T + long * 0.35, y + up * 0.25), end], [thick, thick * 0.72, thick * 0.4], { seg: 6, ends: ['flat', 'flat'], colour: () => bark, cut: () => bark }))
    return { end, leaf, mid: p(T + long * 0.35, y + up * 0.25) }
  }
  const dense = thrift > 1 ? 42 : 62
  const crowns = hat
    ? [arm(m * 1.75, b.top - 1.25, 1.25, 0.75, 0.2, 0.95), arm(-m * 2.3, b.top - 0.75, 1.0, 0.6, 0.17, 0.85)]
    : [arm(m * 1.5, b.top - 0.7, 1.35, 1.0, 0.24, 1.25), arm(-m * 1.4, b.top - 0.35, 1.0, 1.15, 0.21, 1.15), arm(Math.PI, b.top - 0.4, 0.8, 1.2, 0.2, 1.2)]
  bring(h, [0, 0, 0], 0, (y) => {
    for (const { end, leaf } of crowns) {
      leafy(y, [end[0], end[1] + leaf * 0.35, end[2]], leaf, d.of('leaves'), dense)
      leafy(y, [end[0] * 1.12, end[1] + leaf * 0.05, end[2] * 1.12 + 0.45], leaf * 0.62, d.of('more'), dense)
    }
    if (!hat) leafy(y, [0, b.top + 1.5, 0], 1.5, d.of('crown'), dense * 0.8)
    // what hangs from a branch
    if (yes(v, 'lamp')) {
      const q = crowns[0].mid
      tube(y.put.trim, [q, [q[0], q[1] - 0.6, q[2]]], 0.01, ROPE, 4)
      lantern(y, [q[0], q[1] - 0.58, q[2]], 1.2)
    }
  }, { fine: 0.85 }) // prettier-ignore
  if (!hat) {
    // the cut top: a stump of a trunk that goes on up into the leaves
    turned(put.wall, 0, 0, [[T * 0.9, b.top - 0.05], [T * 0.55, b.top + 0.5], [T * 0.3, b.top + 1.4], [0, b.top + 1.7]], 8, (i) => dark(bark, 0.9 + i * 0.05), { surf: 1, foot: true }) // prettier-ignore
  }
  h.threshold(b, false, false)
  if (num(v, 'chimneys') > 0) {
    const [x, z] = [-m * T * 1.0, -T * 0.3]
    put.stone.add(pipe([[x * 0.6, b.top - 1.5, z], [x * 1.28, b.top - 1.35, z], [x * 1.4, b.top - 1.1, z], [x * 1.4, b.top + 0.55, z]], [0.13, 0.13, 0.13, 0.13], { seg: 7, ends: ['flat', 'flat'], colour: () => dark(look.stone, 0.75), cut: () => [0.03, 0.025, 0.02] })) // prettier-ignore
    turned(as(put, 'trim', 'iron'), x * 1.4, z, [[0.22, b.top + 0.6], [0, b.top + 0.8]], 7, IRON, { foot: true }) // prettier-ignore
    for (const a of [0, 2.1, 4.2])
      stick(as(put, 'trim', 'iron'), [x * 1.4 + Math.sin(a) * 0.09, b.top + 0.5, z + Math.cos(a) * 0.09], [x * 1.4 + Math.sin(a) * 0.09, b.top + 0.63, z + Math.cos(a) * 0.09], 0.014, IRON, false)
  }
  const much = num(v, 'yard')
  // shelves of fungus on the bark, sprouts between the roots
  for (let k = 0; k < Math.round(2 + much * 4); k++) {
    const a = m * -1.15 + k * 0.2
    const y = 0.95 + k * 0.34
    const q = (r - (b.taper * y) / b.top) * 0.97
    turned(as(put, 'trim', 'food'), Math.sin(a) * q, Math.cos(a) * q, [[0, y - 0.05], [0.23 - k * 0.015, y], [0.2 - k * 0.015, y + 0.05], [0, y + 0.08]], 8, (i) => mix([0.75, 0.6, 0.4], look.accent, i > 1 ? 0.5 : 0)) // prettier-ignore
  }
  for (let k = 0; k < Math.round(much * 5); k++)
    sprout(h, [Math.sin(m * 0.85 + k * 0.13) * (r + 0.55 + (k % 2) * 0.3), 0, Math.cos(m * 0.85 + k * 0.13) * (r + 0.55 + (k % 2) * 0.3)], g.in(0.6, 1.2), look.accent)
  h.yard(b, 0, txt(v, 'climb') as 'none', num(v, 'grown'), 120)
  return h
}

/** Round huts of clay under straw, or tents of felt with a ring of light at their tops. */
export function hut(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const m = yes(v, 'mirror') ? -1 : 1
  const r = num(v, 'wide') / 2
  const felt = txt(v, 'roof') !== 'cone'
  if (felt) h.made = { wall: 'cloth' }
  const n = 14
  const base = felt ? 0.08 : Math.min(0.25, num(v, 'base'))
  const fh = felt ? 1.75 : Math.min(2.45, num(v, 'high'))
  const door = { ...doorOf(v, 0.9), at: 0, kind: 'planks' as const, w: 0.92, h: felt ? 1.55 : 1.9, arch: felt ? 0 : num(v, 'doorArch') }
  const slope = d.in(0.85, 1.15)
  const one = (o: Partial<Built>) => h.add(volume(h, { n, hw: r, hd: r, base, fh, open: felt ? 'none' : 'all', ...o }, felt ? { kind: 'dome', over: 0, ends: [0, 0] } : { kind: 'cone', slope, over: 0.62, ends: [0, 0] })) // prettier-ignore
  const b = one({ door })
  const kin = !felt && num(v, 'wide') > 4.3 ? one({ id: 'kin', x: m * (r * 1.62), z: -r * 0.55, hw: r * 0.66, hd: r * 0.66, less: 0.3 }) : null
  raise(h, v)
  h.threshold(b, false, false)
  const [one2, two] = [look.accent, mix(look.trim, WHITE, 0.2)]
  for (const q of kin ? [b, kin] : [b]) {
    // a painted band: points up and points down between two lines
    const [y0, y1] = felt ? [q.top - 0.52, q.top - 0.14] : [q.base + 0.3, q.base + 0.66]
    q.sides.forEach((s, k) => {
      if (q.cuts.some((c) => c.side === k && c.o.v0 < y1 + 0.1 && c.o.v1 > y0 - 0.1)) return
      if (h.covered(q, s, -0.1, 0.1, y0, y1)) return
      const e = s.half + 0.004
      for (const [a, z] of [
        [y0 - 0.07, y0],
        [y1, y1 + 0.07],
      ])
        bar(put.trim, s.f, -e, e, a, z, -0.03, 0.022, one2, 'k')
      for (const u of [-0.5, 0.5]) plate(put.trim, s.f, [[(u - 0.42) * s.half, y0 + 0.03], [(u + 0.42) * s.half, y0 + 0.03], [u * s.half, y1 - 0.03]], -0.03, 0.016, k % 2 ? two : look.flower, 'k') // prettier-ignore
    })
    if (felt) continue
    // the straw is tied at its top
    const t = q.shape.top + q.shape.spec.thick
    turned(put.roof, q.x, q.z, [[0.3, t - 0.28], [0.17, t - 0.02], [0.2, t + 0.05], [0.15, t + 0.12], [0.24, t + 0.36], [0, t + 0.42]], 8, (i) => dark(mix(look.roof, STRAW, 0.3), i === 2 ? 0.45 : 0.9 + i * 0.05), { foot: true, surf: 1 }) // prettier-ignore
    // the ends of its rafters all round, under the edge
    if (thrift < 3) for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      const R = q.hw + 0.42
      const y = q.top - 0.42 * slope - 0.03
      logBetween(as(put, 'trim', 'wood'), [q.x + Math.sin(a) * (q.hw - 0.12), y + (0.54 * slope), q.z + Math.cos(a) * (q.hw - 0.12)], [q.x + Math.sin(a) * R, y, q.z + Math.cos(a) * R], 0.045, look.wood, mix(look.wood, WHITE, 0.3), 5, 'a') // prettier-ignore
    } // prettier-ignore
  }
  if (felt) {
    // the felt roof: a low dome drawn over poles, its ropes, its ring of light
    const y = b.top
    const R = r + 0.1
    const c = mix(look.wall, [0.86, 0.8, 0.68], 0.5)
    const p: P2[] = [[R * 0.6, y - 0.03], [R, y - 0.14], [R + 0.015, y + 0.02], [R * 0.86, y + 0.42], [R * 0.6, y + 0.84], [R * 0.32, y + 1.12], [0.42, y + 1.24]] // prettier-ignore
    turned(put.wall, 0, 0, p, n, (i) => dark(c, i < 2 ? 0.7 : 0.92 + i * 0.02), { foot: true, top: true, surf: 0.8, spin: 0.5 })
    turned(put.trim, 0, 0, [[0.4, y + 1.2], [0.47, y + 1.22], [0.47, y + 1.33], [0.38, y + 1.35]], 10, look.door, { foot: true, top: true }) // prettier-ignore
    turned(put.glass, 0, 0, [[0.36, y + 1.33], [0.24, y + 1.47], [0, y + 1.53]], 10, [0.6, 0.42, 0.18], { foot: true }) // prettier-ignore
    for (let k = 0; k < 4; k++)
      stick(put.trim, [Math.sin(k * 0.785) * 0.37, y + 1.35, Math.cos(k * 0.785) * 0.37], [-Math.sin(k * 0.785) * 0.37, y + 1.35, -Math.cos(k * 0.785) * 0.37], 0.02, look.door)
    const at2 = (t: number, a: number, up = 0.014): V3 => {
      const i = Math.min(p.length - 2, 2 + Math.floor(t * 4))
      const f = t * 4 - (i - 2)
      const rr = p[i][0] + (p[i + 1][0] - p[i][0]) * f
      return [Math.sin(a) * (rr + up), p[i][1] + (p[i + 1][1] - p[i][1]) * f + up, Math.cos(a) * (rr + up)]
    }
    for (let k = 0; k < n; k += 2) {
      const a = ((k + 0.5) / n) * Math.PI * 2
      const l = [0, 0.25, 0.5, 0.75, 1].map((t) => at2(t, a))
      for (let i = 0; i < 4; i++) stick(as(put, 'trim', 'cloth'), l[i], l[i + 1], 0.018, look.accent)
    }
    // an awning over its door on two poles
    const s = b.sides[0].f
    for (const e of [-1, 1]) {
      stick(as(put, 'trim', 'wood'), at(s, e * 0.8, 0, 0.95), at(s, e * 0.8, 1.88, 0.95), 0.035, look.wood)
      turned(put.trim, at(s, e * 0.8, 0, 0.95)[0], at(s, e * 0.8, 0, 0.95)[2], [[0.05, 1.86], [0, 1.99]], 6, look.accent, { foot: true }) // prettier-ignore
    }
    const flap = as(put, 'leaf', 'cloth')
    const pts: V3[] = [at(s, -0.86, 1.82, 1), at(s, 0.86, 1.82, 1), at(s, 0.8, y + 0.2, -0.03), at(s, -0.8, y + 0.2, -0.03)]
    const i = pts.map((q) => flap.vertex(...q, look.accent, 0))
    flap.tri(i[0], i[1], i[2])
    flap.tri(i[0], i[2], i[3])
    for (let k = 0; k < 7; k++) {
      const [a, z] = [-0.86 + k * 0.2457, -0.86 + (k + 1) * 0.2457]
      face(flap, [at(s, a, 1.82, 1), at(s, (a + z) / 2, 1.64, 1.01), at(s, z, 1.82, 1)], k % 2 ? two : look.accent, 0)
    }
    if (yes(v, 'lamp')) bring(h, at(s, m * 0.8, 1.8, 0.95), 0, (yy) => lantern(yy, [0, 0, 0], 1), { fine: 0.5 })
  } else if (yes(v, 'lamp')) bring(h, at(b.sides[1].f, 0.1, b.top - 0.32, 0.36), 0, (yy) => lantern(yy, [0, 0, 0], 1), { fine: 0.5 })
  // jars at the door
  const much = num(v, 'yard')
  const f = b.sides[0].f
  for (const [u, k] of [[-m * 0.95, 1], [-m * 1.3, 0.7], [m * 1.05, 0.85]].slice(0, Math.round(much * 3.4))) jar(h, at(f, u, 0, 0.3 - Math.abs(u) * 0.12), k, d.pick([look.accent, look.door, [0.5, 0.24, 0.12] as V3])) // prettier-ignore
  h.yard(b, 0, txt(v, 'climb') as 'none', num(v, 'grown') * 0.7, 110)
  return h
}
function jar(h: House, p: V3, k: number, c: V3) {
  turned(as(h.put, 'trim', 'clay'), p[0], p[2], [[0.12 * k, 0], [0.24 * k, 0.22 * k], [0.25 * k, 0.36 * k], [0.13 * k, 0.56 * k], [0.12 * k, 0.62 * k], [0.17 * k, 0.68 * k], [0.1 * k, 0.66 * k]], 9, (i) => (i === 6 ? [0.05, 0.035, 0.025] : i === 2 ? mix(c, WHITE, 0.4) : dark(c, 0.85 + i * 0.04)), { foot: true, top: true }) // prettier-ignore
}

/** A house that is all roof: two slopes down to the ground, its front of glass. */
export function aframe(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const m = yes(v, 'mirror') ? -1 : 1
  const [hw, hd] = [num(v, 'wide') / 2, num(v, 'deep') / 2]
  const base = 0.42
  const low = 0.4
  const slope = d.in(1.55, 1.95)
  const cover = h.cover === 'thatch' || h.cover === 'turf' ? 'shake' : h.cover
  const b = h.add(volume(h, { hw, hd, base, fh: low }, { turn: 1, slope, over: 0.42, ends: [0.75, 0.75], cover, thick: 0.14 }))
  raise(h, v)
  const top = b.top
  const rise = b.shape.top - top
  // how wide the front is, at a height, inside the roof
  const wide = (y: number) => (1 - (y - top) / rise) * hw - 0.16
  const s = put.trim
  const c = look.trim
  for (const w of [0, 2]) {
    const f = b.sides[w].f
    const front = w === 0
    const floor = base
    const y1 = floor + 2.3
    // the ground floor: a door in the middle, glass at both sides up to the roof
    const dw = front ? 0.52 : 0
    if (front) {
      const o = { u0: -0.46, u1: 0.46, v0: floor, v1: floor + 2.06, arch: 0 }
      plate(s, f, outline(o), 0, 0.05, dark(look.door, 0.95), 'k')
      const g = { ...o, u0: -0.32, u1: 0.32, v0: floor + 0.95, v1: o.v1 - 0.14 }
      ring(s, f, outline(g, 0.045), outline(g), 0.05, 0.08, dark(look.door, 1.12))
      pane(h, f, outline(g), 0.062, 1.3)
      bar(s, f, -0.32, 0.32, floor + 0.14, floor + 0.8, 0.05, 0.072, dark(look.door, 1.12), 'k')
      bar(s, f, 0.36, 0.41, floor + 0.98, floor + 1.14, 0.05, 0.12, [0.45, 0.32, 0.12], 'k')
      ring(s, f, outline(o, 0.1, 0), outline(o), 0, 0.09, c)
    }
    for (const e of front ? [-1, 1] : [0]) {
      const [p, q] = [floor + (front ? 0.12 : 0.75), y1 - 0.18]
      const a = front ? dw + 0.1 : -Math.min(0.9, wide(q))
      let quad: P2[] = front ? [[a, p], [wide(p) - 0.1, p], [Math.max(a + 0.05, wide(q) - 0.1), q], [a, q]] : [[a, p], [-a, p], [-a, q], [a, q]] // prettier-ignore
      if (e < 0) quad = quad.map(([u, y]): P2 => [-u, y]).reverse()
      if (Math.abs(quad[1][0] - quad[0][0]) < 0.25) continue
      glazed(h, f, quad, c)
    }
    // a floor beam across, then the upper glass up to the ridge
    bar(as(put, 'trim', 'wood'), f, -wide(y1) - 0.14, wide(y1) + 0.14, y1 - 0.08, y1 + 0.08, 0, 0.1, look.wood, 'k')
    const p = y1 + (front ? 0.2 : 0.35)
    const peak = b.shape.top - 0.42
    if (peak - p > 0.7) {
      const half = wide(p) - 0.12
      const q = peak
      const o = Math.max(0.06, wide(q) - 0.12)
      glazed(h, f, [[-half, p], [-0.015, p], [-0.015, q], [-o, q]], c) // prettier-ignore
      glazed(h, f, [[0.015, p], [half, p], [o, q], [0.015, q]], c) // prettier-ignore
      bar(s, f, -0.05, 0.05, p, q, 0, 0.09, c, 'k')
    }
    if (front && d.of('up').yes(0.6) && wide(y1) > 0.75) {
      // a narrow balcony under the upper glass
      const w2 = Math.min(1.25, wide(y1) - 0.05)
      bar(as(put, 'trim', 'wood'), f, -w2, w2, y1 - 0.02, y1 + 0.08, 0.05, 0.72, look.wood)
      for (const u of [-w2 + 0.2, w2 - 0.2]) stick(as(put, 'trim', 'wood'), at(f, u, y1 - 0.5, 0.02), at(f, u, y1, 0.5), 0.04, look.wood)
      const k = txt(v, 'rail') as RailLook
      for (const u of [-w2 + 0.04, w2 - 0.04]) rail(s, at(f, u, y1 + 0.07, 0), at(f, u, y1 + 0.07, 0.68), 0.78, k, c)
      rail(s, at(f, -w2 + 0.04, y1 + 0.07, 0.68), at(f, w2 - 0.04, y1 + 0.07, 0.68), 0.78, k, c)
      if (yes(v, 'boxes')) flowerBox(h, { ...f, o: at(f, 0, 0, 0.68) }, 0, w2 * 0.7, y1 + 0.86, 0, true)
    }
  }
  // the deck before it, with its rail, its steps and two chairs' worth of room
  const f = b.sides[0].f
  const [dz, D] = [hw + 0.2, 1.75]
  bar(as(put, 'trim', 'wood'), f, -dz, dz, base - 0.09, base - 0.005, 0, D, mix(look.wood, c, 0.15))
  bar(put.stone, f, -dz + 0.12, dz - 0.12, 0, base - 0.08, 0, D - 0.12, dark(look.stone, 0.85), 'b', 0.8)
  const kind = txt(v, 'rail') as RailLook
  const y0 = base - 0.015
  for (const [a, z] of [
    [-dz + 0.06, -0.72],
    [0.72, dz - 0.06],
  ]) {
    rail(s, at(f, a, y0, D - 0.07), at(f, z, y0, D - 0.07), 0.8, kind, c)
    for (const u of [a, z]) bar(s, f, u - 0.05, u + 0.05, y0, y0 + 0.92, D - 0.12, D - 0.02, c, 'b')
  }
  const out = steps(as(put, 'trim', 'wood'), f, 0, 0.62, base, D, look.wood, 0, 0.0)
  h.marks.push({ kind: 'door', at: at(f, 0, 0, out + 0.35), turn: 0, room: [0.5, 0.4], leaf: { deep: out + 0.35, sill: base, high: 1.95 } })
  h.marks.push({ kind: 'sit', at: at(f, m * (dz - 0.75), base + 0.42, 0.75), turn: 0 })
  chair(h, moved(f, m * (dz - 0.75), base - 0.005, 0.75), look.accent)
  if (hw > 2.4) chair(h, moved(f, m * (dz - 1.55), base - 0.005, 0.8), look.accent)
  if (yes(v, 'lamp')) {
    stick(as(put, 'trim', 'iron'), at(f, 0, b.shape.top + 0.06, 0.62), at(f, 0, b.shape.top - 0.36, 0.62), 0.012, IRON)
    bring(h, at(f, 0, b.shape.top - 0.34, 0.62), 0, (yy) => lantern(yy, [0, 0, 0], 1.25), { fine: 0.6 })
  }
  if (num(v, 'chimneys') > 0) h.chimney(b, -0.45, 0.27, 1)
  // two skylights on the side one sees
  const g = m > 0 ? 1 : -1
  const [lx, ly] = [hw / Math.hypot(hw, rise), rise / Math.hypot(hw, rise)]
  const lift = 0.14 * lx + 0.06
  for (const z of [-hd * 0.45, hd * 0.35]) {
    const q = (t: number, w: number, k: number): V3 => [g * (hw * (1 - t) + ly * (lift + k)), top + rise * t + lx * (lift + k), z + w * g * -1]
    const [a, e] = [0.42, 0.42 + 0.95 / Math.hypot(hw, rise)]
    const box = (w: number, t0: number, t1: number, k0: number, k1: number, col: V3, part = s) => {
      const P = [q(t0, -w, k1), q(t0, w, k1), q(t1, w, k1), q(t1, -w, k1)]
      const B = [q(t0, -w, k0), q(t0, w, k0), q(t1, w, k0), q(t1, -w, k0)]
      face(part, P, col, 0)
      if (part === s) for (let i = 0; i < 4; i++) face(part, [B[i], B[(i + 1) % 4], P[(i + 1) % 4], P[i]], dark(col, 0.85), 0)
    }
    box(0.5, a - 0.015, e + 0.015, -0.16, 0.05, c)
    box(0.42, a, e, 0, 0.052, [0.2, 0.17, 0.1], put.glass)
  }
  h.yard(b, 0, 'none', 0, 0)
  return h
}
/** Panes in a frame of any four corners, on a wall. */
function glazed(h: House, f: Frame, q: P2[], c: V3) {
  const m: P2 = [q.reduce((s, p) => s + p[0], 0) / 4, q.reduce((s, p) => s + p[1], 0) / 4]
  const inn = q.map(([u, v]): P2 => {
    const l = Math.hypot(u - m[0], v - m[1]) || 1
    const k = Math.min(0.45, 0.095 / l)
    return [u + (m[0] - u) * k, v + (m[1] - v) * k]
  })
  ring(h.put.trim, f, q, inn, 0, 0.07, c)
  pane(h, f, inn, 0.03, 1.25)
  // (a bar across, from edge to edge at its height)
  const x = (p: P2, r: P2) => p[0] + ((r[0] - p[0]) * (m[1] - p[1])) / (r[1] - p[1] || 1)
  if (h.rich > 0) bar(h.put.trim, f, x(inn[0], inn[3]) - 0.02, x(inn[1], inn[2]) + 0.02, m[1] - 0.02, m[1] + 0.02, 0, 0.055, c, 'k')
}
/** A low chair of slats, its back leaning. */
function chair(h: House, f: Frame, c: V3) {
  const s = h.put.trim
  for (const m of [-1, 1]) {
    bar(s, f, m * 0.29 - 0.03, m * 0.29 + 0.03, -0.0, 0.54, 0.24, 0.3, dark(c, 0.8), 'b')
    bar(s, f, m * 0.33 - 0.05, m * 0.33 + 0.05, 0.53, 0.57, -0.3, 0.36, c)
    stick(s, at(f, m * 0.27, 0.0, -0.32), at(f, m * 0.27, 0.4, 0.2), 0.03, dark(c, 0.8))
  }
  for (let k = 0; k < 4; k++) stick(s, at(f, -0.28, 0.36 - k * 0.035, 0.22 - k * 0.14), at(f, 0.28, 0.36 - k * 0.035, 0.22 - k * 0.14), 0.035, dark(c, k % 2 ? 0.92 : 1))
  for (let k = 0; k < 4; k++) stick(s, at(f, -0.2 + k * 0.133, 0.22, -0.24), at(f, -0.23 + k * 0.153, 1.0 - Math.abs(k - 1.5) * 0.06, -0.5), 0.036, dark(c, k % 2 ? 0.92 : 1))
  stick(s, at(f, -0.3, 0.55, -0.33), at(f, 0.3, 0.55, -0.33), 0.028, dark(c, 0.8))
  h.solids.push({ at: at(f, 0, 0.45, 0), half: [0.38, 0.45, 0.42] })
}

/** A house on a boat. */
export function float(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const m = yes(v, 'mirror') ? -1 : 1
  const [hw, hd] = [num(v, 'wide') / 2, num(v, 'deep') / 2]
  const deck = 0.72
  const fh = num(v, 'high') * 0.86
  const up = num(v, 'floors') > 1
  const kind = txt(v, 'roof')
  const flat = ['flat', 'dome', 'cone', 'steps', 'mansard'].includes(kind) || up
  const roof: RoofLook = flat
    ? { kind: 'flat', over: 0.16, ends: [0.16, 0.16], cover: 'boards', thick: 0.1 }
    : { kind: kind === 'shed' ? 'shed' : 'gable', slope: kind === 'shed' ? 0.16 : 0.42, over: 0.24, ends: [0.24, 0.24], turn: 0 }
  const cx = -m * 0.25
  const b = h.add(volume(h, { x: cx, hw, hd, foot: deck - 0.02, base: deck + 0.03, fh, open: 'all', door: { ...doorOf(v), at: m * 0.55, kind: 'glass', w: 0.86, h: 1.9 } }, roof))
  const over = up ? h.add(volume(h, { id: 'up', x: cx - m * hw * 0.38, z: -0.05, hw: hw * 0.5, hd: hd * 0.8, foot: b.top + 0.08, base: b.top + 0.12, fh: fh * 0.92, open: 'all', wall: look.upper }, { ...roof, kind: 'shed', slope: 0.14, over: 0.25, ends: [0.2, 0.2], turn: m > 0 ? 3 : 1, thick: 0.09 })) : null // prettier-ignore
  raise(h, v)
  // the hull: its sides swell and come together at the bow, more gently at the stern
  const L = hw + 1.55
  const B = hd + 0.52
  const n = thrift > 1 ? 10 : 14
  const c = Math.min(...look.accent) > 0.3 ? dark(look.door, 0.8) : look.accent
  const white = mix(look.trim, WHITE, 0.3)
  type Row = [number, number, V3]
  const rows = (t: number): Row[] => {
    // (t −1 the stern … 1 the bow)
    const k = t > 0.35 ? Math.sqrt(Math.max(0, 1 - ((t - 0.35) / 0.65) ** 2.2)) : t < -0.7 ? 1 - ((-0.7 - t) / 0.3) ** 2 * 0.22 : 1
    const lip = 0.03 * Math.min(1, k * 4)
    const lift = t > 0.2 ? ((t - 0.2) / 0.8) ** 2 * 0.42 : 0
    return [[B * 0.86 * k, 0, dark(c, 0.55)], [B * 0.95 * k, 0.3, dark(c, 0.95)], [B * k, deck - 0.02 + lift * 0.8, c], [B * k + lip, deck + lift, white], [B * k + lip, deck + 0.16 + lift, white]] // prettier-ignore
  }
  const X = (t: number, y: number) => cx + m * (t * L + (t > 0.5 ? ((t - 0.5) * y) / 1.4 : 0))
  const ts = Array.from({ length: n + 1 }, (_, k) => -1 + (2 * k) / n)
  const list = ts.map(rows)
  const quad = (p: V3[], col: V3[]) => {
    const i = p.map((q, k) => put.trim.vertex(...q, col[k], 0))
    put.trim.tri(i[0], i[1], i[2])
    put.trim.tri(i[0], i[2], i[3])
  }
  for (let k = 0; k < n; k++)
    for (const e of [-1, 1]) {
      const P = (j: number, r: number): V3 => [X(ts[k + j], list[k + j][r][1]), list[k + j][r][1], e * Math.max(0.0, list[k + j][r][0])]
      const same = e * m > 0
      for (let r = 0; r < 4; r++) {
        const p = [P(0, r), P(1, r), P(1, r + 1), P(0, r + 1)]
        const col = [list[k][r][2], list[k][r][2], list[k][r + 1][2], list[k][r + 1][2]]
        quad(same ? p : [...p].reverse(), same ? col : [...col].reverse())
      }
      // the rim's top and its inner side, then the deck
      const inn = (j: number, y: number): V3 => [X(ts[k + j], list[k + j][4][1]) - (k + j === n ? m * 0.12 : 0) + (k + j === 0 ? m * 0.1 : 0), y, e * Math.max(0, list[k + j][4][0] - 0.1)]
      const t = [P(0, 4), P(1, 4), inn(1, list[k + 1][4][1]), inn(0, list[k][4][1])]
      quad(same ? t : [...t].reverse(), [white, white, white, white])
      const dk = (j: number) => deck + 0.01 + Math.max(0, list[k + j][4][1] - deck - 0.16) * 0.9
      const w = [inn(0, list[k][4][1]), inn(1, list[k + 1][4][1]), inn(1, dk(1)), inn(0, dk(0))]
      quad(same ? w : [...w].reverse(), [white, white, dark(white, 0.8), dark(white, 0.8)])
      const mid = (j: number): V3 => [inn(j, 0)[0], dk(j), 0]
      const q = [inn(0, dk(0)), inn(1, dk(1)), mid(1), mid(0)]
      const wood = dark(mix(look.wood, [0.6, 0.42, 0.24], 0.35), k % 2 ? 1 : 0.9)
      quad(same ? q : [...q].reverse(), [wood, wood, wood, wood])
    }
  // the stern's own wall
  const z = list[0]
  for (let r = 0; r < 4; r++) {
    const p = (j: number, e: number): V3 => [X(-1, z[r + j][1]), z[r + j][1], e * z[r + j][0]]
    for (const e of [-1, 1]) {
      const w = [p(0, e), p(0, 0), p(1, 0), p(1, e)]
      quad(m * e < 0 ? w : [...w].reverse(), [z[r][2], z[r][2], z[r + 1][2], z[r + 1][2]])
    }
  }
  {
    const inn = (e: number, y: number): V3 => [X(-1, z[4][1]) + m * 0.1, y, e * (z[4][0] - 0.1)]
    const out = (e: number): V3 => [X(-1, z[4][1]), z[4][1], e * z[4][0]]
    for (const e of [-1, 1]) {
      const t = [out(e), out(0), inn(0, z[4][1]), inn(e, z[4][1])]
      quad(m * e < 0 ? t : [...t].reverse(), [white, white, white, white])
    }
    // (in two halves: the deck's middle line ends here)
    for (const e of [-1, 1]) {
      const w = [inn(e, z[4][1]), inn(0, z[4][1]), inn(0, deck + 0.01), inn(e, deck + 0.01)]
      quad(m * e < 0 ? w : [...w].reverse(), [white, white, dark(white, 0.8), dark(white, 0.8)])
    }
    // (its bottom, at the water)
    for (let k = 0; k < n; k++) {
      const P = (j: number, e: number): V3 => [X(ts[k + j], 0), 0, e * list[k + j][0][0]]
      for (const e of [-1, 1]) {
        const q = [P(0, e), P(1, e), P(1, 0), P(0, 0)]
        quad(m * e < 0 ? q : [...q].reverse(), [dark(c, 0.4), dark(c, 0.4), dark(c, 0.4), dark(c, 0.4)])
      }
    }
  }
  h.solids.push({ at: [cx, deck / 2, 0], half: [L, deck / 2, B] })
  // rails round the open bow and stern, a plank to the bank
  const k = txt(v, 'rail') as RailLook
  const f = b.sides[0].f
  const door = b.cuts.find((q) => q.o.kind === 'door')!
  const du = b.x + (door.o.u0 + door.o.u1) / 2
  const edge = (x: number) => {
    const t = Math.max(-1, Math.min(1, (m * (x - cx)) / L))
    const w = rows(t)
    return { z: w[4][0] - 0.06, y: w[4][1] - 0.02 }
  }
  const bow = cx + m * (hw + 0.15)
  for (const e of [-1, 1]) {
    let last: V3 | null = null
    for (const x of [bow, cx + m * (L * 0.88), cx + m * (L * 0.985)]) {
      const q = edge(x)
      const p: V3 = [x, q.y, e * q.z]
      stick(put.trim, [p[0], p[1] - 0.05, p[2]], [p[0], p[1] + 0.72, p[2]], 0.026, white)
      if (last) rail(put.trim, last, p, 0.7, k === 'cross' ? 'bars' : k, white, 0.026)
      last = p
    }
  }
  const g = moved(f, du - b.x, 0, 0)
  const run = B - hd
  const far = run + 1.75
  plate(as(put, 'trim', 'wood'), { ...g, o: at(g, 0, 0, 0), u: g.n, n: [-g.u[0], 0, -g.u[2]] }, [[run - 0.25, deck + 0.17], [far, 0], [far + 0.05, 0.06], [run - 0.2, deck + 0.24]], -0.42, 0.42, look.wood) // prettier-ignore
  for (let i = 1; i < 6; i++) {
    const t = i / 6
    const [a, y] = [run - 0.2 + (far - run + 0.2) * t, (deck + 0.24) * (1 - t) + 0.05 * t]
    bar(as(put, 'trim', 'wood'), g, -0.36, 0.36, y - 0.02, y + 0.03, a - 0.03, a + 0.03, dark(look.wood, 0.75))
  }
  h.marks.push({ kind: 'door', at: at(g, 0, 0, far + 0.35), turn: 0, room: [0.4, 0.4] })
  // two posts on the bank side, ropes to them; a ring to throw; tyres at her side
  for (const e of [-1, 1]) {
    const x = cx + e * (L - 0.55)
    const q = edge(x)
    const p: V3 = [x + e * 0.25, 0, B + 0.75]
    logBetween(as(put, 'trim', 'wood'), [p[0], -0.015, p[2]], [p[0], 0.85, p[2]], 0.085, dark(look.wood, 0.7), mix(look.wood, WHITE, 0.3), 7, 'a')
    as(put, 'trim', 'rope').add(pipe([[x, q.y + 0.0, q.z], [(x + p[0]) / 2, (q.y + 0.62) / 2 - 0.12, (q.z + p[2]) / 2], [p[0], 0.62, p[2]]], [0.018, 0.018, 0.018], { seg: 4, ends: ['flat', 'flat'], colour: () => ROPE, cut: () => ROPE })) // prettier-ignore
    hoop(as(put, 'trim', 'rope'), [p[0], 0.62, p[2]], 0.1, 0.022, ROPE, [0, 1, 0], 7)
  }
  const skin = 0.05
  const clear = (u: number) => !b.cuts.some((q) => q.side === 0 && q.o.u1 > u - 0.36 && q.o.u0 < u + 0.36)
  const free = [-hw + 0.4, hw - 0.4, 0, hw * 0.4, -hw * 0.4].find((u) => clear(u))
  if (free !== undefined) {
    const p = at(f, free, deck + fh * 0.52, skin)
    hoop(put.trim, p, 0.24, 0.065, [0.62, 0.08, 0.04], f.n, 12, 6)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.78
      const q = at(f, free + Math.cos(a) * 0.24, p[1] + Math.sin(a) * 0.24, skin)
      turned(put.trim, q[0], q[2], [[0.075, q[1] - 0.06], [0.075, q[1] + 0.06]], 5, white, { top: true, foot: true }) // prettier-ignore
    }
  }
  // a stove pipe, green things on the roof
  const px = cx + m * hw * (over ? 0.5 : 0.35)
  const py = Math.max(0, b.shape.high(px, -hd * 0.3))
  logBetween(as(put, 'trim', 'iron'), [px, py - 0.1, -hd * 0.3], [px, py + 0.95, -hd * 0.3], 0.08, IRON, IRON, 7, 'a')
  turned(as(put, 'trim', 'iron'), px, -hd * 0.3, [[0.17, py + 1.02], [0, py + 1.16]], 7, IRON, { foot: true }) // prettier-ignore
  for (const a of [0, 2.1, 4.2])
    stick(as(put, 'trim', 'iron'), [px + Math.sin(a) * 0.05, py + 0.9, -hd * 0.3 + Math.cos(a) * 0.05], [px + Math.sin(a) * 0.05, py + 1.06, -hd * 0.3 + Math.cos(a) * 0.05], 0.012, IRON, false)
  if (flat && num(v, 'yard') > 0.2) for (const e of over ? [0.82] : [-0.7, 0.75]) pot(h, [cx + m * hw * e, b.top + 0.095, hd * 0.55], 0.75, e > 0 ? 0 : 3)
  if (yes(v, 'lamp')) h.marks.push({ kind: 'light', at: at(f, door.o.u1 + 0.25, deck + 1.6, 0.2) })
  return h
}

/** A tank on legs. */
export function wtower(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const m = yes(v, 'mirror') ? -1 : 1
  const r = num(v, 'wide') / 2
  const H = 1.5 + num(v, 'floors') * 1.05
  const tall = r * d.in(1.35, 1.7)
  const n = 14
  const steel = h.cover === 'metal' && ['plaster', 'siding'].includes(h.wall)
  if (!steel) h.wall = h.upper = 'boards'
  else {
    h.wall = h.upper = 'plaster'
    h.made = { wall: 'iron' }
  }
  const b = h.add(volume(h, { n, hw: r, hd: r, foot: H, base: H, fh: tall, taper: steel ? 0 : r * 0.05 }, { kind: 'cone', slope: d.in(0.55, 1), over: 0.2, ends: [0, 0] }))
  raise(h, v)
  const s = put.trim
  const wood = look.wood
  const l = as(put, 'trim', steel ? 'iron' : 'wood')
  const leg = steel ? dark(look.trim, 0.9) : wood
  // hoops round it, closer low down where the water presses
  const k = 5
  for (let i = 0; i < k; i++) {
    const y = H + 0.12 + (tall - 0.3) * (i / (k - 1)) ** 1.3
    const q = (r - (b.taper * (y - H)) / tall) * 1.0
    turned(as(put, 'trim', 'iron'), 0, 0, h.far ? [[q + 0.03, y], [q + 0.03, y + 0.07]] : [[q * 0.97, y], [q + 0.03, y], [q + 0.03, y + 0.07], [q * 0.97, y + 0.07]], n, steel ? look.accent : IRON, { spin: 0.5 }) // prettier-ignore
  }
  // the floor it stands on, and its legs, set wider at the ground
  const legs = r > 1.5 ? 6 : 4
  const [top, foot] = [r * 0.82, r * 1.18]
  turned(as(put, 'trim', 'wood'), 0, 0, [[r + 0.12, H - 0.14], [r + 0.12, H + 0.01]], n, dark(wood, 0.95), { foot: true, top: true, spin: 0.5 }) // prettier-ignore
  const P = (i: number, t: number): V3 => {
    const a = ((i + 0.5) / legs) * Math.PI * 2
    const q = foot + (top - foot) * t
    return [Math.sin(a) * q, (H - 0.1) * t, Math.cos(a) * q]
  }
  const tiers = H > 3.4 ? 2 : 1
  for (let i = 0; i < legs; i++) {
    logBetween(l, P(i, 0.03), P(i, 1), 0.105, leg, dark(leg, 0.8), 6, '')
    const p0 = P(i, 0)
    turned(put.stone, p0[0], p0[2], [[0.24, 0], [0.24, 0.12], [0.17, 0.17]], 7, look.stone, { foot: true, top: true, surf: 0.5 }) // prettier-ignore
    for (let t = 0; t < tiers; t++) {
      const [a, z] = [(t + 0.12) / tiers, (t + 0.92) / tiers]
      if (h.thrift < 4) stick(l, P(i, a), P(i + 1, z), 0.035, dark(leg, 0.85))
      stick(l, P(i + 1, a), P(i, z), 0.032, dark(leg, 0.92))
      stick(l, P(i, z), P(i + 1, z), 0.05, dark(leg, 1.05))
    }
  }
  // the pipe down its middle, the spout with its rope, a ladder up its side
  logBetween(as(put, 'trim', 'iron'), [0, -0.01, 0], [0, H - 0.08, 0], 0.11, steel ? look.accent : IRON, IRON, 8)
  const f: Frame = { o: [0, 0, 0], u: [Math.cos(m * 0.5), 0, -Math.sin(m * 0.5)], n: [Math.sin(m * 0.5), 0, Math.cos(m * 0.5)] }
  const lad = r + 0.24
  const y1 = H + tall + 0.12
  for (const e of [-0.2, 0.2]) stick(l, at(f, e, 0, lad), at(f, e, y1, lad), 0.028, leg)
  const rungs = Math.floor(y1 / 0.36)
  for (let i = 1; i < rungs; i++) stick(l, at(f, -0.2, i * 0.36, lad), at(f, 0.2, i * 0.36, lad), 0.018, dark(leg, 1.2), false)
  for (const y of [H + 0.25, H + tall - 0.2]) for (const e of [-0.2, 0.2]) stick(l, at(f, e, y, lad), at(f, e, y, r - 0.12), 0.02, leg)
  const g: Frame = { o: [0, 0, 0], u: [Math.cos(m * -0.75), 0, -Math.sin(m * -0.75)], n: [Math.sin(m * -0.75), 0, Math.cos(m * -0.75)] }
  const y = H + 0.32
  as(put, 'trim', 'iron').add(pipe([at(g, 0, y, r - 0.1), at(g, 0, y, r + 0.35), at(g, 0, y - 0.25, r + 0.8), at(g, 0, y - 0.85, r + 0.98)], [0.09, 0.09, 0.1, 0.12], { seg: 7, ends: ['flat', 'flat'], colour: () => (steel ? look.accent : [0.06, 0.06, 0.065]), cut: () => [0.02, 0.02, 0.02] })) // prettier-ignore
  stick(as(put, 'trim', 'rope'), at(g, 0, y - 0.12, r + 0.6), at(g, 0, H + tall - 0.05, r + 0.05), 0.012, ROPE)
  // the top of its hat, how full it is on its side
  const t = b.shape.top + b.shape.spec.thick
  turned(s, 0, 0, [[0.09, t - 0.12], [0.05, t + 0.08], [0.1, t + 0.17], [0, t + 0.36]], 6, look.accent, { foot: true }) // prettier-ignore
  const w = b.sides[0].f
  bar(s, w, -0.09, 0.09, H + 0.18, H + tall - 0.2, -b.taper - 0.02, 0.03, [0.84, 0.8, 0.7], 'k')
  for (let i = 1; i < 6; i++) bar(s, w, -0.08, i % 2 ? 0 : 0.04, H + 0.18 + ((tall - 0.38) * i) / 6, H + 0.2 + ((tall - 0.38) * i) / 6 + 0.02, 0.02, 0.04, IRON, 'k')
  // a trough under the spout
  const q = at(g, 0, 0, r + 1.0)
  turned(put.stone, q[0], q[2], [[0.5, 0], [0.56, 0.42], [0.47, 0.42], [0.45, 0.32]], 10, look.stone, { foot: true, surf: 0.8 }) // prettier-ignore
  turned(as(put, 'trim', 'none'), q[0], q[2], [[0.47, 0.3], [0.47, 0.345], [0, 0.35]], 10, [0.14, 0.34, 0.4], { foot: true }) // prettier-ignore
  h.marks.push({ kind: 'door', at: at(f, 0, 0, lad + 0.45), turn: m * 0.5, room: [0.4, 0.4] })
  h.solids.push({ at: [0, H / 2, 0], half: [foot * 0.75, H / 2, foot * 0.75] })
  return h
}
