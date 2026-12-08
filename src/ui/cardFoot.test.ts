import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CardFoot, type CardFootProps } from './Foot'

// A card's foot is of one piece (ISSUES.md I6): the price button was spelled "Buy · 220", "Build · 30" and "Buy 80",
// the season's card kept its one button small on the left, and the row of buttons was written by hand in eleven
// files. ./Foot.tsx draws it now; the sources are read, so the next card follows.

const src = fileURLToPath(new URL('..', import.meta.url))
const read = (f: string) => readFileSync(join(src, f), 'utf8')
const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'))
  .map((f) => f.split('\\').join('/'))

/** The foot as the page gets it, its pictures' addresses left out (and React's own word to load them early). */
const draw = (foot: CardFootProps) =>
  renderToStaticMarkup(h(CardFoot, foot))
    .replace(/<link [^>]*>/g, '')
    .replace(/ src="[^"]*"/g, '')
const press = () => {}

describe('a card’s foot', () => {
  it('spells a price one way: the verb, " · ", the coin and the price', () => {
    expect(files.length).toBeGreaterThan(300)
    // a button's words straight before the coin: "Buy <Coins", "Build <Coin />", with no dot between
    const noDot = /\b(Buy|Build)\s+<Coins?\b/
    expect([noDot.test('Buy <Coins n={80} />'), noDot.test('Build <Coin /> {price}'), noDot.test('Buy · <Coins n={80} />')]).toEqual([true, true, false])
    const found = files.flatMap((f) =>
      read(f)
        .split('\n')
        .flatMap((line, i) => (noDot.test(line) ? [`${f}:${i + 1}`] : [])),
    )
    expect(found, 'a price button reads "Buy · " then the coin and the price: give the foot its `price`').toEqual([])
    // the foot writes the dot itself, before the coin and a sum with its thousands marked
    expect(draw({ action: { label: 'Buy', price: 1200, onPress: press } })).toBe(
      '<div class="farm-confirm"><button class="btn farm-buy">Buy · <span class="farm-coins"><img alt=""/>1,200</span></button></div>',
    )
  })

  it('is written in one place: no card draws its row of buttons by hand', () => {
    const byHand = files.filter((f) => f !== 'ui/Foot.tsx' && /farm-confirm|farm-buy\b/.test(read(f)))
    expect(byHand, 'a card’s buttons are its `foot` (src/ui/Shell.tsx), or a <CardFoot> (src/ui/Foot.tsx) on a page of a card').toEqual([])
  })

  it('draws what a player and the specs know it by: Cancel first, the action last, fainter until it is armed', () => {
    // Cancel is soft and plain; the action waits (`arming`, and says so) until its card has been open a moment
    expect(draw({ cancel: { label: 'Cancel', onPress: press }, action: { label: 'Needs 1,200 more', disabled: true, armed: false, onPress: press } })).toBe(
      '<div class="farm-confirm"><button class="btn soft">Cancel</button><button class="btn farm-buy arming" disabled="" aria-disabled="true">Needs 1,200 more</button></div>',
    )
    expect(draw({ action: { label: 'Build', price: 30, armed: true, onPress: press } })).toContain('<button class="btn farm-buy" aria-disabled="false">Build · ')
    // a premium ladder's velvet, the season's leaf, a name of its own for a screen reader
    expect(draw({ action: { label: 'Buy', price: 5, kind: 'velvet', name: 'Buy More trips for 5 coins', onPress: press } })).toContain(
      '<button class="btn velvet farm-buy" aria-label="Buy More trips for 5 coins">',
    )
    expect(draw({ action: { label: 'Lovely', kind: 'leaf', onPress: press } })).toBe('<div class="farm-confirm"><button class="btn leaf farm-buy">Lovely</button></div>')
    // Motion's press on the order board's two: the same buttons to the page (Motion makes what it presses a tab stop)
    expect(draw({ press: true, cancel: { label: 'Cancel', onPress: press }, action: { label: 'Buy', price: 5, armed: true, onPress: press } })).toContain(
      '<button class="btn soft" tabindex="0">Cancel</button><button class="btn farm-buy" aria-disabled="false" tabindex="0">Buy · ',
    )
    // a glyph before the words (the tick of "Yours")
    expect(draw({ action: { glyph: h('i', null, '✓'), label: 'Yours', onPress: press } })).toContain('<i>✓</i>Yours</button>')
  })

  it('shows the level in the button’s place where what it buys is not open yet, and Cancel alone where there is nothing to buy', () => {
    // (25-button and 36-unlocks: a locked thing's card has no button that buys)
    const locked = draw({ cancel: { label: 'Cancel', onPress: press }, action: { lock: 5 } })
    expect(locked).toBe('<div class="farm-confirm"><button class="btn soft">Cancel</button><span role="note" class="farm-lock"><span class="lock-tag ribbon big">Opens at level 5</span></span></div>')
    expect(locked).not.toContain('farm-buy')
    expect(draw({ cancel: { label: 'Close', onPress: press } })).toBe('<div class="farm-confirm"><button class="btn soft">Close</button></div>')
  })

  it('stands at the foot on the season’s card too: its one button is the card’s `foot`', () => {
    expect(read('farm/SeasonCard.tsx')).toMatch(/foot=\{\{ action: \{ label: 'Lovely'/)
  })
})
