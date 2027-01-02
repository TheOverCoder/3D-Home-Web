import type { LawId } from './switch'

export type Tagged = {
  id: LawId
  name: string
  /** a law of nature, of living bodies, or a rule of the reckoning */
  kind: 'nature' | 'body' | 'reckoning'
  says: string
  formula: string
  math: string
  /** where its formula is written down by others; none: the rule is ours. `note`: what of it is ours all the same */
  source?: { name: string; link: string; note?: string }
  /** what is seen when it is off */
  without: string
  /** it can be made weaker and stronger, and not only put out */
  strong: boolean
  /** how strong it can be made, against nature (1); none: twice */
  most?: number
  /** where its tag stands, a file each */
  acts: { file: string; name: string; line: number; text: string }[]
  /** it is written, and nobody sets it going: why */
  idle?: string
}
export function tagged(): Tagged[]
export function strays(): string[]
