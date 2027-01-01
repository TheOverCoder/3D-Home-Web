import { beforeAll, describe, expect, it } from 'vitest'
import { PARTS } from '../../people/engine/parts'
import type { Cards } from '../checks/shape'
import { ACTS } from '../motion/acts'
import { asks } from '../motion/load'
import { may } from '../motion/needs'
import { BODIES, clips } from '../motion/watch.check'
import { looked } from '../packs/look.check'
import { found, givenFor, howFor, judge, longOf, MOST, nameOf, peopleIn, setupOf, tasksOf, textOf, USUAL, waysOf, type Task } from './acts'

beforeAll(() => clips())
const cards: Cards = new Map(PARTS.map((c) => [c.id, c]))
const nobody = () => {
  throw new Error('nobody was asked for')
}
const people = peopleIn(USUAL, cards, nobody)
const task = (id: string, who = people[1]): Task => ({ act: ACTS.get(id)!, who, over: ACTS.get(id)!.rest, with: { does: ACTS.get(id)!, says: '', give: {} } })

describe('a simulation of acts', () => {
  it('is set up of whatever was kept, each thing in its bounds', () => {
    for (const junk of [null, undefined, 7 as never, {}, { acts: 'wave', people: 'x', from: null }]) expect(setupOf(junk)).toEqual(USUAL)
    const s = setupOf({ acts: ['wave', 'wave', 'nothing such', ...ACTS.keys()], who: 'random', people: 99, from: -4, chair: 1, watch: false })
    expect(s.acts).toHaveLength(MOST.acts)
    expect(s.acts[0]).toBe('wave')
    expect(s).toMatchObject({ who: 'random', people: MOST.people, from: 1, chair: true, walk: false, watch: false })
    expect(setupOf(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
  it('is done by the four bodies, by random people, or by one’s own', () => {
    expect(people.map((p) => p.w.figure)).toEqual(Object.values(BODIES))
    const random = peopleIn({ ...USUAL, who: 'random', people: 3, from: 20 }, cards, nobody)
    expect(random.map((p) => p.seed)).toEqual([20, 21, 22])
    expect(peopleIn({ ...USUAL, who: 'me' }, cards, () => random[1].w)).toMatchObject([{ id: 'me', w: random[1].w }])
  })
  it('asks nobody for what they are too young for, and says so', () => {
    const grown = [...ACTS.values()].find((a) => !may(a, 9) && may(a, 30))!
    const l = tasksOf({ ...USUAL, acts: [grown.id, 'wave'] }, people)
    expect(l).toHaveLength(8)
    for (const t of l) expect(!!t.not, `${t.act.id} ${t.who.id}`).toBe(!may(t.act, t.who.w.figure.age))
    expect(l.some((t) => t.not)).toBe(true)
    expect(
      textOf(
        USUAL,
        l.map((t) => ({ task: t })),
      ),
    ).toContain('צעיר מדי')
  })
  it('sits or walks only where the act may, and only when asked', () => {
    for (const a of ACTS.values()) {
      expect(waysOf(a, USUAL)).toEqual([a.rest])
      expect(new Set(waysOf(a, { chair: true, walk: true })).size).toBe(waysOf(a, { chair: true, walk: true }).length)
      expect(longOf({ with: { does: a, says: '', give: {} } })).toBeGreaterThan(1)
    }
    const both = [...ACTS.values()].find((a) => waysOf(a, { chair: true, walk: true }).length === 3)!
    expect(howFor(people[0].w, both, 'walk')).toMatchObject({ act: both.id, rest: 'stand', speed: 1.1 })
    expect(nameOf({ act: both, over: 'chair' })).not.toBe(both.label)
  })
  it('is judged in numbers, each with its moment and its place on the body', () => {
    const j = judge(task('wave'))
    expect(j).toMatchObject({ ok: true, wrong: [] })
    expect(j.measures.length).toBeGreaterThan(2)
    for (const m of j.measures) {
      expect(m.ok).toBe(true)
      expect(m.v).toBeLessThanOrEqual(m.limit + 0.05)
      expect(m.t).toBeGreaterThanOrEqual(0)
      expect(m.label).toMatch(/[א-ת]/)
    }
  })
  it('marks what is wrong, the worst first, when and where', () => {
    // (the same judge, told of a hand that goes into the head)
    const j = judge(task('wave'), (...a) => {
      const l = looked(...a)
      return { ...l, faults: ['wave, slim: the R hand is 5.0 cm inside the head, at 0.50'], worst: { ...l.worst, head: 0.05 }, when: { ...l.when, head: { t: 0.7 } } }
    })
    expect(j.ok).toBe(false)
    expect(j.measures[0]).toMatchObject({ id: 'head', ok: false, v: 5, t: 0.7, bones: ['head'] })
    expect(j.wrong).toMatchObject([{ kind: 'head' }])
    expect(textOf(USUAL, [{ task: task('wave'), judged: j }])).toMatch(/1 עם בעיה[^]*✗[^]*5\.0 cm inside the head/)
  })
  it('gives everyone another thing that fits, the same one each time, or nothing at all', () => {
    const all = tasksOf({ ...USUAL, acts: ['lift', 'sweep', 'wave'] }, people)
    expect(all.map((t) => t.with)).toEqual(tasksOf({ ...USUAL, acts: ['lift', 'sweep', 'wave'] }, people).map((t) => t.with))
    for (const t of all) expect(t.with.says).toMatch(/[א-ת]/)
    for (const t of all.filter((q) => q.act.id === 'wave')) expect(t.with.falls).toBeTruthy()
    const says = [...Array(12).keys()].map((k) => givenFor(ACTS.get('lift')!, people[1], 'stand', { things: true, luck: k + 1 }).says)
    expect(new Set(says).size).toBeGreaterThan(4)
    for (const t of tasksOf({ ...USUAL, acts: ['lift', 'sweep', 'wave'], things: false }, people)) expect(t.with).toEqual({ does: t.act, says: '', give: { bare: true } })
  })
  it('lets the weight say who lifts it', () => {
    for (const who of people)
      for (let luck = 1; luck <= 12; luck++) {
        const g = givenFor(ACTS.get('lift')!, who, 'stand', { things: true, luck })
        expect(g.does.id).toBe(asks(g.give.heft!) <= 1 ? 'lift' : 'heave')
      }
  })
  it('measures a thing that comes down on somebody: it stops on the body', () => {
    const who = people[1]
    const g = givenFor(ACTS.get('wave')!, who, 'stand', { things: true, luck: 3 })
    const j = judge({ act: ACTS.get('wave')!, who, over: 'stand', with: g })
    expect(j.measures.find((m) => m.id === 'falls')).toMatchObject({ ok: true })
  })
  it('says that an act fell, and goes on', () => {
    const j = judge(task('wave'), () => {
      throw new Error('no such bone')
    })
    expect(j).toEqual({ ok: false, measures: [], wrong: [{ kind: 'broken', raw: 'no such bone' }] })
  })
  it('finds an act by its name, its id or its tag', () => {
    const a = ACTS.get('sweep')!
    expect(found('sweep').acts).toContain(a)
    expect(found(a.label).acts[0].label.startsWith(a.label)).toBe(true)
    for (const q of found('', a.tags![0]).acts) expect(q.tags).toContain(a.tags![0])
    expect(found('אין דבר כזה')).toEqual({ tags: [], acts: [] })
  })
})
