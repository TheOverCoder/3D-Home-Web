// Chance out of a number: the same number, the same run of chances.

export type Dice = {
  (): number
  /** between two numbers */
  in: (a: number, b: number) => number
  /** about 0, most of it near (−1 to 1) */
  bell: () => number
  pick: <T>(l: readonly T[], odds?: readonly number[]) => T
  yes: (odds?: number) => boolean
  /** a run of its own, by a name: what is added to one part of a thing does not change the rest of it */
  of: (name: string | number) => Dice
}
const mixed = (a: number, b: number) => {
  let t = Math.imul(a ^ (b + 0x9e3779b9), 0x85ebca6b)
  t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35)
  return (t ^ (t >>> 16)) | 0
}
export function dice(seed: number): Dice {
  let s = mixed(seed | 0, 0x51ab)
  const r = (() => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }) as Dice
  r.in = (a, b) => a + (b - a) * r()
  r.bell = () => (r() + r() + r()) / 1.5 - 1
  r.pick = (l, odds) => {
    if (!odds) return l[Math.min(l.length - 1, Math.floor(r() * l.length))]
    let k = r() * odds.reduce((a, b) => a + b, 0)
    for (const [i, o] of odds.entries()) if ((k -= o) < 0) return l[i]
    return l[l.length - 1]
  }
  r.yes = (odds = 0.5) => r() < odds
  r.of = (name) => {
    let h = 7
    for (const c of String(name)) h = Math.imul(h, 31) + c.charCodeAt(0)
    return dice(mixed(seed | 0, h))
  }
  return r
}
