import type { Spot } from '../data/maps'
import { BEES, LYING, MILL, OAK, RING_STONES } from './sightPlans'

// The worlds behind the old gates (update-v1/WILDS-PLAN.md): one engine for all of them (./generate.ts makes a chunk,
// ./stream.ts keeps those round you, ./Wilds.tsx draws them), so a world is a row here — what grows in it, what sites
// it has, its ground, its haze. A world has no end, is the same for every player and every visit (its seed), and is
// never saved; what a player did there is (src/farm/state/wilds.ts).

export type WorldId = 'desert' | 'nature' | 'village'
export const WORLD_IDS: readonly WorldId[] = ['desert', 'nature', 'village']

/** Everything that stands in a world, each a model drawn as one crowd (./kinds.ts has how each is drawn). */
export type KindId =
  | 'dune'
  | 'dune-small'
  | 'acacia'
  | 'palm'
  | 'tuft'
  | 'jar'
  | 'tent'
  | 'house-flat'
  | 'house-dome'
  | 'house-two'
  | 'camel'
  | 'well'
  | 'fire'
  | 'rock'
  | 'rock-flat'
  | 'oak'
  | 'birch'
  | 'pine'
  | 'poplar'
  | 'bush'
  | 'flowers'
  | 'reeds'
  | 'fern'
  | 'mushrooms'
  | 'log'
  | 'olive'
  | 'cypress'
  | 'lavender'
  | 'pool'
  | SightId

/** The wild country's places worth walking to (./sights.ts), each one model. */
export type SightId = 'hollow-oak' | 'old-mill' | 'stone-ring' | 'bee-tree'

/** What a kind takes up on the ground. */
export interface KindRow {
  /** the trunk or the walls you bump into: circles about it (x, z before it is turned, radius; m at scale 1); none: you walk through it */
  blocks?: readonly (readonly [number, number, number])[]
  /** how far its soft shadow reaches (m at scale 1); none: no shadow */
  shade?: number
  /** how far from its middle nothing else is put (m at scale 1) */
  room: number
  /** the row of the haze's table it is drawn by (src/farm/strollReach.ts, SHOWS) */
  shows: 'small' | 'bench' | 'tall'
}

/** Circles of radius `r` round a ring of radius `out`, from angle `from` to `to` (0 along +z), no wider apart than they
 *  overlap: a wall that bends. */
const ring = (out: number, r: number, from: number, to: number): [number, number, number][] => {
  const n = Math.ceil(((to - from) * out) / (r * 1.6))
  return Array.from({ length: n + 1 }, (_, k) => [Math.sin(from + ((to - from) * k) / n) * out, Math.cos(from + ((to - from) * k) / n) * out, r])
}
/** The same along a straight wall. */
const wall = (x0: number, z0: number, x1: number, z1: number, r: number): [number, number, number][] => {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (r * 1.6)))
  return Array.from({ length: n + 1 }, (_, k) => [x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n, r])
}

