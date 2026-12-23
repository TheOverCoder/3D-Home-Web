import { describe, expect, it } from 'vitest'
import { camelParts, putCamel } from './camel'
import { gateVeil, GATE_OPENING, plaza } from './gate'
import type { Structure } from './structures'
import { waterGeometry } from './stroll'
import { WILD_SETS, type WildModel } from './wildsList'
import { beeTree, hollowOak, millWater, oldMill, SIGHT_FINDS, stoneRing } from './wildSights'
import { pool, poolWater, SOIL_PLACES, soilPatch } from './wildwood'

// What each model of the wilds draws, and the most it may: the wilds put dozens of each in one view, so one grown past
// its weight fails here, in seconds. [its ceiling, what it draws now]: the second changes with the model, the first does
// not.
const WEIGHT: Record<string, [most: number, now: number]> = {
  'dune large': [260, 234],
  'dune small': [160, 140],
  acacia: [620, 507],
  datePalm: [760, 606],
  tuft: [60, 57],
  jar: [150, 117],
  nomadTent: [560, 415],
  'mudHouse flat': [950, 663],
  'mudHouse dome': [950, 710],
  'mudHouse two': [950, 941],
  stillCamel: [900, 664],
  'stillCamel couched': [900, 856],
  trailLamp: [300, 228],
  'oldGate desert': [1250, 1196],
  'oldGate nature': [1250, 1176],
  'oldGate village': [1250, 1240],
  gateVeil: [40, 21],
  plaza: [400, 360],
  callMark: [220, 216],
  fern: [120, 108],
  wildMushrooms: [300, 292],
  fallenLog: [260, 152],
  standingStone: [140, 72],
  boulder: [140, 128],
  flatStone: [60, 32],
  pool: [700, 624],
  soilPatch: [340, 333],
  // (each of the four with its find: 2,500 at most, below)
  hollowOak: [2100, 1914],
  oldMill: [2100, 1690],
  stoneRing: [1100, 824],
  beeTree: [2100, 1854],
  'find mushrooms': [400, 352],
  'find planks': [80, 48],
  'find sunflowers': [280, 252],
  'find honey': [400, 324],
  olive: [560, 451],
  cypress: [220, 152],
  lavender: [90, 90],
  cottage: [1450, 1302],
  'cottage shut': [1450, 1254],
  'cottage ochre': [1450, 1302],
  noticeBoard: [260, 188],
  lowWall: [160, 136],
  clayJarDecor: [520, 390],
  pottedPalm: [520, 418],
  tentCanopy: [640, 590],
  camelStatue: [640, 616],
}

const triangles = (s: Structure<string>) => Object.values(s).reduce((n, p) => n + p.shape.triangles(), 0)
// (the village's rooms are held by ./rooms/rooms.test.ts, each to its own file)
const { room: _rooms, ...HELD } = WILD_SETS
const models: WildModel[] = Object.values(HELD).flat()

describe('the models of the wilds', () => {
  it.each(models.map((m) => [m.name, m] as const))('%s draws what its row says, within its weight', (name, m) => {
    const [most, now] = WEIGHT[name]
    const s = m.make()
    expect(triangles(s)).toBe(now)
    expect(now).toBeLessThanOrEqual(most)
    // (every part of it is a draw)
    expect(Object.keys(s).length).toBeLessThanOrEqual(m.parts ?? 2)
  })

  it('a sight of the wild country is two draws at most, and with its find 2,500 triangles, and casts nothing', () => {
    for (const [make, find, water] of [
      [hollowOak, 'hollow-oak', 0],
      [oldMill, 'old-mill', millWater().getIndex()!.count / 3],
      [stoneRing, 'stone-ring', 0],
      [beeTree, 'bee-tree', 0],
    ] as const) {
      const s = make() as Structure<string>
      expect(Object.keys(s).length + (water ? 1 : 0), find).toBeLessThanOrEqual(2)
      expect(triangles(s) + water + triangles(SIGHT_FINDS[find]()), find).toBeLessThanOrEqual(2500)
      for (const p of Object.values(s)) expect(p.castShadow, find).toBe(false)
    }
  })

  it('every row is of a model, and every model has a row', () => {
    expect(Object.keys(WEIGHT).sort()).toEqual(models.map((m) => m.name).sort())
  })

  it('a camel under its load draws no more than 1,500 triangles, in seven parts, and without it no load', () => {
    const drawn = (loaded: boolean) => {
      const parts = camelParts(1)
      parts.begin()
      putCamel(parts, 0, 0, 0, { gait: 0, stride: 0, head: 0, couched: 0 }, { coat: 0, loaded })
      parts.end()
      return [parts.triangles(), Object.values(parts.meshes).filter((m) => m.count).length]
    }
    expect(drawn(true)).toEqual([1412, 7])
    expect(drawn(false)).toEqual([1088, 5])
  })

  it('the veil fills the way through, and the paving lies flat', () => {
    const { p } = gateVeil().veil.shape
    const xs = p.filter((_, i) => i % 3 === 0)
    const ys = p.filter((_, i) => i % 3 === 1)
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => +v.toFixed(3))).toEqual([-GATE_OPENING.half, GATE_OPENING.half, 0, GATE_OPENING.top])
    expect(Math.max(...plaza().paving.shape.p.filter((_, i) => i % 3 === 1))).toBeLessThanOrEqual(0.02)
  })

  it("the pool's water has what the park's water has, and its edge lies under the bank", () => {
    const water = poolWater()
    const park = waterGeometry()
    for (const name of Object.keys(park.attributes)) expect(water.getAttribute(name)?.itemSize, name).toBe(park.getAttribute(name).itemSize)
    // straight up, the way the pond's own faces look
    expect(water.getAttribute('normal').getY(0)).toBeCloseTo(1)
    // (every point of the water's edge is nearer the middle than the bank's ring that is higher than the water)
    const rim = pool().rim.shape
    const at = water.getAttribute('position')
    for (let k = 0; k < 28; k++) {
      const bank = 28 + k
      expect(rim.p[bank * 3 + 1]).toBeGreaterThan(at.getY(29 + k))
      expect(Math.hypot(at.getX(29 + k), at.getZ(29 + k))).toBeLessThan(Math.hypot(rim.p[bank * 3], rim.p[bank * 3 + 2]))
    }
  })

  it("the glade's four places are the tops of its dug rounds", () => {
    const { p } = soilPatch().patch.shape
    for (const [x, y, z] of SOIL_PLACES) {
      const over = Array.from({ length: p.length / 3 }, (_, i) => i).filter((i) => Math.hypot(p[i * 3] - x, p[i * 3 + 2] - z) < 0.01)
      expect(over.map((i) => +p[i * 3 + 1].toFixed(3))).toContain(y)
    }
  })
})
