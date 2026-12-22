// The game's people, one row each (update-v1/CONTRACTS.md §1.13): who they are, how they look (a roll of the people
// engine on dice of their own, so they look the same every time), how they sound, their picture, the hours they keep.
// The five who are always the same — the farmer, the market's manager, the contractor, the estate agent, the
// tractor's driver — and the five neighbours, each a row; the car dealer's seller (11), the shop assistant you hire and
// the six of the village behind the old gate (update-v1/WILDS-PLAN.md) come as more. Ids are by
// role, so a name can change (the villagers' are their names: a house is one person's). Everything that draws or voices one of them reads it here: the market's and the
// contractor's dresses (src/farm/state/market.ts, contractor.ts), the films' cast (src/film/cast.ts), the speech voices
// (src/talk/speech.ts), the tractor's driver (src/models/tractor.ts) and the portraits (src/ui/Portrait.tsx).
// people.test.ts holds the five of before to the looks and voices they always had.

import type { Keeper, ProduceId } from '../farm/data'
import type { Voice } from '../film/voice'
import { CONTRACTOR_LOOK, ESTATE_LOOK, MANAGER_LOOK, SELLER_LOOK, rollLook } from '../models/look'
import type { PersonLook } from '../models/person'
import type { Talker } from '../talk/speech'

export interface PersonDef {
  /** what the game calls them */
  name: string
  role: 'farmer' | 'staff' | 'neighbour' | 'seller' | 'villager'
  /** a roll of the people engine on dice of their own over a few fixed traits (`steadyLook`), or a whole look; none:
   *  no body in the world (the farmer, who is his faces) */
  look?: { seed: number; over: Partial<PersonLook> } | { whole: PersonLook }
  /** how they sound; none: read, never heard */
  voice?: Voice
  /** their portrait, under src/assets (`people/<id>`: a .webp drawn from their own model by scripts/render-item-art.mjs
   *  --people); the farmer's are his faces (src/ui/art.ts, farmer-<mood>) */
  pic: string
  /** the hours they keep (a row of HOURS in src/farm/data.ts) */
  hours?: Keeper
  /** a neighbour's: the two goods they ask for (a sale of one is worth more to their friendship), their birthday
   *  (month 1–12, date), a word for how they talk (their lines, src/talk/lines.ts, are written to it) */
  likes?: readonly [ProduceId, ProduceId]
  birthday?: { month: number; date: number }
  trait?: string
}

/** The tractor's driver: a farmer in a straw hat, both hands on the wheel (no basket), seated. */
const DRIVER_LOOK: PersonLook = { shirt: '#3f6fa3', trousers: '#3d4a5c', skin: '#e0ac87', hair: '#5a3a22', hairStyle: 0, hat: true, height: 1, basket: false, seated: true }

