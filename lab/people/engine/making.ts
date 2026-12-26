import { BONES } from '../bones'
import { make, solidOf } from '../piece'
import { clamp, nearest } from '../sdf'
import { SLACK } from '../wear'
import { CORNER, SEAM, wrap, type OverInfo, type PartData, type PartInfo } from './file'
import type { Baked, middle, Slot, Spec } from './kit'
import { baseBody } from './shape'

// Making a part: its shape to triangles, and what it covers of what is worn under it. The same functions make the
// catalogue once (bake.ts, in Node) and a garment nobody made before, in the page (a Worker calls them).

type Self = ReturnType<typeof middle>
export type MadeOf = ReturnType<Spec['make']>

/** A part's file (file.ts). `made`: what `spec.make` gave, when it is there already. Ask for `ready` (sdf.ts) first.
 *  `coarse` over 1: a quicker, plainer one, to look at while the real one is made. */
export function partFile(id: string, slot: Slot, made: MadeOf, s: Self, coarse = 1): Uint8Array {
  const { pieces } = made
  // (its own shade, and the body's; what is worn over or under it adds its own when it is worn)
  const round: Baked[] = [...pieces, ...(slot === 'head' || slot === 'body' ? [] : s.pieces.filter((p) => p.name !== 'feet' && p.name !== 'teeth'))]
  const info: PartInfo = { id, count: 0, tris: 0, lo: [Infinity, Infinity, Infinity], size: [0, 0, 0], pieces: [] }
  const all = pieces.map((q) => {
    const m = make([q], baseBody, round.includes(q) ? round : [q, ...round], coarse)
    const n = m.p.length / 3
    if (n) info.pieces.push({ name: q.name, v0: info.count, v1: info.count + n, way: q.way ?? {} })
    info.count += n
    return m
  })
  const hi = [-Infinity, -Infinity, -Infinity]
  for (const m of all)
    for (let k = 0; k < m.p.length; k++) {
      info.lo[k % 3] = Math.min(info.lo[k % 3], m.p[k])
      hi[k % 3] = Math.max(hi[k % 3], m.p[k])
    }
  for (let a = 0; a < 3; a++) info.size[a] = hi[a] - info.lo[a]
  const n = info.count
  info.tris = all.reduce((a, m) => a + m.i.length / 3, 0)
  if (n > 65535) throw new Error(`${id}: ${n} corners`)
  const { out: b, at } = wrap(info, n * CORNER + info.tris * 6)
  const v = new DataView(b.buffer)
  const u8 = (x: number) => Math.round(clamp(x) * 255)
  const i16 = (x: number) => Math.max(-32767, Math.min(32767, Math.round(x)))
  let k0 = 0
  let i0 = 0
  for (const m of all) {
    const c = m.p.length / 3
    for (let k = 0; k < c; k++) {
      const g = k0 + k
      for (let a = 0; a < 3; a++) {
        v.setUint16(at + g * 8 + a * 2, Math.round(((m.p[k * 3 + a] - info.lo[a]) / info.size[a]) * 65535), true)
        v.setInt8(at + n * 8 + g * 4 + a, Math.round(m.n[k * 3 + a] * 127))
        b[at + n * 12 + g * 4 + a] = u8(m.c[k * 3 + a])
        b[at + n * 16 + g * 4 + a] = u8(m.c2[k * 3 + a])
      }
      v.setUint16(at + g * 8 + 6, m.kind[k], true)
      b[at + n * 8 + g * 4 + 3] = u8(m.ao[k])
      b[at + n * 12 + g * 4 + 3] = u8(m.m[k])
      v.setInt16(at + n * 20 + g * 4, i16(m.uv[k * 2] * 4000), true)
      v.setInt16(at + n * 20 + g * 4 + 2, i16(m.uv[k * 2 + 1] * 4000), true)
      const w = [0, 1, 2, 3].map((a) => Math.round(m.bw[k * 4 + a] * 255))
      w[0] += 255 - (w[0] + w[1] + w[2] + w[3])
      for (let a = 0; a < 4; a++) {
        b[at + n * 24 + g * 4 + a] = m.bi[k * 4 + a]
        b[at + n * 28 + g * 4 + a] = w[a]
        v.setInt16(at + n * 32 + g * 8 + a * 2, i16(m.seam[k * 4 + a] * SEAM), true)
      }
    }
    for (const [k, i] of m.i.entries()) v.setUint16(at + n * CORNER + (i0 + k) * 2, i + k0, true)
    k0 += c
    i0 += m.i.length
  }
  return b
}

