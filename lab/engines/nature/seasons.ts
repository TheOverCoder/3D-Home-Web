import type { Dice } from '../base/dice'
import { dice } from '../base/dice'
import type { Row, Values } from '../base/rows'
import { clamp, hex } from './kit'

// The same tree through its year and through its life: what its style says, turned to a season and to an age, before it is
// made. An evergreen keeps its leaves in the autumn and only takes the snow.

export const SEASONS: [string, string][] = [
  ['usual', 'כמו בסגנון'],
  ['spring', 'אביב'],
  ['summer', 'קיץ'],
  ['autumn', 'סתיו'],
  ['bare', 'שלכת'],
  ['snow', 'חורף מושלג'],
]
export const LIVES: [string, string][] = [
  ['grown', 'בוגר'],
  ['sapling', 'שתיל'],
  ['old', 'עתיק'],
]
const leafy = (v: Values) => v.kind === 'tree' && v.crown !== 'palm'
export const SEASON_ROWS: Row[] = [
  { key: 'season', label: 'עונה', group: 'עונה וגיל', kind: 'choice', options: SEASONS, usual: 'usual', when: (v) => (leafy(v) && !v.bare) || v.kind === 'bush' },
  { key: 'life', label: 'שלב בחיים', group: 'עונה וגיל', kind: 'choice', options: LIVES, usual: 'grown', when: (v) => v.kind === 'tree' },
  { key: 'fallen', label: 'נשירה מתחת לעץ', group: 'עונה וגיל', kind: 'range', min: 0, max: 1, usual: 0, as: '%', when: (v) => leafy(v) && v.crown !== 'boughs' },
]

const FRESH = [['#8bbf4a', '#a9d15e'], ['#7fb648', '#b5d66a'], ['#94c456', '#c3dc78']] // prettier-ignore
const FULL = [['#4d843d', '#6fa044'], ['#447a42', '#7f9a4a'], ['#5a8e43', '#86ac50']] // prettier-ignore
const TURNED = [['#e0a52e', '#f0c84a'], ['#d9782c', '#eeb03a'], ['#c8492c', '#e8873a'], ['#a8322e', '#d85a34'], ['#c9912f', '#9a9a3c'], ['#b5652c', '#d99a45']] // prettier-ignore
const isGreen = (c: unknown) => {
  const [r, g, b] = hex(c as string)
  return g > r * 0.92 && g > b * 1.15
}
const evergreen = (v: Values) => v.evergreen === true || v.crown === 'boughs'

/** What is really grown: the values turned to their season and age, and how much snow lies on it. */
export function inSeason(v: Values, seed: number): { v: Values; snow: number } {
  const d: Dice = dice(seed).of('season')
  const o: Values = { ...v }
  let snow = 0
  const tree = v.kind === 'tree'
  if (tree && v.crown !== 'palm' && !v.bare) {
    const green = evergreen(v)
    const pair = (from: string[][]) => ([o.leaf, o.leaf2] = d.pick(from))
    if (v.season === 'spring') {
      if (v.fruit !== 'none' && !green) Object.assign(o, { fruit: 'none', blossom: 0.8, leaf: '#f3dbe2', leaf2: d.pick(['#eec3d2', '#fbf3ee', '#dfe8b8']), mixed: 0.5, bloom: '#ffffff' })
      else if (!green && (v.blossom as number) < 0.05) pair(FRESH)
      else if (green && isGreen(v.leaf)) Object.assign(o, { mixed: Math.min(1, (v.mixed as number) + 0.3), sun: Math.min(1, (v.sun as number) + 0.2) })
    } else if (v.season === 'summer') {
      if (!isGreen(v.leaf)) pair(FULL)
      o.blossom = 0
      if (!isGreen(o.leaf2)) o.leaf2 = o.leaf
    } else if (v.season === 'autumn' && !green) {
      pair(TURNED)
      Object.assign(o, { blossom: 0, mixed: d.in(0.35, 0.7), fringe: (v.fringe as number) * 0.6 })
      if (v.fruit !== 'pair') o.fruits = Math.max(3, Math.round((v.fruits as number) * 0.5))
    } else if (v.season === 'bare' && !green) Object.assign(o, { bare: true, fruit: 'none', blossom: 0, leaf2: '#8a6238', leaf: '#a9763c', mixed: 0.5 })
    else if (v.season === 'snow') {
      snow = 1
      Object.assign(o, { fruit: 'none', blossom: 0, fallen: 0 }, green ? {} : { bare: true })
    }
  }
  if (v.kind === 'bush') {
    if (v.season === 'autumn' && !v.evergreen) Object.assign(o, { mixed: 0.5, blooms: 'none' }, (([leaf, leaf2]) => ({ leaf, leaf2 }))(d.pick(TURNED)))
    else if (v.season === 'spring') Object.assign(o, { sun: Math.min(1, (v.sun as number) + 0.2) })
    else if (v.season === 'snow') {
      snow = 1
      o.blooms = 'none'
    }
  }
  if (tree && v.life === 'sapling')
    Object.assign(o, {
      tall: Math.max(1.3, (v.tall as number) * (v.crown === 'palm' ? 0.36 : 0.32)),
      age: 0.03,
      thick: (v.thick as number) * 0.8,
      wide: (v.wide as number) * (v.crown === 'palm' ? 1.5 : 0.85),
      masses: Math.min(5, v.masses as number),
      roots: 0,
      dead: 0,
      ivy: 0,
      moss: 0,
      hollow: false,
      gnarl: (v.gnarl as number) * 0.5,
      belly: (v.belly as number) * 0.4,
      ...(v.crown === 'palm' ? { fruit: 'none' } : { fruits: 4 }),
      leafSize: Math.min(0.09, (v.leafSize as number) * 1.35),
      weep: (v.weep as number) * 0.7,
    })
  else if (tree && v.life === 'old') {
    const more = (k: string, by: number) => (o[k] = clamp((v[k] as number) + by))
    Object.assign(o, { age: 1, tall: Math.min(16, (v.tall as number) * 1.08), wide: Math.min(1.4, (v.wide as number) * 1.1), thick: Math.min(0.09, (v.thick as number) * 1.3) })
    if (v.crown !== 'palm') {
      more('gnarl', 0.3)
      more('moss', 0.3)
      more('ribs', 0.25)
      if (v.crown !== 'boughs') {
        more('roots', 0.35)
        o.dead = Math.max(0.25, v.dead as number)
        o.hollow = v.belly === 0
        o.dense = (v.dense as number) * 0.85
      }
    } else o.dead = Math.max(0.6, v.dead as number)
  }
  return { v: o, snow }
}
