import { clamp, mix, type Sdf, type V3 } from '../../people/sdf'
import {
  apron,
  belt,
  bib,
  cape,
  hood,
  jacket,
  scarf,
  scarfCover,
  skirt,
  socks,
  tie,
  top,
  trousers,
  type Frill,
  type JacketWish,
  type LegWish,
  type Opening,
  type PocketWish,
  type SkirtWish,
  type TopWish,
  type Worn,
} from '../../people/wear'
import { hex, type Kind, type Piece } from '../../people/piece'
import type { Self } from '../../people/person'
import { ONE, THREE, TWO, type Baked, type Slot, type Spec, type Way } from '../../people/engine/kit'
import type { Engine } from '../base/engine'
import type { Values } from '../base/rows'
import { HAT_OF, SHOE_OF } from './ends'
import { hat, pressOf, type HatWish } from './hats'
import { KINDS, PLAIN, ROWS, STYLES } from './rows'
import { shaftOf, shoes, type ShoeWish } from './shoes'

// Garments nobody sewed before: the rows say a cut, this turns it into the same words the wardrobe's own garments are made
// of (lab/people/wear.ts), and what comes out is one more part of the catalogue: baked, worn and coloured like any other.

type Made = { pieces: Baked[]; cover: Sdf[] }
const WHOLE = new Set(['buttons', 'clips'])
const worn = (w: Worn | Piece[], way: Way = {}): Made => {
  const [pieces, cover] = Array.isArray(w) ? [w, []] : [w.pieces, w.cover]
  return { pieces: pieces.map((p) => ({ ...p, way: { ...way, ...(WHOLE.has(p.name) || (p.name === 'belt' && p.kind === 'metal') ? { whole: true } : {}) } })), cover }
}
const join = (...m: Made[]): Made => ({ pieces: m.flatMap((q) => q.pieces), cover: m.flatMap((q) => q.cover) })

const n = (v: Values, k: string) => v[k] as number
const s = (v: Values, k: string) => v[k] as string
const b = (v: Values, k: string) => v[k] === true
const DEEP = new Set(['scoop', 'square', 'boat', 'heart', 'off', 'halter', 'one'])
const BARE = new Set(['off', 'halter', 'one'])
const tailored = (v: Values) => ['jacket', 'coat', 'vest'].includes(s(v, 'kind'))
const necked = (v: Values) => ['top', 'dress'].includes(s(v, 'kind')) || (v.kind === 'overalls' && v.bib === 'suit')
const skirted = (v: Values) => ['skirt', 'dress'].includes(s(v, 'kind')) || (v.kind === 'overalls' && v.below === 'skirt')
/** a top so long that it falls as a skirt does */
const tunic = (v: Values) => v.kind === 'top' && !b(v, 'tuck') && n(v, 'long') > 0.62

/** What does not go together, settled the same for a hand and for the dice. (One thing settled may ask for another.) */
function settle(was: Values): Values {
  let v = once(was)
  for (let k = 0; k < 5; k++) {
    const next = once(v)
    if (JSON.stringify(next) === JSON.stringify(v)) break
    v = next
  }
  return v
}
function once(was: Values): Values {
  const v = { ...was }
  const kind = s(v, 'kind')
  if (kind === 'hat') return hatted(v)
  if (kind === 'shoes') return shod(v)
  const not = (key: string, ...bad: string[]) => bad.includes(s(v, key))
  // ── necks and collars: one thing round a neck ──
  if (necked(v)) {
    if (v.neck === 'high' || BARE.has(s(v, 'neck'))) v.collar = 'none'
    if (DEEP.has(s(v, 'neck')) && v.collar !== 'none') v.neck = v.collar === 'camp' || v.collar === 'sailor' ? 'v' : 'crew'
    if (v.collar === 'sailor' || v.collar === 'camp') v.neck = 'v'
    else if (v.collar !== 'none' && v.neck !== 'keyhole') v.neck = 'crew'
    if (v.neck === 'halter' || v.neck === 'one') v.sleeve = 'none'
    // (it is held up by its sleeves: a short one would be a loop round the arm)
    if (v.neck === 'off' && ['none', 'cap', 'short'].includes(s(v, 'sleeve'))) v.sleeve = 'elbow'
    if (v.neck === 'off' && v.form === 'puff') v.form = 'lantern'
    // (what is bare on the shoulders is covered well below)
    if (BARE.has(s(v, 'neck'))) {
      v.dip = Math.min(n(v, 'dip'), 0.5)
      if (kind === 'top') v.long = Math.max(n(v, 'long'), 0.25)
    }
    if (v.collar !== 'none' && not('frill', 'neck', 'all')) v.frill = 'none'
    if (v.neck === 'high' && not('frill', 'neck', 'all')) v.frill = 'cuff'
    if (v.collar === 'camp' && v.opening === 'zip') v.opening = 'buttons'
    // a wrapped front is a V by itself; what is laced or buttoned begins at a neck that is there
    if (v.opening === 'zip' && kind !== 'top' && kind !== 'overalls' && !(kind === 'dress' && v.waist === 'none')) v.opening = 'buttons'
    if (v.opening === 'wrap') [v.neck, v.collar] = ['v', 'none']
    if (v.opening !== 'none' && v.opening !== 'wrap' && (BARE.has(s(v, 'neck')) || not('neck', 'keyhole', 'high', 'boat'))) v.opening = 'none'
    if (v.frill === 'front' && v.opening !== 'buttons') v.opening = 'buttons'
    if (b(v, 'tucks') && (v.opening === 'wrap' || v.opening === 'laces' || v.opening === 'double' || v.neck === 'v' || DEEP.has(s(v, 'neck')) || v.collar === 'sailor')) v.tucks = false
    if (v.sleeve === 'none' && not('frill', 'cuff')) v.frill = 'none'
  }
  if (v.sleeve === 'none' || v.sleeve === 'cap') {
    v.cuff = 'none'
    if (v.sleeve === 'cap') v.form = 'straight'
    if (not('block', 'raglan', 'cuffs')) v.block = 'sides'
  }
  // a full sleeve ends in a band; a bell is open
  if (v.form === 'bell' || v.form === 'wide') v.cuff = 'none'
  if ((v.form === 'lantern' || v.form === 'puff') && v.cuff === 'turned') v.cuff = 'cuff'
  if (b(v, 'tuck') && kind === 'top') {
    v.hem = 'flat'
    v.pockets = 'none'
    if (v.belt !== 'none') v.belt = 'none'
    if (not('trim', 'fur')) v.trim = 'none'
    if (not('frill', 'hem')) v.frill = 'none'
    v.wide = Math.min(n(v, 'wide'), 0.45)
    v.long = Math.min(n(v, 'long'), 0.6)
    v.flare = 0
    if (v.block === 'hem') v.block = 'yoke'
  }
  // ── tailored ones ──
  if (tailored(v)) {
    if (kind === 'vest') v.sleeve = 'none'
    else if (v.sleeve === 'none' || v.sleeve === 'cap') v.sleeve = 'long'
    if (v.lapel !== 'none') {
      v.collar = 'none'
      if (not('opening', 'zip', 'half', 'laces', 'wrap', 'toggles')) v.opening = 'buttons'
      if (v.trim === 'fur' || v.trim === 'band') v.trim = 'none'
      v.quilt = 0
      if (v.block === 'front') v.block = 'none'
    }
    if (not('opening', 'half', 'laces', 'wrap')) v.opening = 'buttons'
    if (v.opening === 'none' && kind === 'coat') v.opening = 'buttons'
    if (not('collar', 'sailor', 'ruffle', 'camp')) v.collar = 'shirt'
    if (v.trim === 'fur' && v.collar !== 'hood') v.collar = 'none'
    if (v.trim === 'rib') [v.hem, v.cuff] = ['flat', 'rib']
    if (kind === 'coat' && v.hem === 'tail') v.hem = 'flat'
    if (v.block === 'hem' && v.pockets !== 'none' && kind !== 'coat') v.block = 'yoke'
    // (a shoulder strap is buttoned beside a collar)
    if (v.collar === 'none' && v.lapel === 'none') v.shoulders = false
    if (v.pockets === 'kangaroo' || v.pockets === 'heart') v.pockets = 'patch'
    if (n(v, 'quilt') > 0 && n(v, 'quilt') < 0.25) v.quilt = 0
    if (n(v, 'quilt')) [v.elbows, v.pads, v.shoulders, v.hem] = [false, 0, false, 'flat']
    // (a flat edge round the neck sinks into the padding: it stands up instead)
    if (n(v, 'quilt') && v.collar === 'none' && v.lapel === 'none' && v.trim !== 'fur') v.collar = 'stand'
    if (kind === 'vest' && v.block === 'raglan') v.block = 'yoke'
  }
  // ── skirts ──
  if (skirted(v)) {
    const fall = s(v, 'fall')
    if (fall === 'pencil') [v.flare, v.frill] = [Math.min(n(v, 'flare'), 0.12), v.frill === 'hem' ? 'none' : v.frill]
    if (fall === 'bubble') [v.hem, v.slit, v.frill, v.trim] = ['flat', false, v.frill === 'hem' ? 'none' : v.frill, 'none']
    if (fall === 'pleats') v.folds = Math.max(12, n(v, 'folds'))
    if (fall === 'panels') v.folds = Math.min(12, n(v, 'folds'))
    else if (fall !== 'pleats') v.folds = Math.min(14, n(v, 'folds'))
    if (fall === 'panels' || fall === 'tiers' || fall === 'wrap' || fall === 'tulle') v.slit = false
    // (net stands out by itself: wide, even, and of nothing heavy)
    if (fall === 'tulle')
      [v.flare, v.hem, v.frill, v.pockets, v.trim, v.block, v.long] = [
        Math.max(0.75, n(v, 'flare')),
        'flat',
        v.frill === 'hem' ? 'none' : v.frill,
        'none',
        'none',
        'none',
        Math.min(n(v, 'long'), 0.55),
      ]
    if (fall === 'tiers' && v.block === 'hem') v.block = 'none'
    // (its last tier is a frill already)
    if (fall === 'tiers' && v.frill === 'hem') v.frill = 'none'
    if (fall === 'tiers' && not('trim', 'band', 'fur')) v.trim = 'none'
    if (fall === 'wrap' && kind === 'skirt') v.opening = 'none'
    if (b(v, 'slit') && (n(v, 'long') < 0.35 || v.opening === 'buttons')) v.slit = false
    // (strips of cloth are sewn side by side: nothing is laid over them)
    if (v.fall === 'panels') [v.pockets, v.opening] = ['none', v.opening === 'buttons' ? 'none' : v.opening]
    if (v.waist === 'none' && kind === 'dress' && not('fall', 'tiers', 'bubble', 'wrap', 'panels', 'tulle')) v.fall = 'folds'
    if (kind === 'skirt') {
      if (!['none', 'buttons'].includes(s(v, 'opening'))) v.opening = 'none'
      if (!['none', 'hem', 'half', 'front'].includes(s(v, 'block'))) v.block = 'hem'
      if (v.frill !== 'none') v.frill = 'hem'
      if (v.opening === 'buttons' && (fall === 'bubble' || fall === 'tulle')) v.fall = 'folds'
    }
    if (kind === 'overalls' && v.block !== 'hem') v.block = 'none'
    if (v.hem === 'points' && n(v, 'long') < 0.25) v.hem = 'flat'
  }
  if (not('pockets', 'kangaroo') && (kind !== 'top' || (v.opening !== 'none' && v.opening !== 'half'))) v.pockets = 'patch'
  if (not('pockets', 'cargo') && !['trousers', 'jacket', 'coat', 'vest'].includes(kind)) v.pockets = 'flap'
  if (kind === 'trousers' && not('pockets', 'round', 'heart', 'kangaroo')) v.pockets = 'patch'
  if (kind === 'dress' && v.belt === 'string') v.belt = 'sash'
  if (kind === 'coat' && !['none', 'belt', 'obi'].includes(s(v, 'belt'))) v.belt = 'sash'
  // ── legs ──
  if (v.turn !== undefined && (v.kind === 'trousers' || v.kind === 'overalls')) {
    if (v.leg === 'balloon' || v.leg === 'harem') v.turn = 'rib'
    if (v.leg === 'skinny' || v.leg === 'flare') v.turn = v.turn === 'cuff' && v.leg === 'skinny' ? 'cuff' : 'none'
    if (v.belt === 'string') v.pleats = false
    if (n(v, 'long') < 0.75) v.knees = false
    if (v.leg === 'skinny' && v.pockets === 'cargo') v.pockets = 'patch'
  }
  if (kind === 'trousers' || kind === 'skirt') v.belt = v.belt === 'obi' ? 'sash' : v.belt
  // a second colour in blocks is for a cloth of one colour (a pattern has its own)
  if (!PLAIN.has(s(v, 'cloth')) && !['none', 'half'].includes(s(v, 'block'))) v.block = 'none'
  if (!PLAIN.has(s(v, 'cloth')) && v.fall === 'panels') v.fall = 'folds'
  if (v.fall === 'panels' || (v.fall === 'tiers' && v.kind === 'dress')) v.block = 'none'
  // stiff cloths do not gather
  if (['leather', 'rubber', 'canvas', 'tweed'].includes(s(v, 'cloth'))) {
    if (v.frill !== 'none') v.frill = 'none'
    if (v.kind === 'socks' || v.kind === 'scarf') v.cloth = 'knit'
  }
  if (v.two !== undefined && v.two !== 'none') {
    if (!PLAIN.has(s(v, 'cloth')) || v.cloth === 'denim' || (kind === 'overalls' && (v.bib === 'suit' || v.below === 'skirt'))) v.two = 'none'
    else v.stripe = false
  }
  if (v.main === v.second) v.second = v.main === '#f4ecda' ? '#2f4a6f' : '#f4ecda'
  return v
}

