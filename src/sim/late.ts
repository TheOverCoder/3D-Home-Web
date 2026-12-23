// The late game as a table: `SIM_LATE=on npm run sim` (./run.sim.ts). The good player (./policy.ts, and from PLANS_FROM
// the plan of ./planner.ts) plays a new farm on several dice, with the old gates open as in play, and this reads what
// each level from `from` to `to` was: how long, what it earned, what it opened and whether that was used; which recipes
// a player never has a reason to make; what the gates bring for the time they take; and when the coins have nothing
// left to buy. For whoever adds a row (a recipe, a crop, a machine, an animal, a ladder, a price): the row is in the
// player's plans by being a row, and its line here says whether it is worth anything. The levels before `from` are
// played too, each run (a farm of level 28 made by hand would be a guess at what a player has by then).

import { CROPS, LADDERS, MACHINES, MACHINE_IDS, PRODUCERS, SELLABLE, cropById, type CropId, type MachineId, type ProduceId, type ProducerId, type Recipe } from '../farm/data'
import { jobAdds } from '../farm/economy'
import { FRUIT_KINDS } from '../farm/decor'
import { UNLOCKS, opensAt, recipeUnlock, unlockLevel, unlockName, type UnlockId } from '../farm/unlocks'
import { WILDS, wildSeconds } from '../farm/wilds'
import { simulate, type Mark, type SimRun, type Tally } from './play'
import { plantedRound } from './trips'

export interface LateSpan {
  from: number
  to: number
}
export const LATE: LateSpan & { seeds: readonly number[]; most: number } = { from: 28, to: 50, seeds: [1, 2], most: 2400 }

/** The runs the table is read from. The same seeds in the same order give the same table: a shopper's number, which
 *  says who sits in the café (src/farm/state/market.ts, moveShoppers), runs on from one farm to the next, so a seed
 *  played second is not quite the seed played first. */
export const playLate = (seeds: readonly number[] = LATE.seeds, to = LATE.to): SimRun[] => seeds.map((seed) => simulate({ minutes: 0, until: to, most: LATE.most, seed, wilds: true }))

const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
const r0 = (n: number) => String(Math.round(n))
const r1 = (n: number) => n.toFixed(1)

/** The two marks a level lies between, on each run that got to its end. */
const spans = (runs: readonly SimRun[], from: number, to: number) => runs.flatMap((r) => (r.marks[from] && r.marks[to] ? [[r.marks[from], r.marks[to]] as const] : []))
const between = (runs: readonly SimRun[], from: number, to: number, count: (m: Mark) => number) => mean(spans(runs, from, to).map(([a, b]) => count(b) - count(a)))

export interface LevelRow {
  level: number
  /** the runs that finished it */
  runs: number
  minutes: number
  /** coins a minute from sales, orders and the village (less what a trip gives away) */
  coins: number
  xp: number
  opens: UnlockId[]
}

/** The levels from `from` to `to`, each as the runs played it. */
export function levelRows(runs: readonly SimRun[], { from, to }: LateSpan = LATE): LevelRow[] {
  const out: LevelRow[] = []
  for (let level = from; level < to; level++) {
    const n = spans(runs, level, level + 1).length
    if (!n) break
    const minutes = between(runs, level, level + 1, (m) => m.minute)
    const per = (count: (m: Mark) => number) => between(runs, level, level + 1, count) / minutes
    out.push({ level, runs: n, minutes, coins: per((m) => m.earned), xp: per((m) => m.xp), opens: opensAt(level) })
  }
  return out
}

/** A recipe over the levels it was open: how many were made (a run), what one adds to the price of what goes in, that a
 *  minute of the machine's work, how much of an hour of play the machine was at it, and the coins a minute of play it
 *  brought. */
export interface RecipeRow {
  id: MachineId
  recipe: Recipe
  opens: number
  made: number
  adds: number
  perMinute: number
  brings: number
}
export function recipeRows(runs: readonly SimRun[], { from, to }: LateSpan = LATE): RecipeRow[] {
  return MACHINE_IDS.filter((id) => !MACHINES[id].converter).flatMap((id) =>
    MACHINES[id].recipes.map((recipe) => {
      const opens = unlockLevel(recipeUnlock(id, recipe.id))
      const start = Math.max(from, opens)
      const last = Math.max(...runs.map((r) => r.marks.length - 1))
      const end = Math.min(to, last)
      const made = start < end ? between(runs, start, end, (m) => m.got[recipe.makes] ?? 0) : 0
      const minutes = start < end ? between(runs, start, end, (m) => m.minute) : 0
      const adds = jobAdds(recipe)
      return { id, recipe, opens, made, adds, perMinute: (adds / recipe.seconds) * 60, brings: minutes ? (made * adds) / minutes : 0 }
    }),
  )
}

