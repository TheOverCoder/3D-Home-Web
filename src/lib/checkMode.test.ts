import { describe, expect, it } from 'vitest'
import { asksCheck, asksDebug, memoryStorage, setAside } from './checkMode'
import { onInPlay } from './quiet'

// The phone check's page (`?check`): a storage of its own, and quiet as a test's page is.

describe('the check’s page', () => {
  it('is asked for by `check` in the address, with or without a value', () => {
    expect(['?check', '?check=quick', '?fps&check&send=x'].map(asksCheck)).toEqual([true, true, true])
    expect(['', '?debug', '?checked', '?x=check'].map(asksCheck)).toEqual([false, false, false, false])
  })

  it('plays as a ?debug page does: hooks on, what runs by itself quiet', () => {
    expect(['?check', '?debug', '?debug&check'].map(asksDebug)).toEqual([true, true, true])
    expect(['', '?fps', '?tune'].map(asksDebug)).toEqual([false, false, false])
    expect(onInPlay('events', { test: false, search: '?check' })).toBe(false)
    expect(onInPlay('events', { test: false, search: '?check&events=on' })).toBe(true)
  })
})

describe('a storage of its own', () => {
  it('keeps what it is given, as text, in this page only', () => {
    const s = memoryStorage()
    expect(s.length).toBe(0)
    expect(s.getItem('a')).toBeNull()
    s.setItem('a', '1')
    s.setItem('b', 2 as unknown as string)
    expect([s.getItem('a'), s.getItem('b'), s.length, s.key(0), s.key(5)]).toEqual(['1', '2', 2, 'a', null])
    s.removeItem('a')
    expect(s.getItem('a')).toBeNull()
    s.clear()
    expect(s.length).toBe(0)
  })

  it('takes the place of the page’s own, which is left as it was', () => {
    const device = memoryStorage()
    device.setItem('farm', 'the player’s')
    const page = Object.create({ localStorage: device }) as { localStorage: Storage }
    expect(setAside(page)).toBe(true)
    expect(page.localStorage).not.toBe(device)
    page.localStorage.setItem('farm', 'the check’s')
    expect(page.localStorage.getItem('farm')).toBe('the check’s')
    expect(device.getItem('farm')).toBe('the player’s')
  })

  it('a page that will not let go of its own: refused, said so', () => {
    const page = Object.freeze({ localStorage: memoryStorage() })
    expect(setAside(page)).toBe(false)
  })
})