/** Of these stuffs: what was asked, or one of the form's own, always the same one for the same colour. */
const stuff = (v: Values, key: string, of: readonly string[], by: string) => {
  if (!of.includes(s(v, key))) v[key] = of[parseInt(s(v, by).slice(1), 16) % Math.min(3, of.length)]
}
/** the leaves of a wreath */
const GREENS = ['#3f7d5a', '#2f7f7b', '#6f7f56']
function hatted(v: Values): Values {
  const form = s(v, 'hat')
  stuff(v, 'hatOf', HAT_OF[form], 'hat1')
  const stiff = ['straw', 'gingham', 'denim', 'canvas'].includes(s(v, 'hatOf'))
  if (form === 'brim') {
    if (v.crown === 'cow') v.brim = 'sides'
    if (v.crown === 'bowler') v.brim = 'round'
    if (v.crown === 'top') v.brim = 'none'
    if (v.crown === 'cone' && !['none', 'wavy', 'round', 'side'].includes(s(v, 'brim'))) v.brim = 'none'
    // (straw is not bent up in corners, and a tall hat is of felt)
    if (v.hatOf === 'straw' && ['three', 'side'].includes(s(v, 'brim'))) v.brim = 'none'
    if (v.crown === 'top' && stiff) v.hatOf = 'fur'
    if (['front', 'parts'].includes(s(v, 'hatTwo'))) v.hatTwo = 'edge'
    if (v.hatTwo === 'stripes' && v.hatOf !== 'straw' && v.hatOf !== 'cloth') v.hatTwo = 'none'
  }
  if (form === 'band') {
    if (!['flowers', 'bow'].includes(s(v, 'wrap'))) v.wrap = 'none'
    if (v.wrap === 'flowers' && !GREENS.includes(s(v, 'hat2'))) v.hat2 = GREENS[0]
    if (v.wrap !== 'none' || v.tie === 'chin') [v.tie, v.hatEars] = ['nape', 'none']
  }
  if (form === 'turban') {
    if (v.wrap !== 'feather') v.wrap = 'none'
    else v.badge = true
  }
  if (form === 'beret') {
    if (v.tip === 'tail') v.tip = 'none'
    if (v.tip !== 'none') v.badge = false
  }
  if (form === 'knit') {
    if (v.tip === 'tail') [v.hatEars, v.flaps] = ['none', false]
    if (v.hatEars !== 'none') v.tip = 'none'
  }
  if (form === 'cap') {
    if (v.hatEars === 'bunny') v.hatEars = 'cat'
    if (v.hatTwo === 'stripes') v.hatTwo = 'parts'
  }
  if (form === 'helmet') {
    if (v.shell === 'ride') v.hatOf = 'velvet'
    else if (v.hatOf === 'velvet' || (v.hatOf === 'metal' && v.shell !== 'round')) v.hatOf = 'rubber'
  }
  if (!PLAIN.has(s(v, 'hatOf')) && !['straw', 'fur', 'metal'].includes(s(v, 'hatOf')) && v.hatTwo !== 'edge') v.hatTwo = 'none'
  if (v.hat1 === v.hat2) v.hat2 = v.hat1 === '#f4ecda' ? '#2f4a6f' : '#f4ecda'
  return v
}
/** how each shoe may be closed; the first ones are its usual ways */
const HOLDS: Record<string, readonly string[]> = {
  trainer: ['laces', 'velcro'],
  canvas: ['laces', 'velcro'],
  leather: ['laces'],
  mary: ['strap', 'buckle', 'cross'],
  ballet: ['none', 'cross'],
  sandal: ['buckle', 'cross', 'none'],
  clog: ['none', 'strap'],
  boot: ['laces', 'buckle', 'zip'],
  ankle: ['none', 'zip', 'buckle'],
  rubber: ['none', 'buckle'],
  snow: ['laces', 'none', 'buckle'],
  slide: ['none', 'cross'],
}
function shod(v: Values): Values {
  const form = s(v, 'shoe')
  const of = (...forms: string[]) => forms.includes(form)
  const high = of('boot', 'cowboy', 'ankle', 'rubber', 'snow')
  stuff(v, 'shoeOf', SHOE_OF[form], 'shoe1')
  stuff(v, 'fasten', HOLDS[form] ?? ['none'], 'shoe3')
  if (form === 'cowboy') v.toe = 'point'
  else if (v.toe === 'open' || of('trainer', 'canvas', 'rubber', 'snow', 'clog', 'slipper') || (v.toe === 'point' && !of('leather', 'pump', 'ankle', 'loafer', 'ballet'))) v.toe = 'round'
  // (a thin town shoe has no teeth; a working one has a sole)
  if (of('ballet', 'slipper', 'loafer', 'leather', 'cowboy', 'slide') && ['lug', 'wedge'].includes(s(v, 'sole'))) v.sole = 'thin'
  if (of('ballet', 'slipper') || (of('mary', 'pump') && v.sole === 'lug')) v.sole = 'thin'
  if (of('boot', 'snow', 'rubber') && ['thin', 'wedge'].includes(s(v, 'sole'))) v.sole = 'lug'
  if ((form === 'clog' && v.sole === 'lug') || (of('trainer', 'canvas') && v.sole === 'wedge')) v.sole = 'thick'
  if (v.shoeEdge === 'rib' && !high && !of('slipper', 'trainer', 'canvas')) v.shoeEdge = 'none'
  if (v.shoeEdge === 'fur' && !of('snow', 'boot', 'ankle', 'slipper', 'loafer', 'clog')) v.shoeEdge = 'none'
  if (['bunny', 'bear'].includes(s(v, 'shoeOn')) && form !== 'slipper') v.shoeOn = 'none'
  if (form === 'loafer' ? !['none', 'tassel'].includes(s(v, 'shoeOn')) : v.shoeOn === 'tassel') v.shoeOn = 'none'
  if (form === 'mary' && v.fasten === 'cross') v.shoeOn = 'none'
  if (!PLAIN.has(s(v, 'shoeOf')) && v.shoeOf !== 'fur' && v.shoeTwo !== 'toe') v.shoeTwo = 'none'
  if (of('ballet', 'pump', 'slipper') && v.shoeTwo !== 'none') v.shoeTwo = 'toe'
  if (high && v.shoeTwo === 'sides') v.shoeTwo = 'none'
  if (v.shoeTwo === 'stripes' && !of('trainer', 'canvas', 'rubber')) v.shoeTwo = 'none'
  if (of('trainer', 'canvas') && n(v, 'shaft') > 0.6) [v.fasten, v.shoeEdge] = ['laces', 'none']
  // (eyes and a nose are dark)
  if (['bunny', 'bear'].includes(s(v, 'shoeOn'))) v.shoe3 = '#2a211d'
  // (cloth that gives at the sides is dark)
  if (form === 'ankle' && v.fasten === 'none') v.shoe3 = v.shoe1 === '#2a211d' || v.shoe1 === '#2c211d' ? '#4a3426' : '#2a211d'
  if (v.shoe1 === v.shoe3) v.shoe3 = v.shoe1 === '#f1ead9' ? '#2f4a6f' : '#f1ead9'
  return v
}
const hatOf = (v: Values): HatWish => ({
  form: s(v, 'hat') as HatWish['form'],
  kind: s(v, 'hatOf') as Kind,
  tall: n(v, 'hatTall'),
  wide: n(v, 'hatWide'),
  crown: s(v, 'crown') as HatWish['crown'],
  up: s(v, 'brim') as HatWish['up'],
  wrap: s(v, 'wrap') as HatWish['wrap'],
  split: s(v, 'hatTwo') as HatWish['split'],
  tip: s(v, 'tip') as HatWish['tip'],
  tie: s(v, 'tie') as HatWish['tie'],
  shell: s(v, 'shell') as HatWish['shell'],
  ears: s(v, 'hatEars') as HatWish['ears'],
  fold: b(v, 'fold'),
  flaps: b(v, 'flaps'),
  badge: b(v, 'badge'),
  frill: b(v, 'ruff'),
})
const shoeOf = (v: Values): ShoeWish => ({
  form: s(v, 'shoe') as ShoeWish['form'],
  kind: s(v, 'shoeOf') as Kind,
  shaft: n(v, 'shaft'),
  heel: n(v, 'heel'),
  toe: s(v, 'toe') as ShoeWish['toe'],
  sole: s(v, 'sole') as ShoeWish['sole'],
  fasten: s(v, 'fasten') as ShoeWish['fasten'],
  edge: s(v, 'shoeEdge') as ShoeWish['edge'],
  two: s(v, 'shoeTwo') as ShoeWish['two'],
  on: s(v, 'shoeOn') as ShoeWish['on'],
})

