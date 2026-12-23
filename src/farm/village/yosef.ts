import type { VillagerRow } from './types'

export const villager: VillagerRow = {
  likes: ['egg', 'milk', 'flour'],
  asks: ['I am all clay. Could you bring these?'],
  quiet: ['The kiln is warm. So is the bench!'],
  thanks: ['Ha! Worth more than my best jar.'],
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
  ],
}
