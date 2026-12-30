import { expect, test } from 'vitest'
import { dice } from '../base/dice'
import { fromBox, ground, inRing } from '../../../src/life/ground'
import { track } from '../../../src/life/read'
import type { Box, P } from '../../../src/life/rows'
import { WORLD } from './sample'

const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])

test('every site of the sample is come to from every other, and no way as it is walked touches a wall or the water', () => {
  const land = ground(WORLD)
  const bad: string[] = []
  for (const a of WORLD.sites)
    for (const b of WORLD.sites) {
      if (a === b) continue
      const w = land.way(a.foot, b.foot)
      if (!w) {
        bad.push(`${a.id} to ${b.id}: none`)
        continue
      }
      const t = track(w, 1.1)
      expect([t.at(0), t.at(t.secs)]).toEqual([a.foot, b.foot])
      for (let u = 0; u < t.secs; u += 0.05) {
        const p = t.at(u)
        if (WORLD.boxes.some((q) => fromBox(q, ...p) < 0.15) || inRing(WORLD.pond!, ...p)) bad.push(`${a.id} to ${b.id}: through ${p.join()}`)
      }
    }
  expect(bad).toEqual([])
})
test('among boxes at random too, round corners, through gaps, and round whoever stands there', () => {
  let [ways, round] = [0, 0]
  for (let n = 1; n <= 6; n++) {
    const d = dice(n)
    const boxes = Array.from({ length: 34 }, (): Box => ({ at: [d.in(-9, 9), d.in(-9, 9)], half: [d.in(0.1, 1.6), d.in(0.1, 0.6)], yaw: d.in(0, 6.3) }))
    const land = ground({ boxes, pond: null, mid: [0, 0], r: 10 })
    const spot = (): P => {
      for (;;) {
        const p: P = [d.in(-9, 9), d.in(-9, 9)]
        if (land.free(p) && land.clear(p)) return p
      }
    }
    for (let k = 0; k < 40; k++) {
      const [a, b] = [spot(), spot()]
      const discs = [{ at: spot(), r: 0.72 }]
      for (const l of [undefined, discs]) {
        const w = land.way(a, b, l)
        // (one who stands in a gap shuts it)
        if (!w && l) continue
        const t = track(w!, 1.1)
        ways++
        let near = Infinity
        for (let u = 0; u < t.secs; u += 0.05) {
          near = Math.min(near, ...boxes.map((q) => fromBox(q, ...t.at(u))))
          if (l && far(a, l[0].at) > 0.8 && far(b, l[0].at) > 0.8) expect(far(t.at(u), l[0].at)).toBeGreaterThan(0.62)
        }
        if (l) round++
        expect(near, `${n}: ${a.join()} to ${b.join()}`).toBeGreaterThan(0.15)
      }
    }
  }
  expect(ways).toBeGreaterThan(400)
  expect(round).toBeGreaterThan(150)
})
