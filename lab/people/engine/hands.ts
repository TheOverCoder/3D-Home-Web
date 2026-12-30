import type { Object3D } from 'three'
import { build, discard, type Built, type Mark, type Thing } from '../../engines/base/thing'
import { ACTS, carryOf, inHand, workOf, type Mover } from '../../engines/motion/engine'
import { liftOf } from '../../engines/motion/load'
import { handleOf, leafAt, Opener } from '../../engines/motion/open'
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

/** What is taken from behind a door, by what the door is of: small things one hand carries. */
const TAKEN: Record<string, string> = { fridge: 'apple', cupboards: 'bread', counter: 'rag', chest: 'rag', sideboard: 'letter', nightstand: 'letter' }
/** Someone who opens a door or a drawer of the place, takes something from behind it, shuts it, and the next time puts it
 *  back (../../engines/motion/open.ts). The door is a thing of its own (../../engines/furniture/doors.ts), drawn here and
 *  moved with the hand; one who does not reach the handle stands there and lets it be. */
export class Opening {
  readonly opener: Opener | null
  private door: Built | null = null
  constructor(
    readonly person: Person,
    readonly mover: Mover,
    readonly hands: InHands,
    /** the door's handle (a mark of the place), the door itself made apart, what it is a door of */
    o: { handle: Mark; door?: Thing; of?: string; way?: number },
    /** where the door is drawn: the place's own frame */
    into: Object3D,
    seed = 1,
    /** how they stand between two rounds of it (an act) */
    readonly between: string | null = null,
  ) {
    const h = handleOf(o.handle)
    const what = TAKEN[o.of ?? ''] ?? 'apple'
    const carry = carryOf(what)
    if (o.door) into.add((this.door = build(o.door)).root)
    // (their size is asked: before the first step)
    mover.meet(person)
    this.opener = !h
      ? null
      : new Opener(
          mover,
          h,
          {
            door: (k) => {
              if (!this.door || !this.opener) return
              const at = leafAt(this.opener.handle.moves, k)
              this.door.root.position.set(...at.at)
              this.door.root.rotation.y = at.turn
            },
            // (in the hand that went in for it; put back, they stand as they stood)
            took: (has) => {
              mover.do(has ? carry : between, { left: has && this.opener?.at.hand === 'R', again: true })
              hands.ask(has ? carry : between, seed, has ? { what, seed } : null)
            },
          },
          0,
          o.way,
        )
    if (this.opener?.can) mover.put(this.opener.at.x, this.opener.at.z, this.opener.at.yaw, mover.place.y)
  }
  /** Before the mover's own step. */
  step(dt: number) {
    this.opener?.tick(dt)
  }
  drop() {
    if (this.door) {
      this.door.root.removeFromParent()
      discard(this.door)
    }
    this.door = null
  }
}
