/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Browser, Page } from '@playwright/test'
import { expect, bootApp, onMap, watchErrors, BASE, undrawn } from './helpers'
import { PANEL_KINDS, type Panel } from '../../src/store'
import { PRODUCE } from '../../src/farm/data'
import { SCREENS } from '../../src/data/screens'
import { CHECKS, counts, readable, type Check, type Finding, type Measure } from './readable'
import { DEBTS, MODES, SHEETS, placeOf, placesOf, type Part } from './39-places'

// Everything read and pressed on a phone (update-v1/missions/07-interface.md, change 1; ./readable.ts says what each
// check measures): a phone of its own (touch, two pixels to the point), upright and sideways, on a farm with plenty of
// everything. It opens every kind of panel there is (`PANEL_KINDS`, src/store.ts: a new panel is measured by being
// there), and looks at the top of the screen at rest and with a toast, at the farm's edit mode and the house's
// decorating, and at the two sheets that are no kind of panel: Settings and the house's wall screens (./39-places.ts
// lists them all: PLACES).
//
// The spec comes in three parts, each a shard of its own on a push: 39-panels-a, -b and -c, the places dealt between
// them in turn (`placesOf`). This file is what they share: how a place is opened, measured and held to its debts.
//
// Today's problems are debts (DEBTS, ./39-places.ts), as 05 keeps the budget's: each place may have no more of a
// check's findings than it has today, at either size, so they only go down; a debt paid (none left) leaves the list.
// Mission 07's later changes pay them (WHY), and the last one empties the list. `PANELS_MEASURE=1` prints the table and
// the list as it measures now, without the checks; `PANELS_SHOTS=1` saves a still of each panel at each size
// (test-results/panels); `PANELS_ONLY=queue,manager` measures only those places (each in the part that has it),
// `PANELS_SIZES=320` only the sizes whose name has it.
//
// The third size is the least room the game gives its interface: a 390 px phone with Settings → Interface size at
// Larger, which the screen caps so that 320 px of the design are left (src/ui/uiSize.ts, MIN_SIDE). What fits there
// fits a 360 px phone; the fit checks (covered, cut, wrapped, wide) are what it is for.

const SIZES: { name: string; width: number; height: number; ui?: 'larger' }[] = [
  { name: '390×844', width: 390, height: 844 },
  { name: '844×390', width: 844, height: 390 },
  { name: '320 wide', width: 390, height: 844, ui: 'larger' },
]

/** What pays each check's debts (07's changes). */
const WHY: Record<Check, string> = {
  tiny: 'change 10: nothing a player sees under 13 px',
  words: 'change 10: words at 15 px or more (chips and counts 13 to 14)',
  target: 'change 10: a 48 px hit area on a touch screen, grown with ::after',
  contrast: 'change 11: --amber-ink for words, and a thing not open yet fades only its picture (.off)',
  outside: 'changes 3 to 6: every panel on PanelSheet',
  goodpic: 'change 7: GoodPic where it is still missing',
  loops: 'change 9: the attention budget (src/ui/calls.ts), one loop at rest',
  covered: 'words under another thing: give the row room (wrap it, or shorten what is beside the words)',
  cut: 'words cut short: shorter words, or room for them',
  wrapped: 'a button on two lines: shorter words, or less padding',
  wide: 'a thing past its sheet’s edge: a grid track that may shrink (minmax(0, 1fr)), or min-width: 0',
}

const MEASURE_ONLY = !!process.env.PANELS_MEASURE
const SHOTS = !!process.env.PANELS_SHOTS
const ONLY = process.env.PANELS_ONLY?.split(',')

/** The panels that open in the house (the wardrobe films you there); the rest open on the farm. */
const IN_HOUSE: Panel['kind'][] = ['wardrobe']
const GOODS = PRODUCE.map((p) => p.id)
const TOP = ['.top-dash', '.top-stack', '.top-menu']

/** A farm with plenty of everything (as 25-button's): coins, every good, ripe beds, every animal and its tool, the shop
 *  yours and stocked, the line at the gate full (the welcome back's hour away comes as its panel opens). */
