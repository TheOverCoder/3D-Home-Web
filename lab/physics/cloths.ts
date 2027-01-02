import { KIND } from '../people/piece'

// How heavy each cloth is, kilos a square metre: what the air and the wind move it by. The middle of what shops of cloth
// write of each (cotton for shirts 120 to 180 grams, chiffon 30 to 60, linen 100 to 300, denim 200 to 400, a coat's wool over 300);
// leather a millimetre thick is ours. What is only a picture on a cloth (stripes, flowers) weighs as plain cotton.
export const COTTON = 0.15
const HEAVY: Partial<Record<keyof typeof KIND, number>> = {
  denim: 0.35, twill: 0.25, canvas: 0.35, cord: 0.3, linen: 0.2, satin: 0.09, sequins: 0.25, lace: 0.06, velvet: 0.3, pleated: 0.12,
  knit: 0.25, rib: 0.25, cable: 0.4, moss: 0.3, waffle: 0.25, fleece: 0.28, tweed: 0.4, quilted: 0.3, puffer: 0.3, fur: 0.6, leather: 0.8, rubber: 0.3,
} // prettier-ignore
const BY = new Map(Object.entries(HEAVY).map(([k, v]) => [KIND[k as keyof typeof KIND] as number, v]))
export const clothHeavy = (kind: number) => BY.get(Math.floor(kind)) ?? COTTON
/** how much water it holds soaked, against its own weight (ours: cotton wrung by nobody drips till about as much as itself) */
export const SOAKS = 1
