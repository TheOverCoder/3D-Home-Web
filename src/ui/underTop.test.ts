import { describe, expect, it } from 'vitest'
import { underTop, type Rect } from './underTop'

// A label over a place on the ground, clear of the top of the screen (src/ui/underTop.ts): a label 120 × 48.

const down = (x: number, y: number, clear: Rect[] = []) => underTop(x, y, 60, 24, clear)

describe('a label clear of the top of the screen', () => {
  it('stays over its place, down from the edge where it would be cut, and leaves with it', () => {
    expect([down(200, 400), down(200, 4), down(200, -10), down(200, -200)]).toEqual([400, 30, 30, -200])
  })

  it('goes under what lies at the top, one box after another, and only where it would lie under it', () => {
    const coins = { left: 0, top: 0, right: 170, bottom: 60 }
    const barn = { left: 0, top: 70, right: 50, bottom: 190 }
    expect(down(66, 40, [barn, coins])).toBe(220)
    expect(down(200, 130, [barn, coins])).toBe(130)
    expect(down(66, 400, [barn, coins])).toBe(400)
  })
})
