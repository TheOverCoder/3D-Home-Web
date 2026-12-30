import type { Card } from '../../people/engine/rules'

// How a garment lies on whoever wears it: three words, tight, plain or loose, and whether it leaves arms or legs bare. Not
// said by hand: the words are read off the garment itself, sewn on the middle body (ease.test.ts measures every top and
// everything worn on the legs, and prints this table when a garment is changed or new).

export type Fit = 'tight' | 'plain' | 'loose'
/** What is neither is plain, and so is a garment nobody measured. */
const LIES: Record<'tight' | 'loose', string> = {
  tight: 'tee-in long-in tank blouse slim leggings laced-blouse gala-blouse off-top wrap-dress wrap-skirt silk-dress fit-shirt fit-polo gym-top fit-jumper taper',
  loose:
    'hoodie wide village-top colour-top toggle-dress swing-dress royal-dress frill-skirt tier-skirt bloomers cargo-shorts wide-overalls tulle-skirt pyjama-top night-dress ball-dress kaftan long-tunic bright-top wide-trousers',
}
/** Above the elbow or the knee. */
const SHORT =
  'tee tee-in tank polo blouse sundress shirtdress shorts collar-tee white-blouse chest-stripe off-top point-dress bubble-dress cargo-shorts short-dungarees sailor-top sailor-dress class-dress ball-dress bright-top silk-dress valley-dress fit-polo gym-top'
const words = (s: string) => new Set(s.split(' '))
const [TIGHT, LOOSE, BARE] = [LIES.tight, LIES.loose, SHORT].map(words)
export const fitOf = (c: Pick<Card, 'id'>): Fit => (TIGHT.has(c.id) ? 'tight' : LOOSE.has(c.id) ? 'loose' : 'plain')
export const isShort = (c: Pick<Card, 'id'>) => BARE.has(c.id)

/** Cut close, for whoever has a taste: each goes wherever these would (whoever has none is dressed without them, as ever). */
const FITTED: Record<string, string> = {
  'fit-shirt': 'shirt shirt-rolled',
  'fit-polo': 'polo collar-tee tee',
  'gym-top': 'tank tee',
  'fit-jumper': 'jersey rollneck henley',
  taper: 'chinos jeans',
}
export const isFitted = (c: Pick<Card, 'id'>) => c.id in FITTED
export const standsFor = (c: Pick<Card, 'id'>, id: string) => !!FITTED[c.id]?.split(' ').includes(id)

/** Cuts too bare for a very strong chest: from so much muscle on, the skin comes through the cloth (seen on both sexes). */
const BREAKS: Record<string, number> = { tank: 0.95, sundress: 0.95, 'tier-dress': 0.35, 'off-top': 1.3, 'candy-dress': 1.3, 'valley-dress': 1.3 }
export const breaksOn = (c: Pick<Card, 'id'>, f: { muscle: number }) => f.muscle > (BREAKS[c.id] ?? Infinity)
