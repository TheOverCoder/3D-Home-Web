import { temperOf } from '../../../src/life/temper'
import type { Wish } from '../../people/engine/people'
import type { Worn } from '../../people/engine/recipe'
import { PEOPLE, TRAITS } from './lives'

// How the five look: the game's own neighbours (src/data/people.ts) in the lab's people engine, in the same skin, hair and
// colours. At phone size one tells them apart by the outline first: broad in an apron, long hair, small and round in a
// skirt, tall under a wide hat, and a child.

const P = (id: string, ...colors: (string | null)[]): Worn => (colors.length ? { id, colors } : { id })

export const LOOKS: Record<string, Wish> = {
  /** Moshe: broad, in cream, a white cap; up since four */
  baker: {
    moves: { walk: 'roll', run: 'heavy', stand: 'hips', sit: 'apart', hand: 'low', seed: 33 },
    figure: { height: 1.75, age: 47, frame: 1, weight: 0.75, muscle: 0.45 },
    skin: '#c68863',
    red: 0.7,
    stubble: 0.3,
    eye: '#4a2f1a',
    hair: '#5a3a22',
    tips: '#7a5434',
    face: { noseWide: 0.2, noseOut: 0.15, browThick: 0.15 },
    rest: { smileL: 0.35, smileR: 0.4 },
    parts: {
      hair: P('short'),
      brows: P('brows-full'),
      beard: P('moustache'),
      hat: P('beanie', '#f6f0e4', '#fffaf0'),
      top: P('shirt-rolled', '#f6f0e4', '#e6dcc6', '#fffaf0'),
      bottom: P('chinos', '#5a4636', '#6e5846', '#3a2a20'),
      over: P('apron', '#fffaf0', '#c9b48f', '#8a5a36'),
      socks: P('socks-low', '#4a3a30', '#8a7058'),
      shoes: P('leather'),
    },
  },
  /** Dalia: a purple blouse and long auburn hair */
  teacher: {
    moves: { walk: 'line', run: 'light', stand: 'clasp', sit: 'crossed', hand: 'big', seed: 51 },
    figure: { height: 1.71, age: 36, frame: 0, weight: 0, muscle: 0.05 },
    skin: '#f1c7a5',
    red: 0.5,
    paint: 0.35,
    eye: '#4f7a3a',
    hair: '#7b4b2a',
    tips: '#a0683c',
    face: { eyeTilt: 0.12, lipsFull: 0.12 },
    rest: { smileL: 0.3, smileR: 0.3 },
    parts: { hair: P('long'), brows: P('brows-soft'), top: P('blouse', '#7b5aa6', '#cbb6e2', '#5f4386'), bottom: P('slim', '#283044', '#3a4460', '#1c2230'), shoes: P('flats', '#4a3560') },
  },
  /** Rina: old and small, grey curls, a red cardigan of her own making */
  knitter: {
    moves: { walk: 'small', run: 'jog', stand: 'clasp', sit: 'edge', hand: 'close', seed: 77 },
    figure: { height: 1.52, age: 76, frame: 0, weight: 0.5, muscle: -0.2 },
    skin: '#f6d5bd',
    red: 0.8,
    paint: 0.2,
    eye: '#4a6f8a',
    hair: '#b9b2a8',
    tips: '#dcd8d0',
    rest: { smileL: 0.35, smileR: 0.35 },
    parts: {
      hair: P('soft-set'),
      brows: P('brows-soft'),
      glasses: P('glasses-round'),
      top: P('tee-in', '#f4ecdc', '#f4ecdc', '#e6dcc6'),
      bottom: P('skirt-long', '#6b6255', '#8a7f6e', '#544c42'),
      over: P('cardigan', '#b23a48', '#97303d', '#f3e6d0'),
      socks: P('tights', '#d8b8a0', '#b09080'),
      shoes: P('leather', '#5a3a26'),
    },
  },
  /** Uri: tall and lean, in honey yellow under a straw hat; calm like the hives */
  beekeeper: {
    moves: { walk: 'long', run: 'low', stand: 'behind', sit: 'back', hand: 'calm', seed: 22 },
    figure: { height: 1.92, age: 55, frame: 1, weight: -0.35, muscle: 0.2 },
    skin: '#e0ac87',
    red: 0.7,
    eye: '#5a7a4a',
    hair: '#a8743f',
    tips: '#c08f58',
    face: { noseOut: 0.2, ears: 0.08 },
    rest: { smileL: 0.22, smileR: 0.22 },
    parts: {
      hair: P('short'),
      brows: P('brows-full'),
      beard: P('beard-short'),
      hat: P('straw-hat', '#e6c06e', '#d9a441'),
      top: P('shirt', '#f2cc8f', '#d9a441', '#fff3d8'),
      bottom: P('jeans', '#1f2a24', '#4a5a4e', '#2f3d35'),
      shoes: P('boots'),
    },
  },
  /** Tali: nine, dark curls in two puffs, in teal; asks why */
  child: {
    moves: { walk: 'bounce', run: 'gallop', stand: 'toesin', sit: 'tucked', hand: 'springy', seed: 60 },
    figure: { height: 1.31, age: 9, frame: 0.2, weight: 0, muscle: 0 },
    skin: '#9a6646',
    red: 0.4,
    eye: '#3a2212',
    hair: '#1c1c1c',
    tips: '#3a2a22',
    rest: { smileL: 0.4, smileR: 0.4 },
    parts: {
      hair: P('puffs'),
      brows: P('brows-soft'),
      top: P('collar-tee', '#2f8f8a', '#f2cf6b', '#f4ecda'),
      bottom: P('jeans', '#3d4a5c', '#f2cf6b', '#5a6b82'),
      socks: P('socks-low'),
      shoes: P('stripe-trainers', '#f4ecda', '#f1ead9', '#e2683c'),
    },
  },
}
// (who they are is their traits': it goes over the ways they were given here)
for (const p of PEOPLE)
  LOOKS[p.id].moves!.temper = temperOf(
    TRAITS.filter((t) => p.traits.includes(t.id)),
    LOOKS[p.id].moves!.seed!,
  )
