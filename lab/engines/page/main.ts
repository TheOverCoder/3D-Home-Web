import { creator, lodge } from '../../people/creator/app'
import { surprise, type Engine } from '../base/engine'
import type { Thing } from '../base/thing'
import * as THREE from 'three'
import type { BufferGeometry } from 'three'
import buildings from '../buildings/engine'
import { lines } from '../buildings/line'
import { yard } from '../buildings/yard'
import furniture from '../furniture/engine'
import { clothsOf } from '../furniture/cloths'
import { furnish, room } from '../furniture/room'
import nature from '../nature/engine'
import { land } from '../nature/land'
import { KINDS, kindOf } from '../nature/rows'
import { SLOW } from '../checks/cost/check'
import { cardsIn } from '../checks/lived'
import { sheetIn, someone } from '../life/who'
import { ACTS } from '../motion/acts'
import place, { raise, type Place } from '../place/engine'
import { PlaceStage } from '../place/stage'
import toolbox from '../tools/engine'
import { clothMesh } from '../cloth/thing'
import { clothTab } from './cloth'
import { clothesTab, motionTab } from './guests'
import { ChecksTab } from './checks-tab'
import { askFor, askWho, doingTab, leaveDoing } from './doing-tab'
import { Forty } from './forty-tab'
import { Life } from './life'
import { wear } from '../base/wear'
import { Panel } from './panel'
import { Restore } from './restore'
import { RoomWords } from './room-tab'
import { offered } from './room-tags'
import { Things } from './things'
import { $, chip, h, keep, kept, row } from './ui'

// The one page: a row of engines at the top; people and what is on them share one stage, all that stands by itself another.

type Tab = { id: string; title: string; open: () => void; leave?: () => void }
const tabs: Tab[] = [
  { id: 'people', title: 'דמויות', open: () => (people(), lodge(null)) },
  { id: 'clothes', title: 'בגדים', open: () => (people(), dressed('clothes', clothesTab)) },
  { id: 'cloth', title: 'בדים וצבעים', open: () => (people(), dressed('cloth', clothTab)) },
  { id: 'motion', title: 'תנועה', open: () => (people(), motionTab()) },
  { id: 'doing', title: 'התנהגות', open: () => (people(), doingTab()), leave: leaveDoing },
]

const people = () => {
  $('e-people').hidden = false
  $('e-things').hidden = true
}

/** A tab that changes what they wear: opened with the page, it waits for the clothes to be here. */
const dressed = (id: string, open: () => void) => (creator.cards().size ? open() : void creator.ready().then(() => now === id && open()))