export async function plenty(page: Page) {
  await page.evaluate(() => {
    const h = (window as any).__home
    const f = h.farm
    // the farm's dice from one seed, so the line at the gate (who wants what, and their moods) is the same each run
    let seed = 39
    f.setRandom(() => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    f.setHour(12)
    f.freezeDay(true)
    f.state.coins = 100_000
    for (let i = 0; i < 10; i++) for (const id of ['hen', 'cow', 'sheep']) f.buy(id)
    for (const kind of ['hens', 'cows', 'sheep']) f.buyLadder(`${kind}-tool`)
    f.state.storage.silo = 30
    f.state.storage.barn = 30
    for (const id of Object.keys(f.state.inv)) f.state.inv[id] = 25
    f.state.beds.forEach((b: any, i: number) => {
      if (b.built && !b.crop) f.plant(i, 'lettuce')
    })
    // the order board's orders made again on those dice (what they ask for, and so what can be pressed on them)
    f.state.orders.forEach((_: unknown, k: number) => f.declineOrder(k))
    f.tick(3600)
    f.marketFill('lettuce', { quiet: true })
    f.state.market.till.coins = 40
    // the village's first house asks for something (quiet again after: nobody more asks)
    h.wilds.quiet(false)
    f.tick(1)
    h.wilds.quiet(true)
    // glades planted: one ripe
    f.state.wilds.spots.push({ at: '-2,-1', crop: 'corn', n: 4, t: 1e9 }, { at: '2,0', crop: 'strawberry', n: 4, t: 1000 })
    // the line full: nobody more comes while the panels are measured
    while (f.inLine().length < f.placesInLine()) f.spawnVisitor({ queued: true })
    f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
  })
}

/** Nothing open, and no panel left on the screen: each closed by its own ✕ as a player would (the welcome back is
 *  told only then, or it opens again), then by the store. */
export async function closeAll(page: Page) {
  await page.evaluate(async () => {
    for (const x of Array.from(document.querySelectorAll<HTMLElement>('.farm-panel [aria-label="Close (Esc)"]'))) x.click()
    // a sheet leaving is let finish, so its own close runs (the welcome back tells its report then, or it opens again);
    // the store closes only what is still open after that
    const start = performance.now()
    await new Promise((r) => setTimeout(r, 400))
    while (document.querySelector('.ps-leaving') && performance.now() - start < 10_000) await new Promise((r) => setTimeout(r, 100))
    const s = (window as any).__home.useHome.getState()
    if (s.panel) s.closePanel()
    if (s.settingsOpen) s.setSettingsOpen(false)
  })
  await page.waitForFunction(() => !document.querySelector('.farm-panel'), null, { timeout: 20_000, polling: 100 })
}

/** Waits for the shows a level brings (the level-up, its garment, what it opened) to be over. */
export async function showsOver(page: Page) {
  await page.waitForFunction(() => !document.querySelector('.level-up-show, .garment-show, .unlocked'), null, { timeout: 60_000, polling: 250 })
}

/** Waits until what is on the screen stands: the fonts loaded, every animation in `sel` that ends ended (a loop goes
 *  on), a card's action armed, and the boxes of `sel` the same three looks in a row. */
async function settle(page: Page, sel: string) {
  await page.evaluate(async (sel) => {
    await document.fonts.ready
    const moving = () =>
      Array.from(document.querySelectorAll(sel)).some((e) => e.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity))
    const boxes = () =>
      Array.from(document.querySelectorAll(sel))
        .map((e) => JSON.stringify(e.getBoundingClientRect()))
        .join()
    let same = 0
    let was = ''
    const arming = () => !!document.querySelector(`:is(${sel}) .arming`)
    for (let i = 0; i < 150 && (same < 3 || moving() || arming()); i++) {
      // (a frame too, not the clock alone: a sheet's spring moves with the frames, and one drawn in software takes longer)
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 150)))
      const now = boxes()
      same = now === was && now !== '' ? same + 1 : 0
      was = now
    }
  }, sel)
}

interface Row {
  place: string
  size: string
  found: Finding[]
}

/** Opens a kind of panel as a farm would have it, on its map, and waits until it is on the screen (51-soak opens them
 *  so too). `putBack` after it. */
