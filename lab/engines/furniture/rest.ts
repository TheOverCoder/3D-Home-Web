import { Shape, type V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import { hex, lit, mixed, type Bench, type Finish } from './bench'
import { board, circle, curve, cutRect, hanging, oval, pillow, pipe, plank, plankAt, post, rail, rod, skin, squared, steps, sweep, thrown, turned } from './form'
import { crestAt, crestBoard, crestXs, legs, marksOf, weave } from './joinery'
import type { Ask, Kind } from './kinds'
import type { Design } from './looks'
import { face, leaf, pot, sprig, thing, vessel } from './small'

// What finishes a room: rugs, curtains, what hangs on its walls, plants, baskets, a piano, a child's things.

type P2 = [number, number]
type Patch = { p: P2[]; c: V3 }

// ───────────────────────────── rugs ─────────────────────────────

/** Pieces of colour laid side by side, one sheet: seen from above (x, z). */
function sheet(list: Patch[], y: number): Shape {
  const s = new Shape()
  for (const { p, c } of list) {
    let area = 0
    p.forEach(([x, z], k) => (area += x * p[(k + 1) % p.length][1] - p[(k + 1) % p.length][0] * z))
    const v = p.map(([x, z]) => s.vertex(x, y, z, c, 0))
    v.forEach((k) => [0, 1, 2].forEach((j) => (s.c2[k * 3 + j] = c[j])))
    for (let k = 1; k + 1 < v.length; k++) {
      if (area > 0) s.i.push(v[0], v[k + 1], v[k])
      else s.i.push(v[0], v[k], v[k + 1])
    }
  }
  return s
}
const box = (x0: number, x1: number, z0: number, z1: number, c: V3): Patch => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], c }) // prettier-ignore
/** A border `w` wide round a rectangle, mitred. */
const round = (hx: number, hz: number, w: number, c: V3): Patch[] => {
  const [a, d] = [hx - w, hz - w]
  return [
    { p: [[-hx, -hz], [hx, -hz], [a, -d], [-a, -d]], c },
    { p: [[hx, -hz], [hx, hz], [a, d], [a, -d]], c },
    { p: [[hx, hz], [-hx, hz], [-a, d], [a, d]], c },
    { p: [[-hx, hz], [-hx, -hz], [-a, -d], [-a, d]], c },
  ] // prettier-ignore
}
/** A lozenge in its box, the corners round it; lozenges in it. */
const lozenge = (cx: number, cz: number, w: number, d: number, out: V3, rings: V3[]): Patch[] => {
  const l: Patch[] = ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as P2[]).map(([s, t]) => ({ p: [[cx + s * w, cz + t * d], [cx + s * w, cz], [cx, cz + t * d]], c: out })) // prettier-ignore
  const at = (k: number): P2[] => [[cx + w * k, cz], [cx, cz + d * k], [cx - w * k, cz], [cx, cz - d * k]] // prettier-ignore
  rings.forEach((c, i) => {
    const [p, q] = [at(1 - i / rings.length), at(1 - (i + 1) / rings.length)]
    if (i === rings.length - 1) l.push({ p, c })
    else for (let k = 0; k < 4; k++) l.push({ p: [p[k], p[(k + 1) % 4], q[(k + 1) % 4], q[k]], c })
  })
  return l
}
type Weave = 'border' | 'stripes' | 'kilim' | 'checks' | 'lozenges' | 'medallion' | 'plain' | 'rings' | 'sun' | 'petals'
const WEAVES: Record<Design['look']['id'], Weave[]> = {
  rustic: ['kilim', 'stripes', 'rings', 'medallion'],
  scandi: ['plain', 'lozenges', 'stripes', 'rings'],
  sixties: ['sun', 'checks', 'rings', 'border'],
  classic: ['medallion', 'medallion', 'border'],
  industrial: ['border', 'kilim', 'plain'],
  mediterranean: ['stripes', 'kilim', 'petals'],
  japanese: ['border', 'plain', 'stripes'],
  cottage: ['rings', 'checks', 'petals', 'stripes'],
  modern: ['plain', 'sun', 'border'],
  royal: ['medallion', 'border', 'petals'],
  play: ['rings', 'checks', 'petals', 'sun'],
  bamboo: ['rings', 'petals', 'lozenges'],
  deco: ['sun', 'border', 'lozenges'],
}
const ROUNDS: Weave[] = ['rings', 'sun', 'petals']
function rug(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('weave')
  const kind = d.pick(WEAVES[D.look.id])
  const t = 0.013
  const p = D.plan
  const base = [p.cloth, p.second, p.accent, p.paint]
  // (a rug lies under all the rest: quieter than the cloths on it)
  const q = (c: string, k = 0.12) => mixed(hex(c), hex('#e9dcc2'), k)
  const [A, B, C] = d.yes(0.7) ? [q(base[0]), q(base[1], 0.05), q(base[2], 0.08)] : [q(base[1], 0.05), q(base[0]), q(base[2], 0.08)]
  const pale = hex('#eee3cc')
  if (ROUNDS.includes(kind)) {
    const long = a.w > a.d * 1.25 && kind === 'rings'
    const [hx, hz] = long ? [a.w / 2, a.d / 2] : [Math.min(a.w, a.d * 1.15) / 2, Math.min(a.w, a.d * 1.15) / 2]
    const n = b.fine ? 32 : 24
    const list: Patch[] = []
    const at = (k: number, f: number): P2 => { const w = (k / n) * Math.PI * 2; return [Math.cos(w) * hx * f, Math.sin(w) * hz * f] } // prettier-ignore
    const ring = (f0: number, f1: number, c: (k: number) => V3) => {
      for (let k = 0; k < n; k++) list.push({ p: f1 < 0.001 ? [at(k, f0), at(k + 1, f0), [0, 0]] : [at(k, f0), at(k + 1, f0), at(k + 1, f1), at(k, f1)], c: c(k) })
    }
    const e = 0.985
    if (kind === 'rings') {
      const m = b.fine ? 6 : 5
      const tones = [A, B, C, pale, A, B]
      for (let i = 0; i < m; i++) ring(e * (1 - i / m), e * (1 - (i + 1) / m), () => tones[i % tones.length])
    } else if (kind === 'sun') {
      ring(e, e * 0.93, () => A)
      ring(e * 0.93, e * 0.42, (k) => (Math.floor(k / 2) % 2 ? A : B))
      ring(e * 0.42, e * 0.36, () => pale)
      ring(e * 0.36, 0, () => C)
    } else {
      // petals: pointed, one in every four steps
      ring(e, e * 0.9, () => A)
      ring(e * 0.9, e * 0.84, () => pale)
      const m = n / 4
      for (let i = 0; i < m; i++) {
        const k = i * 4
        list.push({ p: [at(k + 2, e * 0.84), at(k + 1, e * 0.58), at(k, e * 0.2), at(k + 4, e * 0.2), at(k + 3, e * 0.58)], c: i % 2 ? C : A })
        list.push({ p: [at(k, e * 0.84), at(k + 1, e * 0.84), at(k + 2, e * 0.84), at(k + 1, e * 0.58), at(k, e * 0.2)], c: B })
        list.push({ p: [at(k + 2, e * 0.84), at(k + 3, e * 0.84), at(k + 4, e * 0.84), at(k + 4, e * 0.2), at(k + 3, e * 0.58)], c: B })
      }
      ring(e * 0.2, 0, () => pale)
    }
    b.put(board(oval(hx, hz, n), [[0.004, 0], [0, 0.004], [0, t - 0.004], [hx * (1 - e), t - 0.001]], { soft: true }), { is: 'cloth', c: lit(A, 0.8) }) // prettier-ignore
    b.own(sheet(list, t), 'soft')
    b.solid(-hx, hx, 0, t, -hz, hz)
    return
  }
  const [hx, hz] = [a.w / 2, a.d / 2]
  const list: Patch[] = []
  const e = 0.006
  let [X, Z] = [hx - e, hz - e]
  const edge = (w: number, c: V3) => {
    list.push(...round(X, Z, w, c))
    X -= w
    Z -= w
  }
  if (kind === 'plain') {
    edge(0.05, pale)
    edge(0.025, C)
    list.push(box(-X, X, -Z, Z, A))
  } else if (kind === 'border') {
    edge(0.06, A)
    edge(0.03, pale)
    edge(Math.min(0.1, hz * 0.18), C)
    edge(0.03, pale)
    list.push(box(-X, X, -Z, Z, B))
  } else if (kind === 'stripes' || kind === 'kilim') {
    // bands across it, some of teeth, some of lozenges
    const tones = [A, pale, C, B, A, pale, B]
    let x = -X
    let i = d.pick([0, 1, 2])
    while (x < X - 0.01) {
      const wide = i % 3 === 0 ? 0.24 : i % 3 === 1 ? 0.07 : 0.14
      let w = Math.min(X - x, wide * (kind === 'stripes' ? 0.7 : 1))
      if (X - x - w < 0.05) w = X - x
      const [c, c2] = [tones[i % 7], tones[(i + 2) % 7]]
      const m = Math.max(4, Math.round((2 * Z) / 0.17))
      const h = (2 * Z) / m
      if (kind === 'stripes' || w < 0.1) list.push(box(x, x + w, -Z, Z, c))
      else if (i % 3 === 0) for (let k = 0; k < m; k++) list.push(...lozenge(x + w / 2, -Z + (k + 0.5) * h, w / 2, h / 2, c, [c2, tones[(i + 4) % 7]]))
      else
        for (let k = 0; k < m; k++) {
          const z = -Z + k * h
          list.push({ p: [[x, z], [x, z + h], [x + w, z + h / 2]], c: c2 }, { p: [[x, z], [x + w, z], [x + w, z + h / 2]], c }, { p: [[x, z + h], [x + w, z + h / 2], [x + w, z + h]], c }) // prettier-ignore
        }
      x += w
      i++
    }
  } else if (kind === 'checks' || kind === 'lozenges') {
    edge(0.05, A)
    edge(0.022, pale)
    const s = kind === 'checks' ? 0.2 : 0.3
    const [m, k] = [Math.max(2, Math.round((2 * X) / s)), Math.max(2, Math.round((2 * Z) / s))]
    const [w, h] = [(2 * X) / m, (2 * Z) / k]
    for (let i = 0; i < m; i++)
      for (let j = 0; j < k; j++) {
        if (kind === 'checks') list.push(box(-X + i * w, -X + (i + 1) * w, -Z + j * h, -Z + (j + 1) * h, (i + j) % 2 ? A : (i + j) % 4 ? pale : B))
        else list.push(...lozenge(-X + (i + 0.5) * w, -Z + (j + 0.5) * h, w / 2, h / 2, A, [B, (i + j) % 2 ? C : A]))
      }
  } else {
    // borders in borders, a carved field with a great lozenge in it (a small one has fewer)
    const small = hz < 0.45
    edge(0.035, A)
    const s = 0.075
    const [m, k] = [Math.round((2 * X) / s), Math.round((2 * Z) / s) - 2]
    const w = (2 * X) / m
    const h = (2 * Z - 2 * w) / k
    for (const g of [-1, 1]) for (let i = 0; i < m; i++) list.push(box(-X + i * w, -X + (i + 1) * w, g < 0 ? -Z : Z - w, g < 0 ? -Z + w : Z, i % 2 ? B : C)) // prettier-ignore
    for (const g of [-1, 1]) for (let i = 0; i < k; i++) list.push(box(g < 0 ? -X : X - w, g < 0 ? -X + w : X, -Z + w + i * h, -Z + w + (i + 1) * h, i % 2 ? C : B)) // prettier-ignore
    X -= w
    Z -= w
    edge(0.03, pale)
    if (!small) edge(0.07, C)
    if (!small) edge(0.018, B)
    const side = Math.max(0, X - Z * 1.45)
    if (side > 0.05) for (const g of [-1, 1]) list.push(...lozenge(g * (X - side / 2), 0, side / 2, Z, A, [lit(A, 0.82)]))

    list.push(...lozenge(0, 0, X - (side > 0.05 ? side : 0), Z, lit(A, 0.78), [A, A, pale, C, B, A]))
  }
  b.put(board(squared(hx, hz, 0), [[0.003, 0], [0, 0.004], [0, t - 0.004], [e, t - 0.001]]), { is: 'cloth', c: lit(A, 0.8) }) // prettier-ignore
  b.own(sheet(list, t), 'soft')
  if (['rustic', 'classic', 'royal', 'mediterranean', 'bamboo', 'cottage', 'industrial'].includes(D.look.id)) {
    // its fringe, thread by thread
    const n = Math.round((2 * hz) / (b.fine ? 0.045 : 0.075))
    for (const g of [-1, 1]) {
      const f: Patch[] = Array.from({ length: n }, (_, k) => {
        const [z0, z1] = [-hz + (2 * hz * (k + 0.12)) / n, -hz + (2 * hz * (k + 0.88)) / n]
        return {
          p: [
            [g * (hx - 0.002), z0],
            [g * (hx + 0.055 + 0.012 * d()), (z0 + z1) / 2 + (d() - 0.5) * 0.016],
            [g * (hx - 0.002), z1],
          ],
          c: pale,
        }
      })
      b.own(sheet(f, 0.0016), 'soft')
    }
  }
  b.solid(-hx, hx, 0, t, -hz, hz)
}

