import { MeshoptSimplifier } from 'meshoptimizer/simplifier'
import type { Answer, Ask } from './lod'
import { made, making } from './lodMake'

// The lighter copies' makings, off the page's own thread (./lod.ts sends them one at a time): a making a message, what
// it found the answer.

/** The answer to an ask, once the simplifier is ready. */
export async function answer({ id, kind, shape, sunSteps }: Ask): Promise<Answer> {
  try {
    await MeshoptSimplifier.ready
    return { id, made: made(making(kind, shape, sunSteps)) }
  } catch (e) {
    return { id, failed: String(e) }
  }
}

const page = globalThis as unknown as { postMessage(a: Answer): void; onmessage: ((e: MessageEvent<Ask>) => void) | null }
page.onmessage = (e) => void answer(e.data).then((a) => page.postMessage(a))
