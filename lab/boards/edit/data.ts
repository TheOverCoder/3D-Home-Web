import { useEffect, useState } from 'react'
import type { ShopKind } from '../../../src/farm/decor'
import { PARCELS, PLACES, type ParcelId, type PlaceId } from '../../../src/farm/layout'
import { lockedAt } from '../../../src/farm/unlocks'
import type { PieceType } from '../../../src/home/catalogue'
import farmUp from './edit-farm-upright.jpg'
import farmSide from './edit-farm-sideways.jpg'
import houseUp from './decorate-upright.jpg'
import houseSide from './decorate-sideways.jpg'

// The edit board's states and where things are on its stills: the farm's edit mode from above and decorating the
// living room from above (stills of the game with no interface on them, ./edit-farm-*.jpg and ./decorate-*.jpg, made
// with the game at noon on a ?debug page). The game projects each thing's place in 3D; here they were measured on the
// stills, in their CSS pixels (390×844 upright, 844×390 sideways), and the meadows' labels' middles were read from the
// game as it drew them over those very stills. Names, prices and locks are the game's (PLACES, PARCELS, UNLOCKS, PIECES).

export interface EditState {
  mode: 'farm' | 'house'
  /** a place picked on the farm (it can be dragged) */
  picked: PlaceId | null
  /** the furniture shop open (the house) */
  shop: boolean
  coins: number
  level: number
  /** what waits in the farm's store (SAMPLE: the game's own kinds) */
  stored: Partial<Record<ShopKind, number>>
}

export type Way = 'upright' | 'sideways'
/** a box on a still: left, top, right, bottom */
export type Box = [number, number, number, number]

export const STILL: Record<'farm' | 'house', Record<Way, string>> = {
  farm: { upright: farmUp, sideways: farmSide },
  house: { upright: houseUp, sideways: houseSide },
}
const SIZE: Record<Way, { w: number; h: number }> = { upright: { w: 390, h: 844 }, sideways: { w: 844, h: 390 } }

/** The screen's size, kept as it turns, and how a still's point lands on it (the still covers the screen from its top,
 *  centred upright, from its top left sideways: lab/frame.css). */
export function useRoom() {
  const [room, setRoom] = useState(() => ({ w: innerWidth, h: innerHeight }))
  useEffect(() => {
    const fit = () => setRoom({ w: innerWidth, h: innerHeight })
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])
  const way: Way = room.w > room.h ? 'sideways' : 'upright'
  const s = SIZE[way]
  const k = Math.max(room.w / s.w, room.h / s.h)
  const ox = way === 'sideways' ? 0 : (room.w - s.w * k) / 2
  const at = (x: number, y: number) => ({ x: ox + x * k, y: y * k })
  const box = (b: Box) => {
    const a = at(b[0], b[1])
    const z = at(b[2], b[3])
    return { left: a.x, top: a.y, width: z.x - a.x, height: z.y - a.y }
  }
  return { ...room, way, k, at, box }
}

/** The farm's places on the edit mode's still (their 3D outlines), and the ground inside the hedge. */
export const PLACES_AT: Partial<Record<PlaceId, Record<Way, Box>>> = {
  sheep: { upright: [127, 287, 218, 330], sideways: [351, 56, 446, 98] },
  cows: { upright: [287, 315, 346, 450], sideways: [517, 85, 586, 225] },
  hens: { upright: [302, 458, 349, 511], sideways: [537, 234, 592, 292] },
  barn: { upright: [49, 337, 92, 372], sideways: [260, 95, 315, 143] },
  silo: { upright: [61, 401, 90, 428], sideways: [278, 156, 310, 202] },
}
export const PLACE_IDS_AT = Object.keys(PLACES_AT) as PlaceId[]
export const placeName = (id: PlaceId) => PLACES[id].name
export const LAND: Record<Way, Box> = { upright: [46, 280, 358, 555], sideways: [265, 50, 605, 347] }

/** The meadows beyond the hedge: the middle of each one's label as the game drew it over the still. */
export const MEADOWS_AT: Record<ParcelId, Record<Way, { x: number; y: number }>> = {
  north: { upright: { x: 195, y: 224 }, sideways: { x: 422, y: -3 } },
  east: { upright: { x: 417, y: 410 }, sideways: { x: 659, y: 183 } },
  west: { upright: { x: -27, y: 410 }, sideways: { x: 184, y: 183 } },
  northEast: { upright: { x: 400, y: 224 }, sideways: { x: 628, y: -3 } },
  northWest: { upright: { x: -10, y: 224 }, sideways: { x: 215, y: -3 } },
}
export const MEADOW_IDS = Object.keys(MEADOWS_AT) as ParcelId[]

/** A meadow as the game offers it: for sale, not open yet at the farm's level (its level), or not next to land you
 *  have (the north-east and north-west wait for the north and the east or west). Nothing is owned in these states. */
export function meadowOf(id: ParcelId, level: number) {
  const def = PARCELS[id]
  const lock = lockedAt(`parcel:${id}`, level)
  const next = !def.after
  return { id, name: def.name, price: def.price, lock, open: next && lock === null, after: def.after?.map((a) => PARCELS[a].name) ?? [] }
}

/** The living room's pieces on the decorate still (each can be picked and dragged in the game). */
export const PIECES_AT: { type: PieceType; at: Record<Way, Box> }[] = [
  { type: 'sofa', at: { upright: [150, 312, 242, 358], sideways: [500, 165, 607, 215] } },
  { type: 'armchair', at: { upright: [72, 347, 110, 390], sideways: [425, 205, 462, 250] } },
  { type: 'pouf', at: { upright: [117, 362, 145, 385], sideways: [472, 217, 500, 242] } },
  { type: 'coffee-table', at: { upright: [170, 382, 220, 408], sideways: [531, 240, 587, 270] } },
]
/** Where a piece bought stands in the room in view: the nearest free spot (the game's `freePlaceSpot`). */
export const FREE_SPOT: Record<Way, { x: number; y: number }> = { upright: { x: 286, y: 300 }, sideways: { x: 690, y: 160 } }

/** Two boxes overlap (a gap of `pad` counts as touching). */
export const overlaps = (a: Box, b: Box, pad = 2) => a[0] < b[2] + pad && b[0] < a[2] + pad && a[1] < b[3] + pad && b[1] < a[3] + pad
export const inside = (a: Box, b: Box) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3]

/** Whether a place moved by (dx, dy) still pixels fits, and if not why (the game's words, src/farm/layout.ts). */
export function fitOf(id: PlaceId, way: Way, dx: number, dy: number): { ok: boolean; reason: string } {
  const b = PLACES_AT[id]![way]
  const moved: Box = [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy]
  if (!inside(moved, LAND[way])) return { ok: false, reason: 'Off your land' }
  for (const other of PLACE_IDS_AT) if (other !== id && overlaps(moved, PLACES_AT[other]![way])) return { ok: false, reason: `On the ${placeName(other).replace(/^The /, '').toLowerCase()}` }
  return { ok: true, reason: '' }
}