const ARMS = new Set(BONES.map((b, k) => (/^(arm|elbow|fore|wrist|hand|shoulder)/i.test(b) ? k : -1)))
const boxed = (ps: Baked[]) => nearest(...ps.filter((q) => !q.light).map((q) => solidOf(q)))
/** What one garment does to a part under it, for each of its corners: 0 not seen, else how light (1 to 15). Null: nothing. */
export function coverOf(slot: Slot, made: MadeOf): (inner: Slot, q: PartData) => Uint8Array | null {
  const near = boxed(made.pieces)
  const hides = made.cover.length ? nearest(...made.cover) : null
  return (inner, q) => {
    // (a sleeve under a sleeve may be the thicker one: it is hidden all the same)
    const slack = SLACK.by
    SLACK.by = inner === 'body' || inner === 'head' ? 0 : 0.03
    const deepOf = q.info.pieces.map((p) => (inner === 'body' ? -0.008 : ['seams', 'belt', 'waistband', 'cuffs'].includes(p.name) ? -0.007 : 0.003))
    const out = new Uint8Array(q.info.count)
    let any = false
    for (const [j, w] of q.info.pieces.entries())
      for (let k = w.v0; k < w.v1; k++) {
        const [x, y, z] = [q.p[k * 3], q.p[k * 3 + 1], q.p[k * 3 + 2]]
        // (arms hang beside the trousers, never in them)
        const arm = ARMS.has(q.bi[k * 4])
        let v: number
        // (a shirt's collar goes under a scarf, only its stand is seen above it; of a coat's, nothing stands up behind it)
        const way = inner === 'over' ? -1 : 1
        const tucked = (t: number) => hides!(x * (1 - t * 0.7 * way), y + 0.045 * t * way, (z + 0.014) * (1 - t * 0.7 * way) - 0.014) < -0.002
        if (slot === 'neck' && hides && (w.name === 'collar' || (w.name === 'lapel' && y > 1.42)) && [0.25, 0.5, 0.75].some(tucked)) v = 0
        else if (hides && !(arm && slot === 'bottom') && (inner !== 'body' || w.name !== 'feet' || slot === 'shoes') && hides(x, y, z) < -deepOf[j]) v = 0
        else {
          let shut = 0
          let weight = 0.55
          for (const h of [0.006, 0.016, 0.035, 0.065]) {
            shut += weight * clamp((h - near(x + q.n[k * 3] * h, y + q.n[k * 3 + 1] * h, z + q.n[k * 3 + 2] * h)) / h)
            weight *= 0.62
          }
          v = 1 + Math.round(14 * clamp(1 - shut * (inner === 'head' && y > 1.47 ? 0.5 : 0.7), 0.1, 1))
        }
        if (v < 15) any = true
        out[k] = v
      }
    SLACK.by = slack
    return any ? out : null
  }
}
/** All that a part covers, as a file. */
export function overFile(id: string, on: { id: string; v: Uint8Array }[]): Uint8Array {
  const info: OverInfo = { id, on: [] }
  let at = 0
  for (const q of on) {
    info.on.push({ id: q.id, count: q.v.length, at })
    at += (q.v.length + 1) >> 1
  }
  const w = wrap(info, at)
  for (const [j, q] of on.entries()) for (let k = 0; k < q.v.length; k++) w.out[w.at + info.on[j].at + (k >> 1)] |= q.v[k] << ((k & 1) * 4)
  return w.out
}
