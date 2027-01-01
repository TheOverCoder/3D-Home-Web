// What is in the folder: the words that have a drawing, their drawings, and the settings the user chose (`style.json`, brought
// from the page; what is not in it is as usual). Nothing is listed by hand: the drawings there are, are the stickers.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { settled } from './kit.mjs'

const HERE = import.meta.dirname
const json = (f) => (existsSync(join(HERE, f)) ? JSON.parse(readFileSync(join(HERE, f), 'utf8')) : {})
export function folder() {
  // (a word, or a few that are one picture: the first of them is its name)
  const told = Object.entries(json('words.json')).map(([id, w]) => [id, [w].flat()])
  const words = Object.fromEntries(told.map(([id, [w]]) => [id, w]))
  const ids = Object.keys(words).filter((id) => existsSync(join(HERE, 'svg', `${id}.svg`)))
  return {
    words,
    /** every word of each */
    all: Object.fromEntries(told),
    ids,
    missing: Object.keys(words).filter((id) => !ids.includes(id)),
    /** drawn, but no word says what they are */
    nameless: readdirSync(join(HERE, 'svg'))
      .map((f) => f.replace(/\.svg$/, ''))
      .filter((id) => !(id in words)),
    drawings: Object.fromEntries(ids.map((id) => [id, readFileSync(join(HERE, 'svg', `${id}.svg`), 'utf8')])),
    style: settled(json('style.json')),
  }
}
