// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { clock } from '../lib/time'
import { loadSolids, posedPieces } from '../lib/sculpt'
import { cropParts } from '../models/crops'
import { GROWERS } from '../models/plants'
import { bedMarks, ceiling, farShare, MARK, MARK_FAR, MARK_NEAR, markHeight, markOf, plantTop, roomForWords, wordsPx, WORDS_PX, type ScreenBox } from './bedMarks'
import { BED, BEDS, cropById, CROPS } from './data'
import { bedSpot, farm, freezeDay, resetFarm, setEventClock, unlockAll } from './state'

// What floats over the beds (./bedMarks.ts): over a bed with something in it — a ripe or a dry one across the garden, a
// growing one within MARK_NEAR, the nearest first; each with its crop, the real seconds still to go (the harvest
// festival halves them), how far it has grown, and its words: the time, *Ready!* once ripe, *Water me* while dry. It
// floats clear of its plants, and its words never cover another's.

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  freezeDay(true)
  unlockAll(true)
})
afterEach(() => {
  setEventClock(null)
  freezeDay(false)
})

/** Bed `i` built and sown with `crop`, grown `growth` seconds, its water as given. */
function sow(i: number, crop: 'lettuce' | 'carrot' | 'corn' = 'lettuce', growth = 0, water = 100) {
  const b = farm.beds[i]
  b.built = true
  b.crop = crop
  b.growth = growth
  b.water = water
}

const at = (i: number) => ({ x: bedSpot(i).x, z: bedSpot(i).z })

describe('the marks over the beds', () => {
  it('none over an empty farm, nor over a bed with nothing in it', () => {
    expect(bedMarks(at(0))).toEqual([])
    expect(markOf(0, at(0))).toBeNull()
  })

  it('a growing bed: its crop, the time still to go in real seconds, how far it has come', () => {
    const grow = cropById('lettuce').growSeconds
    sow(0, 'lettuce', grow / 4)
    const [mark] = bedMarks(at(0))
    expect(mark).toMatchObject({ i: 0, crop: 'lettuce', stage: 'growing', name: 'Lettuce', share: 0.25, d: 0 })
    expect(mark.left).toBeCloseTo((grow * 3) / 4, 9)
    expect(mark.words).toBe(clock((grow * 3) / 4))
  })

  it('on the harvest festival (crops twice as fast) the time shown is half', () => {
    const grow = cropById('carrot').growSeconds
    sow(0, 'carrot', 0)
    const plain = bedMarks(at(0))[0].left
    setEventClock(new Date(2026, 10, 18, 10).getTime())
    expect(bedMarks(at(0))[0].left).toBeCloseTo(plain / 2, 9)
    expect(plain).toBeCloseTo(grow, 9)
  })

  it('ripe: Ready!, the ring whole; dry: Water me, the time it will still take once watered', () => {
    sow(0, 'lettuce', cropById('lettuce').growSeconds)
    sow(1, 'carrot', 5, 0)
    farm.sprinkler = false
    const marks = bedMarks(at(0))
    expect(marks.find((c) => c.i === 0)).toMatchObject({ stage: 'ripe', words: 'Ready!', left: 0, share: 1 })
    expect(marks.find((c) => c.i === 1)).toMatchObject({ stage: 'thirsty', words: 'Water me' })
    expect(marks.find((c) => c.i === 1)!.left).toBeCloseTo(cropById('carrot').growSeconds - 5, 9)
  })

  it('growing, only within MARK_NEAR of you; ripe or dry, across the garden and gone past it; the nearest first', () => {
    for (const k of Object.keys(farm.expansions)) farm.expansions[k as keyof typeof farm.expansions] = true
    BEDS.forEach((_, i) => sow(i))
    const from = at(0)
    const marks = bedMarks(from)
    // (a bed on a field not bought yet grows nothing: no mark)
    const near = BEDS.map((_, i) => i).filter((i) => markOf(i, from) && Math.hypot(bedSpot(i).x - from.x, bedSpot(i).z - from.z) <= MARK_NEAR)
    expect(marks.map((m) => m.i).sort((a, b) => a - b)).toEqual(near)
    expect(marks[0].i).toBe(0)
    for (let k = 1; k < marks.length; k++) expect(marks[k].d).toBeGreaterThanOrEqual(marks[k - 1].d)
    // off from every bed: none that only grows, but the one that is ripe and the one that is dry
    const off = Math.max(MARK_NEAR, ...BEDS.map((_, i) => bedSpot(i).x - from.x)) + 0.5
    const far = { x: from.x + off + MARK_NEAR, z: from.z }
    expect(bedMarks(far)).toEqual([])
    farm.sprinkler = false
    sow(2, 'lettuce', cropById('lettuce').growSeconds)
    sow(3, 'lettuce', 5, 0)
    expect(
      bedMarks(far)
        .map((m) => m.i)
        .sort((a, b) => a - b),
    ).toEqual([2, 3])
    // and past the garden, shrunk to nothing before it goes, none
    expect(bedMarks({ x: from.x + 500, z: from.z })).toEqual([])
    expect(farShare(MARK_FAR.whole)).toBe(1)
    expect(farShare((MARK_FAR.whole + MARK_FAR.gone) / 2)).toBeCloseTo(0.5)
    expect(farShare(MARK_FAR.gone)).toBe(0)
  })
})

