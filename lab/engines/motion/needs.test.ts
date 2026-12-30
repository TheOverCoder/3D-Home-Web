import { expect, test } from 'vitest'
import { read } from '../base/engine'
import furniture, { KINDS } from '../furniture/engine'
import { TOOL_NAMES } from '../tools/engine'
import { act } from './act'
import { ACTS } from './acts'
import { actKey, chosenFor, FAMILIES, famKey, isOf, kindIn, may, memberOf, needsOf, readRef, refOf, suits, thingOf, type Refs } from './needs'
import REFS from './refs.json'

const all = [...ACTS.values()]
const of = (id: string) => needsOf(ACTS.get(id)!)

test('a family is of things that are made, and every tool has one', () => {
  const pieces = KINDS.map((k) => k.id)
  for (const [f, { of, kinds, label }] of Object.entries(FAMILIES)) {
    expect(label, f).toBeTruthy()
    for (const k of kinds) expect(of === 'tools' ? TOOL_NAMES : pieces, `${f}: ${k}`).toContain(k)
  }
  for (const w of TOOL_NAMES)
    expect(
      Object.values(FAMILIES).some((f) => f.of === 'tools' && !f.carried && f.kinds.includes(w)),
      w,
    ).toBe(true)
})

test('each thing an act needs is of a family with a reference to show, once in the act', () => {
  for (const a of all) {
    const needs = needsOf(a)
    expect(new Set(needs.map((n) => n.key)).size, a.id).toBe(needs.length)
    // (what is in the lips is told last: the first is the hand's)
    expect(a.holds?.findIndex((h, k) => h.hand === 'mouth' && k < a.holds!.length - 1) ?? -1, a.id).toBe(-1)
    for (const n of needs) {
      expect(FAMILIES[n.fam]?.kinds.length, `${a.id}: ${n.fam}`).toBeGreaterThan(0)
      const r = refOf(a, n)
      expect(isOf(n.fam, r), `${a.id}: ${n.fam}`).toBe(true)
      // (as it is kept, it is read back as it was)
      expect(readRef(JSON.stringify(r))?.values).toEqual(r.values)
    }
  }
})

test('the words of an act are its needs: hands, a seat, a piece', () => {
  expect(of('drink')).toEqual([{ key: 'R', fam: 'drink', at: 'R', label: 'משהו לשתות', what: 'cup' }])
  expect(of('eat').map((n) => [n.key, n.fam])).toEqual([['R', 'teaspoon'], ['L', 'plate']]) // prettier-ignore
  expect(of('sit').map((n) => n.fam)).toEqual(['seat'])
  expect(of('swing-legs').map((n) => n.fam)).toEqual(['high-seat'])
  expect(of('wash').map((n) => [n.fam, n.at])).toEqual([['sink', 'stand']])
  expect(of('milk').map((n) => [n.fam, n.at])).toEqual([['stool', 'sit']])
  // (one reads from any of them, but speaks into a telephone; a can that is carried may be a basket, one that waters not)
  expect([of('phone')[0].fam, of('phone-call')[0].fam]).toEqual(['read', 'call'])
  expect([of('carry')[0].fam, of('water')[0].fam]).toEqual(['hang', 'can'])
})

test('a seat is as high as one sits, a high one higher', () => {
  for (const [fam, low, high] of [
    ['seat', 0.38, 0.55],
    ['high-seat', 0.55, 0.8],
  ] as const)
    // prettier-ignore
    for (const k of FAMILIES[fam].kinds) {
      const y = thingOf(memberOf(fam, k)).marks?.find((m) => m.kind === 'sit')?.at[1]
      expect(y, k).toBeGreaterThan(low)
      expect(y, k).toBeLessThan(high)
    }
})

test('the references of the project are whole, and each for what it says', () => {
  for (const [key, r] of Object.entries(REFS)) {
    const got = readRef(JSON.stringify(r))
    expect(got, key).not.toBeNull()
    const [, kind, id, at] = /^(fam|act):([^/]+)(?:\/(.+))?$/.exec(key) ?? []
    const fam = kind === 'fam' ? id : needsOf(ACTS.get(id)!).find((n) => n.key === at)?.fam
    expect(fam && isOf(fam, got!), key).toBe(true)
  }
})

test('a choice for one act goes before one for the family, and a thing of another family is no choice', () => {
  const [a, b] = [ACTS.get('drink')!, ACTS.get('tea')!]
  const n = needsOf(a)[0]
  const [mine, any] = [memberOf('drink', 'cup', 5), memberOf('drink', 'cup', 6)]
  const own = { [actKey(a, n)]: mine, [famKey(n)]: any }
  expect(refOf(a, n, own)).toBe(mine)
  expect(refOf(b, needsOf(b)[0], own)).toBe(any)
  expect(chosenFor(a, n, { [famKey(n)]: memberOf('bite', 'apple') })).toBeUndefined()
  expect(read(furniture, JSON.stringify(memberOf('drink', 'cup')))).toBeNull()
})

test('what is for grown people is for no one younger, by what it needs, by its own row or by what it is about', () => {
  const draw = act('x', 'x', 'rest', 1, { holds: [{ what: 'pencil', hand: 'R', fam: 'smoke' }] })
  const own = act('y', 'y', 'rest', 1, { from: 18 })
  const about = act('z', 'z', 'rest', 1, { tags: ['rest', 'tipsy'] })
  for (let age = 7; age < 18; age++) expect([may(draw, age), may(own, age), may(about, age), may(ACTS.get('drink')!, age)], `${age}`).toEqual([false, false, false, true])
  expect([may(draw, 18), may(own, 18), may(about, 18)]).toEqual([true, true, true])
})
test('each keeps to one kind to smoke by their number, a choice by hand wins, and what has no flame and no ash is not lit, tapped or put out', () => {
  const of = (id: string) => ACTS.get(id)!
  const kind = (id: string, n: number, refs: Refs = {}) => kindIn(refOf(of(id), needsOf(of(id))[0], refs, n))
  const all = Array.from({ length: 90 }, (_, n) => kind('smoke', n + 1))
  expect(new Set(all)).toEqual(new Set(FAMILIES.smoke.kinds))
  const pipe = { 'fam:smoke': memberOf('smoke', 'smokepipe') }
  for (const [k, own] of all.entries()) {
    expect([kind('smoke', k + 1), kind('smoke-sit', k + 1), kind('smoke', k + 1, pipe)]).toEqual([own, own, 'smokepipe'])
    const no = !FAMILIES.lit.kinds.includes(own)
    for (const id of ['smoke', 'smoke-sit', 'smoke-lean', 'smoke-talk', 'smoke-nervous', 'smoke-cough']) expect(suits(of(id), {}, k + 1), `${own}: ${id}`).toBe(true)
    expect(suits(of('smoke-light'), {}, k + 1), own).toBe(!no)
    for (const id of ['smoke-tap', 'smoke-out']) expect(suits(of(id), {}, k + 1), `${own}: ${id}`).toBe(FAMILIES.ash.kinds.includes(own))
    expect(suits(of('smoke-roll'), {}, k + 1), own).toBe(own === 'rolled')
    expect([suits(of('smoke-light'), pipe, k + 1), suits(of('smoke-light'), { 'fam:smoke': memberOf('smoke', 'vape') }, k + 1)]).toEqual([true, false])
  }
  // (chosen while it is lit, it is smoked after)
  expect(famKey(needsOf(of('smoke-light'))[1])).toBe('fam:smoke')
})
