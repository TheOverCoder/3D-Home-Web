import { creator, lodge, tools } from '../../people/creator/app'
import { Pick, type Chosen } from '../../people/creator/pick'
import { CLOTHES } from '../../people/engine/dress'
import type { Slot } from '../../people/engine/kit'
import type { Cloth, OwnPiece, Worn } from '../../people/engine/recipe'
import { HIS } from '../../people/engine/touches'
import { ZONES, type Zone } from '../../people/engine/zones'
import { KIND } from '../../people/piece'
import cloth, { familyOf, printValues } from '../cloth/engine'
import { CLOTH_KINDS, clothOf, type ClothKind } from '../cloth/patterns'
import type { Fabric } from '../cloth/swatch'
import { settled } from '../base/engine'
import { fitAll, usual, type Values } from '../base/rows'
import { act, choice } from './field'
import { guestOf } from './guests'
import { Panel } from './panel'
import { $ } from './ui'

// The cloth engine on the person who stands there: one garment at a time, or one piece of it (its collar, its belt), its
// cloth, colours and sewing. A press on the garment itself chooses it, and once it is chosen a press chooses the piece.

let slot: Slot = 'top'
/** the piece of it that is chosen; none: all of it */
let piece = ''
/** The garments they have on. */
const worn = () => {
  const me = creator.get()
  return CLOTHES.filter((s) => me.parts[s] && !HIS.includes(me.parts[s].id) && creator.cards().get(me.parts[s].id)?.colors.length)
}
const zones = () => (creator.stage.person?.zones ?? []).filter((z) => z.slot === slot && Object.hasOwn(ZONES, z.name))
const zone = () => zones().find((z) => z.name === piece)
const nameOf = (s: Slot) => creator.cards().get(creator.get().parts[s]?.id ?? '')?.name ?? ''

/** What a kind was made of, as the engine calls it. */
const made = (kind: number) => (CLOTH_KINDS as string[]).find((k) => KIND[k as ClothKind] === kind) as ClothKind | undefined
/** Hard things (a buckle, a sole, a lens) have a colour and no cloth. */
const isCloth = () => {
  const z = zone()
  if (!z) return !!creator.cards().get(creator.get().parts[slot]?.id ?? '')?.cloth
  const k = z.kind
  return !!made(k) || k === KIND.leather || k === KIND.fur
}
/** What they have now of the chosen garment or piece: its own, and under it the garment's. */
function nowOf(w: Worn): { colors: string[]; kind: ClothKind; cloth: Cloth } {
  const card = creator.cards().get(w.id)!
  const of = (k: number) => w.colors?.[k] ?? card.colors[k] ?? card.colors[0]
  const z = zone()
  const main = zones()[0]
  const o = z && w.pieces?.[z.name]
  const known = (k: string | undefined) => ((CLOTH_KINDS as string[]).includes(k ?? '') ? (k as ClothKind) : undefined)
  // (a garment's cloth goes to the pieces that were made of the same)
  const all = !z || z.kind === main?.kind ? known(w.kind) : undefined
  return {
    colors: [o?.colors?.[0] ?? of(z?.main ?? 0), o?.colors?.[1] ?? of(z ? z.second : 1)],
    kind: known(o?.kind) ?? all ?? made(z?.kind ?? main?.kind ?? KIND.cloth) ?? 'cloth',
    cloth: o?.cloth ?? w.cloth ?? {},
  }
}
/** The same in the engine's own rows. */
function valuesOf(w: Worn): Values {
  const { colors, kind, cloth: c } = nowOf(w)
  const family = familyOf(kind)
  const lie = Math.round((((c.turn ?? 0) * 180) / Math.PI / 45) % 4) * 45
  const sizes = [...(clothOf(kind)?.sizes ?? [1])].sort((a, b) => a - b)
  const size = c.scale === undefined ? 'usual' : c.scale <= sizes[0] ? 'small' : c.scale >= sizes[sizes.length - 1] ? 'large' : 'usual'
  const v = {
    ...usual(cloth.rows),
    family,
    [`kind-${family}`]: kind,
    ground: colors[0],
    second: colors[1],
    stitch: c.stitch ?? 'none',
    size,
    lie: String(lie === 135 ? 45 : lie),
    wear: c.wear ?? 0,
    shine: c.shine ?? 0,
    ...printValues(c.print),
  }
  if (c.third) Object.assign(v, { third: c.third })
  if (c.thread) Object.assign(v, { thread: c.thread, fourth: c.thread })
  return settled(cloth, fitAll(cloth.rows, v))
}
/** as it was when it was chosen: what was not changed stays the garment's own */
let was: Fabric | null = null
function put(f: Fabric) {
  const me = creator.get()
  const w = me.parts[slot]
  if (!w || !was) return
  const z = zone()
  const o: OwnPiece = z ? (w.pieces?.[z.name] ?? {}) : w
  const n = z ? 2 : creator.cards().get(w.id)!.colors.length
  const next: OwnPiece = {
    colors: Array.from({ length: n }, (_, k) => (k < 2 && f.colors[k] !== was!.colors[k] ? f.colors[k] : (o.colors?.[k] ?? null))),
    kind: f.kind === was.kind ? o.kind : f.kind,
    cloth: JSON.stringify(f.cloth) === JSON.stringify(was.cloth) ? o.cloth : f.cloth,
  }
  // (what was changed is its own from now on, also when it is changed back)
  was = { ...f, colors: f.colors.map((c, k) => (next.colors?.[k] ? '' : c)), kind: next.kind ? ('' as Fabric['kind']) : f.kind, cloth: next.cloth ? { wear: -1 } : f.cloth }
  wearIt(z ? { ...w, pieces: { ...w.pieces, [z.name]: next } } : { ...w, ...next })
}
const wearIt = (w: Worn) => creator.set({ ...creator.get(), parts: { ...creator.get().parts, [slot]: w } })

