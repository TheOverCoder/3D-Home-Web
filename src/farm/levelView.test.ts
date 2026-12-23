import { describe, expect, it } from 'vitest'
import { giftsFor } from './gifts'
import { levelView } from './levelView'
import { opensAt } from './unlocks'
import { xpAt } from './xp'

// The level card's view (./levelView.ts): the savings line (src/farm/economy.ts, nextSaving) rides along when the farm
// gives it, and is left out when it gives none (every big thing bought, or the lab's card without one).

describe("the level card's savings line", () => {
  it('carries the next big thing saved for, as given', () => {
    const saving = { id: 'market', name: 'Shop', art: 'convenience-store' as const, have: 640, of: 1500 }
    expect(levelView(500, 1, undefined, { saving }).saving).toEqual(saving)
  })

  it('has none when none is given', () => {
    expect(levelView(500, 1).saving).toBeUndefined()
    expect(levelView(500, 1, undefined, { saving: null }).saving).toBeUndefined()
  })
})

describe('what the levels reached since the card was last open opened', () => {
  const gifts = (seen: number) => ({ ...giftsFor(xpAt(5)), seen })

  it('every level’s since then, the newest first; told once', () => {
    expect(levelView(xpAt(5), 5, gifts(3), { opensOn: opensAt }).opened).toEqual([...opensAt(5), ...opensAt(4)])
    expect(levelView(xpAt(5), 5, gifts(5), { opensOn: opensAt }).opened).toEqual([])
  })

  it('none while everything is open, nor on a card that asks for none', () => {
    expect(levelView(xpAt(5), 5, gifts(1), { opensOn: () => [] }).opened).toEqual([])
    expect(levelView(xpAt(5), 5, gifts(1)).opened).toEqual([])
  })
})