export async function openPanel(page: Page, kind: Panel['kind']) {
  await onMap(page, IN_HOUSE.includes(kind) ? 'home' : 'farm')
  await closeAll(page)
  await page.evaluate((p) => {
    const h = (window as any).__home
    // the welcome back tells an hour away
    if (p.kind === 'away' && !h.farm.awaySummary()) h.farm.cameBack(3600)
    // a season's arrival: the year playing (a season of the test's own) and a season begun since the last one shown
    // (src/farm/state/season.ts: `seasonArrival`), put back as it was once measured
    if (p.kind === 'season') {
      h.__season39 = h.farm.state.season
      h.season.set('summer')
      h.farm.state.season = { from: -27, told: 0 }
    }
    // the bag with something in it: only out in the wild country (at home it goes into the stores by itself)
    if (p.kind === 'bag') {
      h.farm.state.place = 'wilds'
      h.farm.state.wilds.bag = { corn: 8, mushroom: 4, blueberry: 3 }
    }
    h.useHome.getState().openPanel(p)
  }, PANEL_KINDS[kind] as Panel)
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.farm-panel')).some((e) => e.getClientRects().length > 0), null, { timeout: 30_000, polling: 100 })
}

/** The farm back as it was before a panel that needed one of its own (`openPanel`). */
export async function putBack(page: Page, kind: Panel['kind']) {
  if (kind === 'bag')
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.state.place = 'farm'
      f.state.wilds.bag = {}
    })
  if (kind === 'season')
    await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.state.season = h.__season39
      h.season.quiet(true)
    })
}

async function measurePanel(page: Page, kind: Panel['kind'], size: string): Promise<Row> {
  await openPanel(page, kind)
  await settle(page, '.farm-panel')
  const found = await readable(page, { roots: ['.farm-panel'], inside: '.farm-panel', body: '.ps-body', goods: GOODS })
  if (SHOTS) await page.screenshot({ path: `test-results/panels/${size}-${kind}.png` })
  await putBack(page, kind)
  return { place: kind, size, found }
}

async function measureTop(page: Page, size: string): Promise<Row[]> {
  await onMap(page, 'farm')
  await closeAll(page)
  await showsOver(page)
  await page.waitForFunction(() => !document.querySelector('.top-stack .toast'), null, { timeout: 20_000, polling: 100 })
  await settle(page, TOP.join(', '))
  const rest = await readable(page, { roots: TOP, loops: true })
  if (SHOTS) await page.screenshot({ path: `test-results/panels/${size}-top.png` })
  let toast: Finding[] = []
  // a toast goes by itself after 2.2 s, a frame or two of software rendering: held on the screen while it is measured
  // (the store's setState lets nothing take it away), then let go
  await page.evaluate(() => {
    const store = (window as any).__home.useHome
    const set = store.setState
    store.__let = () => {
      store.setState = set
      set({ toast: null })
    }
    store.setState = (u: any, replace?: boolean) =>
      set((s: any) => {
        const next = typeof u === 'function' ? u(s) : u
        return next && next !== s && 'toast' in next && next.toast === null && s.toast ? s : next
      }, replace)
    store.getState().showToast('4 lettuces in the silo', 'lettuce')
  })
  try {
    await page.waitForFunction(() => !!document.querySelector('.top-stack .toast'), null, { timeout: 20_000, polling: 100 })
    await settle(page, '.top-stack')
    toast = await readable(page, { roots: TOP })
    if (SHOTS) await page.screenshot({ path: `test-results/panels/${size}-top-toast.png` })
  } finally {
    await page.evaluate(() => (window as any).__home.useHome.__let())
  }
  return [
    { place: 'the top at rest', size, found: rest },
    { place: 'the top with a toast', size, found: toast },
  ]
}