describe('where a mark floats', () => {
  beforeAll(async () => {
    await loadSolids()
  })

  it('over its plants at every age, by little: the words fit between, and it is never far off its bed', () => {
    const parts = cropParts(0.1)
    for (const { id } of CROPS)
      for (const g of [0.05, 0.25, 0.5, 0.75, 1]) {
        const tops = [0.05, 0.3, 0.6, 0.9].map((seed) => Math.max(...posedPieces(parts, (p) => GROWERS[id](p, 0, 0, 0, g, seed)).map((q) => q.max[1])))
        const top = Math.max(...tops)
        expect(plantTop(id, g), `${id} at ${g}`).toBeGreaterThanOrEqual(top - 0.02)
        if (g === 1) expect(plantTop(id, 1), id).toBeLessThan(top + 0.06)
      }
  })

  it('as it grows its mark only rises, the bottom of its ring over the plants', () => {
    for (const { id } of CROPS) {
      expect(markHeight(id, 1)).toBeGreaterThanOrEqual(markHeight(id, 0.2))
      expect(markHeight(id, 0.5) - MARK.ring / 2).toBeGreaterThan(BED.h + plantTop(id, 0.5) + 0.2)
    }
  })
})

describe('over a tall crop', () => {
  it('the mark comes down to your eyes as you walk up to it, and stands over the plants from further off', () => {
    const top = Math.max(...CROPS.map((c) => markHeight(c.id, 1)))
    expect(ceiling(1.6, 0.9)).toBeLessThan(1.6)
    expect(ceiling(1.6, MARK_NEAR)).toBeGreaterThan(top)
    for (let d = 0; d < 8; d += 0.5) expect(ceiling(1.6, d + 0.5)).toBeGreaterThanOrEqual(ceiling(1.6, d))
  })
})

describe('the words of the marks on the screen', () => {
  const box = (x: number, y: number, w = 60, h = 60): ScreenBox => ({ x, y, w, h })
  const mark = (x: number, y: number) => ({ body: box(x, y), words: box(x, y + 45, 70, 20) })

  it('are never too small to read nor bigger than a title, and grow with the interface', () => {
    for (const perM of [10, 60, 90, 150, 400]) {
      expect(wordsPx(perM)).toBeGreaterThanOrEqual(13)
      expect(wordsPx(perM)).toBeLessThanOrEqual(WORDS_PX.most)
    }
    expect(wordsPx(150)).toBeCloseTo(16.5, 9)
    expect(wordsPx(60, 1.3)).toBeCloseTo(WORDS_PX.least * 1.3, 9)
  })

  it('apart, all are written; one behind another leaves its words out, the nearest keeps its own', () => {
    expect(roomForWords([mark(100, 300), mark(300, 300)])).toEqual([true, true])
    expect(roomForWords([mark(200, 300), mark(205, 270)])).toEqual([true, false])
    // over the nearer mark itself, not only over its words
    expect(roomForWords([mark(200, 300), mark(200, 250)])).toEqual([true, false])
    // the words left out take no room from the next
    expect(roomForWords([mark(200, 300), mark(205, 270), mark(285, 285)])).toEqual([true, false, true])
    expect(roomForWords([])).toEqual([])
  })

  it('never in the band the dashboard stands in, and none where a mark has none', () => {
    expect(roomForWords([mark(200, 100)], 3, 150)).toEqual([false])
    expect(roomForWords([mark(200, 120)], 3, 150)).toEqual([true])
    expect(roomForWords([{ body: box(200, 300), words: null }, mark(200, 180)])).toEqual([false, true])
  })
})