/** Made this many times a run or fewer (the first of a good is made to see it), a recipe is not worth making in play. */
const HARDLY = 1.5
/** The hours a night is, for what a long recipe brings while the player is away. */
const NIGHT = 8
const PLACES = 12
/** What a machine's whole queue of one recipe adds in a night. */
export const nightAdds = (r: Recipe) => Math.min(PLACES, Math.floor((NIGHT * 3600) / r.seconds)) * jobAdds(r)

/** What opened at a level, in a few words, and what became of it. */
function fate(runs: readonly SimRun[], id: UnlockId, recipes: readonly RecipeRow[], to: number): string {
  const name = unlockName(id)
  const [kind, a, b] = id.split(':')
  const since = unlockLevel(id)
  if (kind === 'recipe') {
    const row = recipes.find((x) => x.id === a && x.recipe.id === b)
    if (!row) return name
    return row.made <= HARDLY
      ? `${name}: NOT WORTH MAKING (adds ${r0(row.adds)} a job, ${r1(row.perMinute)} a minute of work)`
      : `${name}: ${r0(row.made)} made, ${r1(row.perMinute)} a minute of work, ${r1(row.brings)} a minute of play`
  }
  if (kind === 'crop') {
    const got = between(runs, since, Math.min(to, Math.max(...runs.map((r) => r.marks.length - 1))), (m) => m.got[a as CropId] ?? 0)
    const c = cropById(a as CropId)
    return got < 1 ? `${name}: NOT SOWN` : `${name}: ${r0(got)} grown, ${r1(((c.yield * c.price - c.seedCost) / c.growSeconds) * 60)} a minute of its bed`
  }
  if (kind === 'machine') {
    const at = runs.map((r) => r.marks.findIndex((m) => m?.owned.includes(a as MachineId))).filter((l) => l >= 0)
    return at.length ? `${name}: owned by level ${Math.max(...at)}` : `${name}: NOT BOUGHT`
  }
  if (kind === 'decor' && (FRUIT_KINDS as readonly string[]).includes(a)) {
    const got = between(runs, since, to, (m) => m.got[PRODUCERS[a as ProducerId].good] ?? 0)
    return `${name}: ${got < 1 ? 'NOT USED' : `${r0(got)} picked`}`
  }
  return name
}

const seconds = (s: number) => (s >= 3600 ? `${r1(s / 3600)} h` : s >= 60 ? `${r0(s / 60)} min` : `${r0(s)} s`)
const sum = (runs: readonly SimRun[], of: (r: SimRun) => Tally | undefined) =>
  runs.reduce(
    (s, r) => {
      const t = of(r)
      return t ? { n: s.n + t.n, seconds: s.seconds + t.seconds, worth: s.worth + t.worth } : s
    },
    { n: 0, seconds: 0, worth: 0 },
  )

