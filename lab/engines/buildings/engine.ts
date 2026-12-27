import { dice } from '../base/dice'
import type { Engine } from '../base/engine'
import type { Values } from '../base/rows'
import type { Thing } from '../base/thing'
import { building } from './kinds'
import { hex, mix, text } from './mesh'
import { paletteOf, PALETTES } from './palettes'
import { ROUND, ROWS, TALE } from './rows'
import { STYLES } from './styles'

// Houses and all that is built: from a shed to a lighthouse. How: the volumes and what each kind has of its own
// (kinds.ts), the walls and their openings (walls.ts, house.ts), the roofs (roof.ts), what is laid on them (dress.ts,
// fronts.ts). What is built along a line — fences, walls, paths, bridges — is ./line.ts.

const clamp = (v: unknown, a: number, b: number) => Math.min(b, Math.max(a, v as number))

/** Kinds with walls and roofs of their own making: they stand straight, and are never of logs. */
const NEW = ['castle', 'court', 'station', 'fire', 'works', 'shroom', 'stump', 'hut', 'aframe', 'float', 'wtower', 'cafe', 'school']
/** What does not go together, put right. */
function settle(from: Values): Values {
  const v = { ...from }
  const k = v.kind as string
  const most = (key: string, a: number, b: number) => void (v[key] = clamp(v[key], a, b))
  const round = ROUND.includes(k)
  // the size a kind is
  const sizes: Record<string, [number, number, number, number]> = {
    house: [3.6, 11, 3.2, 7], shop: [4.6, 10, 3.6, 7], row: [6.6, 12, 4, 7], barn: [6, 12, 4.6, 8], shed: [2.4, 4.4, 2, 3.8], hall: [4.6, 7.4, 6, 8],
    tower: [2.6, 4.1, 2, 8], mill: [3.6, 5, 2, 8], water: [4.4, 9, 3.8, 6.5], light: [2.8, 3.8, 2, 8], dove: [2.5, 3.4, 2, 8], silo: [2.4, 4.2, 2, 8], green: [2.8, 7.5, 2.4, 5], pav: [2.4, 5.4, 2.2, 5],
    cafe: [5.2, 9.5, 3.8, 6], school: [8, 12, 4.6, 7], castle: [6.4, 10, 5, 7.4], court: [9.4, 12, 7.6, 8], station: [7.6, 11.5, 4, 5.4], fire: [5, 8.4, 5, 7], works: [5, 8.6, 4.8, 7], shroom: [2.9, 4.2, 2, 8], stump: [3.8, 5, 2, 8], hut: [3.2, 5.2, 2, 8], aframe: [4.2, 6.2, 4.4, 7], float: [4.6, 7.4, 2.4, 3.2], wtower: [2.4, 3.8, 2, 8],
  } // prettier-ignore
  const [w0, w1, d0, d1] = sizes[k]
  most('wide', w0, w1)
  most('deep', d0, d1)
  const floors: Record<string, [number, number]> = {
    tower: [3, 5],
    mill: [2, 4],
    light: [3, 5],
    silo: [2, 4],
    dove: [2, 2],
    barn: [1, 1],
    shed: [1, 1],
    hall: [1, 1],
    green: [1, 1],
    pav: [1, 1],
    school: [1, 2],
    cafe: [1, 2],
    castle: [2, 3],
    court: [1, 2],
    station: [1, 2],
    fire: [1, 2],
    works: [1, 1],
    shroom: [1, 2],
    stump: [2, 2],
    hut: [1, 1],
    aframe: [1, 1],
    float: [1, 2],
    wtower: [1, 3],
  }
  most('floors', ...(floors[k] ?? [1, 3]))
  if (k === 'castle') {
    if (!['pair', 'turret'].includes(v.plan as string)) v.plan = 'box'
  } else if (!['house', 'shop', 'barn', 'hall', 'water', 'cafe', 'school'].includes(k)) v.plan = 'box'
  if (v.plan === 'silo' && k !== 'barn') v.plan = 'wing'
  if ((k === 'cafe' || k === 'school') && ['ell', 'pair', 'turret'].includes(v.plan as string)) v.plan = k === 'school' ? 'tee' : 'wing'
  if (k === 'cafe' && v.plan === 'tee') v.plan = 'back'
  if (k === 'hall' && ['ell', 'tee', 'pair', 'back'].includes(v.plan as string)) v.plan = 'box'
  if (k === 'barn' && ['pair', 'tee', 'turret'].includes(v.plan as string)) v.plan = 'lean'
  if (k === 'barn') v.door = 'barn'
  else if (v.door === 'barn') v.door = 'planks'
  if (k === 'shed' && v.door === 'double') v.door = 'planks'
  // (a row stands straight: each house leans on the next)
  if (k === 'row' || NEW.includes(k)) v.crook = 0
  // a round building's roof, a square one's
  if (TALE.includes(k)) {
    if (k === 'wtower' || !['cone', 'flat', 'dome'].includes(v.roof as string)) v.roof = 'cone'
    if (k === 'stump' && v.roof !== 'cone') v.roof = 'flat'
    if (k === 'hut' && v.roof === 'flat') v.roof = 'dome'
    if (k === 'shroom' && v.roof === 'flat') v.roof = 'dome'
    if (k === 'hut') [v.cover, v.wall, v.arch, v.winW] = ['thatch', v.roof === 'cone' ? 'clay' : 'plaster', false, clamp(v.winW, 0.5, 0.6)]
    if (k === 'shroom') [v.cover, v.wall, v.arch, v.round] = ['tile', 'plaster', true, 'boards']
    if (k === 'stump') [v.arch, v.round] = [true, 'boards']
    if (k === 'stump' || k === 'shroom') [v.winW, v.winH] = [clamp(v.winW, 0.5, 0.66), clamp(v.winH, 0.7, 0.9)]
    ;[v.jetty, v.second] = [0, 'same']
  } else if (k === 'castle') {
    v.roof = ['flat', 'steps', 'gambrel', 'shed'].includes(v.roof as string) ? 'flat' : 'cone'
    if (!['stone', 'brick', 'plaster', 'clay'].includes(v.wall as string)) v.wall = 'stone'
    if (v.corners === 'boards') v.corners = 'none'
    ;[v.second, v.jetty, v.winW, v.arch] = ['same', 0, clamp(v.winW, 0.5, 0.75), true]
    if (['turf', 'boards', 'metal', 'thatch'].includes(v.cover as string)) v.cover = 'slate'
  } else if (round) {
    if (k === 'dove') v.roof = 'cone'
    else if (!['flat', 'dome'].includes(v.roof as string)) v.roof = 'cone'
    v.crook = Math.min(v.crook as number, 0.5)
    v.jetty = 0
  } else if (v.roof === 'cone' && k !== 'pav') v.roof = 'hip'
  if (['court', 'station', 'fire', 'school'].includes(k) && ['shed', 'dome', 'mansard', 'gambrel', 'steps'].includes(v.roof as string)) v.roof = v.roof === 'dome' ? 'flat' : 'gable'
  if (k === 'court' && v.cover === 'thatch') v.pitch = Math.min(v.pitch as number, 46)
  if (['cafe'].includes(k) && v.roof === 'shed') v.roof = 'gable'
  if (['works', 'aframe', 'float'].includes(k) && !['gable', 'shed', 'flat'].includes(v.roof as string)) v.roof = k === 'works' ? 'flat' : 'gable'
  if (NEW.includes(k) && v.wall === 'logs') v.wall = 'boards'
  if (['works', 'float'].includes(k)) [v.second, v.jetty] = ['same', 0]
  if (['works', 'aframe'].includes(k) && ['thatch', 'turf'].includes(v.cover as string)) v.cover = 'metal'
  if (k === 'pav' && ['mansard', 'gambrel', 'steps', 'dome', 'half'].includes(v.roof as string)) v.roof = 'hip'
  if (k === 'green' && !['gable', 'hip', 'shed'].includes(v.roof as string)) v.roof = 'gable'
  if (k === 'hall' && ['shed', 'gambrel', 'mansard'].includes(v.roof as string)) v.roof = 'gable'
  if (k === 'row' && ['mansard', 'hip', 'half', 'dome'].includes(v.roof as string) && v.face) v.face = false
  const roof = v.roof as string
  const flat = ['flat', 'dome'].includes(roof)
  // the ridge goes along what is long, and a plan with wings has its long side to the front
  if (['ell', 'tee', 'pair', 'turret', 'back'].includes(v.plan as string) || !['gable', 'half', 'gambrel', 'steps'].includes(roof)) v.face = false
  if (v.plan === 'wing' && v.face) v.plan = 'box'
  // each cover asks its own slope
  const slopes: Record<string, [number, number]> = { tile: [16, 44], slate: [26, 62], shake: [22, 62], thatch: [44, 60], metal: [12, 52], boards: [18, 52], turf: [16, 32] }
  most('pitch', ...slopes[v.cover as string])
  if (roof === 'shed') v.pitch = Math.min(v.pitch as number, 20)
  if (roof === 'shed' && ['tile', 'thatch', 'turf'].includes(v.cover as string)) v.cover = 'slate'
  if (roof === 'steps') most('pitch', 34, 56)
  if (['gambrel', 'mansard'].includes(roof) && ['thatch', 'turf'].includes(v.cover as string)) v.cover = 'slate'
  if (round && ['turf', 'boards', 'metal'].includes(v.cover as string)) v.cover = 'slate'
  if (flat || roof === 'shed' || !['house', 'shop', 'barn', 'hall', 'water', 'cafe'].includes(k)) v.dormers = 0
  // walls
  if (v.wall === 'logs' && (round || k === 'row' || k === 'hall')) v.wall = 'boards'
  if (v.wall === 'logs') {
    v.arch = false
    v.doorArch = 0
    v.plinth = Math.min(v.plinth as number, 0.4)
    v.corners = 'none'
    if ((v.floors as number) > 2) v.floors = 2
  }
  if (v.wall === 'timber') {
    v.corners = 'none'
    // (one that has no timber walls keeps its arches)
    if (round || TALE.includes(k)) v.wall = 'plaster'
    else v.arch = false
  }
  if (v.second === v.wall || round) v.second = 'same'
  if (['clay', 'logs'].includes(v.wall as string) && flat) v.second = 'same'
  if (v.second === 'same' && v.wall !== 'timber') v.jetty = 0
  if ((v.floors as number) < 2) v.jetty = 0
  if (['shop', 'cafe'].includes(k) && v.awning) v.jetty = 0
  if (v.jetty && (v.jetty as number) < 0.12) v.jetty = 0
  if (v.jetty) v.porch = v.porch === 'veranda' ? 'none' : v.porch
  if (k === 'silo' && ['clay', 'plaster', 'timber'].includes(v.wall as string)) v.wall = 'siding'
  // on posts
  if (!['house', 'shed'].includes(k) || (v.stilts as number) < 0.45) v.stilts = 0
  if ((v.stilts as number) > 0) {
    v.plan = 'box'
    v.climb = 'none'
    if ((v.floors as number) > 2) v.floors = 2
    if (v.porch === 'hood') v.porch = 'none'
    if (['stone', 'brick', 'clay'].includes(v.wall as string)) v.wall = 'boards'
  }
  // the front
  if (v.balcony && (v.floors as number) > 1) {
    if (v.porch === 'veranda' || v.porch === 'porch') v.porch = 'none'
    if (v.plan === 'tee' && (v.wide as number) < 6) v.balcony = false
  }
  if ((v.floors as number) < 2 || !['house', 'shop', 'row', 'cafe'].includes(k)) v.balcony = false
  if (!['house', 'shop', 'shed', 'water', 'hall', 'school'].includes(k)) v.porch = 'none'
  if (k === 'school' && ['veranda', 'hood'].includes(v.porch as string)) v.porch = 'porch'
  if (k === 'hall' && v.porch === 'veranda') v.porch = 'porch'
  if (k === 'shop' && v.porch !== 'none') v.awning = false
  if (['shop', 'cafe'].includes(k) && v.balcony) v.awning = false
  if (['shop', 'cafe'].includes(k)) v.winW = Math.min(v.winW as number, 1.3)
  // (a side of a mill narrows upward: a window leaves wall on both its sides)
  if (k === 'mill' || k === 'light') v.winW = Math.min(v.winW as number, (v.wide as number) * 0.155)
  if (v.palette !== 'own') {
    const p = paletteOf(v.palette as string) ?? PALETTES[0]
    Object.assign(v, { cWall: p.wall, cUpper: p.upper, cTrim: p.trim, cRoof: p.roof, cDoor: p.door, cAccent: p.accent, cStone: p.stone, cWood: p.wood, cFlower: p.flower })
    // its door in another colour, where it is seen against the wall
    const door = DOORS[v.doorIs as string]
    if (door && apart(hex(door), hex(p.wall)) > 0.16) v.cDoor = door
    // what a wall is made of has a say in its colour: stone is never pink, logs are never white
    const [wall, wood, roof] = [hex(p.wall), hex(p.wood), hex(p.roof)]
    if (v.wall === 'stone') v.cWall = text(mix(wall, hex(p.stone), 0.55))
    if (v.wall === 'logs' && wall[0] > 0.45) v.cWall = text(mix(wood, [0.62, 0.36, 0.15], 0.6))
    if (v.second === 'stone') v.cUpper = text(mix(hex(p.upper), hex(p.stone), 0.55))
    if (v.cover === 'thatch') v.cRoof = text(mix(roof, [0.5, 0.35, 0.14], 0.72))
    if (v.cover === 'turf') v.cRoof = text(mix(roof, [0.13, 0.22, 0.05], 0.85))
    if (v.cover === 'shake') v.cRoof = text(mix(roof, [0.24, 0.17, 0.11], 0.35))
  }
  return v
}

