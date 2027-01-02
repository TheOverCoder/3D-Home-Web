import { BONES } from '../bones'
import { make, solidOf } from '../piece'
import { clamp, nearest, type Sdf } from '../sdf'
import { SLACK } from '../wear'
import { CORNER, SEAM, wrap, type OverInfo, type PartData, type PartInfo } from './file'
import type { Baked, middle, Slot, Spec } from './kit'
import { baseBody } from './shape'

// Making a part: its shape to triangles, and what it covers of what is worn under it. The same functions make the
// catalogue once (bake.ts, in Node) and a garment nobody made before, in the page (a Worker calls them).

type Self = ReturnType<typeof middle>
export type MadeOf = ReturnType<Spec['make']>
/** what of a person shades nothing worn on them */
const UNSEEN = new Set(['feet', 'teeth', 'teethLow', 'tongue'])

/** A part's file (file.ts). `made`: what `spec.make` gave, when it is there already. Ask for `ready` (sdf.ts) first.
 *  `coarse` over 1: a quicker, plainer one, to look at while the real one is made. */
export function partFile(id: string, slot: Slot, made: MadeOf, s: Self, coarse = 1): Uint8Array {
  const { pieces } = made
  // (its own shade, and the body's; what is worn over or under it adds its own when it is worn)
  const round: Baked[] = [...pieces, ...(slot === 'head' || slot === 'body' ? [] : s.pieces.filter((p) => !UNSEEN.has(p.name)))]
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

const ARMS = new Set(BONES.map((b, k) => (/^(arm|elbow|wrist|fingers)/i.test(b) ? k : -1)))
/** what is looked in at, how far in it is there (metres), and the room it must have round it */
const SEEN_IN = new Set<Slot>(['body', 'top', 'bottom', 'socks'])
const [IN, ROOM] = [0.045, 0.004]
/** A garment hides only where it is: its own pieces' box. (What covers is a form of its own, and it may go on past the cloth: a
 *  kerchief's went on down to the knees, and whoever wore it in a skirt had no legs.) */
const within = (ps: Baked[], f: Sdf): Sdf => {
  const box = [0, 1, 2].map((k) => [Math.min(...ps.map((q) => (k || !q.mirror ? q.lo[k] : -q.hi[0]))), Math.max(...ps.map((q) => q.hi[k]))])
  return (x, y, z) => ([x, y, z].every((v, k) => v > box[k][0] - 0.01 && v < box[k][1] + 0.01) ? f(x, y, z) : 1)
}
/** Ways an eye may look in over the edge of what is worn round the neck: from above, all round. */
const LOOKS = [0.15, 0.5, 1, 1.8].flatMap((k) =>
  Array.from({ length: 12 }, (_, i) => {
    const [a, up] = [(i * Math.PI) / 6, 1 / Math.hypot(1, k)]
    return [Math.sin(a) * k * up, up, Math.cos(a) * k * up]
  }),
)
/** Is there a way in to a corner, past this cloth, for an eye in front of it? (A sheet's form is filled behind it: who stands in
 *  that fill is not in the cloth, and is seen over its edge, from nearly straight above.) */
const openTo = (cloth: Sdf, p: readonly number[], n: readonly number[]) =>
  LOOKS.some(([a, b, c]) => {
    if (a * n[0] + b * n[1] + c * n[2] < 0) return false
    let filled = b > 0.85
    for (let h = 0.004; h < 0.2;) {
      const d = cloth(p[0] + a * h, p[1] + b * h, p[2] + c * h)
      if (d > 0.002) filled = false
      else if (!filled) return false
      h += Math.max(0.003, d * 0.8)
    }
    return !filled
  })
const boxed = (ps: Baked[]) => nearest(...ps.filter((q) => !q.light).map((q) => solidOf(q)))
/** What one garment does to a part under it, for each of its corners: 0 not seen, else how light (1 to 15). Null: nothing. */
export function coverOf(slot: Slot, made: MadeOf): (inner: Slot, q: PartData) => Uint8Array | null {
  const near = boxed(made.pieces)
  const whole = made.cover.length ? nearest(...made.cover) : null
  const bounded = whole && within(made.pieces, whole)
  return (inner, q) => {
    // (hair is pressed in under a hat, and what of it stood over the hat is hidden too)
    const hides = inner === 'hair' ? whole : bounded
    // (a sleeve under a sleeve may be the thicker one: it is hidden all the same)
    const slack = SLACK.by
    SLACK.by = inner === 'body' || inner === 'head' ? 0 : 0.03
    const deepOf = q.info.pieces.map((p) => (inner === 'body' ? -0.008 : ['seams', 'belt', 'waistband', 'cuffs'].includes(p.name) ? -0.007 : 0.003))
    const out = new Uint8Array(q.info.count)
    let any = false
    // (what is hidden, but only as deep as someone can look in: an arm goes on up a wide sleeve, a leg up a trouser's)
    const deep: number[] = []
    /** how light a corner is under it, 1 to 15 */
    const lit = (k: number) => {
      const [x, y, z] = [q.p[k * 3], q.p[k * 3 + 1], q.p[k * 3 + 2]]
      let shut = 0
      let weight = 0.55
      for (const h of [0.006, 0.016, 0.035, 0.065]) {
        shut += weight * clamp((h - near(x + q.n[k * 3] * h, y + q.n[k * 3 + 1] * h, z + q.n[k * 3 + 2] * h)) / h)
        weight *= 0.62
      }
      return 1 + Math.round(14 * clamp(1 - shut * (inner === 'head' && y > 1.47 ? 0.5 : 0.7), 0.1, 1))
    }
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
        else v = lit(k)
        // (a thick cuff in a narrower sleeve does not come out through it: the sleeve is over it)
        if (v && arm && inner === 'top' && slot === 'over' && near(x, y, z) > -0.003 && near(x - q.n[k * 3] * 0.013, y - q.n[k * 3 + 1] * 0.013, z - q.n[k * 3 + 2] * 0.013) < 0) v = 0
        // (a kerchief stands off the neck: from above one sees in, down to the shirt's collar and the chest)
        if (!v && slot === 'neck' && (inner === 'body' || inner === 'head' || inner === 'top') && openTo(near, [x, y, z], [q.n[k * 3], q.n[k * 3 + 1], q.n[k * 3 + 2]])) v = lit(k)
        if (!v && SEEN_IN.has(inner)) deep.push(k)
        if (v < 15) any = true
        out[k] = v
      }
    if (deep.length && any) {
      const shown = new Map<string, number[]>()
      const cell = (x: number, y: number, z: number) => `${Math.floor(x / IN)},${Math.floor(y / IN)},${Math.floor(z / IN)}`
      for (let k = 0; k < out.length; k++)
        if (out[k]) {
          const key = cell(q.p[k * 3], q.p[k * 3 + 1], q.p[k * 3 + 2])
          const l = shown.get(key)
          if (l) l.push(k)
          else shown.set(key, [k])
        }
      const near2 = (k: number) => {
        const [x, y, z] = [q.p[k * 3], q.p[k * 3 + 1], q.p[k * 3 + 2]]
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++)
            for (let c = -1; c <= 1; c++)
              for (const j of shown.get(cell(x + a * IN, y + b * IN, z + c * IN)) ?? [])
                if (Math.hypot(q.p[j * 3] - x, q.p[j * 3 + 1] - y, q.p[j * 3 + 2] - z) < IN && ARMS.has(q.bi[j * 4]) === ARMS.has(q.bi[k * 4])) return true
        return false
      }
      const more: [number, number][] = []
      for (const k of deep) {
        if (!near2(k)) continue
        // (only with room round it: a tight cuff has nothing to look into, and skin would come through it)
        const [x, y, z] = [q.p[k * 3], q.p[k * 3 + 1], q.p[k * 3 + 2]]
        const [a, b, c] = [q.n[k * 3], q.n[k * 3 + 1], q.n[k * 3 + 2]]
        const room = inner === 'body' ? ROOM : 2 * ROOM
        if ([0, room / 2, room].every((h) => near(x + a * h, y + b * h, z + c * h) < 0)) more.push([k, Math.min(5, lit(k))])
      }
      for (const [k, v] of more) out[k] = v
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
