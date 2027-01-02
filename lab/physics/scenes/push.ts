import { Vector3 } from 'three'
import { G } from '../formulas'
import { PHYS, type MatterId } from '../matters'
import { World } from '../world'
import { people, type PeopleScene } from './body'
import { cm } from './shape'

// Someone pushes a thing with both hands, harder and harder until it goes, and then only as much as it asks. Nothing says what the
// thing does: a push at a place, its weight, its matter and the floor's. It stays, slides or falls over by them.

/** who pushes: their weight, and what their feet hold on any floor they can walk on (of their weight) */
const [KG, FEET] = [58, 0.7]
/** how fast the push grows (newtons a second), and how fast they go with it (metres a second) */
const [GROWS, GOES] = [110, 0.5]
/** from the middle of the body to the hands; and who is to push hard stands farther back and leans in, so that their weight
 *  pushes too: by the lever, push × height of the hands = weight × how far back. More than so much the arms do not reach */
const [REACH, BACK] = [0.42, 0.2]
const FROM = 1
type What = { kind: string; says: string; floor: MatterId; kg: number; wide: number; tall: number; at: number; does: 'slides' | 'falls' | 'stays'; look: string }
const KINDS: What[] = [
  { kind: 'ארגז', says: 'היא דוחפת ארגז של 40 קילו, חזק יותר ויותר. הוא עומד, משתחרר פתאום, ומשם קל יותר להמשיך.', floor: 'wood', kg: 40, wide: 1, tall: 0.95, at: 0.75, does: 'slides', look: 'crate' },
  { kind: 'ארון גבוה', says: 'אותה דחיפה למעלה, על ארון צר וגבוה. הוא לא מחליק אלא מתהפך.', floor: 'wood', kg: 40, wide: 0.45, tall: 1.5, at: 1.15, does: 'falls', look: 'crate' },
  { kind: 'ארון על קרח', says: 'אותו ארון ואותה דחיפה, על קרח. עכשיו הוא מחליק ולא מתהפך, כי הרצפה לא מחזיקה אותו למטה.', floor: 'ice', kg: 40, wide: 0.45, tall: 1.5, at: 1.15, does: 'slides', look: 'crate' },
  { kind: 'כבד מדי', says: 'ארגז של 120 קילו. הרצפה מחזיקה אותו חזק יותר ממה שהרגליים שלה מחזיקות, והוא לא זז.', floor: 'wood', kg: 120, wide: 1, tall: 0.95, at: 0.75, does: 'stays', look: 'crate' },
] // prettier-ignore
const newtons = (f: number) => `${Math.round(f)} ניוטון`
const near = (a: number, b: number, by: number) => Math.abs(a - b) <= by * Math.abs(b)

