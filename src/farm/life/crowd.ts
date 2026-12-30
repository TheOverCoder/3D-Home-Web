import { seen, type Gaze, type Notice, type Seen } from '../../life/notice'
import type { Move } from '../../life/rows'
import { CHARACTERS, type Character } from '../../life/temper'
import type { Parts } from '../../lib/sculpt'
import { PersonRig, type PersonLook } from '../../models/person'
import { bodyAt, lifeNotice, seenAs, type BodyRow, type Out } from './bodies'
import { mannerOf, poseByLife, posed, type Manner, type Posed } from './pose'

// A few bodies that live by the brain, kept together: put where their lists have them, noticing the player, posed and
// written into a crowd's parts (the buyers': crowdGuests in src/farm/Visitors.tsx), so none costs a draw of their own.
// The strollers and the visiting neighbours are each one of these.

export interface CrowdRow extends BodyRow {
  look: PersonLook
  /** the traits of the person whose day they live (how readily they greet) */
  traits: readonly string[]
  kid?: true
  /** who they are, as it is seen in how they move (src/life/temper.ts) */
  character?: Character
}
interface Body {
  row: CrowdRow
  rig: PersonRig
  kept: Posed
  manner?: Manner
  out: Out | null
  /** a greeting asked for by hand (a wave to the player), in place of the rule's own */
  hello: Gaze | null
}
/** How long a wave asked for by hand lasts (s). */
const HELLO = 2.4

export class LifeCrowd {
  readonly bodies: Body[]
  private readonly notice: Notice
  private readonly sees: Seen[]
  private readonly me: [number, number] = [0, 0]
  /** `room`: may a body stand here (a step aside is taken only onto such ground); `dry`: where one of two side by
   *  side may be */
  constructor(
    rows: readonly CrowdRow[],
    private readonly room: (x: number, z: number) => boolean,
    private readonly dry?: (x: number, z: number) => boolean,
  ) {
    this.bodies = rows.map((row) => {
      const rig = new PersonRig(row.look)
      return { row, rig, kept: posed(rig), manner: row.character && mannerOf(CHARACTERS[row.character].temper), out: null, hello: null }
    })
    this.notice = lifeNotice(rows, (k, side) => {
      const o = this.bodies[k].out
      if (!o) return false
      const [c, s] = [Math.cos(o.here.yaw), Math.sin(o.here.yaw)]
      const [x, z] = [o.x + c * side, o.z - s * side]
      return this.room(x, z) && this.room(x + s, z + c)
    })
    this.sees = this.bodies.map(seen)
  }
  /** Everyone where their lists have them at `t` (seconds, as the lists count them); `shown`: who is here at all. */
  place(lists: Readonly<Record<string, readonly Move[]>> | null, t: number, shown: (row: CrowdRow) => boolean = () => true) {
    for (const b of this.bodies) b.out = lists && shown(b.row) ? bodyAt(b.row, lists, t, this.dry) : null
  }
  /** One frame: who notices the player (at `me`; `t`: seconds that run on with their day, so that nothing begins while
   *  it stands still), everyone that `draws` posed and written into `parts`. How many were. */
  step(parts: Parts, t: number, dt: number, me: { x: number; z: number }, draws: (o: Out) => boolean) {
    ;[this.me[0], this.me[1]] = [me.x, me.z]
    this.bodies.forEach((b, k) => seenAs(this.sees[k], b.out, b.out?.here.yaw ?? 0))
    this.notice.step(t, this.me, this.sees)
    const drawn = { all: 0, bare: 0, seated: 0 }
    this.bodies.forEach((b, k) => {
      if (b.hello && t >= b.hello.until) b.hello = null
      if (!b.out || !draws(b.out)) return
      poseByLife(b.rig, b.kept, b.out, t, dt, k * 1.9, b.hello ?? this.notice.of(k), me, b.manner)
      b.rig.write(parts)
      drawn.all++
      if (b.row.look.basket === false) drawn.bare++
      if (b.row.look.seated) drawn.seated++
    })
    return drawn
  }
  /** Everyone posed where they are at once (a spec asks between two frames). */
  settle(t: number) {
    for (const b of this.bodies) if (b.out) poseByLife(b.rig, b.kept, b.out, t, 1, 0, null, null, b.manner)
  }
  /** Body `k` waves to the player now. */
  hello(k: number, t: number) {
    this.bodies[k].hello = { from: t, until: t + HELLO, does: 'wave', side: 0 }
  }
  /** Where each who is out is now. */
  now() {
    return this.bodies.flatMap((b) => {
      if (!b.out) return []
      const { here } = b.out
      return [
        {
          id: b.row.id,
          x: b.out.x,
          z: b.out.z,
          heading: here.yaw,
          pose: !here.walks && here.move.seat !== undefined ? 'sit' : 'stand',
          act: here.walks ? 'walk' : (here.move.act ?? 'stand'),
          walking: here.walks,
        },
      ]
    })
  }
  /** What each does about the player now: who looks, nods or waves. */
  gaze(t: number) {
    return this.bodies.flatMap((b, k) => {
      const g = b.hello ?? this.notice.of(k)
      return b.out && t < g.until ? [{ id: b.row.id, does: g.does, side: g.side }] : []
    })
  }
}
