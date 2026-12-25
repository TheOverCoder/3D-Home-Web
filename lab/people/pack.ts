import type { Made } from './piece'
import type { V3 } from './sdf'

// A made person as bytes: small enough to send, in the types the graphics card reads as they are.

export type Head = { name: string; count: number; tris: number; parts: Record<string, number>; tall: number; joints: Record<string, V3>; lo: V3; size: V3; headAt: V3; head: number }

const pad = (n: number) => (n + 3) & ~3
export function pack(made: Made, info: { name: string; tall: number; joints: Record<string, V3>; headAt: V3; head: number }): Uint8Array {
  const count = made.p.length / 3
  const lo: V3 = [Infinity, Infinity, Infinity]
  const hi: V3 = [-Infinity, -Infinity, -Infinity]
  for (let k = 0; k < made.p.length; k++) {
    lo[k % 3] = Math.min(lo[k % 3], made.p[k])
    hi[k % 3] = Math.max(hi[k % 3], made.p[k])
  }
  const size: V3 = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]]
  const head: Head = { ...info, count, tris: made.i.length / 3, parts: made.tris, lo, size }
  const text = new TextEncoder().encode(JSON.stringify(head))
  const at = 4 + pad(text.length)
  // position 8, normal 4, colour + openness 4, second colour + where 4, pattern 6 (+2), bones 4, weights 4
  const out = new Uint8Array(at + count * 36 + made.i.length * (count > 65535 ? 4 : 2))
  const v = new DataView(out.buffer)
  v.setUint32(0, text.length, true)
  out.set(text, 4)
  const u8 = (x: number) => Math.max(0, Math.min(255, Math.round(x * 255)))
  let o = at
  for (let k = 0; k < count; k++, o += 8) for (let a = 0; a < 3; a++) v.setUint16(o + a * 2, Math.round(((made.p[k * 3 + a] - lo[a]) / size[a]) * 65535), true)
  for (let k = 0; k < count; k++, o += 4) for (let a = 0; a < 3; a++) v.setInt8(o + a, Math.round(made.n[k * 3 + a] * 127))
  for (let k = 0; k < count; k++, o += 4) out.set([...[0, 1, 2].map((a) => u8(Math.sqrt(Math.max(0, made.c[k * 3 + a])))), u8(made.ao[k])], o)
  for (let k = 0; k < count; k++, o += 4) out.set([...[0, 1, 2].map((a) => u8(Math.sqrt(Math.max(0, made.c2[k * 3 + a])))), u8(made.m[k])], o)
  // (the pattern's places in quarter millimetres)
  const q = (x: number) => Math.max(-32767, Math.min(32767, Math.round(x * 4000)))
  for (let k = 0; k < count; k++, o += 8) {
    v.setInt16(o, q(made.uv[k * 2]), true)
    v.setInt16(o + 2, q(made.uv[k * 2 + 1]), true)
    v.setInt16(o + 4, made.kind[k], true)
  }
  for (let k = 0; k < count; k++, o += 4) for (let a = 0; a < 4; a++) out[o + a] = made.bi[k * 4 + a]
  for (let k = 0; k < count; k++, o += 4) {
    const w = [0, 1, 2, 3].map((a) => Math.round(made.bw[k * 4 + a] * 255))
    w[0] += 255 - (w[0] + w[1] + w[2] + w[3])
    out.set(w, o)
  }
  for (const i of made.i) {
    if (count > 65535) v.setUint32(o, i, true)
    else v.setUint16(o, i, true)
    o += count > 65535 ? 4 : 2
  }
  return out
}
