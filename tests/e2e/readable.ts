import type { Page } from '@playwright/test'

// What can be read and pressed on a phone (update-v1/missions/07-interface.md, F5; DECISIONS.md 17): measured in the
// page, on what is on the screen now, inside the elements named. Each problem found is a `Finding` of one check:
//   tiny      text under 13 px (nothing a player sees is smaller)
//   words     words under 15 px; a chip's or a count's (`.tag`, `.count`, the dashboard's chips, a badge, a ribbon) may be
//             13 to 14 px
//   target    something to press whose real hit area (what `elementFromPoint` finds on a 44 px box round its middle,
//             48 px on a touch screen) is smaller
//   contrast  words on a solid surface under 4.5:1 (3:1 for large text: 24 px, or 18.7 px bold), opacity counted (a
//             disabled button's words are not held to it, as in WCAG; something only not open yet is)
//   outside   the panel not wholly inside the screen
//   goodpic   a good's picture outside a button that is not a GoodPic (it says where the good is made); one marked
//             `data-face` stands for something else, or is named by the words beside it: a machine's face, a chip's
//   loops     animations that never end, at rest, where more than one runs (the top asks for one thing at a time)
// and whether it fits (a narrow phone, a long name, the interface at its largest: `SMALLEST` in 39-panels):
//   covered   words that lie under another thing: at the start, the middle or the end of a line of them, what a finger
//             would find is something drawn that is neither theirs nor round them (a button over a chip)
//   cut       words that are not all there: ended by an ellipsis, or running out of a box that clips them
//   wrapped   a button whose words stand on two lines
//   wide      a thing in a sheet that reaches past the sheet's body sideways (its end is cut by the sheet's edge)
// Used by 39-panels; 22-xp's top, 07-phone and the first session's hints can measure with it too.

export type Check = 'tiny' | 'words' | 'target' | 'contrast' | 'outside' | 'goodpic' | 'loops' | 'covered' | 'cut' | 'wrapped' | 'wide'
export const CHECKS: Check[] = ['tiny', 'words', 'target', 'contrast', 'outside', 'goodpic', 'loops', 'covered', 'cut', 'wrapped', 'wide']

/** What can be read and pressed (update-v1/DECISIONS.md 17; WCAG 2.2's 1.4.3 and 2.5.5): the least text, the least
 *  words (a chip's or a count's may be under it), a target's hit area, on a touch screen, and the contrast of words,
 *  of large words (from `large` px, or `largeBold` px at a weight of 700). */
export const READABLE = { least: 13, words: 15, target: 44, touch: 48, contrast: 4.5, largeContrast: 3, large: 24, largeBold: 18.66 }

export interface Finding {
  check: Check
  /** what it is, in a few words: the element's tag and classes, and its text */
  what: string
  /** what was measured (a size, a ratio, a box) */
  got: string
}

export interface Measure {
  /** the elements to look inside (every one on the screen) */
  roots: string[]
  /** what must stand wholly on the screen (a panel's sheet: every one there is) */
  inside?: string
  /** count the animations that never end inside the roots (at rest: at most one) */
  loops?: boolean
  /** the goods' ids (src/farm/data.ts, PRODUCE): an <img> of one of them is a good's picture */
  goods?: string[]
  /** the part of a sheet its things must stay inside sideways (a panel's `.ps-body`) */
  body?: string
}

