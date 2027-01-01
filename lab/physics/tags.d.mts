import type { LawId } from './switch'

export type Tagged = {
  id: LawId
  name: string
  /** a law of nature, of living bodies, or a rule of the reckoning */
  kind: 'nature' | 'body' | 'reckoning'
  says: string
  formula: string
  math: string
  /** what is seen when it is off */
  without: string
  /** where its tag stands, a file each */
  acts: { file: string; name: string; line: number; text: string }[]
  /** it is written, and nobody sets it going: why */
  idle?: string
}
export function tagged(): Tagged[]
export function strays(): string[]
