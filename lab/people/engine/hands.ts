import { build, discard, type Built } from '../../engines/base/thing'
import { ACTS, carryOf, inHand, workOf, type Mover } from '../../engines/motion/engine'
import { liftOf } from '../../engines/motion/load'
import { TOOL_NAMES, toolOf } from '../../engines/tools/engine'
import type { Person } from './assemble'
import { forHand, Holding } from './hold'

// Everything a person's act asks to have in the hands (a plate and a spoon, a jug and a cup), and what stands under them
// (a stool to milk on). Whoever moves people calls `ask` when what they do changes, and `step` after every pose.

/** The act for a thing they have: to work with it, or over a walk or a seat, only to carry it. */
export function actFor(what: string, going: boolean): string {
  const use = workOf(what)
  const a = use ? ACTS.get(use) : undefined
  return a && (!going || a.upper) ? a.id : carryOf(what)
}
export class InHands {
  private things: { hold: Holding; what: string }[] = []
  private under: Built | null = null
  constructor(
    readonly person: Person,
    readonly mover: Mover,
  ) {}
  /** Has now what this act holds; `own`: a thing of theirs, in the place of the act's when it is one like it. */
  ask(act: string | null, seed = 1, own: { what: string; seed: number } | null = null) {
    this.drop()
    const a = act ? ACTS.get(act) : undefined
    const holds = a?.holds ?? []
    // (an act that carries takes whatever they have)
    const mine =
      own && TOOL_NAMES.includes(own.what) && (holds.some((h) => h.what === own.what) || act === carryOf(own.what) || act === workOf(own.what) || act === liftOf(ACTS.get(carryOf(own.what))))
    const same = holds.findIndex((h) => h.what === own?.what)
    const at = mine ? Math.max(0, same) : -1
    for (const [k, h] of holds.entries()) {
      const what = k === at ? own!.what : h.what
      if (!TOOL_NAMES.includes(what)) continue
      const held = forHand(toolOf(what, k === at ? own!.seed : seed), this.person.info.tall)
      if (!k) this.mover.has(held, what)
      const first = this.mover.holdsIn
      this.things.push({ hold: new Holding(this.person, held, build(held), h.hand === 'both' || !k ? first : first === 'R' ? 'L' : 'R'), what })
    }
    if (!holds.length) this.mover.has(null)
    if (a?.on) {
      const t = forHand(toolOf(a.on, seed), this.person.info.tall)
      this.under = build(t)
      const f = this.mover.figure
      if (a.seat) this.under.root.scale.y = (a.seat * f.k * f.tall) / t.size[1]
      this.person.root.add(this.under.root)
    }
  }
  step() {
    for (const { hold, what } of this.things) {
      hold.step()
      inHand(hold, this.mover, what)
    }
    if (this.under) this.under.root.position.z = -this.mover.sitBack()
  }
  drop() {
    for (const { hold } of this.things) {
      hold.drop()
      discard(hold.built)
    }
    this.things = []
    if (this.under) {
      this.person.root.remove(this.under.root)
      discard(this.under)
      this.under = null
    }
  }
}
