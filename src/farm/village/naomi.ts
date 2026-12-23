import type { VillagerRow } from './types'

// Naomi, the herbalist. Her wishes are one garden for the whole village: the soil, the bees, planting day, the opening.

export const villager: VillagerRow = {
  likes: ['lettuce', 'lemon', 'honey', 'cucumber', 'mushroom', 'vinegar', 'garden_salad'],
  asks: ['These would do the village good.', 'My kettle is on. It only needs these.', 'I know a leaf for that. And these!'],
  quiet: ['The mint is happy today. So am I.', 'Sit. Breathe in. That is the sage.', 'The lavender says you need a nap.'],
  thanks: ['Good things grow around you.', 'The basil leaned over to thank you.', 'Kind hands! I know a leaf for those.'],
  wishes: [
    {
      title: 'Good soil first',
      say: 'A garden for the whole village! My diggers like a big salad.',
      thanks: 'All dug! We found old bricks down there. They are yours.',
      lines: [
        { good: 'lettuce', want: 8 },
        { good: 'carrot', want: 8 },
        { good: 'egg', want: 6 },
      ],
      thing: { item: 'brick', n: 5 },
    },
    {
      title: 'A home for bees',
      say: 'A garden needs a hum. Sunflowers and sugar will call the bees.',
      thanks: 'Hear that? They moved in! Their first honey is for you.',
      lines: [
        { good: 'sunflower', want: 4 },
        { good: 'sugar', want: 6 },
      ],
      thing: { item: 'honey', n: 4 },
    },
    {
      title: 'Planting day',
      say: 'Every house plants a leaf today. Then my cold soup, for all!',
      thanks: 'Six leaves, six muddy smiles. Shimon left you these logs.',
      lines: [
        { good: 'cucumber', want: 8 },
        { good: 'yogurt', want: 2 },
        { good: 'bread', want: 2 },
      ],
      thing: { item: 'log', n: 6 },
    },
    {
      title: 'The garden opens',
      say: 'It is all in leaf! Tea under the stars, and something sweet?',
      thanks: 'Our garden winds round and round. Here is one for your farm!',
      lines: [
        { good: 'lemon', want: 10 },
        { good: 'honey_cake', want: 2 },
        { good: 'marmalade', want: 3 },
      ],
      thing: { item: 'plank', n: 8 }, // becomes { decor: 'herb-spiral' }
    },
  ],
}
