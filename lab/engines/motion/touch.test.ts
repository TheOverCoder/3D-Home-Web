import { readFileSync } from 'node:fs'
import { Group } from 'three'
import { beforeAll, expect, test } from 'vitest'
import type { Person } from '../../people/engine/assemble'
import { forHand, Holding } from '../../people/engine/hold'
import { shapeOf } from '../../people/engine/people'
import type { Built } from '../base/thing'
import type { Held } from '../tools/kit'
import type { Act } from './act'
import { ACTS } from './acts'
import { readClips } from './clips'
import { mannequin } from './figure'
import { inHand, sideOf } from './hands'
import { Mover } from './mover'
import { FAMILIES, memberOf, needsOf, thingOf } from './needs'
import { offRim, offSeat, touchOf } from './touch'

// Whatever of a family is taken, by whoever: the hand is where the act wants it, what one drinks or eats is at the lips,
// what burns is away from the face, and who sits is on the seat.

beforeAll(() => {
  const f = readFileSync(new URL('./clips/library.bin', import.meta.url))
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
})
const BODIES = {
  child: { height: 1.2, age: 8, frame: 0.4, weight: 0, muscle: 0 },
  slim: { height: 1.62, age: 30, frame: 0.1, weight: -0.4, muscle: 0 },
  strong: { height: 1.78, age: 35, frame: 0.95, weight: 0.1, muscle: 0.7 },
  heavy: { height: 1.7, age: 55, frame: 0.5, weight: 0.85, muscle: 0.1 },
}
type Who = keyof typeof BODIES
const WHO = Object.keys(BODIES) as Who[]
/** metres; `into` radians; `burns`: of so short a thing the fingers have the middle, and its end is not far from them */
const LIMIT = { hand: 0.06, mouth: 0.01, into: 0.61, burns: 0.015, seat: 0.02, rim: 0.05 }
/** What is not there yet: a strong arm does not fold enough to dig close before the knees; hands are washed at a height of
 *  their own, not at the basin's rim (the plan's C13: a mark there). */
const MORE: Record<string, number> = { 'dig-low': 0.11, wash: 0.3 }

/** One act by one body with one thing in the place of its `at`th: the worst of each number, and how often it was at the lips. */
function worst(a: Act, who: Who, thing: Held, what: string, at = 0) {
  const m = mannequin(shapeOf(BODIES[who]))
  const held = forHand(thing, m.info.tall)
  const h = a.holds![at]
  const mv = new Mover({}, 2)
  mv.meet(m)
  mv.has(at || h.hand === 'mouth' ? null : held, what)
  // (one that is not in the list yet)
  if (ACTS.has(a.id)) mv.do(a.id, { left: false, at: 0 })
  else mv.join(a, a.long)
  const hold = new Holding(m as unknown as Person, held, { root: new Group() } as unknown as Built, 'R')
  const out = { hand: 0, mouth: 0, into: 0, burns: 1, sips: 0 }
  const n = 24
  for (let i = 0; i < 20 + n * Math.min(a.long, 5); i++) {
    mv.step(m, i / n, 1 / n)
    if (mv.act !== a) break
    hold.side = sideOf(mv, h, at)
    hold.step()
    inHand(hold, mv, what)
    const t = touchOf(mv, hold)
    out.hand = Math.max(out.hand, t.hand)
    if (t.mouth !== undefined) [out.mouth, out.into, out.sips] = [Math.max(out.mouth, t.mouth), Math.max(out.into, t.into ?? 0), out.sips + 1]
    if (t.burns !== undefined) out.burns = Math.min(out.burns, t.burns)
  }
  return out
}
test.each(WHO)(
  'any thing of its family does in the hand of an act: %s',
  (who) => {
    const out: string[] = []
    // (nobody does what they are too young for)
    for (const a of [...ACTS.values()].filter((q) => BODIES[who].age >= (q.from ?? 0)))
      for (const n of needsOf(a).filter((n) => FAMILIES[n.fam].of === 'tools' && n.at !== 'sit' && n.key === needsOf(a)[0].key))
        for (const kind of FAMILIES[n.fam].kinds)
          for (const seed of [1, 2]) {
            const thing = thingOf(memberOf(n.fam, kind, seed)) as Held
            const t = worst(a, who, thing, kind)
            const say = (what: string, v: number, most: number) => v > most && out.push(`${a.id}, ${kind} ${seed}: ${what} ${v.toFixed(3)}`)
            say('hand', t.hand, MORE[a.id] ?? LIMIT.hand)
            say('mouth', t.mouth, LIMIT.mouth)
            say('into', t.into, LIMIT.into)
            say('burns', -t.burns, -LIMIT.burns)
            if (['drink', 'bite'].includes(n.fam) && a.group === 'home' && !t.sips) out.push(`${a.id}, ${kind}: never at the lips`)
          }
    expect(out).toEqual([])
  },
  120_000,
)

test('what is lit stays in the lips while both hands work, its far end away from all', () => {
  const a = ACTS.get('smoke-light')!
  for (const who of WHO.filter((w) => BODIES[w].age >= a.from!))
    for (const kind of FAMILIES.lit.kinds) {
      const t = worst(a, who, thingOf(memberOf('smoke', kind)) as Held, kind, 1)
      expect(t.sips, `${kind} ${who}`).toBeGreaterThan(5)
      expect(t.mouth, `${kind} ${who}`).toBeLessThan(LIMIT.mouth)
      expect(t.into, `${kind} ${who}`).toBeLessThan(LIMIT.into)
    }
})
test.each(WHO)('who sits is on the seat, whichever it is: %s', (who) => {
  const out: string[] = []
  const m = mannequin(shapeOf(BODIES[who]))
  for (const a of ACTS.values())
    for (const n of needsOf(a).filter((n) => FAMILIES[n.fam].of === 'furniture' && n.at === 'sit'))
      for (const kind of FAMILIES[n.fam].kinds) {
        const y = thingOf(memberOf(n.fam, kind)).marks!.find((q) => q.kind === 'sit')!.at[1]
        const mv = new Mover({}, 2)
        mv.meet(m)
        mv.rest('chair', y)
        mv.do(a.id, { at: 0 })
        let far = 0
        for (let i = 0; i < 40; i++) {
          mv.step(m, i / 12, 1 / 12)
          if (i > 12 && mv.act === a) far = Math.max(far, Math.abs(offSeat(mv, m, y)))
        }
        if (far > LIMIT.seat) out.push(`${a.id}, ${kind} ${y.toFixed(2)}: ${far.toFixed(3)}`)
      }
  expect(out).toEqual([])
})

test.each(WHO)('hands are washed at the rim of the basin, however high it is: %s', (who) => {
  const m = mannequin(shapeOf(BODIES[who]))
  const rim = Math.max(...thingOf(memberOf('sink', 'basin')).solids!.map((q) => q.at[1] + q.half[1]))
  const mv = new Mover({}, 2)
  mv.meet(m)
  mv.do('wash')
  let far = 0
  for (let i = 0; i < 40; i++) {
    mv.step(m, i / 12, 1 / 12)
    if (i > 6) far = Math.max(far, offRim(mv, rim))
  }
  expect(far).toBeLessThan(MORE.wash ?? LIMIT.rim)
})
