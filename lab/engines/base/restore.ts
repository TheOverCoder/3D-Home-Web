import { leftOf, STEPS, type Left, type State, type Step } from './keep'

// A thing or a place put right in steps one sees: clear, wash, roof, boards, paint, plant. Pure: what it needs now, what one
// deed does, what comes next. A deed is one step done at one house and all that stands by it (or, with no houses, at all of
// it), so a place takes a few deeds a step and a house three to five in all; the last deed of a step takes whatever is left
// of it anywhere, so nobody hunts for the last spot. No three.js, no dice: the same place, the same deeds.

/** What is left undone once these are done. */
export function after(left: Left, done: readonly Step[]): Left {
  return Object.fromEntries(STEPS.map((s) => [s, done.includes(s) ? 0 : typeof left === 'number' ? left : (left[s] ?? 0)]))
}

/** How a place is kept: all of it, and single things by their number (place/keep.ts has the same, as `Kept`). */
export type Keeping = { all: State; own?: Readonly<Record<number, State>> }
/** One thing of a place as far as mending goes, at its number in the place: where it stands, which steps change anything on
 *  it (`stepsOf` in wear.ts; `clear` is the ground's and is everybody's), how much of the place it is, and whether it is a
 *  house: the deeds go house by house. A thing by itself is a place of one: `[{ at: [0, 0], steps }]`. */
export type Part = { at: readonly [number, number]; steps: readonly Step[]; weight?: number; home?: boolean }
/** A step as it stands: how much of it is left (0: done, to 1), in how many deeds, and whether the place has any of it. */
export type Need = { step: Step; left: number; deeds: number; any: boolean }
/** One deed: this step at these things (their numbers), round this spot, so wide. `last`: it ends the step. */
export type Deed = { step: Step; things: number[]; at: [number, number]; r: number; last: boolean }

/** Under this much left of a step on a thing there is nothing to see or do. */
const SOME = 0.02
/** A deed that would do less than this share of what is left of its step goes with the one before it. */
const LITTLE = 0.12
const stateOf = (k: Keeping, n: number): State => k.own?.[n] ?? k.all
const has = (p: Part, s: Step) => s === 'clear' || p.steps.includes(s)
const leftAt = (k: Keeping, parts: readonly Part[], n: number, s: Step) => (has(parts[n], s) ? leftOf(stateOf(k, n).left, s) : 0)

/** The place in a few groups, a house each with what stands nearest it (`most` at most, so a step is never more than three deeds; no house: one group), in the order
 *  one would walk them from `from`: the nearest first, then the nearest to that. */
export function groups(parts: readonly Part[], from: readonly [number, number] = [0, 0], most = 3): number[][] {
  let mids = parts.flatMap((p, n) => (p.home ? [{ at: [...p.at] as [number, number], n: 1, first: n }] : []))
  if (!mids.length) return parts.length ? [parts.map((_, n) => n)] : []
  // (more houses than deeds: the two nearest go together, again and again)
  while (mids.length > most) {
    let [a, b, near] = [0, 1, Infinity]
    for (let i = 0; i < mids.length; i++)
      for (let j = i + 1; j < mids.length; j++) {
        const d = Math.hypot(mids[i].at[0] - mids[j].at[0], mids[i].at[1] - mids[j].at[1])
        if (d < near) [a, b, near] = [i, j, d]
      }
    const [p, q] = [mids[a], mids[b]]
    const one = { at: [(p.at[0] * p.n + q.at[0] * q.n) / (p.n + q.n), (p.at[1] * p.n + q.at[1] * q.n) / (p.n + q.n)] as [number, number], n: p.n + q.n, first: Math.min(p.first, q.first) }
    mids = mids.filter((_, i) => i !== a && i !== b).concat(one)
  }
  const out = mids.map((): number[] => [])
  parts.forEach((p, n) => {
    let [best, near] = [0, Infinity]
    mids.forEach((m, i) => {
      const d = Math.hypot(p.at[0] - m.at[0], p.at[1] - m.at[1])
      if (d < near) [best, near] = [i, d]
    })
    out[best].push(n)
  })
  const order: number[] = []
  let at = from
  while (order.length < mids.length) {
    let [best, near] = [-1, Infinity]
    mids.forEach((m, i) => {
      const d = Math.hypot(m.at[0] - at[0], m.at[1] - at[1])
      // (as far, the one that was made first: never by chance)
      if (!order.includes(i) && (d < near - 1e-9 || (Math.abs(d - near) <= 1e-9 && m.first < mids[best].first))) [best, near] = [i, d]
    })
    order.push(best)
    at = mids[best].at
  }
  return order.map((i) => out[i])
}

/** The deeds still to do, in the order they read well: step by step as `STEPS` has them (or only `step`), each step house
 *  by house from `from`. */
