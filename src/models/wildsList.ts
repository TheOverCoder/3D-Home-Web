import { callMark } from './callMark'
import { acacia, datePalm, dune, jar, MUD_KINDS, mudHouse, nomadTent, tuft } from './desert'
import { gateVeil, oldGate, plaza } from './gate'
import type { Structure } from './structures'
import { cottage, cypress, lavender, lowWall, noticeBoard, olive } from './villageHouse'
import { boulder, fallenLog, fern, flatStone, pool, soilPatch, standingStone, wildMushrooms } from './wildwood'

// The still models of the wilds (src/wilds), by the gallery's entry that shows them: the gallery stands each set in a
// row, the checks go over every one, and ./wildsWeights.test.ts holds what each may draw. A new one is a row here.

export interface WildModel {
  name: string
  make: () => Structure<string>
  /** the room it takes along the gallery's row (m) */
  wide: number
  /** it stands in the air by itself (the call mark), so nothing is asked of its foot */
  air?: boolean
  /** how many parts it is drawn in, where that is more than two */
  parts?: number
}

export const WILD_SETS = {
  desert: [
    { name: 'dune large', make: () => dune('large'), wide: 9.8 },
    { name: 'dune small', make: () => dune('small'), wide: 4.6 },
    { name: 'acacia', make: acacia, wide: 5 },
    { name: 'datePalm', make: datePalm, wide: 4.2 },
    { name: 'tuft', make: tuft, wide: 1 },
    { name: 'jar', make: jar, wide: 0.9 },
    { name: 'nomadTent', make: nomadTent, wide: 5.6 },
    ...MUD_KINDS.map((kind) => ({ name: `mudHouse ${kind}`, make: () => mudHouse(kind), wide: 7 })),
  ],
  gates: [
    { name: 'oldGate desert', make: () => oldGate('desert'), wide: 4.4 },
    { name: 'oldGate nature', make: () => oldGate('nature'), wide: 4.4 },
    { name: 'oldGate village', make: () => oldGate('village'), wide: 4.4 },
    { name: 'gateVeil', make: gateVeil, wide: 2.4 },
    { name: 'plaza', make: plaza, wide: 11.6 },
    { name: 'callMark', make: callMark, wide: 1, air: true },
  ],
  nature: [
    { name: 'fern', make: fern, wide: 1.6 },
    { name: 'wildMushrooms', make: wildMushrooms, wide: 0.8 },
    { name: 'fallenLog', make: fallenLog, wide: 2.3 },
    { name: 'standingStone', make: standingStone, wide: 1.3 },
    { name: 'boulder', make: boulder, wide: 1.4 },
    { name: 'flatStone', make: flatStone, wide: 1 },
    { name: 'pool', make: pool, wide: 7.2 },
    { name: 'soilPatch', make: soilPatch, wide: 3.4 },
  ],
  village: [
    { name: 'olive', make: olive, wide: 3.6 },
    { name: 'cypress', make: cypress, wide: 1.8 },
    { name: 'lavender', make: lavender, wide: 1 },
    { name: 'cottage', make: () => cottage(0), wide: 6.4 },
    { name: 'cottage shut', make: () => cottage(1, { shut: true }), wide: 6.4 },
    { name: 'cottage ochre', make: () => cottage(2), wide: 6.4 },
    { name: 'noticeBoard', make: noticeBoard, wide: 2 },
    { name: 'lowWall', make: lowWall, wide: 2.4 },
  ],
} satisfies Record<string, WildModel[]>
export type WildSet = keyof typeof WILD_SETS
