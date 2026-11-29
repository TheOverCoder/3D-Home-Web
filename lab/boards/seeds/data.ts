import { CROPS, type CropDef, type CropId } from '../../../src/farm/data'
import { lockedAt } from '../../../src/farm/unlocks'
import { readyAt, span } from '../../../src/lib/time'

// The seed packets' states, from the game's own tables: the crops and what they cost, grow and give (CROPS), the level
// each opens at (UNLOCKS, lockedAt), how a packet says its time (src/farm/panels/Seeds.tsx, packetTime: a long crop
// says when it will be ready, on the device's clock — here a morning at 11:00, as the yard's still). What is in the silo
// and how many beds are in reach are the state's. `last` (the crop planted last) is SAMPLE DATA: the game does not keep
// it yet (the proposal's ✦).

export interface SeedsState {
  level: number
  coins: number
  /** empty beds in reach: one press plants them all, as far as the coins go */
  beds: number
  /** what is in the silo */
  stock: Partial<Record<CropId, number>>
  /** the crop planted last (sample data: the game does not keep it) */
  last: CropId | null
}

/** A crop of an hour or more is for while you are away: its packet says when it will be ready (Seeds.tsx, LONG_CROP). */
const LONG_CROP = 3600
/** The morning the lab's packets are read at: the yard's still is at 11:00. */
const NOW = new Date(2026, 10, 29, 11, 0).getTime()
const TOMORROW = 'tomorrow '

export interface Packet {
  c: CropDef
  lock: number | null
  time: { text: string; night: boolean }
  /** the beds one press plants: every empty bed in reach, as far as the coins go (plantBeds) */
  beds: number
  /** what one press costs: the seeds for those beds */
  cost: number
  /** what those beds will give: the crop's yield a bed, times the beds */
  gives: number
  stock: number
  /** the coins reach one bed's seeds at least */
  afford: boolean
  /** the one planted last (sample data) */
  again: boolean
}

export function packetTime(c: CropDef): { text: string; night: boolean } {
  if (c.growSeconds < LONG_CROP) return { text: span(c.growSeconds), night: false }
  const at = readyAt(c.growSeconds, NOW, 'en-GB')
  if (at.startsWith(TOMORROW)) return { text: at.slice(TOMORROW.length), night: true }
  return /^\d/.test(at) ? { text: at, night: false } : { text: span(c.growSeconds), night: false }
}

export const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** What is open first (in the table's order), then what a level opens next, in the order the levels come. */
export function packetsOf(s: SeedsState, againFirst = false): { open: Packet[]; later: Packet[] } {
  const all = CROPS.map((c, i): Packet & { i: number } => {
    // (as the game plants: every bed in reach while the coins go; none, and one bed's seeds is what is missing)
    const beds = Math.max(1, Math.min(s.beds, Math.floor(s.coins / c.seedCost)))
    return {
      i,
      c,
      lock: lockedAt(`crop:${c.id}`, s.level),
      time: packetTime(c),
      beds,
      cost: c.seedCost * beds,
      gives: c.yield * beds,
      stock: s.stock[c.id] ?? 0,
      afford: s.coins >= c.seedCost,
      again: s.last === c.id,
    }
  }).sort((a, b) => (a.lock ?? 0) - (b.lock ?? 0) || a.i - b.i)
  const open = all.filter((p) => p.lock === null)
  if (againFirst) open.sort((a, b) => Number(b.again) - Number(a.again))
  return { open, later: all.filter((p) => p.lock !== null) }
}
