import { rgb } from '../../lib/sculpt'
import { grounded } from '../../models/kit/goods'
import type { Structure } from '../../models/structures'
import type { PictureView } from '../types'
import { peanut } from '../peanut/model'
import { heaped, paperCone } from '../roasted_seeds/model'

/** A paper cone of roasted peanuts in their shells, two of them beside it. */
export function make(): Structure<'cone' | 'nuts'> {
  return grounded({
    cone: { shape: paperCone(rgb(0xc8402f), rgb(0x9a6630)), material: { roughness: 0.85 } },
    nuts: { shape: heaped(12, 2, 0.0135, () => peanut(0.056, 8, 1), 5), material: { roughness: 0.8 } },
  })
}
export const view: PictureView = { el: 34 }
