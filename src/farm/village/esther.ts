import type { VillagerRow } from './types'

// Esther, the cook. Her wishes are one story: a feast for the whole village, from the soup to the table it was eaten at.

export const villager: VillagerRow = {
  likes: ['carrot', 'tomato', 'egg', 'corn', 'butter', 'cheese', 'bread'],
  asks: ['My pot needs these. All of them!', 'I tasted it twice. It wants these.', 'A pinch? No, no. I said a basket!'],
  quiet: ['Soup is on. Smell that?', 'Take a spoon. Take two, I always do!', 'Shh. The dough is having its nap.'],
  thanks: ['Oh, these are perfect! I tasted one.', 'Into the pot! Well, nearly all of it.', 'You bring it, I stir it. What a team!'],
  wishes: [
    {
      title: 'The biggest pot',
      say: 'I want to cook a feast for the whole village! Soup comes first.',
      thanks: 'It bubbles! I tasted it. Twice. Then twice more.',
      lines: [
        { good: 'carrot', want: 14 },
        { good: 'tomato', want: 12 },
        { good: 'corn', want: 8 },
      ],
      thing: { item: 'brick', n: 5 },
    },
    {
      title: 'Bread for everyone',
      say: 'Soup needs bread, and my village eats a lot of bread!',
      thanks: 'Forty loaves! Yosef ate one. I saw the crumbs.',
      lines: [
        { good: 'flour', want: 10 },
        { good: 'egg', want: 10 },
        { good: 'butter', want: 4 },
      ],
      thing: { item: 'nail', n: 6 },
    },
    {
      title: 'The sweet table',
      say: 'Now the best part: dessert! Two kinds. No, three!',
      thanks: 'I hid one slice for you. Behind the flour. Sh!',
      lines: [
        { good: 'cheesecake', want: 3 },
        { good: 'ice_cream', want: 3 },
        { good: 'marmalade', want: 3 },
      ],
      thing: { item: 'honey', n: 6 },
    },
    {
      title: 'The village feast',
      say: 'Tonight we all eat together! Only the last dishes to go.',
      thanks: 'What a night! The feast table is yours. Set it for friends!',
      lines: [
        { good: 'garden_salad', want: 5 },
        { good: 'cheese', want: 4 },
        { good: 'yogurt', want: 4 },
      ],
      // becomes { decor: 'feast-table' } (src/models/village/esther.ts)
      thing: { item: 'plank', n: 8 },
    },
  ],
}