export const KINDS: Record<KindId, KindRow> = {
  dune: { blocks: [[-3.4, 0, 1.3], [-1.2, 0, 1.9], [1.2, 0, 1.9], [3.4, 0, 1.3]], room: 6, shows: 'tall' }, // prettier-ignore
  'dune-small': { blocks: [[-1.1, 0, 1], [1.1, 0, 1]], room: 3, shows: 'tall' }, // prettier-ignore
  acacia: { blocks: [[0, 0, 0.3]], shade: 2.6, room: 2.8, shows: 'tall' },
  palm: { blocks: [[0, 0, 0.28]], shade: 1.8, room: 1.6, shows: 'tall' },
  tuft: { room: 0.3, shows: 'small' },
  jar: { blocks: [[0, 0, 0.25]], shade: 0.36, room: 0.4, shows: 'small' },
  tent: { blocks: [[-1, 0, 1.25], [1, 0, 1.25]], shade: 2.5, room: 3, shows: 'tall' }, // prettier-ignore
  'house-flat': { blocks: [[-1.1, 0, 1.75], [1.1, 0, 1.75]], shade: 3.1, room: 3.6, shows: 'tall' }, // prettier-ignore
  'house-dome': { blocks: [[0, 0, 2]], shade: 2.6, room: 3, shows: 'tall' },
  'house-two': { blocks: [[-1.7, 0, 1.8], [0.2, 0, 1.8], [1.9, 0, 1.6]], shade: 3.8, room: 4.4, shows: 'tall' }, // prettier-ignore
  camel: { blocks: [[0, -0.45, 0.42], [0, 0.45, 0.42]], shade: 1.1, room: 1.7, shows: 'bench' }, // prettier-ignore
  well: { blocks: [[0, 0, 0.8]], shade: 1.1, room: 1.5, shows: 'bench' },
  fire: { blocks: [[0, 0, 0.45]], shade: 0.7, room: 1.2, shows: 'small' },
  rock: { blocks: [[0, 0, 0.55]], shade: 0.75, room: 0.9, shows: 'bench' },
  'rock-flat': { shade: 0.45, room: 0.5, shows: 'small' },
  oak: { blocks: [[0, 0, 0.36]], shade: 2.5, room: 2.6, shows: 'tall' },
  birch: { blocks: [[0, 0, 0.24]], shade: 1.7, room: 1.9, shows: 'tall' },
  pine: { blocks: [[0, 0, 0.3]], shade: 1.6, room: 1.9, shows: 'tall' },
  poplar: { blocks: [[0, 0, 0.28]], shade: 1.2, room: 1.5, shows: 'tall' },
  bush: { blocks: [[0, 0, 0.42]], shade: 0.6, room: 0.8, shows: 'bench' },
  flowers: { room: 0.3, shows: 'small' },
  reeds: { room: 0.3, shows: 'small' },
  fern: { room: 0.4, shows: 'small' },
  mushrooms: { room: 0.3, shows: 'small' },
  log: { blocks: [[-0.7, 0, 0.26], [0, 0, 0.26], [0.7, 0, 0.26]], shade: 0.9, room: 1.2, shows: 'bench' }, // prettier-ignore
  olive: { blocks: [[0, 0, 0.3]], shade: 1.7, room: 2, shows: 'tall' },
  cypress: { blocks: [[0, 0, 0.3]], shade: 0.8, room: 1.1, shows: 'tall' },
  lavender: { room: 0.3, shows: 'small' },
  pool: { blocks: [[0, 0, 3.1]], room: 3.6, shows: 'bench' },
  // (where their walls and stones stand: ./sightPlans.ts; the way into the hollow oak, along +z, is open)
  'hollow-oak': { blocks: ring(OAK.wall, 0.42, OAK.gap, Math.PI * 2 - OAK.gap), shade: 5, room: 3, shows: 'tall' },
  'old-mill': { blocks: [...MILL.walls.flatMap((w) => wall(...w, 0.26)), [-5.5, 0, 0.5], [MILL.pond.x, MILL.pond.z, 3.1 * MILL.pond.scale]], shade: 4.6, room: 6.5, shows: 'tall' },
  'stone-ring': { blocks: [...RING_STONES.filter((s) => s.tall > 0).map((s): [number, number, number] => [s.x, s.z, s.broad * 0.8]), ...LYING], room: 8.4, shows: 'tall' },
  'bee-tree': { blocks: [[0, 0, BEES.trunk]], shade: 3.4, room: 1.4, shows: 'tall' },
}

/** One thrown over a grid: in each cell of `every` metres at most one, of one of `of` (its share of the cells, 0…1, by
 *  mood). `patch`: they come in patches this many metres across, with bare ground between. */
export interface Layer {
  every: 4 | 8 | 16 | 32
  patch: number
  /** each mood's kinds, and the share of the cells each stands in at the heart of a patch */
  of: readonly Partial<Record<KindId, number>>[]
  /** the sizes they come in */
  scale: readonly [number, number]
}

/** A site: a place made by hand from a few things, one in some of the cells of `SITE` metres. */
export type SiteId = 'oasis' | 'camp' | 'hamlet' | 'glade' | 'pond' | 'grove'

export interface WorldRow {
  id: WorldId
  /** as the gate, the card and the compass say it */
  name: string
  seed: number
  /** the gate back, where its opening faces, and where you come out of it */
  gate: Spot
  start: Spot
  /** nothing grows this near the middle (m): the gate and what the world has there */
  clear: number
  /** the ground's two colours at each mood (bare, and in patches), and its texture */
  ground: { moods: readonly (readonly [string, string])[]; surface: 'grass' | 'stone' }
  /** the haze's thickness, a share of the farm's: what stands at the edge of what is made must be lost in it */
  haze: number
  /** the haze's colour at noon: the air of the place (the day turns it as it turns the farm's) */
  air: string
  /** the share of the ground near you with a clump of grass on it (./Cover.tsx) */
  cover: number
  /** the sand's ripples, and how much of the ground's grain shows (1: all of it) */
  ripples?: boolean
  grain: number
  /** how wide a mood is (m) */
  mood: number
  layers: readonly Layer[]
  /** the sites, and the share of the cells each is in */
  sites: Partial<Record<SiteId, number>>
  /** does it rain or snow there, and do its leaves and its ground follow the seasons? */
  weather: boolean
}

