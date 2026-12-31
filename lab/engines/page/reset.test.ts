import { expect, it } from 'vitest'
import { colour, head, range, toggle } from './field'
import { resetIn, resets } from './reset'

const percent = (v: number) => `${v}`

it('what a tab says it can make usual is one press, and it is off when all of it is usual', () => {
  const did: string[] = []
  const l = [head('א'), resets('הפנים', () => did.push('face')), resets('העור', () => did.push('skin'), true)]
  const r = resetIn(l)!
  expect(r).toMatchObject({ what: 'הפנים, העור', off: false })
  r.go()
  expect(did).toEqual(['face'])
  expect(resetIn([resets('העור', () => {}, true)])!.off).toBe(true)
})

it('where a tab says nothing, every control that knows its usual goes back to it, in one step to undo', () => {
  const did: unknown[] = []
  const r = resetIn(
    [
      range('א', 3, [0, 9], percent, (v, live) => did.push([v, live]), { usual: 1 }),
      range('ב', 2, [0, 9], percent, () => did.push('is usual'), { usual: 2 }),
      range('ג', 2, [0, 9], percent, () => did.push('has none')),
      colour('ד', '#ffffff', ['#000000'], (c, live) => did.push([c, live]), { usual: '#000000' }),
      toggle('ה', true, () => did.push('a switch')),
    ],
    'צל',
  )!
  expect(r).toMatchObject({ what: 'צל', off: false })
  r.go()
  expect(did).toEqual([
    [1, true],
    ['#000000', false],
  ])
  expect(resetIn([toggle('ה', true, () => {})])).toBeNull()
})