/** The whole report. `row`: one unlock's id (`recipe:dairy:yogurt`), told by itself first. */
export function lateReport(runs: readonly SimRun[], span: LateSpan = LATE, row?: string): string {
  const out: string[] = []
  const recipes = recipeRows(runs, span)
  const levels = levelRows(runs, span)
  const reached = levels.length ? levels[levels.length - 1].level + 1 : span.from
  if (row) {
    if (!(row in UNLOCKS)) throw new Error(`SIM_ROW: ${row} is no row of UNLOCKS (src/farm/unlocks.ts), as recipe:dairy:yogurt is`)
    out.push(`${row}, level ${unlockLevel(row as UnlockId)}: ${fate(runs, row as UnlockId, recipes, reached)}`)
    const x = recipes.find((k) => recipeUnlock(k.id, k.recipe.id) === row)
    if (x)
      out.push(
        `  a full queue of it adds ${r0(nightAdds(x.recipe))} coins in a night of ${NIGHT} h; the best of the ${x.id}: ${r0(Math.max(...recipes.filter((k) => k.id === x.id).map((k) => nightAdds(k.recipe))))}`,
      )
    out.push('')
  }
  out.push(`Levels ${span.from} to ${reached}, seeds ${runs.map((r) => r.seed).join(', ')}, the old gates open (means of the runs):`, '')
  out.push('level  minutes  coins/min  XP/min  coins held  saves for   opens')
  for (const l of levels) {
    const held = runs.flatMap((r) => (r.held[l.level] ? [r.held[l.level]!.coinSeconds / r.held[l.level]!.seconds] : []))
    const kinds: Record<string, number> = {}
    for (const r of runs) for (const [k, n] of Object.entries(r.saving[l.level] ?? {})) kinds[k] = (kinds[k] ?? 0) + n
    const goal = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
    const opens = l.opens.map((id) => fate(runs, id, recipes, reached))
    out.push(
      `${String(l.level).padStart(5)}  ${r0(l.minutes).padStart(7)}  ${r0(l.coins).padStart(9)}  ${r0(l.xp).padStart(6)}  ${r0(mean(held)).padStart(10)}  ${goal.padEnd(10)}  ${opens[0] ?? '(nothing)'}`,
    )
    for (const o of opens.slice(1)) out.push(`${' '.repeat(59)}${o}`)
  }
  // (what one roll of the dice differs from another by: a row that moves the mean by less has not shown anything)
  out.push(`all of it, seed by seed: ${runs.map((r) => `${r1(between([r], span.from, reached, (m) => m.earned) / between([r], span.from, reached, (m) => m.minute))}`).join(', ')} coins a minute`)
  const short = runs.filter((r) => !r.marks[span.to])
  if (short.length) out.push(`(level ${span.to} not reached in ${LATE.most} minutes on seeds ${short.map((r) => r.seed).join(', ')})`)

  const open = recipes.filter((x) => x.opens < reached)
  const never = open.filter((x) => x.made <= HARDLY)
  out.push('', `Recipes not worth making while playing (made once a run at most, to see it; a night: what a queue of ${PLACES} adds in ${NIGHT} h):`)
  for (const x of never)
    out.push(`  ${x.recipe.makes.padEnd(18)} the ${x.id}, level ${x.opens}: ${seconds(x.recipe.seconds)} for ${r0(x.adds)}, ${r1(x.perMinute)} a minute of work; a night ${r0(nightAdds(x.recipe))}`)
  if (!never.length) out.push('  none')
  out.push('', 'What the rest brought (a minute of play):')
  out.push(
    `  ${open
      .filter((x) => x.made > HARDLY)
      .sort((a, b) => b.brings - a.brings)
      .map((x) => `${x.recipe.makes} ${r1(x.brings)} (${r0(x.made)})`)
      .join(', ')}`,
  )
  // what was sold, wherever
  const [a, b] = [Math.max(span.from, 2), reached]
  const sales = (m: Mark, g: ProduceId) => Object.values(m.sold[g] ?? {}).reduce((s, x) => s + (x?.[1] ?? 0), 0)
  const minutes = between(runs, a, b, (m) => m.minute)
  const goods = SELLABLE.map((g) => ({ g, coins: between(runs, a, b, (m) => sales(m, g)) / minutes })).sort((x, y) => y.coins - x.coins)
  out.push(
    '',
    `Sold most: ${goods
      .slice(0, 10)
      .map((x) => `${x.g} ${r1(x.coins)}`)
      .join(', ')} coins a minute`,
  )

  out.push(
    '',
    `The old gates, from level ${WILDS.opens} (worth: coins and goods, over what what is given fetches at home;\n  on offer counts every minute it waits, so mostly what was not worth going for: the good ones are gone to):`,
  )
  const home = between(runs, Math.max(WILDS.opens, span.from), reached, (m) => m.earned) / between(runs, Math.max(WILDS.opens, span.from), reached, (m) => m.minute)
  out.push(`  a minute at home and out together earned ${r0(home)} coins`)
  for (const name of new Set(runs.flatMap((r) => Object.keys(r.offers)))) {
    const went = sum(runs, (r) => r.trips[name])
    const had = sum(runs, (r) => r.offers[name])
    const better = runs.reduce((s, r) => s + (r.offers[name]?.better ?? 0), 0)
    out.push(
      `  ${name.padEnd(17)} ${went.n ? `${r1(went.n / runs.length)} trips a run of ${r0(went.seconds / went.n)} s, ${r0((went.worth / went.seconds) * 60)} coins a trip minute` : 'never gone to'}; on offer ${r0(had.n / runs.length)} minutes a run: ${r0(had.worth / had.n)} coins for ${r0(had.seconds / had.n)} s, ${r0((had.worth / had.seconds) * 60)} a minute, better than staying in ${r0((better / had.n) * 100)} %`,
    )
  }
  // (a long crop is ripe once or twice in a run played through: what a round is once planted is told by itself)
  const long = CROPS.filter((c) => c.growSeconds >= 3600).sort((x, y) => x.growSeconds - y.growSeconds)
  const bags = [WILDS.bag, WILDS.bag + WILDS.bagStep * LADDERS.bag.levels, WILDS.bag + WILDS.bagStep * LADDERS.bag.levels + WILDS.bagBigStep * LADDERS['bag-big'].levels]
  out.push('  a round of planted glades, coins a minute:')
  for (const bag of bags) {
    const said = long.map((c) => {
      const x = plantedRound(c.id, bag)
      return `${c.id} (${seconds(wildSeconds(c.id))}) ${r0((x.worth / x.seconds) * 60)} (${r0(x.worth)} in ${r0(x.seconds)} s)`
    })
    out.push(`    a bag of ${String(bag).padEnd(4)} ${said.join(', ')}`)
  }
  const none = levels.find((l) => runs.some((r) => (r.saving[l.level]?.none ?? 0) + (r.saving[l.level]?.nice ?? 0) > 0))
  out.push(
    '',
    none ? `Nothing left to buy but looks from level ${none.level}; coins held at the end: ${runs.map((r) => r0(r.marks[reached]?.coins ?? 0)).join(', ')}` : 'There was always something left to buy.',
  )
  return out.join('\n')
}