// ── what stands by itself ──
let stage: Things | null = null
let live: Panel<unknown> | null = null
/** `from`: from which side it is looked at (a room has walls on two sides) */
function thing(e: Engine<Thing>, from: number | null = null): Tab {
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
        // (near, a room's rugs are woven)
        if (e === rooms && woven) stage.lay(clothMesh(woven))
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
      settle()
      stage.from = from
      panel ??= new Panel(e, $('panel2'), (_, moving) => make(moving), tools, undefined, e === plants ? 24 : 7, e === rooms ? () => words.head() : undefined)
      live = panel
      $('name2').textContent = e.title
      panel.show()
      tools()
      make(false)
    },
  }
}
// ── a whole place ──
let standing: PlaceStage | null = null
/** the stage empty and its light the usual one */
function settle() {
  fix?.take(null)
  $('e-things').classList.remove('place')
  standing?.drop()
  standing = null
  $('stage2').style.removeProperty('--sky')
  stage!.framed = () => stage!.frame()
  stage!.clear()
}
/** the place that stands, put right step by step (page/restore.ts) */
let fix: Restore | null = null
const breath = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()))
let placing = 0
/** how a place is kept: its name, then its two numbers (years, neglect) */
const KEPT: readonly [string, number, number][] = [
  ['חדש', 0, 0],
  ['ישן', 1, 0],
  ['מוזנח', 0.2, 0.8],
  ['נטוש', 1, 1],
  ['שופץ', 1, 0],
]
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const placeTab = (): Tab => {
  let panel: Panel<Place> | null = null
  let state = ''
  /** what a place that is shown as it was left does next: it is put right, deed by deed */
  let then: (() => void) | null = null
  const again = () => panel?.show()
  const keptAs = (name: string, years: number, neglect: number) => {
    const p = panel!
    const set = (y: number, n: number) => {
      p.change({ values: { ...p.now.values, years: y, neglect: n } })
      p.show()
    }
    state = name
    then = null
    if (name !== 'שופץ') return set(years, neglect)
    // put right again: it is seen as it was left (as it stands, if it was left enough), then every deed is played
    const play = () => void fix?.play().then(again)
    if (((p.now.values.neglect as number) || 0) >= 0.5 && fix?.holds && !fix.restored) return play()
    then = play
    set(1, 1)
  }
  const keeping = () => {
    const { years = 0, neglect = 0 } = panel!.now.values
    const now = KEPT.filter(([name, y, n]) => y === years && n === neglect && name !== 'שופץ')
    // (put right is what was done here, not a number: the place's own stay as it was left)
    const on = then || fix?.restored ? 'שופץ' : (now.find(([name]) => name === state) ?? now[0])?.[0]
    return [h('איך הוא שמור'), row(...KEPT.map((k) => chip(k[0], k[0] === on, () => keptAs(...k)))), ...(fix?.panel() ?? [])]
  }
  const make = async () => {
    const n = ++placing
    const mine = () => n === placing && live === panel
    // (a finger may still move)
    await new Promise((ok) => setTimeout(ok, 120))
    if (!mine() || !panel) return
    const next = then
    then = null
    fix?.take(null)
    const { values, seed } = panel.now
    $('sewing2').hidden = false
    try {
      // a few things a frame, so that the page goes on
      const g = raise(values, seed)
      let plan: Place | null = null
      while (!plan) {
        const t0 = performance.now()
        while (performance.now() - t0 < 14) {
          const q = g.next()
          if (q.done) {
            plan = q.value
            break
          }
        }
        await breath()
        if (!mine()) return
      }
      const s = stage!
      const old = standing
      old?.drop()
      s.scene.getObjectByName('floor')!.visible = false
      const now = (standing = new PlaceStage(plan, { scene: s.scene, cam: s.cam, sun: s.sun, hemi: s.hemi }, seed))
      $('stage2').style.setProperty('--sky', now.sky()[0])
      s.orbit.enablePan = true
      s.framed = () => {
        const q = plan!.ground
        if (q) s.look(new THREE.Vector3(q.mid[0], 1, q.mid[1]), new THREE.Vector3(q.r * 0.96, 3, q.r * 0.96), 0.16, 0.4)
        else s.look(new THREE.Vector3(0, 1.1, 0), new THREE.Vector3(3.6, 2.6, 3.2), -0.42, 0.42)
        now.light()
      }
      s.framed()
      s.step = (t, dt) => {
        now.step(t, dt, calm.matches)
        fix?.tick(dt)
      }
      $('fail2').hidden = true
      fix?.take(now)
      const store = await creator.ready()
      await now.people(store, breath)
      if (next && mine()) {
        $('sewing2').hidden = true
        // (a look at it as it was left, first)
        await new Promise((ok) => setTimeout(ok, 900))
        if (mine()) next()
      }
    } catch (x) {
      console.error(x)
      if (mine()) $('fail2').hidden = false
    }
    if (mine()) $('sewing2').hidden = true
  }
  return {
    id: 'place',
    title: place.title,
    open() {
      $('e-people').hidden = true
      $('e-things').hidden = false
      stage ??= new Things($<HTMLCanvasElement>('world'))
      settle()
      $('e-things').classList.add('place')
      fix ??= new Restore(stage, $('stage2'), tools, again)
      panel ??= new Panel(place, $('panel2'), (_, moving) => void (moving || make()), tools, undefined, 3, keeping)
      live = panel
      $('name2').textContent = place.title
      panel.show()
      tools()
      void make()
    },
  }
}
// ── five neighbours who live a day ──
let life: Life | null = null
const makeLife = () =>
  (life ??= new Life(
    (s) => (standing = s),
    (on) => ($('sewing2').hidden = !on),
  ))
const lifeTab: Tab = {
  id: 'life',
  title: 'עולם חי',
  open() {
    $('e-people').hidden = true
    $('e-things').hidden = false
    stage ??= new Things($<HTMLCanvasElement>('world'))
    settle()
    live = null
    $('name2').textContent = lifeTab.title
    makeLife().enter(stage)
  },
  leave() {
    life?.leave()
    settle()
  },
}
// (what was done to the place that stands is taken back first, deed by deed; then what the panel changed)
const tools = () => {
  $<HTMLButtonElement>('undo2').disabled = !!fix?.working || !(fix?.back || live?.back)
  $<HTMLButtonElement>('redo2').disabled = !!fix?.working || !(fix?.ahead || live?.ahead)
}
// (while a deed is under way there is nothing to take back yet)
$('undo2').onclick = () => (fix?.working ? undefined : fix?.back ? void fix.undo().then(() => live?.show()) : live?.undo())
$('redo2').onclick = () => (fix?.working ? undefined : fix?.ahead ? void fix.redo().then(() => live?.show()) : live?.redo())
$('dice2').onclick = () => live?.surprise()
setInterval(() => {
  const b = stage?.built
  if ($('e-things').hidden || !stage) return
  const [tris, draws] = standing ? [stage.r.info.render.triangles, stage.r.info.render.calls] : [b?.tris ?? 0, b?.draws ?? 0]
  $('numbers').textContent = tris ? `${tris.toLocaleString('he')} משולשים · ${draws} ציורים · ${stage.fps} תמונות בשנייה` : ''
}, 700)

