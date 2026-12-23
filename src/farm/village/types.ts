import type { ProduceId } from '../data'
import type { Prize } from '../prize'

// What a villager is to the farm, a file each (./<their id>.ts, listed in ./index.ts): the goods they like to ask for,
// what they say, and their wishes: bigger things they want one after another, once you have done them a few favours
// (WILDS.wishEvery), each paid well and with something of theirs you get nowhere else. Data only: the rules are
// ../wilds.ts, their room is src/models/rooms/<their id>.ts.

/** One of a villager's wishes. Never change the ORDER of a villager's wishes, or put one before another, once players
 *  have the game: a farm remembers how many it granted. A new one goes last. */
export interface Wish {
  /** what it is for, in two to four words: the card's title ("The big kiln") */
  title: string
  /** what they say as they ask, and as they get it: short, warm, simple English (src/talk/kind.ts) */
  say: string
  thanks: string
  /** one to three goods; it is asked for only once the farm knows all of them */
  lines: { good: ProduceId; want: number }[]
  /** what comes with its coins (which are worked out: ../wilds.ts, `wishAsk`) */
  thing: Prize
}

export interface VillagerRow {
  /** the goods they mostly ask for (four to eight: at least two every farm knows by level 30) */
  likes: readonly ProduceId[]
  /** a few lines each: as they ask, when they need nothing, and as they thank you */
  asks: readonly string[]
  quiet: readonly string[]
  thanks: readonly string[]
  wishes: readonly Wish[]
}
