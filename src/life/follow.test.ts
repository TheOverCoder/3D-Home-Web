import { expect, test } from 'vitest'
import { follows, reached } from './follow'
import { ground } from './ground'
import type { Move, Offer, P, Person, Site, World } from './rows'

// A toilet behind a wall with one gap, and a sink past it: whether what follows can be come to is one answer, for who writes the
// days and for who judges them.

const site = (id: string, sort: Site['sort'], foot: P, of?: string): Site => ({ id, sort, thing: id, foot, at: foot, yaw: 0, many: 1, ...(of && { of }) })
const who = (id: string, home: string): Person => ({ id, name: id, life: '', traits: [], home, likes: [], friends: {}, walk: 1 })
const [ann, ben] = [who('ann', 'a'), who('ben', 'b')]
const wash = { id: 'wash', by: ['basin'] } as unknown as Offer
const SITES = [site('door', 'toilet', [0, -3]), site('sink', 'basin', [0, 3]), site('far', 'basin', [0, 19]), site('theirs', 'basin', [2, -3], 'b')]
const wall = [-1, 1].map((k) => ({ at: [k * 5.5, 0] as P, half: [5, 0.1] as P, yaw: 0 }))
const W = { n: 1, sites: SITES, people: [ann, ben], boxes: wall, pond: null, mid: [0, 0], r: 10 } as unknown as World
const LAND = ground(W)
const at = (p: P, more: Partial<Move> = {}): Move => ({ from: 0, to: 100, at: p, yaw: 0, why: '', ...more })
const toilet = at([0, -3], { site: 'door', hides: true })
const come = (other: Move) => reached(W, { ann: [toilet], ben: [other] }, LAND, ann, toilet, wash, 50).map((q) => q.id)

test('what follows is near and in no rooms of another, and it is come to where it is free and nobody stands in the only way', () => {
  expect(follows(W, ann, toilet, wash).map((q) => q.id)).toEqual(['sink'])
  expect(come(at([4, 3]))).toEqual(['sink'])
  // (in the gap; at the sink; on their way to it; and gone inside, where nobody meets them)
  expect(come(at([0, 0]))).toEqual([])
  expect(come(at([0, 3], { site: 'sink' }))).toEqual([])
  expect(come(at([0, 3], { site: 'sink', from: 40, way: [[9, 3], [0, 3]], walk: 0.5 }))).toEqual([]) // prettier-ignore
  expect(come(at([0, 0], { hides: true }))).toEqual(['sink'])
  // (one beside the way is gone round)
  expect(come(at([0.3, 1.6]))).toEqual(['sink'])
})
