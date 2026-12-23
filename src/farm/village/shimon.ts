import type { VillagerRow } from './types'

// The joiner: few words, a dry one now and then. His wishes are one thing he builds, step by step: a swing for the
// village's square, and with the last of them its little sister for the farm (src/models/village/shimon.ts).

export const villager: VillagerRow = {
  likes: ['egg', 'milk', 'cloth', 'honey', 'bread', 'egg_sandwich', 'blanket'],
  asks: ['I measured twice. I need these.', 'I can make a shelf. Not an egg.', 'Short list. I like short.'],
  quiet: ['Nothing today. My shelf is straight!', 'All good. Mind the shavings.', 'Sit? That chair has no seat yet.'],
  thanks: ['Exactly right. To the millimetre.', 'Good. That was my long speech.', 'I counted. Then I smiled. Once.'],
  wishes: [
    {
      title: 'A plan for a swing',
      say: 'I will build the square a swing. First I draw. And eat.',
      thanks: 'The plan is done. Every line is straight. I checked.',
      lines: [
        { good: 'egg', want: 10 },
        { good: 'milk', want: 6 },
      ],
      thing: { item: 'nail', n: 5 },
    },
    {
      title: 'Two tall posts',
      say: 'The posts go up today. Six helpers. Six big lunches.',
      thanks: 'They stand. Yosef pushed one. It did not move. He did.',
      lines: [
        { good: 'egg_salad', want: 4 },
        { good: 'bread', want: 2 },
        { good: 'juice', want: 4 },
      ],
      thing: { item: 'plank', n: 5 },
    },
    {
      title: 'A soft seat',
      say: 'Now the seat. I measured everyone. Nobody is square.',
      thanks: 'Soft. Even I sat down. For a whole minute.',
      lines: [
        { good: 'cloth', want: 5 },
        { good: 'wool', want: 6 },
      ],
      thing: { item: 'log', n: 6 },
    },
    {
      title: 'The first push',
      say: 'The swing is ready. The square wants a party. I want cake.',
      thanks: 'It swings! I made a small one too. For your farm.',
      lines: [
        { good: 'cheesecake', want: 1 },
        { good: 'ice_cream', want: 3 },
        { good: 'juice', want: 4 },
      ],
      // becomes { decor: 'garden-swing' }
      thing: { item: 'plank', n: 8 },
    },
  ],
}