export const PEOPLE = {
  farmer: { name: 'The farmer', role: 'farmer', pic: 'farmer' },
  /** a salesman: quick, a little high and nasal, up and down */
  manager: {
    name: 'The manager',
    role: 'staff',
    look: { seed: 1723, over: MANAGER_LOOK },
    voice: { pitch: 128, speed: 4.8, size: 0.97, bright: 0.85, rasp: 0.04, swing: 0.9 },
    pic: 'people/manager',
  },
  /** a big man of few words: slow, deep, a rough edge */
  contractor: {
    name: 'The contractor',
    role: 'staff',
    look: { seed: 9157, over: CONTRACTOR_LOOK },
    voice: { pitch: 84, speed: 3.9, size: 1.16, bright: 0.38, rasp: 0.32, swing: 0.3 },
    pic: 'people/contractor',
    hours: 'contractor',
  },
  /** the estate agent, a salesman: lively, a little bright */
  agent: {
    name: 'The estate agent',
    role: 'staff',
    look: { seed: 4271, over: ESTATE_LOOK },
    voice: { pitch: 122, speed: 4.7, size: 1, bright: 0.7, swing: 0.8 },
    pic: 'people/agent',
    hours: 'estate',
  },
  /** the car dealer's seller (Lane Motors, update-v1/missions/11-buildings.md c9): warm, quick, sure of the paints */
  seller: {
    name: 'The car dealer',
    role: 'staff',
    look: { seed: 6113, over: SELLER_LOOK },
    voice: { pitch: 190, speed: 4.6, size: 0.92, bright: 0.75, swing: 0.7 },
    pic: 'people/seller',
    hours: 'dealer',
  },
  /** the shop assistant, hired once the shop is yours (LADDERS.clerk): a young man in the market's green and its cap,
   *  no basket; light and quick */
  clerk: {
    name: 'The shop assistant',
    role: 'staff',
    look: { seed: 2851, over: { sex: 'm', shirt: '#2c8540', trousers: '#3a3f4a', hair: '#3b2a1e', hairStyle: 0, hat: 'cap', hatBand: '#f3ead8', basket: false, height: 0.99 } },
    voice: { pitch: 148, speed: 4.6, size: 0.96, bright: 0.66, swing: 0.7 },
    pic: 'people/clerk',
  },
  /** the man on the tractor: calm, low, unhurried */
  driver: { name: 'The driver', role: 'staff', look: { whole: DRIVER_LOOK }, voice: { pitch: 96, speed: 4.1, size: 1.08, bright: 0.45, swing: 0.4 }, pic: 'people/driver' },

  // The neighbours (decisions 11 and 12): names in the game's own style, none a buyer's (NAMES in src/farm/data.ts) or
  // an animal's; each looks like their trade and sounds like their age. They come to the gate with a basket, as
  // buyers do. When they keep their hours (a HOURS row each) is 03's next part.
  /** the baker: broad, in white, his cap a white beanie (over brown skin, so they read as his clothes); a warm, round
   *  voice */
  baker: {
    name: 'Moshe',
    role: 'neighbour',
    look: {
      seed: 3307,
      over: { sex: 'm', shirt: '#f6f0e4', trousers: '#5a4636', skin: '#c68863', hair: '#5a3a22', hairStyle: 0, hat: 'beanie', hatBand: '#f6f0e4', height: 1, shoulders: 1.1, hips: 1 },
    },
    voice: { pitch: 104, speed: 4.2, size: 1.12, bright: 0.42, rasp: 0.1, swing: 0.6 },
    pic: 'people/baker',
    likes: ['flour', 'egg'],
    birthday: { month: 3, date: 14 },
    trait: 'up since four; everything is about bread',
  },
  /** the teacher: a purple blouse, long auburn hair; a clear voice that rises and falls */
  teacher: {
    name: 'Dalia',
    role: 'neighbour',
    look: { seed: 5113, over: { sex: 'f', shirt: '#7b5aa6', trousers: '#283044', skin: '#f1c7a5', hair: '#7b4b2a', hairStyle: 1, hat: false, height: 1.02 } },
    voice: { pitch: 212, speed: 4.3, size: 0.86, bright: 0.62, rasp: 0.03, swing: 0.75 },
    pic: 'people/teacher',
    likes: ['lemon', 'strawberry'],
    birthday: { month: 9, date: 1 },
    trait: 'gives top marks for everything',
  },
  /** the knitter: grey curls, small, in a red cardigan of her own making; slower, a little rasp */
  knitter: {
    name: 'Rina',
    role: 'neighbour',
    look: { seed: 7741, over: { sex: 'f', shirt: '#b23a48', trousers: '#6b6255', skin: '#f6d5bd', hair: '#b9b2a8', hairStyle: 3, hat: false, height: 0.92 } },
    voice: { pitch: 190, speed: 3.8, size: 0.9, bright: 0.48, rasp: 0.2, swing: 0.65 },
    pic: 'people/knitter',
    likes: ['wool', 'cloth'],
    birthday: { month: 12, date: 12 },
    trait: 'knits for everyone, even the cows',
  },
  /** the beekeeper: tall, in honey yellow and a straw hat; calm, low and level, like his hives */
  beekeeper: {
    name: 'Uri',
    role: 'neighbour',
    look: { seed: 2203, over: { sex: 'm', shirt: '#f2cc8f', trousers: '#1f2a24', skin: '#e0ac87', hair: '#a8743f', hairStyle: 3, hat: 'straw', hatBand: '#d9a441', height: 1.06 } },
    voice: { pitch: 98, speed: 3.7, size: 1.06, bright: 0.32, rasp: 0.08, swing: 0.3 },
    pic: 'people/beekeeper',
    likes: ['sugar', 'lemon_cake'],
    birthday: { month: 5, date: 20 },
    trait: 'calm and slow; hums like his bees',
  },
  /** the child: small, a big head and dark curls, in teal; high and quick */
  child: {
    name: 'Tali',
    role: 'neighbour',
    look: { seed: 6029, over: { sex: 'f', shirt: '#2f8f8a', trousers: '#3d4a5c', skin: '#9a6646', hair: '#1c1c1c', hairStyle: 3, hat: false, height: 0.9, head: 1.1, shoulders: 0.88, hips: 1 } },
    voice: { pitch: 290, speed: 5.2, size: 0.72, bright: 0.82, rasp: 0, swing: 1 },
    pic: 'people/child',
    likes: ['milk', 'egg'],
    birthday: { month: 7, date: 7 },
    trait: 'loves every animal; asks why',
  },

  /** the caravan's leader in the desert (src/farm/wilds.ts, its challenges): a wide straw hat against the sun, a sand-blue
   *  robe's colour, a weathered face; deep and slow, a storyteller */
  caravan: {
    name: 'The caravan leader',
    role: 'staff',
    look: { seed: 1289, over: { sex: 'm', shirt: '#3d6f8f', trousers: '#d8c6a0', skin: '#9a6646', hair: '#5a5650', hairStyle: 0, hat: 'straw', hatBand: '#b8493a', height: 1.04, basket: false } },
    voice: { pitch: 94, speed: 3.9, size: 1.1, bright: 0.42, rasp: 0.2, swing: 0.6 },
    pic: 'people/caravan',
  },

  // The village behind the old gate (src/farm/wilds.ts), one a house, in the houses' order: they ask at their doors and
  // never come to the farm's gate, so none has a birthday or a friendship to keep.
  /** the potter: clay on his apron, grey at the temples; low and easy */
  yosef: {
    name: 'Yosef',
    role: 'villager',
    look: { seed: 8117, over: { sex: 'm', shirt: '#b5653a', trousers: '#4a4038', skin: '#c68863', hair: '#77716a', hairStyle: 0, hat: false, height: 1.02, shoulders: 1.08 } },
    voice: { pitch: 100, speed: 4, size: 1.08, bright: 0.4, rasp: 0.14, swing: 0.5 },
    pic: 'people/yosef',
    trait: 'his hands are always in clay',
  },
  /** the cook: round and rosy, her hair up under a white cap; warm and quick */
  esther: {
    name: 'Esther',
    role: 'villager',
    look: {
      seed: 4409,
      over: { sex: 'f', shirt: '#e2a93b', trousers: '#5a4636', skin: '#e0ac87', hair: '#3b2a1e', hairStyle: 3, hat: 'beanie', hatBand: '#f6f0e4', height: 0.96, shoulders: 1.02, hips: 1.08 },
    },
    voice: { pitch: 198, speed: 4.5, size: 0.92, bright: 0.58, rasp: 0.08, swing: 0.85 },
    pic: 'people/esther',
    trait: 'tastes everything twice',
  },
  /** the joiner: tall and spare, in a green shirt and a cap; few words, a dry one now and then */
  shimon: {
    name: 'Shimon',
    role: 'villager',
    look: { seed: 6397, over: { sex: 'm', shirt: '#4f7a52', trousers: '#3f3a34', skin: '#f1c7a5', hair: '#a8743f', hairStyle: 0, hat: 'cap', hatBand: '#6b4a2f', height: 1.06 } },
    voice: { pitch: 92, speed: 3.9, size: 1.1, bright: 0.36, rasp: 0.18, swing: 0.35 },
    pic: 'people/shimon',
    trait: 'measures twice, talks once',
  },
  /** the painter: a sky blue smock, long black hair; light, her voice up and down */
  carmela: {
    name: 'Carmela',
    role: 'villager',
    look: { seed: 2731, over: { sex: 'f', shirt: '#6fa8cf', trousers: '#e9e2d4', skin: '#9a6646', hair: '#1c1c1c', hairStyle: 1, hat: false, height: 1.01 } },
    voice: { pitch: 220, speed: 4.4, size: 0.86, bright: 0.7, rasp: 0.02, swing: 0.95 },
    pic: 'people/carmela',
    trait: 'sees colours nobody else does',
  },
  /** the fiddler: old and merry, white hair, a wine-red waistcoat; a voice that sings */
  amnon: {
    name: 'Amnon',
    role: 'villager',
    look: { seed: 9511, over: { sex: 'm', shirt: '#7d2f42', trousers: '#2f3a4f', skin: '#f6d5bd', hair: '#e8e4dc', hairStyle: 3, hat: false, height: 0.95 } },
    voice: { pitch: 132, speed: 4.3, size: 0.98, bright: 0.55, rasp: 0.22, swing: 1 },
    pic: 'people/amnon',
    trait: 'hums between the words',
  },
  /** the herbalist: a straw hat, sage green, grey plait; slow and kind */
  naomi: {
    name: 'Naomi',
    role: 'villager',
    look: { seed: 3823, over: { sex: 'f', shirt: '#9bb08a', trousers: '#6b6255', skin: '#e0ac87', hair: '#b9b2a8', hairStyle: 1, hat: 'straw', hatBand: '#7b5aa6', height: 0.97 } },
    voice: { pitch: 178, speed: 3.8, size: 0.92, bright: 0.44, rasp: 0.12, swing: 0.55 },
    pic: 'people/naomi',
    trait: 'knows a leaf for everything',
  },
} as const satisfies Record<string, PersonDef>
export type PersonId = keyof typeof PEOPLE
export const PERSON_IDS = Object.keys(PEOPLE) as PersonId[]

