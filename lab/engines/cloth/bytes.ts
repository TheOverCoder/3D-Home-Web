import { STITCHES, type Stitch } from '../../people/draw'
import type { Cloth } from '../../people/engine/recipe'
import { hex } from '../../people/piece'
import { printBytes } from './prints'
import { wantPrint } from './shader'

// A cloth's own words as the material reads them, the same on every corner of a garment: for the people (assemble.ts), a
// hung piece of it (swatch.ts) and anything else made of cloth (thing.ts).

const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
export const rgbOf = (s: string) => hex(s).map((v) => byte(Math.sqrt(v) * 255))
/** `aT`: size, turn, stitch, wear; `aC`: the third colour and shine; `aE`: the thread, whether it is given, and how a print
 *  is made; `add`: what goes on top of the cloth's own number in `aUv.z` (which print and where; it may pass 32767, and
 *  comes round again there). */
export type Bytes = { aT: number[]; aC: number[]; aE: number[]; add: number }
export function bytesOf(c: Cloth = {}): Bytes {
  const turn = (((c.turn ?? 0) % Math.PI) + Math.PI) % Math.PI
  const [add, how] = printBytes(c.print)
  if (add) wantPrint(c.print!.of)
  return {
    aT: [byte((c.scale ?? 1) * 64), byte((turn / Math.PI) * 255), STITCHES[(c.stitch ?? 'none') as Stitch] ?? 0, byte((c.wear ?? 0) * 255)],
    aC: [...rgbOf(c.third ?? '#ebdbb8'), byte((c.shine ?? 0) * 255)],
    aE: [...rgbOf(c.thread ?? '#e0a040'), (c.thread ? 128 : 0) + how],
    add,
  }
}
