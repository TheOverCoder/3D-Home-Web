import type { Figure } from '../../people/engine/people'
import type { Slot } from '../../people/engine/kit'
import { isWoman } from '../../people/engine/touches'
import type { Mood } from './colour'
import type { PlaceName, Print, PrintName } from './prints'

// What makes an occasion known from across the yard: a few whole looks for each (dungarees over a checked shirt and a
// straw hat; a yellow raincoat and rubber boots), and what is printed or sewn on them once. outfit.ts dresses by these.

type Tone = 'main' | 'second' | 'neutral' | 'accent'
export type Look = {
  /** how often, beside the others of its occasion */
  odds: number | ((f: Figure) => number)
  /** what is worn: garments' ids or words of their cards, the best first come alike; '-' nothing there */
  on: Partial<Record<Slot, string>>
  /** a whole dress, or never one */
  dress?: boolean
  /** cloths that belong to it */
  cloth?: Partial<Record<Slot, string>>
  /** which of the set's colours each is of */
  way?: Partial<Record<'top' | 'bottom' | 'over', Tone>>
}
const her = (f: Figure) => (isWoman(f) ? 1 : 0)
const his = (f: Figure) => (!isWoman(f) || f.frame > 0.4 ? 1 : 0.15)
const kid = (f: Figure) => (f.age < 13 ? 1 : 0)
const grown = (f: Figure) => (f.age >= 16 ? 1 : 0)
const CHECKS = 'plaid tartan gingham windowpane tattersall madras'
const BLOOMS = 'flowers daisies ditsy sprigs tulips blossom sunflowers roses'

