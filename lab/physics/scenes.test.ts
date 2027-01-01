import { expect, it } from 'vitest'
import { PEOPLE_SCENES, SCENES } from './scenes/all'
import { proves } from './proof'
import { played } from './scenes/shape'
import { LAWS } from './switch'

proves(SCENES.filter((s) => !('cast' in s)))

it('every law is proved by some scene', () => {
  const named = new Set(SCENES.flatMap((s) => played(s).flatMap((c) => c.needs)))
  expect(LAWS.filter((l) => !named.has(l))).toEqual([])
}, 60000)
it('every scene has an id of its own, and every one in other conditions says of which and how', () => {
  const ids = SCENES.map((s) => s.id)
  expect(new Set(ids).size).toBe(ids.length)
  for (const s of SCENES) if (s.of) expect([s.id, ids.includes(s.of), !!s.kind]).toEqual([s.id, true, true])
  expect(SCENES.filter((s) => s.id === (s.of ?? s.id) && SCENES.filter((q) => q.of === s.id).length < 2).map((s) => s.id)).toEqual([])
  expect(PEOPLE_SCENES.length).toBeGreaterThan(0)
})
