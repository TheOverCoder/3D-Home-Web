import { Group, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three'
import { box, cuboid } from '../../../src/models/boxes'
import { Shape, type V3 } from '../../../src/lib/sculpt'
import { build, type Thing } from '../../engines/base/thing'
import { usual } from '../../engines/base/rows'
import { piecesOf } from '../../engines/base/wear'
import nature from '../../engines/nature/engine'
import { tree } from '../../engines/nature/tree'
import { Weather } from '../../engines/place/weather'
import { G } from '../formulas'
import { on } from '../switch'
import { cm, type Claim, type Run, type Scene } from './shape'

// The scenes of a place: what holds what, how thick a limb is for what it bears, rain. In the engines that build places.

export type Place = Run & { /** what stands there, built */ root: Group; /** how wet all is (the page tells the materials, a picture at a time) */ wet?: () => number }

const WOOD: V3 = [0.5, 0.31, 0.17]
const CLAY: V3 = [0.72, 0.36, 0.22]
/** A post, a shelf on it and a jug on the shelf: three pieces, and only the post stands on the ground. */
function shelf(): Thing {
  const wood = new Shape()
  wood.add(cuboid(box(-0.05, 0.05, 0, 0.9, -0.05, 0.05), { color: WOOD }))
  wood.add(cuboid(box(-0.45, 0.45, 0.9, 0.94, -0.16, 0.16), { color: WOOD }))
  const clay = new Shape()
  clay.add(cuboid(box(0.16, 0.34, 0.94, 1.18, -0.09, 0.09), { color: CLAY }))
  return { parts: { wood: { shape: wood, is: 'wood' }, clay: { shape: clay, is: 'clay' } }, size: [0.5, 1.2, 0.2] }
}
export const HOLD: Scene<Place> = {
  id: 'hold',
  name: 'מה מחזיק את מה',
  says: 'מדף על עמוד, וכד על המדף. אחרי שנייה העמוד נעלם.',
  secs: 2.4,
  make: () => {
    const t = shelf()
    const p = piecesOf(t)
    p.loose.fill(1)
    const root = new Group()
    const names: string[] = p.part.map((_, n) => (p.hi[n * 3 + 1] < 0.92 ? 'post' : p.lo[n * 3 + 1] < 0.92 ? 'shelf' : 'jug'))
    const shown = new Map<string, Group>()
    const looks: [string, V3, V3, V3][] = [
      ['post', [-0.05, 0, -0.05], [0.05, 0.9, 0.05], WOOD],
      ['shelf', [-0.45, 0.9, -0.16], [0.45, 0.94, 0.16], WOOD],
      ['jug', [0.16, 0.94, -0.09], [0.34, 1.18, 0.09], CLAY],
    ]
    for (const [name, a, b, color] of looks) {
      const one = build({ parts: { [name]: { shape: cuboid(box(a[0], b[0], a[1], b[1], a[2], b[2]), { color }), is: name === 'jug' ? 'clay' : 'wood' } }, size: [1, 1, 1] })
      shown.set(name, one.root)
      root.add(one.root)
    }
    const of = (n: string) => names.indexOf(n)
    const low = { shelf: 0.9, jug: 0.94 }
    const fell = { shelf: 0, jug: 0 }
    const speed = { shelf: 0, jug: 0 }
    let [time, stood] = [0, true]
    return {
      root,
      step: (dt) => {
        time += dt
        if (time > 1) p.gone[of('post')] = 1
        shown.get('post')!.visible = time <= 1
        for (const k of ['shelf', 'jug'] as const) {
          const free = !p.held(of(k))
          if (free && time <= 1) stood = false
          if (!free) continue
          if (on('gravity')) speed[k] += G * dt
          // (the jug comes down on the shelf, as it stood)
          fell[k] = Math.min(low.shelf, fell[k] + speed[k] * dt)
          shown.get(k)!.position.y = -fell[k]
        }
      },
      claims: (): Claim[] => [
        { says: 'כל עוד העמוד שם, הכול עומד', ok: stood && names.length === 3, got: stood ? 'עומד' : 'נפל', needs: [] },
        { says: 'בלי העמוד המדף והכד נופלים', ok: fell.shelf > 0.8 && fell.jug > 0.8, got: fell.jug > 0 ? `נפלו ${cm(fell.jug)}` : 'נשארו באוויר', needs: ['support', 'gravity'] },
      ],
    }
  },
}

export const TREE: Scene<Place> = {
  id: 'tree',
  name: 'עובי ענפים',
  says: 'כל ענף עבה לפי מה שהוא נושא: הגזע עבה, והקצוות דקים.',
  secs: 2,
  make: () => {
    const t = tree({ ...usual(nature.rows), kind: 'tree', bare: true }, 5)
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
}

export const RAIN: Scene<Place> = {
  id: 'rain',
  name: 'גשם',
  says: 'יורד גשם. הרצפה נרטבת לאט, ונעשית כהה ומבריקה.',
  secs: 8,
  make: () => {
    const root = new Group()
    const ground = new MeshStandardMaterial({ color: '#6f655a', roughness: 0.95 })
    const floor = new Mesh(new PlaneGeometry(4, 4).rotateX(-Math.PI / 2), ground)
    floor.receiveShadow = true
    root.add(floor)
    const w = new Weather(root, ground)
    const [eye, ahead] = [new Vector3(0, 1.6, 5), new Vector3(0, -0.3, -1).normalize()]
    return {
      root,
      wet: () => w.wet,
      step: (dt) => {
        w.rain = 1
        // (twice as fast as a real shower, to be seen)
        w.step(dt * 2, eye, ahead)
      },
      claims: () => [
        { says: 'הרצפה נרטבת', ok: w.wet > 0.9, got: `${Math.round(w.wet * 100)}% רטוב`, needs: ['wet'] },
        { says: 'ולכן היא מבריקה יותר', ok: ground.roughness < 0.6, got: `חספוס ${ground.roughness.toFixed(2)} במקום 0.95`, needs: ['wet'] },
      ],
    }
  },
}
export const PLACE_SCENES: readonly Scene<Place>[] = [HOLD, TREE, RAIN]