export const LOOKS: Partial<Record<Mood, readonly Look[]>> = {
  work: [
    { odds: 3, on: { top: 'shirt-rolled zip-shirt henley tee-in long-in', bottom: 'dungarees wide-overalls bib', over: '-', hat: 'straw-hat cap felt-hat field-hat head-scarf', shoes: 'boots wellies lace-boots' }, dress: false, cloth: { top: `${CHECKS} ticking stripes cloth`, bottom: 'denim denim cord canvas' } },
    { odds: 3, on: { top: 'shirt-rolled zip-shirt', bottom: 'jeans denim', over: '-', neck: 'kerchief braces', hat: 'cap straw-hat felt-hat cowboy-hat flat-cap', hands: 'gloves', shoes: 'boots wellies cowboy-boots lace-boots' }, dress: false, cloth: { top: `${CHECKS} plaid tartan denim`, neck: 'dots cloth' } },
    { odds: 1.6, on: { top: 'shirt-rolled tee-in henley', bottom: 'jeans chinos work', over: 'check-vest waistcoat field-coat denim-jacket work', hat: 'felt-hat straw-hat', shoes: 'boots tall-boots' }, dress: false, cloth: { top: `${CHECKS} ticking linen` } },
    { odds: 1.4, on: { top: 'shirt-rolled tee tee-in work', bottom: 'jeans work', over: 'apron', hands: 'gloves', shoes: 'wellies boots' }, dress: false, cloth: { over: 'canvas denim canvas', top: `ticking ${CHECKS}` } },
    // (at a trade: a boiler suit and a hard hat, a painter, a baker, a fisher, a doctor, one with the post)
    { odds: (f) => grown(f) * 1.4, on: { top: 'boiler-suit', over: '-', hat: 'hard-hat cap', shoes: 'lace-boots boots' }, dress: true, cloth: { top: 'twill cloth canvas' }, way: { top: 'main' } },
    { odds: 0.7, on: { top: 'tee-in long-in', bottom: 'painter-overalls', over: '-', hat: 'cap head-scarf', shoes: 'boots trainers lace-boots' }, dress: false, cloth: { top: 'stripes cloth', bottom: 'canvas cloth' }, way: { bottom: 'neutral', top: 'main' } },
    { odds: (f) => grown(f) * 0.8, on: { top: 'chef-jacket', bottom: 'chinos', over: '-', hat: 'chef-hat', shoes: 'clogs leather' }, dress: false, cloth: { top: 'cloth', bottom: 'hound cloth' }, way: { top: 'neutral' } },
    { odds: (f) => grown(f) * 0.7, on: { top: 'jersey rollneck henley', over: 'sea-coat', hat: 'sea-hat beanie', shoes: 'wellies' }, dress: false, cloth: { over: 'cloth' }, way: { over: 'main' } },
    { odds: (f) => grown(f) * 0.6, on: { top: 'shirt', over: 'white-coat', bottom: 'chinos suit-trousers', hat: '-', shoes: 'leather clogs' }, dress: false, cloth: { over: 'cloth' }, way: { over: 'neutral' } },
    { odds: (f) => grown(f) * 0.6, on: { top: 'shirt', over: 'post-jacket', bottom: 'chinos suit-trousers', hat: 'peaked-cap', back: 'satchel', shoes: 'lace-boots leather' }, dress: false, cloth: { over: 'twill cloth' }, way: { over: 'main', bottom: 'main' } },
  ],
  market: [
    { odds: 4, on: { top: 'shirt shirt-rolled blouse white-blouse tee-in long-in', over: 'apron flower-apron waist-apron garden-apron', hat: 'straw-hat cap beret boater flat-cap head-scarf chef-hat', shoes: 'boots flats leather trainers clogs' }, dress: false, cloth: { over: 'canvas linen upright ticking', top: `breton stripes ticking ${CHECKS} cloth` }, way: { over: 'main', top: 'neutral', bottom: 'second' } },
    { odds: (f) => his(f) * 1.4, on: { top: 'shirt-rolled shirt', over: 'check-vest suit-vest waistcoat', bottom: 'chinos wide work', hat: 'cap felt-hat flat-cap', neck: 'kerchief', shoes: 'boots' }, dress: false, cloth: { top: 'ticking stripes pinstripe upright' } },
    { odds: (f) => her(f) * 1.8, on: { top: 'blouse white-blouse village-top tee-in', bottom: 'pinafore stripe-pinafore check-pinafore', over: '-', neck: 'kerchief beads', shoes: 'flats boots' }, dress: false, cloth: { bottom: 'canvas linen gingham upright', top: `${BLOOMS} cloth` } },
  ],
  garden: [
    { odds: 3, on: { top: 'tee-in long-in blouse shirt-rolled village-top', bottom: 'dungarees wide-overalls bib', over: '-', hat: 'straw-hat field-hat sun-hat', hands: 'gloves', shoes: 'wellies sandals dot-wellies clogs' }, dress: false, cloth: { top: `${BLOOMS} stripes cloth`, bottom: 'canvas linen denim cord' }, way: { bottom: 'main', top: 'neutral' } },
    { odds: (f) => her(f) * 2.4, on: { top: 'blouse shirt tee-in village-top', bottom: 'meadow-skirt skirt-long skirt-knee tier-skirt', over: 'apron flower-apron garden-apron', hat: 'straw-hat sun-hat head-scarf bonnet', shoes: 'wellies boots sandals dot-wellies' }, dress: false, cloth: { bottom: 'linen cloth ditsy sprigs', over: 'linen canvas', top: 'linen cloth ditsy' } },
    { odds: (f) => his(f) * 1.6, on: { top: 'shirt-rolled henley shirt', bottom: 'chinos cargo-shorts work', over: 'apron garden-apron', hat: 'straw-hat field-hat', hands: 'gloves', shoes: 'wellies boots clogs' }, dress: false, cloth: { over: 'canvas denim', top: `linen ${CHECKS}` }, way: { over: 'main' } },
  ],
  rain: [
    { odds: (f) => kid(f) * 5, on: { over: 'bear-raincoat', shoes: 'dot-wellies wellies', hat: '-', bottom: 'jeans slim leggings' }, dress: false, way: { over: 'main', bottom: 'second' } },
    { odds: 4, on: { over: 'raincoat', shoes: 'wellies dot-wellies', hat: '-', bottom: 'jeans slim leggings' }, dress: false, way: { over: 'main', top: 'neutral', bottom: 'second' } },
    { odds: 1, on: { over: 'hood-poncho hood-jacket field-coat sea-coat', shoes: 'wellies dot-wellies', neck: 'scarf', bottom: 'jeans slim' }, dress: false, way: { over: 'main', bottom: 'second' } },
  ],
  sunday: [
    { odds: (f) => his(f) * 2.4, on: { top: 'shirt collar', bottom: 'suit-trousers chinos', over: 'blazer suit', neck: 'tie bow', shoes: 'leather brogues', hat: '-' }, dress: false },
    // (feast clothes of other lands)
    { odds: 0.9, on: { top: 'wrap-robe kaftan silk-dress', over: '-', neck: '-', hat: '-', shoes: 'sandals cross-sandals flats' }, dress: true, cloth: { top: 'blossom damask scales satin cloth' }, way: { top: 'main' } },
    { odds: (f) => his(f) * 0.8, on: { top: 'long-tunic', bottom: 'wide-trousers chinos', over: '-', neck: '-', hat: 'turban kippah', shoes: 'sandals tassel-shoes' }, dress: false, cloth: { top: 'linen cloth' }, way: { top: 'neutral' } },
    { odds: (f) => his(f) * 0.6, on: { top: 'shirt', bottom: 'kilt', over: 'suit-vest', socks: 'socks', hat: 'beret', shoes: 'brogues leather' }, dress: false, cloth: { bottom: 'tartan tartanDark', top: 'cloth' }, way: { bottom: 'main', top: 'neutral' } },
    { odds: (f) => kid(f) * 2.4, on: { top: 'sailor-dress', shoes: 'mary-janes flats', socks: 'socks', over: '-' }, dress: true, cloth: { top: 'cloth pinDots' }, way: { top: 'main' } },
    { odds: (f) => his(f) * 1.2, on: { top: 'shirt', bottom: 'suit-trousers', over: 'suit-vest waistcoat', neck: 'bow tie', shoes: 'leather brogues tassel-shoes' }, dress: false },
    { odds: (f) => her(f) * 2.4, on: { top: 'swing-dress wrap-dress shirtdress sundress', shoes: 'flats', jewel: 'chain beads', over: 'cardigan bolero velvet-jacket blazer' }, dress: true, cloth: { top: `${BLOOMS} pinDots damask lace velvet` } },
    { odds: (f) => her(f) * 1.6, on: { top: 'gala-blouse white-blouse laced-blouse blouse', bottom: 'gala-skirt skirt-knee skirt-long skirt', shoes: 'flats', jewel: 'chain beads' }, dress: false, cloth: { bottom: 'velvet satin tartanDark pleated damask', top: 'cloth lace pinDots satin' } },
  ],
  wedding: [
    { odds: (f) => her(f) * grown(f) * 1.2, on: { top: 'wedding-dress', hat: 'flower-wreath', shoes: 'bow-heels ballet-shoes flats', jewel: 'chain beads', over: '-', neck: '-' }, dress: true, cloth: { top: 'satin lace' }, way: { top: 'neutral' } },
    { odds: (f) => his(f) * 3, on: { top: 'shirt collar', bottom: 'suit-trousers', over: 'blazer suit', neck: 'bow tie', shoes: 'leather', hat: '-' }, dress: false, cloth: { top: 'cloth', neck: 'satin cloth' }, way: { top: 'neutral', over: 'second', bottom: 'second' } },
    { odds: (f) => her(f) * 2.6, on: { top: 'swing-dress wrap-dress tier-dress candy-dress sundress', neck: '-', shoes: 'flats bow-heels mary-janes', jewel: 'chain beads', over: '-' }, dress: true, cloth: { top: 'satin lace satin roses blossom' }, way: { top: 'main' } },
    { odds: (f) => her(f) * grown(f) * 0.7, on: { top: 'swing-dress wrap-dress tier-dress candy-dress sundress', shoes: 'flats', jewel: 'chain beads', over: '-', hat: '-', neck: '-' }, dress: true, cloth: { top: 'lace satin' }, way: { top: 'neutral' } },
    { odds: (f) => her(f), on: { top: 'gala-blouse laced-blouse white-blouse blouse', bottom: 'gala-skirt skirt-long skirt-knee', jewel: 'chain beads', shoes: 'flats' }, dress: false, cloth: { bottom: 'satin pleated', top: 'satin lace' } },
  ],
  harvest: [
    { odds: (f) => her(f) * 1.3, on: { top: 'valley-dress', hat: 'flower-wreath straw-hat', neck: '-', over: '-', shoes: 'clogs flats lace-boots' }, dress: true, cloth: { top: 'cloth linen sprigs' }, way: { top: 'main' } },
    { odds: (f) => her(f) * 2.6, on: { top: 'village-top blouse laced-blouse', bottom: 'meadow-skirt skirt-long tier-skirt frill-skirt', over: 'waistcoat apron', hat: 'straw-hat', jewel: 'beads', shoes: 'boots flats' }, dress: false, cloth: { top: 'linen cloth', bottom: 'wheat sunflowers linen tartan' }, way: { top: 'neutral', bottom: 'main', over: 'second' } },
    { odds: (f) => his(f) * 2.6, on: { top: 'shirt-rolled village-top shirt', bottom: 'jeans chinos wide', over: 'waistcoat check-vest', hat: 'straw-hat', neck: 'kerchief', shoes: 'boots' }, dress: false, cloth: { top: `linen ${CHECKS} wheat`, neck: 'wheat cloth' }, way: { top: 'neutral', over: 'main' } },
    { odds: 1, on: { hat: 'straw-hat field-hat sun-hat', over: '-', shoes: 'boots sandals clogs' }, cloth: { top: 'sunflowers wheat linen', bottom: 'cord twill denim' } },
  ],
  city: [
    { odds: 2, on: { top: 'tee-in long-in chest-stripe henley', bottom: 'jeans slim wide chinos', over: '-', hat: 'beret bucket-hat panel-cap', shoes: 'flats trainers leather high-tops stripe-trainers' }, dress: false, cloth: { top: 'breton stripes deck retro' } },
    { odds: 2, on: { top: 'tee-in shirt long-in', bottom: 'slim jeans chinos', over: 'leather denim-jacket blazer velvet-jacket teddy-jacket', shoes: 'trainers leather boots ankle-boots high-tops' }, dress: false },
    { odds: (f) => her(f) * 2, on: { top: 'rollneck jersey blouse', bottom: 'skirt-short skirt-knee wrap-skirt', over: '-', shoes: 'boots flats ankle-boots mary-janes', back: 'satchel', hat: 'round-hat beret dot-band' }, dress: false, cloth: { bottom: 'hound tartan retro checker glen cord argyle' } },
    { odds: (f) => her(f) * 1.6, on: { over: 'denim-jacket cardigan leather', shoes: 'trainers boots flats' }, dress: true, cloth: { top: `retro terrazzo dots ${BLOOMS}` } },
    { odds: 1.4, on: { top: 'shirt polo', bottom: 'chinos wide', over: 'cardigan', shoes: 'leather trainers' }, dress: false, cloth: { top: 'pinstripe upright windowpane retro' } },
  ],
  school: [
    { odds: (f) => kid(f) * 1.6, on: { top: 'shirt collar-tee white-blouse', bottom: 'skirt-short shorts chinos', over: 'class-jacket', back: 'backpack satchel', socks: 'socks', shoes: 'leather mary-janes', hat: '-' }, dress: false, cloth: { bottom: 'tartan tartanDark twill', top: 'cloth', over: 'twill cloth' }, way: { over: 'main', top: 'neutral' } },
    { odds: (f) => kid(f) * her(f) * 1.6, on: { top: 'class-dress sailor-dress', over: '-', back: 'backpack satchel', socks: 'socks', shoes: 'mary-janes velcro-trainers' }, dress: true, cloth: { top: 'cloth twill tartan' }, way: { top: 'main' } },
    { odds: (f) => kid(f) * 2.4, on: { top: 'tee-in long-in sailor-top bear-hoodie', bottom: 'short-dungarees patch-overalls shorts tulle-skirt', over: '-', back: 'backpack', shoes: 'velcro-trainers high-tops trainers', hat: 'cat-band bear-hat panel-cap bike-helmet' }, dress: false, cloth: { top: 'stripes breton dots candy cloth', bottom: 'denim cord cloth' } },
    { odds: 2.2, on: { top: 'polo collar-tee shirt white-blouse', bottom: 'skirt-short pinafore check-pinafore shorts chinos', over: '-', back: 'backpack satchel', socks: 'socks', shoes: 'leather flats trainers mary-janes velcro-trainers' }, dress: false, cloth: { bottom: 'tartan plaid twill cloth', top: 'cloth' }, way: { top: 'neutral', bottom: 'main' } },
    { odds: 3, on: { top: 'tee jersey hoodie', bottom: 'jeans shorts leggings slim', over: '-', back: 'backpack', shoes: 'trainers' }, dress: false },
    { odds: 1.4, on: { top: 'tee-in long-in', bottom: 'dungarees wide-overalls pinafore', over: '-', back: 'backpack', shoes: 'trainers boots' }, dress: false, cloth: { top: 'stripes breton dots candy confetti' } },
    { odds: 0.8, on: { top: 'tee-in shirt', over: 'varsity cardigan', back: 'satchel backpack' }, dress: false },
  ],
  party: [
    { odds: (f) => kid(f) * 3.4, on: { hat: 'party-hat paper-crown', over: '-', neck: '-', shoes: 'mary-janes velcro-trainers ballet-shoes high-tops' }, cloth: { top: 'confetti dots stars candy' }, way: { top: 'main' } },
    { odds: (f) => her(f) * 1.6, on: { top: 'ball-dress silk-dress', neck: '-', over: '-', hat: '-', shoes: 'bow-heels ballet-shoes', jewel: 'chain beads' }, dress: true, cloth: { top: 'satin damask blossom sequins' }, way: { top: 'main' } },
    { odds: 0.8, on: { top: 'bright-top', bottom: 'wide-trousers wide slim', over: '-', neck: '-', hat: 'turban', shoes: 'sandals cross-sandals' }, dress: false, cloth: { top: 'cloth kilim hibiscus', bottom: 'cloth linen' }, way: { top: 'main' } },
    { odds: (f) => her(f) * 3, on: { top: 'candy-dress bubble-dress tier-dress swing-dress wrap-dress sundress', neck: '-', shoes: 'flats', jewel: 'chain beads', wrist: 'bangles', over: '-', hat: 'dot-band gold-crown' }, dress: true, cloth: { top: 'sequins satin velvet pleated confetti dots stars' }, way: { top: 'main' } },
    { odds: (f) => her(f) * 1.6, on: { top: 'gala-blouse off-top blouse tank', bottom: 'gala-skirt skirt-short slim', jewel: 'chain beads', neck: '-', over: '-', shoes: 'flats', hat: '-' }, dress: false, cloth: { top: 'satin sequins leopard dots', bottom: 'velvet pleated satin' } },
    { odds: (f) => his(f) * 2, on: { top: 'shirt', bottom: 'suit-trousers slim', over: 'velvet-jacket blazer', neck: 'bow', shoes: 'leather', hat: '-' }, dress: false, cloth: { top: 'satin cloth pinDots', bottom: 'velvet' }, way: { over: 'main' } },
    { odds: (f) => his(f) * 2, on: { top: 'shirt polo zip-shirt', bottom: 'wide slim suit-trousers', over: '-', shoes: 'leather', wrist: 'watch', hat: '-' }, dress: false, cloth: { top: 'retro hibiscus paisley missoni leopard confetti' } },
  ],
  sleep: [
    { odds: 3, on: { top: 'pyjama-top', bottom: 'pyjama-trousers', over: '-', hat: '-', neck: '-', shoes: 'fur-slippers bunny-slippers' }, dress: false },
    { odds: (f) => grown(f) * 1.2, on: { top: 'pyjama-top tee-in', bottom: 'pyjama-trousers', over: 'bath-robe', hat: '-', neck: '-', shoes: 'fur-slippers slides' }, dress: false, cloth: { over: 'fleece cloth' }, way: { over: 'main' } },
    { odds: (f) => her(f) * 1.6, on: { top: 'night-dress', over: '-', hat: '-', neck: '-', shoes: 'fur-slippers bunny-slippers' }, dress: true },
    { odds: 1, on: { top: 'shirt long-in tee', bottom: 'wide leggings', over: '-', hat: '-', neck: '-' }, dress: false },
  ],
  sport: [
    { odds: 3.4, on: { top: 'tee tank', bottom: 'shorts leggings', over: '-', shoes: 'trainers stripe-trainers velcro-trainers', socks: 'socks', hat: 'cap panel-cap bike-helmet' }, dress: false, cloth: { top: 'cloth cloth stripes', bottom: 'cloth cloth twill' }, way: { top: 'main' } },
    { odds: 1.2, on: { top: 'hoodie jersey', bottom: 'leggings shorts', over: '-', shoes: 'trainers high-tops stripe-trainers' }, dress: false },
    { odds: 0.7, on: { top: 'tee-in tank', bottom: 'leggings jeans shorts', over: 'varsity', shoes: 'trainers', hat: 'cap' }, dress: false },
  ],
  beach: [
    { odds: 2.4, on: { top: 'tee tank shirt-rolled shirt', bottom: 'shorts bloomers cargo-shorts', hat: 'straw-hat cap bucket-hat', shoes: 'sandals slides cross-sandals' }, dress: false, cloth: { top: 'hibiscus monstera deck breton cloth fish boats stripes', bottom: 'cloth candy hibiscus stripes' }, way: { bottom: 'main' } },
    { odds: (f) => her(f) * 2.4, on: { top: 'sundress tier-dress', hat: 'straw-hat sun-hat boater', shoes: 'sandals slides cross-sandals', over: '-' }, dress: true, cloth: { top: 'hibiscus monstera lemons candy scales fish deck' } },
  ],
  summer: [
    { odds: (f) => her(f) * 3, on: { top: 'sundress tier-dress candy-dress shirtdress', hat: 'straw-hat sun-hat boater bonnet', shoes: 'sandals flats cross-sandals', over: '-' }, dress: true, cloth: { top: `lemons cherries strawberries ${BLOOMS} gingham` }, way: { top: 'main' } },
    { odds: 2.6, on: { top: 'tee tank tee-in shirt-rolled', bottom: 'shorts cargo-shorts', over: '-', shoes: 'sandals trainers slides', hat: 'straw-hat cap bucket-hat boater panel-cap' }, dress: false, cloth: { top: 'cloth stripes candy lemons leaves' }, way: { top: 'main', bottom: 'neutral' } },
    { odds: (f) => her(f) * 1.8, on: { top: 'tank blouse off-top village-top tee-in', bottom: 'frill-skirt skirt-short meadow-skirt skirt-knee', over: '-', shoes: 'sandals', hat: 'straw-hat' }, dress: false, cloth: { bottom: `candy gingham ${BLOOMS} lemons`, top: 'cloth eyelet linen' } },
  ],
  winter: [
    { odds: 3, on: { top: 'jersey rollneck', bottom: 'jeans slim', over: 'puffer coat toggle-jacket hood-jacket teddy-jacket steppe-coat', hat: 'beanie pom-hat flap-hat bear-hat', neck: 'scarf', hands: 'gloves-wool', shoes: 'boots tall-boots snow-boots lace-boots' }, dress: false },
    { odds: 2.4, on: { top: 'jersey rollneck', over: '-', hat: 'beanie pom-hat bear-hat', neck: 'scarf', shoes: 'boots tall-boots snow-boots ankle-boots' }, dress: false, cloth: { top: 'nordic fairisle deer lice argyle cable heartKnit' } },
    { odds: 1, on: { over: 'poncho hood-poncho coat', hat: 'beanie flap-hat round-hat', shoes: 'tall-boots boots snow-boots' } },
  ],
  folk: [
    { odds: (f) => her(f) * 1.4, on: { top: 'valley-dress kaftan wrap-robe', over: '-', neck: 'beads', hat: 'flower-wreath head-scarf chin-scarf', shoes: 'clogs flats lace-boots' }, dress: true, cloth: { top: 'cloth folk roses' }, way: { top: 'main' } },
    { odds: (f) => his(f) * 1.4, on: { top: 'long-tunic bright-top', bottom: 'wide-trousers wide', over: 'braid-vest', hat: 'turban', shoes: 'sandals tall-boots' }, dress: false, cloth: { top: 'linen cloth', over: 'folk kilim' }, way: { top: 'neutral', over: 'main' } },
    { odds: (f) => his(f) * 0.9, on: { top: 'shirt', bottom: 'kilt', over: 'braid-vest check-vest', socks: 'socks', hat: 'beret', shoes: 'brogues boots' }, dress: false, cloth: { bottom: 'tartan', top: 'cloth' }, way: { bottom: 'main', top: 'neutral' } },
    { odds: (f) => her(f) * 3, on: { top: 'village-top blouse laced-blouse', bottom: 'skirt-long meadow-skirt tier-skirt', over: 'waistcoat apron', neck: 'beads kerchief', jewel: 'beads', shoes: 'boots flats' }, dress: false, cloth: { top: 'cloth linen', bottom: 'cloth folk serape roses' }, way: { top: 'neutral', bottom: 'main', over: 'second' } },
    { odds: (f) => his(f) * 3, on: { top: 'village-top shirt shirt-rolled', bottom: 'wide chinos', over: 'waistcoat braid-vest poncho', hat: 'felt-hat straw-hat cowboy-hat', shoes: 'tall-boots boots' }, dress: false, cloth: { top: 'cloth linen', over: 'folk kilim' }, way: { top: 'neutral', over: 'main' } },
    { odds: 1.2, on: { over: 'poncho hem-coat steppe-coat', hat: 'felt-hat flap-hat', shoes: 'boots tall-boots' }, cloth: { over: 'serape kilim folk' } },
  ],
  old: [
    { odds: (f) => his(f) * 2.4, on: { top: 'shirt', bottom: 'wide suit-trousers', over: '-', neck: 'braces bow', hat: 'beret felt-hat flat-cap round-hat', shoes: 'leather brogues' }, dress: false, cloth: { top: 'pinstripe ticking tattersall upright', bottom: 'tweed herringbone cord' } },
    { odds: 1.6, on: { top: 'shirt blouse', bottom: 'skirt-long wide', over: 'cardigan suit-vest waistcoat', shoes: 'leather boots flats' }, dress: false, cloth: { top: 'pinDots ditsy ticking', bottom: 'tweed glen cord hound' } },
    { odds: (f) => her(f) * 2, on: { top: 'swing-dress shirtdress wrap-dress', over: 'cardigan bolero', jewel: 'beads chain', shoes: 'flats leather mary-janes tassel-shoes', hat: 'dot-band bonnet chin-scarf round-hat' }, dress: true, cloth: { top: 'pinDots ditsy dots lace roses paisley' } },
    { odds: 1, on: { top: 'jersey', bottom: 'chinos wide', over: '-', hat: 'beret felt-hat' }, dress: false, cloth: { top: 'argyle cable moss', bottom: 'tweed cord' } },
  ],
  fantasy: [
    { odds: (f) => kid(f) * 3.4, on: { top: 'tee-in long-in', bottom: 'leggings slim tulle-skirt', over: 'hero-cape cloak', hat: 'wizard-hat gold-crown paper-crown red-hood', shoes: 'high-tops ballet-shoes tall-boots' }, dress: false, cloth: { over: 'satin stars velvet', top: 'cloth stars', bottom: 'cloth' }, way: { over: 'main' } },
    { odds: (f) => her(f), on: { top: 'royal-dress point-dress ball-dress', hat: 'gold-crown flower-wreath wizard-hat', over: '-', shoes: 'ballet-shoes flats', jewel: 'beads chain' }, dress: true, cloth: { top: 'satin damask stars moons' }, way: { top: 'main' } },
    { odds: (f) => her(f) * 3, on: { top: 'royal-dress point-dress fantasy', over: 'royal-coat cloak fantasy', shoes: 'tall-boots flats', jewel: 'beads chain', hat: '-' }, dress: true, cloth: { top: 'velvet satin damask stars moons scales' }, way: { top: 'main', over: 'second' } },
    { odds: 3, on: { top: 'laced-blouse blouse shirt', bottom: 'slim leggings', over: 'royal-coat cloak hood-poncho waistcoat', shoes: 'tall-boots', hat: 'felt-hat wizard-hat red-hood', neck: 'beads' }, dress: false, cloth: { top: 'linen satin cloth', over: 'velvet damask', bottom: 'cord velvet cloth' }, way: { over: 'main', top: 'neutral', bottom: 'second' } },
    { odds: (f) => her(f) * 1.6, on: { top: 'laced-blouse village-top blouse', bottom: 'skirt-long gala-skirt', over: 'waistcoat cloak', shoes: 'tall-boots', jewel: 'beads', hat: '-' }, dress: false, cloth: { bottom: 'velvet damask stars moons', top: 'linen satin lace' }, way: { bottom: 'main', top: 'neutral' } },
  ],
} // prettier-ignore

