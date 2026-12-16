// What the graphics card says of itself through WebGPU, asked once as the page loads: a first guess at how much this
// phone or tablet can draw, before a single frame is measured. The game is not drawn with WebGPU (its materials and its
// film look are WebGL's); the browser's WebGPU is only asked who is there. A browser that has it on a phone is a recent
// one on recent hardware, and its adapter says whether it is a real graphics card or software standing in for one —
// more than WebGL tells (Safari hides the card's name). The guess only chooses where Auto starts: from the first
// seconds of play the frame rate decides (src/scene/Experience.tsx, QualityGovernor).
import type { Quality } from '../store'

/** What was found: a real card with room (`strong`), software standing in for one (`weak`), or nothing to go by. */
export type GpuClass = 'strong' | 'weak' | 'unknown'

/** The little of a WebGPU adapter that is read. */
export interface AdapterLike {
  isFallbackAdapter?: boolean
  info?: { isFallbackAdapter?: boolean }
  limits?: { maxTextureDimension2D?: number }
}

/** An adapter's class: software is weak; a card that holds 8k textures is one with room. */
export function classOf(adapter: AdapterLike | null | undefined): GpuClass {
  if (!adapter) return 'unknown'
  if (adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter) return 'weak'
  return (adapter.limits?.maxTextureDimension2D ?? 0) >= 8192 ? 'strong' : 'unknown'
}

/** Where Auto starts on a phone or tablet whose profile would start it at `start`: a tier up on a strong card with
 *  memory to spare (`memory` in GB, where the browser says), the lowest on software, else as it was. */
export function startFor(start: Quality, gpu: GpuClass, lowMemory: boolean, memory: number | undefined): Quality {
  if (gpu === 'weak') return 'low'
  if (gpu !== 'strong' || lowMemory) return start
  if (memory !== undefined && memory < 6) return start
  return start === 'low' ? 'medium' : 'high'
}

/** What the last asking found (null: not asked on this visit), for the report a player copies (src/lib/diagnostics.ts). */
export const probed = { gpu: null as GpuClass | null }

/** Asks the browser's WebGPU for its adapter (`unknown` where there is none, or it does not answer within `wait` ms). */
export async function probeGpu(wait = 1500): Promise<GpuClass> {
  const gpu = (navigator as { gpu?: { requestAdapter: () => Promise<AdapterLike | null> } }).gpu
  let found: GpuClass = 'unknown'
  if (gpu) {
    try {
      const late = new Promise<null>((r) => setTimeout(() => r(null), wait))
      found = classOf(await Promise.race([gpu.requestAdapter(), late]))
    } catch {
      /* no answer: nothing to go by */
    }
  }
  probed.gpu = found
  return found
}
