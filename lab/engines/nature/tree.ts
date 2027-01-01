import { merge, mixRgb, noise3, rgb, Shape, smoothstep, type SculptMaterialOptions, type V3 } from '../../../src/lib/sculpt'
import type { Structure } from '../../../src/models/structures'
import { dice, type Dice } from '../base/dice'
import { on } from '../../physics/switch'
import type { Values } from '../base/rows'
import type { Mark, Thing } from '../base/thing'
import { canopy, SNOW, stalk } from './crown'
import { inSeason } from './seasons'
import {
  add,
  atGround,
  ball,
  bent,
  clamp,
  cross,
  deep,
  dot,
  GOLDEN,
  hex,
  inAny,
  leafMaterial,
  leafOn,
  len,
  lumps,
  pipe,
  round,
  shades,
  sizeOf,
  sub,
  thinMaterial,
  tone,
  unit,
  type LeafKind,
  type Mass,
  type Skin,
} from './kit'

// A tree grown by rules. First its outline (`crown`: how wide it is at each height), then the masses of leaves that fill
// it, then the wood: each mass is a place a branch has to reach, joined to the nearest wood below it, so limbs fork as
// real ones do and none ends in the air; every limb is as thick as what it carries asks. A bare tree is the same with many
// more, smaller places and no leaves.

export type Crown = 'round' | 'egg' | 'wide' | 'vase' | 'cone' | 'column' | 'boughs' | 'palm'
/** How wide the crown is at `u` of its height (0 its foot, 1 its top), as a share of half its width. */
const OUTLINE: Record<Crown, (u: number) => number> = {
  round: (u) => Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)),
  egg: (u) => Math.sin(Math.PI * clamp(u) ** 0.72) ** 0.75,
  wide: (u) => Math.sqrt(Math.max(0, 1 - clamp(u * 1.05 - 0.05) ** 2.4)) * smoothstep(-0.2, 0.12, u),
  vase: (u) => (0.25 + 0.75 * smoothstep(0, 0.75, u)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.62) / 0.38) ** 2)),
  cone: (u) => (1 - u) ** 0.85 * smoothstep(-0.12, 0.1, u),
  column: (u) => Math.sin(Math.PI * clamp(0.06 + u * 0.94) ** 0.8) ** 0.55,
  boughs: (u) => 1 - u,
  palm: () => 1,
}

type Node = {
  p: V3
  /** which stem's it is */ of: number
  from: number
  kids: number[]
  /** what hangs on it: how many ends */ r: number
  stem?: boolean
  dead?: boolean
  /** leaves stand right on it */ keep?: boolean
}

const num = (v: Values, k: string) => v[k] as number

/** What a trunk's skin is like. */
type Bark = { material: SculptMaterialOptions; paint: (at: V3, r: number) => V3; marks?: (at: V3) => number; mark?: V3; extra: number }
function barkOf(kind: string, colour: V3, seed: number, H: number): Bark {
  const light = mixRgb(colour, [0.9, 0.86, 0.78], 0.22)
  const dark = tone(colour, 0.6)
  const base = (at: V3) => mixRgb(mixRgb(colour, light, noise3(at[0] * 5, at[1] * 1.6, at[2] * 5, seed)), dark, 0.55 * (1 - smoothstep(0, 0.09 * H, at[1])))
  if (kind === 'birch')
    return {
      material: { roughness: 0.85, surface: { kind: 'bark', size: 0.45, bump: 0.6 } },
      paint: base,
      marks: (at) => noise3(at[0] * 41, at[1] * 9.7, at[2] * 41, seed) - 0.04 + 0.55 * (1 - smoothstep(0, 0.05 * H, at[1])),
      mark: tone(colour, 0.14),
      extra: 11,
    }
  if (kind === 'patches')
    return {
      material: { roughness: 0.8 },
      paint: (at) => mixRgb(base(at), light, 0.4),
      marks: (at) => noise3(at[0] * 11, at[1] * 3.1, at[2] * 11, seed) - 0.08,
      mark: mixRgb(tone(colour, 0.55), [0.3, 0.36, 0.2], 0.3),
      extra: 5,
    }
  if (kind === 'smooth') return { material: { roughness: 0.75, detail: { scale: 5, bump: 0.02, shade: 0.14 } }, paint: base, extra: 1 }
  if (kind === 'rings') return { material: { roughness: 0.95, detail: { scale: 5, bump: 0.03, shade: 0.1 } }, paint: base, extra: 19 }
  if (kind === 'stubs') return { material: { roughness: 0.95, detail: { scale: 14, bump: 0.05, shade: 0.4 } }, paint: base, extra: 3 }
  if (kind === 'plates')
    return {
      material: { roughness: 0.95, surface: { kind: 'bark', size: 1.15, tone: 0.9, bump: 2 } },
      paint: (at) => mixRgb(base(at), rgb(0xb5683a), 0.45 * smoothstep(0.25 * H, 0.75 * H, at[1])),
      extra: 1,
    }
  return { material: { roughness: 0.95, surface: { kind: 'bark', size: 0.6, bump: 1.3 } }, paint: base, extra: 1 }
}