/** The farm's edit mode and the house's decorating: their card, their Done and the top beside them. */
async function measureMode(page: Page, mode: (typeof MODES)[number], size: string): Promise<Row> {
  await onMap(page, mode === 'edit mode' ? 'farm' : 'home')
  await closeAll(page)
  await page.evaluate((edit) => {
    const s = (window as any).__home.useHome.getState()
    if (edit) s.setEditing(true)
    else s.setDecorating(true)
  }, mode === 'edit mode')
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.edit-card')).some((e) => e.getClientRects().length > 0), null, { timeout: 30_000, polling: 100 })
  await settle(page, '.edit-card, .edit-done')
  const found = await readable(page, { roots: [...TOP, '.edit-card', '.edit-done'], inside: '.edit-card' })
  // the farm's card with a place picked too: Turn, the arrows and its way back to its first spot
  if (mode === 'edit mode') {
    await page.evaluate(() => (window as any).__home.farm.edit.useEdit.getState().pick({ kind: 'place', id: 'hens' }))
    await settle(page, '.edit-card')
    found.push(...(await readable(page, { roots: ['.edit-card'], inside: '.edit-card' })))
    if (SHOTS) await page.screenshot({ path: `test-results/panels/${size}-edit-picked.png` })
  }
  if (SHOTS) await page.screenshot({ path: `test-results/panels/${size}-${mode.replace(' ', '-')}.png` })
  await page.evaluate(() => {
    const s = (window as any).__home.useHome.getState()
    s.setEditing(false)
    s.setDecorating(false)
  })
  await page.waitForFunction(() => !document.querySelector('.edit-card'), null, { timeout: 30_000, polling: 100 })
  return { place: mode, size, found }
}

/** Reads a sheet all the way down: as it opened, then each list in it that scrolls a screenful at a time to its end
 *  (a switch out of sight is no target yet, and nothing can be seen to cover its words), each finding counted once.
 *  Two things are the scrolling's own and no finding, so each is taken out of a finger's way for that screenful:
 *  something to press that a list's edge cuts just now (it is whole in the screenful before or after, and measured
 *  there), and `stays`, a bar that stays at its list's top while the list scrolls (words passing under it are found by
 *  scrolling: readable's own rule for a bar outside the list). `shot`: a still of each screenful. */
async function readDown(page: Page, m: Measure, { stays, shot }: { stays?: string; shot?: string } = {}): Promise<Finding[]> {
  const found = new Map<string, Finding>()
  let shots = 0
  /** Moves the `at`-th list that scrolls on by most of a screenful (`on`), or back to its top, and holds what the
   *  lists' edges cut there (`hold`; without it, lets everything go): whether it moved, null when there is no such
   *  list (-1: only the holding). */
  const scroll = (at: number, on: boolean, hold = true) =>
    page.evaluate(
      ({ roots, at, on, hold, stays, reach }) => {
        const scrolls = (e: Element) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) || /(auto|scroll)/.test(getComputedStyle(e).overflowX)
        const all = roots.flatMap((s) => Array.from(document.querySelectorAll<HTMLElement>(s))).flatMap((r) => [r, ...Array.from(r.querySelectorAll<HTMLElement>('*'))])
        const list = all.filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1 && e.getClientRects().length > 0)[at]
        const was = list?.scrollTop ?? 0
        list?.scrollTo({ top: on ? was + list.clientHeight * 0.7 : 0, behavior: 'instant' })
        for (const bar of stays ? Array.from(document.querySelectorAll<HTMLElement>(stays)) : []) bar.style.pointerEvents = on && list ? 'none' : ''
        for (const e of Array.from(document.querySelectorAll<HTMLElement>('[data-cut-39]'))) {
          e.style.pointerEvents = ''
          e.removeAttribute('data-cut-39')
        }
        for (const e of hold ? all : []) {
          if (!e.matches('button, a[href], input, [role="tab"], [role="switch"]') || e.style.pointerEvents) continue
          const r = e.getBoundingClientRect()
          const [x, y] = [r.left + r.width / 2, r.top + r.height / 2]
          for (let a = e.parentElement; a && !e.style.pointerEvents; a = a.parentElement) {
            const b = a.getBoundingClientRect()
            if (scrolls(a) && (x - reach < b.left || x + reach > b.right || y - reach < b.top || y + reach > b.bottom)) {
              e.style.pointerEvents = 'none'
              e.setAttribute('data-cut-39', '')
            }
          }
        }
        return list ? Math.abs(list.scrollTop - was) > 1 : null
      },
      // (a hit area is asked for on 48 px round a target's middle: READABLE.touch)
      { roots: m.roots, at, on, hold, stays, reach: 24 },
    )
  const read = async () => {
    for (const f of await readable(page, m)) if (!found.has(`${f.check}|${f.what}`)) found.set(`${f.check}|${f.what}`, f)
    if (shot) await page.screenshot({ path: `test-results/panels/${shot}${shots++ ? `-${shots}` : ''}.png` })
  }
  await scroll(-1, false)
  await read()
  for (let at = 0; ; at++) {
    let moved = await scroll(at, true)
    if (moved === null) break
    for (; moved; moved = await scroll(at, true)) await read()
    await scroll(at, false)
  }
  await scroll(-1, false, false)
  return [...found.values()]
}

