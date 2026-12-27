import type { Style, Wish } from '../base/rows'

// Named looks: places a building can come from. Each says which kinds, roofs, walls and colours belong together there, so
// the dice give another house of the same village and not a heap of parts.

const any = (...a: (string | number | boolean)[]): Wish => ({ any: a })
const often = (o: Record<string, number>): Wish => ({ any: Object.keys(o), odds: Object.values(o) })
const yes = (odds: number): Wish => ({ any: [true, false], odds: [odds, 1 - odds] })
const some = (from: number, to: number): Wish => ({ from, to })
/** What most of them share: upright, on the ground, one gutter now and then. */
const calm: Record<string, Wish> = {
  crook: 0,
  stilts: 0,
  jetty: 0,
  flare: false,
  lace: false,
  base: some(0.1, 0.36),
  doorAt: some(-0.55, 0.55),
  second: 'same',
  mirror: any(true, false),
  lived: some(0.1, 0.95),
  sun: false,
  crown: often({ plain: 1.4, head: 2, ring: 1.4, house: 2 }),
  doorIs: often({ own: 5, wood: 2, red: 1.3, green: 1.3, yellow: 0.8, cream: 0.8, plum: 0.5 }),
}
const style = (id: string, label: string, set: Record<string, Wish>, weight = 1): Style => ({ id, label, weight, set: { ...calm, ...set } })

