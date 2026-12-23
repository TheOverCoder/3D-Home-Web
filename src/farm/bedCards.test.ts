// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clock } from '../lib/time'
import { bedCards, CARD_FACE, CARD_MOST, CARD_NEAR, cardOf, cardScale, liftApart, SCREEN_SHARE, type ScreenBox } from './bedCards'
import { BEDS, cropById, CROPS } from './data'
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

// Where the cards stand on the screen (./BedCards.tsx puts them there): each as tall as a share of the screen's short
// side wherever the camera is, and none over another: a card behind a nearer one is raised over it, and one that would
// be raised into the dashboard's band is not shown.
describe('the cards on the screen', () => {
  const box = (x: number, y: number, w = 120, h = 60): ScreenBox => ({ x, y, w, h })
  const overlap = (a: ScreenBox, b: ScreenBox, gap: number) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap

  it('a card is drawn the same height on the screen near and far, within 0.3 to 2.4 times its own size', () => {
    const tall = 0.48
    // (pixels a metre at the card: many up close, few far off)
    for (const perM of [60, 150, 300]) expect(cardScale(tall, perM, 390, 0.14) * tall * perM).toBeCloseTo(0.14 * 390, 9)
    // at its own size where a metre is just that many pixels
    expect(cardScale(tall, (0.14 * 390) / tall, 390, 0.14)).toBeCloseTo(1, 9)
    // under your nose it stops shrinking, and far off it stops growing
    expect(cardScale(tall, 5000, 390, 0.14)).toBe(0.3)
    expect(cardScale(tall, 10, 390, 0.14)).toBe(2.4)
    // a bigger screen, a bigger card
    expect(cardScale(tall, 300, 800, 0.14)).toBeGreaterThan(cardScale(tall, 300, 390, 0.14))
  })

  it('its words are read on the smallest phone: never under 13 px at 360 wide, and every crop’s name fits its line', () => {
    const px = (SCREEN_SHARE * 360) / CARD_FACE.h
    expect(CARD_FACE.least * px).toBeGreaterThanOrEqual(13)
    expect(CARD_FACE.left + CARD_FACE.room).toBeLessThan(CARD_FACE.w)
    // (Fredoka at 600 takes at most 0.52 of its size a letter on these names, Nunito at 900 at most 0.6: "Water me")
    for (const c of CROPS) {
      sow(0, c.id as 'lettuce')
      expect(cardOf(0, at(0))!.name.length * 0.52 * CARD_FACE.least, c.id).toBeLessThanOrEqual(CARD_FACE.room)
    }
    for (const words of ['Water me', 'Ready!', '23:59:59']) expect(words.length * 0.6 * CARD_FACE.least, words).toBeLessThanOrEqual(CARD_FACE.room)
  })

  it('cards apart on the screen stay where they are', () => {
    expect(liftApart([box(100, 300), box(300, 300), box(100, 100)])).toEqual([0, 0, 0])
    expect(liftApart([])).toEqual([])
  })

  it('a card behind a nearer one is raised just clear of it; the nearest keeps its place', () => {
    const lifts = liftApart([box(200, 300), box(210, 290)], 6)
    expect(lifts[0]).toBe(0)
    // its middle goes from 290 to 300 - 60 - 6
    expect(lifts[1]).toBe(290 - (300 - 60 - 6))
  })

  it('a row of beds behind each other: every card raised over the ones before it, none over another', () => {
    const boxes = [box(200, 400), box(205, 395), box(195, 390), box(210, 385), box(200, 380)]
    const lifts = liftApart(boxes, 6)
    const placed = boxes.map((b, k) => ({ ...b, y: b.y - lifts[k]! }))
    for (let a = 0; a < placed.length; a++) for (let b = a + 1; b < placed.length; b++) expect(overlap(placed[a], placed[b], 6 - 1e-9), `${a} over ${b}`).toBe(false)
    // a stack: each further up than the one before
    for (let k = 1; k < placed.length; k++) expect(placed[k].y).toBeLessThan(placed[k - 1].y)
    for (const l of lifts) expect(l).toBeGreaterThanOrEqual(0)
  })

  it('one that would be raised into the band at the top has no place (null); the others keep theirs', () => {
    // the band ends at 150: the second card, raised over the first, would have its top at 164 - 30 = 134
    const lifts = liftApart([box(200, 230), box(200, 220), box(400, 230)], 6, 150)
    expect(lifts).toEqual([0, null, 0])
    // with room over it, it is raised
    expect(liftApart([box(200, 230), box(200, 220)], 6, 100)).toEqual([0, 220 - (230 - 60 - 6)])
    // a card that stands in the band by itself (the camera looks up at it) is not hidden: only a raise is refused
    expect(liftApart([box(200, 100)], 6, 150)).toEqual([0])
    // and the one after a hidden card is judged against the cards shown, not the hidden one
    expect(liftApart([box(200, 230), box(200, 220), box(200, 400)], 6, 150)).toEqual([0, null, 0])
  })
})
