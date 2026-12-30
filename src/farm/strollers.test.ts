import { describe, expect, it } from 'vitest'
import { seen } from '../life/notice'
import { HOUR } from '../life/rows'
import { LifeClock } from './life/clock'
import { STROLL_PEOPLE } from './life/rows'
import { strollWorld } from './life/world'
import { seenAs } from './life/bodies'
import { STROLLERS, strollNotice, strollerAt } from './strollers'

// The strollers' bodies (src/farm/strollers.ts): each lives somebody's day, and they notice the player (the rule itself:
// src/life/notice.test.ts; here that the game's rows reach it). Where they may be is held in src/farm/life/days.test.ts.

describe('the strollers', () => {
  it('each body lives the day of a person of the brain’s rows, the couple one day between them', () => {
    for (const s of STROLLERS)
      expect(
        STROLL_PEOPLE.some((p) => p.id === s.who),
        s.id,
      ).toBe(true)
    for (const p of STROLL_PEOPLE) expect(STROLLERS.filter((s) => s.who === p.id).length, p.id).toBe(p.id === 'couple' ? 2 : 1)
    expect(new Set(STROLLERS.map((s) => s.id)).size).toBe(STROLLERS.length)
    // (the crowd they are drawn in is made for this: src/farm/Visitors.tsx)
    for (const s of STROLLERS) expect(s.over).toMatchObject({ basket: false, seated: true })
  })

  it('the player comes up to one of them: they look, and the first time many nod or raise a hand', () => {
    const clock = new LifeClock(strollWorld)
    const t = 10.5 * HOUR
    clock.settle(t + 5)
    const out = STROLLERS.map((s) => strollerAt(s, clock.lists, t - clock.origin))
    const traits = (who: string) => STROLL_PEOPLE.find((p) => p.id === who)!.traits
    let [met, looked, greeted] = [0, 0, 0]
    out.forEach((o, k) => {
      if (!o) return
      met++
      // two metres before them, for three seconds
      const me: [number, number] = [o.x + Math.sin(o.here.yaw) * 2, o.z + Math.cos(o.here.yaw) * 2]
      const notice = strollNotice(traits, () => true)
      const sees = out.map((q) => {
        const one = seen()
        seenAs(one, q, q?.here.yaw ?? 0)
        return one
      })
      const did = new Set<string>()
      for (let u = 0; u < 3; u += 0.1) {
        notice.step(t + u, me, sees)
        if (t + u < notice.of(k).until) did.add(notice.of(k).does)
      }
      if (did.size) looked++
      if (did.has('nod') || did.has('wave')) greeted++
    })
    expect(met).toBeGreaterThanOrEqual(7)
    expect(looked).toBeGreaterThanOrEqual(met / 2)
    expect(greeted).toBeGreaterThanOrEqual(2)
    // and with nobody near, nobody looks
    const notice = strollNotice(traits, () => true)
    const sees = out.map((q) => {
      const one = seen()
      seenAs(one, q, 0)
      return one
    })
    for (let u = 0; u < 3; u += 0.1) notice.step(t + u, [80, 80], sees)
    expect(STROLLERS.some((_, k) => t + 3 < notice.of(k).until)).toBe(false)
  })
})
