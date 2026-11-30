import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { boardsToCheck, closure, fingerprints } from '../scripts/lab-graph.mjs'

// The design lab's fingerprints (scripts/lab-graph.mjs): the lab's checks look again only at a board whose fingerprint
// changed, so a board's fingerprint must reach every file it is built from — the game's own code a "today" draws
// included — and a board that changed, is new, or is named must be looked at.

const root = fileURLToPath(new URL('..', import.meta.url))

describe('which design boards the lab checks again', () => {
  it("a board's files reach the game's own code it draws, import by import", () => {
    const files = [...closure([join(root, 'lab/boards/loading-calendar/index.tsx')])].map((p) => p.slice(root.length))
    // its today draws the game's loading screen, which reads the bar's pace and the week's events
    expect(files).toContain('src/ui/Loading.tsx')
    expect(files).toContain('src/ui/Loading.css')
    expect(files).toContain('src/ui/loadPace.ts')
    expect(files).toContain('src/farm/week.ts')
  })

  it('every board has a fingerprint, the same on every reading', () => {
    const a = fingerprints('scripts/lab-audit.mjs', root)
    expect(Object.keys(a)).toContain('touch')
    expect(Object.keys(a)).toContain('loading-calendar')
    for (const h of Object.values(a)) expect(h).toMatch(/^[0-9a-f]{16}$/)
    expect(fingerprints('scripts/lab-audit.mjs', root)).toEqual(a)
    // the checking script is part of it: the audit's and the check's differ
    expect(fingerprints('scripts/lab-check.mjs', root).touch).not.toBe(a.touch)
  })

  it('looks again at a board that changed or is new; one named, or every one when asked', () => {
    const now = { a: '1', b: '2', c: '3' }
    expect(boardsToCheck(['a', 'b', 'c'], { a: '1', b: 'old' }, now, {})).toEqual(['b', 'c'])
    expect(boardsToCheck(['a', 'b', 'c'], { a: '1', b: '2', c: '3' }, now, {})).toEqual([])
    expect(boardsToCheck(['a', 'b', 'c'], { a: '1', b: '2', c: '3' }, now, { all: true })).toEqual(['a', 'b', 'c'])
    expect(boardsToCheck(['a', 'b', 'c'], {}, now, { boards: 'a,c' })).toEqual(['a', 'c'])
  })
})