let panel: Panel<Fabric> | null = null
const take = (s: Slot, name = '') => {
  slot = s
  piece = name
  const w = creator.get().parts[s]
  if (!panel || !w) return
  const values = valuesOf(w)
  was = cloth.make(values, 1)
  panel.start({ v: cloth.v, engine: cloth.id, seed: 1, values })
}
const go = (s: Slot, name = '') => {
  take(s, name)
  mark()
  panel!.show()
}
/** What a press on a zone chooses: the garment, and on the chosen garment the piece (again: all of it). */
const would = (z: Zone): Chosen => (z.slot !== slot || z.name === piece || zones().length < 2 ? { slot: z.slot } : { slot, name: z.name })
let finger: Pick | null = null
const pick = () => (finger ??= new Pick(creator.stage, $('zone'), would))
const mark = () => pick().choose({ slot, name: piece || undefined }, piece ? ZONES[piece] : nameOf(slot))

export const clothPanel = () =>
  (panel ??= new Panel(cloth, $('panel'), (r) => put(cloth.make(r.values, r.seed)), tools, undefined, {
    only: (r) => r.key === 'ground' || isCloth(),
    head: () => {
      const on = worn()
      if (!on.length) return []
      const [parts, w] = [zones(), creator.get().parts[slot]]
      const back = () => {
        const { [piece]: _, ...rest } = w!.pieces!
        wearIt({ ...w!, pieces: Object.keys(rest).length ? rest : undefined })
        go(slot, piece)
      }
      return [
        choice('איזה בגד', slot, on.map((s) => [s, nameOf(s)] as const), (s) => go(s as Slot), { id: '^garment' }),
        ...(parts.length > 1 ? [choice('איזה חלק שלו', piece, [['', 'כל הבגד'], ...parts.map((z) => [z.name, ZONES[z.name]] as const)], (p) => go(slot, p), { id: '^piece' })] : []),
        ...(piece && w?.pieces?.[piece] ? [act('כמו שאר הבגד', back, { id: '^as-rest' })] : []),
      ] // prettier-ignore
    },
  }))
export function clothTab(on?: Slot) {
  const p = clothPanel()
  if (on) slot = on
  if (!worn().includes(slot)) slot = worn()[0] ?? 'top'
  take(slot)
  lodge(guestOf(p))
  pick().open((z) => {
    const c = would(z)
    go(c.slot, c.name)
  })
  mark()
}
export const leaveCloth = () => finger?.close()