// ───────────────────────────── curtains, and what hangs on a wall ─────────────────────────────

function curtains(b: Bench, D: Design, a: Ask) {
  const hx = a.w / 2
  const h = a.h
  const id = D.look.id
  const z = a.d * 0.55
  const box_ = id === 'classic' || id === 'royal' || id === 'deco'
  const f = D.cloth.is === 'leather' ? D.second : id === 'scandi' || id === 'japanese' || b.d.of('pale').yes(0.3) ? D.linen : D.cloth
  const tied = !['japanese', 'modern', 'industrial', 'deco'].includes(id) && b.d.of('tied').yes(0.7)
  const y = h - 0.05
  b.put(rod([-hx, y, z], [hx, y, z], 0.0125, { seg: b.seg(8) }), id === 'scandi' || id === 'rustic' || id === 'cottage' || id === 'bamboo' ? D.wood : D.metal)
  for (const s of [-1, 1]) {
    b.put(turned([[0.0125, -0.01], [0.026, 0.004], [0.028, 0.02], [0.012, 0.042], [0, 0.046]], b.seg(8)), D.metal, { at: [s * hx, y, z], turn: [0, 0, -s * Math.PI * 0.5] }) // prettier-ignore
    b.put(rod([s * (hx - 0.05), y, 0], [s * (hx - 0.05), y, z], 0.0075, { seg: 5 }), D.metal)
    b.put(turned([[0.026, 0], [0.024, 0.006], [0, 0.008]], 8), D.metal, { at: [s * (hx - 0.05), y, 0], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
    if (h < 0.6) continue
    const hw = Math.min(0.24, hx * 0.3)
    const cx = s * (hx - hw - 0.035)
    const waist = 0.52
    const tie = (t: number) => (tied ? 1 - 0.62 * Math.exp(-(((t - waist) / 0.15) ** 2)) - (t > waist ? 0.16 : 0) : 0.92 + 0.12 * t)
    const cloth = hanging(hw, 0, y + 0.012, { folds: b.fine ? 6 : 4, deep: 0.03, rows: tied ? 9 : 4, wide: tie, shift: (t) => (tied ? s * hw * 0.55 * (1 - tie(t)) : 0) })
    b.put(cloth, f, { at: [cx, 0, z], plain: true })
    // a hem of the other colour
    if (tied) {
      const ty = (y + 0.012) * (1 - waist)
      const k = hw * tie(waist)
      b.put(turned([[k * 1.02, -0.028], [k * 1.1, 0], [k * 1.02, 0.028]], 10), D.accent, { at: [cx + s * hw * 0.55 * (1 - tie(waist)), ty, z], turn: [0, 0, s * 0.25], scale: [1, 1, 0.052 / k], plain: true }) // prettier-ignore
    }
  }
  // short, it is one gathered piece along the head of the window
  if (h < 0.6)
    b.put(hanging(hx - 0.02, 0, y + 0.012, { folds: Math.max(5, Math.round(hx * (b.fine ? 14 : 9))), deep: 0.024, rows: 3, wide: (t) => 0.97 + 0.03 * t }), f, { at: [0, 0, z], plain: true })
  else if (box_) {
    // a pelmet over them, cut in the set's line
    const line = D.crest === 'flat' ? 'scallop' : D.crest
    b.put(rail(line === 'step' ? crestXs('step', hx + 0.04) : steps(-hx - 0.04, hx + 0.04, 16), (x) => [h - 0.17 - 0.07 * (1 - crestAt(line === 'crown' ? 'scallop' : line, x / (hx + 0.04))), h, a.d - 0.012, a.d + 0.004], 0.004), f, { plain: true }) // prettier-ignore
    b.put(plank(-hx - 0.055, hx + 0.055, h - 0.014, h + 0.012, 0, a.d + 0.018, 0.005), D.look.id === 'royal' ? D.metal : D.frame)
    for (const s of [-1, 1]) b.put(plankAt(s * (hx + 0.036), h - 0.09, a.d / 2, 0.006, 0.085, a.d / 2, 0.002), f, { plain: true })
  }
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
/** A frame round something flat against a wall: its half sides, its middle's height. Returns the sight's half sides. */
function frame(b: Bench, D: Design, hx: number, hy: number, cy: number, f: Finish, w: number, how: 'oval' | 'arch' | 'square', deep = 0.024): (i: number) => P2[] {
  const arch = (i: number): P2[] => {
    const [x, y] = [hx - i, hy - i]
    const r = x
    const top: P2[] = steps(0, Math.PI, 10).map((t) => [Math.cos(t) * r, -(y - r) - Math.sin(t) * r])
    return [[-x, y], [x, y], ...top] // prettier-ignore
  }
  const out = how === 'oval' ? oval(hx, hy, b.seg(26)) : how === 'arch' ? arch : squared(hx, hy, 0)
  const carved = D.look.cornice > 0.4
  const profile: P2[] = carved
    ? [[0.003, 0], [0, 0.004], [0, deep * 0.6], [w * 0.25, deep], [w * 0.45, deep * 0.8], [w * 0.75, deep * 0.8], [w, deep * 0.5]]
    : [[0.002, 0], [0, 0.004], [0, deep - 0.003], [0.003, deep], [w - 0.002, deep], [w, deep * 0.5]] // prettier-ignore
  b.put(board(out, profile, { edges: carved ? [2, 4] : [3] }).place([0, cy, 0], [Math.PI / 2, 0, 0]), f)
  return (i) => out(w + i)
}
function mirror(b: Bench, D: Design, a: Ask) {
  const id = D.look.id
  const f = id === 'royal' || id === 'deco' || (id === 'classic' && b.d.of('gilt').yes(0.5)) ? D.metal : D.frame
  const crest = D.look.cornice > 0.5 && D.crest !== 'flat' ? 0.09 : 0
  const [hx, hy] = [a.w / 2, (a.h - crest) / 2]
  const sun = (id === 'sixties' || id === 'deco' || id === 'bamboo') && b.d.of('sun').yes(0.6)
  const glass: Finish = { is: 'glass', c: hex('#cfe2e4') }
  if (sun) {
    // rays round a small glass
    const R = Math.min(hx, hy)
    const n = 24
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2
      const l = k % 2 ? R * 0.8 : R
      b.put(
        rod([Math.sin(t) * R * 0.44, R + Math.cos(t) * R * 0.44, 0.008], [Math.sin(t) * l, R + Math.cos(t) * l, 0.008], 0.0058, { seg: 4, to: k % 2 ? 0.002 : 0.006 }),
        k % 2 ? D.metal : id === 'bamboo' ? D.wood : D.metal,
      )
    }
    b.put(board(circleOut(R * 0.52, b.seg(22)), [[0.003, 0], [0, 0.004], [0, 0.017], [0.014, 0.024], [0.026, 0.015]]).place([0, R, 0], [Math.PI / 2, 0, 0]), id === 'bamboo' ? D.wood : D.metal) // prettier-ignore
    b.put(board(circleOut(R * 0.52 - 0.024, b.seg(22)), [[0, 0.004], [0, 0.0165]]).place([0, R, 0], [Math.PI / 2, 0, 0]), glass) // prettier-ignore
    b.mark('wall', [0, 0, 0], { turn: 0 })
    return
  }
  const how = D.soft > 0.65 ? b.d.of('how').pick(['oval', 'oval', 'arch'] as const) : D.look.cornice > 0.4 ? b.d.of('how').pick(['oval', 'arch', 'square'] as const) : D.soft > 0.4 ? 'arch' : 'square'
  const w = 0.028 + 0.028 * D.look.cornice
  // (an oval of few sides ends a hair over its measure)
  const cy = how === 'oval' ? hy * Math.cos(Math.PI / (2 * b.seg(26))) - 0.0015 : hy
  const inner = frame(b, D, hx, hy, cy, f, w, how, 0.022 + 0.012 * D.look.cornice)
  b.put(board((i) => inner(i - 0.003), [[0, 0.002], [0, 0.0145 + 0.004 * D.look.cornice]]).place([0, cy, 0], [Math.PI / 2, 0, 0]), glass) // prettier-ignore
  // a slant of light over it
  const g = lit(glass.c, 1.12)
  const s = Math.min(hx, hy) * 0.5
  const streak = (x: number, k: number) => b.put(sheet([{ p: [[x - s * 0.5, s * 0.8], [x - s * 0.5 + k, s * 0.8], [x + s * 0.5 + k, -s * 0.8], [x + s * 0.5, -s * 0.8]], c: g }], 0.0158 + 0.004 * D.look.cornice).place([0, cy, 0], [Math.PI / 2, 0, 0]), glass, { color: g }) // prettier-ignore
  streak(-s * 0.2, s * 0.24)
  streak(s * 0.2, s * 0.08)
  if (crest) crestBoard(b, D, hx * 0.62, hy * 2 - (how === 'square' ? 0.004 : 0.014), 0.014, crest - 0.02, f)
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
const circleOut = (r: number, n: number) => (i: number) => circle(r - i, n)
/** What is painted: laid out in −1..1 both ways, y up. */
function painting(d: Dice, D: Design): Patch[] {
  const p = D.plan
  const c = (h: string, k = 0) => mixed(hex(h), hex('#f2e6cf'), k)
  const kind = d.pick(['hills', 'sea', 'shapes', 'flower', 'arches', 'field'])
  const disc = (x: number, y: number, r: number, k: V3, n = 10, ry = r): Patch => ({ p: circle(r, n, ry).map(([u, v]): P2 => [x + u, y + v]), c: k })
  const flat = (y0: number, y1: number, k: V3): Patch => box(-1, 1, y0, y1, k)
  const hill = (y: number, r: number, at: number, k: V3): Patch => ({ p: [[-1, -1], [1, -1], ...steps(1, -1, 8).map((x): P2 => [x, y + r * Math.cos((x - at) * 1.8)])], c: k }) // prettier-ignore
  if (kind === 'hills')
    return [
      flat(-1, 1, c(p.wall, 0.2)),
      disc(d.in(-0.4, 0.5), 0.45, 0.2, c(p.accent)),
      hill(0, 0.24, -0.5, c(p.cloth, 0.45)),
      hill(-0.28, 0.2, 0.5, c(p.cloth, 0.15)),
      hill(-0.62, 0.16, -0.3, c(p.paint, 0)),
    ]
  if (kind === 'sea') return [flat(-1, 0, c('#5f9db0', 0.1)), flat(0, 1, c('#f1dfc0')), disc(0.4, 0.42, 0.19, c(p.accent)), { p: [[-0.5, -0.2], [0.1, -0.2], [0, -0.38], [-0.4, -0.38]], c: c('#7a4a34') }, { p: [[-0.2, -0.17], [-0.2, 0.62], [0.14, -0.12]], c: c('#fbf4e4') }, { p: [[-0.24, -0.14], [-0.24, 0.42], [-0.52, -0.14]], c: c(p.accent, 0.35) }, box(-0.9, -0.55, -0.62, -0.58, c('#a7cdd2')), box(0.25, 0.8, -0.55, -0.51, c('#a7cdd2'))] // prettier-ignore
  if (kind === 'shapes') return [flat(-1, 1, c('#f2e8d4')), disc(-0.2, 0.32, 0.42, c(p.accent)), { p: [[-0.75, -0.75], [0.2, -0.75], [0.2, 0.12], [-0.75, 0.12]], c: c(p.cloth) }, disc(0.36, -0.2, 0.3, c(p.second, 0)), { p: [[0.12, -0.8], [0.8, -0.8], [0.8, -0.45]], c: c('#3f4a4c') }] // prettier-ignore
  if (kind === 'flower') {
    const l: Patch[] = [flat(-1, 1, c(p.wall, 0.35)), box(-0.03, 0.03, -0.55, 0.3, c('#5f7f45'))]
    for (const s of [-1, 1])
      l.push({
        p: [
          [0, -0.3],
          [s * 0.42, 0],
          [s * 0.18, -0.34],
        ],
        c: c('#6f8f4c'),
      })
    for (let k = 0; k < 6; k++) l.push(disc(Math.cos(k * 1.047) * 0.27, 0.36 + Math.sin(k * 1.047) * 0.3, 0.2, c(k % 2 ? p.accent : p.cloth, k % 2 ? 0 : 0.1), 8))
    l.push(disc(0, 0.36, 0.14, c('#f0c04a')), { p: [[-0.24, -0.5], [0.24, -0.5], [0.17, -0.92], [-0.17, -0.92]], c: c(p.second) }) // prettier-ignore
    return l
  }
  if (kind === 'arches') {
    const l: Patch[] = [flat(-1, 1, c('#f3e9d6'))]
    ;[p.accent, '#f3e9d6', p.cloth, '#f3e9d6', p.paint].forEach((k, i) => {
      const r = 0.72 - i * 0.14
      l.push({ p: [[-r, -0.8], [r, -0.8], ...steps(0, Math.PI, 10).map((t): P2 => [Math.cos(t) * r, Math.sin(t) * r])], c: c(k) }) // prettier-ignore
    })
    return l
  }
  // a field, a tree and a house far off
  return [
    flat(-1, 1, c('#cfe0dc')),
    hill(-0.2, 0.12, 0.2, c('#c9b25a')),
    hill(-0.5, 0.14, -0.6, c('#8fa05a')),
    box(0.36, 0.42, -0.1, 0.12, c('#6b4a34')),
    disc(0.39, 0.32, 0.24, c('#5f8048')),
    box(-0.55, -0.2, -0.12, 0.12, c('#f2e6d0')),
    {
      p: [
        [-0.62, 0.12],
        [-0.13, 0.12],
        [-0.375, 0.34],
      ],
      c: c('#b5563c'),
    },
  ]
}
function picture(b: Bench, D: Design, a: Ask) {
  const one = (x: number, y0: number, hx: number, hy: number, d: Dice) => {
    const f = D.look.id === 'royal' || D.look.id === 'classic' ? (d.yes(0.7) ? D.metal : D.wood) : d.yes(0.25) ? D.metal : D.frame.is === 'metal' ? D.dark : D.wood
    const w = 0.014 + 0.026 * D.look.cornice
    const B = b.side(`frame ${x}`)
    const inner = frame(B, D, hx, hy, y0 + hy, f, w, 'square', 0.02 + 0.01 * D.look.cornice)
    const top = 0.013 + 0.005 * D.look.cornice
    const [sx, sy] = [hx - w, hy - w]
    B.put(board((i) => inner(i - 0.002), [[0, 0.001], [0, top]]).place([0, y0 + hy, 0], [Math.PI / 2, 0, 0]), { is: 'glaze', c: hex('#f6f0e2') }) // prettier-ignore
    const m = d.yes(0.6) ? Math.min(0.05, sx * 0.24) : 0.002
    // (each colour a hair over the one before it)
    painting(d.of('art'), D).forEach((q, k) => {
      const cut = q.p.map(([u, v]): P2 => [Math.max(-1, Math.min(1, u)) * (sx - m), -Math.max(-1, Math.min(1, v)) * (sy - m)])
      B.own(sheet([{ p: cut, c: q.c }], top + 0.0004 + k * 0.00022).place([0, y0 + hy, 0], [Math.PI / 2, 0, 0]), 'hard')
    })
    b.take(B, [x, 0, 0])
  }
  const [hx, hy] = [a.w / 2, a.h / 2]
  const d = b.d.of('art')
  if (a.extra) {
    // three side by side
    const w = hx / 3 - 0.01
    for (const k of [-1, 0, 1]) one(k * (w * 2 + 0.03), 0, w, Math.min(hy, w * 1.5), d.of(k))
  } else one(0, 0, hx, hy, d)
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
function wallClock(b: Bench, D: Design, a: Ask) {
  const r = a.w / 2
  const old = D.look.cornice > 0.5 || D.look.id === 'rustic'
  if (old && a.h > a.w * 1.25) {
    // a case with its pendulum
    const [w, h] = [r * 0.8, a.h]
    const f = D.frame
    b.put(plank(-w, w, 0.05, h - 0.06, 0, 0.075, 0.006, 'z', true), f, { up: true })
    b.put(plank(-w * 0.62, w * 0.62, 0.11, h * 0.52, 0.06, 0.0765, 0), D.dark)
    b.put(board(squared(w + 0.016, 0.046), [[0.012, 0], [0, 0.016], [0, 0.024], [0.004, 0.028]]), f, { at: [0, h - 0.066, 0.046] }) // prettier-ignore
    crestBoard(b, D, w * 0.9, h - 0.042, 0.05, 0.04, f, 0.01, D.crest === 'flat' ? 'arch' : D.crest)
    b.put(board(squared(w + 0.012, 0.044), [[0.03, 0], [0.004, 0.03], [0, 0.036], [0, 0.05], [0.006, 0.056]]), f, { at: [0, 0, 0.044] }) // prettier-ignore
    const cy = h - 0.075 - w * 0.86
    b.put(turned([[w * 0.84, 0], [w * 0.84, 0.01], [w * 0.74, 0.013], [0, 0.0128]], b.seg(20)), D.metal, { at: [0, cy, 0.074], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
    face(b, D, [0, cy, 0.0885], w * 0.72)
    b.put(rod([0, cy - w * 0.8, 0.078], [0.012, 0.18, 0.078], 0.003, { seg: 4 }), D.metal)
    b.put(turned([[0.026, 0], [0.024, 0.005], [0, 0.007]], b.seg(12)), D.metal, { at: [0.013, 0.17, 0.076], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
  } else {
    const f = D.look.id === 'play' ? { is: 'paint' as const, c: hex(D.plan.accent) } : D.look.id === 'royal' || D.look.id === 'deco' ? D.metal : D.frame.is === 'metal' ? D.dark : D.wood
    b.put(turned([[r, 0], [r, 0.022], [r * 0.95, 0.032], [r * 0.88, 0.026], [0, 0.0255]], b.seg(26)), f, { at: [0, r, 0], turn: [Math.PI / 2, 0, 0], up: true }) // prettier-ignore
    face(b, D, [0, r, 0.0275], r * 0.87)
  }
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
/** A clock as high as a man, its weights behind a door. */
function tallClock(b: Bench, D: Design, a: Ask) {
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  const h = a.h
  const [w, z] = [a.w / 2, a.d / 2]
  const y1 = 0.42
  const y2 = h - 0.52
  legs(b, D, D.look.cornice > 0.4 ? 'bun' : 'plinth', w - 0.004, z - 0.004, 0.06, {})
  b.put(plank(-w, w, 0.055, y1, -z, z, 0.007, 'z', true), f, { up: true })
  b.put(plank(-w + 0.04, w - 0.04, 0.1, y1 - 0.05, z - 0.004, z + 0.01, 0.006, 'z', true), f, { up: true, tone: 1.06 })
  b.put(board(squared(w + 0.008, z + 0.008), [[0, 0], [0.004, 0.012], [0.03, 0.03], [0.034, 0.044]]), f, { at: [0, y1 - 0.004, 0] }) // prettier-ignore
  const [t, tz] = [w - 0.04, z - 0.03]
  b.put(plank(-t, t, y1 + 0.02, y2, -z, tz, 0.006, 'z', true), f, { up: true })
  b.put(plank(-t + 0.028, t - 0.028, y1 + 0.075, y2 - 0.06, tz - 0.004, tz + 0.004, 0), D.dark)
  for (const s of [-1, 1]) b.put(plankAt(s * (t - 0.026), (y1 + y2) / 2 + 0.005, tz + 0.004, 0.007, (y2 - y1) / 2 - 0.05, 0.007, 0.002), f, { up: true, tone: 1.1 })
  const mid = y1 + 0.2
  b.put(rod([0, mid, tz + 0.006], [0, y2 - 0.06, tz + 0.006], 0.0035, { seg: 4 }), D.metal)
  b.put(turned([[0.045, 0], [0.042, 0.006], [0, 0.009]], b.seg(14)), D.metal, { at: [0, mid, tz + 0.003], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
  for (const s of [-1, 1]) {
    b.put(rod([s * 0.05, y2 - 0.28, tz + 0.006], [s * 0.05, y2 - 0.18, tz + 0.006], 0.011, { seg: 7 }), D.metal) // prettier-ignore
    b.put(rod([s * 0.05, y2 - 0.2, tz + 0.006], [s * 0.05, y2 - 0.05, tz + 0.006], 0.002, { seg: 4 }), D.metal) // prettier-ignore
  }
  b.put(board(squared(w + 0.004, z + 0.004), [[0.036, 0], [0.03, 0.012], [0.004, 0.03], [0, 0.04]]), f, { at: [0, y2 - 0.012, 0] }) // prettier-ignore
  const y3 = h - 0.09
  b.put(plank(-w + 0.008, w - 0.008, y2 + 0.02, y3, -z, z - 0.008, 0.006, 'z', true), f, { up: true })
  const r = Math.min(w - 0.035, (y3 - y2) / 2 - 0.035)
  const cy = (y2 + y3) / 2 + 0.014
  b.put(turned([[r + 0.016, 0], [r + 0.014, 0.01], [r, 0.012], [0, 0.0118]], b.seg(22)), D.metal, { at: [0, cy, z - 0.0095], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
  face(b, D, [0, cy, z + 0.0045], r)
  b.put(board(squared(w + 0.02, z + 0.014), [[0.026, 0], [0.02, 0.012], [0.004, 0.026], [0, 0.03], [0, 0.038], [0.004, 0.042]]), f, { at: [0, y3 - 0.004, 0.004] }) // prettier-ignore
  crestBoard(b, D, w - 0.004, y3 + 0.034, z - 0.02, h - y3 - 0.05, f, 0.011, D.crest === 'flat' || D.crest === 'step' ? (D.crest === 'step' ? 'step' : 'arch') : D.crest)
  b.solid(-w, w, 0, h, -z, z)
}

// ───────────────────────────── green things and baskets ─────────────────────────────

const LEAF = ['#4f7f45', '#6b9448', '#3f6e4c', '#7fa050', '#557a3c']
function plant(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('plant')
  const h = a.h
  const r = Math.min(0.2, Math.max(0.1, h * 0.15)) * d.in(0.9, 1.1)
  const ph = r * d.in(1.5, 1.9)
  let y = 0
  if (D.look.id === 'sixties' || D.look.id === 'scandi' || D.look.id === 'modern' ? d.yes(0.6) : d.yes(0.15)) {
    // a stand holds the pot off the ground
    y = 0.16
    const f = D.wood
    for (let k = 0; k < 4; k++) {
      const t = (k / 4) * Math.PI * 2 + Math.PI / 4
      b.put(rod([Math.cos(t) * r * 1.12, 0, Math.sin(t) * r * 1.12], [Math.cos(t) * r * 1.06, y + ph * 0.42, Math.sin(t) * r * 1.06], 0.0125, { seg: b.seg(7) }), f, { up: true })
    }
    for (const t of [Math.PI / 4, -Math.PI / 4]) b.put(plankAt(0, y - 0.006, 0, r * 1.1, 0.0125, 0.0125, 0.002), f, { turn: [0, t, 0] })
  }
  pot(b, d.of('pot'), D, [0, y, 0], r, ph, D.look.id === 'bamboo' || D.look.id === 'mediterranean' ? d.pick(['basket', 'clay', 'clay']) : undefined)
  const top = y + ph * 0.9
  const kind = d.pick(['bush', 'palm', 'blades', 'broad', 'tree', 'broad'])
  const c = hex(d.pick(LEAF))
  const green = (k: number): Finish => ({ is: 'cloth', c: mixed(lit(c, 0.82 + 0.3 * k), hex('#c8d47a'), 0.22 * k) })
  const bark: Finish = { is: 'cloth', c: hex('#7a5a3c') }
  const H = h - top
  if (kind === 'bush') sprig(b, d, [0, top, 0], { n: b.fine ? 20 : 14, long: H * 0.46, wide: H * 0.18, rise: [0.62, 1.5], droop: 0.36, color: d.pick(LEAF), stalk: H * 0.42 })
  if (kind === 'blades')
    for (let k = 0; k < (b.fine ? 12 : 9); k++) {
      const t = k * 2.4
      const q = r * 0.55 * Math.sqrt((k + 0.5) / 12)
      const l = H * d.in(0.6, 1) * (1 - 0.25 * (k / 12))
      const s = leaf(l, r * 0.42, 0.04, 0.16, Math.PI / 2 - 0.12 - 0.085 * k)
      b.put(s, green(k / 12), { at: [Math.sin(t) * q, top - 0.004, Math.cos(t) * q], turn: [0, t, 0], plain: true })
    }
  if (kind === 'palm' || kind === 'broad') {
    const n = kind === 'palm' ? 7 : b.fine ? 9 : 7
    for (let k = 0; k < n; k++) {
      const t = k * 2.4 + d.bell() * 0.3
      const f = k / (n - 1)
      const [out, up] = [H * (0.5 - 0.3 * f), H * (0.5 + 0.42 * f) * d.in(0.9, 1)]
      const go = (q: number, v: number): V3 => [Math.sin(t) * q, top + v, Math.cos(t) * q]
      const way = curve([go(0.01, -0.01), go(out * 0.35, up * 0.62), go(out * 0.8, up)], 2)
      b.put(
        sweep(way, (_, u) => circle(0.0075 - 0.003 * u, 4), { round: true }),
        green(0.1),
        { plain: true },
      )
      if (kind === 'broad') {
        const l = H * d.in(0.36, 0.46)
        b.put(leaf(l, l * 0.72, -0.42, 0.05, 0.35 + 0.5 * f), green(f), { at: way[way.length - 1], turn: [0, t, 0], plain: true })
      } else {
        // leaflets down both sides of the frond
        const m = b.fine ? 6 : 4
        for (let i = 1; i <= m; i++) {
          const p = way[Math.min(way.length - 1, Math.round((0.35 + (0.65 * i) / m) * (way.length - 1)))]
          for (const s of [-1, 1]) b.put(leaf(H * (0.3 - 0.018 * i), H * 0.045, -0.5, 0.1, 0.15), green(f), { at: p, turn: [0, t + s * (1.25 - 0.13 * i), 0], plain: true })
        }
        b.put(leaf(H * 0.24, H * 0.045, -0.5, 0.1), green(f), { at: way[way.length - 1], turn: [0, t, 0], plain: true })
      }
    }
  }
  if (kind === 'tree') {
    const lean = d.in(-0.04, 0.04)
    b.put(sweep(curve([[0, top - 0.02, 0], [lean, top + H * 0.3, 0.01], [-lean * 0.4, top + H * 0.62, 0]], 2), (_, u) => circle(0.016 - 0.005 * u, 6), { round: true }), bark, { plain: true }) // prettier-ignore
    const n = b.fine ? 26 : 18
    for (let k = 0; k < n; k++) {
      const v = 1 - (2 * (k + 0.5)) / n
      const t = k * 2.4
      const q = Math.sqrt(1 - v * v)
      const at: V3 = [Math.sin(t) * q * H * 0.1 - lean * 0.4, top + H * (0.66 + 0.13 * v), Math.cos(t) * q * H * 0.1]
      b.put(leaf(H * 0.24, H * 0.15, -0.25, 0.08, v * 1.15 - 0.1), green((v + 1) / 2), { at, turn: [0, t, 0], plain: true })
    }
    b.put(turned([[0, 0.5], [0.13, 0.57], [0.15, 0.68], [0.1, 0.79], [0, 0.83]].map(([q, v]): P2 => [q * H, v * H]), b.seg(9)), green(0), { at: [-lean * 0.4, top, 0], tone: 0.75, plain: true }) // prettier-ignore
  }
  b.solid(-r, r, 0, y + ph, -r, r)
}
/** A tall vase on the ground, dry branches in it. */
function urn(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('urn')
  const v = Math.min(0.62, a.h * 0.46)
  const w = vessel(
    b,
    v,
    d.pick(['belly', 'drop', 'round', 'tall']),
    { is: 'glaze', c: hex(d.pick([D.plan.accent, D.plan.cloth, '#e9dfcc', '#b96a42', D.plan.paint])) },
    { seg: 14, band: d.yes(0.4) ? hex('#f1e8d6') : undefined, wide: 0.9 },
  )
  const kind = d.pick(['plume', 'twigs', 'buds'])
  const n = kind === 'twigs' ? 5 : 7
  for (let k = 0; k < n; k++) {
    const t = k * 2.4 + d()
    const o = (a.h - v) * d.in(0.16, 0.42)
    const y = v + (a.h - v) * d.in(0.72, 0.98)
    const tip: V3 = [Math.sin(t) * o, y, Math.cos(t) * o]
    const stalk: Finish = { is: 'cloth', c: hex(kind === 'plume' ? '#b89a68' : '#6b4f38') }
    b.put(sweep(curve([[0, v * 0.84, 0], [tip[0] * 0.3, v + (y - v) * 0.5, tip[2] * 0.3], tip], 2), () => circle(0.0036, 4), { round: true }), stalk, { plain: true }) // prettier-ignore
    if (kind === 'plume')
      b.put(turned([[0, -0.14], [0.02, -0.08], [0.027, 0.01], [0.016, 0.1], [0, 0.16]], 6), { is: 'cloth', c: hex('#dcc698') }, { at: [tip[0], y - 0.03, tip[2]], turn: [Math.cos(t) * 0.42, 0, -Math.sin(t) * 0.42], plain: true }) // prettier-ignore
    else
      for (let i = 0; i < 4; i++) {
        const u = 0.5 + 0.16 * i
        const p: V3 = [tip[0] * (u * u * 0.8 + 0.2 * u), v + (y - v) * u, tip[2] * (u * u * 0.8 + 0.2 * u)]
        if (kind === 'buds')
          b.put(turned([[0, -0.014], [0.017, 0], [0, 0.017]], 5), { is: 'cloth', c: i % 2 ? hex('#f4ece0') : D.accent.c }, { at: p, plain: true }) // prettier-ignore
        else b.put(leaf(0.075, 0.034, -0.2, 0.1, 0.5), { is: 'cloth', c: hex(d.pick(['#8f9a5a', '#a9a05c', '#c98a4a'])) }, { at: p, turn: [0, t + (i % 2 ? 1.1 : -1.1), 0], plain: true })
      }
  }
  b.solid(-w, w, 0, v, -w, w)
}
function basket(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('basket')
  const [r, h] = [a.w / 2, a.h]
  const n = b.seg(18)
  const p: P2[] = [[0.78, 0], [0.96, 0.18], [1, 0.42], [0.98, 0.7], [0.93, 0.96], [0.95, 1], [0.86, 1], [0.84, 0.72], [0, 0.7]] // prettier-ignore
  const s = turned(p.map(([q, t]) => [q * r, t * h]), n) // prettier-ignore
  for (let k = n; k < s.count; k++) s.m[k] = (Math.floor(k / n) + (k % n)) % 2 ? 0.88 : 0
  b.put(s, D.straw, { plain: true })
  if (d.yes(0.5)) b.put(turned([[r * 0.985, h * 0.6], [r * 1.004, h * 0.62], [r * 0.985, h * 0.8], [r * 0.95, h * 0.82]], n), D.accent, { plain: true }) // prettier-ignore
  for (const g of [-1, 1]) b.put(pipe(curve([[g * r * 0.91, h * 0.93, -0.05], [g * r * 0.99, h + 0.055, -0.03], [g * r * 0.99, h + 0.055, 0.03], [g * r * 0.91, h * 0.93, 0.05]], 2), 0.0085, 6), D.straw, { tone: 0.86, plain: true }) // prettier-ignore
  const what = d.pick(D.look.id === 'rustic' || D.look.id === 'cottage' ? ['logs', 'wool', 'cloth'] : ['cloth', 'wool', 'cushion'])
  if (what === 'logs')
    for (let k = 0; k < 6; k++) {
      const [x, z] = [Math.cos(k * 1.05) * r * 0.48, Math.sin(k * 1.05) * r * 0.48]
      const y = h * d.in(1.25, 1.5)
      b.put(rod([x, h * 0.66, z], [x * 1.25, y, z * 1.2], r * 0.21, { seg: 7 }), { is: 'cloth', c: hex(k % 2 ? '#7a5638' : '#8f6a45') }, { plain: true })
      // where it was sawn
      b.put(rod([x * 1.24, y - 0.01, z * 1.19], [x * 1.255, y + 0.0015, z * 1.205], r * 0.17, { seg: 7 }), { is: 'cloth', c: hex('#dcb988') }, { plain: true })
    }
  else if (what === 'wool')
    for (let k = 0; k < 5; k++) {
      const q = r * 0.4
      const at: V3 = k < 4 ? [Math.cos(k * 1.57) * r * 0.46, h * 0.88, Math.sin(k * 1.57) * r * 0.46] : [0, h * 1.12, 0]
      b.put(turned(steps(-1, 1, 6).map((t): P2 => [q * Math.sqrt(Math.max(0, 1 - t * t)), q * t]), b.seg(10)), [D.accent, D.cloth.is === 'leather' ? D.second : D.cloth, D.second, D.accent, D.linen][k], { at, turn: [k, k * 0.7, 0], plain: true, tone: 0.92 + 0.05 * k }) // prettier-ignore
    }
  else if (what === 'cloth') {
    // blankets rolled up in it, one hanging out
    for (let k = 0; k < 3; k++) b.put(rod([-r * 0.62 + k * 0.01, h * 0.96, (k - 1) * r * 0.5], [r * 0.62, h * (1.02 + 0.02 * k), (k - 1) * r * 0.5], r * 0.27, { seg: b.seg(9) }), [D.linen, D.second, D.accent][k], { plain: true })
    b.put(thrown([[h * 0.95, r * 0.2], [h * 1.05, r * 0.6], [h * 1.02, r * 0.95], [h * 0.8, r * 1.05], [h * 0.48, r * 1.08]].map(([y, z]): P2 => [y, z]), r * 0.4, { nx: 5, thick: 0.012, wave: (i) => (i % 2 ? 0.5 : 0), mark: (_, k) => k === 3 }), D.cloth.is === 'leather' ? D.accent : D.cloth) // prettier-ignore
  } else for (const k of [0, 1]) b.put(pillow(r * 0.62, r * 0.24, r * 0.62, { nx: 6, nz: 6, square: 3, mark: k ? marksOf('stripes') : undefined }), k ? D.second : D.accent, { at: [0, h * 0.95 + k * Math.min(h * 0.3, r * 0.42), k * 0.02], turn: [0.5 - k * 0.8, 0.4 + k * 1.1, 0.2] }) // prettier-ignore
  b.solid(-r, r, 0, h, -r, r)
}
/** Big cushions on the ground, one on another. */
function floorCushions(b: Bench, D: Design, a: Ask) {
  const r = a.w / 2
  const n = Math.max(1, Math.min(4, Math.round(a.h / 0.13)))
  const each = a.h / n
  const f = [D.cloth, D.accent, D.second, D.cloth]
  const flat = b.d.of('round').yes(0.4)
  for (let k = 0; k < n; k++) {
    const pat = k % 2 ? 'plain' : D.pattern
    if (flat) {
      const s = turned([[r * 0.72, 0.004], [r * 0.95, each * 0.2], [r, each * 0.52], [r * 0.93, each * 0.84], [r * 0.66, each], [r * 0.12, each * 0.97], [0, each * 0.9]], b.seg(18)) // prettier-ignore
      b.put(s, f[k], { at: [k ? b.d.bell() * 0.03 : 0, k * each * 0.94 - (k ? 0.008 : 0.004), 0], plain: true })
    } else b.put(pillow(r * (1 - 0.04 * k), each * 0.56, r * (1 - 0.04 * k), { nx: 9, nz: 9, square: 6, corner: 0.02, mark: marksOf(pat) }), f[k], { at: [b.d.bell() * 0.03, (k + 0.5) * each * 0.93 + 0.006, b.d.bell() * 0.03], turn: [0, b.d.bell() * 0.4, 0] }) // prettier-ignore
  }
  b.mark('sit', [0, a.h - 0.01, 0], { turn: 0, room: [r, r] }).solid(-r, r, 0, a.h, -r, r)
}

// ───────────────────────────── a child's things, a piano, a screen ─────────────────────────────

const TOY = ['#e4604a', '#f0b93c', '#4f9fc0', '#6fbf8a', '#8f7fc4', '#f08a4a']
function teddy(b: Bench, D: Design, at: V3, s: number, turn: number, c = hex('#b98652')) {
  const f: Finish = { is: 'cloth', c }
  const pale: Finish = { is: 'cloth', c: mixed(c, [1, 0.94, 0.82], 0.6) }
  const B = b.side('bear')
  const ball = (x: number, y: number, z: number, r: number, k = f, sy = 1) => B.put(turned(steps(-1, 1, 6).map((t): P2 => [r * Math.sqrt(Math.max(0, 1 - t * t)), r * t * sy]), b.seg(9)), k, { at: [x, y, z], plain: true }) // prettier-ignore
  ball(0, 0.1 * s, 0, 0.085 * s, f, 1.15)
  ball(0, 0.1 * s, 0.028 * s, 0.066 * s, pale, 1.1)
  ball(0, 0.235 * s, 0.01 * s, 0.07 * s)
  ball(0, 0.218 * s, 0.064 * s, 0.03 * s, pale)
  ball(0, 0.23 * s, 0.092 * s, 0.0095 * s, D.dark)
  for (const g of [-1, 1]) {
    ball(g * 0.055 * s, 0.293 * s, 0, 0.027 * s)
    ball(g * 0.027 * s, 0.25 * s, 0.07 * s, 0.0085 * s, D.dark)
    ball(g * 0.06 * s, 0.035 * s, 0.09 * s, 0.036 * s)
    ball(g * 0.094 * s, 0.13 * s, 0.035 * s, 0.031 * s, f, 1.3)
  }
  B.put(turned([[0.045 * s, -0.012 * s], [0.052 * s, 0], [0.045 * s, 0.012 * s]], b.seg(10)), D.accent, { at: [0, 0.178 * s, 0.006 * s], plain: true }) // prettier-ignore
  b.take(B, at, turn)
}
function toys(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('toys')
  const w = a.w / 2
  const paint = (k: number): Finish => ({ is: 'paint', c: hex(TOY[k % TOY.length]) })
  // a box of them, open
  const [bx, bz, bh] = [w * 0.42, a.d * 0.3, 0.26]
  const x0 = -w + bx
  for (const g of [-1, 1]) {
    b.put(plankAt(x0 + g * (bx - 0.008), bh / 2, 0, 0.008, bh / 2, bz, 0.004), D.wood)
    b.put(plankAt(x0, bh / 2, g * (bz - 0.008), bx, bh / 2, 0.008, 0.004), g > 0 ? paint(d.pick([0, 1, 2])) : D.wood)
  }
  b.put(plankAt(x0, 0.12, 0, bx - 0.01, 0.014, bz - 0.01, 0), D.wood, { tone: 0.6 })
  b.put(turned(steps(-1, 1, 7).map((t): P2 => [0.085 * Math.sqrt(1 - t * t), 0.085 * t]), b.seg(12)), { is: 'glaze', c: hex(TOY[2]) }, { at: [x0 - bx * 0.4, 0.21, bz * 0.1] }) // prettier-ignore
  teddy(b, D, [x0 + bx * 0.32, 0.12, -bz * 0.2], 0.92, 0.35)
  b.put(plankAt(0, 0, 0, 0.045, 0.045, 0.045, 0.006), paint(1), { at: [x0 - bx * 0.1, 0.18, bz * 0.5], turn: [0.4, 0.6, 0] })
  // a tower of blocks, a ball by it
  const tx = w * 0.42
  const s = 0.042
  for (const [k, [x, y, z]] of ([[0, 0, 0], [2.1, 0, 0.2], [1, 2, 0.1], [1.05, 4, 0], [-1.2, 0, 2.3]] as V3[]).entries()) b.put(plankAt(0, 0, 0, s, s, s, 0.005), paint(k + 1), { at: [tx + x * s, s + y * s, a.d * 0.05 + z * s], turn: [0, (d() - 0.5) * 0.4, 0] }) // prettier-ignore
  b.put(turned([[s * 1.1, 0], [0, s * 2.1]], 4), paint(0), { at: [tx + 1.05 * s, s * 5.99, a.d * 0.05], turn: [0, 0.8, 0] }) // prettier-ignore
  const r = 0.07
  b.put(turned(steps(-1, 1, 8).map((t): P2 => [r * Math.sqrt(1 - t * t), r * t]), b.seg(14)), { is: 'glaze', c: hex(TOY[0]) }, { at: [w * 0.78, r, a.d * 0.24], turn: [0.5, 0, 0.3] }) // prettier-ignore
  b.put(turned([[r * 1.004, -0.014], [r * 1.012, 0], [r * 1.004, 0.014]], b.seg(14)), { is: 'glaze', c: hex('#f6eedc') }, { at: [w * 0.78, r + 0.0008, a.d * 0.24], turn: [0.5, 0, 0.3], scale: 0.99 }) // prettier-ignore
  b.solid(-w, -w + 2 * bx, 0, bh, -bz, bz)
}
function horse(b: Bench, D: Design, a: Ask) {
  const s = a.h / 0.78
  const body: Finish = D.frame.is === 'paint' ? D.frame : D.wood
  const mane: Finish = { is: 'cloth', c: hex(D.plan.accent) }
  const y = 0.44 * s
  const go = (x: number, v: number, z: number): V3 => [x * s, v * s, z * s]
  b.put(sweep([go(0, 0.44, -0.23), go(0, 0.45, -0.18), go(0, 0.44, 0), go(0, 0.46, 0.17), go(0, 0.47, 0.23)], (k) => circle([0.05, 0.095, 0.092, 0.098, 0.05][k] * s, b.seg(10), [0.06, 0.1, 0.095, 0.105, 0.06][k] * s), { round: true }), body) // prettier-ignore
  b.put(sweep([go(0, 0.44, 0.15), go(0, 0.56, 0.24), go(0, 0.67, 0.29), go(0, 0.71, 0.31)], (k) => circle([0.072, 0.056, 0.047, 0.04][k] * s, b.seg(9), [0.1, 0.075, 0.055, 0.045][k] * s), { round: true, up: [0, 0, 1] }), body) // prettier-ignore
  b.put(sweep([go(0, 0.7, 0.245), go(0, 0.7, 0.3), go(0, 0.655, 0.39), go(0, 0.635, 0.44)], (k) => circle([0.03, 0.045, 0.034, 0.024][k] * s, b.seg(8), [0.03, 0.05, 0.038, 0.026][k] * s), { round: true }), body) // prettier-ignore
  for (const g of [-1, 1]) {
    b.put(leaf(0.075 * s, 0.035 * s, 0), body, { at: go(g * 0.024, 0.725, 0.27), turn: [-1.35, 0, 0], plain: true })
    b.put(turned([[0, -0.004], [0.008, 0], [0, 0.005]], 6), D.dark, { at: go(g * 0.04, 0.705, 0.32), turn: [0, 0, g * -1.5] }) // prettier-ignore
    for (const z of [-0.17, 0.17]) b.put(rod(go(g * 0.055, 0.42, z), go(g * 0.115, 0.055, z * 1.5), 0.034 * s, { seg: b.seg(8), to: 0.02 * s }), body, { up: true })
    b.put(sweep(steps(-1, 1, 10).map((t): V3 => go(g * 0.12, 0.018 + 0.1 * t * t, t * 0.46)), () => cutRect(0.016 * s, 0.018 * s, 0.004)), D.wood) // prettier-ignore
  }
  for (const z of [-0.3, 0.3]) b.put(plankAt(0, 0.018 * s + 0.1 * (z / 0.46) ** 2 * s + 0.012, z * s, 0.12 * s, 0.01, 0.022 * s, 0.003), D.wood)
  // mane, tail, a saddle, a bar to hold
  b.put(sweep([go(0, 0.76, 0.27), go(0, 0.69, 0.225), go(0, 0.6, 0.17), go(0, 0.53, 0.1)], (k) => circle(0.014 * s, 6, [0.02, 0.036, 0.034, 0.014][k] * s), { round: true, up: [0, 0, 1] }), mane, { plain: true }) // prettier-ignore
  b.put(sweep(curve([go(0, 0.47, -0.22), go(0, 0.5, -0.3), go(0, 0.4, -0.36), go(0, 0.27, -0.35)], 2), (_, t) => circle((0.012 + 0.03 * Math.sin(t * 3)) * s, 6), { round: true }), mane, { plain: true }) // prettier-ignore
  b.put(thrown([[y - 0.05 * s, -0.1 * s], [y + 0.07 * s, -0.088 * s], [y + 0.104 * s, -0.04 * s], [y + 0.104 * s, 0.04 * s], [y + 0.07 * s, 0.088 * s], [y - 0.05 * s, 0.1 * s]].map(([v, z]): P2 => [v, z]), 0.085 * s, { nx: 3, thick: 0.012 }).place([0, 0, 0], [0, Math.PI / 2, 0]), D.cloth.is === 'leather' ? D.accent : D.cloth) // prettier-ignore
  b.put(rod(go(-0.11, 0.62, 0.255), go(0.11, 0.62, 0.255), 0.011 * s, { seg: 7 }), D.wood)
  b.mark('sit', [0, y + 0.108 * s, 0], { turn: 0, room: [0.1, 0.1] }).solid(-0.14 * s, 0.14 * s, 0, y, -0.45 * s, 0.45 * s)
}
function piano(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const f: Finish =
    D.look.id === 'modern' || D.look.id === 'deco' || D.look.id === 'industrial' ? { is: 'glaze', c: hex('#2c2a2b') } : D.frame.is === 'paint' && D.look.id !== 'scandi' ? D.frame : D.wood
  const up = { up: true }
  const back = -hz + 0.27
  const ky = 0.68
  for (const s of [-1, 1]) {
    b.put(plank(s < 0 ? -hx : hx - 0.035, s < 0 ? -hx + 0.035 : hx, 0, h - 0.02, -hz, back, 0.006, 'x', true), f, up)
    b.put(plank(s < 0 ? -hx : hx - 0.05, s < 0 ? -hx + 0.05 : hx, ky - 0.1, ky + 0.07, back - 0.02, hz, 0.012, 'x', true), f)
    if (D.look.cornice > 0.4)
      b.put(turned([[0.028, 0.0], [0.034, 0.03], [0.02, 0.07], [0.036, 0.3], [0.022, 0.42], [0.036, 0.46], [0.03, ky - 0.095]], b.seg(9)), f, { ...up, at: [s * (hx - 0.036), 0, hz - 0.045] }) // prettier-ignore
    else b.put(post(s * (hx - 0.03), hz - 0.04, 0, ky - 0.095, 0.022, 0.022), f, up)
  }
  b.put(plank(-hx + 0.03, hx - 0.03, 0.03, h - 0.024, -hz + 0.004, back - 0.02, 0), f, { tone: 0.8 })
  // panels over and under the keys
  b.put(plank(-hx + 0.05, hx - 0.05, 0.12, ky - 0.13, back - 0.024, back - 0.006, 0.006, 'z', true), f, { tone: 1.05 })
  b.put(plank(-hx + 0.05, hx - 0.05, ky + 0.13, h - 0.06, back - 0.024, back - 0.006, 0.006, 'z', true), f, { tone: 1.05 })
  b.put(plank(-hx - 0.014, hx + 0.014, h - 0.026, h, -hz - 0.0, back + 0.016, 0.007), f)
  b.put(plank(-hx + 0.045, hx - 0.045, ky - 0.09, ky - 0.012, back - 0.03, hz - 0.012, 0.006), f)
  const ivory: Finish = { is: 'glaze', c: hex('#f5efe0') }
  const kx = hx - 0.075
  b.put(plank(-kx, kx, ky - 0.02, ky + 0.004, back + 0.015, hz - 0.024, 0.002), ivory)
  for (const s of [-1, 1]) b.put(plankAt(s * (hx - 0.061), ky + 0.005, (back + hz) / 2, 0.0145, 0.02, (hz - back) / 2 - 0.02, 0.003), f)
  b.put(plank(-kx, kx, ky, ky + 0.1, back - 0.012, back + 0.016, 0.005), f, { tone: 0.9 })
  const n = Math.round((2 * kx) / 0.0235)
  const w = (2 * kx) / n
  const line: Patch[] = []
  for (let k = 0; k <= n; k++) {
    const x = -kx + k * w
    if (k > 0 && k < n) line.push(box(x - 0.0009, x + 0.0009, back + 0.016, hz - 0.026, hex('#8f8676')))
    if (k > 0 && k < n && ![2, 6].includes(k % 7)) b.put(plank(x - 0.0058, x + 0.0058, ky + 0.002, ky + 0.0145, back + 0.014, back + 0.105, 0), black)
  }
  b.own(sheet(line, ky + 0.0048), 'hard')
  // a book of music open on its rest, two lamps or candles, pedals
  b.put(plankAt(0, ky + 0.2, back + 0.012, 0.3, 0.008, 0.022, 0.003), f)
  if (a.dressed)
    for (const s of [-1, 1]) {
      b.put(plankAt(0, 0, 0, 0.098, 0.13, 0.0022, 0), ivory, { at: [s * 0.098, ky + 0.336, back + 0.006], turn: [-0.08, -s * 0.09, 0] })
      for (let q = 0; q < 5; q++) b.put(plankAt(0, 0.09 - q * 0.042, 0.0026, 0.074, 0.0032, 0.0006, 0), black, { at: [s * 0.098, ky + 0.336, back + 0.006], turn: [-0.08, -s * 0.09, 0], tone: 1.6 })
      thing(b, D, b.d.of(`top ${s}`), s < 0 ? 'flowers' : 'frame', [s * hx * 0.66, h, -hz + 0.14], 0.12, 0.4)
    }
  for (const s of [-1, 0, 1]) b.put(plankAt(s * 0.07, 0.05, back + 0.03, 0.014, 0.006, 0.055, 0.003), D.metal)
  b.mark('top', [0, h, -hz + 0.135], { room: [hx - 0.03, 0.12] })
    .solid(-hx, hx, 0, h, -hz, back)
    .solid(-hx, hx, 0, ky + 0.06, back, hz)
}
const black: Finish = { is: 'glaze', c: hex('#2a2829') }
/** A screen of leaves standing in a zigzag: paper, cane or cloth in frames. */
function screen(b: Bench, D: Design, a: Ask) {
  const n = a.n >= 4 ? 4 : 3
  const w = a.w / n / Math.cos(0.42)
  const f = D.frame
  let x = -a.w / 2
  for (let k = 0; k < n; k++) {
    const g = k % 2 ? -1 : 1
    const step = Math.cos(0.42) * w
    const B = b.side(`leaf ${k}`)
    const hw = w / 2 - 0.002
    const rise = D.crest === 'flat' ? 0 : 0.09
    for (const s of [-1, 1]) B.put(post(s * (hw - 0.016), 0, 0, a.h - rise - 0.002, 0.016, 0.0125), f, { up: true })
    B.put(
      rail(crestXs(D.crest, hw), (u) => [a.h - rise - 0.05, a.h - rise + rise * crestAt(D.crest, u / hw), -0.0125, 0.0125], 0.004),
      f,
    )
    B.put(plankAt(0, 0.12, 0, hw - 0.02, 0.03, 0.011, 0.004), f)
    const [y0, y1] = [0.145, a.h - rise - 0.045]
    if (D.look.id === 'japanese' || D.door === 'lattice') {
      B.put(plank(-hw + 0.03, hw - 0.03, y0, y1, -0.004, 0.004, 0), { is: 'glaze', c: hex('#f1e7cf') })
      for (let i = 1; i < 6; i++) B.put(plankAt(0, y0 + ((y1 - y0) * i) / 6, 0, hw - 0.028, 0.0045, 0.0085, 0), f)
      for (let i = 1; i < 3; i++) B.put(plankAt(-hw + 0.03 + ((2 * hw - 0.06) * i) / 3, (y0 + y1) / 2, 0, 0.0045, (y1 - y0) / 2, 0.008, 0), f, { up: true })
    } else if (D.look.id === 'bamboo' || D.look.id === 'rustic' || D.look.id === 'mediterranean') {
      weave(B, D, hw - 0.03, (y1 - y0) / 4 - 0.006, { at: [0, y0 + ((y1 - y0) * 3) / 4, 0] }, 0.005)
      weave(B, D, hw - 0.03, (y1 - y0) / 4 - 0.006, { at: [0, y0 + (y1 - y0) / 4, 0] }, 0.005)
      B.put(plankAt(0, (y0 + y1) / 2, 0, hw - 0.028, 0.014, 0.01, 0.003), f)
    } else {
      const cloth = D.cloth.is === 'leather' ? D.second : D.cloth
      const m = 7
      const s = new Shape()
      // cloth gathered on two rods
      s.add(skin([y0, y1].map((y) => { const p = steps(-hw + 0.028, hw - 0.028, m * 2); return [...p.map((u, i): V3 => [u, y, (i % 2 ? 0.0085 : -0.001) + 0.002]), ...p.reverse().map((u, i): V3 => [u, y, (i % 2 ? 0.001 : -0.0085) - 0.002])] }))) // prettier-ignore
      if (D.pattern !== 'plain') for (let i = 0; i < s.count; i++) s.m[i] = Math.floor((s.p[i * 3] + hw) / ((2 * hw) / m)) % 2
      B.put(s, k % 2 && D.pattern === 'plain' ? D.second : cloth, { plain: true })
    }
    b.take(B, [x + step / 2, 0, 0], g * 0.42)
    x += step
  }
  b.solid(-a.w / 2, a.w / 2, 0, a.h, -0.12, 0.12)
}
/** A child's board on its stand, a drawing on it. */
function easel(b: Bench, D: Design, a: Ask) {
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  const [w, h] = [a.w / 2, a.h]
  const lean = 0.17
  for (const g of [-1, 1]) for (const s of [-1, 1]) b.put(sweep([[s * w, 0, g * (lean + 0.06)], [s * w, h, g * 0.012]], () => cutRect(0.014, 0.014, 0.003), { up: [0, 0, 1] }), f, { up: true }) // prettier-ignore
  const t = Math.atan((lean + 0.048) / h)
  for (const g of [-1, 1]) {
    const mid = h * 0.66
    const z = g * (0.012 + ((lean + 0.048) * (h - mid)) / h)
    const way = { at: [0, mid, z] as V3, turn: [g > 0 ? -t : t, 0, 0] as V3 }
    b.put(plank(-w + 0.008, w - 0.008, -h * 0.28, h * 0.28, -0.008, 0.008, 0.004, 'z'), g > 0 ? { is: 'glaze', c: hex('#3f5a50') } : { is: 'glaze', c: hex('#f4eee0') }, way)
    b.put(plankAt(0, h * 0.28 + 0.01, 0, w + 0.014, 0.016, 0.014, 0.004), f, way)
    b.put(plankAt(0, -h * 0.28 - 0.01, g * 0.02, w + 0.014, 0.012, 0.034, 0.004), f, way)
    if (g < 0) continue
    // a sun, a house, a flower in chalk
    const chalk = [hex('#f0c04a'), hex('#f2ece0'), hex('#e58a78'), hex('#8fc0a0')]
    const art: Patch[] = [
      { p: circle(0.045, 9).map(([p, q]): P2 => [p - w * 0.5, q - h * 0.16]), c: chalk[0] },
      box(-0.02, 0.1, -0.02, 0.09, chalk[1]),
      { p: [[-0.04, -0.02], [0.12, -0.02], [0.04, -0.09]], c: chalk[2] },
      box(-w * 0.8, w * 0.8, 0.092, 0.1, chalk[3]),
      ...[0, 1, 2, 3, 4].map((k): Patch => ({ p: circle(0.013, 6).map(([p, q]): P2 => [w * 0.6 + p + Math.cos(k * 1.257) * 0.02, q + 0.01 + Math.sin(k * 1.257) * 0.02]), c: chalk[2] })),
      box(w * 0.6 - 0.003, w * 0.6 + 0.003, 0.03, 0.092, chalk[3]),
    ] // prettier-ignore
    b.own(
      sheet(art, 0.0092)
        .place([0, 0, 0], [Math.PI / 2, 0, 0])
        .place(way.at, way.turn),
      'hard',
    )
    b.put(plankAt(-0.06, -h * 0.28 + 0.007, 0.034, 0.024, 0.006, 0.006, 0.002), { is: 'glaze', c: chalk[1] }, way)
    b.put(plankAt(0.03, -h * 0.28 + 0.007, 0.03, 0.022, 0.006, 0.006, 0.002), { is: 'glaze', c: chalk[2] }, way)
  }
  b.solid(-w, w, 0, h, -lean, lean)
}
export const REST: Kind[] = [
  { id: 'rug', label: 'שטיח', group: 'small', layer: 'rug', w: [1.3, 2.1, 3.0], d: [0.9, 1.45, 2.1], h: [0.013, 0.013, 0.013], rows: ['cloth'], weight: 1.8, make: rug }, // prettier-ignore
  { id: 'curtains', label: 'וילונות', group: 'walls', layer: 'wall', hang: 0.02, w: [1.2, 1.7, 2.4], d: [0.1, 0.12, 0.15], h: [1.5, 2.15, 2.4], rows: ['cloth', 'metal'], make: curtains }, // prettier-ignore
  { id: 'mirror', label: 'מראה', group: 'walls', layer: 'wall', hang: 1.15, w: [0.45, 0.62, 0.9], d: [0.03, 0.03, 0.03], h: [0.6, 0.85, 1.2], rows: ['wood', 'paint', 'metal'], make: mirror }, // prettier-ignore
  { id: 'picture', label: 'תמונה', group: 'walls', layer: 'wall', hang: 1.3, w: [0.35, 0.62, 1.15], d: [0.03, 0.03, 0.03], h: [0.35, 0.52, 0.8], rows: ['extra', 'wood', 'metal'], weight: 1.2, make: picture }, // prettier-ignore
  { id: 'clock', label: 'שעון קיר', group: 'walls', layer: 'wall', hang: 1.5, w: [0.24, 0.32, 0.42], d: [0.09, 0.09, 0.09], h: [0.24, 0.4, 0.75], rows: ['wood', 'paint', 'metal'], weight: 0.8, make: wallClock }, // prettier-ignore
  { id: 'tallclock', label: 'שעון עומד', group: 'walls', layer: 'floor', w: [0.4, 0.45, 0.52], d: [0.24, 0.27, 0.31], h: [1.75, 1.95, 2.15], rows: ['wood', 'paint', 'metal'], weight: 0.6, make: tallClock }, // prettier-ignore
  { id: 'plant', label: 'עציץ', group: 'small', layer: 'floor', w: [0.4, 0.5, 0.7], d: [0.4, 0.5, 0.7], h: [0.55, 0.95, 1.6], rows: [], weight: 1.4, make: plant }, // prettier-ignore
  { id: 'urn', label: 'אגרטל גדול', group: 'small', layer: 'floor', w: [0.3, 0.36, 0.45], d: [0.3, 0.36, 0.45], h: [0.8, 1.05, 1.35], rows: [], weight: 0.7, make: urn }, // prettier-ignore
  { id: 'basket', label: 'סל', group: 'small', layer: 'floor', w: [0.32, 0.4, 0.52], d: [0.32, 0.4, 0.52], h: [0.22, 0.29, 0.38], rows: ['cloth'], weight: 0.8, make: basket }, // prettier-ignore
  { id: 'cushions', label: 'כריות רצפה', group: 'seats', layer: 'floor', w: [0.5, 0.6, 0.74], d: [0.5, 0.6, 0.74], h: [0.13, 0.26, 0.42], rows: ['cloth', 'pattern'], weight: 0.6, make: floorCushions }, // prettier-ignore
  { id: 'toys', label: 'צעצועים', group: 'small', layer: 'floor', w: [0.8, 0.95, 1.1], d: [0.45, 0.52, 0.6], h: [0.4, 0.4, 0.4], rows: ['wood'], weight: 0.7, make: toys }, // prettier-ignore
  { id: 'horse', label: 'סוס נדנדה', group: 'small', layer: 'floor', w: [0.3, 0.3, 0.3], d: [0.9, 0.9, 0.9], h: [0.68, 0.76, 0.88], rows: ['wood', 'paint', 'cloth'], weight: 0.6, make: horse }, // prettier-ignore
  { id: 'easel', label: 'לוח ציור', group: 'small', layer: 'floor', w: [0.5, 0.58, 0.7], d: [0.46, 0.46, 0.46], h: [0.95, 1.08, 1.25], rows: ['wood', 'paint'], weight: 0.5, make: easel }, // prettier-ignore
  { id: 'piano', label: 'פסנתר', group: 'small', layer: 'floor', w: [1.38, 1.46, 1.52], d: [0.56, 0.6, 0.64], h: [1.08, 1.18, 1.3], rows: ['dressed', 'wood', 'paint'], weight: 0.8, make: piano }, // prettier-ignore
  { id: 'screen', label: 'פרגוד', group: 'small', layer: 'floor', w: [1.2, 1.5, 1.8], d: [0.24, 0.24, 0.24], h: [1.55, 1.7, 1.85], rows: ['n', 'wood', 'paint', 'cloth', 'pattern'], weight: 0.6, make: screen }, // prettier-ignore
]
