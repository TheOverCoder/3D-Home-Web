import type { Slot } from './kit'
import type { Part } from './assemble'
import type { OwnPiece } from './recipe'

// What a person's garments are made of, by name: each was sculpted in pieces (../wear.ts, ../../engines/clothes), and pieces of
// one name on one garment (its two cuffs, all its buttons) are one zone. A zone may have a colour and a cloth of its own.

export type Zone = {
  slot: Slot
  /** the piece's name */
  name: string
  /** its cloth as it was made (KIND's number) */
  kind: number
  /** which of the garment's colours most of it has, and its pattern's second */
  main: number
  second: number
}
/** What each is called on the page. */
export const ZONES: Readonly<Record<string, string>> = {
  top: 'הבד הראשי',
  jacket: 'הבד הראשי',
  trousers: 'הבד הראשי',
  apron: 'הבד הראשי',
  cape: 'הבד הראשי',
  socks: 'הבד הראשי',
  gloves: 'הבד הראשי',
  scarf: 'הבד הראשי',
  hat: 'הבד הראשי',
  shoes: 'גוף הנעל',
  skirt: 'החצאית',
  sleeves: 'השרוולים',
  trim: 'השוליים',
  rib: 'הפס הסרוג',
  cuffs: 'הקצוות',
  collar: 'הצווארון',
  lapel: 'הדש',
  hood: 'הברדס',
  pockets: 'הכיסים',
  pocket: 'הכיס',
  seams: 'התפרים',
  waistband: 'פס המותן',
  belt: 'החגורה',
  buttons: 'הכפתורים',
  cords: 'השרוכים',
  laces: 'השרוכים',
  soles: 'הסוליות',
  tie: 'הקשירה',
  bib: 'לוח החזה',
  straps: 'הכתפיות',
  strap: 'הרצועה',
  clips: 'האבזמים',
  buckle: 'האבזם',
  bag: 'גוף התיק',
  lid: 'המכסה',
  flap: 'המכסה',
  badge: 'הסמל',
  flowers: 'הפרחים',
  leaves: 'העלים',
  stones: 'האבנים',
  stitches: 'התפרים',
  braces: 'הכתפיות',
  glasses: 'המסגרת',
  earrings: 'העגילים',
  metal: 'המתכת',
  watch: 'השעון',
  glass: 'הזכוכית',
  'bangle 0': 'צמיד ראשון',
  'bangle 1': 'צמיד שני',
  'bangle 2': 'צמיד שלישי',
  chain: 'השרשרת',
  pendant: 'התליון',
  beads: 'החרוזים',
}
/** of the garment's colours, the one that these corners have most of */
const most = (c: Uint8Array, v0: number, v1: number) => {
  const s = [0, 0, 0]
  for (let v = v0; v < v1; v++) for (let a = 0; a < 3; a++) s[a] += c[v * 3 + a]
  return s.indexOf(Math.max(...s))
}
/** The zones of a part, and each piece's place among them. */
export function zonesOf(q: Part): { zones: Zone[]; of: number[] } {
  const zones: Zone[] = []
  const of = q.info.pieces.map((w) => {
    const at = zones.findIndex((z) => z.name === w.name)
    if (at >= 0) return at
    return zones.push({ slot: q.card.slot, name: w.name, kind: q.kind[w.v0], main: most(q.c, w.v0, w.v1), second: most(q.c2, w.v0, w.v1) }) - 1
  })
  return { zones, of }
}
/** Of its own: anything at all. */
export const hasOwn = (o: OwnPiece | undefined) => !!o && (!!o.kind || !!o.cloth || !!o.colors?.some(Boolean))
