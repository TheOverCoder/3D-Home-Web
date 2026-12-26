import type { Bench } from './bench'
import type { Design } from './looks'

// What every kind of piece is made from: its set, its measures (metres), and the few things it can be asked.

export type Ask = {
  /** its width, depth and height over all */
  w: number
  d: number
  h: number
  /** how many sit on it, how many sleep */
  seats: number
  sleeps: number
  /** how many drawers, shelves or doors, as the kind means it */
  n: number
  /** a sofa round a corner */
  corner: boolean
  /** things on it; cushions and a blanket */
  dressed: boolean
  cosy: boolean
  /** four posts and a cloth over a bed; a lid open, a door ajar: the kind's own extra */
  extra: boolean
  /** paper over it, for a room: nothing hangs under its foot */
  inRoom?: boolean
  /** which kind of room it is for (what a picture shows), and a picture asked for by name */
  of?: string
  art?: string
}
export type Span = [min: number, usual: number, max: number]
export type Row =
  | 'seats'
  | 'sleeps'
  | 'n'
  | 'corner'
  | 'dressed'
  | 'cosy'
  | 'extra'
  | 'legs'
  | 'back'
  | 'arms'
  | 'seat'
  | 'top'
  | 'edge'
  | 'door'
  | 'handle'
  | 'shade'
  | 'crest'
  | 'wood'
  | 'paint'
  | 'cloth'
  | 'metal'
  | 'pattern'
export type Group = 'seats' | 'tables' | 'beds' | 'stores' | 'kitchen' | 'bath' | 'lights' | 'walls' | 'small' | 'shop' | 'work' | 'life'
export type Kind = {
  id: string
  /** Hebrew */
  label: string
  group: Group
  w: Span
  d: Span
  h: Span
  /** where it goes: on the floor, on a wall (its back at z 0, its foot at `hang`), from the ceiling, under the rest */
  layer: 'floor' | 'wall' | 'ceiling' | 'rug' | 'top'
  /** on a wall: how high its foot hangs */
  hang?: number
  /** which settings mean something to it */
  rows: Row[]
  /** how often the dice bring it (1) */
  weight?: number
  make: (b: Bench, D: Design, a: Ask) => void
}
/** Where a value of 0 to 1 stands in a kind's span: a half is the usual. */
export const spanAt = ([lo, mid, hi]: Span, t: number) => (t < 0.5 ? lo + (mid - lo) * t * 2 : mid + (hi - mid) * (t - 0.5) * 2)
