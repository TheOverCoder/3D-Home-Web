// How heavy a thing is for whoever carries it: the one rule, for who writes a day (a slower way, a second pair of hands),
// for the bodies (how they lean and lift) and for the game. Only the share counts: the thing's kilos of the most they lift
// once. The steps are coarse on purpose: nobody who looks on can tell 20 kilos from 25, and everybody sees "with effort".

/** `light`: in one hand, as if nothing; `two`: both hands, a little lean; `heavy`: a slow lift and short steps; `strain`: with
 *  all they have, and it is put down to rest; `no`: they try, and it stays where it is */
export type Load = 'light' | 'two' | 'heavy' | 'strain' | 'no'
/** from which share each step begins (10 kilos in one hand and 25 in two are what an ordinary man is asked to carry at work; the rest by eye) */
const FROM: readonly (readonly [Load, number])[] = [['no', 1], ['strain', 0.7], ['heavy', 0.4], ['two', 0.15]] // prettier-ignore
/** the share of all they have that a thing asks of them; `tired` 0 to 1: after a long day a third less is left */
export const shareOf = (kg: number, strong: number, tired = 0) => kg / Math.max(1, strong * (1 - 0.3 * tired))
export const loadOf = (share: number): Load => FROM.find(([, from]) => share >= from)?.[0] ?? 'light'
/** How fast they walk with it, against how they walk (1). Real people slow down little; here it is to be seen. */
export function paceWith(share: number): number {
  const line = [[0, 1], [0.15, 1], [0.4, 0.88], [0.7, 0.68], [1, 0.45]] as const // prettier-ignore
  const k = line.findIndex(([at]) => share < at)
  if (k < 0) return line[line.length - 1][1]
  const [[a, va], [b, vb]] = [line[Math.max(0, k - 1)], line[k]]
  return b === a ? vb : va + ((vb - va) * (share - a)) / (b - a)
}
/** Two who carry one thing: a little less than both together, and never so much that one of them alone could not hold a half. */
export const together = (a: number, b: number) => Math.min(0.85 * (a + b), 2 * Math.min(a, b))

export type Build = {
  /** what they weigh, kilos */
  kg: number
  age: number
  she?: boolean
  /** how trained they are: 0 as most are, 1 a lifter */
  trained?: number
}
/** The most they lift once, kilos. */
export function strongOf({ kg, age, she, trained = 0 }: Build): number {
  // (a child: a share of its own weight, more with the years)
  if (age < 16) return kg * (0.25 + 0.025 * Math.max(0, age - 4))
  const [plain, best] = she ? [0.6, 1.6] : [0.9, 2.3]
  const years = age <= 45 ? 1 : Math.max(0.55, 1 - (age - 45) * 0.0115)
  return kg * (plain + (best - plain) * trained) * years
}
/** Someone of whom nothing is said. */
export const STRONG = { grown: 60, kid: 12 }
