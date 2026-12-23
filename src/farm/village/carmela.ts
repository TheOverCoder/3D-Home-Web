import type { VillagerRow } from './types'

// Carmela, the painter: she paints one huge picture, wish by wish, and it turns out to be the player's own farm. (What
// stands on the easel in her room, src/models/rooms/carmela.ts, is her try at it.)
export const villager: VillagerRow = {
  likes: ['lemon', 'strawberry', 'pumpkin', 'egg', 'sunflower', 'blueberry', 'marmalade'],
  asks: ['I want to paint these. Then eat them!', 'My picture is hungry. So am I!', 'These colours have no name yet!'],
  quiet: ['Look at that sky. Pure lemon!', 'I met a new green today. It waved!', 'The cat walked in the yellow. Art!'],
  thanks: ['What a colour! Thank you!', 'I will paint one. The rest is lunch!', 'A whole rainbow, and in a basket!'],
  wishes: [
    {
      title: 'A very big canvas',
      say: 'This one was practice. Now a huge one! It takes cloth.',
      thanks: 'Look how big! These planks are left from the frame.',
      lines: [
        { good: 'cloth', want: 5 },
        { good: 'egg', want: 12 },
      ],
      thing: { item: 'plank', n: 5 },
    },
    {
      title: 'Red, yellow, orange',
      say: 'I used up all my sun! Red, yellow and orange, please.',
      thanks: 'The sun is in! I painted these too. Now they are yours.',
      lines: [
        { good: 'strawberry', want: 12 },
        { good: 'lemon', want: 12 },
        { good: 'pumpkin', want: 4 },
      ],
      thing: { item: 'sunflower', n: 5 },
    },
    {
      title: 'Painting in the sun',
      say: 'I paint outdoors today. My colours melt, and so do I!',
      thanks: 'Cool again! The barn is in. So is a purple cow.',
      lines: [
        { good: 'ice_cream', want: 3 },
        { good: 'juice', want: 4 },
      ],
      thing: { item: 'nail', n: 7 },
    },
    {
      title: 'The picture goes home',
      say: 'It is done! A blanket to wrap it in, and cake for us.',
      thanks: 'It is your farm, in all my colours. Stand it in the sun!',
      lines: [
        { good: 'blanket', want: 2 },
        { good: 'cheesecake', want: 2 },
      ],
      thing: { item: 'plank', n: 8 }, // becomes { decor: 'farm-painting' }
    },
  ],
}
