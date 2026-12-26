import { readFileSync, writeFileSync } from 'node:fs'
import { BONES } from '../bones'
import { make, KIND } from '../piece'
import { clamp, nearest, ready, type Sdf } from '../sdf'
import { readPart, wrap, type OverInfo, type PartInfo } from './file'
import { middle, type Baked } from './kit'
import { PARTS } from './parts'
import { goesOver } from './rules'
import { baseBody } from './shape'
import { SLACK } from '../wear'

// `node` this (bundled) with a folder and what to do: `part <id>` makes one part; `over <id>` works out what it covers of
// the parts it is worn over (they must be there already); `list` writes the catalogue; `ids` prints their names.

await ready
const [out, what, ...ids] = process.argv.slice(2)
const t0 = performance.now()
const s = middle()
if (what === 'ids') console.log(PARTS.map((p) => p.id).join('\n'))
if (what === 'covers')
  console.log(
    PARTS.filter((p) => PARTS.some((q) => q !== p && goesOver(p, q)))
      .map((p) => p.id)
      .join('\n'),
  )
if (what === 'list')
  writeFileSync(
    `${out}/parts.json`,
    JSON.stringify(
      PARTS.map((p) => {
        const card: Partial<typeof p> = { ...p }
        delete card.make
        return card
      }),
    ),
  )
const ARMS = new Set(BONES.map((b, k) => (/^(arm|elbow|fore|wrist|hand|shoulder)/i.test(b) ? k : -1)))
const boxed = (ps: Baked[]) =>
  nearest(
    ...ps
      .filter((q) => !q.light)
      .map<Sdf>((q) => (x, y, z) => {
        const mx = q.mirror && q.lo[0] >= 0 ? Math.abs(x) : x
        const far = Math.hypot(Math.max(q.lo[0] - mx, 0, mx - q.hi[0]), Math.max(q.lo[1] - y, 0, y - q.hi[1]), Math.max(q.lo[2] - z, 0, z - q.hi[2]))
        return far > 0.07 ? far : q.f(x, y, z)
      }),
  )
