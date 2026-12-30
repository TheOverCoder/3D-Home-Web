import { oldEnough } from '../../../src/life/tags'
import { read, settled, type Engine, type Recipe } from '../base/engine'
import { dice } from '../base/dice'
import { fitAll, usual } from '../base/rows'
import { packed } from '../packs/index.acts'
import type { Mark, Thing } from '../base/thing'
import type { V3 } from '../../../src/lib/sculpt'
import { ajar } from '../furniture/doors'
import furniture from '../furniture/engine'
import tools, { recipeOf, TOOL_NAMES } from '../tools/engine'
import type { Act } from './act'
import REFS from './refs.json'

// What an act needs: something in a hand, something to sit on, a piece one goes to. Each is said by its family ("something
// to drink"), and any member of the family may take its place while the act goes on.

/** Things of one use, one way to hold and about one size. */
export type Family = {
  /** Hebrew */
  label: string
  /** the engine that makes them, and what it calls each (`what` of the tools, `kind` of the furniture) */
  of: 'tools' | 'furniture'
  kinds: string[]
  /** nobody younger has it */
  from?: number
  /** only while it is carried: whoever waters needs a can, whoever carries one may as well carry a basket */
  carried?: true
  /** these are some of that family's: what was chosen there is had here too, where it is one of these */
  among?: string
  /** each keeps to one kind of it, by their own number (one to a pipe, another to what they roll) */
  keeps?: true
}
const tool = (label: string, kinds: string[], more: Partial<Family> = {}): Family => ({ label, of: 'tools', kinds, ...more })
const piece = (label: string, kinds: string[]): Family => ({ label, of: 'furniture', kinds })
const ROWS: Record<string, Family> = {
  drink: tool('משהו לשתות', ['cup']),
  bite: tool('משהו לאכול', ['apple', 'bread']),
  read: tool('משהו לקרוא', ['book', 'letter', 'phone']),
  call: tool('טלפון', ['phone']),
  dig: tool('כלי אדמה', ['hoe', 'spade', 'rake', 'fork']),
  sweep: tool('מטאטא', ['broom']),
  hit: tool('פטיש', ['hammer']),
  hang: tool('משהו שתלוי ביד', ['bucket', 'basket', 'bag', 'lantern', 'can'], { carried: true }),
  front: tool('משהו לשתי ידיים', ['crate', 'sack', 'log', 'stone'], { carried: true }),
  smoke: tool('משהו לעישון', ['cigarette', 'rolled', 'cigar', 'smokepipe', 'vape', 'hosepipe'], { from: 18, keeps: true }),
  // (what is lit with a flame, what leaves ash in a tray, and what comes out of paper and two thumbs)
  lit: tool('משהו לעישון', ['cigarette', 'rolled', 'cigar', 'smokepipe'], { from: 18, among: 'smoke' }),
  ash: tool('משהו לעישון', ['cigarette', 'rolled', 'cigar'], { from: 18, among: 'smoke' }),
  made: tool('משהו לעישון', ['rolled'], { from: 18, among: 'smoke' }),
  light: tool('משהו להדליק בו', ['lighter'], { from: 18 }),
  roll: tool('נייר לגלגול', ['papers'], { from: 18 }),
  wall: piece('קיר', ['wall']),
  ashtray: piece('מאפרה', ['ashtray']),
  waterpipe: piece('נרגילה', ['waterpipe']),
  seat: piece('מושב', ['chair', 'carver', 'rocker', 'office', 'stool', 'bench', 'pouf', 'armchair', 'sofa']),
  'high-seat': piece('כיסא גבוה', ['barstool']),
  toilet: piece('אסלה', ['toilet']),
  sink: piece('כיור', ['basin']),
  shower: piece('מקלחת', ['shower']),
  stove: piece('תנור', ['stove']),
  tv: piece('טלוויזיה', ['television']),
  bed: piece('מיטה', ['bed', 'daybed', 'couch']),
  ...packed('families'),
}
const inUse = (what: string) => Object.keys(ROWS).find((f) => ROWS[f].of === 'tools' && !ROWS[f].carried && ROWS[f].kinds.includes(what))
const labelOf = new Map(tools.rows.flatMap((r) => (r.key === 'what' && r.kind === 'choice' ? r.options : [])))
/** All the families; a tool of no row above is a family of its own, by its own name. */
export const FAMILIES: Record<string, Family> = { ...ROWS, ...Object.fromEntries(TOOL_NAMES.filter((w) => !inUse(w)).map((w) => [w, tool(labelOf.get(w)!, [w])])) }