/** One drawing at one place (prints.ts): on a child often, on a grown one now and then. What it is, by where they go. */
export type Marks = { kids: number; grown: number; of: readonly PrintName[]; sewn?: true }
const BEASTS = ['hen', 'chick', 'sheep', 'cat', 'cow', 'bunny', 'duck', 'bee', 'butterfly'] as const
const FRUIT = ['strawberry', 'carrot', 'apple', 'mushroom'] as const
const FLOWERS = ['sunflower', 'rose', 'daisies', 'sprig', 'wreath', 'garden'] as const
const TEAM = ['seven', 'ten', 'star', 'bands', 'alef', 'bet', 'shin'] as const
export const MARKS: Partial<Record<Mood, Marks>> = {
  work: { kids: 0.6, grown: 0.34, of: ['tractor', 'hen', 'cow', 'sheep', 'carrot'] },
  market: { kids: 0.7, grown: 0.6, of: [...FRUIT, 'hen', 'sunflower', 'bee'] },
  garden: { kids: 0.7, grown: 0.5, of: [...FLOWERS, 'bee', 'butterfly', 'carrot'], sewn: true },
  rain: { kids: 0.4, grown: 0.05, of: ['duck', 'rainbow', 'boat', 'smile'] },
  harvest: { kids: 0.6, grown: 0.35, of: ['sunflower', 'garden', 'apple', 'wreath'], sewn: true },
  school: { kids: 0.62, grown: 0.12, of: [...BEASTS, ...TEAM, 'tractor', 'rainbow', 'sun', 'heart', 'smile', 'crest', 'crest', 'moon'] },
  city: { kids: 0.55, grown: 0.12, of: ['cat', 'star', 'heart', 'smile', 'boat', 'moon', 'butterfly', 'apple', 'rainbow'] },
  sport: { kids: 0.7, grown: 0.45, of: [...TEAM, 'seven', 'ten', 'bands'] },
  beach: { kids: 0.55, grown: 0.2, of: ['anchor', 'boat', 'sun', 'duck', 'smile'] },
  summer: { kids: 0.6, grown: 0.2, of: [...FRUIT, 'sun', 'butterfly', 'daisies', 'rainbow', 'smile', 'cat'] },
  winter: { kids: 0.45, grown: 0.12, of: ['sheep', 'bunny', 'hen', 'heart', 'star', 'zigzag', 'bands'] },
  folk: { kids: 0.35, grown: 0.4, of: [...FLOWERS], sewn: true },
  fantasy: { kids: 0.4, grown: 0.25, of: ['moon', 'star', 'wreath', 'rose', 'sun'], sewn: true },
  sleep: { kids: 0.7, grown: 0.25, of: ['moon', 'sheep', 'bunny', 'star', 'cat', 'heart'] },
  party: { kids: 0.25, grown: 0.04, of: ['star', 'heart', 'butterfly'] },
  old: { kids: 0.2, grown: 0.1, of: ['rose', 'sprig', 'anchor'], sewn: true },
} // prettier-ignore
export type { PlaceName, Print }
export const isKid = (f: Figure) => kid(f) > 0