const pushes = (k: number): PeopleScene => {
  const o = KINDS[k]
  const [hw, hh] = [o.wide / 2, o.tall / 2]
  return people(
    k ? `push-${k + 1}` : 'push',
    'דוחפת ארגז',
    o.says,
    o.does === 'stays' ? 5 : 4.6,
    [{ body: 'slim', says: 'plain', how: { act: 'push' } }],
    ([a]) => {
      const back = REACH + Math.min(BACK, (Math.min(PHYS.wood.stick, PHYS[o.floor].stick) * o.kg * o.at) / KG)
      const w = new World([
        { id: 'floor', is: o.floor, kg: 1, size: [3, 0.1, 0.8], at: [1.2, -0.1, 0], held: true, earth: true },
        { id: 'it', is: 'wood', kg: o.kg, size: [hw, hh, 0.35], at: [hw, hh, 0], touch: 900 },
      ])
      const it = w.of('it')
      const [at, force, face] = [new Vector3(-hw, o.at - hh, 0), new Vector3(), new Vector3()]
      a.mover.ground = 'leads'
      Object.assign(a.mover.place, { x: -back, z: 0, yaw: Math.PI / 2 })
      let [t, f, went, easy, n, lean, was] = [0, 0, 0, 0, 0, 0, 0]
      const start = it.at.x
      const turned = () => Math.acos(Math.min(1, new Vector3(0, 1, 0).applyQuaternion(it.q).y)) * (180 / Math.PI)
      return {
        each: (_, dt) => {
          t += dt
          face.copy(at).applyQuaternion(it.q).add(it.at)
          const over = turned()
          // (what falls over is let go of)
          const on = t > 0.15 && over < 9
          for (const s of [0, 1]) a.mover.meets[s] = on ? { at: [face.x - 0.012, face.y, s ? 0.17 : -0.17], palm: [1, 0, 0], w: Math.min(1, (t - 0.15) / 0.5), fi: 0.05, sw: 0.35 } : null
          // (once it goes she comes nearer: on the way the back is not bent so far)
          a.mover.go(on && t > FROM ? Math.max(0, it.v.x + 2 * (face.x - (went ? REACH : back) - a.mover.place.x)) : 0)
        },
        meets: {
          looks: { it: o.look, floor: 'board' },
          struck: {
            world: w,
            step: (dt) =>
              w.run(dt, () => {
                if (t < FROM || turned() > 9) return
                const v = it.v.x
                if (!went && v > 0.05) went = f
                // (until it goes, more and more, as far as the feet hold; then as much as keeps it going)
                f = Math.max(0, Math.min(FEET * KG * G, f + (went ? o.kg * (12 * (GOES - v) - (v - was) * 480) : GROWS) / 120))
                was = v
                if (went && t > 3.6) [easy, n] = [easy + f, n + 1]
                w.push(it, at, force.set(f, 0, 0))
                if (!lean && turned() > 0.1) lean = f
              }),
          },
        },
        claims: () => {
          const [A, B] = [PHYS.wood, PHYS[o.floor]]
          const mu = Math.min(A.grip, B.grip)
          const holds = Math.min(A.stick, B.stick) * o.kg * G
          const tips = (o.kg * G * hw) / o.at
          const moved = it.at.x - start
          if (o.does === 'stays')
            return [{ says: `הוא לא זז: צריך ${newtons(holds)}, והרגליים שלה מחזיקות ${newtons(FEET * KG * G)}`, ok: Math.abs(moved) < 0.01, got: `זז ${cm(moved)}`, needs: ['grip', 'start'] }]
          if (o.does === 'falls')
            return [
              { says: `הוא מתחיל להתהפך בערך ב־${newtons(tips)}, כמו בנוסחה`, ok: near(lean, tips, 0.25), got: lean ? newtons(lean) : 'לא התהפך', needs: ['gravity', 'turn'] },
              { says: 'הוא מתהפך ולא מחליק', ok: turned() > 60 && it.at.y > 0.1, got: `נטוי ${Math.round(turned())} מעלות`, needs: ['gravity', 'turn', 'grip', 'contact'] },
            ]
          return [
            { says: `הוא מתחיל לזוז בערך ב־${newtons(holds)}, כמו בנוסחה`, ok: near(went, holds, 0.15), got: went ? newtons(went) : 'לא זז', needs: ['gravity', 'grip', 'start'] },
            { says: `ואז מספיקים ${newtons(mu * o.kg * G)} כדי להמשיך`, ok: n > 0 && near(easy / n, mu * o.kg * G, 0.1), got: n ? newtons(easy / n) : 'לא זז', needs: ['gravity', 'grip'] },
            { says: 'הוא מחליק ולא מתהפך', ok: moved > 0.5 && turned() < 4, got: `זז ${cm(moved)}, נטוי ${turned().toFixed(1)} מעלות`, needs: ['contact'] },
          ] // prettier-ignore
        },
      }
    },
    { of: 'push', kind: o.kind },
  )
}
export const PUSH = KINDS.map((_, k) => pushes(k))
