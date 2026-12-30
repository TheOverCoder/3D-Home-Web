import { Group, type Object3D } from 'three'
import type { Stage } from '../../people/creator/stage'
import type { InHands } from '../../people/engine/hands'
import type { Values } from '../base/rows'
import { build, discard, type Built } from '../base/thing'
import { ACTS } from '../motion/acts'
import type { Mover } from '../motion/mover'
import { FAMILIES, kindIn, needsOf, refOf, thingOf, type Refs } from '../motion/needs'

// Where the behaviour tab meets the part that is still written by others, the live swap of things. Until it is there, a small
// stand-in of the same shape.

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
