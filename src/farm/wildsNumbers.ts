// The wilds' numbers (update-v1/WILDS-PLAN.md), alone in a file that imports nothing: the farm's tables (./data.ts, its
// ladders' words; ./unlocks.ts, the gates' level) read them as they are made, and the rules (./wilds.ts) read those
// tables. Everything but the tables asks ./wilds.ts, which hands them on.

export const WILDS = {
  /** the level the old gates open at */
  opens: 30,
  /** the wild country's bag: how many goods it holds at first, and how many more a step of each of its two ladders
   *  brings (`bag`, then `bag-big`) */
  bag: 20,
  bagStep: 5,
  bagBigStep: 10,
  /** the most glades growing at a time, and how many places of soil a glade has */
  spots: 12,
  places: 4,
  /** nothing planted out there is ripe sooner than this (seconds) */
  growLeast: 7200,
  /** a small thing picked is there again after this (seconds), and how many picked ones the farm remembers */
  regrow: 28_800,
  pickedKept: 64,
  /** the find of a sight of the wild country (src/wilds/sights.ts) is there again after this (seconds), and how many
   *  taken ones the farm remembers */
  refind: 18_000,
  takenKept: 40,
  /** the village's houses */
  houses: 6,
  /** how long a villager's request stands (seconds), at each step of the `patience` ladder */
  stands: [7200, 14_400, 21_600, 28_800, 43_200],
  /** how long a house is quiet between two requests (seconds: from, to), and the chance it asks at the end of it (else
   *  it is quiet for another such while) */
  quiet: [2700, 7200],
  asks: 0.75,
  /** what a favour's goods are worth at home (coins, from and to; one dear good may be worth more): so much that a
   *  walk through the gate brings about what a minute at home does with one door asking, and a little more with
   *  several (src/sim/late.ts says it); and how many of one good a favour asks for at most */
  favour: [80, 160],
  favourMost: 12,
  /** a villager pays this many times what an order would, never more than `payMost` */
  pay: 2,
  payMost: 99_999,
  /** a villager's next wish comes after this many favours done them (src/farm/village), and pays this many times what
   *  an order would, its goods counted as worth `wishLeast` at least: a wish of eggs and milk is a big day too, always
   *  clearly better than a favour */
  wishEvery: 3,
  wishPay: 3,
  wishLeast: 300,
  /** the desert: the seconds between two challenges, the camel train's clock, its camels, and the digs that bring the
   *  buried chest up */
  wait: 18_000,
  train: 240,
  camels: 5,
  digs: 3,
  /** the caravan's lamps: how many, the clock you set out with, and what each one lit gives back (the last gives none:
   *  the trail is lit) */
  lamps: 7,
  lampsClock: 60,
  lampGives: 15,
  /** a saved glade is within this many cells of the gate */
  far: 1_000_000,
} as const
