import { CHARACTERS, type Character } from '../../../src/life/temper'
import { oldEnough, tagOf, TAGS, type Aged, type Tags } from '../../../src/life/tags'
import { dice } from '../../../src/lib/dice'
import { Group, type Object3D } from 'three'
import type { Stage } from '../../people/creator/stage'
import type { InHands } from '../../people/engine/hands'
import { heights, type Figure } from '../../people/engine/people'
import type { Values } from '../base/rows'
import { build, discard, type Built } from '../base/thing'
import type { Act } from '../motion/act'
import { ACTS } from '../motion/acts'
import type { Mover } from '../motion/mover'
import { kilosOf, strongIn } from '../motion/load'
import { FAMILIES, kindIn, needsOf, refOf, thingOf, type Refs } from '../motion/needs'

// Where the behaviour tab meets the parts that others write. Until each is there, a small stand-in of the same shape: to
// join one, its stand-in goes and its name is exported from its own file.

// ── the person: src/life/who.ts (stand-in) ──
export type Body = { age: number; height: number; heights: readonly [number, number, number]; kg: number; weight: number; muscle: number; she: boolean; strong: number }
export type Why = 'hand' | 'body' | 'age' | 'character' | 'dice' | { tag: string }
export type Sheet = {
  seed: number
  body: Body
  strength: number
  build: string
  tall: string
  character: Character | null
  likes: readonly { tag: string; how: number; why: Why }[]
}
export type Hand = {
  body?: Partial<Pick<Body, 'age' | 'height' | 'weight' | 'muscle'>>
  strength?: number
  character?: Character | null
  tags?: Record<string, number>
  off?: string[]
}
const LEVELS = [20, 28, 37, 44, 53, 64, 78, 96, 130]
export function sheetOf(seed: number, body: Body, hand: Hand = {}): Sheet {
  const d = dice(seed).of('who')
  const likes: { tag: string; how: number; why: Why }[] = []
  for (const t of TAGS as readonly { id: string; on: string }[]) {
    if (t.on === 'act') continue
    const own = hand.tags?.[t.id]
    const by = (t.id === 'food' && body.weight > 0.6) || ((t.id === 'sport' || t.id === 'looks') && body.muscle > 0.6)
    if (own) likes.push({ tag: t.id, how: own, why: 'hand' })
    else if (hand.off?.includes(t.id)) continue
    else if (by || d.of(t.id).yes(0.15)) likes.push({ tag: t.id, how: 1, why: by ? 'body' : 'dice' })
  }
  const all = Object.keys(CHARACTERS) as Character[]
  return {
    seed,
    body,
    strength: hand.strength ?? 1 + LEVELS.filter((k) => body.strong >= k).length,
    build: body.weight > 0.5 ? 'גדול' : body.muscle > 0.5 ? 'שרירי' : body.weight < -0.4 ? 'רזה' : 'רגיל',
    tall: '',
    character: hand.character !== undefined ? hand.character : d.of('is').yes(0.4) ? d.of('is').of('which').pick(all) : null,
    likes: likes.filter((l) => oldEnough(body, { tags: [l.tag] })),
  }
}
export function chanceOf(s: Sheet, act: Act): { share: number; why: Why | string | null } {
  const l = s.likes.find((q) => (act.tags as readonly string[] | undefined)?.includes(q.tag))
  return { share: l ? 2.5 : 1, why: l ? { tag: l.tag } : null }
}
export const tagsOf = (s: Sheet): Tags & Aged => Object.fromEntries(s.likes.map((l) => [l.tag, l.how]))
export { tagOf }

// ── the tags of the acts: ../motion/tagged.ts ──
export const actsWith = (tags: readonly string[]): Act[] => [...ACTS.values()].filter((a) => tags.every((t) => (a.tags as readonly string[] | undefined)?.includes(t)))

// ── the person as a body: lab/engines/life/who.ts (stand-in) ──
export const bodyOf = (f: Figure): Body => ({
  age: f.age,
  height: f.height,
  heights: heights(f.age, f.frame),
  kg: kilosOf(f),
  weight: f.weight,
  muscle: f.muscle,
  she: f.frame < 0.5,
  strong: strongIn(f),
})
/** What a hand set of the body, laid over a thrown figure. */
export function handed(h: Hand, f: Figure): Partial<Figure> {
  const b = h.body ?? {}
  const age = b.age ?? f.age
  const [lo, , hi] = heights(age, f.frame)
  const [a, , c] = heights(f.age, f.frame)
  const k = Math.max(0, Math.min(1, (f.height - a) / (c - a)))
  return { ...b, height: Math.max(lo, Math.min(hi, b.height ?? lo + (hi - lo) * k)) }
}

// ── the things of an act: the stage, the hands and the seat go by what was chosen (stand-in) ──
const ownOf = (id: string, refs: Refs) => {
  const act = ACTS.get(id)
  const need = act && needsOf(act).find((n) => FAMILIES[n.fam].of === 'tools')
  if (!act || !need) return null
  const r = refOf(act, need, refs)
  return { what: kindIn(r), seed: r.seed }
}
export const give = (stage: Stage, refs: Refs) => stage.carry(ownOf(stage.how.act as string, refs))
export const hold = (hands: InHands, act: string, seed: number, refs: Refs) => hands.ask(act, seed, ownOf(act, refs))
/** The seat of whoever sits, in the scene. */
export class Under {
  readonly root = new Group()
  seat = 0
  private built: Built | null = null
  private back = 0
  constructor(into: Object3D, how: Values, refs: Refs) {
    into.add(this.root)
    const act = ACTS.get(how.act as string)
    const need = act && needsOf(act).find((n) => n.at === 'sit' && FAMILIES[n.fam].of === 'furniture')
    if (!need) return
    const t = thingOf(refOf(act, need, refs))
    const sit = t.marks?.find((m) => m.kind === 'sit')
    this.built = build(t)
    this.root.add(this.built.root)
    this.seat = sit?.at[1] ?? 0.45
    this.back = sit?.at[2] ?? 0
  }
  step(m: Mover) {
    this.root.position.z = -m.sitBack() - this.back
  }
  drop() {
    this.root.removeFromParent()
    if (this.built) discard(this.built)
  }
}
