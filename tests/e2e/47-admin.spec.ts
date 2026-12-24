/* eslint-disable @typescript-eslint/no-explicit-any */
import type { BrowserContext, Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { test, expect, bootApp, watchErrors, BASE, undrawn } from './helpers'

// The admin dashboard (`?admin`, src/admin/AdminPage.tsx; `?prices` opens its Prices as it always did): one page for
// whoever sets the game's numbers, on a phone held upright — Prices, Events, Document and Tools as tabs. What it sets
// is one settings document kept on the device (src/admin/source.ts), and the game puts it in as it starts: an event
// edited there shows on the loading screen's calendar and in the farm news and changes the farm's rule; reset, the week
// is the game's own again. A tool, but one for a thumb: every target 44 px, every word 15 px, nothing past the screen.
// Each test has a context of its own: the device's document never reaches the shared page (where the game is tested no
// page reads it unless it says `&settings=on`). `ADMIN_STILLS=<folder>` saves the phone's pictures there.

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, baseURL: BASE }
const DOC = '3d-home:admin:v1'

/** The settings document as this device keeps it (null: nothing kept). */
const kept = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DOC)

const stills = process.env.ADMIN_STILLS
/** A picture of the page as it stands (only where they are asked for). */
async function still(page: Page, name: string) {
  if (!stills) return
  mkdirSync(stills, { recursive: true })
  await page.screenshot({ path: `${stills}/${name}-390x844.png` })
}

/** What a thumb and an eye would trip on, on the dashboard as it stands: a control under 44 px, words under 15 px, a
 *  thing past the page's width. */
