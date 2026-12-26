import { creator, lodge, tools, type Guest } from '../../people/creator/app'
import { CLOTHES } from '../../people/engine/dress'
import type { Slot } from '../../people/engine/kit'
import type { Worn } from '../../people/engine/recipe'
import cloth, { familyOf } from '../cloth/engine'
import { CLOTH_KINDS, clothOf, type ClothKind } from '../cloth/patterns'
import type { Fabric } from '../cloth/swatch'
import { settled } from '../base/engine'
import { fitAll, usual, type Values } from '../base/rows'
import { Panel } from './panel'
import { $, chip, h, row } from './ui'

// The cloth engine on the person who stands there: one garment at a time, its cloth, colours and sewing.

let slot: Slot = 'top'
/** The garments they have on that can be of another cloth. */
const worn = () => {
  const me = creator.get()
  return CLOTHES.filter((s) => me.parts[s] && creator.cards().get(me.parts[s].id)?.cloth)
}
/** What a garment is made of now, in the engine's own rows. */
function valuesOf(w: Worn): Values {
  const card = creator.cards().get(w.id)!
  const kind = (CLOTH_KINDS as string[]).includes(w.kind ?? '') ? (w.kind as ClothKind) : 'cloth'
  const c = w.cloth ?? {}
  const color = (k: number) => w.colors?.[k] ?? card.colors[k] ?? card.colors[0]
  const family = familyOf(kind)
  const lie = Math.round((((c.turn ?? 0) * 180) / Math.PI / 45) % 4) * 45
  const sizes = [...(clothOf(kind)?.sizes ?? [1])].sort((a, b) => a - b)
  const size = c.scale === undefined ? 'usual' : c.scale <= sizes[0] ? 'small' : c.scale >= sizes[sizes.length - 1] ? 'large' : 'usual'
  const v = {
    ...usual(cloth.rows),
    family,
    [`kind-${family}`]: kind,
    ground: color(0),
    second: color(1),
    stitch: c.stitch ?? 'none',
    size,
    lie: String(lie === 135 ? 45 : lie),
    wear: c.wear ?? 0,
    shine: c.shine ?? 0,
  }
  if (c.third) Object.assign(v, { third: c.third })
  if (c.thread) Object.assign(v, { thread: c.thread, fourth: c.thread })
  return settled(cloth, fitAll(cloth.rows, v))
}
function put(f: Fabric) {
  const me = creator.get()
  const w = me.parts[slot]
  if (!w) return
  const n = creator.cards().get(w.id)!.colors.length
  const colors = Array.from({ length: n }, (_, k) => (k < 2 ? f.colors[k] : (w.colors?.[k] ?? null)))
  creator.set({ ...me, parts: { ...me.parts, [slot]: { id: w.id, colors, kind: f.kind, cloth: f.cloth } } })
}
let panel: Panel<Fabric> | null = null
const take = (s: Slot) => {
  slot = s
  const w = creator.get().parts[s]
  if (panel && w) panel.start({ v: cloth.v, engine: cloth.id, seed: 1, values: valuesOf(w) })
}
export function clothTab(on?: Slot) {
  if (on) slot = on
  panel ??= new Panel(
    cloth,
    $('panel'),
    (r) => put(cloth.make(r.values, r.seed)),
    tools,
    undefined,
    undefined,
    () => {
      const on = worn()
      return on.length
        ? [
            h('של איזה בגד'),
            row(
              ...on.map((s) =>
                chip(creator.cards().get(creator.get().parts[s]!.id)!.name, s === slot, () => {
                  take(s)
                  panel!.show()
                }),
              ),
            ),
          ]
        : []
    },
  )
  const p = panel
  if (!worn().includes(slot)) slot = worn()[0] ?? 'top'
  take(slot)
  const guest: Guest = {
    show: () => p.show(),
    surprise: () => p.surprise(),
    undo: () => p.undo(),
    redo: () => p.redo(),
    get back() {
      return p.back
    },
    get ahead() {
      return p.ahead
    },
  }
  lodge(guest)
}
