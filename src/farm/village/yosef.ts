import type { VillagerRow } from './types'

// The potter. His wishes are one story: the big kiln is built, its first jar comes out square, he finds a glaze, and the
// first great firing is opened with the whole village round it.

export const villager: VillagerRow = {
  likes: ['egg', 'milk', 'flour', 'potato', 'bread', 'vinegar', 'marmalade'],
  asks: ['I am all clay. Could you bring these?', 'My pot will fall if I get up. Help?', 'Potters eat a lot. It is the spinning.'],
  quiet: ['The kiln is warm. So is the bench!', 'I made a cup. It leans. So do I.', 'Shh. The cat sleeps, the jars dry.'],
  thanks: ['Ha! Worth more than my best jar.', 'I would hug you, but look at my hands!', 'I will name a teapot after you!'],
  wishes: [
    {
      title: 'The big kiln',
      say: 'I am building a bigger kiln. My helpers eat a lot!',
      thanks: 'It is lit! The first bricks are yours.',
      lines: [
        { good: 'egg', want: 8 },
        { good: 'milk', want: 6 },
        { good: 'flour', want: 4 },
      ],
      thing: { item: 'brick', n: 6 },
    },
    {
      title: 'The square jar',
      say: 'My first jar came out square! I think better with lunch.',
      thanks: 'Round at last! Take the planks it dried on.',
      lines: [
        { good: 'bread', want: 2 },
        { good: 'cheese', want: 2 },
        { good: 'tomato', want: 10 },
      ],
      thing: { item: 'plank', n: 6 },
    },
    {
      title: 'A golden glaze',
      say: 'I want a glaze as gold as marmalade. I must look. And taste.',
      thanks: 'That is the gold! Have some iron. It makes the reds.',
      lines: [
        { good: 'marmalade', want: 3 },
        { good: 'vinegar', want: 2 },
        { good: 'honey', want: 6 },
      ],
      thing: { item: 'iron', n: 7 },
    },
    {
      title: 'Opening the kiln',
      say: 'Today we open the big kiln! It is hot. Everyone wants ice cream.',
      thanks: 'He came out crowing! The first big one is for you.',
      lines: [
        { good: 'ice_cream', want: 4 },
        { good: 'cheesecake', want: 3 },
        { good: 'juice', want: 5 },
      ],
      // becomes { decor: 'clay-rooster' }
      thing: { item: 'plank', n: 8 },
    },
  ],
}