export function tree(given: Values, seed: number, fine = 1): Thing {
  const { v, snow } = inSeason(given, seed)
  const d = dice(seed).of('tree')
  const crown = v.crown as Crown
  const age = num(v, 'age')
  const H = num(v, 'tall')
  const old = smoothstep(0.55, 1, age)
  const young = 1 - smoothstep(0, 0.4, age)
  const thick = H * num(v, 'thick') * (0.55 + 0.9 * age)
  const palm = crown === 'palm'
  const boughs = crown === 'boughs'
  const bare = v.bare === true && !palm
  const spiky = v.leafKind === 'spikes' && !palm && !boughs && !bare
  const wide = H * num(v, 'wide') * 0.5
  const wild = num(v, 'wild')
  const clear = H * num(v, 'clear')
  const top = palm ? H * 0.8 : H
  const crownTall = Math.max(H * 0.18, top - clear)
  const gnarl = num(v, 'gnarl') * (0.6 + 0.8 * age)
  const weep = boughs || palm ? 0 : num(v, 'weep')
  const flat = num(v, 'flat')

  // ─── the trunks: a line each ───
  const stems = v.stems as number
  const leanTo = d.of('lean')() * Math.PI * 2
  const bendTo = leanTo + d.of('bend').in(1.2, 2.4)
  const leanAt = (h: number, s: number): V3 => {
    const t = clamp(h / H, 0, 1.2)
    const own = dice(seed).of(`stem ${s}`)
    // (several stems: each leans its own way out of one foot)
    const out = stems > 1 ? round((s / stems) * Math.PI * 2 + own.in(-0.4, 0.4) + leanTo, H * (0.1 + 0.1 * own()) * t ** 0.8) : ([0, 0, 0] as V3)
    const lean = round(leanTo, H * num(v, 'lean') * 0.55 * t ** 1.35)
    const bow = round(bendTo, Math.sin(Math.PI * t * 1.15) * num(v, 'bend') * H * 0.13)
    const turns = num(v, 'twist')
    const screw = round(t * Math.PI * 2 * (1 + 2.2 * turns) + s, turns * thick * 2.1 * smoothstep(0, 0.3, t) * (1 - 0.4 * t))
    const k = gnarl * H * 0.028 * smoothstep(0, 0.2, t)
    const w: V3 = [(noise3(t * 5 + s * 7, 1, 1, seed) - 0.5) * 2 * k, 0, (noise3(1, t * 5 + s * 7, 1, seed + 2) - 0.5) * 2 * k]
    const p = add(add(add(add(out, lean), bow), screw), w)
    return [p[0], h, p[2]]
  }
  // the crown stands over the stems' middle
  const axis = (h: number): V3 => {
    let m: V3 = [0, 0, 0]
    for (let s = 0; s < stems; s++) m = add(m, leanAt(h, s), 1 / stems)
    return [m[0], h, m[2]]
  }

  // ─── the places leaves stand ───
  const out = OUTLINE[crown]
  const n = Math.round((v.masses as number) * (young > 0.5 ? 0.6 : 1))
  const dm = d.of('masses')
  const masses: Mass[] = []
  const dense = num(v, 'dense')
  const dL = d.of('lumps')
  const grown = (c: V3, r: V3): Mass => ({ c, r, turn: dL() * 6, lumps: lumps(dL, spiky ? 1 : r[0] > wide * 0.42 ? 6 : 5, 0.4 + wild * 0.6), hue: dL() })
  if (!palm && !boughs) {
    const slim = Math.min(1, (wide / crownTall) * 1.6)
    const base = clamp((1.42 / Math.sqrt(n)) * (0.72 + 0.42 * dense), 0.24, 0.78)
    const start = dm() * 6
    // (a flame: tall masses one over another round the stem, their folds running up it)
    if (crown === 'column') {
      const m = 3 + Math.round(clamp((n - 6) / 8) * 2)
      for (let i = 0; i < m; i++) {
        const u = (i + 0.5) / m
        const r = wide * Math.max(0.3, out(clamp(u * 0.92 + (i === m - 1 ? 0.03 : 0)))) * (0.92 + dm.bell() * 0.22 * wild)
        const high = (crownTall / m) * (i === m - 1 ? 1.05 : 1.12)
        const y = clear + crownTall * u - (i === m - 1 ? high - crownTall / m / 2 : 0)
        const off = round(start + i * GOLDEN, wide * 0.2 * wild)
        masses.push({ ...grown(add(axis(y), off), [r, high, r]), lumps: lumps(dL, 7, 0.3 + wild * 0.6) })
      }
    } else
      // (its top first, then round and down: each at its own height)
      for (let i = 0; i < n; i++) {
        const k = (i + 0.35 + dm.bell() * 0.35 * wild) / n
        const u = clamp(1 - k ** (crown === 'cone' ? 0.72 : crown === 'wide' ? 1.35 : 1) * 0.94, 0.05, 0.97)
        const size = (0.86 + dm.bell() * 0.42 * wild) * (crown === 'cone' ? 0.62 + 0.6 * (1 - u) : 1)
        const around = slim < 0.85 ? wide * (0.4 + 0.3 * dense) : wide * base
        const r = Math.max(wide * 0.2, Math.min(wide * 0.95, around * size))
        const high = r * (0.86 - 0.58 * flat) * (slim < 0.85 ? 1.3 : 1)
        const y = clear + high * 0.75 + u * Math.max(0.05 * H, crownTall - high * 1.75)
        const far = Math.max(0, wide * out(u) * (1 + dm.bell() * 0.22 * wild) - r * 0.93) * (i === 0 ? 0.35 : 1)
        const a = start + i * GOLDEN + dm.bell() * 0.5 * wild
        masses.push(grown(add(axis(y), round(a, far)), [r, high, r * (1 + dm.bell() * 0.15 * wild)]))
      }
    // (a full crown has a heart: no hole through its middle)
    if (dense > 0.45 && crown !== 'column' && !spiky && !bare && flat < 0.75 && n > 4) {
      const y = clear + crownTall * (crown === 'cone' ? 0.36 : crown === 'wide' ? 0.42 : 0.5)
      const r = wide * out(0.5) * 0.62
      masses.push(grown(axis(y), [r, Math.min(crownTall * 0.42, r * 1.5), r]))
    }
  }

  // ─── the wood: every place joined to the nearest wood under it ───
  const nodes: Node[] = []
  const put = (p: V3, from: number, more: Partial<Node> = {}) => {
    nodes.push({ p, from, of: from >= 0 ? nodes[from].of : 0, kids: [], r: 0, ...more })
    if (from >= 0) nodes[from].kids.push(nodes.length - 1)
    return nodes.length - 1
  }
  // how far up the main stem runs before it is only limbs
  const lead = palm
    ? top
    : boughs
      ? H * 0.97
      : clear + (crownTall * (crown === 'cone' || crown === 'column' ? 0.8 : crown === 'egg' ? 0.55 : crown === 'round' ? 0.34 : crown === 'vase' ? 0.12 : 0.22) + (bare ? crownTall * 0.12 : 0))
  // (a palm's marks are a palm's only)
  const barkKind = !palm && (v.bark === 'rings' || v.bark === 'stubs') ? 'plates' : (v.bark as string)
  const bark = barkOf(barkKind, hex(v.barkColour), seed, H)
  const steps = palm || boughs ? 6 : 5 + (num(v, 'twist') > 0.3 ? 3 : 0) + (gnarl > 0.6 ? 1 : 0)
  for (let s = 0; s < stems; s++) {
    const reach = lead * (stems > 1 ? 0.82 + 0.18 * dice(seed).of(`tall ${s}`)() : 1)
    // (its foot straight, so it stands flat in the ground)
    const p0 = leanAt(0, s)
    const spread = stems > 1 ? round((s / stems) * Math.PI * 2 + leanTo, thick * 0.55) : ([0, 0, 0] as V3)
    const at = (h: number) => {
      const q = leanAt(h, s)
      return [q[0] - p0[0] + spread[0], h, q[2] - p0[2] + spread[2]] as V3
    }
    let last = put(add(spread, [0, -0.02, 0]), -1, { stem: true, of: s })
    last = put(add(spread, [0, Math.min(H * 0.025, reach * 0.06), 0]), last, { stem: true })
    for (let i = 1; i <= steps; i++) last = put(at(reach * (0.06 + 0.94 * (i / steps) ** 1.15)), last, { stem: true })
  }
  const way = d.of('ways')
  const reachUp = num(v, 'rise')
  const goals: { p: V3; /** how near is there already */ near?: number; dead?: boolean }[] = []
  if (!palm && !boughs) {
    if (bare) {
      // many small places all through the outline
      const db = d.of('twigs')
      const m = Math.round((26 + 44 * dense) * (0.55 + 0.45 * fine) * (0.6 + 0.4 * age))
      for (let i = 0; i < m; i++) {
        const u = clamp(1 - ((i + 0.5) / m) ** (crown === 'wide' ? 1.3 : 0.95), 0.03, 0.99)
        const a = i * GOLDEN + db.bell() * 0.5
        const y = clear + u * crownTall
        const p = add(axis(y), round(a, wide * out(u) * (0.35 + 0.65 * Math.sqrt(db()))))
        goals.push({ p: [p[0], y - weep * db() * crownTall * 0.35, p[2]] })
      }
    } else for (const m of masses) goals.push({ p: add(m.c, [0, spiky ? 0 : -m.r[1] * 0.08, 0]), near: Math.min(...m.r) * 0.16 })
    // dead wood: bare ends that stand out of the crown, and stubs under it
    const dd = d.of('dead')
    const dead = Math.round(num(v, 'dead') * 6)
    for (let i = 0; i < dead; i++) {
      const u = i % 2 ? dd.in(0.8, 1) : dd.in(-0.25, 0.1)
      const y = Math.max(H * 0.2, clear + u * crownTall)
      const p = add(axis(y), round(dd() * 6.3, u < 0.15 ? thick + wide * dd.in(0.12, 0.3) : wide * dd.in(0.15, 0.5)))
      goals.push({ p: [p[0], y + (u > 0.4 ? H * 0.09 : H * 0.03), p[2]], dead: true })
    }
  }
  const far: number[] = nodes.map((q) => q.p[1])
  goals.sort((a, b) => len(sub(a.p, axis(a.p[1]))) + a.p[1] * 0.2 - len(sub(b.p, axis(b.p[1]))) - b.p[1] * 0.2)
  const low = clear * (0.72 + 0.2 * reachUp)
  const nearest = (q: V3) => {
    let [best, least] = [0, Infinity]
    for (let s = 0; s < stems; s++) {
      const l = len(sub(q, leanAt(q[1], s)))
      if (l < least) [best, least] = [s, l]
    }
    return best
  }
  for (const g of goals) {
    let best = -1
    let least = Infinity
    // (several stems: each carries its own side)
    const mine = stems > 1 ? nearest(g.p) : 0
    for (const [i, q] of nodes.entries()) {
      if (q.dead || q.of !== mine || (q.stem && q.p[1] < low && i % (steps + 2) !== steps + 1) || (q.stem && q.p[1] < H * 0.05)) continue
      const away = sub(g.p, q.p)
      const l = len(away)
      // (up or level rather than back down, and not too far round from the foot)
      const down = Math.max(0, -away[1]) * (1.4 + reachUp - weep)
      const steep = q.stem ? Math.max(0, away[1] - Math.hypot(away[0], away[2]) * (1 + 2.5 * reachUp)) * 0.5 : 0
      const cost = l + down + steep + far[i] * 0.32
      if (cost < least) [best, least] = [i, cost]
    }
    const from = nodes[best]
    const to = sub(g.p, from.p)
    const l = len(to)
    if (l < Math.min(0.02 * H, g.near ?? Infinity) && !g.dead) {
      from.keep = true
      continue
    }
    const flatWay: V3 = [to[0], 0, to[2]]
    // where it bends: out first and then up, or up first and then out
    const k = clamp(0.5 + reachUp * 0.5 + way.bell() * 0.2)
    const mid = add(add(from.p, flatWay, 0.72 - 0.5 * k), [0, to[1] * (0.12 + 0.75 * k) + l * 0.08 * (weep + 0.4), 0])
    const parts = bare ? (l > H * 0.14 ? 3 : 2) : Math.max(2, (l > H * 0.22 ? 4 : l > H * 0.1 ? 3 : 2) - (fine < 0.45 ? 1 : 0))
    const line = bent(from.p, mid, g.p, parts)
    const w = l * 0.13 * gnarl
    let last = best
    for (let i = 1; i <= parts; i++) {
      const q: V3 = i === parts ? line[i] : add(line[i], [way.bell() * w, way.bell() * w * 0.7, way.bell() * w])
      far[nodes.length] = far[last] + l / parts
      last = put(q, last, { dead: g.dead })
    }
  }
  // how thick: what each end asks for, added up on the way down
  const p = 2.3
  const bears = on('branch')
  const cap = (i: number): number => {
    const q = nodes[i]
    if (!q.kids.length) return (q.r = q.dead ? 0.55 : 1)
    let s = 0
    // (without it every limb is as thick as its end)
    if (!bears) return (q.r = Math.max(...q.kids.map(cap)))
    for (const k of q.kids) s += (cap(k) * (1 + (0.5 * len(sub(nodes[k].p, q.p))) / H)) ** p
    return (q.r = s ** (1 / p))
  }
  // (a stem ends where its last limb leaves it; one that carries nothing is not there)
  const trim = (i: number) => {
    while (nodes[i].kids.length === 1 && nodes[nodes[i].kids[0]].stem) i = nodes[i].kids[0]
    return i
  }
  if (!palm && !boughs)
    for (const f of nodes.keys()) {
      if (nodes[f].from >= 0) continue
      let i = trim(f)
      for (let end = i; nodes[end].kids.length > 1;) {
        const on = nodes[end].kids.find((k) => nodes[k].stem)
        if (on === undefined) break
        end = i = trim(on)
      }
      while (!nodes[i].kids.length && !nodes[i].keep && nodes[i].from >= 0) {
        const up = nodes[nodes[i].from]
        up.kids = up.kids.filter((k) => k !== i)
        i = nodes[i].from
      }
    }
  const foots = nodes.flatMap((q, i) => (q.from < 0 && q.kids.length ? [i] : []))
  for (const f of foots) cap(f)
  const most = Math.max(...foots.map((f) => nodes[f].r))
  const belly = num(v, 'belly')
  const each = stems > 1 ? 0.72 : 1
  const rad = (i: number) => {
    const q = nodes[i]
    let r = (q.r / most) * thick * each
    const t = q.p[1] / H
    if (palm || boughs) r = thick * each * (palm ? 1 - 0.3 * (q.p[1] / top) : Math.max(0.06, 1 - 0.95 * (q.p[1] / H)))
    if (q.stem) r *= 1 + belly * 1.5 * Math.exp(-(((t - 0.24) / 0.2) ** 2)) - (belly ? 0.25 * belly * smoothstep(0.45, 0.6, t) : 0)
    return Math.max(r, H * 0.0028)
  }
  const wood: Shape[] = []
  // (the first trunk's own pipe, for what stands on its bark)
  let trunkOne: Shape | undefined
  const roots = num(v, 'roots') * (0.5 + 0.6 * age)
  const lobes = 4 + Math.round(d.of('lobes')() * 2)
  const lobeTurn = d.of('lobe turn')() * 6
  const ribs = num(v, 'ribs')
  const flare = 1.36 + roots * 0.7
  const stemRing = (f: number, count: number) => (i: number, a: number) => {
    const foot = i === f ? 1 : i === f + 1 ? 0.42 : 0
    const rib = 1 + ribs * 0.2 * Math.cos(a * 3 + i * 0.9) + (old * 0.07 + 0.03) * Math.sin(a * 2 + i * 1.7) * (i < count - 1 ? 1 : 0.3)
    return rib * (1 + foot * (flare - 1) * (0.55 + 0.45 * Math.max(0, Math.cos(a * lobes + lobeTurn))))
  }
  const chain = (start: number, from: number) => {
    // along its thickest child to its end
    const line = [start]
    let at = start
    while (nodes[at].kids.length) {
      // (a limb that turns right back starts a pipe of its own)
      const came = line.length > 1 ? line[line.length - 2] : from
      const on = came < 0 ? nodes[at].kids : nodes[at].kids.filter((k) => dot(sub(nodes[k].p, nodes[at].p), sub(nodes[at].p, nodes[came].p)) > 0)
      if (!on.length) break
      at = on.reduce((a, b) => (nodes[b].r > nodes[a].r ? b : a))
      line.push(at)
    }
    for (const i of line) for (const k of nodes[i].kids) if (!line.includes(k)) chain(k, i)
    let pts = line.map((i) => nodes[i].p)
    let rs = line.map(rad)
    const trunk = from < 0
    if (!trunk) {
      pts = [nodes[from].p, ...pts]
      rs = [Math.min(rs[0] * 1.12, rad(from) * 0.92), ...rs]
    } else {
      // more rings where the bark is marked
      const extra = boughs ? 0 : Math.round(bark.extra * fine * (stems > 2 ? 0.5 : 1))
      for (let e = 0; e < extra; e++) {
        let longest = 1
        for (let i = 1; i + 1 < pts.length; i++) if (len(sub(pts[i + 1], pts[i])) > len(sub(pts[longest + 1], pts[longest]))) longest = i
        const [a, b] = [Math.max(0, longest - 1), Math.min(pts.length - 1, longest + 2)]
        // (on the curve through its neighbours, not on the straight between two)
        const on = [0, 1, 2].map((j) => (-pts[a][j] + 9 * pts[longest][j] + 9 * pts[longest + 1][j] - pts[b][j]) / 16) as V3
        pts.splice(longest + 1, 0, on)
        rs.splice(longest + 1, 0, (rs[longest] + rs[longest + 1]) / 2)
      }
    }
    const broken = nodes[line[line.length - 1]].dead
    const r0 = rs[0]
    const seg = Math.max(
      3,
      Math.round(
        (trunk ? (palm ? 8 : r0 > 0.45 ? 12 : 9) : bare ? (r0 > thick * 0.42 ? 6 : r0 > thick * 0.2 ? 4 : 3) : r0 > thick * 0.4 ? 5 : r0 > thick * 0.22 ? 4 : 3) *
          (fine < 0.3 ? 0.62 : fine < 0.6 ? 0.75 : 1),
      ),
    )
    const s = pipe(pts, rs, {
      seg,
      ...(trunk ? { foot: -0.02 } : {}),
      ends: [trunk ? 'open' : 'flat', broken && !bare ? 'flat' : palm ? 'flat' : 'point'],
      ring: trunk ? stemRing(0, pts.length) : undefined,
      cut: (k) => mixRgb(rgb(0xd8b684), rgb(0x8c6844), k),
    })
    s.paint((x, y, z, k) => (s.s[k] === 0 ? null : bark.paint([x, y, z], 1)))
    if (barkKind === 'rings' && trunk) {
      // (the scars of old leaves: each a ledge all round, wide at its lip and drawn in right over it)
      for (let k = 0; k < s.count; k++) {
        const i = Math.floor(k / seg)
        if (i < 2 || i >= pts.length - 1) continue
        const [q, c] = [k * 3, pts[i]]
        const lipped = i % 2 === 0
        // (a thumb deep on a thin stem and on a stout one alike)
        const ledge = clamp(0.013 / rs[i], 0.03, 0.09)
        const far = lipped ? 1 + ledge : 1 - ledge * 1.1
        // (the drawn in ring sits close over the lip under it)
        const down = lipped ? 0 : (pts[i - 1][1] - c[1]) * 0.72
        const dark = lipped ? 1.1 : 0.68
        s.p[q] = c[0] + (s.p[q] - c[0]) * far
        s.p[q + 1] += down
        s.p[q + 2] = c[2] + (s.p[q + 2] - c[2]) * far
        for (let j = 0; j < 3; j++) s.c[q + j] = s.c2[q + j] = s.c[q + j] * dark
      }
    }
    if (barkKind === 'stubs' && trunk) wood.push(stubs(pts, rs, bark.paint, fine, Math.round(24 / stems)))
    if (bark.marks) {
      const mark = bark.mark!
      s.pattern((x, y, z) => bark.marks!([x, y, z]) * (trunk ? 1 : 0.85), mark)
    }
    if (broken) s.blend(rgb(0xb7ab99), () => 0.6)
    if (trunk) trunkOne ??= atGround(s)
    wood.push(s)
  }
  for (const f of foots) chain(f, -1)

  if (bare) {
    // twigs all along the thin limbs, two flat triangles each: without them a tree in winter is a few bare arms
    const dt = d.of('small twigs')
    const s = new Shape()
    const thin = nodes.flatMap((q, i) => (!q.stem && !q.dead && q.from >= 0 && nodes[q.from].kids.includes(i) && rad(i) < thick * 0.4 ? [i] : []))
    const n = Math.round(Math.min(230, thin.length * 4) * (0.35 + 0.65 * fine))
    for (let k = 0; k < n && thin.length; k++) {
      const i = thin[k % thin.length]
      const [a, b] = [nodes[nodes[i].from].p, nodes[i].p]
      const way = unit(sub(b, a))
      const p = add(a, sub(b, a), dt.in(0.25, 1))
      const any: V3 = [dt() * 2 - 1, dt() * 1.4 - 0.4 - weep, dt() * 2 - 1]
      const t = unit(add(add(any, way, 0.9), [0, 1, 0], reachUp * 0.5 - weep * 0.8))
      const e = unit(cross(t, any), [1, 0, 0])
      const l = H * dt.in(0.05, 0.11) + rad(i) * 1.2
      const w = Math.max(H * 0.0024, rad(i) * 0.5)
      const c = tone(bark.paint(p, 1), dt.in(0.75, 1.1))
      const f = [s.vertex(...add(p, e, -w), c, 0), s.vertex(...add(p, e, w), c, 0)]
      const m = add(add(p, t, l * 0.55), e, l * 0.1)
      const q = s.vertex(...m, c, 0)
      s.tri(f[0], f[1], q)
      const under = s.vertex(...add(m, t, -w * 3.2), c, 0)
      s.tri(under, s.vertex(...add(add(p, t, l), e, -l * dt.in(0.05, 0.3)), tone(c, 1.15), 0), q)
      s.tri(q, s.vertex(...add(add(p, t, l * 0.9), e, l * 0.42), tone(c, 1.15), 0), under)
    }
    wood.push(s)
  }

  const trunkShape = () => trunkOne ?? wood[0]

  // ─── its roots ───
  const dr = d.of('roots')
  const rootsN = roots > 0.45 && stems < 3 && fine > 0.35 ? Math.round(3 + roots * 3) : 0
  const trunkOut = (a: number) => {
    // how far out the first trunk stands near its foot, that way
    const h = Math.min(0.05 * H, thick * 0.7)
    const hit = rootsN ? trunkShape().raycast(round(a, thick * 8, h), round(a, -1)) : null
    return hit ? Math.hypot(hit.point[0], hit.point[2]) : thick
  }
  for (let i = 0; i < rootsN; i++) {
    const a = (i / rootsN) * Math.PI * 2 + dr.bell() * 0.35
    // (out of the trunk where it already spreads: fat at first, soon in the ground)
    const base = trunkOut(a)
    const r = base * dr.in(0.3, 0.4)
    const l = base * (0.35 + 0.95 * roots * dr.in(0.6, 1.2))
    const side = a + dr.bell() * 0.5
    const q = [round(a, base * 0.3, Math.min(base * 0.7, H * 0.1)), round(a, base * 0.98, r * 0.62), add(round(a, base * 0.98), round(side, l * 0.5), 1), add(round(a, base * 0.98), round(side, l), 1)]
    q[2][1] = r * 0.2
    q[3][1] = -0.015
    wood.push(pipe(q, [r * 0.6, r * 0.95, r * 0.58, 0], { seg: 5, ends: ['flat', 'point'] }).paint((x, y, z) => bark.paint([x, y, z], 1)))
  }
  const onTrunk = (h: number): V3 => {
    // where the first trunk's own line is at a height
    let i = foots[0] ?? 0
    for (;;) {
      const on = nodes[i].kids.find((k) => nodes[k].stem)
      if (on === undefined) return [nodes[i].p[0], h, nodes[i].p[2]]
      const [a, b] = [nodes[i].p, nodes[on].p]
      if (b[1] >= h) return add(a, sub(b, a), clamp((h - a[1]) / Math.max(0.001, b[1] - a[1])))
      i = on
    }
  }
  const trunkAt = (h: number, a: number): { p: V3; n: V3 } | null => {
    // on the trunk's side at a height, by asking its own mesh
    const c = add(sub(leanAt(h, 0), leanAt(0, 0)), stems > 1 ? round(leanTo, thick * 0.55) : [0, 0, 0])
    const hit = trunkShape().raycast(add([c[0], h, c[2]], round(a, thick * 8)), round(a, -1))
    return hit ? { p: hit.point, n: hit.normal } : null
  }
  const more: Shape[] = []
  if (v.hollow && !palm && thick > 0.09) {
    const h = clamp(H * 0.2, thick * 1.8, Math.max(thick * 1.8, Math.min(clear * 0.75, 1.8)))
    const { p: at, n: to } = trunkAt(h, d.of('hollow').in(-0.5, 0.5)) ?? { p: [0, h, thick * 0.9] as V3, n: [0, 0, 1] as V3 }
    const n2 = unit([to[0], 0, to[2]])
    const s2 = cross([0, 1, 0], n2)
    const R = thick * 0.5
    const lip = new Shape()
    const behind = (q: V3) => {
      // (its outer edge goes into the bark, wherever the trunk turns away)
      const hit = trunkShape().raycast(add(q, n2, R * 2.5), [-n2[0], 0, -n2[2]])
      return hit && Math.abs(dot(sub(hit.point, q), n2)) < R ? add(hit.point, n2, -0.12 * R) : add(q, n2, -0.6 * R)
    }
    const seg = 9
    const rows = [
      [1.32, -0.3],
      [1.12, 0.17],
      [0.82, 0.13],
      [0.7, 0.05],
    ].map(([k, o], i) =>
      Array.from({ length: seg }, (_, j) => {
        const a = (j / seg) * Math.PI * 2
        const q = add(add(add(at, s2, Math.cos(a) * R * k * 0.72), [0, Math.sin(a) * R * k * 1.15, 0]), n2, o * R)
        return lip.vertex(...(i ? q : behind(q)), i < 2 ? tone(bark.paint(q, 1), 1.12) : i === 2 ? tone(bark.paint(q, 1), 0.5) : [0.02, 0.014, 0.01], 0)
      }),
    )
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j < seg; j++) {
        const m = (j + 1) % seg
        lip.tri(rows[i][j], rows[i][m], rows[i + 1][j])
        lip.tri(rows[i][m], rows[i + 1][m], rows[i + 1][j])
      }
    const c = lip.vertex(...add(at, n2, -0.05 * R), [0.012, 0.008, 0.006], 0)
    const inside = lip.vertex(...add(at, n2, -R), [0.012, 0.008, 0.006], 0)
    for (let j = 0; j < seg; j++) {
      lip.tri(rows[3][j], rows[3][(j + 1) % seg], c)
      lip.tri(rows[0][(j + 1) % seg], rows[0][j], inside)
    }
    more.push(lip)
  }
  const trunkWood = merge(...wood, ...more)
  const mossy = num(v, 'moss')
  if (mossy > 0.03) {
    const green = rgb(0x6c8c3a)
    trunkWood.blend(
      (x, y, z) => mixRgb(green, rgb(0x94ad4d), noise3(x * 4, y * 4, z * 4, 6)),
      (x, y, z) => mossy * (1 - smoothstep(0.02 * H, (0.12 + 0.3 * mossy) * H, y + (noise3(x * 5, y * 2, z * 5, seed) - 0.5) * 0.2 * H)) * 0.9,
    )
  }
  atGround(trunkWood)

  // ─── the leaves ───
  const evergreen = v.evergreen === true
  const one = shades(hex(v.leaf), num(v, 'sun'))
  const two = shades(hex(v.leaf2), num(v, 'sun'))
  const mixed = num(v, 'mixed')
  const kind = v.leafKind as LeafKind | 'spikes'
  const parts: Structure = { wood: { is: 'bark', shape: trunkWood, material: bare || barkKind === 'stubs' ? { ...bark.material, doubleSided: true } : bark.material } }
  const extra: Shape[] = []
  let leafShape: Shape | null = null
  const woodTris = trunkWood.triangles()
  let room = (weep > 0.05 && num(v, 'blossom') > 0.05 ? 2850 : 2800) - woodTris
  const skinned = !palm && !boughs && !bare && !spiky
  let skin: Skin | null = null
  // how far out of a mass' heart its sprigs reach
  let crownOut = 0
  if (skinned) {
    const bottom = clear + crownTall * 0.02
    // (blossom, fruit and hanging strands want their share too)
    const left = room - (weep > 0.05 ? 850 : 0) - (num(v, 'blossom') > 0.05 ? 180 : 0) - (v.fruit !== 'none' ? 760 + num(v, 'fallen') * 200 : 0) - num(v, 'fallen') * 260 - num(v, 'ivy') * 240
    const made = canopy(masses, {
      tris: Math.max(160, left * fine * (young > 0.5 ? 0.55 : 1) * (0.45 + 0.55 * num(v, 'fringe')) * clamp(0.6 + H / 10)),
      kind: num(v, 'blossom') > 0.05 ? 'petals' : (kind as LeafKind),
      leaf: num(v, 'leafSize'),
      full: 1.3,
      snow,
      plate: flat,
      hang: weep > 0.3 ? 0.8 : kind === 'long' ? 0.6 : 0.12,
      bottom,
      top: H * 0.98,
      wild,
      seed,
      flat: 0.45 + 0.35 * flat,
      one,
      two,
      mixed,
      d: d.of('fringe'),
      far: fine < 0.5,
    })
    skin = made.heart
    crownOut = made.long * 0.72
    leafShape = made.shape
    room -= leafShape.triangles()
    if (weep > 0.05) {
      const s = strands(skin.shape, masses, { d: d.of('weep'), weep, H, clear, one, two, mixed, n: Math.round(clamp(room / 7.5, 24, 130) * (0.3 + 0.7 * fine)), long: num(v, 'leafSize'), fine })
      leafShape.add(s)
      room -= s.triangles()
    }
  } else if (boughs) leafShape = firBoughs(v, d, { H, clear, wide, crownTall, one, two, mixed, axis: onTrunk, fine, bare, room, snow })
  else if (palm) {
    const heads = foots.map((f) => nodes[f + steps + 1].p)
    leafShape = merge(...heads.map((h, s) => fronds(v, d.of(`head ${s}`), h, thick * each * 0.72, wide, one, two, stems, fine, s < 2)))
  } else if (spiky) {
    leafShape = merge(
      ...masses.map((m, i) => rosette(m.c, Math.max(m.r[0], wide * 0.36), d.of(`spikes ${i}`), one, two, m.hue * mixed, Math.round(clamp(room / 3 / masses.length, 12, 34) * (0.7 + 0.3 * fine)))),
    )
  }

  // ─── blossom and fruit, on the outside of the leaves ───
  const bloom = num(v, 'blossom')
  const spots = skin ? new Spots(skin.shape, d.of('spots')) : null
  if (spots && bloom > 0.05) {
    const g = shades(hex(v.bloom), 0.7)
    const look = { kind: 'round' as const, size: Math.max(0.07, H * 0.018 + 0.04), hang: 0, lift: 0.5 }
    const k = Math.round(clamp(room / 3, 30, 90) * bloom * fine)
    for (let i = 0; i < k; i++) {
      const { p: q, n: nn } = spots.next()
      const any = unit(add(unit([d() - 0.5, d() - 0.5, d() - 0.5]), nn, -0.2))
      const t = unit(add(any, nn, -dot(any, nn)), [1, 0, 0])
      const c = d.in(0.55, 1)
      leafOn(extra[0] ?? (extra[0] = new Shape()), q, nn, t, look, look.size * d.in(0.7, 1.25), deep(g, c * 0.7), deep(g, c))
    }
  }
  const fruit = v.fruit as string
  if (fruit !== 'none' && !palm && !bare) {
    const c = hex(v.fruitColour)
    const size = num(v, 'fruitSize')
    // in twos and threes at the ends of the sprigs, each hanging on a stalk out of the leaves
    const many = Math.round(clamp(num(v, 'fruits') * 1.8, 4, fruit === 'pair' ? 24 : 36) * (0.55 + 0.45 * fine))
    const df = d.of('fruit')
    const big = size * (young > 0.5 ? 0.8 : 1)
    for (let i = 0; i < many && spots && skin;) {
      let at = spots.next()
      for (let q = 0; q < 12 && (at.n[1] > 0.35 || at.n[1] < -0.8 || inAny(masses, add(at.p, at.n, crownOut), 0.85)); q++) at = spots.next()
      const bunch = Math.min(many - i, fruit === 'pair' ? 2 : df.pick([1, 2, 3]))
      const side = unit(cross([0, 1, 0], at.n), [1, 0, 0])
      const end = add(add(at.p, at.n, crownOut * df.in(0.75, 1.05)), [0, -crownOut * 0.12, 0])
      for (let e = 0; e < bunch; e++, i++) {
        const s = big * df.in(0.88, 1.15)
        const col = mixRgb(c, tone(c, 1.35), df())
        const drop = (fruit === 'pair' ? 1.9 : 0.75) + (e === 2 ? 1.5 : 0.15 * e)
        const p = add(add(end, side, bunch < 2 ? 0 : (e === 2 ? 0 : e - 0.5) * s * 1.9), [0, -s * drop, 0])
        if (p[1] < s * 1.5) continue
        extra.push(ball(p, fruit === 'long' ? [s * 0.72, s * 1.25, s * 0.72] : s, col, fine < 0.5 ? 5 : 7, 3))
        stalk(extra[extra.length - 1], add(at.p, at.n, -0.002), add(p, [0, s * 0.3, 0]), Math.max(0.007, s * 0.14), deep(one, 0.35))
      }
    }
  }
  if (num(v, 'fallen') > 0.05 && !palm)
    extra.push(
      litter(d.of('fallen'), {
        many: num(v, 'fallen') * (0.3 + 0.7 * fine),
        wide,
        thick,
        axis: axis(0),
        leaf: bloom > 0.05 ? hex(v.bloom) : hex(given.leaf),
        one,
        two,
        petals: bloom > 0.05,
        fruit: fruit === 'none' || palm ? 0 : num(v, 'fruitSize'),
        fruitC: hex(v.fruitColour),
        size: clamp(H * num(v, 'leafSize') * 0.9, 0.05, 0.22),
      }),
    )
  const ivy = num(v, 'ivy')
  if (ivy > 0.05 && !palm) {
    const di = d.of('ivy')
    const g = shades(rgb(0x3f6f35), 0.6)
    const s = new Shape()
    const k = Math.round(ivy * 120 * (0.4 + 0.6 * fine))
    const upTo = Math.min(clear * 1.05, H * 0.6) * (0.35 + 0.65 * ivy)
    const w0 = di() * 6
    for (let i = 0; i < k; i++) {
      const h = upTo * (i / k) ** 1.15 + 0.03
      const on = trunkAt(h, w0 + di.bell() * (1.9 - 1.1 * (h / upTo)) + h * 0.7)
      if (!on || Math.hypot(on.n[0], on.n[2]) < 0.4) continue
      const { p: q, n: nn } = on
      const t = unit(add([di() - 0.5, -0.9, di() - 0.5], nn, 0.2))
      const flatT = unit(add(t, nn, -dot(t, nn)))
      const c = di.in(0.25, 0.95)
      const size = clamp(thick * 0.5, 0.07, 0.17) * di.in(0.75, 1.3)
      leafOn(s, q, nn, flatT, { kind: 'oval', size, hang: 1, lift: 0.35 }, size, deep(g, c * 0.7), deep(g, c))
    }
    extra.push(s.warp((x, y, z) => [x, Math.max(y, 0.001), z]))
  }
  if (snow) {
    // it lies along the top of every limb, and on the boughs
    const onTop = (k: Shape, from: number, most: number) => {
      const q = k.normals()
      for (let i = 0; i < k.count; i++) {
        const t = most * smoothstep(from, from + 0.35, q[i * 3 + 1])
        if (t > 0) for (let j = 0; j < 3; j++) k.c[i * 3 + j] = k.c2[i * 3 + j] = k.c[i * 3 + j] * (1 - t) + SNOW[j] * t
      }
    }
    onTop(trunkWood, 0.15, 0.95)
  }
  if (leafShape) atGround(leafShape, 0.001)
  const mid = axis(clear + crownTall * 0.5)
  const soft = {
    centre: [mid[0], clear + crownTall * (crown === 'wide' ? 0.2 : 0.42), mid[2]] as V3,
    radii: [wide * 1.1, crownTall * 0.62, wide * 1.1] as V3,
    k: boughs ? 0.72 : palm ? 0.55 : spiky ? 0.5 : 0.48,
  }
  if (leafShape?.i.length) parts.leaves = { is: 'leaf', shape: leafShape, material: palm || spiky || boughs ? thinMaterial(!evergreen) : leafMaterial(!evergreen), soft }
  if (extra.length) parts.extra = { is: 'leaf', shape: merge(...extra), material: { roughness: 0.55, doubleSided: true, leaf: true, ...(v.glow ? { glow: 2.2 } : {}) } }

  // ─── what it is to others ───
  const marks: Mark[] = []
  if (!palm && !boughs && !bare) {
    // a stout limb out over free ground, for a swing
    let best = 0
    for (const [i, q] of nodes.entries()) {
      if (q.stem || q.dead) continue
      const c = leanAt(q.p[1], 0)
      const outBy = Math.hypot(q.p[0] - c[0], q.p[2] - c[2])
      const r = rad(i)
      if (q.p[1] < 1.9 || q.p[1] > 4.5 || outBy < 0.9 || r < 0.045) continue
      const good = outBy * r
      if (good > best) {
        best = good
        marks[0] = { kind: 'hang', at: [q.p[0], q.p[1] - r, q.p[2]], turn: Math.atan2(q.p[0] - c[0], q.p[2] - c[2]) + Math.PI / 2, room: [0.45, 0.6] }
      }
    }
  }
  const foot = thick * (stems > 1 ? 1.4 : 1.05)
  return {
    parts,
    size: sizeOf(...Object.values(parts).map((q) => q.shape)),
    solids: [{ at: [0, Math.min(1.2, H * 0.35), 0], half: [foot, Math.min(1.2, H * 0.35), foot] }],
    marks,
    sway: { leaves: palm ? 0.09 : weep > 0.3 ? 0.08 : 0.035, ...(extra.length ? { extra: 0.035 } : {}) },
  }
}
/** What lies under a tree: leaves or petals thickest near its foot, and a few of its fruit. */
function litter(d: Dice, o: { many: number; wide: number; thick: number; axis: V3; leaf: V3; one: Tones; two: Tones; petals: boolean; fruit: number; fruitC: V3; size: number }): Shape {
  const s = new Shape()
  const place = (edge = 1) => {
    const r = o.thick * 1.6 + (o.wide * edge - o.thick) * Math.sqrt(d()) * d.in(0.55, 1)
    return add([o.axis[0], 0, o.axis[2]], round(d() * 6.3, Math.max(o.thick * 1.6, r)))
  }
  const n = Math.round(o.many * 150)
  for (let i = 0; i < n; i++) {
    const p = place()
    const a = d() * 6.3
    const l = o.size * d.in(0.7, 1.3)
    const c = o.petals ? tone(o.leaf, d.in(0.8, 1.1)) : mixRgb(deep(o.one, d.in(0.45, 1)), deep(o.two, d.in(0.45, 1)), d())
    const [t, e] = [round(a, l), round(a + 1.57, l * (o.petals ? 0.4 : 0.3))]
    const at = (x: number, z: number, y: number) => s.vertex(p[0] + t[0] * x + e[0] * z, 0.002 + y, p[2] + t[2] * x + e[2] * z, tone(c, 1 + y * 3), 0)
    const [q, x, y, z] = [at(-0.5, 0, 0), at(0.05, -1, l * 0.14), at(0.5, 0, 0.003), at(0.05, 1, l * 0.1)]
    s.tri(q, x, y)
    s.tri(q, y, z)
  }
  const m = o.fruit ? Math.round(3 + o.many * 7) : 0
  for (let i = 0; i < m; i++) s.add(ball(add(place(0.8), [0, o.fruit * 0.9, 0]), o.fruit, tone(o.fruitC, d.in(0.7, 1.15)), 6, 3))
  return s
}
/** The feet of the leaves a palm has dropped, standing round its trunk in a screw: each a wedge, its cut top out. */
function stubs(pts: readonly V3[], rs: readonly number[], paint: (at: V3, r: number) => V3, fine: number, most: number): Shape {
  const s = new Shape()
  const top = pts[pts.length - 1][1]
  const r = rs[1]
  const around = 6
  const step = (r * 1.05) / (fine < 0.6 ? 0.6 : 1)
  const rows = Math.min(fine < 0.3 ? 5 : fine < 0.6 ? 10 : 24, most, Math.floor((top - r) / step))
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < around; i++) {
      const h = r * 0.7 + ((j + i / around) * (top - r)) / rows
      let k = 0
      while (k + 2 < pts.length && pts[k + 1][1] < h) k++
      const t = clamp((h - pts[k][1]) / Math.max(0.001, pts[k + 1][1] - pts[k][1]))
      const c = add(pts[k], sub(pts[k + 1], pts[k]), t)
      const R = rs[k] + (rs[k + 1] - rs[k]) * t
      const a = i * ((Math.PI * 2) / around) + j * 0.52
      const tall = (top - r) / rows
      const [n, e] = [round(a, 1), round(a + Math.PI / 2, 1)]
      const at = (side: number, out: number, y: number): V3 => add(add([c[0], h + y, c[2]], n, out), e, side)
      const w = R * 0.6
      const col = paint(c, 1)
      const [foot, tone1, tone2] = [tone(col, 0.55), tone(col, 0.85), tone(col, 1.3)]
      const f = s.vertex(...at(0, R * 0.86, -tall * 0.35), foot, 0)
      const l = s.vertex(...at(-w, R * 0.72, tall * 0.4), tone1, 0)
      const q = s.vertex(...at(w, R * 0.72, tall * 0.4), tone1, 0)
      const o = s.vertex(...at(0, R * 1.3, tall * 0.62), tone2, 0)
      const b = s.vertex(...at(0, R * 0.7, tall * 0.75), foot, 0)
      s.tri(f, o, l)
      s.tri(f, q, o)
      s.tri(l, o, b)
      s.tri(o, q, b)
    }
  return s
}
/** A bunch of bananas on its stalk: hands of fingers one over another, turned up, and the bud under them. */
function bananas(from: V3, at: V3, size: number, c: V3): Shape {
  const s = new Shape()
  const foot = add(at, [0, -size * 7.2, 0])
  s.add(
    pipe(bent(from, add(at, [0, size * 1.5, 0]), add(at, [0, -size * 3, 0]), 3).concat([foot]), [size * 0.4, size * 0.36, size * 0.34, size * 0.3, size * 0.22], {
      seg: 4,
      ends: ['open', 'open'],
    }).fill(rgb(0x7d8a3e), 0),
  )
  for (let t = 0; t < 4; t++)
    for (let i = 0; i < 8; i++) {
      const a = (i + t * 0.5) * (Math.PI / 4)
      const o = add(at, [0, -t * size * 1.35, 0])
      const l = size * (2.5 - t * 0.28)
      s.add(
        pipe([add(o, round(a, size * 0.15)), add(o, round(a, l * 0.62, -l * 0.08)), add(o, round(a, l * 0.8, l * 0.62))], [size * 0.3, size * 0.52, size * 0.12], {
          seg: 4,
          ends: ['open', 'point'],
        }).paint((_x, y) => tone(c, 0.8 + (0.35 * (y - o[1] + l * 0.2)) / l)),
      )
    }
  const bud = ball(add(foot, [0, -size * 0.7, 0]), [size * 0.75, size * 1.35, size * 0.75], rgb(0x7a2f4a), 6, 4)
  return s.add(bud)
}
/** A bunch of small fruit hanging in a drop: dates, coconuts' little ones. */
function drop(from: V3, at: V3, size: number, c: V3, d: Dice): Shape {
  const s = new Shape()
  s.add(pipe(bent(from, add(at, [0, size * 4, 0]), at, 3), [size * 0.5, size * 0.45, size * 0.4, size * 0.3], { seg: 3, ends: ['open', 'open'] }).fill(rgb(0xd79a3a), 0))
  s.add(ball(add(at, [0, -size * 2, 0]), [size * 1.7, size * 3.6, size * 1.7], tone(c, 0.6), 6, 4))
  for (let i = 0; i < 12; i++) {
    const u = (i + 0.5) / 12
    const r = size * 1.75 * Math.sin(Math.PI * (0.18 + 0.72 * u)) ** 0.8
    s.add(ball(add(at, round(i * GOLDEN, r, size * (1 - 6 * u))), [size * 0.85, size * 1.15, size * 0.85], tone(c, d.in(0.85, 1.35)), 4, 2))
  }
  return s
}
/** Places on a skin one after another, spread over all of it. */
class Spots {
  private area: number[] = []
  private k = 0
  private s: Shape
  private d: Dice
  constructor(s: Shape, d: Dice) {
    this.s = s
    this.d = d
    let all = 0
    for (let i = 0; i < s.i.length; i += 3) {
      const [a, b, c] = this.at(i)
      all += len(cross(sub(b, a), sub(c, a)))
      this.area.push(all)
    }
    this.k = d()
  }
  private at(i: number): V3[] {
    return [0, 1, 2].map((j) => {
      const q = this.s.i[i + j] * 3
      return [this.s.p[q], this.s.p[q + 1], this.s.p[q + 2]] as V3
    })
  }
  next(): { p: V3; n: V3 } {
    this.k = (this.k + 0.6180339887) % 1
    const want = this.k * this.area[this.area.length - 1]
    let [lo, hi] = [0, this.area.length - 1]
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (this.area[m] < want) lo = m + 1
      else hi = m
    }
    const [a, b, c] = this.at(lo * 3)
    let [u, w] = [this.d(), this.d()]
    if (u + w > 1) [u, w] = [1 - u, 1 - w]
    ;[u, w] = [0.07 + 0.79 * u, 0.07 + 0.79 * w]
    return { p: add(add(a, sub(b, a), u), sub(c, a), w), n: unit(cross(sub(b, a), sub(c, a))) }
  }
}

