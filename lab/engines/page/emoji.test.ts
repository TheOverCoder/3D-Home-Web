import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { folder } from '../../emoji/folder.mjs'
import { artOf, fitOf, lookKey, roomRound, SETTINGS, settled, USUAL } from '../../emoji/kit.mjs'
import sheet from '../../emoji/sheet.json'

it('every setting is as usual until a hand changes it, and what is no setting is never taken', () => {
  expect(new Set(SETTINGS.map((s) => s.id)).size).toBe(SETTINGS.length)
  expect(settled(undefined)).toEqual(USUAL)
  // (each row's own usual is one it would take)
  expect(settled(USUAL)).toEqual(USUAL)
  expect(settled({ white: 99, outline: 'thick', whiteColor: 'red;}', glow: NaN, show: 'no', mood: 'all', law: 7, other: 1 })).toEqual({ ...USUAL, white: 10 })
  expect(settled({ white: 2, whiteColor: '#FFE9F0', show: false, mood: 'soft', law: 'x'.repeat(999) })).toEqual({ ...USUAL, white: 2, whiteColor: '#ffe9f0', show: false, mood: 'soft', law: 'x'.repeat(600) }) // prettier-ignore
})

it('a drawing of any size and place is as large as the frame leaves room for, and nothing of the frame is cut', () => {
  const boxes = [
    { x: 0, y: 0, w: 128, h: 128 },
    { x: 50, y: 90, w: 9, h: 4 },
    { x: -20, y: 30, w: 160, h: 20 },
  ]
  const styles = [{}, { white: 10, outline: 4, rim: 3 }, { glow: 1, glowSize: 10 }, { shadow: 1, shadowFar: 8, shadowBlur: 8, white: 6 }, { back: 'circle' }]
  for (const more of styles)
    for (const box of boxes) {
      const style = settled(more)
      const { side, top, bottom } = roomRound(style)
      const { k, x, y } = fitOf(box, style)
      const [left, right, up, down] = [box.x * k + x, (box.x + box.w) * k + x, box.y * k + y, (box.y + box.h) * k + y]
      expect(left).toBeGreaterThanOrEqual(side - 0.01)
      expect(right).toBeLessThanOrEqual(128 - side + 0.01)
      expect(up).toBeGreaterThanOrEqual(top - 0.01)
      expect(down).toBeLessThanOrEqual(128 - bottom + 0.01)
      // (one of its sides fills the room)
      if (style.back === 'none') expect(Math.max((right - left) / (128 - 2 * side), (down - up) / (128 - top - bottom))).toBeCloseTo(1, 2)
    }
})

it('every colour setting offers ten, and its usual one is among them', () => {
  for (const s of SETTINGS) if (s.kind === 'colour') expect([s.id, new Set(s.from).size, s.from.includes(s.usual)]).toEqual([s.id, 10, true])
})

it('what the page does or the maker is told is no reason to paint again', () => {
  expect(lookKey(settled({ show: false, size: 20, law: 'no orange' }))).toBe(lookKey(USUAL))
  expect(lookKey(settled({ shadow: 0.9 }))).not.toBe(lookKey(USUAL))
  expect(lookKey(settled({ shadow: 0.9 }), ['art'])).toBe(lookKey(USUAL, ['art']))
})

it('the sheet is made of what is in the folder, by the settings that are kept there', () => {
  const { ids, nameless, drawings, style } = folder()
  expect(nameless).toEqual([])
  expect(sheet.style).toEqual(style)
  expect(Object.keys(sheet.of)).toEqual(ids)
  for (const id of ids) {
    const { art } = artOf(drawings[id], style, 128, { x: 0, y: 0, w: 128, h: 128 })
    // (every light a drawing asks for is one the kit has, or its own)
    for (const [, name] of art.matchAll(/url\(#([\w-]+)\)/g)) expect(art, `${id}: ${name}`).toContain(`id="${name}"`)
    expect(art, id).not.toMatch(/<(script|image|foreignObject)|href="http/)
  }
})

it('no number of the look is written anywhere but in the settings', () => {
  expect(readFileSync('lab/emoji/make.mjs', 'utf8')).not.toMatch(/outlineColor|whiteColor|shadowBlur/)
})
