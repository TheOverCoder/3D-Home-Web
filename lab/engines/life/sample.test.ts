import { expect, test } from 'vitest'
import { ACTS } from '../motion/acts'
import { TOOL_NAMES } from '../tools/engine'
import { arrives, hiddenAt, whereAt } from '../../../src/life/read'
import { HOUR, type Move, type P, type State } from '../../../src/life/rows'
import { BROKEN, DAY_ONE, STOPPED, WORLD } from './sample'

// The sample holds by itself, whoever judges it: no holes, no walls, nobody through anybody, everyone there in time.

const inBox = (p: P, m: number) =>
  WORLD.boxes.some((b) => {
    const [dx, dz] = [p[0] - b.at[0], p[1] - b.at[1]]
    const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)]
    return Math.abs(dx * c - dz * s) < b.half[0] + m && Math.abs(dx * s + dz * c) < b.half[1] + m
  })
function faults(s: State): string[] {
  const out: string[] = []
  const all = Object.entries(s.lists)
  for (const [who, l] of all)
    l.forEach((m: Move, k) => {
      const next = l[k + 1]
      if (next && next.from !== m.to) out.push(`${who} ${k}: a hole`)
      if (next?.way && Math.hypot(...([0, 1] as const).map((i) => next.way![0][i] - whereAt(l.slice(0, k + 1), m.to)[i])) > 0.001) out.push(`${who} ${k + 1}: does not begin where they are`)
      if (arrives(m) > m.to && next?.why !== '{מדבר|מדברת} איתך') out.push(`${who} ${k}: there at ${(arrives(m) / HOUR).toFixed(2)}, over at ${m.to / HOUR}`)
      if (m.since && arrives(m) > m.since) out.push(`${who} ${k}: late for ${m.scene}, ${(arrives(m) / HOUR).toFixed(2)}`)
    })
  for (let t = 0; t < 24 * HOUR; t += 0.2) {
    const at = all.map(([who, l]) => ({ who, p: whereAt(l, t), hidden: hiddenAt(l, t) }))
    for (const [k, a] of at.entries()) {
      if (inBox(a.p, 0.15)) out.push(`${a.who}: in a wall at ${(t / HOUR).toFixed(2)}`)
      for (const b of at.slice(k + 1))
        if (!a.hidden && !b.hidden && Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 0.44) out.push(`${a.who} and ${b.who}: through one another at ${(t / HOUR).toFixed(2)}`)
    }
  }
  return [...new Set(out)]
}
test('the sample day holds, untouched and with someone stopped', () => {
  expect(faults(DAY_ONE)).toEqual([])
  expect(faults(STOPPED.state)).toEqual([])
})
test('the broken days are broken', () => {
  for (const b of BROKEN.filter((q) => ['hole', 'wall', 'through'].includes(q.fault))) expect(faults(b.state), b.fault).not.toEqual([])
})
test('its rows name acts and tools that are', () => {
  for (const o of WORLD.rows.offers) {
    expect(ACTS.has(o.act), o.act).toBe(true)
    if (o.sign.hand) expect(TOOL_NAMES).toContain(o.sign.hand)
  }
  for (const s of WORLD.rows.scenes) for (const r of s.roles) expect(ACTS.has(r.act), r.act).toBe(true)
})