// ───────────────────────────── what hangs, and heads of their own ─────────────────────────────

type Tones = ReturnType<typeof shades>
/** Strands hanging from the crown's outside nearly to the ground (a willow's): each a thin line of small leaves, a triangle
 *  a leaf, turned every way, smaller to its end. */
function strands(skin: Shape, masses: readonly Mass[], o: { d: Dice; weep: number; H: number; clear: number; one: Tones; two: Tones; mixed: number; n: number; long: number; fine: number }): Shape {
  const s = new Shape()
  const spots = new Spots(skin, o.d.of('at'))
  const step = o.H * (o.fine < 0.5 ? 0.09 : 0.062)
  for (let i = 0; i < o.n; i++) {
    let at = spots.next()
    for (let q = 0; q < 8 && (at.n[1] > 0.45 || inAny(masses, add(at.p, at.n, 0.05 * o.H), 0.9)); q++) at = spots.next()
    const hue = o.d() * o.mixed
    const foot = Math.max(0.3, at.p[1] - (at.p[1] - 0.14 * o.H) * o.weep * o.d.in(0.5, 1.05))
    const long = at.p[1] - foot
    if (long < o.H * 0.05) continue
    const out = unit([at.n[0], 0, at.n[2]], [1, 0, 0])
    const m = Math.round(clamp(long / step, 3, 9))
    const bow = o.H * 0.045
    // (out over the crown's edge first, then straight down, a little to one side)
    const drift = round(o.d() * 6.3, long * 0.05)
    const line = (t: number) => add(add([at.p[0], at.p[1] - long * t, at.p[2]], out, bow * Math.sin(Math.min(1, t * 2.4) * Math.PI * 0.5) - 0.002 * (1 - t)), drift, t * t)
    const from = o.d.in(0.2, 0.4)
    const w = o.H * (0.016 + o.long * 0.24)
    const col = (t: number) => mixRgb(deep(o.one, clamp(from + 0.42 * t)), deep(o.two, clamp(from + 0.42 * t)), hue)
    const turn = o.d() * 6.3
    let last = s.vertex(...line(0), col(0), 0)
    for (let k = 0; k < m; k++) {
      const t = (k + 1) / m
      const q = line(t)
      const next = s.vertex(...q, col(t), 0)
      const a = turn + k * 2.5
      const wide = w * (1.1 - 0.7 * t)
      s.tri(last, next, s.vertex(...add(line(t + 0.15 / m), round(a, wide)), tone(col(t), 1.2), 0))
      last = next
    }
  }
  return s
}
/** A fir's boughs, storey over storey, round a dark heart. */
function firBoughs(
  v: Values,
  d: Dice,
  o: { H: number; clear: number; wide: number; crownTall: number; one: Tones; two: Tones; mixed: number; axis: (h: number) => V3; fine: number; bare: boolean; room: number; snow: number },
): Shape {
  const s = new Shape()
  const droop = 0.55 - (v.rise as number) * 0.7
  const slope = -0.8 + 0.95 * (v.rise as number)
  const dense = v.dense as number
  const wild = v.wild as number
  const pairs = o.fine < 0.6 ? 3 : 6
  const storeys = Math.round(clamp(6 + dense * 6 + o.crownTall * 0.2, 6, 15))
  const budget = Math.min(1700, o.room) * (0.35 + 0.65 * o.fine)
  const round_ = clamp(Math.floor(budget / (storeys * pairs * 2 * 0.8)), 5, 12)
  const db = d.of('boughs')
  if (!o.bare) {
    // under each storey a dark skirt: no seeing through the middle, and shade for the boughs over it to stand out of
    const seg = 8
    for (let t = 0; t < storeys; t++) {
      const [u, up] = [(t + 0.15) / storeys, Math.min(1, (t + 1.5) / storeys)]
      const c = o.axis(o.clear + o.crownTall * u)
      const r = o.wide * (1 - u) ** (0.8 + 0.3 * dense) * 0.62 + o.wide * 0.02
      const tip = s.vertex(...o.axis(o.clear + o.crownTall * up), deep(o.one, 0.12 + 0.25 * u), 0)
      const rim = Array.from({ length: seg }, (_, k) => s.vertex(...add(add(c, round((k / seg) * Math.PI * 2 + t, r * (k % 2 ? 1 : 0.82))), [0, r * slope * 0.8, 0]), deep(o.one, 0.02 + 0.2 * u), 0))
      for (let k = 0; k < seg; k++) s.tri(rim[k], rim[(k + 1) % seg], tip)
    }
  }
  for (let t = 0; t < storeys; t++) {
    const u = (t + 0.15) / storeys
    const many = Math.max(3, Math.round(round_ * (1 - 0.45 * u)))
    const turn = db() * 6
    const own = 1 + db.bell() * 0.22 * wild
    for (let k = 0; k < many; k++) {
      const uu = clamp(u + (db.bell() * 0.35 * (0.3 + wild)) / storeys, 0, 0.985)
      const y = o.clear + o.crownTall * uu
      const a = turn + (k / many) * Math.PI * 2 + db.bell() * 0.25
      const l = Math.max(o.wide * 0.09, o.wide * (1 - uu) ** (0.8 + 0.3 * dense) * own * (1 + db.bell() * 0.3 * (0.2 + wild)))
      if (o.bare && db.yes(0.35)) continue
      const step = (o.crownTall / storeys) * 0.75
      const c = o.axis(Math.min(o.H * 0.93, y + step))
      const hue = db() * o.mixed
      const col = (g: number) => mixRgb(mixRgb(deep(o.one, clamp(g)), deep(o.two, clamp(g)), hue), SNOW, o.snow * smoothstep(0.6, 0.85, g))
      const light = 0.34 + 0.28 * uu + db.bell() * 0.1
      // (it sets out over the skirt under it and lies along it, its tip free)
      const turnUp = 0.7 + droop * 0.4
      const lie = Math.max(-1.7, slope * (0.8 - 0.5 * uu) + 0.16 + uu * 0.3 - step / (0.62 * l) - turnUp * 0.2)
      bough(s, c, a, l, { pairs, wide: l * (0.34 + 0.16 * dense) + o.wide * 0.07, rise: lie, turnUp, col, light, bare: o.bare })
    }
  }
  // its top: one shoot standing up
  const under = o.axis(o.H * 0.94)
  const topAt = add(o.axis(o.H * 0.97), [0, o.H * 0.03, 0])
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2
    s.tri(s.vertex(...under, deep(o.one, 0.3), 0), s.vertex(...add(under, round(a, o.wide * 0.08)), deep(o.one, 0.55), 0), s.vertex(...topAt, deep(o.one, 0.85), 0))
  }
  return s
}
/** One bough: a rib out and down and up again at its tip, a pair of pointed sprays at each step, hanging a little. */
function bough(s: Shape, from: V3, a: number, l: number, o: { pairs: number; wide: number; rise: number; turnUp: number; col: (g: number) => V3; light: number; bare: boolean }) {
  const out = round(a, 1)
  const side = round(a + Math.PI / 2, 1)
  const at = (u: number): V3 => add(add(from, out, l * u), [0, l * (o.rise * u + o.turnUp * u * u * 0.32), 0])
  if (o.bare) {
    const [p, q] = [at(0), at(1)]
    s.add(pipe([p, at(0.5), q], [l * 0.03, l * 0.018, 0], { seg: 3 }).fill(rgb(0x8c7f70), 0))
    return
  }
  let last = s.vertex(...at(-0.02), o.col(o.light * 0.3), 0)
  for (let i = 0; i < o.pairs; i++) {
    const u = (i + 1) / o.pairs
    const next = s.vertex(...at(u), o.col(o.light * (0.55 + 0.6 * u)), 0)
    const w = o.wide * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, u * 1.1))) * (1 - 0.62 * u * u)
    const q = at(Math.min(1.06, u + 0.09))
    for (const k of [-1, 1]) {
      const t = s.vertex(...add(add(q, side, k * w), [0, -w * 0.5, 0]), o.col(o.light + 0.1 + 0.42 * u), 0)
      if (k > 0) s.tri(last, t, next)
      else s.tri(last, next, t)
    }
    last = next
  }
}
/** Spiky leaves all round one place (a yucca's head, a dragon tree's). */
function rosette(at: V3, r: number, d: Dice, one: Tones, two: Tones, hue: number, n: number): Shape {
  const s = new Shape()
  for (let i = 0; i < n; i++) {
    const y = 1 - 1.45 * ((i + 0.5) / n)
    const h = Math.sqrt(1 - y * y)
    const a = i * GOLDEN + d.bell() * 0.2
    const way: V3 = [Math.sin(a) * h, y, Math.cos(a) * h]
    const l = r * d.in(0.85, 1.12) * (y < -0.1 ? 0.85 : 1)
    const side = unit(cross([0, 1, 0], way), [1, 0, 0])
    const w = r * 0.075
    const c = (g: number) => mixRgb(deep(one, clamp(g)), deep(two, clamp(g)), hue)
    const g = 0.4 + 0.35 * y + d.bell() * 0.12
    const mid = add(add(at, way, l * 0.45), [0, r * 0.03, 0])
    const [p, q] = [s.vertex(...add(mid, side, -w), c(g), 0), s.vertex(...add(mid, side, w), c(g), 0)]
    const f = s.vertex(...at, c(g - 0.4), 0)
    const e = s.vertex(...add(add(at, way, l), [0, -l * 0.12 * h, 0]), c(g + 0.3), 0)
    s.tri(f, q, p)
    s.tri(p, q, e)
  }
  // (a knot of wood they all come out of)
  s.add(ball(at, r * 0.12, one.dark, 5, 3))
  return s
}
/** A palm's head: feathers, fans or great paddles, a skirt of dead ones, and what it bears. */
function fronds(v: Values, d: Dice, head: V3, r: number, wide: number, one: Tones, two: Tones, stems: number, fine: number, bears = true): Shape {
  const s = new Shape()
  const kind = v.frond as string
  const n = Math.min(
    Math.floor((stems > 3 ? 1150 : stems > 2 ? 1500 : 1900) / stems / (kind === 'feather' ? 18 : 24)),
    Math.round((v.fronds as number) * (stems > 2 ? 0.6 : stems > 1 ? 0.75 : 1) * (0.55 + 0.45 * Math.min(1, fine * 1.4))),
  )
  const rise = v.rise as number
  const mixed = v.mixed as number
  const long = wide * (stems > 1 ? 0.8 : 1)
  const skirt = Math.round(((v.dead as number) * 9) / Math.max(1, stems - 1))
  const pairs = Math.max(3, Math.round(clamp(700 / (n * stems), 7, 15) * (0.4 + 0.6 * fine)))
  for (let i = 0; i < n + skirt; i++) {
    const dead = i >= n
    const k = dead ? 1 : i / Math.max(1, n - 1)
    const a = i * GOLDEN + d.bell() * 0.15
    const up = dead ? -1.05 - 0.2 * d() : 1.3 - k * (1.25 - 0.55 * rise) + d.bell() * 0.12
    const fall = dead ? 0.35 : (kind === 'fan' ? 0.5 : kind === 'paddle' ? 0.9 : 1.5 - 0.6 * rise) * (0.7 + 0.5 * k)
    const l = long * (dead ? 0.55 : 0.82 + 0.18 * Math.sin(Math.PI * k)) * d.in(0.92, 1.08)
    const hue = d() * mixed
    const brown = shades(rgb(0xa78650), 0.3)
    const col = (g: number): V3 => (dead ? deep(brown, clamp(g * 0.8)) : mixRgb(deep(one, clamp(g)), deep(two, clamp(g)), hue))
    const g = 0.52 + 0.22 * (1 - k) + d.bell() * 0.08
    const at = add(head, round(a, r * (dead ? 0.35 : 0.3), dead ? -r * 0.4 : r * 0.1))
    if (kind === 'fan') fan(s, at, a, up, fall, l, dead ? 0.5 : 0.16 + 0.36 * Math.min(1, k * 1.6), col, g, fine)
    else if (kind === 'paddle') paddle(s, at, a, up, fall, l, col, g, d)
    else feathered(s, at, a, up, fall, l, dead ? Math.max(4, Math.round(pairs * 0.6)) : pairs, l * (v.leafSize as number) * 6.5, col, g)
  }
  // a knot the leaves come out of
  s.add(ball(add(head, [0, r * 0.15, 0]), [r * 0.95, r * 1.1, r * 0.95], mixRgb(one.dark, rgb(0x6b4b2e), 0.6), 6, 3))
  const fruit = v.fruit as string
  if (fruit !== 'none' && bears) {
    const c = hex(v.fruitColour)
    const size = v.fruitSize as number
    const m = Math.ceil(Math.min(5, (v.fruits as number) / 4) / stems)
    for (let i = 0; i < m; i++) {
      const a = (i / m) * Math.PI * 2 + d.bell() * 0.3
      const out = add(head, [0, r * 0.2, 0])
      if (fruit === 'long') {
        if (i > (stems > 1 ? 0 : 1)) break
        s.add(bananas(out, add(head, round(a, r * 2.6, -r * 0.8 - size)), size, c))
      } else if (fruit === 'pair') {
        s.add(drop(out, add(head, round(a, r * 2.6 + size * 3, -r * 0.9 - size * 3)), size, c, d))
      } else s.add(ball(add(head, round(a, r * 0.8 + size * 0.3, -r * 0.45 - (i % 2) * size * 0.6)), size, c, 6, 4))
    }
  }
  return s
}
function feathered(s: Shape, at: V3, a: number, rise: number, fall: number, l: number, pairs: number, wide: number, col: (g: number) => V3, g: number) {
  const [out, side] = [round(a, 1), round(a + Math.PI / 2, 1)]
  let p = at
  let last = s.vertex(...p, col(g * 0.5), 0)
  let lastR = last
  for (let i = 0; i < pairs; i++) {
    const u = (i + 0.5) / pairs
    const w = rise - fall * u ** 1.15
    const step = (l / pairs) * (i === 0 ? 1.4 : 0.97)
    const way: V3 = add([0, Math.sin(w), 0], out, Math.cos(w))
    const q = add(p, way, step)
    const c = col(g * (0.6 + 0.4 * u) + 0.06)
    const next = s.vertex(...q, c, 0)
    const half = wide * (i === 0 ? 0.12 : Math.sin(Math.PI * (0.16 + 0.8 * u)) ** 0.7)
    const over = cross(way, side)
    for (const k of [-1, 1]) {
      // (its leaflets hang from the rib and point to its tip)
      const t = s.vertex(...add(add(add(q, side, k * half), way, half * 0.42), over, half * 0.3), col(g + 0.12 + 0.12 * u), 0)
      if (k > 0) s.tri(last, t, next)
      else s.tri(lastR, next, t)
    }
    last = lastR = next
    p = q
  }
}
function fan(
  s: Shape,
  at: V3,
  a: number,
  rise: number,
  fall: number,
  l: number,
  /** its stalk, of its length: the young ones' in the middle short, so the head has no hole */ stem: number,
  col: (g: number) => V3,
  g: number,
  fine: number,
) {
  const [out, side] = [round(a, 1), round(a + Math.PI / 2, 1)]
  const stalk: V3 = add([0, Math.sin(rise), 0], out, Math.cos(rise))
  const heart = add(at, stalk, l * stem)
  s.add(pipe([at, heart], [l * 0.018, l * 0.012], { seg: 3, ends: ['open', 'open'] }).fill(col(0.35), 0))
  const w = rise - fall
  const way: V3 = add([0, Math.sin(w), 0], out, Math.cos(w))
  const n = fine < 0.6 ? 5 : 9
  const c = s.vertex(...heart, col(g * 0.6), 0)
  const half = l * 0.52
  const pt = (k: number, r: number, drop: number) => {
    const t = (k / n) * 4.4 - 2.2
    return add(add(add(heart, way, Math.cos(t) * r), side, Math.sin(t) * r), [0, -drop * r * (0.4 + Math.abs(Math.sin(t)) * 0.5), 0])
  }
  for (let k = 0; k < n; k++) {
    // each finger a kite: folded together at the heart, its tip hanging
    const [l0, r0, e] = [s.vertex(...pt(k, half * 0.6, 0.1), col(g + 0.05), 0), s.vertex(...pt(k + 1, half * 0.6, 0.1), col(g - 0.12), 0), s.vertex(...pt(k + 0.5, half, 0.32), col(g + 0.25), 0)]
    s.tri(c, r0, l0)
    s.tri(l0, r0, e)
  }
}
function paddle(s: Shape, at: V3, a: number, rise: number, fall: number, l: number, col: (g: number) => V3, g: number, d: Dice) {
  const [out, side] = [round(a, 1), round(a + Math.PI / 2, 1)]
  const n = 6
  const wide = l * 0.17
  let p = at
  let row: [number, number, number] | null = null
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const w = rise - fall * u * 1.2
    const way: V3 = add([0, Math.sin(w), 0], out, Math.cos(w))
    if (i) p = add(p, way, (l / n) * (i === 1 ? 1.5 : 0.9))
    const over = cross(way, side)
    const half = i === 0 ? wide * 0.1 : i === 1 ? wide * 0.3 : i === n ? 0.01 : wide * Math.sin(Math.PI * (0.12 + 0.76 * ((i - 1) / (n - 1)))) ** 0.6
    const torn = 1 - (i > 2 && i < n ? d() * 0.25 : 0)
    const now: [number, number, number] = [
      s.vertex(...add(add(p, side, -half * torn), over, -half * 0.35), col(g + 0.16), 0),
      s.vertex(...p, col(g * 0.75 + 0.3), 0),
      s.vertex(...add(add(p, side, half), over, -half * 0.35), col(g), 0),
    ]
    if (row) {
      s.tri(row[0], row[1], now[0])
      s.tri(row[1], now[1], now[0])
      s.tri(row[1], row[2], now[1])
      s.tri(row[2], now[2], now[1])
    }
    row = now
  }
}
