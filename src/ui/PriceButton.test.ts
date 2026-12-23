// @vitest-environment happy-dom
import { act, createElement as h } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PriceButton, TOLD_MS, refusal } from './PriceButton'

// A price that cannot be paid answers a tap (./PriceButton.tsx): it says how many more coins it takes, or what else
// stands in the way, calls nothing, and comes back to its price; drawn with React itself, as the game is.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let el: HTMLElement
const bought = vi.fn()
const draw = (props: Partial<Parameters<typeof PriceButton>[0]>) => act(() => root.render(h(PriceButton, { price: 120, coins: 85, name: 'Buy a hen, for 120 coins', onPress: bought, ...props })))
const button = () => el.querySelector('button')!
const tap = () => act(() => button().click())
const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
const status = () => el.querySelector('[role="status"]')

beforeEach(() => {
  vi.useFakeTimers()
  bought.mockClear()
  el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
})
afterEach(() => {
  act(() => root.unmount())
  el.remove()
  vi.useRealTimers()
})

describe('a price button', () => {
  it('with the coins for it: pressed, it buys; no mark, no status', () => {
    draw({ coins: 120 })
    expect(button().getAttribute('aria-disabled')).toBeNull()
    expect(button().getAttribute('aria-label')).toBe('Buy a hen, for 120 coins')
    expect(el.querySelector('.coin-short')).toBeNull()
    expect(status()).toBeNull()
    tap()
    expect(bought).toHaveBeenCalledTimes(1)
  })

  it('short: the price stays, marked by more than its colour; a tap buys nothing and says how many more, for a while', () => {
    draw({})
    expect(button().disabled).toBe(false)
    expect(button().getAttribute('aria-disabled')).toBe('true')
    expect(button().getAttribute('aria-label')).toBe('Buy a hen, for 120 coins: needs 35 more in coins')
    expect(button().textContent).toBe('120')
    expect(el.querySelector('svg.coin-short')).not.toBeNull()
    expect(status()!.textContent).toBe('')
    tap()
    expect(bought).not.toHaveBeenCalled()
    expect(el.querySelector('.price-says')!.textContent).toBe('35 more')
    expect(status()!.textContent).toBe('needs 35 more in coins')
    // tapped again, it stays its whole time from there
    pass(TOLD_MS - 100)
    tap()
    pass(TOLD_MS - 100)
    expect(el.querySelector('.price-says')).not.toBeNull()
    pass(200)
    expect(el.querySelector('.price-says')).toBeNull()
  })

  it('the coins come in while it speaks: it is a price again at once, and buys', () => {
    draw({})
    tap()
    draw({ coins: 500 })
    expect(el.querySelector('.price-says')).toBeNull()
    tap()
    expect(bought).toHaveBeenCalledTimes(1)
  })

  it('another reason comes before the coins, on two lines, and is said the same way', () => {
    draw({ coins: 9999, why: 'Back in the morning' })
    expect(el.querySelector('.coin-short')).toBeNull()
    expect(button().getAttribute('aria-label')).toBe('Buy a hen, for 120 coins: back in the morning')
    tap()
    expect(bought).not.toHaveBeenCalled()
    expect(el.querySelector('.price-says')!.textContent).toBe('Back in the morning')
    expect(button().hasAttribute('data-two-lines')).toBe(true)
  })

  it('while its panel has just opened, a press neither buys nor refuses; a tile puts the price among its own things', () => {
    draw({ coins: 120, armed: false })
    expect(button().className).toContain('arming')
    tap()
    expect(bought).not.toHaveBeenCalled()
    expect(el.querySelector('.price-says')).toBeNull()
    draw({ unit: '/bed', children: (price) => h('b', null, 'Lettuces ', price) })
    expect(button().querySelector('b')!.textContent).toBe('Lettuces 120/bed')
  })

  it('refusal: the reason, else how many more, else nothing', () => {
    expect([refusal(2000, 500), refusal(5, 5), refusal(5, 0, 'Not yet')]).toEqual(['1,500 more', null, 'Not yet'])
  })
})
