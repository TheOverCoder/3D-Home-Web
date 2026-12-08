import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { coinSum } from './coinSum'

// A sum of coins is written one way (ISSUES.md I5: "99112" in the seeds, the furniture and the car dealer, "99,112" at
// the top and in the shop): ./coinSum.ts decides the form, and the sources are read so that nobody formats one by hand
// again.

describe('a sum of coins', () => {
  it('is whole, with its thousands marked', () => {
    const rows: [number, string][] = [
      [0, '0'],
      [80, '80'],
      [999, '999'],
      [1000, '1,000'],
      [99112, '99,112'],
      [1234567, '1,234,567'],
      // a count on its way up is between two whole sums
      [1499.6, '1,500'],
      [-2500, '-2,500'],
    ]
    for (const [n, text] of rows) expect(coinSum(n), String(n)).toBe(text)
  })

  const src = fileURLToPath(new URL('..', import.meta.url))
  const read = (f: string) => readFileSync(join(src, f), 'utf8')
  // every interface file: the game's .tsx (the design lab, lab/, shows boards and is not the game)
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => f.split('\\').join('/'))

  /** The files that may format a number themselves, each with why. */
  const BY_HAND: Record<string, string> = {
    'models/Gallery.tsx': 'the model gallery (a dev page): a model’s triangles, not coins',
    'farm/PricesPage.tsx': 'the prices page (?prices, a dev page): every number of the price book as it is kept, shares and times too',
  }

  it('is never formatted by hand in an interface file', () => {
    expect(files.length).toBeGreaterThan(150)
    const byHand = files.filter((f) => /\btoLocaleString\(/.test(read(f)) && !(f in BY_HAND))
    expect(byHand, 'write a sum of coins with coinSum (src/ui/coinSum.ts) or <Coins n> (src/ui/Shell.tsx)').toEqual([])
    // (a file that formats nothing any more leaves the list)
    for (const f of Object.keys(BY_HAND)) expect(read(f), f).toMatch(/\btoLocaleString\(/)
  })

  it('is never written bare beside the coin’s picture', () => {
    // the number that follows the coin: on its line after the picture, or on the next one — {price}, <b>{n}</b>, +{n}
    const bare = /\{[\w.[\]!]+\}/
    // the purse at the top counts up: its number is a motion value, made by coinSum
    const MOVING = ['farm/TopDash.tsx']
    expect(read(MOVING[0])).toContain('useTransform(value, coinSum)')
    const found: string[] = []
    for (const f of files.filter((f) => !MOVING.includes(f))) {
      const lines = read(f).split('\n')
      lines.forEach((line, i) => {
        const at = line.search(/<img[^>]*art\('coin'\)/)
        if (at < 0) return
        const after = line.slice(line.indexOf('/>', at) + 2)
        const next = after.trim() === '' ? (lines[i + 1] ?? '') : after
        if (bare.test(next) && !/coinSum\(|<Coins |<CountUp /.test(next)) found.push(`${f}:${i + 1}`)
      })
    }
    expect(found, 'a number beside the coin goes through coinSum (src/ui/coinSum.ts)').toEqual([])
  })

  it('is what the shared pieces write: the price, the sheet’s foot, the purse, a count on its way up', () => {
    expect(read('ui/Shell.tsx')).toContain('{coinSum(n)}')
    expect(read('ui/PanelSheet.tsx')).toContain('{coinSum(b.price)}')
    expect(read('ui/Sheet.tsx')).toContain('{coinSum(farm.coins)}')
    expect(read('ui/motion.tsx')).toContain('format = coinSum')
  })
})