/** Measures what is on the screen now. */
export function readable(page: Page, m: Measure): Promise<Finding[]> {
  return page.evaluate(
    ({ m, r: R }) => {
      const out: { check: string; what: string; got: string }[] = []
      const onScreen = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s)).filter((e) => e.getClientRects().length > 0)
      const roots = m.roots.flatMap(onScreen)
      const name = (e: Element) => {
        const cls = typeof e.className === 'string' ? e.className.trim().split(/\s+/).slice(0, 3).join('.') : ''
        const text = (e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28)
        return `${e.tagName.toLowerCase()}${cls ? `.${cls}` : ''}${text ? ` "${text}"` : ''}`
      }
      const shown = (e: Element) => {
        const r = e.getBoundingClientRect()
        if (r.width < 2 || r.height < 2) return false
        for (let a: Element | null = e; a; a = a.parentElement) {
          const cs = getComputedStyle(a)
          if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05 || a.getAttribute('aria-hidden') === 'true') return false
        }
        return true
      }
      const all = [...new Set(roots.flatMap((r) => [r, ...Array.from(r.querySelectorAll<HTMLElement>('*'))]))]

      // ── colours: any CSS colour, read back through a canvas as sRGB (premultiplied: [r, g, b, a], 0..1) ──
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
      ctx.canvas.width = ctx.canvas.height = 1
      const rgba = (c: string): number[] => {
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = '#000'
        ctx.fillStyle = c
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
        const k = a / 255
        return [(r / 255) * k, (g / 255) * k, (b / 255) * k, k]
      }
      const over = (top: number[], under: number[]) => top.map((v, i) => v + under[i] * (1 - top[3]))
      /** The colour the screen shows at `e` (its own background and every one behind it, each group's opacity), with
       *  `ink` painted last inside `e`: null where it is not one solid colour (a picture or a gradient, or the scene). */
      const flat = (e: Element, ink?: number[]) => {
        let acc = ink ?? [0, 0, 0, 0]
        for (let a: Element | null = e; a; a = a.parentElement) {
          const cs = getComputedStyle(a)
          if (cs.backgroundImage !== 'none') return null
          acc = over(acc, rgba(cs.backgroundColor)).map((v) => v * Number(cs.opacity))
        }
        return acc[3] > 0.99 ? acc : null
      }
      const lum = (c: number[]) => {
        const [r, g, b] = c.slice(0, 3).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }

      // ── text: its size, and its contrast where it stands on one colour ──
      const CHIP = '.tag, .count, .chip, .farm-chip-item, .ribbon, .lock-tag, .item-pic, [class*="badge"], [class*="count"]'
      for (const e of all) {
        const text = Array.from(e.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent ?? '')
          .join('')
          .trim()
        if (!text || !shown(e)) continue
        const cs = getComputedStyle(e)
        const px = parseFloat(cs.fontSize)
        const words = /\p{L}{3,}/u.test(text)
        if (px < R.least - 0.05) out.push({ check: 'tiny', what: name(e), got: `${px} px` })
        else if (words && px < R.words - 0.05 && !e.closest(CHIP)) out.push({ check: 'words', what: name(e), got: `${px} px` })
        // (a word drawn with a line or a shadow round it stands on that, not on the surface; a button that cannot be
        // pressed is not held to it, as WCAG holds none: neither is measured)
        if (!words || cs.textShadow !== 'none' || parseFloat(cs.getPropertyValue('-webkit-text-stroke-width')) > 0 || e.closest(':disabled')) continue
        const bg = flat(e)
        const fg = flat(e, rgba(cs.color))
        if (!bg || !fg) continue
        const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a)
        const ratio = (hi + 0.05) / (lo + 0.05)
        const large = px >= R.large - 0.05 || (px >= R.largeBold - 0.05 && Number(cs.fontWeight) >= 700)
        if (ratio < (large ? R.largeContrast : R.contrast)) out.push({ check: 'contrast', what: name(e), got: `${ratio.toFixed(2)}:1` })
      }

      // ── targets: what a finger finds on a box of 44 px (48 on a touch screen) round each one's middle ──
      const size = matchMedia('(pointer: coarse)').matches ? R.touch : R.target
      const TARGET =
        'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"], [role="switch"], [role="slider"], [role="checkbox"], [role="radio"], [role="menuitem"]'
      for (const e of all) {
        if (!e.matches(TARGET) || !shown(e) || getComputedStyle(e).pointerEvents === 'none') continue
        const r = e.getBoundingClientRect()
        const x = r.left + r.width / 2
        const y = r.top + r.height / 2
        const hits = (px: number, py: number) => {
          if (px < 0 || py < 0 || px >= innerWidth || py >= innerHeight) return true
          const at = document.elementFromPoint(px, py)
          return !!at && (at === e || e.contains(at))
        }
        // (one hidden under something else, or scrolled out of its list, is not a target now)
        if (!hits(x, y)) continue
        // inside its own box it is the target (what overlaps it is another matter); beyond it, only what grows its hit area
        // (padding, an ::after) answers for it
        const reach = (px: number, py: number) => (px >= r.left && px <= r.right && py >= r.top && py <= r.bottom) || hits(px, py)
        const d = size / 2 - 1
        if (![reach(x - d, y), reach(x + d, y), reach(x, y - d), reach(x, y + d)].every(Boolean)) out.push({ check: 'target', what: name(e), got: `${Math.round(r.width)}×${Math.round(r.height)}` })
      }

      // ── the panel on the screen ──
      for (const p of m.inside ? onScreen(m.inside) : []) {
        const r = p.getBoundingClientRect()
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
          out.push({ check: 'outside', what: name(p), got: `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)} of ${innerWidth}×${innerHeight}` })
      }

      // ── a good's picture says where it is made (GoodPic), unless it is inside a button ──
      if (m.goods?.length) {
        const good = new RegExp(`/(${m.goods.join('|')})(-[\\w-]{8})?\\.webp$`)
        for (const e of all)
          if (e instanceof HTMLImageElement && good.test(new URL(e.src, location.href).pathname) && shown(e) && !e.closest('button, .good-pic, [data-face]'))
            out.push({ check: 'goodpic', what: name(e.parentElement ?? e), got: e.src.split('/').pop()! })
      }

      // ── does it fit: words under another thing, words cut, a button on two lines, a thing past its sheet ──
      const own = (e: Element) => Array.from(e.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim())
      const linesOf = (n: Node) => {
        const range = document.createRange()
        range.selectNodeContents(n)
        return Array.from(range.getClientRects()).filter((r) => r.width >= 4 && r.height >= 4)
      }
      const scrolls = (a: Element) => {
        const cs = getComputedStyle(a)
        return (/(auto|scroll)/.test(cs.overflowY) && a.scrollHeight > a.clientHeight + 1) || (/(auto|scroll)/.test(cs.overflowX) && a.scrollWidth > a.clientWidth + 1)
      }
      /** The part of the screen `e` may show in: every box round it that clips. `hard`: only what clips for good (a
       *  list that scrolls shows the rest when scrolled, and nothing past it is looked at). */
      const clipOf = (e: Element, hard = false) => {
        // (what is past the screen's own edge is the list's to scroll to: only a box that clips for good cuts)
        let c = hard ? { l: -1e6, t: -1e6, r: 1e6, b: 1e6 } : { l: 0, t: 0, r: innerWidth, b: innerHeight }
        for (let a = e.parentElement; a; a = a.parentElement) {
          const cs = getComputedStyle(a)
          if (hard && (/(auto|scroll)/.test(cs.overflowX) || /(auto|scroll)/.test(cs.overflowY))) break
          if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue
          const r = a.getBoundingClientRect()
          if (cs.overflowX !== 'visible') c = { ...c, l: Math.max(c.l, r.left), r: Math.min(c.r, r.right) }
          if (cs.overflowY !== 'visible') c = { ...c, t: Math.max(c.t, r.top), b: Math.min(c.b, r.bottom) }
        }
        return c
      }
      /** Whether something is drawn at `at` by the box found there, up to (not with) what it shares with `e`: a
       *  background, a border, a picture. An empty box laid over words hides none of them. */
      // a picture's box is not the picture: where the picture is see-through, what lies under it is read through it
      // (a tile's count stands in the empty corner of its good's picture). About 3 px of the screen round the point.
      const pixel = document.createElement('canvas')
      pixel.width = pixel.height = 1
      const seeThrough = (img: HTMLImageElement, x: number, y: number) => {
        try {
          const r = img.getBoundingClientRect()
          const [nw, nh] = [img.naturalWidth, img.naturalHeight]
          if (!nw || !nh || !r.width || !r.height) return false
          const contain = getComputedStyle(img).objectFit === 'contain'
          const [kx, ky] = contain ? [Math.min(r.width / nw, r.height / nh), Math.min(r.width / nw, r.height / nh)] : [r.width / nw, r.height / nh]
          const [sx, sy] = [(x - r.left - (r.width - nw * kx) / 2) / kx, (y - r.top - (r.height - nh * ky) / 2) / ky]
          const g = pixel.getContext('2d', { willReadFrequently: true })
          if (!g) return false
          g.clearRect(0, 0, 1, 1)
          g.drawImage(img, sx - 1.5 / kx, sy - 1.5 / ky, 3 / kx, 3 / ky, 0, 0, 1, 1)
          return g.getImageData(0, 0, 1, 1).data[3] < 26
        } catch {
          return false
        }
      }
      const drawn = (at: Element, e: Element, x: number, y: number) => {
        for (let a: Element | null = at; a && !a.contains(e); a = a.parentElement) {
          const r = a.getBoundingClientRect()
          // (a hit area grown round a button with ::after is found by a finger and draws nothing)
          if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue
          if (a instanceof HTMLImageElement && seeThrough(a, x, y)) continue
          const cs = getComputedStyle(a)
          if (/^(IMG|CANVAS|VIDEO|svg)$/.test(a.tagName) || cs.backgroundImage !== 'none' || rgba(cs.backgroundColor)[3] > 0.5 || parseFloat(cs.borderTopWidth) > 0) return true
        }
        return false
      }
      for (const e of all) {
        const texts = own(e)
        if (!texts.length || !shown(e)) continue
        const cs = getComputedStyle(e)
        // cut by its own box: an ellipsis, or lines that do not all fit
        if (cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1 && !scrolls(e)) out.push({ check: 'cut', what: name(e), got: `${e.scrollWidth} px of words in ${e.clientWidth}` })
        // (a line as tall as its letters runs a pixel or two over its box: cut is a line that is not there)
        else if (cs.overflowY !== 'visible' && e.scrollHeight > e.clientHeight + parseFloat(cs.fontSize) / 2 && !scrolls(e))
          out.push({ check: 'cut', what: name(e), got: `${e.scrollHeight} px of lines in ${e.clientHeight}` })
        const see = clipOf(e)
        const hard = clipOf(e, true)
        // (words under a bar that stays while their list scrolls are found by scrolling: only what shares their list covers them)
        let list: Element | null = null
        for (let a = e.parentElement; a && !list; a = a.parentElement) if (scrolls(a)) list = a
        let under: Element | null = null
        let out_ = ''
        // (what takes no touch is not found by a finger at all: what lies over it cannot be asked this way)
        const asked = cs.pointerEvents !== 'none'
        // (up and down a line's box is its font's, taller than its letters: a quarter of the size over a box that clips
        // is no letter cut — the computer's "· Oven", a pixel and a half past its one-line name's box)
        const tall = Math.max(1.5, parseFloat(cs.fontSize) / 4)
        for (const r of texts.flatMap(linesOf)) {
          if (r.right > hard.r + 1.5 || r.left < hard.l - 1.5 || r.bottom > hard.b + tall || r.top < hard.t - tall)
            out_ = `words ${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}, their box ends at ${Math.round(hard.r)},${Math.round(hard.b)}`
          const y = r.top + r.height / 2
          for (const x of [r.left + 3, r.left + r.width / 2, r.right - 3]) {
            if (!asked || x < see.l || x > see.r || y < see.t || y > see.b) continue
            const at = document.elementFromPoint(x, y)
            if (!at || at === e || e.contains(at) || at.contains(e) || (list && !list.contains(at))) continue
            // a card opened over the sheet (it says so, or it is a dialog or a popover of its own) covers by design, and
            // so does a drawing laid over words (an empty <i>, a thing no reader is told of: a bar's stripes)
            const layer = at.closest('[data-over-sheet], [role="dialog"], [data-radix-popper-content-wrapper]')
            if ((layer && !layer.contains(e)) || at.closest('[aria-hidden="true"]') || (at.tagName === 'I' && !at.textContent?.trim())) continue
            if (drawn(at, e, x, y)) under = at
          }
        }
        if (out_) out.push({ check: 'cut', what: name(e), got: out_ })
        if (under) out.push({ check: 'covered', what: name(e), got: `under ${name(under)}` })
      }
      for (const e of all) {
        if (!e.matches('button, .btn, .primary') || !shown(e)) continue
        const box = e.getBoundingClientRect()
        const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
        const mids: number[] = []
        let past = false
        for (let n = walker.nextNode(); n; n = walker.nextNode())
          if ((n.textContent ?? '').trim() && n.parentElement && shown(n.parentElement)) {
            // (how many, on a picture's lower corner, stands a little out of it by design: src/ui/ItemPic.tsx)
            const out_ = n.parentElement.closest('.item-pic .qty') ? parseFloat(getComputedStyle(document.documentElement).fontSize) / 2 : 1.5
            for (const r of linesOf(n)) {
              mids.push(r.top + r.height / 2)
              if (r.left < box.left - out_ || r.right > box.right + out_) past = true
            }
          }
        // its words reach past its own edge (they stand on the scene, or under the next button)
        if (past) out.push({ check: 'cut', what: name(e), got: `words past their button, ${Math.round(box.width)} px wide` })
        // (a count or a coin beside the words sits a little higher or lower on the same line; a button made of two
        // lines says so: data-two-lines)
        if (e.matches('.btn, .primary') && !e.matches('[data-two-lines]') && mids.length && Math.max(...mids) - Math.min(...mids) > parseFloat(getComputedStyle(e).fontSize) * 0.75)
          out.push({ check: 'wrapped', what: name(e), got: `${Math.round(box.width)}×${Math.round(box.height)}` })
      }
      for (const body of m.body ? onScreen(m.body) : []) {
        const b = body.getBoundingClientRect()
        const past = (e: Element) => {
          const r = e.getBoundingClientRect()
          return r.right > b.right + 1.5 || r.left < b.left - 1.5
        }
        for (const e of Array.from(body.querySelectorAll<HTMLElement>('*'))) {
          // the outermost thing past the edge says it for what is inside it; what a row of its own scrolls sideways is not cut
          // (nor is a shelf that scrolls sideways itself, laid to the sheet's very edges)
          if (!past(e) || !shown(e) || (e.parentElement !== body && past(e.parentElement!)) || getComputedStyle(e).pointerEvents === 'none' || /(auto|scroll)/.test(getComputedStyle(e).overflowX))
            continue
          let rowScrolls = false
          for (let a = e.parentElement; a && a !== body; a = a.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX)) rowScrolls = true
          const r = e.getBoundingClientRect()
          if (!rowScrolls) out.push({ check: 'wide', what: name(e), got: `${Math.round(r.left)} to ${Math.round(r.right)}, the sheet's body ${Math.round(b.left)} to ${Math.round(b.right)}` })
        }
      }

      // ── the loops that run at rest ──
      if (m.loops) {
        const loops = document.getAnimations().filter((a) => {
          const t = (a.effect as KeyframeEffect | null)?.target
          return a.playState === 'running' && a.effect?.getComputedTiming().iterations === Infinity && !!t && roots.some((r) => r.contains(t))
        })
        // (each one a finding, so a third is seen where two were)
        if (loops.length > 1) for (const a of loops) out.push({ check: 'loops', what: (a as CSSAnimation).animationName ?? name((a.effect as KeyframeEffect).target!), got: `one of ${loops.length}` })
      }
      return out
    },
    { m, r: READABLE },
  ) as Promise<Finding[]>
}

/** How many findings of each check. */
export const counts = (f: Finding[]) => Object.fromEntries(CHECKS.map((c) => [c, f.filter((x) => x.check === c).length])) as Record<Check, number>