const kindOf = (v: Values) => s(v, 'cloth') as Kind
const SLEEVES: Record<string, number> = { none: 0, cap: 0.14, short: 0.28, elbow: 0.46, three: 0.74, long: 1.0 }
/** A sleeve's length, its width down it, its gathers. */
function sleeveOf(v: Values, room: number): Pick<TopWish, 'sleeve' | 'wide' | 'puff' | 'gather'> {
  const sleeve = SLEEVES[s(v, 'sleeve')]
  const f = n(v, 'full')
  const w = 0.009 + 0.006 * n(v, 'wide') + room
  if (!sleeve) return { sleeve: 0 }
  switch (v.form) {
    case 'bell':
      return {
        sleeve,
        puff: [
          [0, w],
          [0.45, w + 0.004],
          [0.75, w + 0.008 + 0.016 * f],
          [1, w + 0.018 + 0.036 * f],
        ],
        gather: 0.002,
      }
    case 'puff':
      return sleeve < 0.5
        ? {
            sleeve,
            puff: [
              [0, w + 0.008],
              [0.4, w + 0.014 + 0.026 * f],
              [0.8, w + 0.008 + 0.014 * f],
              [1, w],
            ],
            gather: 0.0022 + 0.0012 * f,
          }
        : {
            sleeve,
            puff: [
              [0, w + 0.008],
              [0.16, w + 0.014 + 0.026 * f],
              [0.4, w + 0.006 + 0.006 * f],
              [0.52, w + 0.002],
              [1, w],
            ],
            gather: 0.0018,
          }
    case 'lantern':
      return {
        sleeve,
        puff: [
          [0, w],
          [0.35, w + 0.006 + 0.01 * f],
          [0.75, w + 0.01 + 0.03 * f],
          [0.93, w + 0.006 + 0.018 * f],
          [1, w - 0.001],
        ],
        gather: 0.002 + 0.0012 * f,
      }
    case 'wide':
      return { sleeve, wide: [w + 0.006, w + 0.014 + 0.018 * f] }
    default:
      return { sleeve, wide: [w, w + 0.002 + 0.008 * (sleeve < 0.6 ? 1 : 0.4) + 0.004 * f] }
  }
}
function openingOf(v: Values, color = THREE): Opening | undefined {
  const kind = s(v, 'opening')
  if (kind === 'none') return undefined
  return { kind: kind as Opening['kind'], color, count: n(v, 'count'), strip: kind === 'zip' ? THREE : v.block === 'front' ? TWO : undefined }
}
const frillOf = (v: Values, color: string, extra: { hem?: boolean } = {}): Frill | undefined => {
  const f = s(v, 'frill')
  if (f === 'none') return undefined
  const at: Frill['at'] = f === 'all' ? ['neck', 'cuff', 'hem'] : [f as Frill['at'][number]]
  const on = at.filter((q) => q !== 'hem' || extra.hem !== false)
  return on.length ? { at: on, color, kind: kindOf(v) } : undefined
}
const pocketsOf = (v: Values, at: PocketWish['at'], color = ONE): PocketWish[] => {
  const out: PocketWish[] = []
  const k = s(v, 'pockets')
  if (k !== 'none') out.push({ kind: k as PocketWish['kind'], at: k === 'kangaroo' ? 'front' : at, color, button: THREE })
  if (b(v, 'chest') && v.kind === 'top') out.push({ kind: k === 'flap' || k === 'cargo' ? 'flap' : 'patch', at: k === 'flap' || k === 'cargo' ? 'chest' : 'chest-one', color, button: THREE })
  return out
}
const trimmed = (v: Values) => (v.trim === 'rib' ? THREE : undefined)