/** Settings, and the house's wall screens: opened as a player opens them (Esc, as 03-settings does; a wall screen's
 *  sheet, as 06 opens it, and each of its sections by its tab), read all the way down. */
async function measurePlace(page: Page, place: (typeof SHEETS)[number], size: string): Promise<Row> {
  // (both are the same on either map; the house's screens hang in the house, and decorating has left us there)
  await onMap(page, 'home')
  await closeAll(page)
  const named = (...words: string[]) => words.join('-').toLowerCase().replace(/\s+/g, '-')
  const shot = SHOTS ? `${size}-${named(place)}` : undefined
  if (place === 'settings') {
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.settings-sheet .farm-panel')).some((e) => e.getClientRects().length > 0), null, { timeout: 30_000, polling: 100 })
    await settle(page, '.farm-panel')
    const found = await readDown(page, { roots: ['.farm-panel'], inside: '.farm-panel', body: '.ps-body' }, { shot })
    await closeAll(page)
    return { place, size, found }
  }
  const found = new Map<string, Finding>()
  for (const def of SCREENS) {
    await page.evaluate((id) => (window as any).__home.useHome.getState().openScreen(id), def.id)
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.sm-panel')).some((e) => e.getClientRects().length > 0), null, { timeout: 30_000, polling: 100 })
    for (const [i, tab] of def.tabs.entries()) {
      if (i) await page.locator(`#sm-tab-${i}`).click()
      // its section on the sheet, and the numbers counted up to what they say
      await page.waitForFunction(
        (i) =>
          document.querySelector(`#sm-tab-${i}`)?.getAttribute('aria-selected') === 'true' &&
          Array.from(document.querySelectorAll('.sm-panel dd')).every(
            (d) => !d.querySelector('[aria-hidden]') || d.querySelector('[aria-hidden]')?.textContent === d.querySelector('.sm-sr')?.textContent,
          ),
        i,
        { timeout: 30_000, polling: 100 },
      )
      await settle(page, '.sm-panel')
      const part = await readDown(page, { roots: ['.sm-panel'], inside: '.sm-panel' }, { stays: '.sm-tabs', shot: shot && `${shot}-${named(def.title, tab.label)}` })
      // (the sheet's own words are on every section: once)
      for (const f of part) if (!found.has(`${f.check}|${f.what}`)) found.set(`${f.check}|${f.what}`, { ...f, what: `${def.title}, ${tab.label}: ${f.what}` })
    }
    await page.evaluate(() => (window as any).__home.useHome.getState().closeScreen())
    await page.waitForFunction(() => !document.querySelector('.sm-panel'), null, { timeout: 30_000, polling: 100 })
  }
  return { place, size, found: [...found.values()] }
}

/** The table: each place at each size, how many of each check, and a few of what was found. */
function report(rows: Row[]) {
  const lines = [`${'place'.padEnd(26)} ${'size'.padEnd(8)} ${CHECKS.map((c) => c.padStart(8)).join('')}`]
  for (const r of rows) {
    const n = counts(r.found)
    lines.push(`${r.place.padEnd(26)} ${r.size.padEnd(8)} ${CHECKS.map((c) => String(n[c] || '·').padStart(8)).join('')}`)
    for (const c of CHECKS) for (const f of r.found.filter((x) => x.check === c).slice(0, 3)) lines.push(`      ${c}: ${f.what} — ${f.got}`)
  }
  return lines.join('\n')
}

