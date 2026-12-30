import { cut, Store, type Cut } from './assemble'
import { lights } from './light'
import type { Recipe } from './recipe'
import type { Card } from './rules'

// The Worker of the clothes people change into (cut.ts): a recipe in, plain numbers out. It has read the parts itself; once
// nothing more is asked of it they are let go, or a day's outfits would all stay (some 2 MB each).

export type Order = { cards?: readonly Card[]; n?: number; r?: Recipe }
export type Made = { n: number; cut?: Cut; far?: Awaited<ReturnType<typeof lights>>; why?: string }

const port = globalThis as unknown as { onmessage: ((e: MessageEvent<Order>) => void) | null; postMessage: (m: Made, give?: Transferable[]) => void }
let store: Store | null = null
let left = 0
/** a part's file holds the part and what it covers (`join` in ../build.mjs) */
const bring = async (file: string) => {
  const [id] = file.split('.')
  const f = await fetch(`p/${id}.bin`)
  if (!f.ok) throw new Error(`${id}: ${f.status}`)
  const all = await f.arrayBuffer()
  const at = 4 + new DataView(all).getUint32(0, true)
  return file.endsWith('.over.bin') ? all.slice(at) : all.slice(4, at)
}
/** All that may be handed over instead of copied. */
const givable = (c: Cut, far: Made['far']) => [...Object.values(c), ...Object.values(c.face), c.face.eyes?.uv, ...far!].flatMap((v) => (ArrayBuffer.isView(v) ? [v.buffer as ArrayBuffer] : []))
port.onmessage = async ({ data: { cards, n, r } }) => {
  if (cards) store = new Store([...cards], bring)
  if (n === undefined || !r) return
  left++
  try {
    const c = await cut(store!, r)
    const far = await lights(c)
    port.postMessage({ n, cut: c, far }, givable(c, far))
  } catch (e) {
    port.postMessage({ n, why: String(e) })
  }
  if (!--left) store!.parts.clear()
}
