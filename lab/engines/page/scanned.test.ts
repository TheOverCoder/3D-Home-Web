import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { list } from '../base/scan.mjs'
import { ENGINES } from './scanned'

it('every engine there is in the folders is on the page (node lab/engines/base/scan.mjs writes the list)', () => {
  expect(readFileSync(`${import.meta.dirname}/scanned.ts`, 'utf8')).toBe(list())
  expect(new Set(ENGINES.map((e) => e.id)).size).toBe(ENGINES.length)
  // each of its rows can be drawn: it has a name, a group to stand in, and a place of its own
  for (const e of ENGINES) {
    expect(new Set(e.rows.map((r) => r.key)).size, e.id).toBe(e.rows.length)
    for (const r of e.rows) expect([r.label && r.group && r.key, e.id, r.key]).toEqual([expect.stringMatching(/./), e.id, r.key])
  }
})
