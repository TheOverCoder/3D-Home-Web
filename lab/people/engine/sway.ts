import { Bone, Matrix4, Skeleton, Vector3 } from 'three'
import { BONES } from '../bones'
import type { V3 } from '../sdf'
import { Cage, type Hung } from './cage'
import { Cuffs, type Tube } from './cuff'
import { Locks } from './locks'
import { Press } from './press'
import type { Skin } from './skin'
import type { Hairs } from './strands'
import type { Tress } from './tress'

// What hangs from a person swings: a skirt and a coat's tails (cage.ts), long hair (locks.ts), the open ends of trousers and
// sleeves (cuff.ts). Here they are one thing to whoever draws the person.

export class Sway {
  /** wind (metres a second, the world's) */
  wind = new Vector3()
  readonly bones: Bone[] = []
  constructor(
    /** a corner's share: how much of the strand before it and after it, and which */
    readonly share: Uint8Array,
  ) {}
  /** the round of whoever wears it: what hair and a sack in the arms lie on */
  skin: Skin | null = null
  /** The hair, to be measured. */
  locks: Locks | null = null
  /** The same hair near by: single hairs, each by the book, and their drawing. `close`: it is they that are seen. */
  hairs: Hairs | null = null
  tress: Tress | null = null
  close = true
  /** How its tips moved from where the head would have them, the longest any of it is, and the deepest (for a test). */
  get hair() {
    return (this.close && this.hairs ? this.hairs : this.locks)!.look()
  }
  /** Tells of the hair: its corners, the head's own middle and how big it is against the middle one (before `hang`). */
  add(at: number[], P: Float32Array, BI: Uint8Array, BW: Uint8Array, axis: V3, loose: (x: number, y: number, z: number) => number, joints: Hung['joints'], size: number) {
    this.locks = Locks.of(at, P, BI, BW, axis, loose, this.share, BONES.length, joints, size, this.skin)
  }
  /** The bones the shader reads what swings from: they carry only ways to go, no turn. */
  bonesNow(): Bone[] {
    for (const q of [this.locks, this.cage, this.cuffs, this.press]) if (q) this.bones.push(...q.bones)
    return this.bones
  }
  get some() {
    return this.bones.length > 0
  }
  /** Still, where it was sculpted (after a jump to another place). */
  reset() {
    if (this.locks) this.locks.fresh = true
    if (this.hairs) this.hairs.fresh = true
    this.cage?.reset()
    this.cuffs?.reset()
  }
  /** What hangs from the hips (its corners' bones are written anew). */
  hang(h: Hung) {
    this.cage = Cage.of(h, BONES.length + (this.locks?.bones.length ?? 0))
  }
  /** The open ends of trousers and sleeves, a part each (after `hang`). */
  ends(tubes: Tube[], skin: ArrayLike<number>, joints: Hung['joints'], P: Float32Array, BI: Uint8Array, BW: Uint8Array) {
    this.cuffs = new Cuffs(tubes, skin, joints, P, BI, BW, this.share, BONES.length + (this.locks?.bones.length ?? 0) + (this.cage?.bones.length ?? 0))
  }
  private cuffs: Cuffs | null = null
  /** What their arms press in of what they wear (after `ends`); `own`: each corner's (press.ts). */
  presses(own: Uint8Array, joints: Hung['joints'], BI: Uint8Array) {
    this.press = new Press(own, joints, BI, BONES.length + [this.locks, this.cage, this.cuffs].reduce((n, q) => n + (q?.bones.length ?? 0), 0))
  }
  press: Press | null = null
  /** the cloth that hangs from the hips, to be measured */
  cage: Cage | null = null
  /** How far what they wear held each of their hands off (the world's metres; left, right). */
  get gives(): Cage['off'] | null {
    return this.cage?.off ?? null
  }
  lend(hands: Cage['lent']) {
    if (this.cage) this.cage.lent = hands
  }
  /** What they sit or lie on, besides the ground: a skirt lies there too. */
  set on(k: 'chair' | 'lie' | null) {
    if (this.cage) this.cage.on = k
  }
  /** Someone drew them without a step: cloth is where the body is all the same. */
  follow(s: Skeleton) {
    this.cage?.follow(s)
    this.press?.step(s)
    if (this.hairs && this.close) {
      this.hairs.follow(s)
      this.tress?.tell()
    }
  }
  /** One frame, after the pose and its matrices. `near` false: seen from afar, cloth only lies where it should. */
  step(s: Skeleton, dt: number, near = true) {
    this.cage?.step(s, dt, near, this.wind.x, this.wind.y, this.wind.z)
    this.cuffs?.step(s, dt, near)
    if (this.hairs && this.close) this.hairs.step(s, dt, this.wind)
    else if (near) this.locks?.step(s, dt, this.wind, (b) => this.m.multiplyMatrices(s.bones[b].matrixWorld, s.boneInverses[b]))
  }
  private readonly m = new Matrix4()
}

/** A person's bones: what hangs is in its place whenever they are drawn, stepped or not. */
export class Dressed extends Skeleton {
  constructor(
    private readonly sway: Sway,
    bones: Bone[],
    inverses: Matrix4[],
  ) {
    super(bones, inverses)
  }
  override update() {
    this.sway?.follow(this)
    super.update()
  }
}
