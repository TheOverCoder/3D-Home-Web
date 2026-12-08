import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// A card's foot is of one piece (ISSUES.md I6): the price button was spelled "Buy · 220", "Build · 30" and "Buy 80",
// and the season's card kept its one button small on the left. The sources are read, so the next card follows.

const src = fileURLToPath(new URL('..', import.meta.url))
const read = (f: string) => readFileSync(join(src, f), 'utf8')
const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => f.split('\\').join('/'))

describe('a card’s foot', () => {
  it('spells a price one way: the verb, " · ", the coin and the price', () => {
    expect(files.length).toBeGreaterThan(150)
    // a button's words straight before the coin: "Buy <Coins", "Build <Coin />", with no dot between
    const noDot = /\b(Buy|Build)\s+<Coins?\b/
    const found = files.flatMap((f) =>
      read(f)
        .split('\n')
        .flatMap((line, i) => (noDot.test(line) ? [`${f}:${i + 1}`] : [])),
    )
    expect(found, 'a price button reads "Buy · " then the coin and the price').toEqual([])
    // (the rule reaches its buttons: the form it asks for is the one written)
    const dotted = files.filter((f) => /\b(Buy|Build) · <Coins?\b/.test(read(f)))
    expect(dotted.length).toBeGreaterThan(8)
    // and the sheet's own foot writes the same dot before its price
    expect(read('ui/PanelSheet.tsx')).toContain("{' · '}")
  })

  it('stands at the foot on the season’s card too: its one button in the row every card’s buttons are in', () => {
    const card = read('farm/SeasonCard.tsx')
    const foot = card.slice(card.indexOf('farm-confirm'))
    expect(card).toContain('farm-confirm')
    expect(foot.slice(0, foot.indexOf('</div>'))).toContain('Lovely')
  })
})