for (const id of ids) {
  const spec = PARTS.find((p) => p.id === id)
  if (!spec) throw new Error(`no part ${id}`)
  const { pieces, cover } = spec.make(s)
  if (what === 'part') {
    // (its own shade, and the body's; what is worn over or under it adds its own when it is worn)
    const round: Baked[] = [...pieces, ...(spec.slot === 'head' || spec.slot === 'body' ? [] : s.pieces.filter((p) => p.name !== 'feet' && p.name !== 'teeth'))]
    const count = { v: 0 }
    const info: PartInfo = { id, count: 0, tris: 0, lo: [Infinity, Infinity, Infinity], size: [0, 0, 0], pieces: [] }
    const made = pieces.map((q) => {
      const m = make([q], baseBody, round.includes(q) ? round : [q, ...round])
      const n = m.p.length / 3
      if (n) info.pieces.push({ name: q.name, v0: count.v, v1: count.v + n, way: q.way ?? {} })
      count.v += n
      return m
    })
    const hi = [-Infinity, -Infinity, -Infinity]
    for (const m of made)
      for (let k = 0; k < m.p.length; k++) {
        info.lo[k % 3] = Math.min(info.lo[k % 3], m.p[k])
        hi[k % 3] = Math.max(hi[k % 3], m.p[k])
      }
    for (let a = 0; a < 3; a++) info.size[a] = hi[a] - info.lo[a]
    const n = count.v
    const tris = made.reduce((a, m) => a + m.i.length / 3, 0)
    info.count = n
    info.tris = tris
    if (n > 65535) throw new Error(`${id}: ${n} corners`)
    const { out: b, at } = wrap(info, n * 32 + tris * 6)
    const v = new DataView(b.buffer)
    const u8 = (x: number) => Math.round(clamp(x) * 255)
    const uv = (x: number) => Math.max(-32767, Math.min(32767, Math.round(x * 4000)))
    let k0 = 0
    let i0 = 0
    for (const m of made) {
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
        v.setInt16(at + n * 20 + g * 4, uv(m.uv[k * 2]), true)
        v.setInt16(at + n * 20 + g * 4 + 2, uv(m.uv[k * 2 + 1]), true)
        const w = [0, 1, 2, 3].map((a) => Math.round(m.bw[k * 4 + a] * 255))
        w[0] += 255 - (w[0] + w[1] + w[2] + w[3])
        for (let a = 0; a < 4; a++) {
          b[at + n * 24 + g * 4 + a] = m.bi[k * 4 + a]
          b[at + n * 28 + g * 4 + a] = w[a]
        }
      }
      for (const [k, i] of m.i.entries()) v.setUint16(at + n * 32 + (i0 + k) * 2, i + k0, true)
      k0 += c
      i0 += m.i.length
    }
    writeFileSync(`${out}/${id}.bin`, b)
    console.log(id, 'triangles', tris, 'corners', n, 'KB', Math.round(b.length / 1024), 's', ((performance.now() - t0) / 1000).toFixed(1))
  }
  if (what === 'over') {
    const near = boxed(pieces)
    const hides = cover.length ? nearest(...cover) : null
    // (a sleeve under a sleeve may be the thicker one: it is hidden all the same)
    SLACK.by = 0.03
    const info: OverInfo = { id, on: [] }
    const bytes: Uint8Array[] = []
    let at = 0
    for (const inner of PARTS) {
      if (inner === spec || !goesOver(spec, inner)) continue
      const file = readFileSync(`${out}/${inner.id}.bin`)
      const q = readPart(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer)
      SLACK.by = inner.slot === 'body' || inner.slot === 'head' ? 0 : 0.03
      const deepOf = q.info.pieces.map((p) => (inner.slot === 'body' ? -0.008 : ['seams', 'belt', 'waistband', 'cuffs'].includes(p.name) ? -0.007 : inner.slot === 'head' ? 0.003 : 0.003))
      const b = new Uint8Array((q.info.count + 1) >> 1)
      let any = false
      for (const [j, w] of q.info.pieces.entries())
        for (let k = w.v0; k < w.v1; k++) {
          const [x, y, z] = [q.p[k * 3], q.p[k * 3 + 1], q.p[k * 3 + 2]]
          // (arms hang beside the trousers, never in them)
          const arm = ARMS.has(q.bi[k * 4])
          let v: number
          if (hides && !(arm && spec.slot === 'bottom') && (inner.slot !== 'body' || w.name !== 'feet' || spec.slot === 'shoes') && hides(x, y, z) < -deepOf[j]) v = 0
          else {
            let shut = 0
            let weight = 0.55
            for (const h of [0.006, 0.016, 0.035, 0.065]) {
              shut += weight * clamp((h - near(x + q.n[k * 3] * h, y + q.n[k * 3 + 1] * h, z + q.n[k * 3 + 2] * h)) / h)
              weight *= 0.62
            }
            v = 1 + Math.round(14 * clamp(1 - shut * (inner.slot === 'head' && y > 1.47 ? 0.5 : 0.7), 0.1, 1))
          }
          if (v < 15) any = true
          b[k >> 1] |= v << ((k & 1) * 4)
        }
      if (!any) continue
      info.on.push({ id: inner.id, count: q.info.count, at })
      bytes.push(b)
      at += b.length
    }
    const w = wrap(info, at)
    for (const [k, b] of bytes.entries()) w.out.set(b, w.at + info.on[k].at)
    writeFileSync(`${out}/${id}.over.bin`, w.out)
    console.log('over', id, info.on.length, 'KB', Math.round(w.out.length / 1024), 's', ((performance.now() - t0) / 1000).toFixed(1))
  }
}
void KIND