export const STYLES: Style[] = [
  style('south', 'כפר ים תיכוני', {
    kind: often({ house: 7, shop: 1.5, dove: 0.7, tower: 0.7, hall: 0.6 }), plan: often({ box: 3, ell: 3, wing: 2, back: 2, lean: 1.5, tee: 1 }),
    wide: some(5.5, 9), deep: some(4, 5.6), floors: any(1, 2, 2), roof: often({ gable: 5, hip: 3 }), cover: 'tile', pitch: some(20, 29), over: some(0.2, 0.42), face: false, dormers: 0, gutter: false,
    wall: often({ plaster: 6, stone: 2 }), corners: often({ none: 3, stones: 1 }), plinth: some(0, 0.45), arch: yes(0.45), panes: any('two', 'four'), round: often({ stone: 3, sill: 3, none: 1 }), shutters: often({ planks: 3, slats: 4, none: 1 }),
    boxes: yes(0.5), door: any('planks', 'double', 'panel'), doorArch: any(0, 0.6, 1), porch: often({ none: 5, porch: 1.5, veranda: 1 }), rail: any('bars', 'cross'), balcony: yes(0.45), climb: often({ none: 2, flowers: 3, ivy: 1 }), palette: any('honey', 'rose', 'ochre', 'coral'),
  }), // prettier-ignore
  style('island', 'איים לבנים', {
    kind: often({ house: 6, mill: 1.6, hall: 0.8, shop: 1 }), plan: often({ box: 3, lean: 2, back: 3, wing: 2, ell: 1 }), wide: some(4.6, 7.5), deep: some(4, 5.2), floors: any(1, 1, 2), roof: often({ flat: 3, dome: 2.4 }), over: 0.1,
    wall: often({ plaster: 3, clay: 1 }), corners: 'none', plinth: any(0, 0.3), arch: yes(0.5), winW: some(0.6, 0.9), winH: some(0.8, 1.2), panes: any('two', 'four'), round: any('none', 'sill', 'boards'), shutters: often({ planks: 4, none: 2, slats: 2 }), boxes: yes(0.4), chimneys: any(0, 1),
    door: any('planks', 'double'), doorArch: any(0, 1), porch: 'none', rail: 'bars', balcony: yes(0.4), climb: often({ flowers: 3, none: 2 }), palette: often({ whiteblue: 6, shell: 1, chalk: 1 }),
  }), // prettier-ignore
  style('alps', 'בתי הרים', {
    kind: often({ house: 7, shop: 1.2, water: 1.2, barn: 1, shed: 0.8, hall: 0.4 }), plan: often({ box: 6, wing: 1.5, lean: 1.5 }), wide: some(6.4, 9), deep: some(5.5, 7), floors: any(2, 2, 3), roof: often({ gable: 5, half: 2 }), cover: often({ shake: 3, slate: 2, tile: 1 }), pitch: some(24, 32), over: some(0.7, 1), face: yes(0.7), lace: yes(0.45),
    gutter: false, dormers: 0, wall: often({ plaster: 4, stone: 2, logs: 1 }), second: often({ boards: 5, siding: 1 }), jetty: any(0, 0, 0.2), plinth: some(0.3, 0.7), corners: 'none', panes: any('four', 'six'), round: 'boards', shutters: often({ planks: 4, panel: 2 }), boxes: yes(0.85), eye: any('win', 'round'),
    door: any('planks', 'panel'), doorArch: any(0, 0.4), porch: often({ none: 3, hood: 1, porch: 1 }), rail: any('boards', 'boards', 'cross'), balcony: yes(0.75), climb: often({ none: 5, flowers: 1 }), yard: some(0.4, 1), palette: any('alp', 'chalet'),
  }), // prettier-ignore
  style('cottage', 'בקתה אנגלית', {
    kind: often({ house: 8, shop: 1, shed: 0.7, hall: 0.6, green: 0.3 }), plan: often({ box: 3, tee: 2, ell: 2, wing: 2, lean: 1.5, pair: 0.8 }), wide: some(5.4, 9), deep: some(4, 5), floors: any(1, 1, 2), high: some(2.4, 2.65), roof: often({ gable: 5, half: 2.5, hip: 1 }), cover: often({ thatch: 4, slate: 3, tile: 0.6 }), pitch: some(46, 54), over: some(0.25, 0.45), face: false,
    dormers: any(0, 0, 1, 2), chimneys: any(1, 1, 2), wall: often({ stone: 4, plaster: 2.4, brick: 1.6 }), corners: often({ none: 3, stones: 1 }), plinth: some(0, 0.3), gap: some(1.8, 2.5), winW: some(0.8, 1.2), winH: some(0.9, 1.15), arch: false, panes: any('six', 'nine'), round: often({ stone: 3, boards: 2, lintel: 1 }), shutters: often({ none: 4, planks: 1 }), boxes: yes(0.4),
    door: any('planks', 'glass'), doorArch: any(0, 0, 0.6), porch: often({ none: 2, hood: 3, porch: 1.5 }), climb: often({ flowers: 4, ivy: 3, none: 1 }), grown: some(0.45, 0.95), yard: some(0.4, 1), palette: any('cotswold', 'slate', 'butter', 'oldbrick', 'sage'),
  }), // prettier-ignore
  style('desert', 'בתי מדבר', {
    kind: often({ house: 7, shop: 1, tower: 0.7, dove: 0.6 }), plan: often({ box: 2, back: 3, lean: 2, wing: 2, turret: 1.4, ell: 1 }), wide: some(4.8, 8), deep: some(4, 5.6), floors: any(1, 1, 2), roof: often({ flat: 4, dome: 3 }), over: 0.1, wall: 'clay', corners: 'none', plinth: any(0, 0, 0.25), winW: some(0.5, 0.8), winH: some(0.7, 1.15), gap: some(1.9, 2.9), arch: yes(0.6), chimneys: 0,
    panes: any('one', 'two', 'four'), round: often({ none: 3, lintel: 3, sill: 1 }), shutters: often({ none: 5, planks: 2 }), boxes: false, door: any('planks', 'double'), doorArch: any(0, 0.8, 1), porch: often({ none: 5, porch: 1 }), rail: 'bars', balcony: yes(0.15), climb: often({ none: 4, flowers: 1.4 }), palette: any('sand', 'terracotta', 'chalk'),
  }), // prettier-ignore
  style('north', 'בתי עץ צבועים', {
    kind: often({ house: 7, shop: 1, barn: 1, shed: 0.8, hall: 0.6, light: 0.4 }), plan: often({ box: 4, wing: 2, tee: 2, ell: 1.4, lean: 1 }), wide: some(5, 8.6), deep: some(4, 5.4), floors: any(1, 1, 2), roof: often({ gable: 5, half: 1, mansard: 0.7, gambrel: 1 }), cover: often({ slate: 3, turf: 1.6, tile: 1, metal: 1.4 }), pitch: some(34, 46), over: some(0.25, 0.42), face: yes(0.35),
    lace: yes(0.2), dormers: any(0, 0, 1), wall: often({ siding: 5, boards: 4 }), corners: 'boards', plinth: some(0.25, 0.6), winW: some(0.75, 1), winH: some(1.1, 1.4), arch: false, panes: any('four', 'six'), round: 'boards', shutters: 'none', boxes: yes(0.35), eye: any('win', 'round'),
    door: any('panel', 'glass', 'planks'), porch: often({ none: 2, hood: 2, porch: 3 }), rail: any('pickets', 'cross'), balcony: false, climb: 'none', palette: any('falun', 'mustard', 'fjord', 'sage'),
  }), // prettier-ignore
  style('france', 'כפר צרפתי', {
    kind: often({ house: 7, shop: 1.4, dove: 1, tower: 0.4 }), plan: often({ box: 3, turret: 2.4, wing: 2, tee: 1.5, pair: 1 }), wide: some(6, 9.5), deep: some(4.4, 5.6), floors: any(1, 2, 2), roof: often({ hip: 4, mansard: 3, half: 1.4, gable: 1 }), cover: often({ slate: 5, tile: 1.6 }), pitch: some(40, 50), over: some(0.18, 0.35), flare: yes(0.6), face: false,
    dormers: any(1, 2, 2, 3), chimneys: any(1, 2), wall: often({ stone: 4, plaster: 4 }), corners: often({ stones: 4, none: 1 }), plinth: some(0.25, 0.5), winW: some(0.8, 1), winH: some(1.35, 1.65), arch: yes(0.2), panes: any('six', 'four'), round: often({ stone: 4, sill: 2 }), shutters: often({ slats: 4, planks: 3, panel: 1 }), boxes: yes(0.5),
    door: any('double', 'panel', 'glass'), doorArch: any(0, 0.5), porch: often({ none: 5, hood: 1 }), balcony: yes(0.2), rail: 'pickets', climb: often({ ivy: 3, flowers: 2, none: 2 }), palette: any('butter', 'shell', 'cotswold', 'sea', 'lilac', 'rose'),
  }), // prettier-ignore
  style('farm', 'חווה', {
    kind: often({ barn: 5, house: 4, silo: 2, shed: 2, mill: 0.3 }), plan: often({ box: 4, lean: 3, wing: 2, ell: 1, tee: 1, silo: 1.6 }), wide: some(5.6, 9), deep: some(4.8, 7), floors: any(1, 1, 2), roof: often({ gambrel: 5, gable: 4 }), cover: often({ metal: 4, slate: 3, shake: 1 }), pitch: some(34, 42), over: some(0.25, 0.4), face: yes(0.65), dormers: any(0, 0, 0, 1),
    wall: often({ boards: 6, siding: 4 }), corners: 'boards', plinth: some(0.25, 0.5), arch: false, panes: any('four', 'six'), round: 'boards', shutters: often({ none: 4, planks: 1 }), boxes: yes(0.15), eye: 'hatch', door: any('planks', 'panel'), porch: often({ none: 2, porch: 1, veranda: 3 }), rail: any('pickets', 'cross', 'bars'), balcony: false,
    climb: 'none', yard: some(0.4, 1), palette: any('barnred', 'barnred', 'barnwhite', 'barngreen', 'oldwood', 'mustard'),
  }), // prettier-ignore
  style('tale', 'בית אגדה', {
    kind: often({ house: 7, tower: 2, shop: 0.8, mill: 0.6, dove: 0.5 }), plan: often({ turret: 5, box: 2, tee: 1.4, ell: 1.4, back: 1 }), wide: some(4.4, 7), deep: some(3.8, 5), floors: any(1, 2, 2), crook: some(0.4, 1), roof: often({ gable: 5, half: 2, hip: 1, cone: 1 }), cover: often({ slate: 3, shake: 3, thatch: 2, tile: 0.7 }), pitch: some(48, 58), over: some(0.3, 0.5), flare: yes(0.75), face: yes(0.3), lace: yes(0.4),
    dormers: any(0, 1, 1), wall: often({ plaster: 4, timber: 3, stone: 1.5 }), second: often({ timber: 4, same: 3 }), jetty: any(0, 0.25, 0.35), plinth: some(0.2, 0.6), corners: 'none', winW: some(0.6, 0.95), winH: some(0.85, 1.2), arch: yes(0.6), panes: any('four', 'six', 'nine'), round: any('boards', 'stone'), shutters: often({ planks: 4, none: 2 }), boxes: yes(0.7), eye: 'round',
    door: 'planks', doorArch: 1, porch: often({ none: 3, hood: 2 }), rail: 'cross', balcony: yes(0.2), climb: often({ ivy: 3, flowers: 3, none: 1 }), grown: some(0.5, 1), yard: some(0.4, 1), palette: any('tale', 'mushroom', 'moss', 'beamrose', 'lilac'),
  }), // prettier-ignore
  style('sea', 'על שפת הים', {
    kind: often({ house: 7, light: 1.6, shop: 1.2, shed: 1.4, pav: 0.5 }), plan: often({ box: 4, wing: 2, tee: 1.4 }), wide: some(4.4, 7.6), deep: some(3.8, 5.2), floors: any(1, 1, 2), stilts: any(0, 0, 1.2, 1.5, 1.9), roof: often({ gable: 5, hip: 2, gambrel: 1 }), cover: often({ metal: 3, shake: 3, slate: 2 }), pitch: some(28, 40), over: some(0.3, 0.5), face: yes(0.45),
    wall: often({ siding: 5, boards: 4 }), corners: 'boards', arch: false, panes: any('four', 'six'), round: 'boards', shutters: often({ slats: 3, none: 3, planks: 1 }), boxes: yes(0.3), eye: 'round', door: any('glass', 'planks'), porch: often({ veranda: 5, porch: 1, none: 1 }), rail: any('cross', 'pickets', 'bars'), balcony: yes(0.3), climb: 'none', palette: any('sea', 'shell', 'mint', 'coral', 'fjord'),
  }), // prettier-ignore
  style('logs', 'בקתת בולי עץ', {
    kind: often({ house: 8, shed: 1.4, barn: 1, shop: 0.6 }), plan: often({ box: 4, wing: 1.4, lean: 2, tee: 1 }), wide: some(4.8, 7.4), deep: some(4, 5.6), floors: any(1, 1, 1, 2), stilts: any(0, 0, 0, 0, 1), roof: often({ gable: 6, half: 1 }), cover: often({ shake: 4, turf: 2, metal: 1, boards: 1.5 }), pitch: some(30, 42), over: some(0.45, 0.75), face: yes(0.4), dormers: any(0, 0, 1),
    wall: 'logs', plinth: some(0.2, 0.4), arch: false, panes: any('four', 'six'), round: 'boards', shutters: often({ planks: 2, none: 3 }), boxes: yes(0.4), eye: 'win', door: 'planks', porch: often({ veranda: 4, porch: 2, hood: 1, none: 1 }), rail: any('cross', 'bars', 'pickets'), climb: 'none', yard: some(0.6, 1), palette: any('logs', 'darklogs', 'chalet'),
  }), // prettier-ignore
  style('beams', 'עיר ישנה', {
    kind: often({ house: 5, shop: 3, row: 2, water: 1.6, hall: 0.4 }), plan: often({ box: 4, back: 1, wing: 1.4, tee: 1.4, ell: 1 }), wide: some(5.4, 9.5), deep: some(4.4, 5.6), floors: any(2, 2, 3), roof: often({ gable: 5, half: 2 }), cover: often({ tile: 3, slate: 4 }), pitch: some(44, 52), over: some(0.25, 0.42), face: yes(0.55), dormers: any(0, 1, 2),
    wall: often({ timber: 4, stone: 2, brick: 2, plaster: 1.4 }), second: 'timber', jetty: some(0.16, 0.36), plinth: some(0.2, 0.5), corners: 'none', winW: some(0.7, 1), winH: some(1, 1.25), gap: some(1.7, 2.2), arch: false, panes: any('six', 'four', 'nine'), round: any('lintel', 'sill', 'boards'), shutters: often({ none: 4, planks: 2 }), boxes: yes(0.65),
    door: any('planks', 'panel'), doorArch: any(0, 0, 0.5), porch: 'none', balcony: false, awning: yes(0.4), sign: true, climb: often({ none: 4, ivy: 1, flowers: 1 }), palette: any('beam', 'beamrose', 'beamgreen', 'butter'),
  }), // prettier-ignore
  style('canal', 'בתים צמודים', {
    kind: often({ row: 7, shop: 1.4, house: 1 }), plan: 'box', wide: some(8.4, 12), deep: some(4.4, 6), floors: any(2, 2, 3), high: some(2.5, 2.9), roof: often({ steps: 4, gable: 4, gambrel: 0.7, mansard: 1 }), cover: often({ tile: 2, slate: 4 }), pitch: some(42, 52), over: some(0.1, 0.25), face: yes(0.8), dormers: 0, chimneys: any(1, 2), wall: often({ plaster: 5, brick: 3 }), corners: 'none', plinth: some(0.3, 0.6),
    gap: some(1.5, 1.9), winW: some(0.7, 0.9), winH: some(1.2, 1.5), arch: yes(0.2), panes: any('six', 'four'), round: often({ boards: 3, stone: 2, sill: 1 }), shutters: often({ none: 4, panel: 1, planks: 1 }), boxes: yes(0.55), eye: any('win', 'round', 'hatch'), door: any('panel', 'glass'), porch: 'none', balcony: yes(0.2), rail: 'pickets', climb: often({ none: 4, ivy: 1 }),
    palette: any('rose', 'mint', 'brick', 'butter', 'fjord', 'coral', 'ochre', 'sage', 'shell'),
  }), // prettier-ignore
  style('street', 'רחוב חנויות', {
    kind: 'shop', plan: often({ box: 5, turret: 1.4, wing: 1, tee: 1 }), wide: some(5, 8), deep: some(4.2, 5.4), floors: any(1, 2, 2, 3), roof: often({ gable: 3, hip: 2, mansard: 2, flat: 2, steps: 1 }), cover: often({ slate: 4, tile: 3 }), pitch: some(32, 46), over: some(0.1, 0.35), face: yes(0.4), dormers: any(0, 1, 2), wall: often({ plaster: 5, brick: 3, siding: 2 }), corners: often({ none: 3, stones: 1 }), plinth: some(0.2, 0.4),
    winW: some(0.75, 1.05), winH: some(1.15, 1.45), arch: yes(0.25), panes: any('two', 'four', 'six'), round: any('boards', 'stone', 'sill'), shutters: often({ none: 3, panel: 1, slats: 2 }), boxes: yes(0.6), door: any('glass', 'double'), porch: 'none', awning: yes(0.92), sign: true, balcony: false, climb: often({ none: 4, flowers: 1 }), yard: some(0.3, 0.8),
    palette: any('mint', 'coral', 'butter', 'shell', 'brick', 'honey', 'lilac', 'fjord', 'sage', 'sea'),
  }), // prettier-ignore
  style('today', 'בית של היום', {
    kind: often({ house: 8, shop: 1, pav: 0.6 }), sun: yes(0.7), plan: often({ box: 2, back: 3, wing: 3, ell: 2 }), wide: some(5.6, 9.5), deep: some(4.4, 6), floors: any(1, 1, 2), high: some(2.7, 3), roof: often({ flat: 5, shed: 3, gable: 2 }), cover: 'metal', pitch: some(12, 34), over: some(0.08, 0.6), face: yes(0.6), dormers: 0, gutter: false, chimneys: any(0, 0, 1), wall: often({ plaster: 5, boards: 3 }), second: often({ boards: 4, same: 2 }), corners: 'none', plinth: any(0, 0.12), base: some(0.04, 0.16),
    gap: some(2.3, 3.2), winW: some(1.2, 1.6), winH: some(1.3, 1.7), arch: false, panes: any('one', 'two'), round: any('none', 'none', 'boards'), shutters: 'none', boxes: false, eye: 'none', door: any('glass', 'panel'), porch: often({ none: 2, hood: 2, porch: 1 }), rail: 'bars', balcony: yes(0.4), climb: often({ none: 5, ivy: 1 }), yard: some(0.15, 0.5), palette: often({ modern: 5, graphite: 3 }),
  }), // prettier-ignore
  style('mills', 'טחנות ומגדלים', {
    kind: often({ mill: 4, water: 3, tower: 2.4, light: 1.4, dove: 1.4 }), plan: often({ box: 3, wing: 1 }), wide: some(3.6, 6.4), deep: some(4, 5), floors: any(2, 3, 3), roof: often({ gable: 4, half: 2, cone: 3, flat: 0.7 }), cover: often({ slate: 3, shake: 3, tile: 1, thatch: 0.8 }), pitch: some(40, 52), flare: yes(0.4), dormers: 0, wall: often({ plaster: 4, stone: 4, brick: 2, boards: 1.4 }), corners: 'none', plinth: some(0.3, 0.8), arch: yes(0.5),
    round: any('boards', 'stone'), shutters: 'none', door: 'planks', doorArch: any(0, 1), porch: 'none', climb: often({ ivy: 2, none: 3 }), palette: any('whiteblue', 'slate', 'honey', 'beamgreen', 'brick', 'cotswold', 'barnwhite', 'mustard'),
  }), // prettier-ignore
  style('cafes', 'בתי קפה', {
    kind: 'cafe', plan: often({ box: 5, wing: 2, back: 1 }), wide: some(5.6, 8.5), deep: some(4, 5.4), floors: any(1, 1, 2, 2), roof: often({ gable: 4, hip: 2, mansard: 1.4, flat: 1.4, half: 1 }), cover: often({ tile: 3, slate: 3, thatch: 0.7, shake: 0.7 }), pitch: some(26, 48), over: some(0.12, 0.4), face: yes(0.4), dormers: any(0, 0, 1, 2),
    wall: often({ plaster: 5, brick: 2, stone: 2, siding: 2, timber: 1.4 }), corners: often({ none: 3, stones: 1, boards: 1 }), plinth: some(0.1, 0.4), arch: yes(0.3), panes: any('two', 'four', 'six'), round: any('boards', 'stone', 'sill'), shutters: often({ none: 3, slats: 2, planks: 1 }), boxes: yes(0.75), door: any('glass', 'double'), doorArch: any(0, 0, 0.6), awning: yes(0.9), sign: true, balcony: yes(0.2),
    climb: often({ none: 2, flowers: 2, ivy: 1 }), yard: some(0.2, 0.6), palette: any('coral', 'butter', 'mint', 'rose', 'honey', 'shell', 'lilac', 'cotswold', 'brick', 'beamrose', 'sea', 'sage'),
  }, 0.7), // prettier-ignore
  style('town', 'בניינים של עיירה', {
    kind: often({ school: 3, station: 3, fire: 3, works: 3 }), plan: often({ box: 2, tee: 3, wing: 1 }), wide: some(5.6, 11.5), deep: some(4.6, 6.4), floors: any(1, 1, 2), roof: often({ gable: 5, hip: 1.6, flat: 2.6 }), cover: often({ slate: 4, tile: 3, metal: 1 }), pitch: some(30, 44), over: some(0.2, 0.45), face: yes(0.35), wall: often({ brick: 4, plaster: 3, siding: 2, stone: 1.4, boards: 0.8 }), corners: often({ none: 2, stones: 1.4, boards: 1 }),
    plinth: some(0.2, 0.6), gap: some(1.6, 2.1), winW: some(0.85, 1.15), winH: some(1.3, 1.65), arch: yes(0.3), panes: any('four', 'six', 'nine'), round: any('boards', 'stone', 'lintel'), shutters: 'none', boxes: yes(0.2), eye: any('round', 'win'), door: any('double', 'glass', 'panel'), doorArch: any(0, 0.6), porch: often({ none: 2, porch: 2 }), climb: often({ none: 5, ivy: 1 }),
    yard: some(0.3, 0.9), palette: any('brick', 'oldbrick', 'honey', 'sage', 'butter', 'fjord', 'falun', 'mustard', 'cotswold', 'mint', 'barnwhite', 'shell'),
  }, 1.2), // prettier-ignore
  style('castles', 'טירות', {
    kind: 'castle', plan: often({ box: 3, pair: 3, turret: 2.4 }), wide: some(6.8, 10), deep: some(5, 7.2), floors: any(2, 2, 3), high: some(2.5, 3), roof: often({ cone: 5, flat: 2.4 }), cover: often({ slate: 4, tile: 2, shake: 1 }), flare: yes(0.4), wall: often({ stone: 6, plaster: 1.6, brick: 1 }), winW: some(0.5, 0.7), winH: some(0.9, 1.2), gap: some(2, 2.8), arch: true, panes: any('two', 'four'), round: 'stone', shutters: 'none',
    boxes: false, door: 'double', doorArch: 1, climb: often({ ivy: 2, none: 3, flowers: 0.7 }), yard: some(0.1, 0.5), palette: any('cotswold', 'slate', 'slate', 'tale', 'shell', 'lilac', 'rose', 'sea', 'sage', 'beamgreen', 'mint'),
  }, 0.6), // prettier-ignore
  style('courts', 'בתים עם חצר', {
    kind: 'court', gate: any('house', 'wall', 'wall', 'tower'), wide: some(9.6, 12), deep: 8, floors: any(1, 1, 2), high: some(2.5, 2.8), roof: often({ gable: 5, hip: 1.4, flat: 1.6 }), cover: often({ tile: 4, slate: 2, thatch: 1, shake: 1 }), pitch: some(26, 44), over: some(0.2, 0.4), wall: often({ plaster: 4, stone: 3, timber: 1.6, clay: 1.6, brick: 1 }), plinth: some(0, 0.4), corners: 'none', arch: yes(0.4), panes: any('two', 'four', 'six'), round: any('stone', 'boards', 'sill'), shutters: often({ planks: 3, none: 3, slats: 1 }),
    boxes: yes(0.6), door: any('planks', 'double', 'panel'), doorArch: any(0, 0.7, 1), climb: often({ flowers: 3, ivy: 2, none: 2 }), yard: some(0.3, 0.8), palette: any('honey', 'rose', 'ochre', 'cotswold', 'butter', 'sand', 'terracotta', 'beam', 'beamrose', 'chalk', 'whiteblue'),
  }, 0.5), // prettier-ignore
  style('wood', 'היער הקסום', {
    kind: often({ shroom: 5, stump: 5 }), wide: some(3, 4.3), floors: any(1, 2, 2, 3), high: some(2.3, 2.6), roof: often({ dome: 3, cone: 3, flat: 1.4 }), cover: often({ shake: 3, slate: 2, thatch: 1.4 }), base: some(0.05, 0.2), arch: true, panes: any('two', 'four'), door: 'planks', doorArch: 1, climb: often({ none: 3, ivy: 1, flowers: 1 }), grown: some(0.2, 0.7), yard: some(0.4, 1),
    palette: often({ tale: 3, mushroom: 3, moss: 2, lilac: 1, coral: 1, brick: 1, honey: 1, mustard: 1, falun: 1, whiteblue: 1 }),
  }, 0.8), // prettier-ignore
  style('away', 'בתים לחופשה', {
    kind: often({ aframe: 4, hut: 4, float: 3, wtower: 1.2 }), wide: some(3.4, 6.8), deep: some(2.6, 6.6), floors: any(1, 1, 2, 3), high: some(2.4, 2.8), roof: often({ cone: 3, dome: 2.4, gable: 2, shed: 1, flat: 2 }), cover: often({ metal: 3, shake: 4, slate: 2, boards: 1 }), over: 0.4, wall: often({ siding: 4, boards: 4, plaster: 1 }), corners: 'none', panes: any('two', 'four'), winW: some(0.7, 1), winH: some(0.8, 1), round: any('boards', 'none'), shutters: 'none', boxes: yes(0.6),
    door: any('glass', 'planks'), doorArch: any(0, 1), rail: any('pickets', 'cross', 'bars'), climb: 'none', yard: some(0.3, 1), palette: any('sea', 'mint', 'coral', 'chalet', 'alp', 'falun', 'moss', 'terracotta', 'sand', 'fjord', 'whiteblue', 'mustard', 'graphite', 'shell'),
  }, 1), // prettier-ignore
  style('garden', 'חממה וביתן', {
    kind: often({ green: 5, pav: 5, shed: 1.6 }), wide: some(2.8, 5.6), deep: some(2.4, 4.2), high: some(2.5, 3), roof: often({ gable: 4, hip: 3, cone: 4 }), cover: often({ slate: 3, shake: 3, thatch: 1, tile: 1, metal: 1 }), pitch: some(30, 46), over: some(0.25, 0.45), face: yes(0.5), lace: yes(0.5), wall: often({ brick: 2, stone: 3, boards: 3 }), plinth: 0.2, corners: 'none', arch: false, round: 'boards',
    porch: 'none', rail: any('pickets', 'cross'), boxes: yes(0.5), climb: 'none', yard: some(0.5, 1), palette: any('sage', 'butter', 'sea', 'mint', 'barnwhite', 'fjord', 'brick', 'shell', 'falun'),
  }, 0.7), // prettier-ignore
]
