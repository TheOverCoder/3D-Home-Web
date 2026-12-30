import * as THREE from 'three'
import { build } from '../base/thing'
import { FOLD, foldsOf } from '../furniture/folding'
import type { Design } from '../furniture/looks'
import { smooth } from '../motion/math'

// What moves at a folding screen (../furniture/folding.ts) while somebody changes clothes behind it. Its two folds come out
// of their corners and shut its fourth side; what they had on is thrown over the top; and what they put on comes down over
// the head from raised hands (the act `change`, by the same clock). The clothes become others in the middle of that (`SWAP`
// of src/life/wears.ts), while the garment hides all of them from above and the screen from every side: whoever looks, from
// wherever, sees one who is dressed, a garment, and one who is dressed.

/** when the folds are shut and open again, when the old thing flies over the top, when the new one comes down (0 to 1) */
const SHUT = [0.02, 0.09, 0.86, 0.94] as const
const THROWN = [0.25, 0.33, 0.8, 0.86] as const
const DOWN = { from: 0.36, over: 0.44, till: 0.56, gone: 0.64 } as const
/** how wide the garment falls, and how long it is (metres): over the shoulders of anyone, down to the hips */
const GOWN = [0.4, 0.95] as const

/** how tall the body is that all are made from */
const HEIGHT = 1.72

const cloth = () => new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide })
/** A garment as it falls over someone: shut above, wide and wavy below; its top at 0, as long as it is 1. */
function gown() {
  const line = [[0, 0], [0.4, -0.02], [0.62, -0.1], [0.75, -0.35], [0.88, -0.7], [1, -1]] // prettier-ignore
  const g = new THREE.LatheGeometry(
    line.map(([x, y]) => new THREE.Vector2(x, y)),
    22,
  )
  const p = g.attributes.position
  for (let k = 0; k < p.count; k++) {
    const a = Math.atan2(p.getZ(k), p.getX(k))
    const low = -p.getY(k)
    const r = 1 + 0.07 * low * Math.sin(a * 7)
    p.setXYZ(k, p.getX(k) * r, p.getY(k), p.getZ(k) * r)
  }
  g.computeVertexNormals()
  return g
}
/** A thing thrown over the edge of a leaf: some of it hangs on each side. */
function thrown() {
  const [n, w, r] = [20, 0.17, 0.035]
  const g = new THREE.PlaneGeometry(1, 1, 6, n)
  const p = g.attributes.position
  for (let k = 0; k < p.count; k++) {
    const u = 0.5 - p.getY(k)
    const x = p.getX(k)
    // (up the inner side, over the top, down the outer: longer there)
    const s = u * 0.95 - 0.36
    const over = Math.max(-1, Math.min(1, s / 0.06))
    const y = -Math.max(0, Math.abs(s) - 0.06) + 0.018 * Math.cos((over * Math.PI) / 2)
    p.setXYZ(k, x * 2 * w * (1 + 0.25 * Math.abs(s)) + 0.02 * Math.sin(u * 9), y, r * Math.sin((over * Math.PI) / 2) + 0.012 * Math.sin(x * 14) * Math.min(1, Math.abs(s) * 6))
  }
  g.computeVertexNormals()
  return g
}

export class Folds {
  readonly root = new THREE.Group()
  private readonly sides: THREE.Group[] = []
  private readonly old = new THREE.Mesh(thrown(), cloth())
  private readonly next = new THREE.Mesh(gown(), cloth())
  constructor(D: Design, seed: number, [x, z, turn]: readonly [number, number, number], floor: number) {
    const { root } = this
    root.position.set(x, floor, z)
    root.rotation.y = turn
    const thing = foldsOf(D, seed)
    for (const s of [-1, 1]) {
      const g = new THREE.Group()
      const leaf = build(thing).root
      if (s > 0) leaf.rotation.y = Math.PI
      g.add(leaf)
      g.position.set(s * (FOLD.x + 0.005), 0, FOLD.z)
      root.add(g)
      this.sides.push(g)
    }
    this.old.position.set(FOLD.x + FOLD.thick / 2, FOLD.h, 0.08)
    this.old.rotation.y = Math.PI / 2
    root.add(this.old, this.next)
    this.at(null)
  }
  /** As it is at a moment: `u` how far through the change (0 to 1; null: nobody changes), `tall` their size
   *  beside the body all are made from, and the colours of what they take off and put on. */
  at(u: number | null, tall = 1, was = '#c9b99a', now = '#c9b99a') {
    const shut = u === null ? 0 : smooth(SHUT[0], SHUT[1], u) * (1 - smooth(SHUT[2], SHUT[3], u))
    // (drawn aside they stand folded in their corners)
    for (const g of this.sides) g.scale.set(0.1 + 0.9 * shut, 1, 1 + 0.7 * (1 - shut))
    const over = u === null ? 0 : smooth(THROWN[0], THROWN[1], u) * (1 - smooth(THROWN[2], THROWN[3], u))
    this.old.visible = over > 0.01
    if (this.old.visible) {
      // (it comes from inside, over the edge)
      this.old.scale.set(1, 0.25 + 0.75 * over, 1)
      this.old.position.y = FOLD.h + 0.22 * Math.sin(Math.PI * over) * (u! < 0.5 ? 1 : 0)
      this.old.material.color.set(was)
    }
    const on = u !== null && u > DOWN.from && u < DOWN.gone
    this.next.visible = on
    if (!on) return
    this.next.material.color.set(now)
    // (open over the raised hands, down over all of them while the clothes change, and on to the hips, where it is worn)
    const wide = smooth(DOWN.from, DOWN.over, u) * (1 - smooth(DOWN.till, DOWN.gone, u))
    const high = HEIGHT * tall
    const top = high * (1.32 - 0.27 * smooth(DOWN.from + 0.02, DOWN.over, u) - 0.45 * smooth(DOWN.till - 0.02, DOWN.gone, u))
    this.next.position.set(0, top, 0)
    this.next.scale.set(GOWN[0] * (0.45 + 0.55 * wide), GOWN[1] * (0.25 + 0.75 * wide), GOWN[0] * (0.4 + 0.6 * wide))
  }
}