/** The neighbours (the rows whose role is one), by role. */
export type NeighbourId = { [K in PersonId]: (typeof PEOPLE)[K]['role'] extends 'neighbour' ? K : never }[PersonId]
export const NEIGHBOUR_IDS = PERSON_IDS.filter((id) => PEOPLE[id].role === 'neighbour') as NeighbourId[]
export const isNeighbour = (v: unknown): v is NeighbourId => NEIGHBOUR_IDS.includes(v as NeighbourId)

/** The villagers behind the old gate: the k-th lives in the k-th house (src/farm/wilds.ts). */
export type VillagerId = { [K in PersonId]: (typeof PEOPLE)[K]['role'] extends 'villager' ? K : never }[PersonId]
export const VILLAGER_IDS = PERSON_IDS.filter((id) => PEOPLE[id].role === 'villager') as VillagerId[]

/** A person's row. */
export const personById = (id: PersonId): PersonDef => PEOPLE[id]

/** The same person every time: their traits rolled on dice of their own (never the farm's), over the traits fixed. */
export function steadyLook(seed: number, over: Partial<PersonLook>): PersonLook {
  let a = seed
  const dice = () => {
    a = (a * 16807) % 2147483647
    return a / 2147483647
  }
  return rollLook(dice, over)
}

/** How a person looks (null: no body in the world). */
export function personLook(id: PersonId): PersonLook | null {
  const look = personById(id).look
  if (!look) return null
  return 'whole' in look ? { ...look.whole } : steadyLook(look.seed, look.over)
}

/** How a person speaks aloud (src/talk/speech.ts): their own voice, kept as one of the game's fixed characters'
 *  (null: never heard). */
export function talkerOf(id: PersonId): Talker | null {
  const voice = personById(id).voice
  return voice ? { key: id, female: personLook(id)?.sex === 'f', voice, fixed: true } : null
}
