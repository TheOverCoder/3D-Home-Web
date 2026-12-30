import { Notice, type Seen } from '../../life/notice'
import { read, type Here } from '../../life/read'
import type { Move } from '../../life/rows'

// A body that lives somebody's day of the living world's brain (src/life): where it is at a moment, and how the rule
// for noticing the player (src/life/notice.ts) sees it. For the strollers and the visiting neighbours alike. Pure.

export interface BodyRow {
  id: string
  /** whose day they live (a person of the brain's), and how far to that one's left they are (m): two who are one in
   *  the brain's eyes walk a third of a metre to either side of where it has them */
  who: string
  side: number
}

/** A body at a moment: where their own middle is, and what the brain has them at (src/life/read.ts). */
export type Out = { x: number; z: number; here: Here }

/** Where a body is at `t` (seconds, as their lists count them); null while they are not seen (at home, past the far
 *  end of their way) or have no list. `dry`: where one of two side by side may be. */
export function bodyAt(s: Pick<BodyRow, 'who' | 'side'>, lists: Readonly<Record<string, readonly Move[]>>, t: number, dry: (x: number, z: number) => boolean = () => true): Out | null {
  const l = lists[s.who]
  if (!l?.length) return null
  const here = read(l, t)
  if (here.hidden) return null
  // (to their left: people look to +z at turn 0)
  const [cx, cz] = [Math.cos(here.yaw), -Math.sin(here.yaw)]
  const by = s.side && s.side + shift(here.x, here.z, cx, cz, Math.abs(s.side), dry)
  return { x: here.x + cx * by, z: here.z + cz * by, here }
}
/** Two side by side where the water is at the path's edge: how far the pair moves over (to the left, m) so that both
 *  are dry — the least that will do, in small steps, none where there is room. */
function shift(x: number, z: number, cx: number, cz: number, half: number, dry: (x: number, z: number) => boolean): number {
  const ok = (by: number) => dry(x + cx * by, z + cz * by)
  for (let k = 0; k <= 8; k++) for (const c of k ? [k * 0.05, -k * 0.05] : [0]) if (ok(c + half) && ok(c - half)) return c
  return 0
}

// ── They notice the player (the rule: src/life/notice.ts) ──

/** How readily each looks and greets, in the rule's own words: who knows everybody is warm, who is deep in something
 *  is quiet. */
const MANNER: Readonly<Record<string, string>> = { chatty: 'warm', birds: 'warm', neighbour: 'warm', bookish: 'quiet', busy: 'quiet' }
/** What is played with something in the hands, or deep in it: no hand is raised from it. */
const HANDS_FULL = ['read', 'eat', 'drink', 'phone', 'feed', 'pet', 'tend', 'post']

/** The rule for a few bodies, in their order. Nothing stands between them and the player that hides one from the
 *  other (they are out in the open), and a step aside is only taken where `room` says the ground goes on. */
export function lifeNotice(rows: readonly { id: string; traits: readonly string[]; kid?: true }[], room: (k: number, side: number) => boolean): Notice {
  return new Notice(
    { n: 0, boxes: [] },
    rows.map((s) => ({ id: s.id, traits: s.traits.map((t) => MANNER[t] ?? ''), ...(s.kid ? { kid: true as const } : {}) })),
    room,
  )
}
/** A body as the rule sees it now (written into `o`). */
export function seenAs(o: Seen, out: Out | null, yaw: number) {
  o.away = !out
  if (!out) return
  const { here } = out
  ;[o.x, o.z, o.yaw, o.speed] = [out.x, out.z, yaw, here.walks ? here.speed : 0]
  o.full = !here.walks && (!!here.move.scene || HANDS_FULL.includes(here.move.act ?? ''))
  o.spoken = false
}
