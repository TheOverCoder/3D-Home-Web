import type { Body } from './body'
import { clamp, lighter, mix, nearest, skinOf, slope, type Sdf, type V3 } from './sdf'
import { follow, trim, turnIn, type Net, type Sheet } from './sheet'

// A piece: one shape with what it is made of. Pieces are turned to triangles one by one and joined into the one mesh a
// person is drawn with.

/** What a surface is made of (the shader draws the weave, the strands, the stitches: no pictures). */
export const KIND = {
  skin: 0,
  cloth: 1,
  plaid: 2,
  stripes: 3,
  denim: 4,
  knit: 5,
  hair: 6,
  leather: 7,
  rubber: 8,
  metal: 9,
  eye: 10,
  flowers: 11,
  dots: 12,
  cord: 13,
  straw: 14,
  fur: 15,
  // (cloths, a row each in lab/engines/cloth/patterns.ts: a new one takes the next number, and none ever changes)
  twill: 16,
  linen: 17,
  satin: 18,
  velvet: 19,
  rib: 20,
  cable: 21,
  moss: 22,
  waffle: 23,
  quilted: 24,
  puffer: 25,
  fleece: 26,
  canvas: 27,
  pleated: 28,
  tweed: 29,
  sequins: 30,
  breton: 31,
  bandsWide: 32,
  retro: 33,
  serape: 34,
  upright: 35,
  candy: 36,
  ticking: 37,
  pinstripe: 38,
  deck: 39,
  gingham: 40,
  tartan: 41,
  tartanDark: 42,
  tattersall: 43,
  windowpane: 44,
  madras: 45,
  chevron: 46,
  missoni: 47,
  herringbone: 48,
  slant: 49,
  hound: 50,
  glen: 51,
  checker: 52,
  argyle: 53,
  harlequin: 54,
  scales: 55,
  damask: 56,
  trellis: 57,
  meander: 58,
  lace: 59,
  eyelet: 60,
  zebra: 61,
  pinDots: 62,
  confetti: 63,
  rings: 64,
  triangles: 65,
  plus: 66,
  stars: 67,
  hearts: 68,
  moons: 69,
  snow: 70,
  leopard: 71,
  terrazzo: 72,
  daisies: 73,
  roses: 74,
  tulips: 75,
  blossom: 76,
  ditsy: 77,
  sprigs: 78,
  sunflowers: 79,
  hibiscus: 80,
  leaves: 81,
  ferns: 82,
  monstera: 83,
  wheat: 84,
  paisley: 85,
  lemons: 86,
  cherries: 87,
  strawberries: 88,
  carrots: 89,
  mushrooms: 90,
  birds: 91,
  fish: 92,
  cats: 93,
  hens: 94,
  butterflies: 95,
  bees: 96,
  boats: 97,
  sheep: 98,
  ginger: 99,
  fairisle: 100,
  nordic: 101,
  lice: 102,
  deer: 103,
  heartKnit: 104,
  folk: 105,
  kilim: 106,
  camo: 107,
  water: 108,
  tieDye: 109,
  marble: 110,
  cow: 111,
  patchwork: 112,
} as const
export type Kind = keyof typeof KIND

export type Look = { c: V3; c2?: V3; m?: number }
export type Piece = {
  name: string
  f: Sdf
  /** the shape it is lit as, where its own goes in under another and is not to be seen doing so */
  lit?: Sdf
  lo: V3
  hi: V3
  /** the grid it is made at, and the triangles it may keep */
  h: number
  tris: number
  /** the most it may move while it is made lighter (metres) */
  error?: number
  kind: Kind
  /** its colour, and where a second colour shows (m over 0.5) */
  look: V3 | ((x: number, y: number, z: number) => Look)
  look2?: V3
  /** the pattern's own directions: which part of the piece a place belongs to, and where it is on it (metres) */
  part?: (x: number, y: number, z: number) => number
  uv?: (x: number, y: number, z: number, part: number) => [number, number]
  /** where it is sewn: how far a place is from two of its seams and how far along each it is, [d, t, d, t] in metres (9: no
   *  seam near). What the thread looks like is the wearer's choice (recipe.ts, Cloth). */
  seam?: (x: number, y: number, z: number, part: number, uv: [number, number]) => [number, number, number, number]
  /** what moves it: by place (none given), or one bone */
  bones?: (x: number, y: number, z: number) => [number, number][]
  /** cloth: `f` is only its outer face (and what is under it, inside), cut along lines (sheet.ts) */
  sheet?: Sheet
  /** made already, of plain triangles (a button): no shape is followed. `f` is still what throws shade */
  ready?: { p: number[]; n: number[]; i: number[] }
  /** not drawn where it is this deep under one of these */
  under?: Sdf[]
  deep?: number
  /** how much of the near things' shade it does not take (0 to 1) */
  air?: number | ((x: number, y: number, z: number) => number)
  /** where its form matters more: more triangles there (1 as anywhere) */
  care?: (x: number, y: number, z: number) => number
  /** where none of its corners is given up: another piece goes on from there, and an edge with four corners is no arm */
  whole?: (x: number, y: number, z: number) => boolean
  /** a thing that throws no shade on the rest (a strand, a lash) */
  light?: boolean
  /** the same on both sides: one side is made, and the other is its mirror (`mirrorBones` of the bones is by place) */
  mirror?: boolean
}
export type Made = {
  p: number[]
  n: number[]
  c: number[]
  c2: number[]
  m: number[]
  uv: number[]
  kind: number[]
  ao: number[]
  bi: number[]
  bw: number[]
  /** four a corner (Piece.seam) */
  seam: number[]
  i: number[]
  tris: Record<string, number>
}

