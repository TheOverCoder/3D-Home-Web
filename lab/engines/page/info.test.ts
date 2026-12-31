import { describe, expect, it } from 'vitest'
import { PARTS } from '../../people/engine/parts'
import { surprise, type AnyEngine } from '../base/engine'
import { ACTS } from '../motion/acts'
import buildings from '../buildings/engine'
import furniture from '../furniture/engine'
import tools from '../tools/engine'
import { Book, choiceOf, OF, recipeOf, textOf, type Line } from './info'

const engines = [buildings, furniture, tools] as AnyEngine[]
const book = new Book(
  engines,
  PARTS.map((c) => ({ kind: OF.part, id: c.id, label: c.name, row: c })),
)
const flat = (l: readonly Line[]): Line[] => l.flatMap((q) => [q, ...flat(q.kids ?? [])])

describe('what the "i" shows', () => {
  it('holds every row there is, each with something to say', () => {
    for (const id of ACTS.keys()) expect(book.row(OF.act, id), id).toBeTruthy()
    for (const c of PARTS) expect(book.row(OF.part, c.id), c.id).toBeTruthy()
    for (const e of book.all) {
      expect(e.label, `${e.kind} ${e.id}`).toBeTruthy()
      expect(book.lines(e.row, e.kind).length, `${e.kind} ${e.id}`).toBeGreaterThan(0)
      expect(textOf(e.label, book.lines(e.row, e.kind))).not.toMatch(/\[object|undefined|NaN/)
    }
  })
  it('knows by counting which table a field speaks of, and who speaks of a row', () => {
    const offer = book.all.find((e) => e.kind === OF.offer && ACTS.has((e.row as { act: string }).act))!
    const act = book.row(OF.act, (offer.row as { act: string }).act)!
    expect(book.lines(offer.row, offer.kind).find((l) => l.to === act)?.text).toBe(act.label)
    expect(book.usedBy(act).map((u) => u.of)).toContain(offer)
    const tagged = [...ACTS.values()].find((a) => a.tags?.length)!
    const tag = book.row(OF.tag, tagged.tags![0])!
    expect(book.usedBy(tag).map((u) => u.of.id)).toContain(tagged.id)
    // (each once, however many of its fields say it)
    for (const e of book.all) expect(new Set(book.usedBy(e).map((u) => u.of)).size).toBe(book.usedBy(e).length)
  })
  it('tells a recipe by its rows’ own names, each choice leading to its row', () => {
    for (const e of engines) {
      const r = surprise(e, 7)
      const l = flat(book.lines(recipeOf(e, r)))
      for (const row of e.rows) {
        if (row.when && !row.when(r.values)) expect(l.some((q) => q.name === row.label && row.kind !== 'choice' && !e.rows.some((o) => o !== row && o.label === row.label))).toBe(false)
        else if (row.kind === 'choice')
          expect(
            l.some((q) => q.to === book.row(choiceOf(e, row.label), String(r.values[row.key]))),
            row.key,
          ).toBe(true)
        else
          expect(
            l.some((q) => q.name === row.label),
            row.key,
          ).toBe(true)
      }
    }
  })
  it('finds by a name and by an id, the exact one first', () => {
    const act = ACTS.get('sweep')!
    expect(book.find('sweep')[0].id).toBe('sweep')
    expect(book.find(act.label)[0].label).toBe(act.label)
    expect(book.find('  ')).toEqual([])
    expect(book.find('אין דבר כזה')).toEqual([])
  })
  it('says anything at all without falling: a long list, a class, a loop, nothing', () => {
    const loop: Record<string, unknown> = { a: 1 }
    loop.self = loop
    expect(textOf('x', book.lines(loop))).toContain('a: 1')
    expect(book.lines([...Array(100).keys()]).at(-1)?.text).toContain('70')
    expect(book.lines({ x: new Date(), f: () => 1, n: null })).toEqual([])
    expect(book.lines(null)).toEqual([])
  })
})
