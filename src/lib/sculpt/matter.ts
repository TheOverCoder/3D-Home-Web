import { Color } from 'three'

// What a part of a thing is made of. It says how it ages and what weather does to it, by a row each (the shader reads the
// table: material.ts). A part says it with `is` (src/models/structures.ts); one that does not is `none` and looks as made in any weather
// (water, animals, flames). A matter's place here is its number in the geometry: a new one goes at the end.

export const MATTERS = ['none', 'wood', 'paint', 'bark', 'iron', 'brass', 'stone', 'brick', 'plaster', 'clay', 'glaze', 'thatch', 'glass', 'cloth', 'rope', 'paper', 'leaf', 'earth', 'food', 'leather', 'rubber'] as const // prettier-ignore
/** Added to a matter's number in `worn`: it stands inside a room (material.ts) */
export const INSIDE = 128
export type Matter = (typeof MATTERS)[number]

/** How a matter ages, each 0 (never) to 1. By the years: `fades`, `chalks`, `grain`, `spots`; by neglect: the rest; `opens` by
 *  both, neglect more. */
export interface Ageing {
  /** the colour it goes to (as light as the thing itself is there) */
  to?: string
  /** how far it goes there */
  fades?: number
  /** how much paler what is dark gets */
  chalks?: number
  /** fine dark lines along it */
  grain?: number
  /** pale dots of lichen */
  spots?: number
  /** dark runs down what stands upright */
  streaks?: number
  /** splashed earth, low */
  dirt?: number
  /** on what faces up, and low */
  moss?: number
  /** its coat comes off in patches, and what is under it shows */
  peels?: number
  under?: 'wood' | 'brick'
  rusts?: number
  /** cracks; with a surface what that surface's picture holds (splits and nails in boards, a slate gone) */
  opens?: number
  /** a film of dust and yellow all over it */
  films?: number
  /** how it holds water: 0 it runs off and shines, 1 it drinks it and darkens */
  soaks?: number
}

export const AGEING: Record<Matter, Ageing> = {
  none: {},
  wood: { to: '#bdbab3', fades: 0.85, chalks: 0.5, grain: 1, spots: 0.25, streaks: 0.55, dirt: 0.7, moss: 0.6, opens: 1, soaks: 0.9 },
  paint: { to: '#d6cfc4', fades: 0.45, chalks: 0.3, grain: 0.3, streaks: 0.5, dirt: 0.7, moss: 0.35, peels: 1, under: 'wood', opens: 0.7, soaks: 0.3 },
  bark: { to: '#b5b1a6', fades: 0.3, chalks: 0.1, spots: 0.5, dirt: 0.2, moss: 0.8, soaks: 0.9 },
  iron: { to: '#b4aca4', fades: 0.3, chalks: 0.1, streaks: 0.2, dirt: 0.4, rusts: 1, soaks: 0.1 },
  brass: { to: '#8fb09c', fades: 0.7, chalks: 0.15, streaks: 0.4, dirt: 0.4, films: 0.3, soaks: 0 },
  stone: { to: '#cdc8b8', fades: 0.45, chalks: 0.25, spots: 1, streaks: 0.65, dirt: 0.7, moss: 1, opens: 1, soaks: 0.75 },
  brick: { to: '#cdb7a2', fades: 0.5, chalks: 0.25, spots: 0.6, streaks: 0.5, dirt: 0.7, moss: 0.8, opens: 1, soaks: 0.8 },
  plaster: { to: '#d9cfba', fades: 0.4, chalks: 0.2, streaks: 0.75, dirt: 0.9, moss: 0.4, peels: 0.75, under: 'brick', opens: 0.9, soaks: 0.7 },
  clay: { to: '#cfae98', fades: 0.4, chalks: 0.35, spots: 0.7, streaks: 0.35, dirt: 0.5, moss: 0.9, opens: 0.7, soaks: 0.85 },
  glaze: { to: '#d8d2c4', fades: 0.1, streaks: 0.2, dirt: 0.4, opens: 0.4, films: 0.35, soaks: 0 },
  thatch: { to: '#aba595', fades: 0.85, chalks: 0.15, grain: 0.6, spots: 0.2, streaks: 0.5, dirt: 0.3, moss: 1, soaks: 0.9 },
  glass: { streaks: 0.5, dirt: 0.6, moss: 0.1, films: 0.9, soaks: 0 },
  cloth: { to: '#d9d0bc', fades: 0.65, chalks: 0.35, streaks: 0.25, dirt: 0.6, films: 0.7, soaks: 1 },
  rope: { to: '#b9b3a4', fades: 0.7, chalks: 0.2, dirt: 0.5, moss: 0.4, films: 0.3, soaks: 1 },
  paper: { to: '#d9c79a', fades: 0.7, chalks: 0.2, streaks: 0.3, dirt: 0.5, films: 0.6, soaks: 1 },
  leaf: { films: 0.45, soaks: 0.35 },
  earth: { moss: 0.7, soaks: 1 },
  food: { films: 0.3, soaks: 0.2 },
  leather: { to: '#b3a08a', fades: 0.5, chalks: 0.35, grain: 0.35, streaks: 0.2, dirt: 0.5, moss: 0.15, films: 0.45, soaks: 0.6 },
  rubber: { to: '#a5a39d', fades: 0.5, chalks: 0.3, streaks: 0.15, dirt: 0.8, moss: 0.25, films: 0.3, soaks: 0.05 },
}

/** The one table of colours for what comes over things, or from under them: no engine paints its own. */
export const AGED = {
  rust: ['#74432c', '#452a20'],
  moss: ['#52602f', '#7f8a48'],
  dirt: '#5d4c38',
  /** wet dust that ran down */
  run: '#5f5a50',
  film: '#a39a78',
  lichen: '#d3d2b6',
  /** what is under paint: lighter grey, not dark */
  wood: '#a59c8e',
  /** what is under plaster */
  brick: '#b06f52',
} as const

/** Four bytes as the one number the shader takes apart. */
const four = (a: number, b: number, c: number, d: number) => [a, b, c, d].reduce((s, v, i) => s + Math.round(Math.min(1, Math.max(0, v)) * 255) * 256 ** i, 0)

/** The table as the shader has it: a matter is four numbers of four bytes (sixteen of its amounts; `wornOf` in material.ts
 *  reads them in this order). Colours are the light's own and as light as a middle grey's one: they are multiplied by how
 *  light the thing is. */
export function ageingBytes(): Uint32Array {
  const out = new Uint32Array(MATTERS.length * 4)
  MATTERS.forEach((m, i) => {
    const a = AGEING[m]
    const c = new Color(a.to ?? '#ffffff')
    const light = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
    out[i * 4] = four(c.r / light / 2, c.g / light / 2, c.b / light / 2, a.fades ?? 0)
    out[i * 4 + 1] = four(a.chalks ?? 0, a.streaks ?? 0, a.dirt ?? 0, a.moss ?? 0)
    out[i * 4 + 2] = four(a.peels ?? 0, a.under === 'brick' ? 1 : 0, a.rusts ?? 0, a.opens ?? 0)
    out[i * 4 + 3] = four(a.films ?? 0, a.soaks ?? 0, a.grain ?? 0, a.spots ?? 0)
  })
  return out
}
