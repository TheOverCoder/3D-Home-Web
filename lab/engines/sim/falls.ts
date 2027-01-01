import { Group, Vector3, type SkinnedMesh } from 'three'
import { build, discard, type Built } from '../base/thing'
import type { Recipe } from '../base/engine'
import { boxOf, heldOf, matterIn } from '../motion/any'
import type { Mannequin } from '../motion/figure'
import type { Mover } from '../motion/mover'
import { LIMBS, Struck } from '../motion/struck'
import { outOf, World, type Body } from '../../physics/world'

// Anything at all comes down on somebody while they do what they do, by the laws (../../physics): it stops on the body itself,
// the body gives by what was pushed into it, and where it was too much for their feet they step. For the simulator: the
// very same is measured without a picture (`measured`) and then seen.

/** how high over them it is let go (metres), and how close beside the head it comes down on a shoulder */
const [HIGH, CLOSE] = [0.35, 0.015]
/** up to so many kilos it may come down on the head, too */
const LIGHT = 1
/** so long it is before it falls, and all of it (seconds) */
const WAITS = 0.25
export const FALLS_FOR = 3
const EARTH = { id: 'ground', is: 'stone', kg: 1, size: [4, 0.1, 4], at: [0, -0.1, 0], held: true, earth: true } as const
const [P, Q, N] = [new Vector3(), new Vector3(), new Vector3()]

export class Falls {
  /** what is drawn of it; empty until `show` */
  readonly root = new Group()
  readonly struck: Struck
  private readonly it: Body
  private built: Built | null = null
  private t = 0
  /** did it reach them, and the deepest it ever was in a limb (metres) */
  met = false
  deep = 0
  /** when that was (seconds from the beginning) */
  at = 0
  constructor(
    private readonly who: Mannequin,
    mover: Mover,
    kilos: number,
    readonly thing: Recipe,
    mesh?: SkinnedMesh,
  ) {
    const world = new World([EARTH])
    this.struck = new Struck(who, world, kilos, mesh)
    this.struck.goes = (x, z) => mover.slip(x, z)
    const held = heldOf(thing)
    const { half } = boxOf(held)
    const head = world.of('skull')
    const shoulder = world.of('shoulderL')
    const on = held.kg <= LIGHT
    const x = on ? head.at.x : head.at.x + head.size.x + half[0] + CLOSE
    const top = on ? head.at.y + head.size.y : shoulder.at.y + shoulder.size.x
    this.it = world.add({ id: 'it', is: matterIn(thing), kg: held.kg, size: half, at: [x, top + HIGH + half[1], on ? head.at.z : world.of('armL').at.z], touch: 1e4 })
    world.heard = (a, b) => {
      if ((a === 'it' || b === 'it') && a !== 'ground' && b !== 'ground') this.met = true
    }
  }
  show(): this {
    const held = heldOf(this.thing)
    const { at } = boxOf(held)
    this.built = build(held)
    this.built.root.position.set(-at[0], -at[1], -at[2])
    this.root.add(this.built.root)
    this.lay()
    return this
  }
  private lay() {
    this.root.position.copy(this.it.at)
    this.root.quaternion.copy(this.it.q)
  }
  /** After the mover's own step. */
  step(dt: number) {
    this.who.root!.updateMatrixWorld(true)
    this.t += dt
    if (this.t < WAITS || !dt) return
    this.struck.step(dt)
    this.who.root!.updateMatrixWorld(true)
    if (this.met) {
      const deep = this.inside()
      if (deep > this.deep) [this.deep, this.at] = [deep, this.t]
    }
    this.lay()
  }
  /** How deep it is in the limb it is deepest in, now. */
  private inside(): number {
    const { it } = this
    const back = it.q.clone().invert()
    let most = 0
    for (const { id } of LIMBS) {
      const b = this.struck.world.of(id)
      const line = b.form === 'rod' ? b.size.y - b.size.x : 0
      for (let k = -1; k <= 1; k += 0.25) {
        P.copy(Q.set(0, k * line, 0).applyQuaternion(b.q)).add(b.at)
        if (P.distanceTo(it.at) > it.reach + b.size.x) continue
        most = Math.max(most, b.size.x - outOf(it, P.sub(it.at).applyQuaternion(back), N, null))
      }
    }
    return most
  }
  get steps() {
    return this.struck.balance.steps
  }
  drop() {
    if (this.built) discard(this.built)
    this.root.removeFromParent()
  }
}
/** The same with nobody looking: whoever does `act` so, and it comes down on them. */
export function measured(who: Mannequin, mover: Mover, kilos: number, thing: Recipe): { met: boolean; deep: number; at: number; steps: number; knees: number } {
  mover.ground = 'leads'
  mover.step(who, 0, 0)
  who.root!.updateMatrixWorld(true)
  const f = new Falls(who, mover, kilos, thing)
  let knees = 0
  for (let t = 0; t < FALLS_FOR; t += 1 / 60) {
    mover.step(who, t, 1 / 60)
    f.step(1 / 60)
    knees = Math.max(knees, f.struck.recoil.look().knees)
  }
  return { met: f.met, deep: f.deep, at: f.at, steps: f.steps, knees }
}