export function deeds(k: Keeping, parts: readonly Part[], from: readonly [number, number] = [0, 0], step?: Step): Deed[] {
  const all = groups(parts, from)
  const out: Deed[] = []
  for (const s of step ? [step] : STEPS) {
    const weigh = (n: number) => leftAt(k, parts, n, s) * (parts[n].weight ?? 1)
    const todo = all.map((g) => g.filter((n) => leftAt(k, parts, n, s) > SOME)).filter((g) => g.length)
    // (the ground's weeds are nobody's thing: with nothing else left of `clear` they are still one deed)
    if (!todo.length && s === 'clear' && leftOf(k.all.left, s) > SOME && parts.length) todo.push([])
    const whole = todo.reduce((sum, g) => sum + g.reduce((q, n) => q + weigh(n), 0), 0)
    const mine: number[][] = []
    for (const g of todo) {
      const share = whole ? g.reduce((q, n) => q + weigh(n), 0) / whole : 1
      if (mine.length && share < LITTLE) mine[mine.length - 1].push(...g)
      else mine.push([...g])
    }
    // (and a first little one goes with the next)
    if (mine.length > 1 && whole && mine[0].reduce((q, n) => q + weigh(n), 0) / whole < LITTLE) mine.splice(0, 2, [...mine[0], ...mine[1]])
    mine.forEach((things, i) => {
      const of = things.length ? things : parts.map((_, n) => n)
      const sum = of.reduce((q, n) => q + (parts[n].weight ?? 1), 0) || 1
      const at: [number, number] = [0, 1].map((j) => of.reduce((q, n) => q + parts[n].at[j] * (parts[n].weight ?? 1), 0) / sum) as [number, number]
      const r = Math.max(...of.map((n) => Math.hypot(parts[n].at[0] - at[0], parts[n].at[1] - at[1])), 0)
      out.push({ step: s, things: [...things].sort((a, b) => a - b), at, r, last: i === mine.length - 1 })
    })
  }
  return out
}

/** Each of the six steps as it stands now. */
export function needs(k: Keeping, parts: readonly Part[], from: readonly [number, number] = [0, 0]): Need[] {
  const todo = deeds(k, parts, from)
  return STEPS.map((step) => {
    const mine = parts.map((p, n) => (has(p, step) ? n : -1)).filter((n) => n >= 0)
    const sum = mine.reduce((q, n) => q + (parts[n].weight ?? 1), 0)
    let left = sum ? mine.reduce((q, n) => q + leftAt(k, parts, n, step) * (parts[n].weight ?? 1), 0) / sum : 0
    const count = todo.filter((d) => d.step === step).length
    // (weeds on the ground with every thing cleared: still something)
    if (step === 'clear' && count) left = Math.max(left, leftOf(k.all.left, step), SOME)
    return { step, left: count ? Math.min(1, left) : 0, deeds: count, any: mine.length > 0 && (step !== 'clear' || parts.length > 0) }
  })
}
/** How much of all the work is left, 0 to 1: the mean of the steps the place has. */
export function undone(k: Keeping, parts: readonly Part[]): number {
  const mine = needs(k, parts).filter((n) => n.any)
  return mine.length ? mine.reduce((q, n) => q + n.left, 0) / mine.length : 0
}
/** The deed that comes next (of `step`, or of the first step with something left); null: nothing is left to do. */
export const next = (k: Keeping, parts: readonly Part[], from: readonly [number, number] = [0, 0], step?: Step): Deed | null => deeds(k, parts, from, step)[0] ?? null

const zero = (l: Left, s: Step, to = 0): Left => Object.fromEntries(STEPS.map((q) => [q, q === s ? to : leftOf(l, q)]))
const same = (a: State, b: State) => a.years === b.years && STEPS.every((s) => leftOf(a.left, s) === leftOf(b.left, s))
/** The place once the deed is done: its step is taken back at its things; the step's last deed takes it back everywhere.
 *  The years stay. What it is given is not changed. A deed that is not of this place as it stands does what it can. */
export function done(k: Keeping, parts: readonly Part[], d: Deed): Keeping {
  const s = d.step
  const own: Record<number, State> = { ...k.own }
  let all = k.all
  if (d.last) {
    all = { ...all, left: zero(all.left, s) }
    for (const n of Object.keys(own)) own[+n] = { ...own[+n], left: zero(own[+n].left, s) }
  } else {
    for (const n of d.things) if (n >= 0 && n < parts.length) own[n] = { ...stateOf(k, n), left: zero(stateOf(k, n).left, s) }
    if (s === 'clear') {
      // the ground belongs to no thing: it is weeded a share with each deed
      const left = deeds(k, parts, d.at, s).length
      const share = left > 1 ? (left - 1) / left : 0
      all = { ...all, left: zero(all.left, s, leftOf(all.left, s) * share) }
      // (what is not done yet keeps what it had)
      parts.forEach((_, n) => {
        if (!d.things.includes(n) && !own[n] && leftOf(k.all.left, s) > 0) own[n] = k.all
      })
    }
  }
  // (a step with no deed left, of which no thing here has anything, is not left over as a number nobody can take back)
  for (const q of STEPS) {
    if (deeds({ all, own }, parts, d.at, q).length) continue
    all = { ...all, left: zero(all.left, q) }
    for (const n of Object.keys(own)) own[+n] = { ...own[+n], left: zero(own[+n].left, q) }
  }
  // (what is kept as all the rest needs no word of its own)
  const mine = Object.entries(own).filter(([, st]) => !same(st, all))
  // (nothing left at all: plain 0, the place as it never was neglected)
  if (!mine.length && STEPS.every((q) => leftOf(all.left, q) === 0)) return { all: { ...all, left: 0 } }
  return mine.length ? { all, own: Object.fromEntries(mine) } : { all }
}
/** All the deeds, done one after another: the place put right, and every stage on the way. */
export function through(k: Keeping, parts: readonly Part[], from: readonly [number, number] = [0, 0]): { deed: Deed; after: Keeping }[] {
  const out: { deed: Deed; after: Keeping }[] = []
  for (let d = next(k, parts, from); d && out.length < 200; d = next(k, parts, d.at)) {
    k = done(k, parts, d)
    out.push({ deed: d, after: k })
  }
  return out
}