const DOORS: Record<string, string> = { wood: '#8a5a34', red: '#b03a30', green: '#4a6b3f', yellow: '#dca63c', cream: '#f2e8d0', plum: '#7a4468' }
const apart = (a: number[], b: number[]) => Math.hypot(...a.map((x, k) => Math.sqrt(x) - Math.sqrt(b[k])))

/** The houses that go in a row with these colours: this one's own, and its neighbours in the list. */
function neighbours(v: Values) {
  const own = { wall: hex(v.cWall as string), door: hex(v.cDoor as string), accent: hex(v.cAccent as string) }
  const k = PALETTES.findIndex((p) => p.id === v.palette)
  if (k < 0) return [own, { wall: hex(v.cUpper as string), door: hex(v.cAccent as string), accent: hex(v.cDoor as string) }]
  const kin = (n: number) => {
    const q = PALETTES[(k + n + PALETTES.length) % PALETTES.length]
    return { wall: hex(q.wall), door: hex(q.door), accent: hex(q.accent) }
  }
  return [own, kin(1), kin(-1)]
}

/** A building. `fine` (1 whole, down to 0.3): the same one with less in it, for whoever stands far (40 m and more). */
export const grow = (v: Values, seed: number, fine = 1): Thing => building(v, () => dice(seed), neighbours(v), 6400, fine)

const buildings: Engine<Thing> = {
  id: 'buildings',
  title: 'מבנים',
  v: 1,
  rows: ROWS,
  styles: STYLES,
  most: 9000,
  settle,
  make: (v, seed) => grow(v, seed),
}
export default buildings
