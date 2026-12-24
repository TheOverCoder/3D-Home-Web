// @vitest-environment happy-dom
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { farmProblems, marksNow, movedBack, placeProblems } from './rules.check'
import { farm, tick, unlockAll } from './state'
import { savedNow, seeded, startFrom } from './testSaves'

// A farm saved by an older version of the game opens in this one with all it had. Each file of ./oldSaves is the played
// farm (`playedSave`, ./testSaves.ts) written by the code of the commit in its name, never by today's: a version whose
// save changes gets one more, made in a copy of that commit (its own playedSave() run once under Vitest at the commit's
// date, the JSON kept as it came). Opened at the moment it was saved, as a player's page opens it (the levels lock).

const SAVES = Object.entries(import.meta.glob<Record<string, any>>('./oldSaves/*.json', { eager: true, import: 'default' }))
const random = vi.spyOn(Math, 'random')

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  unlockAll(false)
})
afterAll(() => {
  unlockAll(true)
  random.mockRestore()
  vi.useRealTimers()
})

describe('a save of an older version', () => {
  it('there is one from before the special orders and the chests, and one from before the wilds', () => {
    const has = (part: string) => SAVES.map(([, s]) => part in s)
    expect(has('special')).toEqual([false, true])
    expect(has('chests')).toEqual([false, true])
    expect(has('wilds')).toEqual([false, false])
  })

  it.each(SAVES)('%s: opens with all it had, keeps every rule, and plays an hour', (_file, save) => {
    random.mockImplementation(seeded(5))
    vi.setSystemTime(save.time)
    startFrom(structuredClone(save))
    const problems = () => [...farmProblems(), ...placeProblems()]
    expect(problems(), 'as it opens').toEqual([])
    // every value it had is as it was: the coins, the goods, the beds, the animals, the machines, the furniture, the
    // line… (beside them, a count from 0 for each good, goal and machine that came since)
    const now = savedNow()
    for (const part of Object.keys(save)) expect({ [part]: now[part] }).toMatchObject({ [part]: save[part] })
    // the parts that came since start as on a new farm (none of it taken for done)
    expect([farm.special.sent, farm.race.runs, farm.chests.opened, farm.wilds.spots.length]).toEqual([0, 0, 0, 0])
    const had = marksNow()
    for (let minute = 0; minute < 60; minute++) {
      for (let k = 0; k < 60; k++) tick(1)
      expect([...problems(), ...movedBack(had)], `after ${minute + 1} minutes`).toEqual([])
    }
    // and closed and opened again a month later
    const kept = savedNow()
    vi.setSystemTime(save.time + 31 * 86_400_000)
    startFrom(kept)
    expect([...problems(), ...movedBack(had)], 'a month later').toEqual([])
  })
})
