import { mixRgb, noise3, rgb, Shape, smoothstep, type V3 } from '../../../src/lib/sculpt'
import { dice } from '../base/dice'
import type { Values } from '../base/rows'
import type { Thing } from '../base/thing'
import { rose, spike } from './bush'
import { add, atGround, ball, bent, clamp, cross, deep, GOLDEN, hex, pipe, round, shades, sizeOf, sub, thinMaterial, tone, unit } from './kit'

// What grows low: flowers (every one of rings of petals round a heart, told by how many, how wide, how open), grasses,
// reeds and canes, ferns, and what floats on water. Each a clump lit as one mass.

const num = (v: Values, k: string) => v[k] as number

/** A head's own frame: which way it looks, and two ways across it. */
type Frame = { at: V3; n: V3; x: V3; y: V3 }
const frame = (at: V3, n: V3): Frame => {
  const x = unit(cross(Math.abs(n[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], n))
  return { at, n, x, y: cross(n, x) }
}
const on = (f: Frame, a: number, r: number, up: number): V3 => add(add(add(f.at, f.x, Math.cos(a) * r), f.y, Math.sin(a) * r), f.n, up)

type Petal = {
  from: number
  /** its foot, up along the head's way */ base?: number
  long: number
  wide: number
  /** the way it sets out and the way its tip goes, up from flat (radians) */ rise: number
  tip: number
  /** where it is widest (0 to 1) */ belly: number
  steps: 1 | 2
  /** a round end, not a point */ blunt: number
}
/** One petal out of a head, curved from its foot to its tip. 2 or 4 triangles, one more with a blunt end. */
function petal(s: Shape, f: Frame, a: number, p: Petal, foot: V3, mid: V3, end: V3) {
  const line: [number, number][] = [[p.from, p.base ?? 0]]
  const n = p.steps + 1
  let [r, u] = [p.from, p.base ?? 0]
  for (let i = 0; i < n; i++) {
    const w = p.rise + (p.tip - p.rise) * ((i + 0.5) / n)
    const l = i < p.steps ? (p.long * p.belly * 1.15) / p.steps : p.long * (1 - p.belly * 1.15)
    r += Math.cos(w) * l
    u += Math.sin(w) * l
    line.push([r, u])
  }
  const side = add(add([0, 0, 0], f.x, -Math.sin(a)), f.y, Math.cos(a))
  const at = (i: number, w: number) => add(on(f, a, line[i][0], line[i][1]), side, w * p.wide)
  const a0 = s.vertex(...at(0, 0), foot, 0)
  let [l, q] = [
    s.vertex(...at(1, p.steps === 2 ? -0.42 : -0.5), mixRgb(foot, mid, p.steps === 2 ? 0.6 : 1), 0),
    s.vertex(...at(1, p.steps === 2 ? 0.42 : 0.5), mixRgb(foot, mid, p.steps === 2 ? 0.6 : 1), 0),
  ]
  // (its face, not its back, looks up and to the heart: that side is lit as the front)
  s.tri(a0, l, q)
  if (p.steps === 2) {
    const [l2, q2] = [s.vertex(...at(2, -0.5), mid, 0), s.vertex(...at(2, 0.5), mid, 0)]
    s.tri(l, l2, q)
    s.tri(q, l2, q2)
    ;[l, q] = [l2, q2]
  }
  if (p.blunt > 0.3) {
    const [e, h] = [s.vertex(...at(n, -0.26 * p.blunt), end, 0), s.vertex(...at(n, 0.26 * p.blunt), end, 0)]
    s.tri(l, e, q)
    s.tri(q, e, h)
  } else s.tri(l, s.vertex(...at(n, 0), end, 0), q)
}
/** A place on a bent line, `t` of the way from its first point to its last. */
const along = (line: readonly V3[], t: number): V3 => {
  const k = clamp(t) * (line.length - 1)
  const i = Math.min(line.length - 2, Math.floor(k))
  return add(line[i], sub(line[i + 1], line[i]), k - i)
}
/** A stem as a thin three-sided pipe. */
function stem(s: Shape, points: V3[], r: number, c: V3) {
  s.add(pipe(points, points.map((_, i) => r * (1 - (0.35 * i) / points.length)), { seg: 3, ends: ['open', 'open'] }).paint((_x, y) => mixRgb(tone(c, 0.6), c, smoothstep(0, 0.12, y)), 0)) // prettier-ignore
}
/** A long leaf from the ground: out and over. 5 triangles, 3 with `few`. */
export function strap(s: Shape, foot: V3, a: number, tall: number, out: number, wide: number, c0: V3, c1: V3, few = false, over = 0) {
  const side = round(a + Math.PI / 2, wide / 2)
  const line = few
    ? [foot, add(foot, round(a, out * 0.38, tall * 0.62)), add(foot, round(a, out, tall * (1 - over)))]
    : [foot, add(foot, round(a, out * 0.16, tall * 0.42)), add(foot, round(a, out * 0.5, tall * 0.86)), add(foot, round(a, out, tall * (1 - over)))]
  const n = line.length - 1
  let [l, r] = [s.vertex(...add(line[0], side, -0.6), c0, 0), s.vertex(...add(line[0], side, 0.6), c0, 0)]
  for (let i = 1; i <= n; i++) {
    const c = mixRgb(c0, c1, i / n)
    if (i === n) s.tri(l, r, s.vertex(...line[i], c, 0))
    else {
      const w = i === 1 ? 1 : 0.8
      const [l2, r2] = [s.vertex(...add(line[i], side, -w), c, 0), s.vertex(...add(line[i], side, w), c, 0)]
      s.tri(l, r, l2)
      s.tri(r, r2, l2)
      ;[l, r] = [l2, r2]
    }
  }
}
/** A whole flower for whoever stands far: a thin stalk, two leaves, and its colour at its height and as wide. About 10
 *  triangles. */
function farFlower(s: Shape, foot: V3, top: V3, r: number, tallHead: number, leaf: V3, c: readonly [V3, V3], heart: V3 | null, a: number) {
  const w = Math.max(r * 0.09, 0.004)
  for (const q of [0, Math.PI / 2])
    s.tri(s.vertex(...add(foot, round(a + q, w)), tone(leaf, 0.7), 0), s.vertex(...add(foot, round(a + q, -w)), tone(leaf, 0.7), 0), s.vertex(...add(top, [0, tallHead * 0.3, 0]), leaf, 0))
  for (const q of [0.6, 3.5])
    s.tri(
      s.vertex(...foot, tone(leaf, 0.75), 0),
      s.vertex(...add(add(foot, sub(top, foot), 0.35), round(a + q + 0.4, r * 0.7)), leaf, 0),
      s.vertex(...add(add(foot, sub(top, foot), 0.45), round(a + q - 0.2, r * 0.9)), tone(leaf, 1.15), 0),
    )
  const seg = 4
  const mid = Array.from({ length: seg }, (_, k) => s.vertex(...add(top, round(a + (k / seg) * Math.PI * 2, r, tallHead * 0.45)), k % 2 ? c[0] : c[1], 0))
  const under = s.vertex(...top, tone(c[0], 0.75), 0)
  const over = s.vertex(...add(top, [0, tallHead, 0]), heart ?? tone(c[1], 1.1), 0)
  for (let k = 0; k < seg; k++) {
    s.tri(under, mid[(k + 1) % seg], mid[k])
    s.tri(mid[k], mid[(k + 1) % seg], over)
  }
}
const low = (s: Shape) => {
  for (let k = 1; k < s.p.length; k += 3) s.p[k] = Math.max(s.p[k], 0)
  return s
}

// ───────────────────────────── flowers ─────────────────────────────

export function flower(v: Values, seed: number, fine = 1): Thing {
  const d = dice(seed).of('flower')
  const head = v.head as string
  // (from far off fewer stand for all of them)
  const all = v.flowers as number
  const n = fine < 0.5 ? Math.max(Math.min(2, all), Math.round(all * (0.35 + 1.2 * fine))) : all
  const H = num(v, 'flowerTall')
  const R = Math.min(num(v, 'headSize'), H * 0.5)
  const leaf = shades(hex(v.leaf), num(v, 'sun'))
  const g = shades(hex(v.bloom), 0.55)
  const inner = shades(hex(v.bloom2), 0.5)
  const heart = hex(v.heart)
  const s = new Shape()
  const budget = (390 * (0.12 + 0.88 * fine)) / n
  const spread = num(v, 'clump') * (0.35 + 0.65 * Math.sqrt(n / 5)) * Math.max(R * 2.2, H * 0.32)
  const petals = v.petals as number
  const open = num(v, 'open')
  const layers = Math.min(v.layers as number, n > 7 ? 1 : n > 4 ? 2 : 3)
  const lush = num(v, 'stemLeaves')
  for (let i = 0; i < n; i++) {
    const own = d.of(`flower ${i}`)
    const k = n === 1 ? 0 : Math.sqrt((i + 0.3) / n)
    const a = i * GOLDEN + own.bell() * 0.4
    const foot = round(a, spread * k * 0.55)
    const h = H * (1 - 0.3 * k * own.in(0.5, 1.1)) * own.in(0.9, 1.08)
    const r = R * own.in(0.82, 1.12)
    // a clump leans out from its middle; one alone a little its own way
    const lean = n === 1 ? own.in(0.02, 0.1) : 0.12 + 0.3 * k
    const top = add(foot, round(a, h * lean, h))
    if (fine < 0.32) {
      const lots = head === 'spire' || head === 'lavender' || head === 'bells'
      const see = lots ? 0.28 : 0 // (between the bells and spikelets of a tall head one sees through to green)
      const c = [mixRgb(deep(g, 0.42 + own.bell() * 0.1), leaf.mid, see), mixRgb(deep(g, 0.7), leaf.mid, see)] as const
      if (lots) farFlower(s, foot, add(foot, round(a, h * lean * 0.5, h * 0.5)), r * (head === 'bells' ? 0.5 : 0.45), h * (head === 'bells' ? 0.3 : 0.55), leaf.mid, c, null, a)
      else
        farFlower(
          s,
          foot,
          add(top, [0, -r * 0.3, 0]),
          r * (head === 'globe' || head === 'rose' || head === 'tulip' ? 0.75 : 0.95),
          r * (head === 'globe' || head === 'rose' || head === 'tulip' ? 1.3 : 0.45),
          leaf.mid,
          c,
          head === 'daisy' || head === 'sunflower' ? heart : null,
          a,
        )
      continue
    }
    const line = head === 'lavender' ? [foot, top] : bent([foot[0], 0, foot[2]], add(foot, round(a, h * lean * 0.2, h * 0.55)), top, budget > 90 ? 3 : 2)
    const over = add(top, round(a, h * 0.3, -h * 0.12))
    const arc = bent([foot[0], 0, foot[2]], add(top, round(a, -h * 0.06, h * 0.16)), over, n > 5 ? 4 : 5)
    const stemR = clamp(r * 0.1, 0.0035, 0.02) * (head === 'sunflower' ? 1.5 : 1)
    const shade = own.bell() * 0.12
    const [dark, mid, light] = [deep(g, clamp(0.26 + shade)), deep(g, clamp(0.5 + shade)), deep(g, clamp(0.74 + shade))]
    let left = budget - (line.length - 1) * 6
    // its leaves: up the stem, or out of the ground
    const leaves = Math.round(lush * Math.min(6, left / 22))
    for (let q = 0; q < leaves; q++) {
      const b = a + q * 2.4 + 0.8
      if (v.foot === 'blades') strap(s, add(foot, round(b, 0.01)), b, h * own.in(0.5, 0.78), h * own.in(0.12, 0.3), h * 0.085, deep(leaf, 0.2), deep(leaf, 0.75), left < 90)
      else {
        const t = v.foot === 'rosette' ? 0.02 : 0.2 + 0.5 * (q / Math.max(1, leaves))
        const at = along(head === 'bells' ? arc : line, head === 'bells' ? t * 0.6 : t)
        const l = h * (v.foot === 'rosette' ? 0.32 : 0.26 * (1.2 - t)) * own.in(0.85, 1.2)
        const w = round(b + Math.PI / 2, l * 0.26)
        const [f0, m, e] = [at, add(at, round(b, l * 0.5, l * 0.3)), add(at, round(b, l, v.foot === 'rosette' ? l * 0.12 : l * 0.16))]
        const [p, q0, q1, z] = [s.vertex(...f0, deep(leaf, 0.25), 0), s.vertex(...add(m, w), deep(leaf, 0.5), 0), s.vertex(...add(m, w, -1), deep(leaf, 0.6), 0), s.vertex(...e, deep(leaf, 0.85), 0)]
        s.tri(p, q0, q1)
        s.tri(q0, z, q1)
      }
      left -= v.foot === 'blades' ? (left < 90 ? 3 : 5) : 2
    }
    if (head === 'bells') {
      // an arching stem, a row of bells hanging under it
      stem(s, arc, stemR, leaf.mid)
      const many = Math.max(1, Math.min(6, Math.floor((left - 18) / 26)))
      for (let q = 0; q < many; q++) {
        const t = 0.52 + (0.46 * q) / Math.max(1, many - 1)
        const at = along(arc, t)
        const size = r * (1.15 - 0.45 * (q / many))
        const hang = add(at, round(a + (q % 2 ? 1.3 : -1.3), size * 0.35, -size * 0.25))
        const seg = left / many > 34 ? 6 : 5
        const rows: [number, number, V3][] = [[0.12, 0, leaf.mid], [0.42, -0.35, mid], [0.4 + 0.12 * open, -0.85, mid], [0.55 + 0.35 * open, -1.15, light]] // prettier-ignore
        s.tri(s.vertex(...at, leaf.mid, 0), s.vertex(...add(at, [0.004, 0, 0.004]), leaf.mid, 0), s.vertex(...add(hang, [0, 0, 0.12 * size]), leaf.mid, 0))
        const ids = rows.map(([rr, y, c], e) =>
          Array.from({ length: seg }, (_, z) => s.vertex(...add(hang, round((z / seg) * Math.PI * 2, rr * size * (e === 3 && z % 2 ? 0.86 : 1), y * size)), c, 0)),
        )
        for (let e = 0; e < 3; e++) {
          if (e === 0 && left / many < 34) continue
          for (let z = 0; z < seg; z++) {
            const j = (z + 1) % seg
            s.tri(ids[e][z], ids[e + 1][z], ids[e][j])
            s.tri(ids[e][j], ids[e + 1][z], ids[e + 1][j])
          }
        }
        if (left / many < 34) s.tri(s.vertex(...add(hang, [0, 0, 0.12 * size]), leaf.mid, 0), ids[1][0], ids[1][2])
      }
      continue
    }
    if (head === 'spire') {
      stem(s, line, stemR, leaf.mid)
      // a tall head of many small ones (lupin, delphinium)
      const many = Math.round(clamp(left / 2 - 2, 8, 46))
      for (let q = 0; q < many; q++) {
        const t = q / many
        const y = 0.42 + 0.6 * t
        const at = along(line, Math.min(1, y))
        const w = q * GOLDEN
        const size = r * (0.95 - 0.7 * t)
        const out = add(at, round(w, size, size * 0.18))
        const side = round(w + Math.PI / 2, size * 0.42)
        const c = deep(q % 3 ? g : inner, 0.4 + 0.45 * t + own.bell() * 0.12)
        const [p, l0, e, r0] = [
          s.vertex(...add(at, [0, -size * 0.1, 0]), tone(c, 0.6), 0),
          s.vertex(...add(add(at, sub(out, at), 0.6), side), c, 0),
          s.vertex(...add(out, [0, size * 0.35, 0]), tone(c, 1.35), 0),
          s.vertex(...add(add(at, sub(out, at), 0.6), side, -1), c, 0),
        ]
        s.tri(p, l0, e)
        s.tri(p, e, r0)
      }
      continue
    }
    if (head === 'lavender') {
      spike(s, foot, top, [0, 0, 0], r, 0.55, g, leaf.mid, Math.round(clamp(left / 2, 3, 9)), own)
      continue
    }
    stem(s, line, stemR, leaf.mid)
    const face: V3 = head === 'sunflower' ? unit(add(round(a, 1), [0, 0.55, 0])) : unit(add([0, 1, 0], round(a, 1), lean * (head === 'daisy' ? 1.6 : 0.8)))
    const f = frame(add(top, face, 0), face)
    const steps: 1 | 2 = left > petals * layers * 6 + 20 && head !== 'daisy' ? 2 : 1
    const ring = (many: number, turn: number, p: Partial<Petal>, c: [V3, V3, V3] = [dark, mid, light]) => {
      for (let q = 0; q < many; q++) {
        const t = turn + (q / many) * Math.PI * 2
        petal(
          s,
          f,
          t,
          { from: -r * 0.09, base: -r * 0.12, long: r * 1.15, wide: ((2 * Math.PI * r) / many) * 0.8, rise: 0.4, tip: 0.2, belly: 0.55, steps, blunt: num(v, 'blunt'), ...p },
          c[0],
          c[1],
          c[2],
        )
      }
    }
    const cup = 1.42 - open * 1.3
    // (petals kept to what there is room for)
    const per = (steps === 2 ? 4 : 2) + (num(v, 'blunt') > 0.3 ? 1 : 0)
    const fit = Math.max(3, Math.min(petals, Math.floor((left - 16) / per / layers)))
    if (head === 'daisy' || head === 'sunflower') {
      const disc = r * (head === 'sunflower' ? 0.5 : 0.3)
      for (let q = 0; q < layers; q++)
        ring(
          fit,
          (q * Math.PI) / fit,
          { from: disc * 0.5, base: disc * 0.12, long: r - disc * 0.5, wide: Math.min(r * 0.34, ((2 * Math.PI * r) / fit) * 0.72), rise: 0.35 * cup + q * 0.22, tip: 0.1 * cup - 0.12 + q * 0.18 },
          q ? [mid, light, light] : undefined,
        )
      const m = left > 90 ? 8 : 6
      const c = s.vertex(...add(f.at, f.n, disc * 0.62), tone(heart, 1.25), 0)
      const [e0, e1] = [0.62, 1].map((q, z) => Array.from({ length: m }, (_, w) => s.vertex(...on(f, (w / m) * Math.PI * 2, disc * q, disc * (z ? 0.05 : 0.5)), tone(heart, z ? 0.6 : 1), 0)))
      const under = s.vertex(...add(f.at, f.n, -disc * 0.35), leaf.mid, 0)
      for (let w = 0; w < m; w++) {
        const j = (w + 1) % m
        s.tri(c, e0[w], e0[j])
        s.tri(e0[w], e1[w], e0[j])
        s.tri(e0[j], e1[w], e1[j])
        s.tri(under, e1[j], e1[w])
      }
    } else if (head === 'tulip') {
      ring(3, 0, { long: r * 1.75, wide: r * 1.25, rise: 0.75 + 0.25 * cup, tip: 1.75 - open * 0.85, belly: 0.5 }, [mixRgb(dark, inner.mid, 0.5), mid, light])
      ring(3, Math.PI / 3, { long: r * 1.65, wide: r * 1.2, rise: 0.8 + 0.25 * cup, tip: 1.85 - open * 0.85, belly: 0.5 }, [mixRgb(dark, inner.mid, 0.5), tone(mid, 0.9), mid])
    } else if (head === 'poppy') {
      for (let q = 0; q < layers; q++)
        ring(Math.min(6, fit), q * 0.6, { long: r * (1.1 - q * 0.2), wide: r * 1.35, rise: 0.25 + cup * 0.55 + q * 0.25, tip: cup * 0.9 - 0.1, belly: 0.6, blunt: 1 }, [
          mixRgb(dark, inner.dark, 0.8),
          mid,
          light,
        ])
      s.add(ball(add(f.at, f.n, r * 0.1), [r * 0.17, r * 0.22, r * 0.17], heart, n > 6 ? 4 : 5, n > 6 ? 2 : 3))
    } else if (head === 'lily') {
      for (let q = 0; q < Math.min(2, layers); q++)
        ring(q ? 3 : Math.min(6, fit), q * 0.5, { long: r * 1.5, wide: r * 0.52, rise: 1.1 - open * 0.25, tip: 0.5 - open * 1.2, belly: 0.62, blunt: 0 }, [mixRgb(mid, inner.mid, 0.7), mid, light])
      for (let q = 0; q < 3; q++) {
        const t = q * 2.1 + 0.4
        const e = on(f, t, r * 0.22, r * 0.95)
        s.tri(s.vertex(...on(f, t + Math.PI, r * 0.1, -r * 0.15), inner.light, 0), s.vertex(...on(f, t + 0.9, r * 0.05, r * 0.4), inner.light, 0), s.vertex(...e, heart, 0))
      }
    } else if (head === 'iris') {
      // three stand up round the heart, three hang out and down
      ring(3, 0.2, { long: r * 1.45, wide: r * 0.95, rise: 1.25, tip: 1.75, belly: 0.55, blunt: 0.6 }, [mid, light, light])
      ring(3, 0.2 + Math.PI / 3, { long: r * 1.6, wide: r * 0.9, rise: 0.75, tip: -1.25, belly: 0.6, blunt: 0.7 }, [inner.light, mid, dark])
    } else if (head === 'thistle') {
      s.add(ball(add(f.at, f.n, r * 0.35), [r * 0.52, r * 0.55, r * 0.52], leaf.mid, 6, 4))
      const many = Math.max(6, Math.min(16, Math.floor((left - 40) / 2)))
      for (let q = 0; q < many; q++) ring(1, q * GOLDEN, { long: r * 1.3, wide: r * 0.24, rise: 0.75 + 0.65 * (q / many), tip: 0.95 + 0.6 * (q / many), belly: 0.6, steps: 1, blunt: 0 })
      // (its brush stands on the ball)
    } else if (head === 'globe') {
      const c = add(f.at, f.n, r * 0.42)
      const many = Math.round(clamp((left - 24) / 2, 12, 70))
      s.add(ball(c, r * 0.55, dark, 6, 3))
      for (let q = 0; q < many; q++) {
        const y = 1 - (2 * (q + 0.5)) / many
        const h2 = Math.sqrt(1 - y * y)
        const w = add(round(q * GOLDEN, h2), [0, y, 0])
        const b = frame(add(c, w, r * 0.28), w)
        petal(s, b, q, { from: 0, long: r * 0.78, wide: r * 0.34, rise: 1.1, tip: 0.7, belly: 0.6, steps: 1, blunt: 0 }, dark, mid, light)
      }
    } else if (head === 'rose') rose(s, add(f.at, f.n, r * 0.14), f.n, r, { dark, mid, light }, own() * 6, left > 60 ? 4 : 3)
  }
  low(s)
  const size = sizeOf(s)
  return {
    parts: {
      flowers: { is: 'leaf', shape: s, material: thinMaterial(false), castShadow: H > 0.35, soft: { centre: [0, -H * 0.4, 0], radii: [size[0] * 1.2 + 0.05, H * 1.5, size[2] * 1.2 + 0.05], k: 0.5 } },
    },
    size,
    sway: { flowers: 0.1 },
  }
}

// ───────────────────────────── grasses ─────────────────────────────

export function grass(v: Values, seed: number, fine = 1): Thing {
  const d = dice(seed).of('grass')
  const H = num(v, 'grassTall')
  const n = Math.round((v.blades as number) * (0.35 + 0.65 * fine))
  const wide = num(v, 'grassWide') * H
  const over = num(v, 'arch')
  const g = shades(hex(v.leaf), num(v, 'sun'))
  const tip = shades(hex(v.leaf2), num(v, 'sun'))
  const mixed = num(v, 'mixed')
  const s = new Shape()
  // (fewer blades are a little wider ones)
  const w = clamp(H * num(v, 'bladeWide'), 0.01, 0.07) * (fine < 0.5 ? 1.3 : 1)
  for (let i = 0; i < n; i++) {
    const k = Math.sqrt((i + 0.5) / n)
    const a = i * GOLDEN + d.bell() * 0.5
    const h = H * (1 - 0.45 * k * k) * d.in(0.72, 1.1)
    const c = d.in(0.35, 0.65)
    strap(
      s,
      round(a, wide * 0.24 * k),
      a + d.bell() * 0.7,
      h,
      wide * (0.12 + 0.72 * k) * d.in(0.8, 1.2),
      w * d.in(0.8, 1.2),
      mixRgb(deep(g, 0.16), deep(tip, 0.2), mixed * 0.6),
      mixRgb(deep(g, c + 0.3), deep(tip, c + 0.35), mixed * d.in(0.6, 1.2)),
      (v.blades as number) > 45 || H < 0.35 || fine < 0.5,
      over * 0.75 * k,
    )
  }
  const head = v.ears as string
  const many = head === 'none' ? 0 : Math.round((v.earMany as number) * (0.3 + 0.7 * fine))
  const plain = fine < 0.32
  const ear = shades(hex(v.earColour), 0.6)
  for (let i = 0; i < many; i++) {
    const a = i * GOLDEN + 1
    const k = Math.sqrt((i + 0.4) / many)
    const h = H * d.in(1.15, 1.4) * (1 - 0.14 * k)
    const foot = round(a, wide * 0.2 * k)
    const top = add(foot, round(a, wide * 0.42 * k + H * 0.04, h))
    const line = bent(foot, add(foot, round(a, wide * 0.05, h * 0.6)), top, 2)
    const stalk = tone(mixRgb(tip.mid, ear.mid, 0.2), 0.62)
    // (a thin strap that turns on its way up, so it is seen from every side, and ends inside the ear)
    const thin = Math.max(w * 0.22, H * 0.021)
    const [e, e2] = [0.4, 1.9].map((q) => [round(a + q, thin), round(a + q, -thin)])
    const [p0, p1, q0, q1] = [
      s.vertex(...add(line[0], e[0]), stalk, 0),
      s.vertex(...add(line[0], e[1]), stalk, 0),
      s.vertex(...add(line[1], e2[0]), stalk, 0),
      s.vertex(...add(line[1], e2[1]), stalk, 0),
    ]
    s.tri(p0, p1, q0)
    s.tri(p1, q1, q0)
    const el = H * (head === 'plume' ? 0.46 : head === 'ear' ? 0.17 : 0.24)
    const way = unit(add(sub(line[2], line[1]), round(a, H * 0.1)))
    // (no point at its top: a stalk that thins to nothing leaves its ear in the air)
    const into = head === 'tail' ? add(line[2], [0, el * 0.4, 0]) : add(line[2], way, el * 0.4)
    const [t0, t1] = [s.vertex(...add(into, e2[0], 0.7), stalk, 0), s.vertex(...add(into, e2[1], 0.7), stalk, 0)]
    s.tri(q0, q1, t0)
    s.tri(q1, t1, t0)
    const side = unit(cross(way, round(a, 1)), [1, 0, 0])
    const other = cross(way, side)
    const ew = head === 'plume' ? H * 0.07 : head === 'ear' ? H * 0.02 : H * 0.032
    if (head === 'tail') {
      s.add(ball(add(line[2], [0, el * 0.5, 0]), [ew, el * 0.62, ew], ear.mid, plain ? 3 : many > 8 ? 4 : 5, plain ? 2 : many > 8 ? 3 : 4, 1.35))
      continue
    }
    // two leaves crossed (an ear) or feathered out (a plume)
    const steps = plain ? 2 : head === 'plume' ? 4 : 3
    for (const x of head === 'plume' && !plain ? [side, other, unit(add(side, other)), unit(add(side, other, -1))] : [side, other]) {
      let [l, r] = [s.vertex(...line[2], ear.dark, 0), -1]
      r = l
      for (let q = 1; q <= steps; q++) {
        const t = q / steps
        const c = add(add(line[2], way, el * t), round(a, head === 'plume' ? el * 0.3 * t * t : 0))
        const ww = ew * (q === steps ? 0 : Math.sin(Math.PI * (0.18 + 0.72 * t)) * (q % 2 ? 1 : 0.86))
        const col = deep(ear, 0.4 + 0.5 * t)
        if (q === steps) s.tri(l, r, s.vertex(...c, col, 0))
        else {
          const [l2, r2] = [s.vertex(...add(c, x, -ww), col, 0), s.vertex(...add(c, x, ww), col, 0)]
          if (q === 1) s.tri(l, r2, l2)
          else {
            s.tri(l, r, l2)
            s.tri(r, r2, l2)
          }
          ;[l, r] = [l2, r2]
        }
      }
    }
  }
  low(s)
  return {
    parts: { grass: { is: 'leaf', shape: s, material: thinMaterial(false), castShadow: H > 0.5, soft: { centre: [0, -H * 0.7, 0], radii: [wide * 0.9 + 0.05, H * 1.5, wide * 0.9 + 0.05], k: 0.85 } } },
    size: sizeOf(s),
    sway: { grass: 0.16 },
  }
}

// ───────────────────────────── reeds, cat's-tails, papyrus, bamboo ─────────────────────────────

export function reeds(v: Values, seed: number, fine = 1): Thing {
  const d = dice(seed).of('reeds')
  const form = v.reedForm as string
  const H = num(v, 'reedTall')
  const n = v.reedMany as number
  const g = shades(hex(v.leaf), num(v, 'sun'))
  const g2 = shades(hex(v.leaf2), num(v, 'sun'))
  const s = new Shape()
  const wide = num(v, 'reedWide') * H * 0.5
  const col = (k: number) => mixRgb(deep(g, clamp(k)), deep(g2, clamp(k)), num(v, 'mixed') * d())
  if (form === 'bamboo') {
    const canes = new Shape()
    for (let i = 0; i < n; i++) {
      const a = i * GOLDEN + d.bell() * 0.3
      const k = Math.sqrt((i + 0.3) / n)
      const h = H * d.in(0.72, 1.04) * (1 - 0.18 * k)
      const r = clamp(H * 0.0075, 0.012, 0.045) * d.in(0.8, 1.15)
      const foot = round(a, wide * 0.42 * k)
      const top = add(foot, round(a, h * (0.05 + 0.2 * k), h))
      const joints = Math.max(3, Math.min(n > 8 ? 4 : 6, Math.round((h / 0.55) * (0.4 + 0.6 * fine))))
      const line = bent([foot[0], -0.015, foot[2]], add(foot, round(a, h * 0.02 * k, h * 0.6)), top, joints)
      // (a ring at every joint: two rings close together, the upper one wider)
      const pts: V3[] = []
      const rs: number[] = []
      line.forEach((p, q) => {
        pts.push(p)
        rs.push(q === joints ? r * 0.35 : r * (1 - (0.5 * q) / joints))
        if (q && q < joints) {
          pts.push(add(p, unit(sub(line[q + 1], p)), r * 1.1))
          rs.push(rs[rs.length - 1] * 1.32)
        }
      })
      const cane = pipe(pts, rs, { seg: n > 8 ? 4 : 5, ends: ['open', 'point'], foot: -0.015 })
      const base = col(0.5 + d.bell() * 0.2)
      cane.paint((_x, y, _z, q) => mixRgb(tone(base, 0.75 + 0.4 * (y / H)), g2.light, Math.floor(q / (n > 8 ? 4 : 5)) % 2 === 0 && q > 5 ? 0.45 : 0), 0)
      canes.add(cane)
      const sprays = Math.round((9 * fine * (7 / Math.max(7, n)) + 2) * (0.6 + 0.4 * d()))
      for (let q = 0; q < sprays; q++) {
        const t = 0.42 + 0.58 * ((q + d() * 0.6) / sprays)
        const p = along(line, t)
        const w = q * GOLDEN + i
        const l = H * d.in(0.1, 0.17) * (1.15 - 0.4 * t)
        const twig = add(p, round(w, l * 0.35, l * 0.12))
        for (const e of [-0.6, 0, 0.6]) {
          const c = col(0.5 + 0.35 * d())
          const way = round(w + e, l, -l * (0.22 + 0.2 * Math.abs(e)))
          const side = round(w + e + 1.57, l * 0.085)
          const m = add(twig, way, 0.35)
          const [p0, x, y, z] = [
            s.vertex(...add(p, round(w, -r * 0.6)), tone(c, 0.7), 0),
            s.vertex(...add(m, side), c, 0),
            s.vertex(...add(m, side, -1), c, 0),
            s.vertex(...add(twig, way), tone(c, 1.25), 0),
          ]
          s.tri(p0, x, y)
          s.tri(x, z, y)
        }
      }
    }
    atGround(canes, -0.015)
    return {
      parts: {
        canes: { is: 'bark', shape: canes, material: { roughness: 0.55 } },
        leaves: { is: 'leaf', shape: s, material: thinMaterial(false), soft: { centre: [0, H * 0.45, 0], radii: [wide + H * 0.1, H * 0.6, wide + H * 0.1], k: 0.7 } },
      },
      size: sizeOf(s, canes),
      solids: [{ at: [0, 0.9, 0], half: [wide * 0.35, 0.9, wide * 0.35] }],
      sway: { leaves: 0.06, canes: 0.015 },
    }
  }
  for (let i = 0; i < n; i++) {
    const a = i * GOLDEN + d.bell() * 0.4
    const k = Math.sqrt((i + 0.4) / n)
    const h = H * d.in(0.78, 1.05) * (1 - 0.12 * k)
    const foot = round(a, wide * 0.6 * k)
    const top = add(foot, round(a, h * (form === 'papyrus' ? 0.1 + 0.22 * k : 0.06 + 0.08 * k), h))
    const line = bent(foot, add(foot, round(a, 0, h * 0.6)), top, 2)
    const r = clamp(H * 0.006, 0.004, 0.014)
    if (form !== 'papyrus') {
      // (long blades beside each stalk)
      const blades = Math.max(2, Math.round((form === 'cattail' ? 4 : 5) * Math.min(1, 9 / n) * fine))
      for (let q = 0; q < blades; q++)
        strap(s, add(foot, round(a + q * 1.7, wide * 0.12)), a + q * 2.1 + d(), h * d.in(0.62, 0.95), h * d.in(0.08, 0.3), H * 0.022, col(0.12), col(0.75), false, d.yes(0.3) ? 0.18 : 0)
    }
    if (form === 'cattail' && i > n * 0.75) continue
    // (a reed's stalk goes on up through its plume)
    if (form === 'reed') line.push(add(line[2], unit(sub(line[2], line[1])), H * 0.09))
    s.add(pipe(line, [r, r * 0.9, r * 0.75, r * 0.3], { seg: 3, ends: ['open', 'open'], foot: 0 }).fill(col(form === 'papyrus' ? 0.6 : 0.5), 0))
    if (form === 'cattail') {
      const way = unit(sub(line[2], line[1]))
      const l = H * 0.12
      const at = (t: number) => add(line[2], way, l * t)
      s.add(pipe([at(-0.12), at(0), at(0.9), at(1.05)], [r * 0.5, r * 2.5, r * 2.4, r * 0.4], { seg: 6, ends: ['open', 'point'] }).fill(rgb(0x5a3b24), 0))
      s.add(pipe([at(0.98), at(1.55)], [r * 0.6, r * 0.2], { seg: 3 }).fill(rgb(0xb79a5c), 0))
    } else if (form === 'papyrus') {
      // a mop of threads, their ends hanging
      const many = Math.round(clamp((26 * 9) / n, 12, 30) * (0.5 + 0.5 * fine))
      const l = H * d.in(0.13, 0.19)
      for (let q = 0; q < many; q++) {
        const y = 1 - 1.15 * ((q + 0.5) / many)
        const w = add(round(q * GOLDEN, Math.sqrt(1 - Math.min(1, y * y))), [0, y, 0])
        const m = add(top, w, l * 0.62)
        const e = add(add(top, w, l), [0, -l * 0.35 * (1 - Math.max(0, y)), 0])
        const side = unit(cross(w, [0, 1, 0]), [1, 0, 0])
        const [p0, x, z, t] = [s.vertex(...top, col(0.3), 0), s.vertex(...add(m, side, l * 0.035), col(0.6), 0), s.vertex(...add(m, side, -l * 0.035), col(0.6), 0), s.vertex(...e, col(0.95), 0)]
        s.tri(p0, x, z)
        s.tri(x, t, z)
      }
    } else {
      // a loose brown plume leaning with the wind
      const plume = shades(rgb(0xa98a62), 0.5)
      for (let q = 0; q < 7; q++) {
        const t = q / 7
        const p = add(line[2], unit(sub(line[2], line[1])), H * 0.13 * (t - 0.2) - 0.002)
        const w = add(round(a + (q % 2 ? 0.8 : -0.8) + d.bell(), H * 0.05 * (1 - t * 0.5)), [0, H * 0.055, 0])
        const side = unit(cross(w, [0, 1, 0]), [1, 0, 0])
        const [p0, x, e, z] = [
          s.vertex(...p, plume.dark, 0),
          s.vertex(...add(add(p, w, 0.55), side, H * 0.009), plume.mid, 0),
          s.vertex(...add(p, w), plume.light, 0),
          s.vertex(...add(add(p, w, 0.55), side, -H * 0.009), plume.mid, 0),
        ]
        s.tri(p0, x, e)
        s.tri(p0, e, z)
      }
    }
  }
  low(s)
  return {
    parts: { reeds: { is: 'leaf', shape: s, material: thinMaterial(false), castShadow: H > 0.9, soft: { centre: [0, -H * 0.2, 0], radii: [wide * 1.4 + 0.05, H * 1.2, wide * 1.4 + 0.05], k: 0.6 } } },
    size: sizeOf(s),
    sway: { reeds: 0.1 },
  }
}

// ───────────────────────────── ferns ─────────────────────────────

export function fern(v: Values, seed: number, fine = 1): Thing {
  const d = dice(seed).of('fern')
  const n = v.fernMany as number
  const L = num(v, 'fernLong')
  const trunk = num(v, 'fernTrunk')
  const g = shades(hex(v.leaf), num(v, 'sun'))
  const g2 = shades(hex(v.leaf2), num(v, 'sun'))
  const s = new Shape()
  const pairs = Math.max(4, Math.round(clamp(440 / n / 2, 6, 15) * (0.4 + 0.6 * fine)))
  const head: V3 = [0, trunk, 0]
  for (let i = 0; i < n; i++) {
    const inner = i < n * 0.35
    const a = i * GOLDEN + d.bell() * 0.2
    const rise = inner ? 1.25 : 0.95 - 0.25 * num(v, 'arch')
    const fall = (inner ? 0.9 : 1.35) + num(v, 'arch') * 0.7
    const l = L * (inner ? 0.72 : 1) * d.in(0.85, 1.1)
    const hue = num(v, 'mixed') * d()
    const col = (k: number) => mixRgb(deep(g, clamp(k)), deep(g2, clamp(k)), hue)
    frond(s, add(head, round(a, trunk ? 0.03 : 0.015)), a, rise, fall, l, pairs, l * num(v, 'fernWide') * 0.5, col, 0.45 + d.bell() * 0.12)
  }
  // young ones, still rolled up
  const curls = v.curls as number
  for (let i = 0; i < curls; i++) {
    const a = i * GOLDEN + 2
    const h = L * d.in(0.35, 0.55)
    const c = L * 0.05
    const top = add(head, round(a, L * 0.06, h))
    const pts: V3[] = [add(head, [0, trunk ? -0.02 : -0.01, 0]), add(head, round(a, L * 0.03, h * 0.6)), top]
    for (let q = 0; q < 5; q++) {
      const w = 0.4 + q * 1.15
      const r = c * (1 - q * 0.16)
      pts.push(add(add(top, round(a, c)), round(a, -Math.cos(w) * r, Math.sin(w) * r)))
    }
    s.add(pipe(pts, pts.map((_, q) => L * 0.016 * (1 - q * 0.09)), { seg: 4, ends: ['open', 'point'], ...(trunk ? {} : { foot: 0 }) }).fill(deep(g2, 0.75), 0)) // prettier-ignore
  }
  const parts: Thing['parts'] = {}
  if (trunk > 0.02) {
    const w = clamp(trunk * 0.07, 0.05, 0.12)
    parts.trunk = {
      is: 'bark',
      shape: pipe([[0, -0.015, 0], [0.02, trunk * 0.3, 0], [0, trunk * 0.7, 0.02], [0, trunk + 0.02, 0]], [w * 1.3, w, w * 0.95, w * 1.15], { seg: 7, ends: ['open', 'flat'], cut: () => rgb(0x4a3524) }).paint((x, y, z) => mixRgb(rgb(0x5b4230), rgb(0x3b2a1e), noise3(x * 20, y * 9, z * 20, seed)), 0).surface(1), // prettier-ignore
      material: { roughness: 0.95, surface: { kind: 'shingle', size: 0.6, tone: 0.8, bump: 1.6 } },
    }
  }
  low(s)
  parts.fronds = { is: 'leaf', shape: s, material: thinMaterial(false), castShadow: L > 0.5, soft: { centre: [0, trunk - L * 0.35, 0], radii: [L * 1.1, L * 0.95, L * 1.1], k: 0.55 } }
  return { parts, size: sizeOf(...Object.values(parts).map((q) => q.shape)), solids: trunk > 0.4 ? [{ at: [0, trunk / 2, 0], half: [0.14, trunk / 2, 0.14] }] : [], sway: { fronds: 0.07 } }
}
/** A frond of leaflets, each a triangle, longest a third of the way out. */
export function frond(s: Shape, at: V3, a: number, rise: number, fall: number, l: number, pairs: number, wide: number, col: (g: number) => V3, g: number) {
  const [out, side] = [round(a, 1), round(a + Math.PI / 2, 1)]
  let p = at
  let last = s.vertex(...p, col(g * 0.4), 0)
  for (let i = 0; i < pairs; i++) {
    const u = (i + 0.5) / pairs
    const w = rise - fall * u
    const way: V3 = add([0, Math.sin(w), 0], out, Math.cos(w))
    const q = add(p, way, (l / pairs) * (i === 0 ? 1.6 : 0.95))
    const next = s.vertex(...q, col(g * (0.7 + 0.3 * u)), 0)
    const half = wide * (i === 0 ? 0.08 : i === pairs - 1 ? 0.12 : (1 - u) ** 0.75 * (0.35 + 0.65 * smoothstep(0, 0.22, u)) * 1.25)
    const over = cross(way, side)
    for (const k of [-1, 1]) {
      const t = s.vertex(...add(add(add(q, side, k * half), way, half * 0.3), over, half * 0.18), col(g + 0.18 + 0.12 * u), 0)
      if (k > 0) s.tri(last, t, next)
      else s.tri(last, next, t)
    }
    last = next
    p = q
  }
}

// ───────────────────────────── on the water ─────────────────────────────

/** Water lilies: pads on the water (y 0), flowers between them, and a lotus' leaves standing out of it. */
export function waterLily(v: Values, seed: number): Thing {
  const d = dice(seed).of('lily')
  const n = v.pads as number
  const R = num(v, 'padSize')
  const g = shades(hex(v.leaf), num(v, 'sun'))
  const g2 = shades(hex(v.leaf2), num(v, 'sun'))
  const b = shades(hex(v.bloom), 0.7)
  const s = new Shape()
  const spots: [number, number, number][] = []
  for (let i = 0; i < n; i++) {
    const r = R * d.in(0.62, 1.1)
    const a = i * GOLDEN + d.bell() * 0.3
    let out = i ? R * 0.9 : 0
    // (out from the middle until it lies free of the others)
    while (spots.some(([x, z, q]) => Math.hypot(Math.sin(a) * out - x, Math.cos(a) * out - z) < (r + q) * 1.02)) out += R * 0.12
    spots.push([Math.sin(a) * out, Math.cos(a) * out, r])
  }
  const raised = num(v, 'raised')
  const pad = (at: V3, r: number, turn: number, dish: number, tip: V3) => {
    const seg = 9
    const k = d()
    const col = (q: number) => mixRgb(deep(g, q), deep(g2, q), num(v, 'mixed') * k)
    const c = s.vertex(...at, col(0.75), 0)
    // (a notch where its stalk is: the round stops a slice short)
    const ring = Array.from({ length: seg + 1 }, (_, i) => {
      const a = turn + 0.22 + (i / seg) * (Math.PI * 2 - 0.44)
      const p = add(at, round(a, r * (1 + 0.05 * Math.sin(a * 5 + turn))))
      return s.vertex(p[0], p[1] + dish * r * (1 + 0.25 * Math.sin(a * 3)) + (p[0] - at[0]) * tip[0] + (p[2] - at[2]) * tip[2], p[2], tone(col(0.38 + 0.25 * d()), 1), 0)
    })
    for (let i = 0; i < seg; i++) s.tri(c, ring[i], ring[i + 1])
  }
  spots.forEach(([x, z, r], i) => {
    if (i / n < raised) {
      const h = R * d.in(0.9, 1.9)
      const top: V3 = [x * 1.08, h, z * 1.08]
      s.add(pipe([[x, 0, z], [x * 1.02, h * 0.5, z * 1.02], [top[0], h + 0.004, top[2]]], [R * 0.045, R * 0.04, R * 0.04], { seg: 3, ends: ['open', 'open'] }).fill(g.mid, 0)) // prettier-ignore
      pad(top, r * 0.95, d() * 6, 0.22, [d.bell() * 0.3, 0, d.bell() * 0.3])
    } else pad([x, 0.0015, z], r, d() * 6, 0.02, [0, 0, 0])
  })
  const many = Math.min(n, v.lilies as number)
  for (let i = 0; i < many; i++) {
    const [x, z, r] = spots[n - 1 - i]
    const a = Math.atan2(x, z) + 2.4
    const up = i / Math.max(1, many) < raised ? R * d.in(1.2, 2.2) : 0
    const at: V3 = [x + Math.sin(a) * r * 0.5, up + 0.004, z + Math.cos(a) * r * 0.5]
    if (up)
      s.add(
        pipe(
          [
            [at[0], 0, at[2]],
            [at[0], up + 0.01, at[2]],
          ],
          [R * 0.04, R * 0.035],
          { seg: 3, ends: ['open', 'open'] },
        ).fill(g.mid, 0),
      )
    const f = frame(at, [0, 1, 0])
    const size = R * 0.6 * d.in(0.85, 1.15)
    const o = num(v, 'open')
    ;[
      [8, 0.35, 0],
      [7, 0.75, 0.3],
      [5, 1.15, 0.7],
    ].forEach(([k, rise, turn], row) => {
      // prettier-ignore
      for (let q = 0; q < k; q++) petal(s, f, turn + (q / k) * Math.PI * 2, { from: -size * 0.05, base: -size * 0.05, long: size * (1.12 - row * 0.16), wide: size * 0.44, rise: rise * (1.35 - 0.6 * o), tip: rise * (1.35 - 0.6 * o) + 0.45, belly: 0.55, steps: 1, blunt: 0 }, mixRgb(b.dark, b.mid, 0.6), b.mid, tone(b.light, 1.15))
    })
    s.add(ball(add(at, [0, size * 0.16, 0]), [size * 0.2, size * 0.24, size * 0.2], rgb(0xf0c040), 5, 3))
  }
  low(s)
  return { parts: { lily: { is: 'leaf', shape: s, material: { ...thinMaterial(false), roughness: 0.5 }, castShadow: raised > 0.2 } }, size: sizeOf(s), sway: { lily: 0.012 } }
}
