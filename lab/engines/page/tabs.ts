import { sticker } from './sticker'
import { el } from './ui'

// The one way to go between parts: a menu in one piece, never buttons. Its sticker stands over each word, and the open one is
// of one paper with what it opens. It is the same wherever there are parts (`kind`): `top`, right under the picture, always at
// hand; `sub`, the parts of a part; `side`, the kinds beside a long list. What stands under a word comes from lab/emoji by itself.

export type Tab = readonly [id: string, label: string]
type Kind = 'top' | 'sub' | 'side'
export class Tabs {
  readonly root: HTMLElement
  private drawn = ''
  private go: (id: string) => void = () => {}
  constructor(
    readonly kind: Kind,
    name: string,
  ) {
    this.root = el('div', { className: `tabs ${kind}` })
    this.root.setAttribute('role', 'tablist')
    this.root.setAttribute('aria-label', name)
    if (kind === 'side') this.root.setAttribute('aria-orientation', 'vertical')
    this.root.onscroll = () => this.more()
    this.root.onkeydown = (e) => {
      const by = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[e.key]
      const l = this.all()
      if (!by || !l.length) return
      e.preventDefault()
      const to = l[(l.indexOf(document.activeElement as HTMLElement) + by + l.length) % l.length]
      to.click()
      this.all()
        .find((b) => b.dataset.option === to.dataset.option)
        ?.focus()
    }
  }
  private all = () => [...this.root.querySelectorAll<HTMLElement>('[role=tab]')]
  /** That there is more to a side than is seen (page.css lets it fade there). */
  private more() {
    const { scrollLeft, scrollWidth, clientWidth, dataset } = this.root
    const [far, whole] = [Math.abs(scrollLeft), scrollWidth - clientWidth]
    dataset.more = this.kind === 'side' || whole < 2 ? '' : `${far > 2 ? 'before ' : ''}${far < whole - 2 ? 'after' : ''}`.trim()
  }
  /** `list`: none, or one alone, is no menu. */
  put(list: readonly Tab[], now: string | undefined, go: (id: string) => void) {
    this.go = go
    this.root.hidden = list.length < 2
    const key = JSON.stringify(list)
    const fresh = key !== this.drawn
    if (fresh) {
      this.drawn = key
      this.root.replaceChildren(
        ...list.map(([id, label]) => {
          const b = el('button', { type: 'button', onclick: () => this.go(id) }, ...sticker(label), el('span', { textContent: label }))
          b.setAttribute('role', 'tab')
          b.dataset.option = id
          return b
        }),
      )
    }
    for (const b of this.all()) {
      const on = b.dataset.option === now
      const was = b.getAttribute('aria-selected') === 'true'
      b.setAttribute('aria-selected', String(on))
      b.tabIndex = on ? 0 : -1
      if (on && (fresh || !was)) this.near(b)
    }
  }
  /** The open one is seen, with a neighbour at its side. */
  private near(b: HTMLElement) {
    requestAnimationFrame(() => {
      const { root } = this
      if (!root.isConnected) return
      const [a, q] = [root.getBoundingClientRect(), b.getBoundingClientRect()]
      if (this.kind === 'side') root.scrollTop += q.top + q.height / 2 - a.top - a.height / 2
      else root.scrollLeft += q.left + q.width / 2 - a.left - a.width / 2
      this.more()
    })
  }
}