/** The most of each check at either size, for each place: the list as it measures now. */
function measured(rows: Row[]) {
  const most: Record<string, Partial<Record<Check, number>>> = {}
  for (const r of rows) {
    const n = counts(r.found)
    for (const c of CHECKS) if (n[c]) most[r.place] = { ...most[r.place], [c]: Math.max(most[r.place]?.[c] ?? 0, n[c]) }
  }
  return most
}

const isOf = <T extends string>(list: readonly T[], place: string): place is T => (list as readonly string[]).includes(place)

/** Measures one place (its row of the table; the top's two). */
async function measure(page: Page, place: ReturnType<typeof placesOf>[number], size: string): Promise<Row[]> {
  if (place === 'top') return measureTop(page, size)
  if (isOf(MODES, place)) return [await measureMode(page, place, size)]
  if (isOf(SHEETS, place)) return [await measurePlace(page, place, size)]
  return [await measurePanel(page, place, size)]
}

/** One part of the spec: its places on a phone of its own, at every size, each held to its debts. */
export async function measurePart(browser: Browser, part: Part) {
  const places = placesOf(part).filter((place) => !ONLY || ONLY.includes(place))
  // (none of `PANELS_ONLY` is in this part)
  if (!places.length) return
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, baseURL: BASE })
  // (it reads the interface and no pixel of the game's: nothing is drawn, and the page is free for what is measured — but for a still)
  if (!SHOTS) await undrawn(context)
  const page = await context.newPage()
  const errors: string[] = []
  watchErrors(page, errors)
  const took = new Map<string, number>()
  try {
    await bootApp(page)
    await plenty(page)
    await showsOver(page)
    const rows: Row[] = []
    for (const s of SIZES.filter((s) => !process.env.PANELS_SIZES || s.name.includes(process.env.PANELS_SIZES))) {
      await page.setViewportSize({ width: s.width, height: s.height })
      await page.evaluate((ui) => (window as any).__home.settings.getState().update({ uiSize: ui }), s.ui ?? 'medium')
      await page.waitForTimeout(1000)
      for (const place of places) {
        const from = Date.now()
        rows.push(...(await measure(page, place, s.name)))
        took.set(place, (took.get(place) ?? 0) + (Date.now() - from) / 1000)
      }
    }
    await page.evaluate(() => (window as any).__home.settings.getState().update({ uiSize: 'medium' }))
    await closeAll(page)
    const now = measured(rows)
    console.log(`${report(rows)}\n\nmeasured (the most at either size):\n${JSON.stringify(now, null, 2)}\n\nseconds a place: ${[...took].map(([p, t]) => `${p} ${t.toFixed(0)}`).join(', ')}`)
    if (MEASURE_ONLY || ONLY || process.env.PANELS_SIZES) return
    // every place at most its debt; a debt with nothing left is paid, and leaves the list
    const owed = Object.keys(DEBTS).filter((row) => (places as string[]).includes(placeOf(row)))
    for (const place of new Set([...rows.map((r) => r.place), ...owed])) {
      for (const c of CHECKS) {
        const got = now[place]?.[c] ?? 0
        const debt = DEBTS[place]?.[c]
        const seen = rows
          .filter((r) => r.place === place)
          .flatMap((r) => r.found.filter((f) => f.check === c).map((f) => `${r.size}: ${f.what} — ${f.got}`))
          .slice(0, 6)
        if (debt === undefined) expect.soft(got, `${place}: ${c} (${WHY[c]})\n${seen.join('\n')}`).toBe(0)
        else {
          expect.soft(got, `${place}: ${c}, a debt: no more than ${debt}\n${seen.join('\n')}`).toBeLessThanOrEqual(debt)
          expect.soft(got, `${place}: ${c}, the debt is paid: take it off DEBTS (and tests/README.md)`).toBeGreaterThan(0)
        }
      }
    }
    expect(errors, errors.join('\n')).toEqual([])
  } finally {
    await context.close()
  }
}
