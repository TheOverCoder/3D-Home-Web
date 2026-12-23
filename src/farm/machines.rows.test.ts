import { describe, expect, it } from 'vitest'
import { art } from '../ui/art'
import { MACHINES, MACHINE_IDS, PRODUCE, produceById, type ProduceId } from './data'
import { iconUrl, machineArtUrl } from './icons'
import { PLACES, canPlace, defaultLayout, doorway, footprint } from './layout'

// Every machine is whole by being a row of MACHINES (src/farm/data.ts): its ground, its picture, its words and what
// it makes. A new machine is held here without a line of its own: these read the rows.

/** Every good a machine makes, once. */
const MADE = [...new Set(MACHINE_IDS.flatMap((id) => MACHINES[id].recipes.map((r) => r.makes)))]

describe('every machine, by its row', () => {
  it('stands on a new farm where its row says, its way in clear, with every other machine standing', () => {
    const layout = defaultLayout()
    for (const id of MACHINE_IDS) {
      expect(PLACES[id].name, id).toBe(MACHINES[id].name)
      expect(canPlace(layout, id, PLACES[id].home), id).toEqual({ ok: true })
      // the ground kept walkable in front of it lies outside its own footprint, touching it
      const f = footprint(id, PLACES[id].home)
      const d = doorway(id, PLACES[id].home)!
      const overlap = Math.min(f.maxX, d.maxX) - Math.max(f.minX, d.minX) > 1e-6 && Math.min(f.maxZ, d.maxZ) - Math.max(f.minZ, d.minZ) > 1e-6
      expect(overlap, `${id}: its way in is inside its footprint`).toBe(false)
      const apart = Math.max(d.minX - f.maxX, f.minX - d.maxX, d.minZ - f.maxZ, f.minZ - d.maxZ)
      expect(apart, `${id}: its way in touches it`).toBeLessThan(0.05)
    }
  })

  it('has a picture: one of the interface’s, or the picture of a good it makes', () => {
    for (const id of MACHINE_IDS) {
      const pic = MACHINES[id].pic
      if ('item' in pic)
        expect(
          MACHINES[id].recipes.map((r) => r.makes),
          id,
        ).toContain(pic.item)
      expect(machineArtUrl(id), id).toBeTruthy()
      // (and its quiet mark on the compass, src/farm/useMachine.ts)
      expect(iconUrl(`work-${id}`), id).toBe(machineArtUrl(id))
      expect(machineArtUrl(id), id).not.toBe(art('basket'))
    }
  })

  it('says what it does: a word for its button, and a line for its work, its goods done and its wait', () => {
    for (const id of MACHINE_IDS) {
      const { words, recipes, name } = MACHINES[id]
      expect(words.word, id).toMatch(/^[A-Z][a-z]+$/)
      for (const r of recipes) {
        expect(words.working(r, 1, '1:05'), id).toContain('1:05')
        expect(words.working(r, 2, '1:05').length, id).toBeGreaterThan(8)
        expect(words.done(r, 1).length, id).toBeGreaterThan(8)
        expect(words.done(r, 3), id).toContain('3')
      }
      expect(words.idle(recipes[0]), id).toContain(name)
    }
  })

  it('makes goods of the farm, each recipe with its own name, something going in and a time', () => {
    for (const id of MACHINE_IDS) {
      const { recipes } = MACHINES[id]
      expect(recipes.length, id).toBeGreaterThan(0)
      expect(new Set(recipes.map((r) => r.id)).size, id).toBe(recipes.length)
      for (const r of recipes) {
        expect(
          PRODUCE.some((p) => p.id === r.makes),
          `${id}: ${r.id}`,
        ).toBe(true)
        const needs = Object.entries(r.needs) as [ProduceId, number][]
        expect(needs.length, `${id}: ${r.id}`).toBeGreaterThan(0)
        for (const [good, n] of needs) {
          expect(
            PRODUCE.some((p) => p.id === good),
            `${id}: ${r.id} needs ${good}`,
          ).toBe(true)
          expect(Number.isInteger(n) && n > 0, `${id}: ${r.id} needs ${n} ${good}`).toBe(true)
          expect(good, `${id}: ${r.id} takes what it makes`).not.toBe(r.makes)
        }
        expect(r.seconds, `${id}: ${r.id}`).toBeGreaterThan(0)
      }
    }
  })

  it('names each good in at most 15 letters (a recipe’s card has room for no more on a small phone), and each has a picture of its own', () => {
    for (const good of MADE) {
      const { name, plural } = produceById(good)
      expect(name.length, name).toBeLessThanOrEqual(15)
      expect(plural.length, plural).toBeGreaterThan(0)
      expect(iconUrl(good), good).not.toBe(art('basket'))
    }
  })
})
