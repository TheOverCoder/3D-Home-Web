// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { farm } from '../farm/state'
import { useHome } from '../store'
import { cardTurn, newVisit, registerCard } from './cardQueue'
import { useWalk } from '../lib/route/walking'
import { cardMayOpen, gameFree } from './useGameFree'

// What comes by itself waits while you drive (src/drive): a card that opened in the middle of a run took the driver's
// hands off the wheel (src/scene/Player.tsx brakes under a panel) while the run's clock went on.

/** The day's gift come due, as its panel registers it: what the watcher would open now (as CardWatcher asks, each beat). */
function turn(): string | null {
  const off = registerCard('daily', {
    due: () => true,
    open: () => useHome.getState().openPanel({ kind: 'daily' }),
    showing: () => useHome.getState().panel?.kind === 'daily',
  })
  newVisit()
  const opened = gameFree({ toast: true }) ? cardTurn(true) : null
  off()
  return opened
}

afterEach(() => useHome.setState({ panel: null, map: 'farm' }))

describe('a walk to a mark', () => {
  it('no card opens by itself while one runs (a panel would stop it): it comes once the walk is over', () => {
    useHome.setState({ phase: 'playing', map: 'farm', mapReady: true, curtain: false, panel: null, toast: null })
    expect(cardMayOpen()).toBe(true)
    useWalk.setState({ id: 'farm-coop' })
    expect(cardMayOpen()).toBe(false)
    useWalk.setState({ id: null })
    expect(cardMayOpen()).toBe(true)
  })
})

describe('nothing over the game', () => {
  it('on the farm, playing with nothing open: free, and a card that is due opens', () => {
    useHome.setState({ phase: 'playing', map: 'farm', mapReady: true, curtain: false, panel: null, toast: null })
    expect(gameFree()).toBe(true)
    expect(turn()).toBe('daily')
  })

  it('on the track: never free, so no card opens over a run', () => {
    useHome.setState({ phase: 'playing', map: 'track', mapReady: true, curtain: false, panel: null, toast: null })
    expect(gameFree()).toBe(false)
    expect(turn()).toBeNull()
    expect(useHome.getState().panel).toBeNull()
  })

  it('behind the old gates: free, but in the middle of a challenge of the desert', () => {
    useHome.setState({ phase: 'playing', map: 'wilds', mapReady: true, curtain: false, panel: null, toast: null })
    farm.wilds.desert.run = { kind: 'train', seed: 1, found: [0], left: 90 }
    expect(gameFree()).toBe(false)
    expect(turn()).toBeNull()
    farm.wilds.desert.run = null
    expect(gameFree()).toBe(true)
  })
})
