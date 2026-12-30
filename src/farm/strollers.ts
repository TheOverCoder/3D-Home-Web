import { wet } from '../data/stroll'
import { Notice, type Seen } from '../life/notice'
import { read, type Here } from '../life/read'
import type { Move } from '../life/rows'
import type { PersonLook } from '../models/person'

// The people out on the street and in the brook's park, as they are drawn: a body each (a couple is two, side by
// side), with a look of their own (a roll of the people engine on dice of their own: `steadyLook`). What they do is not
// here: each lives a small day of their own by the farm's hour, written by the living world's brain (src/life) out of
// the rows in src/farm/life/rows.ts, on the ground of src/farm/life/world.ts, kept by src/farm/life/clock.ts. Life only:
// they buy nothing, say nothing, are never saved, and none of them goes east of the car park's far end, so the buyers'
// line and the market's shoppers never meet them. Pure: src/farm/strollPeople.ts draws them with the buyers' crowd.

export interface Stroller {
  id: string
  /** whose day they live (a person of src/farm/life/rows.ts), and how far to that one's left they are (m): the couple
   *  are one in the brain's eyes, a third of a metre to either side of where it has them */
  who: string
  side: number
  /** the dice their look is rolled on, and the traits fixed over the roll */
  seed: number
  over: Partial<PersonLook>
}

/** Anyone may sit down on a bench (the legs that sit well), and none carries a basket (their hands are their own). */
const FREE = { basket: false, seated: true } as const

export const STROLLERS: readonly Stroller[] = [
  { id: 'couple-a', who: 'couple', side: 0.33, seed: 7411, over: { ...FREE, sex: 'f', hat: true, shirt: '#e9d9a6', trousers: '#5b6f8a' } },
  { id: 'couple-b', who: 'couple', side: -0.33, seed: 7423, over: { ...FREE, sex: 'm', hat: false, shirt: '#4f7f6a', trousers: '#3a3f4a' } },
  { id: 'sitter', who: 'sitter', side: 0, seed: 7451, over: { ...FREE, sex: 'f', hat: 'beanie', shirt: '#7a5fa8', trousers: '#3b4252' } },
  { id: 'jogger', who: 'jogger', side: 0, seed: 7477, over: { ...FREE, sex: 'm', hat: 'cap', shirt: '#e8552e', trousers: '#2b3140' } },
  { id: 'passer', who: 'passer', side: 0, seed: 7489, over: { ...FREE, sex: 'm', hat: false, shirt: '#3f6fb0', trousers: '#6a5a48' } },
  { id: 'visitor', who: 'visitor', side: 0, seed: 7507, over: { ...FREE, sex: 'f', hat: false, shirt: '#d98a9c', trousers: '#4a5568' } },
  { id: 'walker', who: 'walker', side: 0, seed: 7517, over: { ...FREE, sex: 'm', hat: true, shirt: '#f0efe8', trousers: '#5a6b48' } },
  { id: 'feeder', who: 'feeder', side: 0, seed: 7529, over: { ...FREE, sex: 'm', hat: 'cap', shirt: '#8a7a5c', trousers: '#4a4438' } },
  { id: 'runner', who: 'runner', side: 0, seed: 7541, over: { ...FREE, sex: 'f', hat: false, shirt: '#2fa3a0', trousers: '#2a2e3a' } },
  { id: 'student', who: 'student', side: 0, seed: 7559, over: { ...FREE, sex: 'f', hat: false, shirt: '#f2c14e', trousers: '#39507a' } },
  { id: 'owl', who: 'owl', side: 0, seed: 7573, over: { ...FREE, sex: 'm', hat: 'beanie', shirt: '#4b4f63', trousers: '#2c2c34' } },
  { id: 'nurse', who: 'nurse', side: 0, seed: 7583, over: { ...FREE, sex: 'f', hat: false, shirt: '#bfe0e6', trousers: '#5f7f8c' } },
  { id: 'gardener', who: 'gardener', side: 0, seed: 7591, over: { ...FREE, sex: 'm', hat: true, shirt: '#6f8f4e', trousers: '#5b4a3a' } },
]

/** A stroller at a moment: where their own middle is, and what the brain has them at (src/life/read.ts). */
export type Out = { x: number; z: number; here: Here }

/** Where a stroller is at `t` (seconds, as their lists count them); null while they are not seen (at home, past the
 *  street's far end) or have no list. */
export function strollerAt(s: Stroller, lists: Readonly<Record<string, readonly Move[]>>, t: number): Out | null {
  const l = lists[s.who]
  if (!l?.length) return null
  const here = read(l, t)
  if (here.hidden) return null
  // (to their left: people look to +z at turn 0)
  const [cx, cz] = [Math.cos(here.yaw), -Math.sin(here.yaw)]
  const by = s.side && s.side + shift(here.x, here.z, cx, cz, Math.abs(s.side))
  return { x: here.x + cx * by, z: here.z + cz * by, here }
}
/** Two side by side where the water is at the path's edge: how far the pair moves over (to the left, m) so that both
 *  are dry — the least that will do, in small steps, none where there is room. */
function shift(x: number, z: number, cx: number, cz: number, half: number): number {
  const dry = (by: number) => !wet(x + cx * by, z + cz * by, 0.08)
  for (let k = 0; k <= 8; k++) for (const c of k ? [k * 0.05, -k * 0.05] : [0]) if (dry(c + half) && dry(c - half)) return c
  return 0
}

// ── They notice the player (the rule: src/life/notice.ts) ──

/** How readily each looks and greets, in the rule's own words: who knows everybody is warm, who is deep in something
 *  is quiet. */
const MANNER: Readonly<Record<string, string>> = { chatty: 'warm', birds: 'warm', bookish: 'quiet', busy: 'quiet' }
/** What is played with something in the hands, or sitting deep in it: no hand is raised from it. */
const HANDS_FULL = ['read', 'eat', 'drink', 'phone', 'feed']

/** The rule for the strollers, in their rows' order. Nothing stands between them and the player that hides one from
 *  the other (the park is open), and a step aside is only taken where `room` says the paving goes on. */
export function strollNotice(traits: (who: string) => readonly string[], room: (k: number, side: number) => boolean): Notice {
  return new Notice(
    { n: 0, boxes: [] },
    STROLLERS.map((s) => ({ id: s.id, traits: traits(s.who).map((t) => MANNER[t] ?? '') })),
    room,
  )
}
/** A stroller as the rule sees them now (written into `o`). */
export function seenAs(o: Seen, out: Out | null, yaw: number) {
  o.away = !out
  if (!out) return
  const { here } = out
  ;[o.x, o.z, o.yaw, o.speed] = [out.x, out.z, yaw, here.walks ? here.speed : 0]
  o.full = !here.walks && (!!here.move.scene || HANDS_FULL.includes(here.move.act ?? ''))
  o.spoken = false
}