export type Need = {
  /** its own among the act's needs, and the same after a swap: where it is ('R', 'sit') */
  key: string
  /** a name of FAMILIES */
  fam: string
  /** in which hand, or in the lips; what one does at it: `behind`, a door shuts and nobody is shown there */
  at: 'L' | 'R' | 'both' | 'mouth' | 'sit' | 'stand' | 'behind'
  /** Hebrew: what the family is called */
  label: string
  /** the member the act itself names, where it does */
  what?: string
}
/** What this act needs, from what its row says already. A tool in the hands comes first, in the order of `holds`. */
export function needsOf(act: Act): Need[] {
  const out: Need[] = []
  const add = (at: Need['at'], fam: string, what?: string) => out.push({ key: at, fam, at, label: FAMILIES[fam].label, ...(what && { what }) })
  for (const h of act.holds ?? []) {
    const carried = act.group === 'carry' ? Object.keys(ROWS).find((f) => ROWS[f].carried && ROWS[f].kinds.includes(h.what)) : undefined
    add(h.hand, h.fam ?? carried ?? inUse(h.what) ?? h.what, h.what)
  }
  if (act.on) add('sit', act.on, act.on)
  // (0.55 m: over it a chair is a high one)
  else if (act.rest === 'chair' && act.needs?.at !== 'sit') add('sit', (act.seat ?? 0) > 0.55 ? 'high-seat' : 'seat')
  if (act.needs) add(act.needs.at, act.needs.fam)
  return out
}

/** May someone of this age have a thing of this family? */
export const mayHave = (fam: string, age: number) => oldEnough({ age }, { from: FAMILIES[fam].from })
/** May they have this thing, whatever they do with it? */
export const mayTake = (r: Recipe, age: number) => Object.keys(FAMILIES).every((f) => !isOf(f, r) || mayHave(f, age))
/** May someone of this age do this act: by its own row, by what it is about, and by all that it needs. */
export const may = (act: Act, age: number) => oldEnough({ age }, act) && needsOf(act).every((n) => mayHave(n.fam, age))

const ENGINES = { tools, furniture } as unknown as Record<string, Engine<Thing>>
/** What a recipe is of: the name its engine calls it by. */
export const kindIn = (r: Recipe) => String(r.values[r.engine === 'tools' ? 'what' : 'kind'])
/** Is this thing of this family? */
export const isOf = (fam: string, r: Recipe) => FAMILIES[fam]?.of === r.engine && FAMILIES[fam].kinds.includes(kindIn(r))
/** A thing out of its recipe (a tool is a `Held`: `isOf` a family of tools). */
export const thingOf = (r: Recipe): Thing => ENGINES[r.engine].make(r.values, r.seed)
/** A recipe of an object out of a text, mended; null: of no engine whose things an act needs. */
export function readRef(text: string): Recipe | null {
  for (const e of Object.values(ENGINES)) {
    const r = read(e, text)
    if (r) return r
  }
  return null
}
/** A member of a family as it comes, before anyone chose its colour. */
export function memberOf(fam: string, kind: string, seed = 1): Recipe {
  if (FAMILIES[fam].of === 'tools') return recipeOf(kind, seed)
  const e = ENGINES.furniture
  return { v: e.v, engine: e.id, seed, values: settled(e, fitAll(e.rows, { ...usual(e.rows), kind })) }
}
/** References that were chosen: `fam:toilet` for all acts with one, `act:drink/R` for this need of this act alone. */
export type Refs = Record<string, Recipe>
/** (what is some of another family is chosen for all of that one: whoever lights a pipe smokes it too) */
export const famKey = (need: Need) => `fam:${FAMILIES[need.fam].among ?? need.fam}`
export const actKey = (act: Act, need: Need) => `act:${act.id}/${need.key}`
/** What was chosen for this need, for the act before the family; none: nobody chose. */
export const chosenIn = (refs: Refs, act: Act, need: Need): Recipe | undefined => [refs[actKey(act, need)], refs[famKey(need)]].find((r) => r && isOf(need.fam, r))
/** The same with the project's own choices behind it (`own`: those of whoever looks). */
export const chosenFor = (act: Act, need: Need, own: Refs = {}): Recipe | undefined => chosenIn(own, act, need) ?? chosenIn(REFS as Refs, act, need)
/** What somebody of this number keeps to of such a family; none: of this one nobody keeps to a kind. */
function keptTo(need: Need, seed?: number): Recipe | undefined {
  const fam = FAMILIES[need.fam].among ?? need.fam
  return seed !== undefined && FAMILIES[fam].keeps ? memberOf(fam, dice(seed).of(`keeps ${fam}`).pick(FAMILIES[fam].kinds), seed) : undefined
}
/** What they keep to, where it is of this need's family. */
export function theirs(need: Need, seed?: number): Recipe | undefined {
  const r = keptTo(need, seed)
  return r && isOf(need.fam, r) ? r : undefined
}
/** Is this act done with what they keep to, or with what was chosen for them? A flame is for no water pipe. */
export const suits = (act: Act, own: Refs, seed: number): boolean =>
  needsOf(act).every((n) => {
    const kept = own[famKey(n)] ?? (REFS as Refs)[famKey(n)] ?? keptTo(n, seed)
    return !FAMILIES[n.fam].among || !!chosenFor(act, n, own) || !kept || isOf(n.fam, kept)
  })