/** The part of a garment that is a top. */
function topOf(v: Values, o: Partial<TopWish>): TopWish {
  const neck = s(v, 'neck') as TopWish['neck']
  const collar = s(v, 'collar')
  const dip: Record<string, [number, number]> = {
    crew: [0.055, 0.085],
    keyhole: [0.045, 0.06],
    v: [0.09, 0.165],
    scoop: [0.075, 0.125],
    square: [0.07, 0.115],
    boat: [0.03, 0.055],
    heart: [0.085, 0.12],
    off: [0.0, 0.04],
    halter: [0.02, 0.06],
    one: [0.02, 0.06],
    high: [0, 0],
  }
  const [d0, d1] = dip[s(v, 'neck')]
  const collared = collar !== 'none' && collar !== 'hood'
  const cuff = s(v, 'cuff')
  const w = n(v, 'wide')
  const trim = s(v, 'trim')
  return {
    color: ONE,
    color2: TWO,
    kind: kindOf(v),
    ...sleeveOf(v, 0),
    loose: mix(0.08, 1, w),
    ease: mix(0.0075, 0.02, w),
    fold: 0.5 + 0.7 * w,
    neck,
    // (under a collar the neck is close; an open one falls to its own depth)
    dip: collar === 'camp' ? mix(0.075, 0.12, n(v, 'dip')) : collar === 'sailor' ? mix(0.12, 0.16, n(v, 'dip')) : collared ? 0.05 : mix(d0, d1, n(v, 'dip')),
    span: collar === 'camp' ? 0.066 : collared && collar !== 'sailor' ? 0.062 : undefined,
    collar: collared
      ? {
          kind: collar as 'shirt',
          color: v.block === 'yoke' || collar === 'round' || collar === 'sailor' || collar === 'ruffle' ? TWO : ONE,
          big: mix(0.75, 1.25, n(v, 'collarBig')),
          open: collar === 'camp' ? 1.2 : 0.2,
          color2: collar === 'sailor' ? THREE : undefined,
        }
      : undefined,
    rib: trim === 'rib' || trim === 'band' ? THREE : undefined,
    cuff: cuff === 'none' ? undefined : cuff === 'rib' ? THREE : v.block === 'cuffs' || v.block === 'raglan' ? TWO : collared && (collar === 'round' || collar === 'sailor') ? TWO : ONE,
    cuffWide: cuff === 'turned' ? 0.055 : undefined,
    opening: openingOf(v),
    armhole: v.neck === 'halter' ? 0.092 : v.kind === 'top' && w > 0.6 ? 0.08 : 0.07,
    block: s(v, 'block') as TopWish['block'],
    frill: frillOf(v, v.block === 'none' ? ONE : TWO),
    tucks: b(v, 'tucks'),
    ...o,
  }
}
/** The part of a garment that is a skirt, from `waist` down. */
function skirtOf(v: Values, waist: number, o: Partial<SkirtWish> = {}): SkirtWish {
  const long = n(v, 'long')
  const fall = s(v, 'fall') as SkirtWish['fall']
  const hem = v.kind === 'skirt' ? mix(0.72, 0.2, long) : mix(0.68, 0.18, long)
  const flare = mix(1.02, 1.95, n(v, 'flare'))
  const by = mix(0.03, 0.16, n(v, 'hemBy')) * (hem > 0.6 ? 0.5 : 1)
  return {
    color: ONE,
    color2: TWO,
    kind: kindOf(v),
    waist,
    hem,
    flare: fall === 'pencil' ? Math.min(flare, 1.08) : fall === 'bubble' ? clamp(flare, 1.3, 1.55) : Math.max(1.12, flare),
    folds: n(v, 'folds'),
    deep: fall === 'pleats' ? 0.013 : mix(0.012, 0.024, n(v, 'flare')),
    fall,
    tiers: n(v, 'tiers'),
    border: v.block === 'hem' ? 0.09 : fall === 'panels' || (fall === 'tiers' && v.flare !== undefined && n(v, 'folds') % 2 === 0 && PLAIN.has(s(v, 'cloth'))) ? -1 : undefined,
    hemShape: s(v, 'hem') as SkirtWish['hemShape'],
    hemBy: v.hem === 'scallop' ? 0.018 : by,
    slit: b(v, 'slit') ? { x: 0.07, high: mix(0.12, 0.26, long) } : undefined,
    frill: v.frill === 'hem' || v.frill === 'all' ? (v.block === 'none' ? ONE : TWO) : undefined,
    trim: v.trim === 'band' || v.trim === 'fur' ? THREE : undefined,
    trimKind: v.trim === 'fur' ? 'fur' : undefined,
    ease: 0.0105,
    ...o,
  }
}
/** down the leg: how much wider than it the cloth is */
const LEGS: Record<string, (w: number) => [number, number][]> = {
  skinny: (w) => [
    [0, 0.006],
    [0.4, 0.007 + 0.002 * w],
    [1, 0.006 + 0.003 * w],
  ],
  straight: (w) => [
    [0, 0.01],
    [0.35, 0.013 + 0.008 * w],
    [0.6, 0.016 + 0.012 * w],
    [1, 0.024 + 0.016 * w],
  ],
  tapered: (w) => [
    [0, 0.014],
    [0.3, 0.02 + 0.01 * w],
    [0.65, 0.016 + 0.008 * w],
    [1, 0.01 + 0.006 * w],
  ],
  wide: (w) => [
    [0, 0.015],
    [0.35, 0.028 + 0.012 * w],
    [0.7, 0.042 + 0.016 * w],
    [1, 0.054 + 0.026 * w],
  ],
  flare: (w) => [
    [0, 0.007],
    [0.45, 0.008],
    [0.62, 0.014],
    [1, 0.05 + 0.03 * w],
  ],
  harem: (w) => [
    [0, 0.016],
    [0.35, 0.034 + 0.01 * w],
    [0.7, 0.044 + 0.014 * w],
    [0.92, 0.03 + 0.01 * w],
    [1, 0.01],
  ],
  balloon: (w) => [
    [0, 0.014],
    [0.3, 0.03 + 0.012 * w],
    [0.6, 0.04 + 0.016 * w],
    [0.9, 0.022],
    [1, 0.008],
  ],
}
function legsOf(v: Values, waist: number, o: Partial<LegWish> = {}): LegWish {
  const long = n(v, 'long')
  const leg = s(v, 'leg')
  // (a full leg is gathered in under the knee or at the ankle, never halfway down the thigh)
  const to = leg === 'balloon' ? mix(0.6, 0.72, long) : leg === 'harem' ? mix(0.75, 0.97, long) : long < 0.45 ? mix(0.2, 0.44, long / 0.45) : mix(0.62, 0.99, ((long - 0.45) / 0.55) ** 0.7)
  const short = to < 0.5
  const turn = s(v, 'turn')
  const k = s(v, 'pockets')
  const denim = v.cloth === 'denim'
  return {
    color: ONE,
    color2: denim ? THREE : TWO,
    kind: kindOf(v),
    waist,
    to,
    wide:
      short && leg !== 'skinny'
        ? [
            [0, 0.012],
            [to, 0.018 + 0.022 * n(v, 'wide') + (leg === 'wide' ? 0.014 : 0)],
            [1, 0.05],
          ]
        : LEGS[leg](n(v, 'wide')).map(([t, w]): [number, number] => [t * to, w]),
    drop: leg === 'harem' ? 0.05 + 0.05 * n(v, 'wide') : 0,
    fold: leg === 'skinny' ? 0.4 : 0.9,
    cuff: turn === 'cuff' ? (denim ? TWO : ONE) : turn === 'rib' ? THREE : undefined,
    ribbed: turn === 'rib',
    frill: turn === 'frill' ? ONE : undefined,
    seam: k === 'patch' || k === 'flap' ? ONE : undefined,
    pockets: k !== 'none',
    cargo: k === 'cargo' ? { color: ONE, button: THREE } : undefined,
    pleats: b(v, 'pleats') && leg !== 'skinny',
    crease: b(v, 'pleats') && !short && leg !== 'harem' && leg !== 'balloon',
    stripe: b(v, 'stripe') ? TWO : undefined,
    knees: b(v, 'knees') ? TWO : undefined,
    belt: v.belt === 'belt' ? { color: THREE, buckle: TWO } : undefined,
    // (loops for a belt, there or not: never on a band that gives)
    loops: v.belt !== 'string' && leg !== 'skinny' && ['denim', 'twill', 'canvas', 'cord', 'cloth', 'linen', 'tweed'].includes(s(v, 'cloth')) && leg !== 'harem' && leg !== 'balloon',
    tie: v.belt === 'string' ? TWO : undefined,
    ...o,
  }
}
/** A sash, or a belt with its buckle, round a waist. */
const girdle = (q: Self, v: Values, on: Sdf, y: number): Piece[] => {
  const k = s(v, 'belt')
  if (k === 'none' || k === 'string') return []
  if (k === 'belt') return belt(q, on, y, { color: THREE, buckle: TWO, half: 0.0145, out: 0.0035 })
  if (k === 'obi') return belt(q, on, y + 0.02, { color: THREE, half: 0.052, out: 0.0045, kind: 'cloth' })
  return belt(q, on, y, { color: THREE, half: k === 'bow' ? 0.018 : 0.024, out: 0.0035, kind: 'cloth', bow: k === 'bow' })
}

