import { createHash } from 'node:crypto'
import { surprise } from '../base/engine'
import type { Values } from '../base/rows'
import place, { type Place } from './engine'
import { THEMES } from './themes'

// The hunter's prints of a place: where everything stands (to the millimetre), and what is drawn of it (to the bit). Taken
// once from the tree of wave 1 (pins.hunt.ts) and compared for ever: an old number is the old place.

const sha = (text: string | Uint8Array) => createHash('sha256').update(text).digest('hex').slice(0, 12)
/** Where everything stands, who is there and the ground: as place/engine.test.ts pins it. */
export const planPrint = (p: Place): string =>
  sha(
    JSON.stringify({ items: p.items.map((i) => [i.what, i.recipe.values.kind, i.recipe.seed, i.spots]), people: p.people, ground: p.ground }, (_, v) =>
      typeof v === 'number' ? Math.round(v * 1000) / 1000 : v,
    ),
  )
type Made = Place['items'][number]['thing']
/** One part as it is drawn: every number of it. */
const partPrint = (q: Made['parts'][string]): string => {
  const h = createHash('sha256')
  h.update(`${q.is ?? ''}|`)
  for (const l of ['p', 'c', 'c2', 'm', 't', 's'] as const) h.update(new Uint8Array(new Float32Array(q.shape[l]).buffer))
  h.update(new Uint8Array(new Uint32Array(q.shape.i).buffer))
  return h.digest('hex').slice(0, 8)
}
/** One thing as it is drawn, part by part: `name:print`. */
export const partPrints = (t: Made): string[] => Object.entries(t.parts).map(([k, q]) => `${k}:${partPrint(q)}`)
export const thingPrint = (t: Made): string => sha(partPrints(t).join())
/** What is drawn of a place, thing by thing: its word, its kind, and its parts' prints. */
export const drawnPrint = (p: Place): string[] => p.items.map((i) => `${i.what} ${i.recipe.values.kind ?? ''} ${partPrints(i.thing).join(' ')}`)

export type Pin = { name: string; plan: string; drawn: string[] }
/** The numbers that are pinned: three of every kind of place as the dice give them, and three towns made to live in. */
export const PINNED: readonly { name: string; values: () => Values; seed: number }[] = [...THEMES.map((t) => t.id), 'inside'].flatMap((style) =>
  [1, 2, 3].flatMap((k) => {
    const r = () => surprise(place, k * 71, { style })
    const one = { name: `${style} ${k}`, values: () => r().values, seed: r().seed }
    return style === 'town' ? [one, { name: `${style} ${k} lived in`, values: () => ({ ...r().values, life: true, houses: 5, people: 0 }), seed: r().seed }] : [one]
  }),
)
export const pinOf = (q: (typeof PINNED)[number]): Pin => {
  const p = place.make(q.values(), q.seed)
  return { name: q.name, plan: planPrint(p), drawn: drawnPrint(p) }
}
