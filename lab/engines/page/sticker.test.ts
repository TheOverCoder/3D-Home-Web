import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import sheet from '../../emoji/sheet.json'
import told from '../../emoji/words.json'
import { PARTS } from '../../people/engine/parts'
import { LAWS } from '../../physics/switch'
import { placeOf } from './sticker'

it('every sticker stands beside a word the engines really have, and each has its own place in the sheet', () => {
  const names = new Map(PARTS.map((c) => [c.id, c.name]))
  for (const l of LAWS) names.set(`law-${l}`, (JSON.parse(readFileSync(`lab/physics/laws/${l}/law.json`, 'utf8')) as { name: string }).name)
  const words = Object.entries(told)
  // (made anew after the last drawing: `node lab/emoji/make.mjs`)
  expect(Object.keys(sheet.of).sort()).toEqual(words.map(([id]) => id).sort())
  for (const [id, word] of words) {
    expect(existsSync(`lab/emoji/svg/${id}.svg`), id).toBe(true)
    expect(names.get(id), id).toBe(word)
  }
  expect(new Set(words.map(([, w]) => String(placeOf(w)))).size).toBe(words.length)
  expect(placeOf('מילה בלי ציור')).toBeNull()
})