/** a hood's ears, if it has them */
const earsOf = (v: Values) => (v.hoodEars === 'two' ? ONE : undefined)
const thick = (v: Values) => 0.4 * mix(0, 0.0145, n(v, 'quilt'))

function makeTop(q: Self, v: Values): Made {
  const long = n(v, 'long')
  const tuck = b(v, 'tuck')
  const more: Partial<TopWish> = {
    pockets: pocketsOf(v, 'hips', v.block === 'none' ? ONE : TWO),
    elbows: b(v, 'elbows') ? TWO : undefined,
    hemShape: s(v, 'hem') as TopWish['hemShape'],
    hemBy: v.hem === 'scallop' ? 0.014 : mix(0.02, 0.07, n(v, 'hemBy')),
  }
  if (tuck) Object.assign(more, { tuck: true, hem: 1.03, ease: Math.min(0.0085, mix(0.0075, 0.02, n(v, 'wide'))), loose: Math.min(0.35, n(v, 'wide')), frill: frillOf(v, ONE, { hem: false }) })
  else if (tunic(v))
    Object.assign(more, { tail: { hem: mix(0.8, 0.6, (long - 0.62) / 0.38), flare: mix(1.05, 1.5, n(v, 'flare')), folds: 8, waist: 1 - n(v, 'wide') }, ease: mix(0.012, 0.02, n(v, 'wide')) })
  else {
    const swing = n(v, 'flare') > 0.3 ? (n(v, 'flare') - 0.3) * 0.055 : 0
    Object.assign(more, { hem: mix(1.0, 0.86, long / 0.62), ease: Math.max(0.0125, mix(0.01, 0.021, n(v, 'wide'))), swing, rib: trimmed(v) ?? (v.trim === 'band' ? THREE : undefined) })
  }
  const w = top(q, topOf(v, more))
  const parts = [worn(w, { hang: tunic(v) })]
  if (v.collar === 'hood') parts.push(worn(hood(q, { color: ONE, kind: kindOf(v) }, b(v, 'cords') ? TWO : undefined, { ears: earsOf(v) }), { off: 0.02 }))
  return join(...parts)
}
function makeDress(q: Self, v: Values): Made {
  const waist = s(v, 'waist')
  const close = { ease: mix(0.007, 0.011, n(v, 'wide')), loose: mix(0, 0.5, n(v, 'wide')) }
  const chest = { elbows: undefined, frill: frillOf(v, v.block === 'none' ? ONE : TWO, { hem: false }) }
  if (waist === 'none') {
    const k = skirtOf(v, 1.17)
    const w = top(
      q,
      topOf(v, {
        ...close,
        ease: mix(0.0085, 0.018, n(v, 'wide')),
        ...chest,
        frill: frillOf(v, v.block === 'none' ? ONE : TWO),
        tail: { hem: k.hem, flare: k.flare, folds: k.folds, deep: k.deep, fall: k.fall, slit: k.slit, waist: 1 - 0.8 * n(v, 'wide') },
        hemShape: k.hemShape,
        hemBy: k.hemBy,
        pockets: pocketsOf(v, 'hips'),
      }),
    )
    return join(worn(w, { hang: true }), worn(girdle(q, v, w.round as Sdf, 1.075), { hang: true }))
  }
  const y = waist === 'high' ? 1.185 : waist === 'low' ? 0.975 : 1.1
  // (a coloured hem is the skirt's)
  const t = top(
    q,
    topOf(v.block === 'hem' ? { ...v, block: 'none' } : v, {
      ...close,
      ...chest,
      hem: y - (waist === 'low' ? 0.02 : 0.045),
      tuck: true,
      less: 0.82,
      rib: v.trim === 'rib' || v.trim === 'band' ? THREE : undefined,
    }),
  )
  const down = v.opening === 'buttons' && !['tiers', 'wrap', 'bubble', 'pleats'].includes(s(v, 'fall'))
  const k = skirt(q, skirtOf(v, y, { ease: 0.0095, less: 0.78, straight: waist === 'high' ? 1 : 0, buttons: down ? THREE : undefined, pockets: pocketsOf(v, 'hips') }))
  // (the seam at the waist is under a narrow band when there is nothing else on it)
  const on: Sdf = (x, a, z) => Math.min((t.round as Sdf)(x, a, z), a < y ? (k.surface as Sdf)(x, a, z) : 1)
  const line = v.belt === 'none' ? belt(q, on, y - 0.008, { color: v.block === 'none' ? ONE : TWO, half: 0.0095, out: -0.0005, kind: kindOf(v) }) : girdle(q, v, on, y - 0.016)
  return join(worn(t), worn(k, { hang: true }), worn(line))
}
function makeSkirt(q: Self, v: Values): Made {
  const waist = mix(1.045, 1.085, n(v, 'rise'))
  const o = skirtOf(v, waist, {
    ease: 0.011,
    buttons: v.opening === 'buttons' ? THREE : undefined,
    count: Math.max(4, n(v, 'count')),
    pockets: pocketsOf(v, 'hips'),
    band: v.belt === 'none' || v.belt === 'string' ? ONE : undefined,
  })
  const w = skirt(q, o)
  return join(worn(w, { hang: true }), worn(girdle(q, v, w.surface as Sdf, waist - 0.018)))
}
/** Part of a garment for the legs, or of an apron, in the second colour. */
function twoTone(made: Made, v: Values): Made {
  const how = s(v, 'two')
  if (how === 'none') return made
  const main = made.pieces.find((p) => ['trousers', 'apron'].includes(p.name))
  if (!main) return made
  const [low, high] = [main.lo[1] + 0.03, main.name === 'apron' ? 1.08 : main.hi[1] - 0.03]
  const long = high - low
  const on: Record<string, Sdf> = {
    band: (_x, y) => 0.03 - Math.abs(y - low - (long > 0.6 ? 0.11 : 0.055)),
    dip: (_x, y) => low + long * 0.36 - y,
    top: (_x, y) => (main.name === 'apron' ? y - 1.075 : v.kind === 'overalls' ? -1 : y - high + 0.105),
  }
  return {
    ...made,
    pieces: made.pieces.map((p) => {
      if (p.name !== main.name && !(how === 'top' && p.name === 'bib')) return p
      const was = p.look
      return {
        ...p,
        // (finer where the colours meet: a clean line)
        care: p.name === 'bib' ? undefined : (x, y, z) => (Math.abs(on[how](x, y, z)) < 0.022 ? 3 : 1),
        look: (x, y, z) => ({ c: (typeof was === 'function' ? was(x, y, z).c : was) as V3, c2: hex(TWO), m: clamp(0.5 + (p.name === 'bib' ? 1 : on[how](x, y, z)) * 14) }),
      }
    }),
  }
}
function makeOveralls(q: Self, v: Values): Made {
  const { body } = q
  if (v.bib === 'suit') {
    // one garment from the neck to the ankle: a top and trousers, a belt over where they meet
    const ease = mix(0.009, 0.016, n(v, 'wide'))
    const t = top(q, topOf(v, { ease, loose: mix(0.1, 0.6, n(v, 'wide')), hem: 1.035, tuck: true, frill: frillOf(v, ONE, { hem: false }) }))
    const l =
      v.below === 'skirt'
        ? skirt(q, skirtOf(v, 1.085, { ease: 0.0095, pockets: pocketsOf(v, 'hips') }))
        : trousers(q, legsOf(v, 1.06, { ease: ease + 0.002, band: false, belt: undefined, loops: false, tie: undefined }))
    const on: Sdf = (x, y, z) => Math.min((t.round as Sdf)(x, y, z), y < 1.06 ? (l.surface as Sdf)(x, y, z) : 1)
    return join(
      worn(t),
      worn(l, { hang: v.below === 'skirt' }),
      worn(v.belt === 'none' || v.belt === 'string' ? belt(q, on, 1.055, { color: ONE, half: 0.015, out: 0.0005, kind: kindOf(v) }) : girdle(q, v, on, 1.055)),
    )
  }
  const l =
    v.below === 'skirt'
      ? skirt(q, skirtOf(v, 1.075, { ease: 0.011, pockets: pocketsOf(v, 'hips'), band: ONE }))
      : trousers(q, legsOf(v, 1.06, { belt: undefined, loops: false, tie: undefined, color2: v.cloth === 'denim' ? THREE : TWO }))
  const k = s(v, 'pockets')
  const c = bib(
    q,
    body.trunk(0.22, 0.0155),
    { color: ONE, color2: TWO, kind: kindOf(v) },
    {
      waist: 1.047,
      high: v.bib === 'round' ? 1.31 : 1.285,
      metal: THREE,
      form: s(v, 'bib') as 'square',
      straps: s(v, 'straps') as 'back',
      pocket: k === 'none' ? null : k === 'heart' || k === 'round' ? k : undefined,
      frill: v.frill === 'none' ? undefined : ONE,
    },
  )
  return twoTone(join(worn(l, { hang: v.below === 'skirt' }), worn(c, { off: 0.014 })), v)
}
function makeOuter(q: Self, v: Values): Made {
  const kind = s(v, 'kind')
  const long = n(v, 'long')
  const w = n(v, 'wide')
  const coat = kind === 'coat'
  const vest = kind === 'vest'
  const full = n(v, 'quilt')
  const hem = coat ? 0.9 : mix(1.0, 0.85, long)
  const low = coat ? mix(0.74, 0.3, long) : hem
  const lapel = s(v, 'lapel')
  const collar = s(v, 'collar')
  const open = s(v, 'opening')
  const double = open === 'double'
  const y0 = double ? 1.15 : vest ? 1.17 : 1.11
  // (a lapel's front is closed under it; without one it is closed to the neck, or hangs open)
  const front: JacketWish['open'] =
    lapel !== 'none'
      ? open === 'none'
        ? [0.05, 0.055]
        : coat
          ? [
              [low, 0],
              [y0, 0],
              [y0 + 0.08, 0.02],
              [1.36, 0.052],
              [1.45, 0.062],
            ]
          : [
              [low, 0.04],
              [low + 0.06, 0.014],
              [low + 0.12, 0],
              [y0, 0],
              [y0 + 0.09, 0.024],
              [1.36, 0.054],
              [1.45, 0.068],
            ]
      : open === 'none'
        ? [0.05 + 0.02 * w, 0.055]
        : [0, 0]
  const sl = sleeveOf(v, 0.008)
  const ease = mix(0.0195, 0.026, w)
  const wish: JacketWish = {
    color: ONE,
    color2: TWO,
    kind: kindOf(v),
    hem,
    ...sl,
    sleeve: vest ? 0 : sl.sleeve,
    ease,
    loose: mix(0.2, 1, w),
    open: front,
    lapel: lapel === 'none' ? undefined : { color: v.block === 'none' ? ONE : TWO, low: y0, form: lapel as 'notch', wide: vest ? 0.75 : 1 },
    collar:
      lapel !== 'none' || collar === 'none' || collar === 'hood' || v.trim === 'fur'
        ? undefined
        : { color: v.block === 'none' ? ONE : TWO, form: collar as 'shirt', big: mix(0.9, 1.3, n(v, 'collarBig')), open: open === 'none' ? 1.6 : 0.5 },
    rib: v.trim === 'rib' && !coat ? THREE : undefined,
    pockets: v.pockets === 'none' && !b(v, 'chest') ? undefined : v.block === 'sides' ? TWO : ONE,
    pocketKind: v.pockets === 'none' ? undefined : (s(v, 'pockets') as JacketWish['pocketKind']),
    chest: b(v, 'chest') ? (v.pockets === 'flap' || v.pockets === 'cargo' ? 'flap' : 'welt') : undefined,
    opening:
      open === 'none'
        ? undefined
        : {
            kind: open as Opening['kind'],
            color: THREE,
            count: lapel !== 'none' ? (double ? 4 : vest ? 4 : 2) : Math.min(coat ? 8 : 6, n(v, 'count')),
            strip: open === 'zip' || v.block === 'front' ? TWO : undefined,
          },
    coat: coat ? { hem: low, flare: mix(1.28, 1.65, n(v, 'flare')) } : undefined,
    fold: 0.6 + 0.4 * w,
    quilt: full ? mix(0.007, 0.0145, full) : undefined,
    block: s(v, 'block') as JacketWish['block'],
    hemShape: s(v, 'hem') as JacketWish['hemShape'],
    hemBy: v.hem === 'scallop' ? 0.014 : mix(0.02, coat ? 0.12 : 0.055, n(v, 'hemBy')),
    edge: v.trim === 'fur' ? { color: TWO, kind: 'fur', wide: 0.036 } : v.trim === 'band' ? { color: TWO, kind: kindOf(v), wide: 0.022 } : undefined,
    shoulders: b(v, 'shoulders') && !vest ? ONE : undefined,
    pads: n(v, 'pads') ? 0.012 * n(v, 'pads') : undefined,
    cuff: vest || v.cuff === 'none' || v.cuff === 'rib' ? undefined : v.block === 'cuffs' ? TWO : ONE,
    cuffWide: v.cuff === 'turned' ? 0.062 : 0.036,
    elbows: b(v, 'elbows') && !vest ? TWO : undefined,
  }
  const j = jacket(q, wish)
  const way = { off: 0.024, hang: coat }
  const parts = [worn(j, way)]
  if (collar === 'hood')
    parts.push(worn(hood(q, { color: ONE, kind: kindOf(v) }, b(v, 'cords') && open !== 'none' ? TWO : undefined, { off: ease + 0.004 + thick(v), ears: earsOf(v) }), { off: 0.028 }))
  if (coat && v.belt !== 'none') parts.push(worn(girdle(q, v, j.round as Sdf, 1.065), way))
  return join(...parts)
}
function makeCape(q: Self, v: Values): Made {
  const form = s(v, 'cape')
  const collar = s(v, 'collar')
  const w = cape(q, {
    color: ONE,
    color2: TWO,
    kind: kindOf(v),
    form: form === 'shawl' ? 'capelet' : (form as 'cloak'),
    long: form === 'shawl' ? Math.max(0.5, n(v, 'long')) : n(v, 'long'),
    open: form === 'shawl' ? 0.1 : undefined,
    trim: v.trim === 'fur' || v.trim === 'band' ? THREE : undefined,
    trimKind: v.trim === 'fur' ? 'fur' : kindOf(v),
    clasp: form === 'poncho' ? undefined : form === 'cloak' ? THREE : undefined,
    collar:
      collar === 'none' || collar === 'hood' || v.trim === 'fur'
        ? undefined
        : { kind: collar === 'sailor' || collar === 'camp' ? 'shirt' : (collar as 'shirt'), color: v.block === 'none' ? ONE : TWO },
    border: v.block === 'none' ? undefined : 0.075,
  })
  const parts = [worn(w, { off: 0.024, hang: form === 'cloak' })]
  if (collar === 'hood') parts.push(worn(hood(q, { color: ONE, kind: kindOf(v) }, undefined, { ears: earsOf(v) }), { off: 0.028 }))
  return join(...parts)
}
function makeScarf(q: Self, v: Values): Made {
  const c = { color: ONE, color2: TWO, kind: kindOf(v) }
  const { body } = q
  switch (v.scarf) {
    case 'tie':
      return worn(tie(q, body.trunk(0.3, 0.0105), { ...c, long: 1.07, wide: 1 }), { off: 0.01 })
    case 'bow':
      return worn(tie(q, body.trunk(0.3, 0.0125), { ...c, bow: true, big: 1.25 }), { off: 0.01, whole: true })
    case 'ribbon':
      return worn(tie(q, body.trunk(0.3, 0.0125), { ...c, bow: true, big: 1.3, ends: 0.12 }), { off: 0.01, whole: true })
    default: {
      const on = body.trunk(0.6, 0.021)
      return worn({ pieces: scarf(q, c, on, v.scarf as 'scarf'), cover: scarfCover(q, on, v.scarf as 'scarf') }, { off: 0.024 })
    }
  }
}

