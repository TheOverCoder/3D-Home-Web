import { Vector3, type Object3D } from 'three'
import { build, discard, type Built, type Mark, type Thing } from '../../engines/base/thing'
import { backOf } from '../../engines/motion/figure'
import { ACTS, carryOf, inHand, onGround, sideOf, workOf, type Mover } from '../../engines/motion/engine'
import { heldFor } from '../../engines/motion/any'
import { liftOf } from '../../engines/motion/load'
import { handleOf, leafAt, Opener } from '../../engines/motion/open'
import { chosenFor, chosenIn, FAMILIES, isOf, kindIn, mayHave, mayTake, needsOf, refOf, theirs, thingOf, type Need, type Refs } from '../../engines/motion/needs'
import { recipeOf, TOOL_NAMES, type Held } from '../../engines/tools/engine'
import type { Recipe } from '../../engines/base/engine'
import type { Person } from './assemble'
import { forHand, Holding } from './hold'
import { Hose } from './hose'
import { Smoke, smokes } from './smoke'

// Everything a person's act asks to have in the hands (a plate and a spoon, a jug and a cup), and what stands under them
// (a stool to milk on) or by them (an ashtray, a water pipe, a piece of wall). Whoever moves people calls `ask` when what they do changes, and `step` after every pose.

/** The act for a thing they have: to work with it, or over a walk or a seat, only to carry it. */
export function actFor(what: string, going: boolean): string {
  const use = workOf(what)
  const a = use ? ACTS.get(use) : undefined
  return a && (!going || a.upper) ? a.id : carryOf(what)
}
/** a thing of theirs, by its name and its look's number */
export type Own = { what: string; seed: number }
export class InHands {
  private things: { hold: Holding; what: string; fire?: Object3D; flame?: true; smoke?: Smoke; hose?: Hose }[] = []
  private under: Built | null = null
  /** what they do something at, where the place has none of its own */
  private by: { built: Built; wall: boolean } | null = null
  /** what they were last given things for */
  private asked: { act: string | null; seed: number; own: Own | Recipe | null; more: { refs: Refs; age: number; placed: boolean; bare: boolean } } | null = null
  /** nobody is near enough to see smoke drift */
  far = false
  constructor(
    public person: Person,
    readonly mover: Mover,
  ) {}
  /** The same one in other clothes: what they have in the hands goes over to those. */
  wear(person: Person) {
    this.drop()
    this.person = person
    if (this.asked) this.ask(this.asked.act, this.asked.seed, this.asked.own, this.asked.more)
  }
  /** Has now what this act holds, each thing by its family: what was chosen for it (`refs`), or a thing of theirs that is
   *  one like it (`own`), or the act's own in a look by `seed`. Asked again while the act goes on, only the things change.
   *  `age`: theirs; who does not say it gets nothing that is for grown people only. */
  ask(
    act: string | null,
    seed = 1,
    own: Own | Recipe | null = null,
    {
      refs = {},
      age = 0,
      placed = false,
      bare = false,
    }: { refs?: Refs; age?: number; /** they are in a place that has walls */ placed?: boolean; /** with nothing in the hands: only how they move */ bare?: boolean } = {},
  ) {
    this.asked = { act, seed, own, more: { refs, age, placed, bare } }
    this.drop()
    const a = act ? ACTS.get(act) : undefined
    // (in a place what stays on the ground is the place's own)
    const holds = bare ? [] : (a?.holds ?? []).filter((h) => !(h.stays && placed))
    const needs = a ? needsOf(a) : []
    const mine = own && ('what' in own ? TOOL_NAMES.includes(own.what) && recipeOf(own.what, own.seed) : own)
    const what = mine && kindIn(mine)
    // (an act that carries takes whatever they have)
    const like = mine ? holds.findIndex((_, k) => isOf(needs[k].fam, mine)) : -1
    const at = like < 0 && what && (act === carryOf(what) || act === workOf(what) || act === liftOf(ACTS.get(carryOf(what))) || (holds[0]?.hand === 'both' && a!.group === 'carry')) ? 0 : like
    for (const [k, h] of holds.entries()) {
      const r = chosenIn(refs, a!, needs[k]) ?? (k === at && mine ? mine : (chosenFor(a!, needs[k]) ?? theirs(needs[k], seed) ?? (TOOL_NAMES.includes(h.what) && recipeOf(h.what, seed))))
      const may = r && mayTake(r, age)
      if (!k) this.mover.has(null)
      if (!r || !may) continue
      const held = heldFor(r, this.person.info.tall)
      if (!k && h.hand !== 'mouth') this.mover.has(held, kindIn(r))
      const what = kindIn(r)
      const built = build(held)
      const hold = new Holding(this.person, held, built, sideOf(this.mover, h, k))
      this.things.push({
        hold,
        what,
        fire: built.root.getObjectByName('fire'),
        ...(held.flame && { flame: true }),
        ...(smokes(what) && { smoke: new Smoke(hold, this.mover, what) }),
        ...(held.hose && { hose: new Hose(hold, this.mover, chosenIn(refs, a!, WATER)) }),
      })
    }
    // (what is in the lips stays as it is to the head: a flame goes to its other end)
    const lip = this.things.find((t) => t.hold.side === 'mouth')?.hold
    const end = lip && (lip.held.burns ?? lip.held.mouth?.at)
    this.mover.lights = lip && end ? (this.person.bones.head.worldToLocal(lip.group.localToWorld(new Vector3(...end))).toArray() as [number, number, number]) : null
    this.mover.tall = null
    const goes = needs.find((n) => n.at === 'stand')
    if (a?.needs?.place && goes && mayHave(goes.fam, age)) {
      const wall = goes.fam === 'wall'
      // (what leaves no ash needs no tray)
      if (wall ? !placed : this.things.some((t) => FAMILIES.ash.kinds.includes(t.what))) {
        // (a piece's size: half its width, its height, half its depth)
        const thing = thingOf(refOf(a, goes, refs))
        this.by = { built: build(thing), wall }
        if (!wall) this.mover.tall = thing.marks?.find((m) => m.kind === 'top')?.at[1] ?? thing.size[1]
        else this.by.built.root.position.z = -backOf(this.mover.figure) * this.mover.figure.tall - thing.size[2]
        this.person.root.add(this.by.built.root)
      }
    }
    if (!holds.length) this.mover.has(null)
    if (a?.on) {
      const need = needs.find((n) => n.at === 'sit')!
      const t = forHand(thingOf(chosenFor(a, need, refs) ?? recipeOf(a.on, seed)) as Held, this.person.info.tall)
      this.under = build(t)
      const f = this.mover.figure
      if (a.seat) this.under.root.scale.y = (a.seat * f.k * f.tall) / t.size[2]
      this.person.root.add(this.under.root)
    }
  }
  step(dt = 1 / 60) {
    // (one act went on into the next by itself, as who lit it smokes it: its own things)
    const { asked, mover } = this
    if (asked?.act && mover.act && mover.act.id !== asked.act && mover.act.id === ACTS.get(asked.act)?.next) this.ask(mover.act.id, asked.seed, asked.own, asked.more)
    const { act, through } = mover
    for (const { hold, what, fire, flame, smoke, hose } of this.things) {
      onGround(hold, this.mover, what)
      hold.step(dt)
      inHand(hold, this.mover, what)
      const lit = !act?.lit || (through >= act.lit[0] && through < act.lit[1])
      if (fire && hold.held.burns) fire.visible = lit
      if (fire && flame) fire.visible = this.atLips(hold)
      if (smoke) {
        smoke.mesh.visible = !this.far
        if (!this.far) smoke.step(lit)
      }
      hose?.step()
    }
    const at = this.by && !this.by.wall ? this.mover.standsAt() : null
    if (at) this.by!.built.root.position.set(at[0], 0, at[2])
    if (this.under) this.under.root.position.z = -this.mover.sitBack()
  }
  /** A flame burns only by what it is to light. */
  private atLips({ group, held, person }: Holding) {
    group.updateWorldMatrix(true, false)
    const far = person.bones.head.localToWorld(LIPS.set(...this.mover.figure.lips)).distanceTo(group.localToWorld(AT.set(...held.flame!)))
    return far < 0.17 * person.info.tall
  }
  drop() {
    for (const { hold, smoke, hose } of this.things) {
      smoke?.drop()
      hose?.drop()
      hold.drop()
      discard(hold.built)
    }
    this.things = []
    if (this.under) {
      this.person.root.remove(this.under.root)
      discard(this.under)
      this.under = null
    }
    if (this.by) {
      this.by.built.root.removeFromParent()
      discard(this.by.built)
      this.by = null
    }
  }
}
const [LIPS, AT] = [new Vector3(), new Vector3()]
/** the water pipe at a hose's other end, as a need of its own */
const WATER: Need = { key: 'water', fam: 'waterpipe', at: 'stand', label: FAMILIES.waterpipe.label }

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
