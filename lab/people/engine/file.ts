import type { V3 } from '../sdf'
import type { Way } from './kit'

// A part as bytes, and back. Its places in 16 bits, what it is of the three colours in 8; everything it needs to follow a
// shape is beside each of its pieces.

export type PieceInfo = { name: string; v0: number; v1: number; way: Way }
export type PartInfo = { id: string; count: number; tris: number; lo: V3; size: V3; pieces: PieceInfo[] }
export type PartData = {
  info: PartInfo
  p: Float32Array
  n: Float32Array
  /** how open each place is (0 to 255), how much of the three colours it is, and the same for its second look and where that is */
  ao: Uint8Array
  c: Uint8Array
  c2: Uint8Array
  m: Uint8Array
  uv: Int16Array
  /** how far from two seams, and how far along each (1/16000 m) */
  seam: Int16Array
  kind: Uint8Array
  bi: Uint8Array
  bw: Uint8Array
  i: Uint32Array
}
/** corners' bytes in a file, and how fine a seam's distances are */
export const CORNER = 40
export const SEAM = 16000
export const pad = (n: number) => (n + 3) & ~3
/** text first, then the bytes, everything on fours */
export function wrap(head: object, bytes: number): { out: Uint8Array; at: number } {
  const text = new TextEncoder().encode(JSON.stringify(head))
  const at = 4 + pad(text.length)
  const out = new Uint8Array(at + bytes)
  new DataView(out.buffer).setUint32(0, text.length, true)
  out.set(text, 4)
  return { out, at }
}
export function unwrap<T>(buf: ArrayBuffer): { head: T; at: number } {
  const l = new DataView(buf).getUint32(0, true)
  return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, l))) as T, at: 4 + pad(l) }
}

export function readPart(buf: ArrayBuffer): PartData {
  const { head: info, at } = unwrap<PartInfo>(buf)
  const n = info.count
  let o = at
  const raw = new Uint16Array(buf, o, n * 4)
  o += n * 8
  const nr = new Int8Array(buf, o, n * 4)
  const nu = new Uint8Array(buf, o, n * 4)
  o += n * 4
  const cr = new Uint8Array(buf, o, n * 4)
  o += n * 4
  const c2r = new Uint8Array(buf, o, n * 4)
  o += n * 4
  const uv = new Int16Array(buf, o, n * 2)
  o += n * 4
  const bi = new Uint8Array(buf, o, n * 4)
  o += n * 4
  const bw = new Uint8Array(buf, o, n * 4)
  o += n * 4
  const seam = new Int16Array(buf, o, n * 4)
  o += n * 8
  const i = Uint32Array.from(new Uint16Array(buf, o, info.tris * 3))
  const out: PartData = {
    info,
    p: new Float32Array(n * 3),
    n: new Float32Array(n * 3),
    ao: new Uint8Array(n),
    c: new Uint8Array(n * 3),
    c2: new Uint8Array(n * 3),
    m: new Uint8Array(n),
    uv,
    seam,
    kind: new Uint8Array(n),
    bi,
    bw,
    i,
  }
  for (let k = 0; k < n; k++) {
    for (let a = 0; a < 3; a++) {
      out.p[k * 3 + a] = info.lo[a] + (raw[k * 4 + a] / 65535) * info.size[a]
      out.n[k * 3 + a] = nr[k * 4 + a] / 127
      out.c[k * 3 + a] = cr[k * 4 + a]
      out.c2[k * 3 + a] = c2r[k * 4 + a]
    }
    out.kind[k] = raw[k * 4 + 3]
    out.ao[k] = nu[k * 4 + 3]
    out.m[k] = cr[k * 4 + 3]
  }
  return out
}

/** What a part does to what is under it: for each of those, half a byte a corner: 0 not seen, else how light (1 to 15). */
export type OverInfo = { id: string; on: { id: string; count: number; at: number }[] }
export type Over = Record<string, Uint8Array>
export function readOver(buf: ArrayBuffer): Over {
  const { head, at } = unwrap<OverInfo>(buf)
  const out: Over = {}
  for (const q of head.on) {
    const v = new Uint8Array(q.count)
    const b = new Uint8Array(buf, at + q.at, (q.count + 1) >> 1)
    for (let k = 0; k < q.count; k++) v[k] = (b[k >> 1] >> ((k & 1) * 4)) & 15
    out[q.id] = v
  }
  return out
}
