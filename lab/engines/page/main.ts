import { creator, lodge } from '../../people/creator/app'
import { settled, surprise, type AnyEngine, type Engine, type Recipe } from '../base/engine'
import { fitAll } from '../base/rows'
import { moveAt } from '../../../src/life/read'
import { CHECKS } from '../checks'
import cloth from '../cloth/engine'
import clothes from '../clothes/engine'
import motion from '../motion/engine'
import { needsOf } from '../motion/needs'
import type { Layout } from '../furniture/layout'
import type { Thing } from '../base/thing'
import * as THREE from 'three'
import type { BufferGeometry } from 'three'
import furniture from '../furniture/engine'
import { clothsOf } from '../furniture/cloths'
import { furnish, room } from '../furniture/room'
import { SLOW } from '../checks/cost/check'
import { cardsIn } from '../checks/lived'
import { sheetIn, someone } from '../life/who'
import { ACTS } from '../motion/acts'
import place, { raise, type Place } from '../place/engine'
import { PlaceStage } from '../place/stage'
import { clothMesh } from '../cloth/thing'
import { clothPanel, clothTab, leaveCloth } from './cloth'
import { cloud } from './cloud'
import { lastTouched } from './board'
import { choice, said, type Field } from './field'
import { board as emojiBoard, emojiNow, layEmoji, openSettings } from './emoji'
import { drawHead, type Goal } from './jump'
import { lawsNow, openLaws } from './laws'
import { lookAgain } from './reset'
import { arranging, onPrefs, setArranging } from './prefs'
import { ENGINES } from './scanned'
import { clothesPanel, clothesTab, motionPanel, motionTab } from './guests'
import { ChecksTab } from './checks-tab'
import { askFor, askWho, doingBoard, doingTab, leaveDoing } from './doing-tab'
import { Forty } from './forty-tab'
import type { Show } from '../checks/shape'
import { Life } from './life'
import { wear } from '../base/wear'
import { Panel } from './panel'
import { Physics } from './physics-tab'
import { Restore } from './restore'
import { RoomWords } from './room-tab'
import { actRow, Book, choiceOf, OF, recipeOf, type Subject } from './info'
import { InfoCard } from './info-card'
import { leaveSim, simBoard, simState, simTab, simulate } from './sim-tab'
import { offered } from './room-tags'
import { through } from '../../people/creator/held'
import { Tabs } from './tabs'
import { Things } from './things'
import { $, keep, kept } from './ui'

// The one page: a row of engines at the top; people and what is on them share one stage, all that stands by itself another.