const NO_SEAM = [9, 0, 9, 0]
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
/** '#rrggbb' as the light it is. */
export const hex = (s: string): V3 => {
  const n = parseInt(s.slice(1), 16)
  return [lin(((n >> 16) & 255) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)]
}
export const tone = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k]
export const wash = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], clamp(t)), mix(a[1], b[1], clamp(t)), mix(a[2], b[2], clamp(t))]

/** A piece of cloth, cut (one side of it when the other is its mirror: the middle line is no edge). */
function sheetOf(q: Piece): Net {
  const { cuts = [], bare = [] } = q.sheet!
  const half: Sdf[] = q.mirror && q.lo[0] <= 0 ? [(x) => -x] : []
  const lo: V3 = half.length ? [-q.h * 2.5, q.lo[1], q.lo[2]] : q.lo
  const m = follow(q.f, lo, q.hi, q.h, [...cuts, ...bare, ...half])
  for (const c of half) trim(m, q.f, c, 0, q.h)
  if (half.length) for (let k = 0; k < m.p.length; k += 3) if (Math.abs(m.p[k]) < q.h * 0.05) m.p[k] = 0
  for (const c of bare) trim(m, q.f, c, 0, q.h)
  for (const [b, c] of cuts.entries()) trim(m, q.f, c, 1 << b, q.h)
  return m
}
/** The pieces as one mesh; `round` them is what throws shade on them. */
/** A piece as what stands in the light's way: only as far as its cloth goes, and only near its box. */
export function solidOf(q: Piece): Sdf {
  const cuts = [...(q.sheet?.cuts ?? []), ...(q.sheet?.bare ?? [])]
  return (x, y, z) => {
    const mx = q.mirror && q.lo[0] >= 0 ? Math.abs(x) : x
    const far = Math.hypot(Math.max(q.lo[0] - mx, 0, mx - q.hi[0]), Math.max(q.lo[1] - y, 0, y - q.hi[1]), Math.max(q.lo[2] - z, 0, z - q.hi[2]))
    if (far > 0.07) return far
    // (out of its box there is none of it, however its form goes on: a slipper's band throws no shade up the shin)
    let d = Math.max(q.f(x, y, z), far)
    if (d < 0.07) for (const c of cuts) d = Math.max(d, c(x, y, z))
    return d
  }
}
/** Where a body may grow round though it is flat as it is made (the chest, and behind): a corner is kept every so far there,
 *  in the skin and in whatever lies over it. With the few that a flat place needs, a full chest was a cone of three triangles. */
