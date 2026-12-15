// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { ESTATE } from '../farm/data'
import { resetPrices, setPrice } from '../farm/priceBook'
import { EVENTS, eventStart, resetEvents, setEvent } from '../farm/week'
import { deskDoc, keepDesk, openDesk, putDoc } from './desk'
import { emptyDoc, load, readDoc } from './source'

// The admin dashboard's desk (./desk.ts): the settings document and the game's tables in step while the page is open.

const estate = ESTATE.price

afterEach(() => {
  resetPrices()
  resetEvents()
  localStorage.clear()
})

describe("the admin dashboard's desk", () => {
  it("the document is what the tables differ by from the game, and is kept as this device's", () => {
    expect(deskDoc()).toEqual(emptyDoc())
    setPrice('house:estate', estate + 100)
    setEvent('harvest', { times: 3 })
    expect(deskDoc()).toEqual({ v: 1, prices: { 'house:estate': estate + 100 }, events: { harvest: { times: 3 } } })
    keepDesk()
    expect(load()).toEqual(deskDoc())
    // all back: nothing kept
    resetPrices()
    resetEvents()
    keepDesk()
    expect(localStorage.length).toBe(0)
  })

  it("a document is put into the tables whole: what it does not name is the game's own again, what it knows not is passed over", () => {
    setPrice('machines:mill', 1)
    setEvent('market', { off: true })
    const kept = putDoc(readDoc({ prices: { 'house:estate': estate + 7, 'goods:no-such-good': 5 }, events: { rush: { from: 18 }, parade: { off: true } } }))
    expect(kept).toEqual({ v: 1, prices: { 'house:estate': estate + 7 }, events: { rush: { from: 18, to: 24 } } })
    expect(ESTATE.price).toBe(estate + 7)
    expect(EVENTS.market).toEqual(eventStart('market'))
    expect(EVENTS.rush.from).toBe(18)
    expect(deskDoc()).toEqual(kept)
    // the empty one: everything as the game has it
    expect(putDoc(emptyDoc())).toEqual(emptyDoc())
    expect(ESTATE.price).toBe(estate)
    expect(EVENTS.rush).toEqual(eventStart('rush'))
  })

  it('opens on what this device kept', () => {
    setPrice('house:estate', estate + 5)
    setEvent('gifts', { off: true })
    keepDesk()
    resetPrices()
    resetEvents()
    expect(openDesk()).toEqual({ v: 1, prices: { 'house:estate': estate + 5 }, events: { gifts: { off: true } } })
    expect(ESTATE.price).toBe(estate + 5)
    expect(EVENTS.gifts.off).toBe(true)
  })
})
