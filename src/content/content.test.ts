import { readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { folders, indexFiles, needsOf } from '../../scripts/content-index.mjs'
import { CROPS, MACHINES, PRODUCE, RECIPES_BEFORE, cropById, produceById, type ProduceId } from '../farm/data'
import { DECOR, DECOR_KINDS } from '../farm/decor'
import { LAW_SLACK, TURN_SECONDS, cropNet, cropWorth, madeAsk, madePrice } from '../farm/economy'
import { DECOR_LIGHT, LAMP_LIGHT } from '../farm/lampLight'
import { DECOR_FEET } from '../farm/layout'
import { inSeason } from '../farm/season'
import { UNLOCKS, opensAt, unlockName, type UnlockId } from '../farm/unlocks'
import { loadSolids } from '../lib/sculpt'
import { cropIssues, structureIssues } from '../models/checks'
import { decorModel } from '../models/decor'
import { GOODS } from '../models/goods'
import type { Structure } from '../models/structures'
import { CONTENT_CROPS, CONTENT_DECOR, CONTENT_GOODS, placed } from './lists'
import { CROP_MODELS } from './models'

// What a folder of src/content owes (README.md there): its row's numbers by the farm's laws, a level with room for it, a
// whole model inside its weight, its picture, its colour, a name the cards hold. One test a folder and a thing owed, each
// failure saying what to write; a new folder is held by being there, with no edit here or in any other test.

const here = fileURLToPath(new URL('.', import.meta.url))
const read = (path: string) => readFileSync(`${here}${path}`, 'utf8')
const mine = new Set<string>([...CONTENT_GOODS, ...CONTENT_CROPS, ...CONTENT_DECOR].map((r) => r.id))

/** The most triangles a model here may draw: a good stands on the market's shelves up to thirty times in one view, a
 *  decoration in every corner of a farm (the budget: tests/e2e/05). Most need half of it. */
const MOST = { good: 3000, crop: 3000, decoration: 1750 }
/** The most cards a level deals (src/farm/Unlocked.tsx: one row on a phone held sideways). */
const CARDS = 6

const triangles = (s: Structure) => Object.values(s).reduce((n, p) => n + p.shape.i.length / 3, 0)
const longest = (names: string[]) => Math.max(...names.map((n) => n.length))

/** How far a model reaches from its middle, along x and z, counting what is no higher than `upTo`. */
function reach(s: Structure, upTo = Infinity) {
  let x = 0
  let z = 0
  for (const { shape } of Object.values(s))
    for (let k = 0; k < shape.p.length; k += 3) {
      if (shape.p[k + 1] > upTo) continue
      x = Math.max(x, Math.abs(shape.p[k]))
      z = Math.max(z, Math.abs(shape.p[k + 2]))
    }
  return { x, z }
}

/** Its level: a whole one, with room for its card. */
function levelHasRoom(id: UnlockId, level: number) {
  expect(Number.isInteger(level) && level >= 2, `level: ${level} is not a whole level from 2 up`).toBe(true)
  expect(UNLOCKS[id], `${id} is not in the table of unlocks at its level`).toBe(level)
  const cards = opensAt(level)
  const free = Array.from({ length: 49 }, (_, k) => k + 2).filter((l) => opensAt(l).length < CARDS)
  // (the two levels driving opens at deal seven, driving's own card the seventh)
  const most = CARDS + (cards.some((c) => c.startsWith('drive:')) ? 1 : 0)
  expect(cards.length, `level: ${level} would deal ${cards.length} cards (${cards.join(', ')}), ${most} at most: choose one with room (${free.join(', ')})`).toBeLessThanOrEqual(most)
}

/** Its model: whole, on its ground, as heavy as its row says and no heavier than its kind may be. */
function modelIsWhole(id: string, s: Structure, weight: number, most: number) {
  const issues = structureIssues(id, s).map((i) => `${i.kind} at ${i.at.map((n) => n.toFixed(3)).join(', ')} (${i.where}), ${i.gap.toFixed(3)} m off`)
  expect(issues, 'model.ts: a loose piece must touch the rest, an open end must be closed or buried, the lowest point is on y = 0').toEqual([])
  const n = triangles(s)
  expect(n, `model.ts: ${n} triangles, ${most} at most: fewer \`seg\` and \`steps\` where it does not show`).toBeLessThanOrEqual(most)
  expect(weight, `row.ts: write weight: ${n}`).toBe(n)
}

function hasPicture(dir: 'items' | 'decor', id: string) {
  const at = `${here}../assets/${dir}/${id}.webp`
  const size = statSync(at, { throwIfNoEntry: false })?.size ?? 0
  expect(size, `no picture src/assets/${dir}/${id}.webp: draw it (README.md, step 5)`).toBeGreaterThan(0)
  expect(size, `src/assets/${dir}/${id}.webp is ${size} bytes: a picture here is under 40,000`).toBeLessThan(40_000)
}

const isColour = (colour: string) => expect(colour, 'row.ts: colour is its picture’s main colour, as #rrggbb in small letters').toMatch(/^#[0-9a-f]{6}$/)

/** Its words of a sale: lower case, and short. */
function saleWords(name: string, plural: string) {
  for (const [word, most] of [
    // (a recipe's card on a small phone: src/farm/machines.rows.test.ts)
    [name, 15],
    [plural, longest(PRODUCE.filter((p) => !mine.has(p.id)).map((p) => p.plural))],
  ] as const) {
    expect(word, `"${word}": a good's words are in lower case, with no space at an end`).toMatch(/^[a-z].*[a-z]$/)
    expect(word.length, `"${word}" has ${word.length} letters, ${most} at most: a longer one breaks its card on a phone`).toBeLessThanOrEqual(most)
  }
}

/** Its name on an unlock's card (from its id): no longer than the longest there. */
function cardName(id: UnlockId, of: 'crop' | 'recipe') {
  const most = longest(Object.keys(UNLOCKS).flatMap((u) => (u.startsWith(`${of}:`) && !mine.has(u.split(':').at(-1)!) ? [unlockName(u as UnlockId)] : [])))
  const name = unlockName(id)
  // (a crop's names are short today: a card holds what a recipe's card does)
  expect(name.length, `its card would say "${name}", ${name.length} letters: ${Math.max(most, 17)} at most (the folder's name is its card's)`).toBeLessThanOrEqual(Math.max(most, 17))
}

beforeAll(async () => {
  await loadSolids()
})

describe('the folders and their lists', () => {
  const all = folders()

  it('the two lists are what scripts/content-index.mjs writes', () => {
    const files = indexFiles(all)
    for (const file of ['rows.ts', 'models.ts'] as const) expect(read(file), `src/content/${file} is behind the folders: run node scripts/content-index.mjs`).toBe(files[file])
  })

  it('every folder is in the game once, under a name nothing else has', () => {
    expect([...mine].sort()).toEqual(all.map((f) => f.id).sort())
    const produce = PRODUCE.map((p) => p.id)
    for (const { id, kind } of all) {
      if (kind === 'decoration')
        expect(
          DECOR_KINDS.filter((k) => k === id),
          `${id}: \`after\` must name a kind that is there`,
        ).toEqual([id])
      else
        expect(
          produce.filter((p) => p === id),
          `${id}: not in PRODUCE once: another good has its name, or its \`after\` names nothing that is there`,
        ).toEqual([id])
    }
    // (a name the game already had: the game's own row would hide the folder's)
    for (const g of CONTENT_GOODS)
      expect(produceById(g.id).price === g.price && MACHINES[g.machine].recipes.filter((r) => r.id === g.id).length === 1, `${g.id}: the game has a good of that name`).toBe(true)
    for (const c of CONTENT_CROPS) expect(CROPS.filter((x) => x.id === c.id).length === 1 && GOODS[c.id] === CROP_MODELS[c.id].make, `${c.id}: the game has a good of that name`).toBe(true)
    for (const d of CONTENT_DECOR) expect(DECOR_FEET[d.id], `${d.id}: the game has a decoration of that name`).toBe(d.feet)
  })

  it.each(all)('$id: its row is plain data, and its model reads only the sculpting kit', ({ id }) => {
    const imports = (file: string) => [...read(`${id}/${file}`).matchAll(/^(?:import|export) (type )?(?:[^;']*? from )?'([^']+)'/gm)].map((m) => ({ type: !!m[1], from: m[2] }))
    for (const i of imports('row.ts')) expect(i.type, `row.ts imports ${i.from}: the rules and the first chunk read it, so it may only \`import type\``).toBe(true)
    for (const i of imports('model.ts')) {
      if (i.type) continue
      expect(i.from, `model.ts imports ${i.from}: only ../../lib/sculpt, ../../models/kit/…, ../../models/structures or another folder's model`).toMatch(
        /^(\.\.\/\.\.\/(lib\/sculpt|models\/village\/[a-z]+|models\/structures|models\/kit\/\w+)|\.\.\/[\w-]+\/model|three)$/,
      )
    }
    expect(
      readdirSync(`${here}${id}`).filter((f) => !['row.ts', 'model.ts', 'kept.json'].includes(f)),
      'a folder holds its row, its model and (a good) its kept.json',
    ).toEqual([])
  })

  it('a thing goes after the one it names, the rest at the end, a chain in its order', () => {
    const list = [{ id: 'a' }, { id: 'b' }]
    const rows = [{ id: 'x', after: 'a' }, { id: 'y', after: 'x' }, { id: 'z' }, { id: 'w', after: 'a' }]
    expect(placed(list, rows, (id) => ({ id })).map((t) => t.id)).toEqual(['a', 'x', 'y', 'w', 'b', 'z'])
    expect(placed(list, [], (id) => ({ id }))).toEqual(list)
  })

  it('the script reads a recipe’s needs off its row, and writes empty lists for no folders', () => {
    expect(needsOf("  kind: 'good',\n  needs: { egg: 2, flour: 1 },\n")).toEqual({ egg: 2, flour: 1 })
    expect(needsOf("  kind: 'crop',\n")).toBeNull()
    expect(indexFiles([])['rows.ts']).toContain('export const GOOD_ROWS = {}\n')
    expect(indexFiles([{ id: 'plum-bell', kind: 'decoration' }])['models.ts']).toContain("  'plum-bell': plumBellModel,\n")
  })
})

describe.each(CONTENT_GOODS)('the good $id', (g) => {
  const unlock = `recipe:${g.machine}:${g.id}` as UnlockId

  it('is priced by the making formula, and asked for as it says', () => {
    expect(g.seconds, `seconds: a making takes more than ${TURN_SECONDS}`).toBeGreaterThan(TURN_SECONDS)
    for (const [need, n] of Object.entries(g.needs)) {
      expect(
        PRODUCE.some((p) => p.id === need && !p.material),
        `needs: ${need} is no good a recipe can take`,
      ).toBe(true)
      expect(Number.isInteger(n) && n > 0, `needs: ${need} is ${n}`).toBe(true)
    }
    expect(g.price, `row.ts: write price: ${madePrice(g.id)} (what goes in, its time, its stage's raise: src/farm/economy.ts)`).toBe(madePrice(g.id))
    expect(g.maxAsk, `row.ts: write maxAsk: ${madeAsk(g.id)}`).toBe(madeAsk(g.id))
  })

  it('opens at a level with room, after its machine and what goes in', () => {
    levelHasRoom(unlock, g.level)
    const opens = UNLOCKS[`machine:${g.machine}`]
    expect(g.level, `level: the ${MACHINES[g.machine].name.toLowerCase()} opens at ${opens}`).toBeGreaterThanOrEqual(opens)
    for (const need of Object.keys(g.needs) as ProduceId[]) {
      const at = Object.keys(UNLOCKS).filter(
        (u) => u === `crop:${need}` || (u.startsWith('recipe:') && MACHINES[u.split(':')[1] as keyof typeof MACHINES].recipes.some((r) => r.id === u.split(':')[2] && r.makes === need)),
      )
      for (const u of at) expect(g.level, `level: it takes ${need}, which opens at ${UNLOCKS[u as UnlockId]}`).toBeGreaterThanOrEqual(UNLOCKS[u as UnlockId])
    }
    // (a recipe renamed or gone would lose the jobs in players' queues: src/farm/recipes.kept.test.ts holds its needs)
    expect(RECIPES_BEFORE[g.machine]?.some((r) => r.id === g.id) ?? false).toBe(false)
  })

  it('has a whole model inside its weight', () => modelIsWhole(g.id, GOODS[g.id](), g.weight, MOST.good))

  it('has its picture, its colour and names the cards hold', () => {
    hasPicture('items', g.id)
    isColour(g.colour)
    if (g.machine === 'oven') for (const c of [g.cake.top, g.cake.dots]) isColour(c)
    saleWords(g.name, g.plural)
    cardName(unlock, 'recipe')
  })
})

describe.each(CONTENT_CROPS)('the crop $id', (c) => {
  const def = cropById(c.id)

  it('nets what its growing time is worth', () => {
    const law = cropWorth(c.growSeconds)
    const right = (law + c.seedCost) / c.yield
    expect(Math.abs(cropNet(def) / law - 1), `row.ts: a bed nets ${cropNet(def)}, its time is worth ${law.toFixed(1)}: a price of about ${right.toFixed(1)} would do`).toBeLessThanOrEqual(LAW_SLACK)
    for (const n of [c.price, c.yield, c.seedCost, c.growSeconds]) expect(Number.isInteger(n) && n > 0, 'row.ts: price, yield, seedCost and growSeconds are whole numbers').toBe(true)
    if (c.growSeconds >= 1200) expect(c.water, 'row.ts: a crop of twenty minutes or more is watered once: water: 1').toBe(1)
  })

  it('opens at a level with room, and is in its season', () => {
    levelHasRoom(`crop:${c.id}`, c.level)
    expect(inSeason(c.id, c.season)).toBe(true)
  })

  it('has a whole model inside its weight, for its harvest', () => modelIsWhole(c.id, GOODS[c.id](), c.weight, MOST.crop))

  it('grows whole at every stage, from parts named after it', () => {
    const issues = cropIssues([c.id]).map((i) => `${i.kind} (${i.where}) at ${i.at.map((n) => n.toFixed(3)).join(', ')}, ${i.gap.toFixed(3)} m off`)
    expect(issues, 'model.ts, grow: every part must touch the rest of the plant and the plant its soil, at every stage').toEqual([])
    const start = c.id.replace(/_(.)/g, (_, l: string) => l.toUpperCase())
    for (const part of Object.keys(CROP_MODELS[c.id].parts)) expect(part.startsWith(start), `model.ts, parts: ${part} must start with ${start} (the garden has parts of other names)`).toBe(true)
    // the bed's soil (src/farm/data.ts, BED: 1.7 by 0.85)
    expect(c.bed.cols * c.bed.rows, 'row.ts, bed: 1 to 15 plants').toBeLessThanOrEqual(15)
    expect((c.bed.cols - 1) * c.bed.dx, 'row.ts, bed: too long for a bed').toBeLessThanOrEqual(1.4)
    expect((c.bed.rows - 1) * c.bed.dz, 'row.ts, bed: too wide for a bed').toBeLessThanOrEqual(0.6)
  })

  it('has its picture, its colour and names the cards hold', () => {
    hasPicture('items', c.id)
    isColour(c.colour)
    saleWords(c.name, c.plural)
    cardName(`crop:${c.id}`, 'crop')
  })
})

describe.each(CONTENT_DECOR)('the decoration $id', (d) => {
  it('opens at a level with room, at a whole price', () => {
    // (one that is given opens nothing: it is there from the start, as the season banner is)
    if (d.given) expect(d.level, 'row.ts: a given piece has level: 1').toBe(1)
    else levelHasRoom(`decor:${d.id}`, d.level)
    expect(Number.isInteger(d.price) && d.price >= 20, 'row.ts: price is a whole number, 20 or more').toBe(true)
  })

  it('has a whole model inside its weight', () => modelIsWhole(d.id, decorModel(d.id), d.weight, MOST.decoration))

  it('stands on its ground: its feet round the model, its body inside them', () => {
    const low = reach(decorModel(d.id), 1)
    const whole = reach(decorModel(d.id))
    const { hx, hz, ends = 0 } = d.feet
    const right = `row.ts: the model reaches ${low.x.toFixed(2)} across and ${low.z.toFixed(2)} along, under a metre: feet hx, hz a little more`
    expect(low.x, right).toBeLessThanOrEqual(hx + ends + 0.04)
    expect(low.z, right).toBeLessThanOrEqual(hz + 0.04)
    expect(hx, `${right} (hx takes ground it does not need)`).toBeLessThanOrEqual(whole.x + 0.2)
    expect(hz, `${right} (hz takes ground it does not need)`).toBeLessThanOrEqual(whole.z + 0.2)
    if (!d.body) return
    const [bx, bz] = 'box' in d.body ? [d.body.box[0], d.body.box[2]] : [d.body.post[1], d.body.post[1]]
    expect(bx <= hx + 0.05 && bz <= hz + 0.05, `row.ts: body reaches ${bx} by ${bz} (half sizes), past its feet`).toBe(true)
  })

  it('gives light from its part `glass`, or none', () => {
    const { glass } = decorModel(d.id)
    expect(!!d.light, d.set === 'lights' ? 'row.ts: a piece of the lights set needs a light' : 'row.ts: a piece with a light is of the set `lights`').toBe(d.set === 'lights')
    expect(!!glass, 'model.ts: the part named `glass` is what glows, and only a piece with a light has one').toBe(!!d.light)
    if (!d.light || !glass) return
    expect(LAMP_LIGHT[DECOR_LIGHT[d.id]!]).toBe(d.light)
    expect(glass.material?.glow ?? 0, 'model.ts: `glass` wears GLASS_MAT, FIRE_MAT or PAPER_MAT').toBeGreaterThan(0)
    expect(glass.castShadow, 'model.ts: `glass` has castShadow: false').toBe(false)
    const y = glass.shape.p.filter((_, k) => k % 3 === 1)
    const x = glass.shape.p.filter((_, k) => k % 3 === 0)
    const [low, high, middle] = [Math.min(...y), Math.max(...y), (Math.min(...x) + Math.max(...x)) / 2]
    expect(d.light.y > low && d.light.y < high, `row.ts: light.y is ${d.light.y}, the glass is from ${low.toFixed(2)} to ${high.toFixed(2)}`).toBe(true)
    expect(Math.abs((d.light.at ?? 0) - middle), `row.ts: light.at: ${middle.toFixed(2)}, the glass's middle along x`).toBeLessThan(0.05)
  })

  it('has its picture, a name the cards hold, and a part for its paint', () => {
    hasPicture('decor', d.id)
    const most = longest(DECOR_KINDS.filter((k) => !mine.has(k)).map((k) => DECOR[k].name))
    expect(d.name, `"${d.name}": sentence case ("Garden torch")`).toMatch(/^[A-Z][^A-Z]*$/)
    expect(d.name.length, `"${d.name}" has ${d.name.length} letters, ${most} at most: a longer one breaks its card on a phone`).toBeLessThanOrEqual(most)
    const model = decorModel(d.id)
    if (d.paint) expect(model[d.paint]?.shape.t.some((t) => t > 0) ?? false, `row.ts: paint: '${d.paint}' must be a part of the model painted with a tint (\`.paint(() => PAINT, 1)\`)`).toBe(true)
  })
})
