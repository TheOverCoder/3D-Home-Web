import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { coinSum, coinWords } from './coinSum'

// A sum of coins is written one way ("99112" stood in the seeds, the furniture and the car dealer, "99,112" at the top
// and in the shop; in words, "Buy the house · 4000 coins"): ./coinSum.ts decides the form, and the sources are read so
// that nobody formats one by hand again.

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

  it('in words, one is a coin and any other number coins', () => {
    expect([0, 1, 2, 4000].map(coinWords)).toEqual(['0 coins', '1 coin', '2 coins', '4,000 coins'])
    expect(coinWords(0.6)).toBe('1 coin')
    const every = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith('coinSum.ts'))
    expect(
      every.filter((f) => /\$\{coinSum\([^`]*?\)\} coins\b/.test(read(f))),
      'write "… coins" with coinWords (src/ui/coinSum.ts)',
    ).toEqual([])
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
    expect(byHand, 'write a sum of coins with coinSum (src/ui/coinSum.ts) or <Coins n> (src/ui/Coins.tsx)').toEqual([])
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

  it('is never written bare in words: "4,000 coins" on a prompt, in a toast, in a label', () => {
    // every file of the game that writes words (the simulation's report, src/sim, is a developer's table)
    const words = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .map((f) => f.split('\\').join('/'))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.startsWith('sim/'))
    // a sum already made into words by a formatter of its own (a price with its fraction, a share)
    const MADE = /coinSum\(|coinsText\(|percent\(/
    const found: string[] = []
    for (const f of words) {
      read(f)
        .split('\n')
        .forEach((line, i) => {
          for (const m of line.matchAll(/\$\{([^{}]+)\} coins?\b/g)) if (!MADE.test(m[1])) found.push(`${f}:${i + 1}`)
        })
    }
    expect(found, 'a sum before the word "coins" goes through coinSum (src/ui/coinSum.ts)').toEqual([])
  })

  it('is what the shared pieces write: the price, the sheet’s foot, the purse, a count on its way up', () => {
    expect(read('ui/Coins.tsx')).toContain('{coinSum(n)}')
    expect(read('ui/Foot.tsx')).toContain('<Coins n={b.price} />')
    expect(read('ui/Sheet.tsx')).toContain('{coinSum(farm.coins)}')
    expect(read('ui/motion.tsx')).toContain('format = coinSum')
  })
})