function grows(p: ArrayLike<number>, tri: ArrayLike<number>, at: Uint8Array): number {
  const kept = new Map<string, V3[]>()
  const [R, A] = [0.021, 3]
  let more = 0
  for (const k of new Set(Array.from(tri))) {
    const c: V3 = [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]
    const ax = Math.abs(c[0])
    if (!(ax < 0.145 && c[1] > 1.165 && c[1] < 1.33 && c[2] > 0.045) && !(ax < 0.15 && c[1] > 0.84 && c[1] < 1.02 && c[2] < -0.06)) continue
    const key = c.map((v) => Math.floor(v / R))
    let free = true
    for (let n = 0; n < 27 && free; n++) {
      const near = kept.get(`${key[0] + (n % A) - 1},${key[1] + (Math.floor(n / A) % A) - 1},${key[2] + Math.floor(n / 9) - 1}`)
      if (near?.some((q) => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) < R)) free = false
    }
    if (!free) continue
    const own = key.join()
    kept.set(own, [...(kept.get(own) ?? []), c])
    at[k] = 1
    more++
  }
  return more
}
/** A sleeve's end stays round: every so far along its cut edge a corner is kept, whatever else is left out. */
function roundEnds(p: ArrayLike<number>, tri: ArrayLike<number>, edge: ArrayLike<number>, body: Body): { at: Uint8Array; more: number } {
  const at = new Uint8Array(p.length / 3)
  const kept: V3[] = []
  for (const k of new Set(Array.from(tri))) {
    if (!edge[k]) continue
    const c: V3 = [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]
    if (Math.abs(c[0]) < 0.2 || body.armT(...c) < 0.12) continue
    if (kept.some((q) => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) < 0.012)) continue
    kept.push(c)
    at[k] = 1
  }
  return { at, more: Math.round(kept.length * 1.5) }
}
/** `coarse` over 1: at a wider grid with fewer triangles, for a quick first look. */
export function make(made: Piece[], body: Body, round = made, coarse = 1): Made {
  const pieces = coarse === 1 ? made : made.map((q) => (q.ready ? q : { ...q, h: q.h * coarse, tris: q.tris / coarse }))
  const out: Made = { p: [], n: [], c: [], c2: [], m: [], uv: [], kind: [], ao: [], bi: [], bw: [], seam: [], i: [], tris: {} }
  const shade = round.filter((q) => !q.light)
  const boxed = shade.map((q) => solidOf(q))
  const all = nearest(...boxed)
  for (const q of pieces) {
    const net: Net | null = q.ready ? { ...q.ready, edge: [] } : q.sheet ? sheetOf(q) : null
    const raw = net ?? (q.mirror ? skinOf(q.f, [q.lo[0] > 0 ? q.lo[0] : -q.h * 0.5, q.lo[1], q.lo[2]], q.hi, q.h) : skinOf(q.f, q.lo, q.hi, q.h))
    let tri = raw.i
    if (q.mirror && !net) for (let k = 0; k < raw.p.length; k += 3) if (q.lo[0] <= 0 && raw.p[k] < q.h * 0.42) raw.p[k] = 0
    if (q.under?.length) {
      const cover = nearest(...q.under)
      const deep = q.deep ?? 0.004
      const hid = new Uint8Array(raw.p.length / 3)
      for (let k = 0; k < hid.length; k++) hid[k] = cover(raw.p[k * 3], raw.p[k * 3 + 1], raw.p[k * 3 + 2]) < -deep ? 1 : 0
      const keep: number[] = []
      for (let k = 0; k < tri.length; k += 3) if (!(hid[tri[k]] && hid[tri[k + 1]] && hid[tri[k + 2]])) keep.push(tri[k], tri[k + 1], tri[k + 2])
      tri = keep
    }
    if (!tri.length) continue
    const count = raw.p.length / 3
    let p = Float32Array.from(raw.p)
    let n = net ? Float32Array.from(net.n) : new Float32Array(p.length)
    const looks: Look[] = []
    // (a sheet's seams weigh too: a line of thread stays a line)
    const wide = net && q.seam ? 6 : 4
    const marks = new Float32Array(count * wide)
    const used = new Uint8Array(count)
    for (const k of tri) used[k] = 1
    for (let k = 0; k < count; k++) {
      const [x, y, z] = [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]
      if (!used[k]) {
        looks.push({ c: [0, 0, 0] })
        continue
      }
      if (!net) n.set(slope(q.lit ?? q.f, x, y, z, Math.max(0.0007, q.h * 0.45)), k * 3)
      const l: Look = typeof q.look === 'function' ? q.look(x, y, z) : { c: q.look, c2: q.look2 }
      looks.push(l)
      marks.set([Math.sqrt(l.c[0]), Math.sqrt(l.c[1]), Math.sqrt(l.c[2]), clamp((l.m ?? 0) * 2 - 0.5) * 1.4], k * wide)
      if (net && q.seam) {
        const part = q.part ? q.part(x, y, z) : 0
        const s = q.seam(x, y, z, part, q.uv ? q.uv(x, y, z, part) : [0, 0])
        marks.set([clamp(s[0], -0.03, 0.03) * 60, clamp(s[2], -0.03, 0.03) * 60], k * wide + 4)
      }
    }
    const felt = n.slice()
    if (q.care)
      for (let k = 0; k < count; k++) {
        const v = q.care(p[k * 3], p[k * 3 + 1], p[k * 3 + 2])
        for (let a = 0; a < 3; a++) felt[k * 3 + a] *= v
      }
    const held = net && !q.ready && coarse === 1 ? roundEnds(p, tri, net.edge, body) : q.whole ? { at: new Uint8Array(count), more: 0 } : null
    if (held && q.whole) for (let k = 0; k < count; k++) if (used[k] && q.whole(p[k * 3], p[k * 3 + 1], p[k * 3 + 2])) held.at[k] = 1
    if (held && (net || q.whole) && coarse === 1) held.more += grows(p, tri, held.at)
    let tris: ArrayLike<number> = q.ready ? tri : lighter(p, felt, Uint32Array.from(tri), marks, wide, (q.mirror ? q.tris / 2 : q.tris) + (held?.more ?? 0), q.error ?? 0.02, 0.012, held?.at)
    let dim: number[] | null = null
    if (net && q.sheet) {
      for (const k of new Set(Array.from(tris))) n.set(slope(q.f, p[k * 3], p[k * 3 + 1], p[k * 3 + 2], Math.max(0.0007, q.h * 0.45)), k * 3)
      const more = turnIn(p, n, tris, net.edge, q.sheet, q.h)
      p = Float32Array.from([...p, ...more.p])
      n = Float32Array.from([...n, ...more.n])
      dim = more.shade
      for (const k of more.from) looks.push(looks[k])
      tris = [...Array.from(tris), ...more.i]
    }
    // its corners, each once for every part of the pattern it lies on
    const seen = new Map<string, number>()
    const kind = KIND[q.kind]
    const sides = q.mirror ? [1, -1] : [1]
    for (let k = 0; k < tris.length * sides.length; k += 3) {
      const way = k < tris.length ? 1 : -1
      const kk = k % tris.length
      const ids = way > 0 ? [tris[kk], tris[kk + 1], tris[kk + 2]] : [tris[kk], tris[kk + 2], tris[kk + 1]]
      const c: V3 = [0, 1, 2].map((a) => ((p[ids[0] * 3 + a] + p[ids[1] * 3 + a] + p[ids[2] * 3 + a]) / 3) * (a ? 1 : way)) as V3
      const part = q.part ? q.part(...c) : 0
      const mid = q.uv ? q.uv(...c, part) : [0, 0]
      for (const v of ids) {
        const [x, y, z] = [p[v * 3] * way, p[v * 3 + 1], p[v * 3 + 2]]
        let uv = q.uv ? q.uv(x, y, z, part) : ([0, 0] as [number, number])
        // (round a seam: on the same side of it as the triangle's middle; a third number says how long the way round is)
        const turnAt = (uv as unknown as number[])[2]
        if (turnAt) uv = [uv[0] - Math.round((uv[0] - mid[0]) / turnAt) * turnAt, uv[1]]
        const key = `${x === 0 ? 1 : way}|${v}|${part}|${Math.round(uv[0] * 200)}`
        let at = seen.get(key)
        if (at === undefined) {
          at = out.p.length / 3
          seen.set(key, at)
          const l = looks[v]
          const g: V3 = [x === 0 && q.mirror ? 0 : n[v * 3] * way, n[v * 3 + 1], n[v * 3 + 2]]
          out.p.push(x, y, z)
          out.n.push(...g)
          out.c.push(...l.c)
          out.c2.push(...(l.c2 ?? q.look2 ?? l.c))
          out.m.push(l.m ?? 0)
          out.uv.push(uv[0], uv[1])
          out.kind.push(kind)
          out.seam.push(...(q.seam ? q.seam(x, y, z, part, uv) : NO_SEAM))
          // how open the place is: what is near it along its own way out
          let shut = 0
          let weight = 0.55
          for (const h of [0.006, 0.016, 0.035, 0.065]) {
            shut += weight * clamp((h - all(x + g[0] * h, y + g[1] * h, z + g[2] * h)) / h)
            weight *= 0.62
          }
          const open = clamp(1 - shut * 0.85 * (1 - (typeof q.air === 'function' ? q.air(x, y, z) : (q.air ?? 0))), 0.12, 1)
          // (a turned edge is lit as the face it belongs to; what is inside is dark)
          out.ao.push(dim && v >= count ? Math.max(0.1, dim[v - count] * (dim[v - count] > 0.7 ? 1 : 0.8)) : open)
          const b = q.bones ? q.bones(x, y, z) : body.move(x, y, z)
          for (let j = 0; j < 4; j++) {
            out.bi.push(b[j]?.[0] ?? 0)
            out.bw.push(b[j]?.[1] ?? 0)
          }
        }
        out.i.push(at)
      }
    }
    out.tris[q.name] = (out.tris[q.name] ?? 0) + (tris.length / 3) * sides.length
  }
  return out
}
