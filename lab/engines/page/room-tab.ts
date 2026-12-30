import type { AreaTag, AreaTagId } from '../../../src/life/areas'
import { ALL } from '../life/events'
import type { Act } from '../motion/act'
import { actList, drawRound } from './doing-tab'
import { many } from './doing'
import { actsIn, fill, hereOf, roomsWith, tagsOf, WORDS, type Here } from './room-tags'
import { el, h, row } from './ui'

// Over the room's panel: what the room is for (its # words), a row of # to choose rooms by, and what is done in such a
// place: the behaviour tab's own list of acts, each with the piece it needs in its circle; a press plays it there.

/** A word as a chip in its colour: `#סלון`. With `go` it is pressed; `on`: it is the one chosen. */
function word(t: AreaTag, go?: () => void, on = false): HTMLElement {
  const b = el(go ? 'button' : 'span', { className: 'hash', textContent: `#${t.label}`, title: t.means })
  b.style.setProperty('--c', fill(t.colour))
  if (go) Object.assign(b, { type: 'button', onclick: go }).setAttribute('aria-pressed', String(on))
  return b
}
export class RoomWords {
  /** the # that only rooms with it are offered by; none: all of them */
  only: AreaTagId | null = null
  /** the room that is shown: what stands in it, and what is done at its pieces */
  private here: Here = { kinds: new Set(), words: new Set() }
  private readonly acts = el('div', { className: 'in-place' })
  constructor(
    /** which room is shown now */
    private readonly room: () => unknown,
    /** another # was chosen: `throwIt` when the room that is shown has not got it, so the dice bring one that has */
    private readonly chose: (throwIt: boolean) => void,
    /** an act of the list was pressed */
    private readonly play: (a: Act) => void,
  ) {}
  /** The room was made: its pieces where they stand. */
  made(room: unknown, L: Parameters<typeof hereOf>[1]) {
    this.here = hereOf(room, L)
    this.fill()
  }
  private fill() {
    const mine = tagsOf(this.room())
    const tags = this.only && mine.some((t) => t.id === this.only) ? mine.filter((t) => t.id === this.only) : mine
    const acts = actsIn(tags.map((t) => t.id), ALL.offers, this.here) // prettier-ignore
    const list = actList(acts, this.play)
    this.acts.replaceChildren(el('div', { className: 'over' }, el('h2', { textContent: 'מה עושים במקום כזה' }), ...tags.map((t) => word(t)), el('span', { textContent: many(acts.length) })), list)
    // (the round pictures are drawn one a frame while the list is on the page)
    const pump = () => void (list.isConnected && (drawRound(), requestAnimationFrame(pump)))
    requestAnimationFrame(pump)
  }
  /** What stands over the panel. */
  head(): Node[] {
    const press = (id: AreaTagId) => {
      this.only = this.only === id ? null : id
      this.chose(!!this.only && !roomsWith(this.only).includes(this.room() as never))
    }
    const line = el('div', { className: 'row line' })
    line.append(...WORDS.map((t) => word(t, () => press(t.id as AreaTagId), this.only === t.id)))
    this.fill()
    return [row(el('b', { textContent: 'החדר הזה:' }), ...tagsOf(this.room()).map((t) => word(t))), h('רק חדרים עם'), line, this.acts]
  }
}
