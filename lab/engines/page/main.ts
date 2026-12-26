import { creator, lodge } from '../../people/creator/app'
import type { Engine } from '../base/engine'
import type { Thing } from '../base/thing'
import furniture from '../furniture/engine'
import toolbox from '../tools/engine'
import { clothTab } from './cloth'
import { Panel } from './panel'
import { Things } from './things'
import { $, chip, keep, kept } from './ui'

// The one page: a row of engines at the top; people and what is on them share one stage, all that stands by itself another.

type Tab = { id: string; title: string; open: () => void }
const tabs: Tab[] = [
  { id: 'people', title: 'דמויות', open: () => (people(), lodge(null)) },
  { id: 'cloth', title: 'בדים וצבעים', open: () => (people(), clothTab()) },
]

const people = () => {
  $('e-people').hidden = false
  $('e-things').hidden = true
}

// ── what stands by itself ──
let stage: Things | null = null
let live: Panel<Thing> | null = null
function thing(e: Engine<Thing>): Tab {
  let panel: Panel<Thing> | null = null
  let due = 0
  let wide = 0
  const make = (moving: boolean) => {
    cancelAnimationFrame(due)
    // (the newest wins: a finger moves faster than a town is made)
    due = requestAnimationFrame(() => {
      if (live !== panel || !panel || !stage) return
      try {
        const t = e.make(panel.now.values, panel.now.seed)
        const size = Math.hypot(...t.size)
        // (the camera stays while a slider moves, and goes back only for something of another size)
        stage.put(t, !stage.built || (!moving && Math.abs(Math.log(size / wide)) > 0.2))
        if (!moving) wide = size
        $('fail2').hidden = true
      } catch (x) {
        console.error(x)
        $('fail2').hidden = false
      }
    })
  }
  return {
    id: e.id,
    title: e.title,
    open() {
      $('e-people').hidden = true
      $('e-things').hidden = false
      stage ??= new Things($<HTMLCanvasElement>('world'))
      stage.clear()
      panel ??= new Panel(e, $('panel2'), (_, moving) => make(moving), tools, undefined, 7)
      live = panel
      $('name2').textContent = e.title
      panel.show()
      tools()
      make(false)
    },
  }
}
const tools = () => {
  $<HTMLButtonElement>('undo2').disabled = !live?.back
  $<HTMLButtonElement>('redo2').disabled = !live?.ahead
}
$('undo2').onclick = () => live?.undo()
$('redo2').onclick = () => live?.redo()
$('dice2').onclick = () => live?.surprise()
setInterval(() => {
  const b = stage?.built
  if (b && !$('e-things').hidden) $('numbers').textContent = `${b.tris.toLocaleString('he')} משולשים · ${b.draws} ציורים · ${stage!.fps} תמונות בשנייה`
}, 700)

for (const e of [furniture, toolbox]) tabs.push(thing(e))

// ── which one ──
let now = ''
function go(id: string) {
  const t = tabs.find((q) => q.id === id) ?? tabs[0]
  if (t.id === now) return
  now = t.id
  keep('engines:now', now)
  if (location.hash !== `#${now}`) history.replaceState(null, '', `#${now}`)
  $('engines').replaceChildren(...tabs.map((q) => chip(q.title, q.id === now, () => go(q.id))))
  $('engines').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  scrollTo({ top: 0 })
  t.open()
}
creator.toCloth = (s) => {
  go('cloth')
  clothTab(s)
}
addEventListener('hashchange', () => go(location.hash.slice(1)))
go(location.hash.slice(1) || kept<string>('engines:now') || 'people')
;(window as unknown as { engines: unknown }).engines = { go, panel: () => live, stage: () => stage, ids: tabs.map((t) => t.id) }
