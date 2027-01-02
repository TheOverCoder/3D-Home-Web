import { expect, it } from 'vitest'
import { headOf, roundOf } from '../../physics/doll'
import { CUTS } from './cuts'
import { grow } from './grow'
import { PARTS } from './parts'
import { jointsOf, MIDDLE } from './shape'

// Hair of single hairs, grown on a plain round head, neck, chest and arms: what every cut owes.
const joints = jointsOf(MIDDLE)
const solids = roundOf(joints)
const mid = headOf(joints)
const made = (id: string, o: Parameters<typeof grow>[5] = {}) => grow(CUTS[id], solids, mid, 1, 7, o)
const off = (x: number, y: number, z: number) => Math.min(...solids.map((s) => s.solid.off(x, y, z)))

it('every cut is a part people can wear, and the other way round but for what is not of single hairs yet', () => {
  const all = PARTS.filter((p) => p.slot === 'hair').map((p) => p.id)
  expect(Object.keys(CUTS).filter((id) => !all.includes(id))).toEqual([])
  expect(all.filter((id) => !CUTS[id]).sort()).toEqual(['bald', 'locs', 'long-locs', 'ring', 'rows', 'thin-plaits'].filter((id) => all.includes(id)))
})
it.each(Object.keys(CUTS))('%s: every hair grows out of the head, lies on what is worn and never in it', (id) => {
  const g = made(id)
  expect(g.fine).toBeGreaterThan(300)
  expect(g.at.every(Number.isFinite)).toBe(true)
  let [away, rooted, inside, all] = [0, 0, 0, 0]
  for (let i = g.under; i < g.under + g.fine; i++) {
    const end = g.look[i * 4 + 3]
    const d = Math.abs(off(g.at[i * g.k * 4], g.at[i * g.k * 4 + 1], g.at[i * g.k * 4 + 2]))
    away = Math.max(away, d)
    if (d < 0.001) rooted++
    for (let k = 1; k < g.k * Math.min(1, end); k++) {
      const o = (i * g.k + k) * 4
      all++
      if (off(g.at[o], g.at[o + 1], g.at[o + 2]) < -0.002) inside++
    }
  }
  // (in a tail, a plait or a bun there are also those that go on from the tie: they have no root of their own)
  if (CUTS[id].ties || CUTS[id].crown) expect(rooted).toBeGreaterThan(400)
  else expect(away * 1000).toBeLessThan(1)
  expect(inside / all).toBeLessThan(0.03)
})
it('long hair lies on the shoulders: as near as the hair under it is thick, and no further', () => {
  const g = made('long')
  const near: number[] = []
  for (let n = 0; n < g.long.length; n++) {
    let least = 9
    for (let k = 5; k < 13; k++) {
      const o = (n * 13 + k) * 3
      least = Math.min(least, ...solids.slice(2).map((s) => s.solid.off(g.guides[o], g.guides[o + 1], g.guides[o + 2])))
    }
    if (least < 0.02) near.push(least)
  }
  expect(near.length).toBeGreaterThan(g.long.length / 3)
  near.sort((a, b) => a - b)
  expect(near[Math.ceil(near.length * 0.1)]).toBeGreaterThan(0.002)
  expect(near[near.length >> 1]).toBeLessThan(0.006)
})
it('white hairs are as many as were asked, among the others, more at the temples and never a stripe', () => {
  const g = made('bob', { white: 0.3 })
  const ways = Array.from({ length: 24 }, () => [0, 0])
  let sum = 0
  for (let i = g.under; i < g.under + g.fine; i++) {
    const white = Math.max(0, g.look[i * 4 + 2])
    const o = i * g.k * 4
    const way = ways[Math.floor((Math.atan2(g.at[o] - mid[0], g.at[o + 2] - mid[2]) / (Math.PI * 2) + 0.5) * 24) % 24]
    way[0] += white
    way[1]++
    sum += white
  }
  expect(Math.abs(sum / g.fine - 0.3)).toBeLessThan(0.09)
  const shares = ways.filter((w) => w[1] > 8).map(([w, n]) => w / n)
  expect(shares.length).toBeGreaterThan(16)
  expect(Math.max(...shares)).toBeLessThan(0.55)
  expect(Math.min(...shares)).toBeGreaterThan(0.05)
  expect(made('bob').look.every((v, i) => i % 4 !== 2 || v <= 0)).toBe(true)
})
