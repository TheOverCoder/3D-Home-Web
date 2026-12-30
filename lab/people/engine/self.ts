import { changed, partsOf, PARTS, selfOf, type Part, type Self, type Sex } from '../../../src/life/self'
import { beardBy, hairBy } from './hairs'
import { diceOf, nailsBy, type Texture } from './looks'
import { laid, type Figure, type Wish } from './people'
import { GROWN, isWoman, type TouchName } from './touches'

// Who somebody is (src/life/self.ts), on a body. A figure's `frame` is always on the side of who they are, so whatever asks
// it for clothes, hair or a way to walk is answered right; what they were born with is the other side of it, and `went`
// says how far each part of them came from there. So a body is no one number between two: a jaw may stay where hips went.

export const sexOf = (f: Pick<Figure, 'frame' | 'is'>): Sex => (isWoman(f) ? 'woman' : 'man')
const other = (s: Sex): Sex => (s === 'man' ? 'woman' : 'man')
const bornOf = (f: Figure): Sex => (f.went ? other(sexOf(f)) : sexOf(f))
/** The frame on the other side; one in the very middle goes a little over it. */
const across = (frame: number) => (Math.abs(frame - 0.5) < 0.01 ? (frame < 0.5 ? 0.51 : 0.49) : 1 - frame)

/** A figure as this one's: turned, or back. Whoever is so already comes out as they went in. */
export function turned(f: Figure, self: Self, seed: number): Figure {
  if (!changed(self) && !f.went && !f.is && sexOf(f) === self.is) return f
  const { is: _is, went: _went, ...rest } = f
  const to: Partial<Figure> = {
    frame: sexOf(f) === self.is ? f.frame : across(f.frame),
    ...(changed(self) ? { is: self.is, went: partsOf(seed, self) } : {}),
  }
  // (born otherwise: as tall for that as they were for the other. A height is the bones', and nothing moves it later)
  return bornOf(f) === self.born ? { ...rest, ...to } : laid({ ...rest, frame: f.frame }, to)
}
/** Who a figure is. How far they went is their number's and the hand's, as when they were made. */
export function selfIn(f: Figure, seed: number, hand: Partial<Self> = {}): Self {
  const is = sexOf(f)
  return f.went && f.age >= GROWN ? selfOf(seed, other(is), f.age, { ...hand, born: other(is), is }) : { born: is, is, turned: 0 }
}
/** A figure's `is` and `went` out of a text; a frame that says otherwise is put on their side. */
export function readSelf(o: Record<string, unknown>, frame: number): Pick<Figure, 'frame' | 'is' | 'went'> {
  if (o.is !== 'woman' && o.is !== 'man') return { frame }
  const w = o.went as Record<string, unknown> | undefined
  const share = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1)
  return {
    frame: sexOf({ frame }) === o.is ? frame : across(frame),
    is: o.is,
    ...(w && typeof w === 'object' ? { went: Object.fromEntries(PARTS.map((p) => [p, share(w[p])])) as Record<Part, number> } : {}),
  }
}

/** Heads of hair that are long, those cut sharp, and those nobody would ask for who chose their hair. */
const LONG = 'long straight waves side-waves curtains fringe-long half-up long-curls long-locs thin-plaits high-pony back-plait curly-bob lob afro'.split(' ')
const SHARP = { woman: 'pixie buzz undercut crop bob'.split(' '), man: 'undercut quiff side-part buzz fade-curls flat-top crest top-curls'.split(' ') }
const LOST = ['receding', 'thin-top', 'ring', 'soft-set']
const TRIM = ['moustache', 'beard-short', 'goatee', 'circle', 'sideburns']
/** Colours out of a bottle, with their tips. */
const DYED: readonly (readonly [string, string])[] = [['#e6d3a4', '#f6ebcd'], ['#a33a22', '#d06a3c'], ['#17131a', '#2c2632'], ['#b8577c', '#e39ab4'], ['#c99a4e', '#efd08c']] // prettier-ignore
const REDS = ['#c23a45', '#b0243c', '#8c2f4c', '#d0566e']
/** What each did who went all the way: always these, and some of those. */
const DONE = {
  woman: { all: ['lips', 'cheeks', 'eyes', 'makeup'], some: ['bust', 'nose', 'seat', 'lift'] },
  man: { all: ['jaw', 'pecs', 'etched'], some: ['teeth', 'tan', 'bridge'] },
} as const satisfies Record<Sex, { all: readonly TouchName[]; some: readonly TouchName[] }>

/** The looks of whoever changed, over what the dice gave (as to anybody of who they are): what a face still grows, or grows
 *  by now; hair of any length; and of who went all the way, all that was done. Dice of its own. */
export function ownLooks(me: Wish, seed: number, grows: Texture, has: (id: string) => boolean) {
  const f = me.figure
  if (!f.went || !f.is) return
  const d = diceOf(seed ^ 0x3c6ef372)
  const { r, bell, pick } = d
  const she = f.is === 'woman'
  const full = Object.values(f.went).every((v) => v === 1)
  const hair = (woman: boolean, may: (id: string) => boolean) => hairBy(d, { woman, age: f.age, grows }, (id) => has(id) && may(id))
  const down = f.went.stubble

  // what grows on a face: a shadow that is left now and then, or from nothing to a whole beard
  delete me.parts.beard
  const [some, much, kind] = [r(), r(), r()]
  if (she) me.stubble = some < 0.45 ? Math.min(0.34, (0.24 + 0.26 * much) * (1 - down)) : 0
  else {
    const beard = f.age > 19 && some < 0.7 && down > 0.6
    me.stubble = beard ? 0 : down * (0.2 + 0.5 * much)
    if (beard) me.parts.beard = { id: beardBy(d, f.age, (id) => has(id) && (down > 0.85 || TRIM.includes(id))) }
    if (me.marks?.fur) me.marks.fur *= down
  }
  if (she ? kind < 0.25 : kind < 0.4 * (1 - f.went.brow)) me.parts.brows = { id: she ? 'brows-full' : 'brows-soft' }
  // hair: one in four wears it as the others mostly do
  if (r() < 0.25) me.parts.hair = { id: hair(!she, (id) => !LOST.includes(id)) }
  if (she && r() < 0.35) me.touches = { makeup: 0.4 + 0.5 * r(), ...me.touches }
  if (she && !me.parts.nails && r() < 0.3) me.parts.nails = nailsBy(d, r() < 0.3)
  if (!full) return

  // all the way: much was done, and they like it seen
  const done = DONE[f.is]
  me.touches = Object.fromEntries([...done.all, ...done.some.filter(() => r() < 0.65)].map((k) => [k, 0.8 + 0.2 * r()]))
  const long = she && r() < 0.75
  me.parts.hair = { id: long ? hair(true, (id) => LONG.includes(id)) : hair(she, (id) => SHARP[f.is!].includes(id)) }
  me.comb = { long: long ? 0.35 + 0.5 * r() : bell(0.3), full: 0.2 + 0.6 * r() }
  if (r() < (she ? 0.5 : 0.2)) [me.hair, me.tips] = pick(DYED)
  if (!she) return
  me.lips = pick(REDS)
  me.paint = 0.8
  me.marks = { ...me.marks, lids: { color: pick(['#8a5a4a', '#7a5a86', '#3a3038', '#b05a6a', '#4f7a6a']), much: 0.75 + 0.25 * r() } }
  me.parts.lashes = { id: 'lash-huge' }
  me.parts.nails = nailsBy(d, true)
  if (has('hoops') && r() < 0.7) me.parts.ears = { id: 'hoops' }
}
