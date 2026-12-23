import { describe, expect, it } from 'vitest'
import { after, LEAST, MOST, NEWS_MOST, readTime, said, type Toast, type Toasts } from './toasts'

// The toast's order (./toasts.ts): a word about what you did shows at once; news waits its turn and is never lost
// behind it; one kind of news waits once; each stays as long as it takes to read.

let id = 0
const did = (text: string): Toast => ({ text, id: ++id })
const news = (text: string, key?: string): Toast => ({ text, id: ++id, news: true, key })
const none: Toasts = { toast: null, toasts: [] }
const all = (...list: Toast[]) => list.reduce(said, none)
/** Everything shown from here to the end, in order. */
const rest = (t: Toasts) => {
  const out: string[] = []
  for (let now = t; now.toast; now = after(now)) out.push(now.toast.text)
  return out
}

describe('what the toast says, and when', () => {
  it('a word about what you did takes the place of the one before it', () => {
    expect(rest(all(did('+ 4 lettuces'), did('+ 6 carrots')))).toEqual(['+ 6 carrots'])
  })

  it('news waits until what is being read is over', () => {
    expect(rest(all(did('+ 4 lettuces'), news('Goal reached')))).toEqual(['+ 4 lettuces', 'Goal reached'])
    expect(rest(all(news('Goal reached'), news('A letter')))).toEqual(['Goal reached', 'A letter'])
  })

  it('news cut short by a press is said again, before what waited after it', () => {
    expect(rest(all(news('Goal reached'), news('A letter'), did('+ 4 lettuces')))).toEqual(['+ 4 lettuces', 'Goal reached', 'A letter'])
  })

  it('news of one kind is there once, the newest: waiting or showing', () => {
    expect(rest(all(did('x'), news('2 waiting', 'line'), news('A letter'), news('3 waiting', 'line')))).toEqual(['x', 'A letter', '3 waiting'])
    expect(rest(all(news('2 waiting', 'line'), news('3 waiting', 'line')))).toEqual(['3 waiting'])
  })

  it('no more waits than NEWS_MOST, the oldest going first', () => {
    const many = all(did('x'), ...Array.from({ length: NEWS_MOST + 2 }, (_, k) => news(`n${k}`)))
    expect(rest(many)).toEqual(['x', 'n2', 'n3', 'n4'])
  })

  it('stays as long as its words take: short ones as always, long ones longer, none for ever', () => {
    expect(readTime('+ 4 lettuces')).toBe(LEAST)
    expect(readTime('Goal reached: Collect 10 eggs — claim it on the board')).toBeGreaterThan(LEAST + 1500)
    expect(readTime('x'.repeat(400))).toBe(MOST)
  })
})
