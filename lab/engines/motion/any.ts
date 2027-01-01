import { settled, type Recipe } from '../base/engine'
import { fitAll, usual } from '../base/rows'
import type { Dice } from '../base/dice'
import type { Thing } from '../base/thing'
import { ajar } from '../furniture/doors'
import furniture, { kindOf } from '../furniture/engine'
import tools, { recipeOf } from '../tools/engine'
import type { Held } from '../tools/kit'
import { forHand } from '../../people/engine/hold'
import { kindIn, thingOf } from './needs'
import type { MatterId } from '../../physics/matters'

// Anything at all in somebody's two hands, or on its way down to them: a chair, a toilet, a cupboard's door. What is no tool is
// made into one here: it has a weight, it is as wide as the hands have to be apart, and they have it by its two sides.

type Row = { kg: number; is: MatterId; label?: string }
const DOOR = 'door'
/** pieces of the furniture engine no wider than two arms have before a body (real ones weigh so) */
const PIECES: Readonly<Record<string, Row>> = {
  chair: { kg: 5, is: 'wood' },
  stool: { kg: 3, is: 'wood' },
  barstool: { kg: 4, is: 'wood' },
  office: { kg: 14, is: 'iron' },
  pouf: { kg: 5, is: 'cushion' },
  side: { kg: 8, is: 'wood' },
  nightstand: { kg: 15, is: 'wood' },
  toilet: { kg: 30, is: 'plate' },
  urn: { kg: 12, is: 'plate' },
  globe: { kg: 6, is: 'wood' },
  hamper: { kg: 2, is: 'wood' },
  gifts: { kg: 3, is: 'paper' },
  tallclock: { kg: 38, is: 'wood' },
  washer: { kg: 65, is: 'iron' },
  fridge: { kg: 80, is: 'iron' },
  [DOOR]: { kg: 20, is: 'wood', label: 'דלת' },
}
/** (what lies lower than a hand comes down, a log or a stone, is not among them: ISSUES.md) */
const SACKS: Readonly<Record<string, MatterId>> = { sack: 'cotton' }
/** whatever two hands may take */
export const ANY: readonly string[] = [...Object.keys(SACKS), ...Object.keys(PIECES)]
/** and what may come down on somebody, too: small things as well */
const SMALL: Readonly<Record<string, MatterId>> = { ball: 'rubber', book: 'paper', basket: 'wood', bread: 'cushion', bucket: 'iron', crate: 'wood', log: 'wood' }
export const FALLS: readonly string[] = [...ANY, ...Object.keys(SMALL)]

/** One of those, as it is kept: a tool's recipe, or a piece's (`leaf`: only its door). */
export function anyOf(kind: string, seed = 1): Recipe {
  if (!PIECES[kind]) return recipeOf(kind, seed)
  const leaf = kind === DOOR
  const values = settled(furniture, fitAll(furniture.rows, { ...usual(furniture.rows), kind: leaf ? 'wardrobe' : kind }))
  return { v: furniture.v, engine: furniture.id, seed, values: leaf ? { ...values, leaf: true } : values }
}
export const pickAny = (d: Dice, from = ANY) => anyOf(d.pick(from), Math.floor(d.in(1, 1000)))
const nameIn = (r: Recipe) => (r.values.leaf ? DOOR : kindIn(r))
export const matterIn = (r: Recipe): MatterId => PIECES[nameIn(r)]?.is ?? SACKS[nameIn(r)] ?? SMALL[nameIn(r)] ?? 'wood'
const TOOLS = new Map(tools.rows.flatMap((r) => (r.key === 'what' && r.kind === 'choice' ? r.options : [])))
/** What a thing is called: its kind, as its engine has it. */
export const thingName = (r: Recipe): string => (r.engine === 'tools' ? TOOLS.get(kindIn(r))! : (PIECES[nameIn(r)]?.label ?? kindOf(kindIn(r)).label))

const bare = (r: Recipe): Thing => (r.values.leaf ? (ajar(r.values, r.seed)?.door ?? thingOf(r)) : thingOf(r))
/** Its middle and its half sides, as it is drawn. */
export function boxOf(t: Pick<Thing, 'parts'>): { at: [number, number, number]; half: [number, number, number] } {
  const [lo, hi] = [[9, 9, 9], [-9, -9, -9]] // prettier-ignore
  for (const { shape } of Object.values(t.parts))
    for (const [k, v] of shape.p.entries()) {
      lo[k % 3] = Math.min(lo[k % 3], v)
      hi[k % 3] = Math.max(hi[k % 3], v)
    }
  const of = (f: (k: number) => number) => [f(0), f(1), f(2)] as [number, number, number]
  return { at: of((k) => (lo[k] + hi[k]) / 2), half: of((k) => (hi[k] - lo[k]) / 2) }
}
/** how high the hands have it (metres; where it is lower, its middle), and how far in from its near side */
const [HIGH, IN] = [0.8, 0.06]
/** A thing for hands, whatever it is: a tool as it comes, anything else by its two sides, standing on the ground at y 0. */
export function heldOf(r: Recipe): Held {
  const row = PIECES[nameIn(r)]
  if (r.engine !== furniture.id || !row) return thingOf(r) as Held
  const t = bare(r)
  const { at, half } = boxOf(t)
  for (const p of Object.values(t.parts)) p.shape.place([-at[0], half[1] - at[1], -at[2]])
  const y = Math.max(Math.min(HIGH, half[1] * 1.3), Math.min(0.26, half[1] * 1.7))
  return { ...t, size: [half[0], half[1] * 2, half[2]], kg: row.kg, both: half[0] * 2 + 0.02, grip: { at: [0, y, -Math.max(0, half[2] - IN)], along: [0, 1, 0], out: [0, 0, 1] } }
}
/** The same as whoever takes it has it: a child has a child's rake, and the chair everyone has. */
export const heldFor = (r: Recipe, tall: number): Held => (r.engine === furniture.id ? heldOf(r) : forHand(heldOf(r), tall))