const make: Record<string, (q: Self, v: Values) => Made> = {
  top: makeTop,
  dress: makeDress,
  skirt: makeSkirt,
  trousers: (q, v) => twoTone(worn(trousers(q, legsOf(v, mix(1.0, 1.075, n(v, 'rise'))))), v),
  overalls: makeOveralls,
  jacket: makeOuter,
  coat: makeOuter,
  vest: makeOuter,
  cape: makeCape,
  apron: (q, v) =>
    twoTone(
      worn(
        apron(q, {
          color: ONE,
          color2: TWO,
          kind: kindOf(v),
          form: s(v, 'apron') as 'bib',
          long: n(v, 'long'),
          round: v.hem === 'curve' || v.pockets === 'round' ? 0.05 : 0.012,
          pocket: v.pockets === 'none' || v.pockets === 'welt' ? undefined : (s(v, 'pockets') as PocketWish['kind']),
          frill: v.frill === 'none' ? undefined : TWO,
        }),
        { off: 0.022, hang: true },
      ),
      v,
    ),
  scarf: makeScarf,
  socks: (q, v) =>
    worn(
      socks(q, { color: ONE, color2: TWO, kind: kindOf(v) }, mix(0.15, 0.47, n(v, 'long')), {
        top: s(v, 'sock') as 'rib',
        color: TWO,
        thick: ['knit', 'cable', 'fleece'].includes(s(v, 'cloth')) ? 0.002 : 0,
      }),
    ),
  hat: (q, v) => hat(q, hatOf(v)),
  shoes: (q, v) => shoes(q, shoeOf(v)),
}
const SLOT: Record<string, Slot> = {
  top: 'top',
  dress: 'top',
  skirt: 'bottom',
  trousers: 'bottom',
  overalls: 'bottom',
  jacket: 'over',
  coat: 'over',
  vest: 'over',
  cape: 'over',
  apron: 'over',
  scarf: 'neck',
  socks: 'socks',
  hat: 'hat',
  shoes: 'shoes',
}

