// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clock } from '../lib/time'
import { bedCards, CARD_MOST, CARD_NEAR, cardOf } from './bedCards'
import { BEDS, cropById } from './data'
import { bedSpot, farm, freezeDay, resetFarm, setEventClock, unlockAll } from './state'

// The cards over the beds near you (./bedCards.ts): only beds with something in them, within CARD_NEAR, the nearest
// first and CARD_MOST at most; each with its crop, the real seconds still to go (the harvest festival halves them), how
// far it has grown, and its words: the time, *Ready!* once ripe, *Water me* while dry.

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

describe('the cards over the beds near you', () => {
  it('none over an empty farm, nor over a bed with nothing in it', () => {
    expect(bedCards(at(0))).toEqual([])
    expect(cardOf(0, at(0))).toBeNull()
  })

  it('a growing bed: its crop, the time still to go in real seconds, how far it has come', () => {
    const grow = cropById('lettuce').growSeconds
    sow(0, 'lettuce', grow / 4)
    const [card] = bedCards(at(0))
    expect(card).toMatchObject({ i: 0, crop: 'lettuce', stage: 'growing', name: 'Lettuce', share: 0.25, d: 0 })
    expect(card.left).toBeCloseTo((grow * 3) / 4, 9)
    expect(card.words).toBe(clock((grow * 3) / 4))
  })

  it('on the harvest festival (crops twice as fast) the time shown is half', () => {
    const grow = cropById('carrot').growSeconds
    sow(0, 'carrot', 0)
    const plain = bedCards(at(0))[0].left
    setEventClock(new Date(2026, 10, 18, 10).getTime())
    expect(bedCards(at(0))[0].left).toBeCloseTo(plain / 2, 9)
    expect(plain).toBeCloseTo(grow, 9)
  })

  it('ripe: Ready!, the ring whole; dry: Water me, the time it will still take once watered', () => {
    sow(0, 'lettuce', cropById('lettuce').growSeconds)
    sow(1, 'carrot', 5, 0)
    farm.sprinkler = false
    const cards = bedCards(at(0))
    expect(cards.find((c) => c.i === 0)).toMatchObject({ stage: 'ripe', words: 'Ready!', left: 0, share: 1 })
    expect(cards.find((c) => c.i === 1)).toMatchObject({ stage: 'thirsty', words: 'Water me' })
    expect(cards.find((c) => c.i === 1)!.left).toBeCloseTo(cropById('carrot').growSeconds - 5, 9)
  })

  it('only within CARD_NEAR of you, the nearest first, at most CARD_MOST', () => {
    for (const k of Object.keys(farm.expansions)) farm.expansions[k as keyof typeof farm.expansions] = true
    BEDS.forEach((_, i) => sow(i))
    const from = at(0)
    const cards = bedCards(from)
    // (a bed on a field not bought yet grows nothing: no card)
    const near = BEDS.map((_, i) => i).filter((i) => cardOf(i, from) && Math.hypot(bedSpot(i).x - from.x, bedSpot(i).z - from.z) <= CARD_NEAR)
    // (more beds near than cards: the most is kept)
    expect(near.length).toBeGreaterThan(CARD_MOST)
    expect(cards.length).toBe(Math.min(CARD_MOST, near.length))
    expect(cards[0].i).toBe(0)
    for (let k = 1; k < cards.length; k++) expect(cards[k].d).toBeGreaterThanOrEqual(cards[k - 1].d)
    for (const c of cards) expect(c.d).toBeLessThanOrEqual(CARD_NEAR)
    // far from every bed: none
    expect(bedCards({ x: from.x + 500, z: from.z })).toEqual([])
  })
})