const trips = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('.admin-page')!
    const out: string[] = []
    const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.className} "${(el.textContent ?? '').trim().slice(0, 24)}"`
    const seen = (el: Element) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
    }
    for (const el of root.querySelectorAll('button, a, input, select, textarea')) {
      if (!seen(el)) continue
      const r = el.getBoundingClientRect()
      if (r.height < 43.5 || r.width < 43.5) out.push(`small target ${Math.round(r.width)}×${Math.round(r.height)}: ${name(el)}`)
      if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`past the screen: ${name(el)}`)
    }
    // every element that holds words of its own
    for (const el of root.querySelectorAll('*')) {
      if (!seen(el) || el.tagName === 'OPTION') continue
      const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim().length > 0)
      if (own && parseFloat(getComputedStyle(el).fontSize) < 14.95) out.push(`small words ${getComputedStyle(el).fontSize}: ${name(el)}`)
    }
    if (root.scrollWidth > root.clientWidth + 1) out.push(`the page scrolls sideways: ${root.scrollWidth} in ${root.clientWidth}`)
    return out
  })

/** A phone of its own, its errors watched. */
async function phone(browser: { newContext: (o: object) => Promise<BrowserContext> }) {
  const context = await browser.newContext(PHONE)
  if (!stills) await undrawn(context)
  const page = await context.newPage()
  const errors: string[] = []
  watchErrors(page, errors)
  return { context, page, errors }
}

test.describe('the admin dashboard', () => {
  test('on a phone: ?prices opens its Prices as before, a price set is kept in the settings document; Events, Document and Tools beside it, all for a thumb', async ({ browser }) => {
    test.setTimeout(180_000)
    const { context, page, errors } = await phone(browser)

    // ?prices: the dashboard on its Prices, the game's own prices, nothing kept
    await page.goto('/?prices')
    const admin = page.locator('.admin-page')
    await expect(admin.locator('h1')).toHaveText('Admin')
    await expect(admin).toContainText('this device only')
    await expect(admin.getByRole('tab', { name: 'Prices' })).toHaveAttribute('aria-selected', 'true')
    await expect(admin.locator('.prices-page .pp-group').first()).toBeVisible()
    expect(await kept(page)).toBeNull()
    expect(await trips(page)).toEqual([])
    await still(page, 'admin-prices')

    // a price set: the row marked, with what it was; kept on this device as a section of the document
    const oven = admin.locator('[id="pp-machines:oven"]')
    const was = Number(await oven.inputValue())
    await oven.fill(String(was + 7))
    await expect(admin.locator('.pp-row.changed')).toHaveCount(1)
    await expect(admin.locator('.pp-row.changed')).toContainText(`was ${was}`)
    expect(await kept(page)).toEqual({ v: 1, prices: { 'machines:oven': was + 7 }, events: {} })
    expect(await trips(page)).toEqual([])

    // Events: a card a row of the week, each with its switch, its days, its hours and its strength
    await admin.getByRole('tab', { name: 'Events' }).click()
    await expect(page).toHaveURL(/\?admin=events$/)
    const cards = admin.locator('.ad-event')
    await expect(cards).toHaveCount(6)
    const rush = admin.locator('.ad-event[data-event="rush"]')
    await expect(rush).toContainText('Machine rush')
    await expect(rush).toContainText('Every machine works twice as fast.')
    await expect(rush.getByRole('button', { name: 'Friday' })).toHaveAttribute('aria-pressed', 'true')
    await expect(rush.locator('select').first()).toHaveValue('16')
    expect(await trips(page)).toEqual([])
    await still(page, 'admin-events')
    // a change: the rush from 18:00, three times as fast — its words follow, and the document keeps what differs
    await rush.locator('select').first().selectOption('18')
    await rush.getByRole('button', { name: 'Stronger' }).click()
    await rush.getByRole('button', { name: 'Stronger' }).click()
    await expect(rush).toContainText('Every machine works three times as fast.')
    await expect(rush).toContainText('×3 machines')
    await expect(rush).toContainText("The game's own: Fr · 16:00 – midnight · ×2")
    await expect(admin.locator('.ad-event.changed')).toHaveCount(1)
    expect(await kept(page)).toEqual({ v: 1, prices: { 'machines:oven': was + 7 }, events: { rush: { from: 18, to: 24, times: 3 } } })
    await rush.scrollIntoViewIfNeeded()
    expect(await trips(page)).toEqual([])
    await still(page, 'admin-events-changed')
    // a strength stops at its bounds
    for (let k = 0; k < 6; k++) if (await rush.getByRole('button', { name: 'Stronger' }).isEnabled()) await rush.getByRole('button', { name: 'Stronger' }).click()
    await expect(rush.locator('output')).toHaveText('×5')
    await expect(rush.getByRole('button', { name: 'Stronger' })).toBeDisabled()
    // the row's own way back
    await rush.getByRole('button', { name: /back to the game/ }).click()
    await expect(admin.locator('.ad-event.changed')).toHaveCount(0)
    expect((await kept(page)).events).toEqual({})

    // Document: everything set here as one text; one pasted is read safely (what the game does not know is left out,
    // a number out of bounds brought in)
    await admin.getByRole('tab', { name: 'Document' }).click()
    const text = admin.locator('.ad-doc textarea')
    await expect(text).toHaveValue(new RegExp(`"machines:oven": ${was + 7}`))
    expect(await trips(page)).toEqual([])
    await text.fill(JSON.stringify({ v: 9, prices: { 'machines:oven': was + 1, 'goods:no-such-good': 5 }, events: { harvest: { times: 400 }, parade: { off: true } }, weather: { rain: 1 } }))
    await admin.getByRole('button', { name: 'Set these' }).click()
    await expect(admin.locator('.ad-word')).toHaveText('Set on this device: 1 price, 1 event')
    expect(await kept(page)).toEqual({ v: 1, prices: { 'machines:oven': was + 1 }, events: { harvest: { times: 5 } } })
    await still(page, 'admin-document')
    // not a document at all: said, and nothing changed
    await text.fill('prices please')
    await admin.getByRole('button', { name: 'Set these' }).click()
    await expect(admin.locator('.ad-word')).toHaveText('That is not a settings document')
    expect((await kept(page)).prices).toEqual({ 'machines:oven': was + 1 })

    // a reload opens on what this device kept: the price on its row, the event on its card
    await page.goto('/?admin')
    await expect(admin.locator('[id="pp-machines:oven"]')).toHaveValue(String(was + 1))
    await admin.getByRole('tab', { name: 'Events' }).click()
    await expect(admin.locator('.ad-event[data-event="harvest"] output')).toHaveText('×5')

    // Tools: the pages that show rather than set, each a link
    await admin.getByRole('tab', { name: 'Tools' }).click()
    await expect(admin.locator('.ad-tools a')).toHaveCount(7)
    await expect(admin.locator('.ad-tools a[href="./?check"]')).toContainText('Phone check')
    await expect(admin.locator('.ad-tools a').first()).toHaveAttribute('href', './?gallery')
    expect(await trips(page)).toEqual([])
    await still(page, 'admin-tools')

    // everything cleared: nothing kept on the device
    await admin.getByRole('tab', { name: 'Document' }).click()
    await admin.getByRole('button', { name: 'Reset everything' }).click()
    await admin.getByRole('button', { name: 'Reset everything?' }).click()
    await expect(admin.locator('.ad-word')).toHaveText('Everything as the game has it')
    expect(await kept(page)).toBeNull()
    expect(errors).toEqual([])
    await context.close()
  })
})

test.describe('the admin dashboard and the game', { tag: '@boot' }, () => {
  test('an event edited on the dashboard is on the loading calendar and in the news, and changes the rule; reset, the week is the game’s own', async ({ browser }) => {
    test.setTimeout(1_200_000)
    const { context, page, errors } = await phone(browser)
    /** The week as the farm has it, what is on at a Tuesday morning and a Wednesday's, and how a bed grows in two
     *  seconds of that Wednesday: all in one call (the farm ticks every frame). */
    const week = () =>
      page.evaluate(() => {
        const h = (window as any).__home
        const f = h.farm
        const rows = JSON.parse(JSON.stringify(h.events.rows()))
        h.events.set(new Date(2026, 10, 17, 10).getTime())
        const tuesday = h.events.now().map((o: any) => o.id)
        h.events.set(new Date(2026, 10, 18, 10).getTime())
        const wednesday = h.events.now().map((o: any) => o.id)
        const speed = h.events.speed('crops')
        f.reset()
        f.plant(0, 'lettuce')
        const from = f.state.beds[0].growth
        f.tick(2)
        return { rows, tuesday, wednesday, speed, grew: f.state.beds[0].growth - from }
      })

    // the dashboard: the harvest festival every day, three times as fast; every other event off
    await page.goto('/?admin=events')
    const admin = page.locator('.admin-page')
    const card = (id: string) => admin.locator(`.ad-event[data-event="${id}"]`)
    for (const day of ['Monday', 'Tuesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) await card('harvest').getByRole('button', { name: day }).click()
    await card('harvest').getByRole('button', { name: 'Stronger' }).click()
    await card('harvest').getByRole('button', { name: 'Stronger' }).click()
    for (const id of ['market', 'delivery', 'gifts', 'rush', 'lucky']) {
      await card(id).getByRole('switch').click()
      await expect(card(id).getByRole('switch')).toHaveAttribute('aria-checked', 'false')
    }
    await expect(admin.locator('.ad-sec-head')).toContainText('6 changed on this device only')
    const off = { off: true }
    expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), DOC)).toEqual({
      v: 1,
      prices: {},
      events: { market: off, delivery: off, harvest: { days: [0, 1, 2, 3, 4, 5, 6], times: 3 }, gifts: off, rush: off, lucky: off },
    })

    // the game opens (this device's settings asked for by name on a ?debug page, the week's events on): the loading
    // screen's calendar tells of the festival as it was set, whatever day this runs on
    const query = 'debug&quality=low&settings=on&events=on'
    await page.goto(`/?${query}`)
    const today = page.locator('.intro .loading-screen .lc-today')
    // (one look: the loading screen goes once the game is ready)
    await expect(today).toHaveText(/Today · Until midnight\s*Harvest festival\s*×3 growth\s*Every crop grows three times as fast\./, { timeout: 60_000 })
    await still(page, 'admin-loading-calendar')

    // in play (the events on a date of the test's own from here: `bootApp` turns them off): the same rows, the rule,
    // and the news
    await bootApp(page, query)
    const edited = await week()
    expect(edited.rows.harvest).toMatchObject({ days: [0, 1, 2, 3, 4, 5, 6], times: 3, off: false, chip: '×3 growth' })
    expect(edited.rows.market.off).toBe(true)
    expect(edited.tuesday).toEqual(['harvest'])
    expect(edited.wednesday).toEqual(['harvest'])
    expect(edited.speed).toBe(3)
    expect(edited.grew).toBeCloseTo(6, 6)
    await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'news' }))
    const news = page.locator('.news-card:not(.ps-leaving)')
    await expect(news.locator('.nw-now .nw-story')).toHaveCount(1)
    await expect(news.locator('.nw-now .nw-story')).toContainText('Harvest festival')
    await expect(news.locator('.nw-now .nw-story')).toContainText('Every crop grows three times as fast.')
    await expect(news.locator('.nw-now .nw-story')).toContainText('×3 growth')
    await expect(news.locator('.nw-now .nw-story')).toContainText('Back tomorrow')
    await expect(news.locator('.nw-soon .nw-row')).toHaveCount(0)
    await still(page, 'admin-news-edited')

    // reset on the dashboard: nothing kept, and the game starts with its own week
    await page.goto('/?admin=events')
    await admin.getByRole('button', { name: 'Reset all' }).click()
    await admin.getByRole('button', { name: 'Reset all?' }).click()
    await expect(admin.locator('.ad-event.changed, .ad-event.off')).toHaveCount(0)
    expect(await page.evaluate((key) => localStorage.getItem(key), DOC)).toBeNull()
    if (stills) {
      // (a picture of the calendar with the game's own week: whatever is on the day this runs)
      await page.goto(`/?${query}`)
      await expect(page.locator('.intro .loading-screen')).toBeVisible({ timeout: 60_000 })
      await still(page, 'admin-loading-own-week')
    }
    await bootApp(page, query)
    const own = await week()
    expect(own.rows.harvest).toMatchObject({ days: [3], times: 2, off: false, chip: '×2 growth' })
    expect(Object.values(own.rows).map((r: any) => r.off)).toEqual([false, false, false, false, false, false])
    expect(own.tuesday).toEqual(['delivery'])
    expect(own.wednesday).toEqual(['harvest'])
    expect(own.speed).toBe(2)
    expect(own.grew).toBeCloseTo(4, 6)
    if (stills) {
      // (pictures of the news with the game's own rows: Tuesday's delivery day, Friday evening's machine rush)
      for (const [name, day, hour] of [
        ['delivery-day', 17, 10],
        ['machine-rush', 20, 17],
      ] as const) {
        await page.evaluate(
          ([day, hour]) => {
            const h = (window as any).__home
            h.events.set(new Date(2026, 10, day, hour).getTime())
            h.useHome.getState().openPanel({ kind: 'news' })
          },
          [day, hour] as const,
        )
        await expect(news.locator('.nw-now .nw-story')).toHaveCount(1)
        await still(page, `admin-news-${name}`)
        await page.evaluate(() => (window as any).__home.useHome.getState().closePanel())
        await expect(page.locator('.news-card')).toHaveCount(0)
      }
    }
    expect(errors).toEqual([])
    await context.close()
  })
})
