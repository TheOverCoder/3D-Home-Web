import { test } from './helpers'
import { measurePart } from './39-panels'

// 39, everything read and pressed on a phone (39-panels.ts says how): the second third of its places (./39-places.ts, placesOf).
test.describe('panels on a phone', { tag: '@boot' }, () => {
  test('part b of the panels, the top and the modes: read and pressed on a phone, upright and sideways (today’s problems are listed debts)', async ({ browser }) => {
    test.setTimeout(1_200_000)
    await measurePart(browser, 'b')
  })
})