export const WORLDS: Record<WorldId, WorldRow> = {
  // sand, dunes and stony flats; oases, nomads' camps and hamlets of mud brick far apart
  desert: {
    id: 'desert',
    name: 'The desert',
    seed: 40961,
    gate: { x: 0, z: -6, heading: Math.PI },
    start: { x: 0, z: -3, heading: Math.PI },
    clear: 15,
    ground: { moods: [['#d9b27a', '#e6c48e'], ['#cfa56c', '#dcb67f'], ['#b99a70', '#a98c66']], surface: 'stone' }, // prettier-ignore
    haze: 0.55,
    air: '#dcc9a8',
    cover: 0.05,
    ripples: true,
    grain: 0.3,
    mood: 210,
    layers: [
      {
        every: 16,
        patch: 90,
        scale: [0.85, 1.35],
        of: [
          { dune: 0.6, 'dune-small': 0.3 },
          { dune: 0.18, 'dune-small': 0.24, acacia: 0.4 },
          { acacia: 0.42, rock: 0.42 },
        ],
      },
      {
        every: 8,
        patch: 40,
        scale: [0.7, 1.5],
        of: [
          { tuft: 0.24, 'rock-flat': 0.05 },
          { tuft: 0.55, 'rock-flat': 0.16, rock: 0.07 },
          { rock: 0.2, 'rock-flat': 0.4, tuft: 0.25 },
        ],
      },
    ],
    sites: { oasis: 0.22, camp: 0.2, hamlet: 0.18 },
    weather: false,
  },
  // woods, meadows and heath; ponds, and now and then a glade whose ground is ready to plant
  nature: {
    id: 'nature',
    name: 'The wild country',
    seed: 77213,
    gate: { x: 0, z: -6, heading: Math.PI },
    start: { x: 0, z: -3, heading: Math.PI },
    clear: 13,
    ground: { moods: [['#79995a', '#8fae66'], ['#6f9152', '#64854b'], ['#5f7f48', '#56733f']], surface: 'grass' }, // prettier-ignore
    haze: 0.55,
    air: '#b7cbd0',
    cover: 0.86,
    grain: 1,
    mood: 190,
    layers: [
      {
        every: 8,
        patch: 62,
        scale: [0.8, 1.25],
        of: [
          { oak: 0.09, birch: 0.08 },
          { oak: 0.26, birch: 0.28, poplar: 0.08 },
          { pine: 0.62, oak: 0.08 },
        ],
      },
      {
        every: 8,
        patch: 34,
        scale: [0.75, 1.3],
        of: [
          { bush: 0.1, rock: 0.04 },
          { bush: 0.18, log: 0.05 },
          { log: 0.07, rock: 0.14, bush: 0.05 },
        ],
      },
      { every: 4, patch: 22, scale: [0.75, 1.3], of: [{ flowers: 0.5 }, { fern: 0.18, flowers: 0.2, mushrooms: 0.04 }, { fern: 0.3, mushrooms: 0.1 }] },
    ],
    sites: { glade: 0.4, pond: 0.24, grove: 0.14 },
    weather: true,
  },
  // olive groves, cypresses and lavender round the village (its houses: ./village.ts)
  village: {
    id: 'village',
    name: 'The village',
    seed: 19087,
    gate: { x: -2, z: 24, heading: 0 },
    start: { x: -2, z: 20.5, heading: 0 },
    clear: 27,
    ground: { moods: [['#8f9f58', '#a5a964'], ['#83984f', '#95a35a'], ['#a09f5f', '#b0a86a']], surface: 'grass' }, // prettier-ignore
    haze: 0.55,
    air: '#cfcdbb',
    cover: 0.7,
    grain: 1,
    mood: 170,
    layers: [
      { every: 8, patch: 58, scale: [0.85, 1.3], of: [{ olive: 0.5 }, { olive: 0.18, cypress: 0.28 }, { cypress: 0.1, olive: 0.1 }] },
      { every: 8, patch: 30, scale: [0.7, 1.3], of: [{ rock: 0.06, bush: 0.07 }, { bush: 0.12, rock: 0.05 }, { rock: 0.14 }] },
      { every: 4, patch: 26, scale: [0.8, 1.25], of: [{ flowers: 0.12 }, { lavender: 0.3, flowers: 0.14 }, { lavender: 0.85 }] },
    ],
    sites: { pond: 0.12, grove: 0.2 },
    weather: true,
  },
}

/** The most a chunk may hold of each kind of its own scatter and site, whatever the dice say: the crowds are made for
 *  this many round you, and the budget is held by it (./generate.test.ts, over thousands of chunks). */
export const CHUNK_MOST = 130
