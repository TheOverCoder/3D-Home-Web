import { Group, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three'
import { box, cuboid } from '../../../src/models/boxes'
import { Shape, type V3 } from '../../../src/lib/sculpt'
import { build, type Thing } from '../../engines/base/thing'
import { usual } from '../../engines/base/rows'
import { piecesOf } from '../../engines/base/wear'
import nature from '../../engines/nature/engine'
import { tree } from '../../engines/nature/tree'
import { Weather } from '../../engines/place/weather'
import { World, type Thing as WorldThing } from '../world'
import { JUG, type Bench } from './bench'
import { cm, type Claim, type Run, type Scene } from './shape'

// The scenes of a place: what holds what, how thick a limb is for what it bears, rain. In the engines that build places.

export type Place = Run & { /** what stands there, built */ root: Group; /** how wet all is (the page tells the materials, a picture at a time) */ wet?: () => number }

const WOOD: V3 = [0.5, 0.31, 0.17]
const CLAY: V3 = [0.72, 0.36, 0.22]
type Piece = [name: string, lo: V3, hi: V3]
/** Posts, a shelf on them and a jug on the shelf: each a piece of one thing, and only the posts stand on the ground. */
function shelf(posts: Piece[]): { thing: Thing; all: Piece[] } {
  const all: Piece[] = [...posts, ['shelf', [-0.45, 0.9, -0.16], [0.45, 0.94, 0.16]], ['jug', [0.14, 0.94, -0.08], [0.3, 1.14, 0.08]]]
  const wood = new Shape()
  const clay = new Shape()
  for (const [name, a, b] of all) (name === 'jug' ? clay : wood).add(cuboid(box(a[0], b[0], a[1], b[1], a[2], b[2]), { color: name === 'jug' ? CLAY : WOOD }))
  return { thing: { parts: { wood: { shape: wood, is: 'wood' }, clay: { shape: clay, is: 'clay' } }, size: [0.5, 1.2, 0.2] }, all }
}
const post = (name: string, x: number): Piece => [name, [x - 0.05, 0, -0.05], [x + 0.05, 0.9, 0.05]]
const holds = (id: string, kind: string, says: string, posts: Piece[], stays: boolean): Scene<Bench> => ({
  id,
  of: 'hold',
  kind,
  name: 'מה מחזיק את מה',
  says,
  secs: 2.6,
  make: () => {
    const { thing, all } = shelf(posts)
    const p = piecesOf(thing)
    p.loose.fill(1)
    // (which of its pieces is which, by where it is)
    const of = ([, a, b]: Piece) => p.part.findIndex((_, n) => [0, 1, 2].every((t) => Math.abs(p.lo[n * 3 + t] - a[t]) < 0.01 && Math.abs(p.hi[n * 3 + t] - b[t]) < 0.01))
    // (what the law of support holds is held; what it lets go is a thing like any other, and falls by the other laws)
    const world = new World([
      { id: 'ground', is: 'stone', kg: 1, size: [0.9, 0.1, 0.6], at: [0, -0.1, 0], held: true, earth: true },
      ...all.map(([name, a, b]): WorldThing => {
        const [size, at] = [a.map((v, t) => (b[t] - v) / 2), a.map((v, t) => (b[t] + v) / 2)] as [number[], number[]]
        return {
          id: name,
          held: true,
          at: at as [number, number, number],
          ...(name === 'jug' ? { ...JUG, size: [0.08, 0.1] } : { is: 'wood', kg: name === 'shelf' ? 4 : 3, size: size as [number, number, number], touch: 60 }),
        }
      }),
    ])
    const [first] = posts
    const [board, jug] = ['shelf', 'jug'].map((n) => world.of(n))
    const from = [board.at.y, jug.at.y]
    let stood = true
    return {
      world,
      looks: { jug: 'jug' },
      step: (dt) => {
        if (world.time > 1) {
          p.gone[of(first)] = 1
          world.of(first[0]).broken = true
        }
        for (const q of all.slice(posts.length)) {
          const b = world.of(q[0])
          if (!b.held || p.held(of(q))) continue
          b.held = false
          if (world.time <= 1) stood = false
        }
        world.run(dt)
      },
      claims: (): Claim[] => {
        const fell = from[0] - board.at.y
        return [
          { says: 'לפני זה הכול עומד', ok: stood && of(first) >= 0, got: stood ? 'עומד' : 'נפל', needs: [] },
          ...(stays
            ? [{ says: 'המדף נשאר: העמוד שבאמצע עוד מחזיק אותו', ok: fell < 0.01, got: fell < 0.01 ? 'עומד' : `נפל ${cm(fell)}`, needs: [] } satisfies Claim]
            : [
                { says: 'בלי העמוד המדף נופל', ok: fell > 0.8, got: fell > 0.01 ? `נפל ${cm(fell)}` : 'נשאר באוויר', needs: ['support', 'gravity', 'inertia'] } satisfies Claim,
                { says: 'והכד נופל איתו', ok: from[1] - jug.at.y > 0.7, got: `נפל ${cm(from[1] - jug.at.y)}`, needs: ['support', 'gravity', 'inertia'] } satisfies Claim,
              ]),
        ]
      },
    }
  },
})
const HOLD = [
  holds('hold', 'עמוד אחד', 'מדף על עמוד, וכד על המדף. אחרי שנייה העמוד נעלם, והם נופלים.', [post('post', 0)], false),
  holds('hold-2', 'שני עמודים', 'עוד עמוד בצד. אחרי שנייה הצדדי נעלם, ומה שנשאר באמצע מחזיק.', [post('side', -0.36), post('post', 0)], true),
]

const trees = (id: string, kind: string, tall: number, seed: number): Scene<Place> => ({
  id,
  of: 'tree',
  kind,
  name: 'עובי ענפים',
  says: 'כל ענף עבה לפי מה שהוא נושא: הגזע עבה, והקצוות דקים.',
  secs: 2,
  make: () => {
    const t = tree({ ...usual(nature.rows), kind: 'tree', bare: true, tall }, seed)
    const s = t.parts.wood.shape
    // (how thick the pipes are, by their triangles' short sides: in the top quarter, and in the bottom one)
    const wide = (from: number, to: number) => {
      let [sum, n] = [0, 0]
      for (let k = 0; k < s.i.length; k += 3) {
        const at = [0, 1, 2].map((j) => new Vector3().fromArray(s.p, s.i[k + j] * 3))
        if (at[0].y < from * t.size[1] || at[0].y > to * t.size[1]) continue
        sum += Math.min(at[0].distanceTo(at[1]), at[1].distanceTo(at[2]), at[2].distanceTo(at[0]))
        n++
      }
      return sum / Math.max(1, n)
    }
    const thin = wide(0, 0.25) / wide(0.75, 1)
    const { root } = build(t)
    return {
      root,
      step: () => {},
      claims: () => [{ says: 'הענפים למעלה דקים מהגזע', ok: thin > 1.8, got: thin > 1 ? `פי ${thin.toFixed(1)} דקים` : 'עבים כמו הגזע', needs: ['branch'] }],
    }
  },
})
const TREE = [trees('tree', 'גבוה', 1, 5), trees('tree-2', 'צעיר', 0.5, 9)]

const rains = (id: string, kind: string, says: string, hard: number, stops: boolean): Scene<Place> => ({
  id,
  of: 'rain',
  kind,
  name: 'גשם',
  says,
  secs: 8,
  make: () => {
    const root = new Group()
    const ground = new MeshStandardMaterial({ color: '#6f655a', roughness: 0.95 })
    const floor = new Mesh(new PlaneGeometry(4, 4).rotateX(-Math.PI / 2), ground)
    floor.receiveShadow = true
    root.add(floor)
    const w = new Weather(root, ground)
    const [eye, ahead] = [new Vector3(0, 1.6, 5), new Vector3(0, -0.3, -1).normalize()]
    let [time, most] = [0, 0]
    return {
      root,
      wet: () => w.wet,
      step: (dt) => {
        time += dt
        w.rain = stops && time > 4 ? 0 : hard
        // (twice as fast as a real shower, to be seen)
        w.step(dt * 2, eye, ahead)
        most = Math.max(most, w.wet)
      },
      claims: () => [
        { says: 'הרצפה נרטבת', ok: most > 0.5 * hard, got: `${Math.round(most * 100)}% רטוב`, needs: ['wet'] },
        ...(stops
          ? [{ says: 'וכשהגשם נפסק היא מתייבשת לאט', ok: w.wet < most * 0.95 && w.wet > 0, got: `נשאר ${Math.round(w.wet * 100)}%`, needs: ['wet'] } satisfies Claim]
          : [{ says: 'ולכן היא מבריקה יותר', ok: ground.roughness < 0.95 - 0.3 * hard, got: `חספוס ${ground.roughness.toFixed(2)} במקום 0.95`, needs: ['wet'] } satisfies Claim]),
      ],
    }
  },
})
const RAIN = [
  rains('rain', 'חזק', 'יורד גשם. הרצפה נרטבת לאט, ונעשית כהה ומבריקה.', 1, false),
  rains('rain-2', 'טפטוף', 'גשם חלש: הרצפה נרטבת פחות.', 0.35, false),
  rains('rain-3', 'נפסק', 'גשם באמצע נפסק, והרצפה מתייבשת לאט.', 1, true),
]
export const PLACE_SCENES: readonly Scene<Run>[] = [...HOLD, ...TREE, ...RAIN]
