import { afterEach, describe, expect, it } from 'vitest'
import { useHome } from '../../store'
import { groundBounds } from '../world'
import { legTo } from './walker'

describe('a walk to something past the ground there is', () => {
  afterEach(() => useHome.setState({ map: 'farm' }))

  it('goes in legs in the wilds, each ending on the ground, towards the thing', () => {
    useHome.setState({ map: 'wilds' })
    const b = groundBounds()
    const from = { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 }
    const far = { x: b.maxX + 300, z: from.z }
    const leg = legTo(far, from)!
    expect(leg.x).toBeGreaterThan(from.x + 10)
    expect(leg.x).toBeLessThan(b.maxX)
    expect(leg.z).toBeCloseTo(from.z, 6)
    // what lies on it is walked to as anywhere
    expect(legTo({ x: from.x + 5, z: from.z }, from)).toBeNull()
  })

  it('never on the farm: what is off its land has no way', () => {
    useHome.setState({ map: 'farm' })
    expect(legTo({ x: 4000, z: 0 }, { x: 0, z: 0 })).toBeNull()
  })
})
