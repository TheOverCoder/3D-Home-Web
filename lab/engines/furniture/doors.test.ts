import { expect, test } from 'vitest'
import { surprise } from '../base/engine'
import { thingTris } from '../base/thing'
import { wrong } from '../base/trial'
import { ajar, ajarRoom } from './doors'
import furniture from './engine'
import { room } from './room'

// A door made apart: the piece without it is still whole (nothing loose, no hole, what is behind the door stands on
// something), the door is a thing, and the two together are under the engine's ceiling.

test('every door and drawer of every kind opens: the piece is whole without it, and has an inside', () => {
  const bad: string[] = []
  let [doors, kinds] = [0, new Set<string>()]
  for (let k = 1; k < 300; k++) {
    const v = surprise(furniture, k).values
    const shut = furniture.make(v, k)
    for (const m of shut.marks ?? []) {
      if (m.kind !== 'handle' || !m.moves) continue
      const name = `${k} ${v.kind} ${v.look} door ${m.opens}`
      const a = ajar(v, k, m.opens)
      if (!a) {
        bad.push(`${name}: not made`)
        continue
      }
      doors++
      kinds.add(v.kind as string)
      for (const w of wrong(name, a.body, furniture.most)) bad.push(`${name}: ${w}`)
      if (!thingTris(a.door)) bad.push(`${name}: no door`)
      if (thingTris(a.door) + thingTris(a.body) > furniture.most) bad.push(`${name}: ${thingTris(a.door) + thingTris(a.body)} triangles`)
      // (what is behind it is more than what was there shut, less the door)
      if (thingTris(a.body) + thingTris(a.door) <= thingTris(shut)) bad.push(`${name}: nothing behind it`)
      if (a.handle.at.some((q, i) => Math.abs(q - m.at[i]) > 1e-6)) bad.push(`${name}: its handle moved`)
    }
  }
  expect(bad).toEqual([])
  expect(doors).toBeGreaterThan(25)
  expect([...kinds].sort()).toEqual(expect.arrayContaining(['chest', 'counter', 'cupboards', 'fridge', 'nightstand']))
}, 240000)
test('in a room, the one who opens something stands before a door that is made apart', () => {
  const bad: string[] = []
  let n = 0
  for (let k = 1; k < 40; k++) {
    const v = surprise(room, k).values
    const t = room.make(v, k)
    for (const s of (t.marks ?? []).filter((m) => m.kind === 'stand' && m.opens !== undefined)) {
      const a = ajarRoom(v, k, { item: s.item!, opens: s.opens! })
      if (!a) {
        bad.push(`${k} ${v.room}: not made`)
        continue
      }
      n++
      for (const w of wrong(`${k} ${v.room}`, a.body, room.most)) bad.push(`${k} ${v.room}: ${w}`)
      if (thingTris(a.door) + thingTris(a.body) > room.most) bad.push(`${k} ${v.room}: ${thingTris(a.door) + thingTris(a.body)} triangles`)
    }
  }
  expect(bad).toEqual([])
  expect(n).toBeGreaterThan(3)
}, 240000)
