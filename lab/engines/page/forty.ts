import { CHARACTERS } from '../../../src/life/temper'
import { wordsOf, type Sheet } from '../../../src/life/who'
import type { Card } from '../../people/engine/rules'
import type { Wish } from '../../people/engine/people'
import { dice } from '../base/dice'
import { NAMES } from '../life/lives'
import { sheetIn, someone } from '../life/who'

// Forty people out of one number, for a person to judge by eye: who they are, what was marked of them, and all of it as text.

export const COUNT = 40
/** One of them: `k` is their place in the forty (1 to 40), `seed` the number anybody makes them again by. */
export type One = { k: number; seed: number; w: Wish; s: Sheet; name: string; words: string }
export type Mark = { ok?: boolean; word?: string }
/** What was marked, by the place in the forty. */
export type Marks = Record<number, Mark>

/** Two or three words of what they are; what is usual is not worth a word. */
export function wordsFor(s: Sheet): string {
  const { tall, build, strength } = wordsOf(s)
  const own = s.character ? `טיפוס ${CHARACTERS[s.character].he}` : s.body.age < 14 ? '' : strength
  const said = [...(s.tall === 'usual' ? [] : [tall]), `מבנה ${build}`, ...(own ? [own] : [])]
  return (said.length > 1 ? said : [tall, ...said]).join(' · ')
}
/** The forty of a number, one at a time (each is thrown, body and clothes). No two of the same name, and no one twice. */
export function* fortyOf(cards: Map<string, Card>, n: number): Generator<One> {
  const d = dice(n).of('forty')
  const names = NAMES.map((l, k) => l.map((name) => ({ name, at: d.of(`name ${k}`).of(name)() })).sort((a, b) => a.at - b.at)) // prettier-ignore
  const had = new Set<number>()
  for (let k = 1; k <= COUNT; k++) {
    const one = d.of('one').of(k)
    // (as small as the check of random people takes)
    let seed = 0
    do seed = 1 + Math.floor(one() * 9_999_999)
    while (had.has(seed))
    had.add(seed)
    const w = someone(cards, seed)
    const s = sheetIn(w)
    const mine = names[s.body.she ? 1 : 0]
    // (more than there are names for: the first ones again)
    const next = mine.shift()!
    mine.push(next)
    yield { k, seed, w, s, name: next.name, words: wordsFor(s) }
  }
}

const ids = (w: Wish) => Object.entries(w.parts).map(([slot, p]) => `${slot} ${p!.id}`).join(', ') // prettier-ignore
/** All that was marked, to be pasted: what is wrong first, with all that is needed to make each of them again. `build`: which
 *  page it was seen on, for another may dress them otherwise. */
export function textOf(n: number, all: readonly One[], marks: Marks, build?: string): string {
  const line = (q: One) => {
    const { ok, word } = marks[q.k]
    return `${ok === undefined ? '•' : ok ? '✓' : '✗'} ${q.k}. ${q.name}, ${Math.round(q.s.body.age)} (אדם ${q.seed})${word ? `: ${word}` : ''}${ok === true ? '' : `\n   ${q.words}\n   ${ids(q.w)}`}`
  }
  const of = (is: (m?: Mark) => boolean) => all.filter((q) => is(marks[q.k]))
  const bad = of((m) => m?.ok === false)
  const said = of((m) => !!m && m.ok === undefined && !!m.word)
  const good = of((m) => m?.ok === true)
  const left = all.length - bad.length - said.length - good.length
  return [
    `40 אנשים לשיפוט, מספר ${n}${build ? ` (גרסה ${build})` : ''}`,
    `✗ ${bad.length} · ✓ ${good.length} · לא סומנו ${left + said.length}`,
    ...[bad, said, good].flatMap((l) => (l.length ? ['', ...l.map(line)] : [])),
  ].join('\n')
}

/** The number in `#checks/forty/7`, or null: it is not this page. */
export const FORTY = '#checks/forty'
export const numberIn = (hash: string): number | null => (hash === FORTY ? 0 : Number(/^#checks\/forty\/(\d{1,7})$/.exec(hash)?.[1] ?? NaN) || null)
