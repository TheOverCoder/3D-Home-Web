// The content's rows as lists, each row with its folder's name for an id, and how a list of the game takes them in. Plain
// data: the rules read it (src/farm/data.ts and the tables beside it).

import { CROP_ROWS, DECOR_ROWS, GOOD_ROWS, type ContentCropId, type ContentDecorId, type ContentGoodId } from './rows'
import type { CropRow, DecorationRow, GoodRow } from './types'

/** Rows as a list, the first to open first (those of one level by the alphabet). */
const listed = <K extends string, R extends { level: number }>(rows: Record<K, R>) => (Object.keys(rows) as K[]).map((id) => ({ id, ...rows[id] })).sort((a, b) => a.level - b.level)

export const CONTENT_GOODS = listed<ContentGoodId, GoodRow>(GOOD_ROWS)
export const CONTENT_CROPS = listed<ContentCropId, CropRow>(CROP_ROWS)
export const CONTENT_DECOR = listed<ContentDecorId, DecorationRow>(DECOR_ROWS)

/** One thing by id for each row of a list, those for which `of` gives none left out: a table's rows, to spread into it. */
export function tableOf<R extends { id: string }, V>(rows: readonly R[], of: (row: R) => V | undefined): Record<R['id'], V> {
  return Object.fromEntries(rows.flatMap((r) => (of(r) === undefined ? [] : [[r.id, of(r)]]))) as Record<R['id'], V>
}

/** A list of the game with the content's things in their places: each right after the one it names (`after`), those that
 *  name none at the end. */
export function placed<T extends { id: string }>(list: readonly T[], rows: readonly { id: string; after?: string }[], make: (id: string) => T): T[] {
  const following = (id: string | undefined): T[] => rows.filter((r) => r.after === id).flatMap((r) => [make(r.id), ...following(r.id)])
  return [...list.flatMap((t) => [t, ...following(t.id)]), ...following(undefined)]
}
