import { describe, expect, it, vi } from 'vitest'
import { act, asChoice, choice, colour, head, many, named, range, said, stepped, stopsOf, toggle } from './field'
import { cleared, headsOf, lookOf, moved, NONE, ordered, owned, prefsOf, turned, type Place } from './look'

const at: Place = { tab: 'people', part: 'face' }
const text = (v: number) => String(Math.round(v * 100))
const R = (v = 0.5, set = vi.fn()) => range('סומק', v, [0, 1], text, set)
const C = (v = 'a', set = vi.fn()) => choice('סגנון', v, [['a', 'סוג: אחד'], ['b', 'סוג: שתיים'], { id: 'c', label: 'סגור', off: true }, ['d', 'ארבע']], set) // prettier-ignore

describe('a field', () => {
  it('has the name of its label under its heading, and two of one name are told apart', () => {
    const l = named([head('פה'), R(), R(), head('עיניים'), R(), choice('x', null, [], vi.fn(), { id: 'mine' })])
    expect(l.map((q) => q.id)).toEqual(['# פה', 'פה/סומק', 'פה/סומק 2', '# עיניים', 'עיניים/סומק', 'mine'])
  })
  it('reads a row of an engine as it is: the kind before the name', () => {
    expect(C().options[0]).toEqual({ id: 'a', label: 'אחד', group: 'סוג' })
    expect(said(C('b'))).toBe('שתיים')
    expect(said(many('m', ['a', 'd'], [['a', 'א'], ['d', 'ד']], vi.fn()))).toBe('2') // prettier-ignore
  })
  it('steps over what may not be chosen, and round', () => {
    const set = vi.fn()
    stepped(C('b', set), 1)!()
    expect(set).toHaveBeenLastCalledWith('d')
    stepped(C('d', set), 1)!()
    expect(set).toHaveBeenLastCalledWith('a')
    expect(stepped(act('x', vi.fn()), 1)).toBeNull()
  })
  it('steps a number inside its ends, by whole steps where it has them', () => {
    const set = vi.fn()
    expect(stepped(R(1, set), 1)).toBeNull()
    stepped(range('קומות', 2, [1, 4], text, set, { step: 1 }), 1)!()
    expect(set).toHaveBeenLastCalledWith(3, false)
  })
  it('is a choice among few whatever its kind, and the press sets the same thing', () => {
    expect(stopsOf(range('קומות', 2, [1, 4], text, vi.fn(), { step: 1 }))).toEqual([1, 2, 3, 4])
    const [r, t, c] = [vi.fn(), vi.fn(), vi.fn()]
    const q = asChoice(R(0.5, r))!
    expect(q.value).toBe('0.5')
    q.set(q.options.at(-1)!.id)
    expect(r).toHaveBeenCalledWith(1, false)
    asChoice(toggle('גג', true, t))!.set('no')
    expect(t).toHaveBeenCalledWith(false)
    asChoice(colour('צבע', '#AABBCC', ['#aabbcc', '#112233'], c))!.set('#112233')
    expect(c).toHaveBeenCalledWith('#112233', false)
  })
})
describe('how a control looks', () => {
  it('is its own word, then its part, its tab, the page, and the rule of its kind', () => {
    expect([lookOf(NONE, at, 'r', R()), lookOf(NONE, at, 'c', C())]).toEqual(['slider', 'list'])
    let p = turned(NONE, 'all', at, 'buttons')
    expect(lookOf(p, at, 'c', C())).toBe('buttons')
    p = owned(p, at, 'c', { look: 'slider' })
    expect(lookOf(p, at, 'c', C())).toBe('slider')
    p = turned(p, 'tab', at, 'list')
    expect([lookOf(p, at, 'c', C()), lookOf(p, { tab: 'room', part: '' }, 'c', C())]).toEqual(['list', 'buttons'])
    p = turned(p, 'part', at, 'slider')
    expect([lookOf(p, at, 'c', C()), lookOf(p, { ...at, part: 'body' }, 'c', C())]).toEqual(['slider', 'list'])
    expect(lookOf(turned(p, 'all', at, null), at, 'c', C())).toBe('list')
  })
  it('turned whole, keeps what else was said of a control: its pin and its width', () => {
    const p = turned(owned(NONE, at, 'c', { look: 'slider', pin: true }), 'all', at, 'buttons')
    expect(p.one).toEqual({ 'people|face|c': { pin: true } })
  })
  it('of many at once is never a slider', () => {
    expect(lookOf(turned(NONE, 'all', at, 'slider'), at, 'm', many('m', [], [], vi.fn()))).toBe('list')
  })
  it('goes back to the rules for one part alone', () => {
    const p = owned(owned(NONE, at, 'c', { hide: true }), { ...at, part: 'body' }, 'c', { hide: true })
    expect(Object.keys(cleared(p, 'part', at).one)).toEqual(['people|body|c'])
    expect(cleared(p, 'all', at)).toEqual(NONE)
  })
  it('stands any junk that was kept', () => {
    expect(prefsOf('x')).toEqual(NONE)
    expect(prefsOf({ v: 1, all: 'wheel', tab: { a: 'list', b: 3 }, one: { q: { look: 'no', hide: true }, z: {} }, order: { a: [1] }, cols: 9 })).toEqual({
      ...NONE,
      tab: { a: 'list' },
      one: { q: { hide: true } },
    })
  })
})
describe('the order', () => {
  const l = ['a', 'b', 'c', 'd'].map((id) => ({ id }))
  const ids = (q: { id: string }[]) => q.map((w) => w.id).join('')
  it("is the user's, and what is new comes after what it follows", () => {
    expect(ids(ordered(l, undefined))).toBe('abcd')
    expect(ids(ordered(l, ['d', 'c', 'a']))).toBe('dcab')
    expect(ids(ordered(l, ['c', 'gone', 'b']))).toBe('acdb')
  })
  it('moves one before another, or to the end', () => {
    expect(moved(['a', 'b', 'c'], 'c', 'a').join('')).toBe('cab')
    expect(moved(['a', 'b', 'c'], 'a', null).join('')).toBe('bca')
  })
  it('shows one heading at a time only where there are many fields', () => {
    const some = (n: number) => named([head('א'), head('ב'), head('ג'), ...Array.from({ length: n }, () => R())])
    expect([headsOf(some(6)), headsOf(some(30))]).toEqual([[], ['א', 'ב', 'ג']])
  })
})
