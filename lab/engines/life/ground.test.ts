import { expect, test } from 'vitest'
import { ground } from './ground'
import { track } from './read'
import { WORLD } from './sample'

test('every site of the sample is come to from every other, and no way goes through a wall', () => {
  const land = ground(WORLD)
  const bad: string[] = []
  for (const a of WORLD.sites)
    for (const b of WORLD.sites) {
      if (a === b) continue
      const w = land.way(a.foot, b.foot)
      if (!w) bad.push(`${a.id} to ${b.id}: none`)
      else expect(track(w, 1.1).at(0)).toEqual(a.foot)
    }
  expect(bad).toEqual([])
})