// ── what may be looked at by whoever wants to know that all is well ──
const checks = new ChecksTab(
  $('checks'),
  (s) => {
    if (s.tab === 'life') {
      makeLife().visit = s
      go('life')
    } else if (s.tab === 'doing') {
      const a = ACTS.get(s.act)
      if (a) askFor(a)
      go('doing')
    } else if (s.tab === 'thing') {
      go(s.id)
      if (live) live.change(surprise(live.e, s.seed))
      live?.show()
    } else {
      void creator.ready().then(() => creator.meet(someone(cardsIn(creator.cards()), s.seed)))
      go('people')
    }
  },
  (on) => $('engines').classList.toggle('found', on),
  new Forty(
    (w, bar) => {
      askWho(w, bar)
      go('doing')
    },
    () => go('checks'),
  ),
)
/** What is on the screen now, for the checks that are always on: how fast it is drawn, a place's days, or a person. */
let slow = 0
setInterval(() => {
  if (document.hidden) return
  // (four times one after another: a thing that is only being made is slow for a moment)
  const drawn = !$('e-things').hidden && stage?.fps ? stage : null
  slow = drawn && drawn.fps < SLOW ? slow + 1 : 0
  if (drawn && slow > 3) {
    const [what, { triangles: tris, calls: draws }] = [tabs.find((t) => t.id === now)!.title, drawn.r.info.render]
    const l = now === 'life' && life?.lived()
    checks.look(`slow ${now}`, function* () {
      return { ...(l ? yield* l.now() : {}), screen: { what, tris, draws, fps: drawn.fps, slow: true } }
    })
    return
  }
  const l = now === 'life' && life?.lived()
  if (l) return checks.look(l.key, l.now)
  const w = now === 'people' && creator.get()
  if (!w || !creator.cards().size) return
  checks.look(JSON.stringify([w.figure, w.parts, w.who]), function* () {
    yield
    const s = sheetIn(w)
    return { person: { seed: s.seed, w, s }, show: () => ({ tab: 'people', seed: s.seed }) }
  })
}, 3000)
const checksTab: Tab = {
  id: 'checks',
  title: 'בדיקות',
  open() {
    $('e-people').hidden = $('e-things').hidden = true
    $('e-checks').hidden = false
    checks.open()
  },
  leave() {
    $('e-checks').hidden = true
    checks.leave()
  },
}
tabs.unshift(lifeTab, checksTab, placeTab())
let woven: BufferGeometry | null = null
/** what the room is for: its # words, the row of them that chooses rooms, and what is done there (room-tab.ts) */
const words: RoomWords = new RoomWords(
  () => live?.now.values.room,
  (throwIt) => (throwIt ? live?.surprise() : live?.show()),
  (a) => {
    askFor(a)
    go('doing')
  },
)
const rooms: Engine<Thing> = {
  ...room,
  // (with a # chosen, only its rooms are offered to the hand and thrown by the dice)
  get rows() {
    return offered(room.rows, room.styles, words.only).rows
  },
  get styles() {
    return offered(room.rows, room.styles, words.only).styles
  },
  make(v, seed) {
    const r = furnish(v, seed)
    woven = clothsOf(r, seed)
    words.made(v.room, r.L)
    return r.b.done(6, false)
  },
}
const plants: Engine<Thing> = { ...nature, sort: (s) => KINDS.find(([id]) => id === kindOf(s))![1] }
for (const e of [buildings, yard, lines, plants, land, rooms, furniture, toolbox]) tabs.push(thing(e, e === rooms ? -0.42 : null))

// ── which one ──
let now = ''
function go(id: string) {
  const t = tabs.find((q) => q.id === id) ?? tabs.find((q) => q.id === 'people')!
  if (t.id === now) return
  tabs.find((q) => q.id === now)?.leave?.()
  now = t.id
  placing++
  $('sewing2').hidden = true
  keep('engines:now', now)
  if (location.hash.slice(1).split('/')[0] !== now) history.replaceState(null, '', `#${now}`)
  $('engines').replaceChildren(
    ...tabs.map((q) =>
      Object.assign(
        chip(q.title, q.id === now, () => go(q.id)),
        { id: `tab-${q.id}` },
      ),
    ),
  )
  $('engines').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  scrollTo({ top: 0 })
  t.open()
}
creator.toClothes = (s) => {
  go('clothes')
  clothesTab(s)
}
creator.toMotion = () => go('motion')
creator.toCloth = (s) => {
  go('cloth')
  clothTab(s)
}
// (what follows a / is the tab's own: checks/places?places=4)
const asked = () => location.hash.slice(1).split('/')[0]
addEventListener('hashchange', () => (now === asked() && now === 'checks' ? checks.open() : go(asked())))
go(asked() || kept<string>('engines:now') || 'people')
;(window as unknown as { engines: unknown }).engines = {
  go,
  panel: () => live,
  stage: () => stage,
  ids: tabs.map((t) => t.id),
  place: () => standing,
  life: () => life,
  checks: () => checks,
  fix: () => fix,
  wear,
}
