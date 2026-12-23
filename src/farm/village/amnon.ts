import type { VillagerRow } from './types'

// Amnon's wishes are one village dance: the old band again, a floor to dance on, ribbons for all, the dance itself.
export const villager: VillagerRow = {
  // (honey and lemon for the voice, an egg as the old singers do, and something sweet between two songs)
  likes: ['honey', 'lemon', 'egg', 'strawberry', 'juice', 'cherry_tart', 'marmalade'],
  asks: ['A song for a basket of these?', 'La la la! These help me sing.', 'My bow is dancing! Got any of these?'],
  quiet: ['Tap your foot. That is all I need.', 'Hum along! One note is enough.', 'The big bass is asleep. It snores low.'],
  thanks: ['I will play you a tune for that!', 'Take a bow! Not mine, I need that one.', 'Tra la la! Even the old drum smiles.'],
  wishes: [
    {
      title: 'The old band',
      say: 'The old band is back! We play loudly and eat even louder.',
      thanks: 'We played all evening. The owls asked for one more!',
      lines: [
        { good: 'egg', want: 10 },
        { good: 'strawberry', want: 12 },
        { good: 'carrot_cake', want: 2 },
      ],
      thing: { item: 'nail', n: 6 },
    },
    {
      title: 'A floor to dance on',
      say: 'Grass tickles the dancers. We are building them a floor!',
      thanks: 'I tested it with both feet. These planks were left over.',
      lines: [
        { good: 'potato', want: 8 },
        { good: 'milk', want: 8 },
        { good: 'juice', want: 4 },
      ],
      thing: { item: 'plank', n: 6 },
    },
    {
      title: 'Ribbons for all',
      say: 'Everyone wants a red ribbon. Even the goat! Any cloth?',
      thanks: 'The goat looks wonderful. She has eaten only two!',
      lines: [
        { good: 'cloth', want: 5 },
        { good: 'wool', want: 8 },
      ],
      thing: { item: 'honey', n: 5 },
    },
    {
      title: 'The village dance',
      say: 'The band, the floor, the ribbons: we dance! Sweets for all?',
      thanks: 'My old gramophone is too tired to sing. So now it blooms!',
      lines: [
        { good: 'ice_cream', want: 3 },
        { good: 'strawberry_cake', want: 4 },
        { good: 'juice', want: 5 },
      ],
      thing: { item: 'plank', n: 8 }, // becomes { decor: 'blooming-gramophone' }
    },
  ],
}