type Tab = Goal & { open: () => void; leave?: () => void }
const [PEOPLE, WORLD, THINGS] = ['אנשים', 'עולם', 'דברים']
/** the tabs that are more than an engine's rows; every other engine there is has one by itself (below) */
const tabs: Tab[] = [
  { id: 'people', title: 'דמויות', group: PEOPLE, board: () => creator.board, open: () => (people(), lodge(null)) },
  { id: 'clothes', title: 'בגדים', group: PEOPLE, board: () => clothesPanel().board, open: () => (people(), dressed('clothes', clothesTab)) },
  { id: 'cloth', title: 'בדים וצבעים', group: PEOPLE, board: () => clothPanel().board, open: () => (people(), dressed('cloth', clothTab)), leave: leaveCloth },
  { id: 'motion', title: 'תנועה', group: PEOPLE, board: () => motionPanel().board, open: () => (people(), motionTab()) },
  { id: 'doing', title: 'התנהגות', group: PEOPLE, board: doingBoard, open: () => (people(), doingTab()), leave: leaveDoing },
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
/** what the dice throw first, where another number shows it better */
const FIRST: Record<string, number> = { nature: 24 }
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
  const panelOf = () =>
    (panel ??= new Panel(e, $('panel2'), (_, moving) => make(moving), tools, FIRST[e.id] ?? 7, e === rooms ? { head: () => words.head(), parts: { 'מה עושים כאן': words.foot } } : {}))
  return {
    id: e.id,
    title: e.title,
    group: THINGS,
    board: () => panelOf().board,
    open() {
      $('e-people').hidden = true
      $('e-things').hidden = false
      stage ??= things()
      settle()
      stage.from = from
      const panel = (live = panelOf())
      $('name2').textContent = e.title
      panel.show()
      tools()
      make(false)
    },
  }
}
/** The stage of things, and its press that takes the camera back to the usual look: there only once a hand moved it. */
function things() {
  const s = new Things($<HTMLCanvasElement>('world'))
  s.held.tell = (on) => ($('eye2').hidden = !on)
  $('eye2').onclick = () => s.held.usual()
  through($('stage2'), s.canvas)
  return s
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
    return [
      choice(
        'איך הוא שמור',
        on,
        KEPT.map(([name]) => [name, name] as const),
        (id) => keptAs(...KEPT.find(([name]) => name === id)!),
        { id: '^kept' },
      ),
      ...(fix?.panel() ?? []),
    ]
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
  const panelOf = () => (panel ??= new Panel(place, $('panel2'), (_, moving) => void (moving || make()), tools, 3, { parts: { שיפוץ: keeping } }))
  return {
    id: 'place',
    title: place.title,
    group: WORLD,
    board: () => panelOf().board,
    open() {
      $('e-people').hidden = true
      $('e-things').hidden = false
      stage ??= things()
      settle()
      $('e-things').classList.add('place')
      fix ??= new Restore(stage, $('stage2'), tools, again)
      const panel = (live = panelOf())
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
  group: WORLD,
  board: () => makeLife().board,
  open() {
    $('e-people').hidden = true
    $('e-things').hidden = false
    stage ??= things()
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
// ── the laws of physics, each with a switch ──
let physics: Physics | null = null
const physicsOf = () =>
  (physics ??= new Physics(
    () => creator.ready(),
    (on) => ($('sewing2').hidden = !on),
  ))
const physicsTab: Tab = {
  id: 'physics',
  title: 'חוקי פיזיקה',
  group: WORLD,
  board: () => physicsOf().board,
  open() {
    $('e-people').hidden = true
    $('e-things').hidden = false
    stage ??= things()
    settle()
    live = null
    $('name2').textContent = physicsTab.title
    physicsOf().enter(stage, location.hash.split('/')[1])
  },
  leave() {
    physics?.leave()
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
/** Opens what a find or a report speaks of, in its own tab. */
const showIt = (s: Show) => {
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
}
const checks = new ChecksTab(
  $('checks'),
  showIt,
  (on) => $('where').classList.toggle('found', on),
  new Forty(
    (w, bar) => {
      askWho(w, bar)
      go('doing')
    },
    () => go('checks'),
  ),
  () => go('sim'),
)
// ── the "i": all that is known of what is on the screen, out of the rows themselves (info.ts) ──
/** the room that stands: its pieces where they are */
let inRoom: Layout | null = null
const count = <T>(l: readonly T[], of: (q: T) => string) => l.reduce<Record<string, number>>((n, q) => ({ ...n, [of(q)]: (n[of(q)] ?? 0) + 1 }), {})
function seen(): Subject[] {
  const out: Subject[] = []
  const engines = () => made.concat(place as AnyEngine)
  const recipe = (r: Recipe) => {
    const e = engines().find((q) => q.id === r.engine)
    return e ? recipeOf(e, r) : r
  }
  if (now === 'life' && life?.world && life.state) {
    const w = life.world
    for (const p of [...w.people].sort((a, b) => Number(b.id === life!.followed) - Number(a.id === life!.followed))) {
      const l = life.state.lists[p.id]
      const m = l[moveAt(l, life.t)]
      out.push({
        title: p.name,
        id: p.id,
        body: { does: m, ...p },
        rows: ([[OF.act, m.act], [OF.offer, m.offer], [OF.scene, m.scene], [OF.life, p.life], ...p.traits.map((q) => [OF.trait, q])] as [string, string | undefined][]).filter(
          (q): q is [string, string] => !!q[1],
        ),
      })
    }
    out.push({ title: `מקום ${life.n}`, body: { seed: life.n, spots: count(w.sites, (q) => q.sort), things: count(w.sites, (q) => q.thing), people: w.people.length, solids: w.boxes.length } })
  }
  if (now === 'sim') {
    const { report, days, one } = simState()
    if (one) {
      out.push({ title: one.t.act.label, id: one.t.act.id, body: { ...actRow(one.t.act), needs: needsOf(one.t.act) }, rows: [[OF.act, one.t.act.id]] })
      if (one.judged) out.push({ title: 'מה נמדד', body: one.judged.measures })
      out.push({ title: one.t.who.name, body: one.t.who.w })
    }
    if (report) out.push({ title: 'הסימולציה האחרונה', body: report.s, rows: report.s.acts.map((q) => [OF.act, q] as const) })
    if (days) out.push({ title: `הימים במקום ${days.q.n}`, body: { people: days.q.world.people }, rows: days.asked.map((q) => [OF.act, q] as const) })
  }
  // (where a hand was last, first: that is what is asked about)
  const on = lastTouched()
  const f = on?.tab === now && now !== 'physics' ? on.field() : undefined
  if (f && f.kind !== 'act') out.unshift({ title: f.label || on!.id, body: fieldSays(f) })
  if (now === 'settings') return [...out, ...emojiNow()]
  if (now === 'laws') return [...out, ...lawsNow()]
  if (now === 'physics' && physics) {
    out.push(...physics.subjects(on?.tab === now ? on : null))
  }
  if (now === 'checks') out.push(...CHECKS.map((c) => ({ title: c.title, id: c.id, body: c })))
  if (now === 'place' && live) {
    const items = standing?.plan.items ?? []
    out.push({ title: place.title, body: recipe(live.now) })
    if (standing)
      out.push({ title: `מה עומד שם (${items.length})`, body: items.map((q) => ({ what: q.what, recipe: recipe(q.recipe), size: q.thing.size, spots: q.spots.length, marks: q.thing.marks })) })
    if (standing) out.push({ title: 'האנשים שם', body: standing.plan.people })
  } else if (!$('e-things').hidden && live) {
    const t = stage?.thing
    out.push({ title: live.e.title, id: live.now.style, body: recipe(live.now) })
    if (live.e === rooms && inRoom)
      out.push({ title: `מה עומד בחדר (${inRoom.items.length})`, body: inRoom.items, rows: furniture.rows.flatMap((r) => inRoom!.items.map((q) => [choiceOf(furniture, r.label), q.kind] as const)) })
    if (t)
      out.push({
        title: 'המודל',
        body: { size: t.size, tris: stage!.built?.tris, draws: stage!.built?.draws, parts: count(Object.keys(t.parts), (k) => k.replace(/[\s\d]+$/, '')), marks: t.marks, solids: t.solids },
      })
  }
  if (!$('e-people').hidden && now !== 'sim') {
    const me = creator.get()
    const { how, person: p } = creator.stage
    const doing = ACTS.get(how.act as string)
    if (doing) out.push({ title: doing.label, id: doing.id, body: { ...actRow(doing), needs: needsOf(doing) }, rows: [[OF.act, doing.id], ...(doing.tags ?? []).map((q) => [OF.tag, q] as const)] })
    out.push({ title: me.name || 'הדמות', body: me, rows: Object.values(me.parts).map((q) => [OF.part, q.id] as const) })
    out.push({ title: 'מה יוצא מהמספר שלה', body: sheetIn(me) })
    out.push({ title: 'איך היא זזה עכשיו', body: recipeOf(motion as AnyEngine, { v: 1, engine: 'motion', seed: me.moves?.seed ?? 1, values: how }) })
    if (p) out.push({ title: 'המודל', body: { tris: (p.mesh.geometry.index?.count ?? 0) / 3, bones: p.mesh.skeleton.bones.length, tall: p.info.tall } })
  }
  return out
}
/** A control, told: what it is at, what it may be, and what was written of it. */
const fieldSays = (f: Field) => ({
  עכשיו: said(f) || ('value' in f ? f.value : undefined),
  ...(f.why && { הסבר: f.why }),
  ...(f.kind === 'range' && { 'מ-': f.text(f.min), עד: f.text(f.max), ...(f.usual !== undefined && { 'בדרך כלל': f.text(f.usual) }) }),
  ...('options' in f && { 'מה אפשר לבחור': f.options.map((o) => o.label) }),
})
const info = new InfoCard(
  () =>
    new Book([motion, clothes, cloth, ...made, place] as AnyEngine[], [...[...creator.cards().values()].map((c) => ({ kind: OF.part, id: c.id, label: c.name, row: c })), ...physicsOf().entries()]),
  seen,
  (e) => {
    const a = e.kind === OF.act && ACTS.get(e.id)
    if (a)
      return [
        { text: 'לראות אותה', go: () => showIt({ tab: 'doing', act: a.id }) },
        { text: 'לבדוק בסימולטור', go: () => (simulate(a), now === 'sim' ? (leaveSim(), simTab(showIt)) : go('sim')) },
      ]
    if (e.kind === OF.law)
      return physicsOf()
        .tries(e.id)
        .map((q) => ({ ...q, go: () => (now === 'physics' || go('physics'), q.go()) }))
    const c = e.kind === 'בדיקה' && CHECKS.find((q) => q.id === e.id)
    if (c) return [{ text: 'לפתוח את הבדיקה', go: () => ((location.hash = `checks/${c.id}`), go('checks')) }]
    const { engine: of, set } = e.row as { engine?: string; set?: string }
    if (!set || !tabs.some((t) => t.id === of) || !made.some((q) => q.id === of)) return []
    return [
      {
        text: 'להראות אחד כזה',
        go: () => {
          go(of!)
          if (!live) return
          live.change({ values: settled(live.e, fitAll(live.e.rows, { ...live.now.values, [set]: e.id })) })
          live.show()
        },
      },
    ]
  },
)
$('i').onclick = () => info.open()
$('arrange').onclick = () => setArranging(!arranging())
onPrefs(() => $('arrange').setAttribute('aria-pressed', String(arranging())))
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
  group: WORLD,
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
/** where the gear was pressed, to go back to */
let before = 'people'
const settingMenu = new Tabs('top', 'מה בהגדרות')
$('head').after(settingMenu.root)
settingMenu.root.hidden = true
/** what the gear opens: a press away from one another, and the last one that was open is what it opens next */
const settingTab = (id: string, title: string, at: string, open: () => void, board?: Tab['board']): Tab => ({
  id,
  title,
  group: 'הגדרות',
  board,
  open() {
    $('e-people').hidden = $('e-things').hidden = true
    $(at).hidden = false
    $('gear').setAttribute('aria-pressed', 'true')
    settingMenu.put(settingTabs.map((t) => [t.id, t.title] as const), id, go) // prettier-ignore
    keep('gear', id)
    open()
  },
  leave() {
    $(at).hidden = settingMenu.root.hidden = true
    $('gear').setAttribute('aria-pressed', 'false')
  },
})
const settingTabs: readonly Tab[] = [settingTab('settings', 'אימוג׳י', 'e-set', openSettings, emojiBoard), settingTab('laws', 'פיזיקה', 'e-laws', () => openLaws($('laws')))]
const isSetting = (id: string) => settingTabs.some((t) => t.id === id)
$('gear').onclick = () => {
  if (isSetting(now)) return go(before)
  before = now
  const last = kept<string>('gear') ?? ''
  go(isSetting(last) ? last : 'settings')
}
tabs.unshift(lifeTab, { id: 'sim', title: 'סימולטור', group: WORLD, board: simBoard, open: () => (people(), simTab(showIt)), leave: leaveSim }, checksTab, physicsTab, placeTab())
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
    inRoom = r.L
    return r.b.done(6, false)
  },
}
/** those with a tab of their own above */
const OWN = ['clothes', 'cloth', 'motion', 'place']
/** the order they are met in; one that is not here comes after them */
const ORDER = ['buildings', 'yard', 'lines', 'nature', 'land', 'room', 'furniture', 'tools']
const turnOf = (e: AnyEngine) => ORDER.indexOf(e.id) + 1 || ORDER.length + 1
/** the engines of things, whichever there are (scanned.ts), each with its tab */
const made: AnyEngine[] = ENGINES.filter((e) => !OWN.includes(e.id))
  .map((e) => (e.id === room.id ? (rooms as AnyEngine) : e))
  .sort((a, b) => turnOf(a) - turnOf(b))
for (const e of made as Engine<Thing>[]) tabs.push(thing(e, e === rooms ? -0.42 : null))
tabs.push(...settingTabs)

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
  drawHead(tabs, now, go)
  scrollTo({ top: 0 })
  lookAgain()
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
void cloud()
void layEmoji()
;(window as unknown as { engines: unknown }).engines = {
  go,
  panel: () => live,
  stage: () => stage,
  person: () => creator.stage,
  ids: tabs.map((t) => t.id),
  board: (id: string) => tabs.find((t) => t.id === id)?.board?.() ?? null,
  place: () => standing,
  life: () => life,
  physics: () => physics,
  checks: () => checks,
  sim: simState,
  info,
  fix: () => fix,
  wear,
}
