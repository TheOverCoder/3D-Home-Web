import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { folder } from '../../emoji/folder.mjs'
import { artOf, lookKey, roomFor, SETTINGS, settled, USUAL } from '../../emoji/kit.mjs'
import sheet from '../../emoji/sheet.json'

it('every setting is as usual until a hand changes it, and what is no setting is never taken', () => {
  expect(new Set(SETTINGS.map((s) => s.id)).size).toBe(SETTINGS.length)
  expect(settled(undefined)).toEqual(USUAL)
  // (each row's own usual is one it would take)
  expect(settled(USUAL)).toEqual(USUAL)
  expect(settled({ white: 99, outline: 'thick', whiteColor: 'red;}', glow: NaN, show: 'no', detail: 'all', law: 7, other: 1 })).toEqual({ ...USUAL, white: 10 })
  expect(settled({ white: 2, whiteColor: '#FFE9F0', show: false, detail: 'few', law: 'x'.repeat(999) })).toEqual({ ...USUAL, white: 2, whiteColor: '#ffe9f0', show: false, detail: 'few', law: 'x'.repeat(600) }) // prettier-ignore
})

it('a wider edge or glow makes the drawing smaller, so nothing is cut at the side of its square', () => {
  expect(roomFor(USUAL)).toBeCloseTo(0.95)
  for (const more of [
    { white: 10, outline: 4 },
    { glow: 1, glowSize: 10 },
    { shadowFar: 8, shadowBlur: 8 },
  ]) {
    const room = roomFor(settled(more))
    expect(room).toBeLessThan(0.95)
    expect(room).toBeGreaterThanOrEqual(0.6)
  }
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
    const { art } = artOf(drawings[id], style, 128)
    // (every light a drawing asks for is one the kit has, or its own)
    for (const [, name] of art.matchAll(/url\(#([\w-]+)\)/g)) expect(art, `${id}: ${name}`).toContain(`id="${name}"`)
    expect(art, id).not.toMatch(/<(script|image|foreignObject)|href="http/)
  }
})

it('no number of the look is written anywhere but in the settings', () => {
  expect(readFileSync('lab/emoji/make.mjs', 'utf8')).not.toMatch(/outlineColor|whiteColor|shadowBlur/)
})
