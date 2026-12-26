import type { Body } from './body'
import { clamp, lighter, mix, nearest, skinOf, slope, type Sdf, type V3 } from './sdf'

// A piece: one shape with what it is made of. Pieces are turned to triangles one by one and joined into the one mesh a
// person is drawn with.

/** What a surface is made of (the shader draws the weave, the strands, the stitches: no pictures). */
export const KIND = { skin: 0, cloth: 1, plaid: 2, stripes: 3, denim: 4, knit: 5, hair: 6, leather: 7, rubber: 8, metal: 9, eye: 10, flowers: 11, dots: 12, cord: 13, straw: 14, fur: 15 } as const
export type Kind = keyof typeof KIND

export type Look = { c: V3; c2?: V3; m?: number }
export type Piece = {
  name: string
  f: Sdf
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
  seam?: (x: number, y: number, z: number, part: number) => [number, number, number, number]
  /** what moves it: by place (none given), or one bone */
  bones?: (x: number, y: number, z: number) => [number, number][]
  /** not drawn where it is this deep under one of these */
  under?: Sdf[]
  deep?: number
  /** how much of the near things' shade it does not take (0 to 1) */
  air?: number | ((x: number, y: number, z: number) => number)
  /** where its form matters more: more triangles there (1 as anywhere) */
  care?: (x: number, y: number, z: number) => number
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

/** The pieces as one mesh; `round` them is what throws shade on them. */
export function make(pieces: Piece[], body: Body, round = pieces): Made {
  const out: Made = { p: [], n: [], c: [], c2: [], m: [], uv: [], kind: [], ao: [], bi: [], bw: [], seam: [], i: [], tris: {} }
  const shade = round.filter((q) => !q.light)
  // (each only where it is: far from its box it throws no shade)
  const boxed = shade.map<Sdf>((q) => (x, y, z) => {
    const dx = Math.max(q.lo[0] - x, 0, x - q.hi[0])
    const dy = Math.max(q.lo[1] - y, 0, y - q.hi[1])
    const dz = Math.max(q.lo[2] - z, 0, z - q.hi[2])
    const far = Math.hypot(dx, dy, dz)
    return far > 0.07 ? far : q.f(x, y, z)
  })
  const all = nearest(...boxed)
  for (const q of pieces) {
    const raw = q.mirror ? skinOf(q.f, [q.lo[0] > 0 ? q.lo[0] : -q.h * 0.5, q.lo[1], q.lo[2]], q.hi, q.h) : skinOf(q.f, q.lo, q.hi, q.h)
    let tri = raw.i
    if (q.mirror) for (let k = 0; k < raw.p.length; k += 3) if (q.lo[0] <= 0 && raw.p[k] < q.h * 0.42) raw.p[k] = 0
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
    const p = Float32Array.from(raw.p)
    const n = new Float32Array(p.length)
    const looks: Look[] = []
    const marks = new Float32Array(count * 4)
    const used = new Uint8Array(count)
    for (const k of tri) used[k] = 1
    for (let k = 0; k < count; k++) {
      const [x, y, z] = [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]
      if (!used[k]) {
        looks.push({ c: [0, 0, 0] })
        continue
      }
      const g = slope(q.f, x, y, z, Math.max(0.0007, q.h * 0.45))
      n.set(g, k * 3)
      const l: Look = typeof q.look === 'function' ? q.look(x, y, z) : { c: q.look, c2: q.look2 }
      looks.push(l)
      marks.set([Math.sqrt(l.c[0]), Math.sqrt(l.c[1]), Math.sqrt(l.c[2]), clamp((l.m ?? 0) * 2 - 0.5) * 1.4], k * 4)
    }
    const felt = n.slice()
    if (q.care)
      for (let k = 0; k < count; k++) {
        const v = q.care(p[k * 3], p[k * 3 + 1], p[k * 3 + 2])
        for (let a = 0; a < 3; a++) felt[k * 3 + a] *= v
      }
    const tris = lighter(p, felt, Uint32Array.from(tri), marks, 4, q.mirror ? q.tris / 2 : q.tris, q.error ?? 0.02)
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
          out.seam.push(...(q.seam ? q.seam(x, y, z, part) : NO_SEAM))
          // how open the place is: what is near it along its own way out
          let shut = 0
          let weight = 0.55
          for (const h of [0.006, 0.016, 0.035, 0.065]) {
            shut += weight * clamp((h - all(x + g[0] * h, y + g[1] * h, z + g[2] * h)) / h)
            weight *= 0.62
          }
          out.ao.push(clamp(1 - shut * 0.85 * (1 - (typeof q.air === 'function' ? q.air(x, y, z) : (q.air ?? 0))), 0.12, 1))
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
