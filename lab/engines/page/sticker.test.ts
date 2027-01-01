import { existsSync, globSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { SETTINGS } from '../../emoji/kit.mjs'
import sheet from '../../emoji/sheet.json'
import words from '../../emoji/words.json'
import { FEATURE_NAMES } from '../../people/engine/faceFields'
import { PARTS } from '../../people/engine/parts'
import { LAWS } from '../../physics/switch'
import { ENGINES } from './scanned'
import { placeOf } from './sticker'

/** a picture, and every word it stands over */
const told = Object.entries(words as Record<string, string | string[]>).map(([id, w]) => [id, [w].flat()] as const)

it('every sticker stands beside a word the engines really have, and each has its own place in the sheet', () => {
  const names = new Map(PARTS.map((c) => [c.id, c.name]))
  for (const l of LAWS) names.set(`law-${l}`, (JSON.parse(readFileSync(`lab/physics/laws/${l}/law.json`, 'utf8')) as { name: string }).name)
  const code = globSync(['lab/engines/**/*.ts', 'lab/people/**/*.ts', 'lab/emoji/kit.mjs'])
    .filter((f) => !f.endsWith('.test.ts'))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n')
  // (made anew after the last drawing: `node lab/emoji/make.mjs`)
  expect(Object.keys(sheet.of).sort()).toEqual(told.map(([id]) => id).sort())
  for (const [id, l] of told) {
    expect(existsSync(`lab/emoji/svg/${id}.svg`), id).toBe(true)
    // (a piece of a person and a law go by their own name; any other word is one the page says)
    if (names.get(id) !== l[0]) expect(id).not.toMatch(/^law-/)
    if (names.get(id) !== l[0]) expect(l.filter((w) => code.includes(`'${w}'`) || code.includes(`${w}:`) || code.includes(`'${w}: `)).length, `${id}: ${l.join()}`).toBeGreaterThan(0)
  }
  const all = told.flatMap(([, l]) => l)
  expect(new Set(all).size).toBe(all.length)
  expect(new Set(all.map((w) => String(placeOf(w)))).size).toBe(told.length)
  expect(placeOf('מילה בלי ציור')).toBeNull()
})
it('every part of a menu has its sticker: of each engine, of the person, of the face, of the settings', () => {
  const person = readFileSync('lab/people/creator/app.ts', 'utf8').match(/const TABS[^=]*= \[([^]*?)\n\]/)![1]
  const parts = [
    ...ENGINES.flatMap((e) => [e.title, ...e.rows.map((r) => r.group)]),
    ...[...person.matchAll(/, '(.+?)'\]/g)].map((m) => m[1]),
    ...FEATURE_NAMES.map(([t]) => t),
    ...SETTINGS.map((s) => s.group),
    'לשמור',
  ]
  expect([...new Set(parts)].filter((w) => !placeOf(w))).toEqual([])
})
