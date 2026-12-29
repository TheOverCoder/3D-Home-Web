import { merge, mixRgb, noise3, rgb, Shape, type V3 } from '../../../src/lib/sculpt'
import { box, cuboid } from '../../../src/models/boxes'
import { dice } from '../base/dice'
import type { Values } from '../base/rows'
import type { Mark, Thing } from '../base/thing'
import { outside, rose, smallFlower } from './bush'
import { canopy, stalk } from './crown'
import {
  add,
  atGround,
  ball,
  clamp,
  cross,
  deep,
  dot,
  fringe,
  GOLDEN,
  hex,
  leafMaterial,
  leafOn,
  len,
  lumps,
  pipe,
  round,
  shades,
  sizeOf,
  sub,
  tone,
  unit,
  type Skin,
  type LeafKind,
  type Mass,
} from './kit'

// What climbs: stems wound up a post, over an arch, across a pergola or a lattice, leaves along them, thick where they
// have grown long enough, and what hangs from them (flowers, bunches of grapes, wisteria's tails).

const num = (v: Values, k: string) => v[k] as number

export function vine(v: Values, seed: number, fine = 1): Thing {
  const d = dice(seed).of('vine')
  const on = v.vineOn as string
  const H = num(v, 'vineTall')
  const W = num(v, 'vineWide') * 0.5
  const cover = num(v, 'cover')
  const c = hex(v.supportColour)
  const wood = new Shape()
  const bar = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k = 1) => wood.add(cuboid(box(x0, x1, y0, y1, z0, z1), { color: tone(c, k), surface: 1 }))
  const marks: Mark[] = []
  const solids: Thing['solids'] = []
  /** the ways the stems take, and where each way is thick with leaves (from this share of it on) */
  const ways: { line: V3[]; from: number }[] = []
  const wind = (x: number, z: number, y0: number, y1: number, r: number, turns: number, start: number) =>
    Array.from({ length: Math.max(6, Math.round(turns * 6)) + 1 }, (_, i, l = Math.max(6, Math.round(turns * 6))) =>
      add([x, y0 + (y1 - y0) * (i / l), z], round(start + (i / l) * turns * Math.PI * 2, r)),
    )
  const D = on === 'pergola' ? W * 0.8 : 0.3
  const p = 0.05
  if (on === 'post') {
    bar(-p, p, 0, H, -p, p)
    bar(-p * 1.5, p * 1.5, H, H + 0.05, -p * 1.5, p * 1.5, 1.15)
    bar(-Math.min(W, 0.5), Math.min(W, 0.5), H * 0.84, H * 0.84 + 0.06, -0.03, 0.03, 0.95)
    for (let i = 0; i < 3; i++) ways.push({ line: wind(0, 0, 0, H * (1 - 0.12 * i), p * 1.6, H * 0.8, (i / 3) * 6.28 + d()), from: 0.35 + 0.1 * i })
    solids.push({ at: [0, H / 2, 0], half: [0.1, H / 2, 0.1] })
  } else if (on === 'trellis') {
    // a lattice between two posts
    bar(-W, -W + 0.08, 0, H, -0.04, 0.04)
    bar(W - 0.08, W, 0, H, -0.04, 0.04)
    bar(-W, W, H - 0.02, H + 0.05, -0.05, 0.05, 1.12)
    const n = Math.max(3, Math.round((W * 2) / 0.36))
    const m = Math.max(3, Math.round(H / 0.42))
    for (let i = 1; i < n; i++) bar(-W + (2 * W * i) / n - 0.015, -W + (2 * W * i) / n + 0.015, 0.1, H, -0.012, 0.012, 0.9)
    for (let i = 0; i < m; i++) bar(-W + 0.04, W - 0.04, 0.12 + ((H - 0.12) * i) / m, 0.15 + ((H - 0.12) * i) / m, -0.02, 0.02, 1.05)
    const stems = 5
    for (let i = 0; i < stems; i++) {
      const a = (i / (stems - 1) - 0.5) * 2
      const s = i % 2 ? 1 : -1
      ways.push({
        line: Array.from({ length: 8 }, (_, k) => [a * W * (0.25 + 0.68 * Math.min(1, k / 6)) + 0.06 * Math.sin(k * 2 + i), (H * (0.8 + 0.2 * d()) * k) / 7, s * 0.032 * Math.cos(k * 1.7)] as V3),
        from: 0.3,
      })
    }
    solids.push({ at: [0, H / 2, 0], half: [W, H / 2, 0.1] })
  } else {
    const arch = on === 'arch'
    const zs = [-D, D]
    const top = arch ? H - W : H
    for (const z of zs) {
      for (const x of [-W, W]) {
        bar(x - p, x + p, 0, top + (arch ? 0.02 : 0), z - p, z + p)
        solids.push({ at: [x, top / 2, z], half: [p * 1.5, top / 2, p * 1.5] })
        ways.push({ line: wind(x, z, 0, top, p * 1.5, H * 0.5, d() * 6), from: 0.4 })
      }
      if (arch) {
        // (an even number of steps: a rung lies on every second corner)
        const n = 10
        const pts = Array.from({ length: n + 1 }, (_, i) => [-Math.cos((i / n) * Math.PI) * W, top + Math.sin((i / n) * Math.PI) * W, z] as V3)
        wood.add(pipe(pts, pts.map(() => p * 1.15), { seg: 4, ends: ['flat', 'flat'], cut: () => c }).fill(tone(c, 1.05), 0)) // prettier-ignore
        ways.push({ line: pts.map((q, i) => add(q, unit(sub(q, [0, top, z])), p * (0.9 + 0.6 * Math.sin(i * 1.3)))), from: 0 })
      } else {
        bar(-W - 0.2, W + 0.2, H, H + 0.1, z - 0.04, z + 0.04, 1.08)
        ways.push({ line: Array.from({ length: 8 }, (_, i) => [-W - 0.1 + ((2 * W + 0.2) * i) / 7, H + 0.11, z + 0.03 * Math.sin(i * 2)] as V3), from: 0 })
      }
    }
    if (arch) {
      const rungs = 5
      for (let i = 0; i < rungs; i++) {
        const a = ((i * 2 + 1) / 10) * Math.PI
        const [x, y] = [-Math.cos(a) * W, top + Math.sin(a) * W]
        bar(x - 0.026, x + 0.026, y - 0.03, y + 0.024, -D, D, 0.92)
        ways.push({ line: [0, 1, 2, 3].map((k) => [x - 0.029 * Math.cos(a), y + 0.027 * Math.sin(a), -D + (2 * D * k) / 3] as V3), from: 0 })
      }
      for (const x of [-W, W]) for (let i = 1; i < 4; i++) bar(x - 0.018, x + 0.018, (top * i) / 4, (top * i) / 4 + 0.036, -D, D, 0.92)
    } else {
      const n = Math.max(3, Math.round((W * 2) / 0.45))
      for (let i = 0; i <= n; i++) {
        const x = -W - 0.05 + ((2 * W + 0.1) * i) / n
        bar(x - 0.03, x + 0.03, H + 0.08, H + 0.17, -D - 0.25, D + 0.25, 0.95 + 0.1 * (i % 2))
        if (i % 2 === 0) ways.push({ line: Array.from({ length: 6 }, (_, k) => [x + 0.04 * Math.sin(k * 2 + i), H + 0.18, -D - 0.15 + ((2 * D + 0.3) * k) / 5] as V3), from: 0 })
      }
      marks.push({ kind: 'light', at: [0, H - 0.02, 0] })
    }
    marks.push({ kind: 'door', at: [0, 0, 0], room: [W - 0.15, D] })
  }
  // its stems, and the places leaves stand on
  const bark = hex(v.barkColour)
  const stems = new Shape()
  const spots: { p: V3; t: V3 }[] = []
  const masses: Mass[] = []
  const places: { p: V3; over: boolean }[] = []
  const dm = d.of('masses')
  for (const w of ways) {
    // (it has climbed as far as it covers)
    const reach = w.from === 0 ? (cover > 0.3 ? 1 : 0) : clamp(0.35 + cover * 0.9)
    const line = w.line.slice(0, Math.max(2, Math.ceil(w.line.length * reach)))
    if (!reach) continue
    stems.add(pipe(line, line.map((_, i) => 0.02 * (1 - (0.6 * i) / line.length) * (w.from === 0 ? 0.7 : 1)), { seg: 3, ends: [w.from === 0 ? 'point' : 'open', 'point'], ...(w.from ? { foot: -0.012 } : {}) }).paint((x, y, z) => mixRgb(bark, tone(bark, 0.6), noise3(x * 9, y * 9, z * 9, seed)), 0)) // prettier-ignore
    for (let i = 0; i + 1 < line.length; i++) for (const k of [0.15, 0.65]) spots.push({ p: add(line[i], sub(line[i + 1], line[i]), k), t: unit(sub(line[i + 1], line[i])) })
    line.forEach((p, i) => i / w.line.length >= w.from && places.push({ p, over: w.from === 0 }))
  }
  // leaves stand thick in masses, each as far from the others as it can be, the more the longer it has grown
  const thick = clamp((cover - 0.25) * 1.4)
  const want = Math.min(places.length, Math.round((on === 'post' ? 9 : 26) * thick * (0.5 + 0.5 * fine)))
  const reach = on === 'pergola' ? clamp(Math.sqrt((4 * W * D) / 20) * 0.72, 0.24, 0.42) : on === 'trellis' ? clamp(Math.sqrt((2 * W * H) / 20) * 0.66, 0.16, 0.34) : 0.21 * clamp(H / 2.2, 0.7, 1.2)
  for (let i = 0; i < want; i++) {
    let best = places[0]
    let far = -1
    for (let q = 0; q < 24; q++) {
      const s = places[Math.floor(dm() * places.length)]
      const near = Math.min(9, ...masses.map((m) => len(sub(m.c, s.p))))
      if (near > far) [best, far] = [s, near]
    }
    const r = reach * dm.in(0.78, 1.2)
    const roof = on === 'pergola' && best.over
    masses.push({
      c: add(best.p, [0, roof ? r * 0.15 : 0, 0]),
      r: [r * 1.2, r * (roof ? 0.5 : 0.95), on === 'trellis' ? Math.min(0.2, r * 0.7) : r * 1.15],
      turn: on === 'trellis' ? 0 : dm() * 6,
      lumps: lumps(dm, 3, 0.8),
      hue: dm(),
    })
  }
  const one = shades(hex(v.leaf), num(v, 'sun'))
  const two = shades(hex(v.leaf2), num(v, 'sun'))
  const mixed = num(v, 'mixed')
  const kind = v.vineLeaf as LeafKind
  const size = num(v, 'vineLeafSize') * (kind === 'long' ? 1.5 : 1)
  const most = 2550
  const used = wood.triangles() + stems.triangles()
  let leaves = new Shape()
  let skin: Skin | null = null
  let deepIn = 0
  const bloomKind = v.vineBloom as string
  const many = bloomKind === 'none' ? 0 : Math.round(num(v, 'vineBlooms') * (bloomKind === 'flowers' ? 34 : bloomKind === 'roses' ? 22 : 18) * (0.4 + 0.6 * fine))
  let room = Math.min(most - used, 1750) - many * (bloomKind === 'flowers' ? 18 : bloomKind === 'roses' ? 24 : 26)
  const tris = kind === 'star' ? 4 : 2
  if (masses.length) {
    const made = canopy(fine < 0.5 ? masses.map((m) => ({ ...m, r: [m.r[0] * 1.3, m.r[1] * 1.3, m.r[2] * 1.15] as V3 })) : masses, {
      tris: Math.max(180, room * 0.8 * fine),
      kind,
      leaf: size * 0.6,
      hang: 0.5,
      full: 1.15,
      plate: on === 'pergola' ? 0.5 : 0,
      bottom: 0,
      top: H * 1.05,
      wild: 0.6,
      seed,
      flat: 0.1,
      one,
      two,
      mixed,
      d: d.of('fringe'),
      far: fine < 0.5,
    })
    skin = made.heart
    leaves = made.shape
    deepIn = made.long * 0.5
    room -= made.shape.triangles()
  }
  const singles = Math.round(clamp((room * 0.8) / tris, 0, 260) * (0.35 + 0.65 * cover) * fine)
  const ds = d.of('single')
  for (let i = 0; i < singles && spots.length; i++) {
    const s = spots[Math.floor(ds() * spots.length)]
    // (out from its stem, its face up and out, its tip down)
    const w = ds() * 6.28
    const side = unit(cross(s.t, Math.abs(s.t[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]))
    const out = add(add([0, 0, 0], side, Math.cos(w)), cross(s.t, side), Math.sin(w))
    const n = unit(add(out, [0, 0.55, 0]))
    const t = unit(add(add(out, [0, -0.35, 0]), n, -dot(add(out, [0, -0.35, 0]), n)), out)
    const g = clamp(0.3 + 0.3 * (s.p[1] / H) + 0.35 * ds())
    const hue = mixed * ds()
    leafOn(
      leaves,
      add(s.p, n, size * 0.03),
      n,
      t,
      { kind, size, hang: 1, lift: 0.25 },
      size * ds.in(0.8, 1.35),
      mixRgb(deep(one, g * 0.7), deep(two, g * 0.7), hue),
      mixRgb(deep(one, g), deep(two, g), hue),
    )
  }
  for (let k = 1; k < leaves.p.length; k += 3) leaves.p[k] = Math.max(0.001, leaves.p[k])
  // what it bears
  const extra: Shape[] = []
  const g = shades(hex(v.bloom), 0.6)
  const db = d.of('blooms')
  // (where it flowers all over, its leaves turn to flowers)
  if (bloomKind === 'flowers' && skin) extra.push(fringe(skin, many * 4, { kind: 'round', size: Math.max(size * 1.05, deepIn * 1.05), hang: 0.3, lift: 0.9 }, g, g, 0, db, masses))
  const high = spots.filter((s) => s.p[1] > H * (on === 'pergola' || on === 'arch' ? 0.6 : 0.35))
  for (let i = 0; i < many && high.length; i++) {
    if (bloomKind === 'flowers' || bloomKind === 'roses') {
      const q = skin ? outside(skin, masses, db, -0.6) : { p: high[i % high.length].p, n: unit(add(round(db() * 6, 1), [0, 0.5, 0])) }
      const f = new Shape()
      if (skin) {
        const from = add(q.p, q.n, -0.02)
        q.p = add(q.p, q.n, deepIn)
        stalk(f, from, add(q.p, q.n, 0.01), 0.008, one.dark)
      }
      const r = (bloomKind === 'roses' ? 0.085 : 0.06) * db.in(0.8, 1.2)
      if (bloomKind === 'roses') rose(f, add(q.p, q.n, r * 0.1), q.n, r, g, db() * 6)
      else smallFlower(f, add(q.p, q.n, r * 0.05), q.n, r, 5, g, rgb(0xf6d860), db() * 6)
      extra.push(f)
      continue
    }
    const under = masses.length ? masses[Math.floor(((i + db()) / many) * masses.length)] : null
    const s = under ? { p: add(add(under.c, round(db() * 6, under.r[0] * 0.6 * db())), [0, -under.r[1] * 0.35, 0]) } : high[Math.floor(((i + db()) / many) * high.length)]
    // (hung under the beams, or out of the leaves of a wall)
    const at = add(s.p, on === 'trellis' || on === 'post' ? round(db.pick([0, Math.PI]) + db.bell() * 0.7, under ? under.r[2] * 0.95 : 0.05) : [0, 0, 0])
    // (a stalk from the stem or the leaves it hangs from)
    const drop = bloomKind === 'grapes' ? 0.1 : 0.03
    extra.push(pipe([under ? under.c : s.p, add(at, [0, -drop * 0.4, 0]), add(at, [0, -drop, 0])], [0.006, 0.005, 0.004], { seg: 3, ends: ['open', 'open'] }).fill(rgb(0x6a5a34), 0))
    if (bloomKind === 'grapes') {
      const l = db.in(0.16, 0.26)
      const b = ball(add(at, [0, -0.07 - l / 2, 0]), [l * 0.36, l * 0.55, l * 0.36], g.mid, 5, 4, 1.4)
      b.warp((x, y, z) => {
        const u = clamp((at[1] - 0.07 - y) / l)
        const k = 1.25 - 0.75 * u
        return [at[0] + (x - at[0]) * k, y, at[2] + (z - at[2]) * k]
      })
      extra.push(b.displace((x, y, z) => 0.03 * (noise3(x * 45, y * 45, z * 45, 3) - 0.4)))
    } else {
      // a tail of flowers, wide above and thin below
      const l = db.in(0.28, 0.55) * clamp(H / 2.4, 0.6, 1.2)
      const f = new Shape()
      const a = db() * 6
      for (const e of [0, Math.PI / 2]) {
        const side = round(a + e, 1)
        const rows: [number, number][] = [[0, 0.02], [0.18, 0.17], [0.45, 0.13], [0.72, 0.075], [1, 0]] // prettier-ignore
        let last: [number, number] | null = null
        for (const [k, w] of rows) {
          const q = add(at, [0, -l * k, 0])
          const col = deep(g, 0.92 - 0.6 * k)
          const now: [number, number] = [f.vertex(...add(q, side, -w * l), tone(col, 0.9), 0), f.vertex(...add(q, side, w * l), col, 0)]
          if (last) {
            f.tri(last[0], last[1], now[0])
            if (w) f.tri(last[1], now[1], now[0])
          }
          last = now
        }
      }
      for (let q = 0; q < 6; q++) {
        const k = 0.14 + q * 0.13
        const w = q * GOLDEN + a
        const at2 = add(at, [0, -l * k, 0])
        const n = round(w, 1)
        leafOn(f, at2, n, [0, -1, 0], { kind: 'round', size: l * 0.2, hang: 1, lift: 0.7 }, l * 0.24, deep(g, 0.6 - 0.4 * k), deep(g, 1 - 0.4 * k))
      }
      extra.push(f)
    }
  }
  for (const e of extra) atGround(e, 0)
  atGround(stems, -0.012)
  const parts: Thing['parts'] = {
    wood: { is: 'wood', shape: merge(wood, stems), material: { roughness: 0.9, surface: { kind: 'boards', size: 0.4, turn: on !== 'pergola' } } },
  }
  if (leaves.i.length) parts.leaves = { is: 'leaf', shape: leaves, material: leafMaterial(v.evergreen !== true), soft: { centre: [0, H * 0.35, 0], radii: [W * 1.2 + 0.2, H * 0.8, D + 0.4], k: 0.3 } }
  if (extra.length) parts.extra = { is: 'leaf', shape: merge(...extra), material: { roughness: 0.6, doubleSided: true, leaf: true } }
  return { parts, size: sizeOf(...Object.values(parts).map((q) => q.shape)), solids, marks, sway: { leaves: 0.025, extra: 0.04 } }
}