/** What it is called: the garment, and what is seen of it first. */
export function nameOf(v: Values): string {
  const kind = s(v, 'kind')
  const he = (key: string) => {
    const r = ROWS.find((q) => q.key === key)!
    return r.kind === 'choice' ? r.options.find(([id]) => id === v[key])![1] : ''
  }
  const base = KINDS.find(([id]) => id === kind)![1]
  if (kind === 'scarf') return he('scarf')
  if (kind === 'shoes') return v.shoe === 'slide' && v.fasten === 'cross' ? 'כפכפים מוצלבים' : ['trainer', 'canvas'].includes(s(v, 'shoe')) && n(v, 'shaft') > 0.6 ? `${he('shoe')} גבוהות` : he('shoe')
  if (kind === 'hat') {
    if (v.hat === 'helmet') return `קסדה ${he('shell')}`
    if (v.hat === 'band') return v.wrap === 'flowers' ? 'זר פרחים' : v.hatEars !== 'none' ? 'קשת עם אוזניים' : he('hat')
    if (v.hat !== 'brim') return he('hat')
    const crown: Record<string, string> = { cow: 'כובע בוקרים', top: 'צילינדר', cone: 'כובע מחודד', bowler: 'כובע מעוגל' }
    return crown[s(v, 'crown')] ?? (v.brim === 'three' ? 'כובע שלוש פינות' : v.hatOf === 'straw' ? 'כובע קש' : v.brim === 'down' ? 'כובע דייגים' : 'כובע רחב שוליים')
  }
  if (kind === 'cape') return { capelet: 'שכמייה', poncho: 'פונצ׳ו', cloak: 'גלימה', shawl: 'צעיף כתפיים' }[s(v, 'cape')]!
  if (kind === 'trousers')
    return n(v, 'long') < 0.45 && !['harem', 'balloon'].includes(s(v, 'leg'))
      ? 'מכנסיים קצרים'
      : { straight: 'מכנסיים ישרים', skinny: 'מכנסיים צמודים', tapered: 'מכנסיים מצטמצמים', wide: 'מכנסיים רחבים', flare: 'מכנסי פעמון', harem: 'שרוול', balloon: 'מכנסי בלון' }[s(v, 'leg')]!.replace(
          'שרוול',
          'מכנסי הרמון',
        )
  if (kind === 'overalls') return v.bib === 'suit' ? (v.below === 'skirt' ? 'שמלת סרבל' : 'סרבל') : v.below === 'skirt' ? 'סרפן' : 'אוברול'
  if (kind === 'skirt')
    return {
      folds: 'חצאית',
      pleats: 'חצאית קפלים',
      pencil: 'חצאית צרה',
      tiers: 'חצאית קומות',
      wrap: 'חצאית מעטפת',
      godets: 'חצאית מתנפנפת',
      bubble: 'חצאית בועה',
      panels: 'חצאית פסים',
      tulle: 'חצאית טול',
    }[s(v, 'fall')]!
  if (n(v, 'quilt') && tailored(v)) return `${base} מרופד`
  if (tunic(v)) return 'טוניקה'
  if (['bell', 'puff', 'lantern'].includes(s(v, 'form')) && v.sleeve !== 'none' && (necked(v) || tailored(v)))
    return `${base} עם ${{ bell: 'שרוולי פעמון', puff: 'שרוולים נפוחים', lantern: 'שרוולי פנס' }[s(v, 'form')]}`
  if (kind === 'top' && v.collar === 'hood') return 'קפוצ׳ון'
  if (kind === 'top' && v.sleeve === 'none') return 'גופייה'
  return base
}
/** where what a look makes is worn */
const WHERE: Record<string, string> = {
  work: 'work',
  sunday: 'sunday',
  beach: 'beach',
  school: 'school',
  fairy: 'fantasy',
  royal: 'fantasy',
  winter: 'winter',
  sport: 'sport',
  city: 'city',
  folk: 'folk',
  vintage: 'old',
  artist: 'city',
  explorer: 'work',
  sleep: 'sleep',
  trade: 'work',
  feast: 'party',
  lands: 'folk',
  play: 'school',
}
/** Who wears such a hat or such shoes, and where. */
const SHOE_TAGS: Record<string, string> = {
  trainer: 'sport city school',
  canvas: 'city school summer',
  leather: 'sunday city old',
  loafer: 'city old sunday',
  mary: 'her school sunday old',
  ballet: 'her party sunday city',
  pump: 'her party sunday grown',
  sandal: 'beach summer folk',
  slide: 'beach summer',
  clog: 'folk work',
  slipper: 'sleep',
  boot: 'work winter',
  cowboy: 'work folk',
  ankle: 'city winter',
  rubber: 'work winter',
  snow: 'winter',
}
const HAT_TAGS: Record<string, string> = {
  cap: 'sport school city',
  flat: 'old city',
  beret: 'city old',
  peaked: 'work',
  knit: 'winter knit',
  ushanka: 'winter',
  turban: 'city folk',
  kippah: 'sunday school his',
  bonnet: 'old folk her',
  chef: 'work',
  party: 'party',
  hood: 'fantasy winter round',
}
function endTags(v: Values): string[] {
  if (v.kind === 'shoes') return [...SHOE_TAGS[s(v, 'shoe')].split(' '), ...(shaftOf(shoeOf(v)) > 0.27 ? ['tall'] : []), ...(['bunny', 'bear'].includes(s(v, 'shoeOn')) ? ['young'] : [])]
  const form = s(v, 'hat')
  const by: Record<string, string> = {
    brim: v.crown === 'cone' && v.hatOf !== 'straw' ? 'fantasy' : v.brim === 'three' ? 'fantasy old' : v.hatOf === 'straw' ? 'work beach summer folk' : 'city old',
    kerchief: v.tie === 'chin' ? 'folk her old' : 'work folk her summer',
    crown: v.hatOf === 'metal' ? 'fantasy' : 'party',
    helmet: v.shell === 'hard' ? 'work' : v.shell === 'round' ? 'fantasy' : 'sport',
    band: v.wrap === 'flowers' ? 'her folk summer fantasy' : v.wrap === 'bow' || v.tie === 'front' ? 'her school party' : 'sport city',
  }
  return [...(HAT_TAGS[form] ?? by[form]).split(' '), ...(['knit', 'band', 'hood', 'cap'].includes(form) && v.hatEars !== 'none' ? ['young'] : [])]
}
/** Words for the dressing: what clashes with what (rules.ts), and where such a thing is worn. */
function tagsOf(v: Values, style?: string): string[] {
  const kind = s(v, 'kind')
  if (kind === 'hat' || kind === 'shoes') return [...new Set([...endTags(v), ...(style && WHERE[style] ? [WHERE[style]] : [])])]
  const t: string[] = []
  const collar = s(v, 'collar')
  if (kind === 'top' && !b(v, 'tuck')) t.push('out')
  if (kind === 'dress' || (kind === 'overalls' && v.bib === 'suit')) t.push('out', 'dress')
  if (necked(v)) {
    if (collar === 'hood') t.push('hood')
    else if (collar !== 'none') t.push('collar')
    else t.push('plain')
    if (v.neck === 'high') t.push('high')
    // (a collar whose leaves stand far out lies over a jacket or under braces only torn)
    if (['sailor', 'ruffle'].includes(collar) || (collar === 'round' && (n(v, 'wide') > 0.3 || n(v, 'collarBig') > 0.7)) || v.frill === 'neck') t.push('leaf')
  }
  if (tailored(v)) {
    if (v.lapel !== 'none') t.push('suit')
    // (too close to the body for a bib's straps to go under)
    if (kind === 'vest') t.push('vest')
    if (kind === 'coat') t.push('coat')
    if (collar === 'hood') t.push('hood')
  }
  if (kind === 'cape' && collar === 'hood') t.push('hood')
  if (kind === 'overalls' && v.bib !== 'suit') t.push('bib')
  if (kind === 'apron') t.push('bib')
  if (skirted(v) && kind !== 'dress') t.push('skirt')
  if (skirted(v) && n(v, 'long') > 0.75) t.push('long')
  // (it falls over the legs as a skirt does: over another skirt the two come through each other)
  if (kind === 'top' && !b(v, 'tuck') && n(v, 'long') > 0.62) t.push('tail')
  // (it ends on the hips, where a skirt that stands out from the waist comes through it)
  if (kind === 'top' && !b(v, 'tuck') && n(v, 'long') > 0.4) t.push('low')
  if ((kind === 'trousers' || (kind === 'overalls' && v.below === 'legs')) && ['wide', 'flare', 'harem'].includes(s(v, 'leg'))) t.push('wide')
  if (kind === 'scarf') t.push('round', ...(['tie', 'bow', 'ribbon'].includes(s(v, 'scarf')) ? ['tie'] : []))
  // who and where
  if (['dress', 'skirt'].includes(kind) || (kind === 'top' && (v.frill !== 'none' || ['heart', 'off', 'halter', 'one'].includes(s(v, 'neck')) || ['puff', 'bell'].includes(s(v, 'form')))))
    t.push('her')
  if (necked(v) && (BARE.has(s(v, 'neck')) || (kind === 'top' && !b(v, 'tuck') && n(v, 'long') < 0.12) || (kind === 'dress' && n(v, 'long') < 0.12))) t.push('bare', 'grown')
  // (a robe tied over itself and a gown off the shoulders are not for children)
  if (necked(v) && v.opening === 'wrap') t.push('grown')
  if (skirted(v) && (b(v, 'slit') || v.fall === 'pencil')) t.push('grown')
  if (v.hoodEars === 'two' || (kind === 'skirt' && v.fall === 'tulle' && n(v, 'long') < 0.4)) t.push('child', 'kid')
  // (its tiers of net stand out through a coat)
  if (skirted(v) && v.fall === 'tulle') t.push('net')
  // (it stands out further than an apron can lie on it)
  if (skirted(v) && n(v, 'flare') > 0.8 && !['pencil', 'wrap'].includes(s(v, 'fall'))) t.push('full')
  // (a front with nothing on it: a drawing may lie across the chest)
  if (
    necked(v) &&
    v.opening === 'none' &&
    !DEEP.has(s(v, 'neck')) &&
    ['none', 'hood', 'round', 'roll', 'wing', 'stand'].includes(collar) &&
    !b(v, 'tucks') &&
    !(kind === 'top' && b(v, 'chest')) &&
    v.frill !== 'all' &&
    ['none', 'raglan', 'sides', 'cuffs', 'hem', 'yoke'].includes(s(v, 'block'))
  )
    t.push('whole')
  if (kind === 'cape' || v.frill === 'all' || (kind === 'dress' && n(v, 'full') > 0.7 && v.form !== 'straight' && v.sleeve !== 'none')) t.push('loud')
  if (['fleece', 'cable'].includes(s(v, 'cloth')) || n(v, 'quilt') || v.trim === 'fur' || (kind === 'scarf' && ['scarf', 'loop'].includes(s(v, 'scarf')))) t.push('winter')
  if (necked(v) && v.sleeve === 'none') t.push('summer')
  if (style && WHERE[style]) t.push(WHERE[style])
  const all = new Set(t)
  if (all.has('grown')) for (const w of ['child', 'kid']) all.delete(w)
  return [...all]
}
const COLOURS: Record<string, string[]> = { hat: ['hat1', 'hat2', 'hat3'], shoes: ['shoe1', 'shoe2', 'shoe3'] }
/** The triangles a garment may have before its cloth is cut with fewer: its file stays near 110 KB. */
const HEAVY = 2650
/** A big garment with a lot sewn on it, its cloth cut with fewer triangles (what is sewn on is as it is). */
export function light(made: Made): Made {
  // (a strip, a rib, a pocket are as light as they can be; a skirt is seen from within too, so it comes out near twice as heavy)
  const big = (p: Baked) => !p.ready && p.tris > 260
  const count = (on: boolean) => made.pieces.reduce((a, p) => a + (big(p) === on ? (p.ready ? p.ready.i.length / 3 : p.tris) * (p.name === 'skirt' ? 1.6 : 1) : 0), 0)
  const [hard, cloth] = [count(false), count(true)]
  const k = Math.max(0.4, (HEAVY - hard) / cloth)
  return k < 1 ? { ...made, pieces: made.pieces.map((p) => (big(p) ? { ...p, tris: Math.round(p.tris * k) } : p)) } : made
}
/** A garment of these values as a part of the catalogue. */
export function specOf(was: Values, o: { id?: string; name?: string; style?: string; tags?: string[]; colors?: string[] } = {}): Spec {
  const v = was
  const kind = s(v, 'kind')
  const thick =
    v.collar === 'hood'
      ? 3
      : ['cable', 'fleece'].includes(s(v, 'cloth')) || n(v, 'wide') > 0.75 || (['puff', 'lantern', 'bell', 'wide'].includes(s(v, 'form')) && v.sleeve !== 'none' && n(v, 'full') > 0.3)
        ? 3
        : v.cloth === 'knit' || n(v, 'wide') > 0.45
          ? 2
          : 1
  const spec: Spec = {
    id: o.id ?? 'made',
    slot: SLOT[kind],
    name: o.name ?? nameOf(v),
    colors: o.colors ?? (COLOURS[kind] ?? ['main', 'second', 'third']).map((k) => s(v, k)),
    // (another cloth only where any would do: a scarf on the head, and not a straw hat)
    cloth: kind === 'shoes' || (kind === 'hat' && !['kerchief', 'turban', 'bonnet'].includes(s(v, 'hat'))) ? undefined : true,
    tags: [...new Set([...tagsOf(v, o.style), ...(o.tags ?? [])])],
    make: (q) => light(make[kind](q, v)),
  }
  if (kind === 'hat') spec.press = pressOf(hatOf(v))
  if (necked(v)) spec.bulk = b(v, 'tuck') && kind === 'top' && thick === 2 ? 1 : (thick as 1 | 2 | 3)
  if (kind === 'top' && b(v, 'tuck')) spec.tuck = true
  if (kind === 'dress') spec.instead = ['bottom']
  if (kind === 'overalls') {
    if (v.bib === 'suit') [spec.slot, spec.instead] = ['top', ['bottom']]
    else spec.takes = 1
  }
  if (kind === 'trousers' && v.leg === 'skinny' && n(v, 'long') > 0.7 && v.turn === 'none') spec.slim = true
  if (spec.slot === 'over') spec.takes = kind === 'cape' && v.cape !== 'cloak' ? 3 : v.lapel !== 'none' ? 1 : 2
  if (kind === 'scarf' && v.scarf === 'tie') spec.tuck = true
  return spec
}

const engine: Engine<Spec> = {
  id: 'clothes',
  title: 'בגדים',
  v: 1,
  rows: ROWS,
  styles: STYLES,
  // (one garment; a person's whole is 20 to 28 thousand)
  most: 7000,
  settle,
  make: (v) => specOf(v),
}
export default engine