/** The reference for a need: what was chosen, or what somebody of this number keeps to, or the thing the act names, or the
 *  first of its family. */
export const refOf = (act: Act, need: Need, own: Refs = {}, seed?: number): Recipe => chosenFor(act, need, own) ?? theirs(need, seed) ?? memberOf(need.fam, need.what ?? FAMILIES[need.fam].kinds[0])

/** The piece whoever does this stands before, and its edge: how high it is and how far in front of their feet (metres; for
 *  `Mover.before`). The piece's middle is `back` behind the edge. `leaf`: the door they open, apart from it, and its handle
 *  (./open.ts, `Swung`, says where such a piece stands). None: it needs no piece, or one sits on it. */
export function pieceFor(act: Act, own: Refs = {}): { recipe: Recipe; thing: Thing; rim: number; front: number; back: number; leaf?: { door: Thing; handle: Mark } } | null {
  const need = needsOf(act).find((n) => n.at === 'stand' && FAMILIES[n.fam].of === 'furniture' && FAMILIES[n.fam].kinds.length)
  if (!need) return null
  const recipe = refOf(act, need, own)
  const apart = act.opens ? ajar(recipe.values, recipe.seed) : null
  const thing = apart?.body ?? thingOf(recipe)
  // (what is higher than a chest is over it, not its edge: a stove's hood, a mirror)
  const solids = (thing.solids ?? []).filter((q) => q.at[1] + q.half[1] < 1.2)
  return {
    recipe,
    thing,
    rim: Math.max(0, ...solids.map((q) => q.at[1] + q.half[1])),
    front: act.needs?.far ?? 0.34,
    back: Math.max(0, ...solids.map((q) => q.at[2] + q.half[2])),
    ...(apart && { leaf: apart }),
  }
}
/** What whoever does this sits on, and where on it one sits, for one alone who has no place yet. (Who only sits, or does
 *  over a seat what needs none, has a chair as anyone.) */
export function seatFor(act: Act | undefined, sit: Act, own: Refs = {}): { recipe: Recipe; thing: Thing; at: V3 } {
  const of = (a: Act) => needsOf(a).find((n) => n.at === 'sit' && FAMILIES[n.fam].of === 'furniture')
  const [a, need] = act && of(act) ? [act, of(act)!] : [sit, of(sit)!]
  const recipe = refOf(a, need, own)
  const thing = thingOf(recipe)
  // (of a place for many, the middle one)
  const at = (thing.marks ?? []).filter((m) => m.kind === 'sit').sort((p, q) => Math.abs(p.at[0]) - Math.abs(q.at[0]))[0]?.at
  return { recipe, thing, at: at ?? [0, 0.45, 0] }
}
