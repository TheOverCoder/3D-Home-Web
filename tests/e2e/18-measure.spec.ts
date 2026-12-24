/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, bootApp, watchErrors, BASE, undrawn } from './helpers'

// The measuring tool for real phones (?tune, the Measure folder: src/debug/measure.ts), in a page of its own: the
// folder is there with what the device is; Go to puts you in the kitchen with its door shut (driving to the house: a
// new farm starts on the farm); the test farm is filled
// only on farm 3; Measure still gives six slices (ON, OFF, ON, OFF, ON-sync, OFF-sync) with frames, draws and
// triangles in each and the work of a frame in the sync ones, the drawing pass drawing less with the door shut, and the
// switch back as it was; Copy gives the same as JSON. Measure turning with the sun's map kept as the switch: turning in
// the living room, the map is drawn again on fewer frames with it on than off. No console errors.

test('the measuring tool: six slices with the drawing pass on and off', { tag: '@boot' }, async ({ browser }) => {
  test.setTimeout(1_800_000)
  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, baseURL: BASE })
  const page = await context.newPage()
  const errors: string[] = []
  watchErrors(page, errors)
  await bootApp(page, 'tune&debug&quality=low')
  await page.waitForFunction(() => (window as any).__home?.useHome.getState().phase === 'playing' && !!(window as any).__home.measure && !!(window as any).__home.teleport, null, {
    timeout: 120_000,
    polling: 500,
  })
  const m = (fn: string, ...args: unknown[]) => page.evaluate(([fn, args]) => (window as any).__home.measure[fn as string](...(args as unknown[])), [fn, args] as const)

  await expect(page.locator('.lil-gui .lil-title', { hasText: /^Measure$/ })).toHaveCount(1)
  const info = await m('info')
  expect(info.gpu.length).toBeGreaterThan(0)
  expect(info.multi_draw).toMatch(/^(yes|no)$/)
  expect(info.canvas).toMatch(/^640×360 @ 1\.00$/)
  expect(info.tier).toMatch(/^low/)
  expect(info.content).toMatch(/^farm 1 /)

  // not on a farm someone plays
  await m('fill')
  expect(await page.evaluate(() => (window as any).__home.measure.lines.status)).toBe('Fill only on farm 3')

  // the house is yours on this farm (a new farm starts on the farm without it): Go to drives there
  await page.evaluate(() => ((window as any).__home.farm.state.apartment.owned = true))
  await m('goTo', 'Kitchen (door shut)')
  await page.waitForFunction(() => (window as any).__home.useHome.getState().room === 'kitchen', null, { timeout: 60_000 })
  await page.waitForTimeout(3000)
  expect(await page.evaluate(() => (window as any).__home.useHome.getState().doors['door-kitchen-bedroom'])).toBe(false)

  // slices of 5 s, or long enough for a dozen frames where software rendering is slow
  const sliceMs = await page.evaluate(async () => {
    let frames = 0
    let on = true
    const count = () => {
      frames++
      if (on) requestAnimationFrame(count)
    }
    requestAnimationFrame(count)
    await new Promise((r) => setTimeout(r, 6000))
    on = false
    return Math.min(60_000, Math.max(5000, Math.round((6000 / Math.max(1, frames)) * 12)))
  })
  console.log('slices of', sliceMs, 'ms')
  await m('run', 'still', sliceMs)
  await page.waitForFunction(() => (window as any).__home.measure.result() !== null, null, { timeout: 600_000, polling: 1000 })
  const r = await m('result')
  console.log(JSON.stringify(r.slices.map((s: any) => ({ name: s.name, frames: s.frames, draws: s.draws, work: s.work, interval: s.interval, shadow: s.shadowRedraws }))))
  expect(r.kind).toBe('still')
  expect(r.slices.map((s: any) => s.name)).toEqual(['ON', 'OFF', 'ON', 'OFF', 'ON-sync', 'OFF-sync'])
  for (const s of r.slices) {
    expect(s.frames, `${s.name}: frames`).toBeGreaterThan(0)
    expect(s.draws, `${s.name}: draws`).toBeGreaterThan(0)
    expect(s.triangles, `${s.name}: triangles`).toBeGreaterThan(0)
    expect(s.interval.p50, `${s.name}: interval`).toBeGreaterThan(0)
    if (s.name.endsWith('sync')) expect(s.work.p50, `${s.name}: work`).toBeGreaterThan(0)
  }
  // in the kitchen with its door shut the pass leaves the other rooms out
  expect(r.slices[0].draws).toBeLessThan(r.slices[1].draws)
  expect(r.work.on).toBeGreaterThan(0)
  expect(await page.evaluate(() => (window as any).__home.view.on)).toBe(true)
  expect(JSON.parse(await m('copy')).slices).toHaveLength(6)

  // turning in the living room, the switch the sun's map kept: drawn again on fewer frames with it on
  await m('goTo', 'Living room')
  await page.waitForTimeout(3000)
  await page.evaluate(() => ((window as any).__home.measure.switch = 'keep'))
  await m('run', 'turning', sliceMs)
  await page.waitForFunction(() => (window as any).__home.measure.result()?.kind === 'turning', null, { timeout: 600_000, polling: 1000 })
  const t = await m('result')
  const redraws = (on: boolean) => t.slices.filter((s: any) => s.name.startsWith(on ? 'ON' : 'OFF')).reduce((n: number, s: any) => n + s.shadowRedraws, 0)
  console.log('turning, shadow redraws with the map kept / not:', redraws(true), redraws(false))
  expect(t.switch).toBe('keep')
  expect(redraws(true)).toBeLessThan(redraws(false))
  expect(await page.evaluate(() => (window as any).__home.view.keep)).toBe(true)

  expect(errors).toEqual([])
  await context.close()
})

// The phone check (`?check`, src/debug/checkRun.ts): the game plays by itself on a farm made in memory and measures
// every preset by day and at night, then shows a line a preset, a verdict and Copy, and sends the result where the
// address asks (`&send=`: a PostHog project's token) — and nowhere without it. The device's own storage, where a
// player's farm and settings are kept, is neither read nor written. `=quick` is the tests' pace (three frames a part).
test('the phone check: plays by itself, measures each preset by day and at night, and touches no farm', { tag: '@boot' }, async ({ browser }) => {
  test.setTimeout(900_000)
  const KEY = `phc_${'a1B2'.repeat(10)}`
  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, baseURL: BASE })
  const page = await context.newPage()
  const errors: string[] = []
  watchErrors(page, errors)
  // a player's farm on the device, as the check must leave it (put there before the page's own scripts run)
  // (and every read and write of the device's own storage from then on noted: the check's page makes none)
  await page.addInitScript(() => {
    const device = localStorage
    device.setItem('3d-home:farm:v1', 'a player’s farm')
    const touched: string[] = []
    ;(window as any).__touched = touched
    ;(window as any).__device = device
    for (const verb of ['getItem', 'setItem', 'removeItem', 'clear', 'key'] as const) {
      const own = Storage.prototype[verb] as (...a: unknown[]) => unknown
      ;(Storage.prototype as any)[verb] = function (this: Storage, ...a: unknown[]) {
        if (this === device) touched.push(`${verb} ${String(a[0])}`)
        return own.apply(this, a)
      }
    }
  })
  const sent: any[] = []
  const other: string[] = []
  await page.route(/posthog\.com/, async (route) => {
    const req = route.request()
    if (req.method() === 'POST' && req.url() === 'https://eu.i.posthog.com/i/v0/e/') sent.push(req.postDataJSON())
    else if (req.method() !== 'OPTIONS') other.push(`${req.method()} ${req.url()}`)
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{"status":1}' })
  })
  await page.goto(`/?check=quick&send=eu.${KEY}`)
  await expect(page.locator('.check-card')).toContainText('Phone check')
  await page.waitForFunction(() => (window as any).__check?.result, null, { timeout: 840_000, polling: 1000 })
  const { result: r, sent: told } = await page.evaluate(() => (window as any).__check)
  console.log(
    'the check:',
    JSON.stringify({
      seconds: r.seconds,
      verdict: r.verdict,
      steps: r.steps.map(
        (s: any) =>
          `${s.tier} ${s.light} ${s.fps} fps ${s.frames}f work ${s.work.p50} ${JSON.stringify(s.spent)} stall ${s.stall} first ${JSON.stringify(s.first)} room ${s.room} ${JSON.stringify(s.rungs)} ${s.draws}d ${s.triangles}t lamps ${s.lamps}`,
      ),
      shadows: r.shadows,
      load: r.load,
      warm: r.warm,
      memory: r.memory,
      device: r.device,
      errors: r.errors,
    }),
  )

  expect(r.errors).toEqual([])
  expect(r.code).toMatch(/^[A-Z2-9]{6}$/)
  expect(r.device.gpu.length).toBeGreaterThan(0)
  expect(r.device.screen).toBe('640×360')
  expect(r.steps.map((s: any) => `${s.tier} ${s.light}`)).toEqual(['high day', 'high night', 'medium day', 'medium night', 'low day', 'low night'])
  for (const s of r.steps) {
    const at = `${s.tier} ${s.light}`
    expect(s.frames, `${at}: frames`).toBeGreaterThanOrEqual(3)
    expect(s.fps, `${at}: fps`).toBeGreaterThan(0)
    // the room left: at least one rung of the scene drawn again was read, and the most that stayed smooth is one of them
    expect(s.rungs.length, `${at}: the rungs read`).toBeGreaterThanOrEqual(1)
    expect([1, 2, 3, 4], `${at}: room`).toContain(s.room)
    // who spends the frame: five named, the render among them, all of it inside the frame's own work
    expect(
      s.spent.map((x: any) => x.name),
      `${at}: who spends the frame`,
    ).toContain('render')
    expect(s.spent, `${at}: who spends the frame`).toHaveLength(5)
    expect(s.first.made, `${at}: shaders compiled`).toBeGreaterThanOrEqual(0)
    expect(Object.keys(s.gfx), `${at}: the switches`).toContain('lamps')
    // the busy farm is in view: more than a new farm ever draws
    expect(s.draws, `${at}: draws`).toBeGreaterThan(100)
    expect(s.triangles, `${at}: triangles`).toBeGreaterThan(50_000)
  }
  // at night the farm's lamps light for real, as many as the preset gives; by day none
  expect(r.steps.filter((s: any) => s.light === 'day').every((s: any) => s.lamps === 0)).toBe(true)
  expect(r.steps.find((s: any) => s.tier === 'high' && s.light === 'night').lamps).toBeGreaterThan(0)
  expect(r.shadows.off).toBeGreaterThan(0)
  expect(r.shadows.on).toBeGreaterThan(0)
  // the visit's other findings: the loading, the first step read again, what is held
  expect(r.v).toBe(5)
  // (each step's shaders made before its frames are read, and how long that took)
  for (const s of r.steps) expect(s.making.ms, `${s.tier} ${s.light}: making`).toBeGreaterThanOrEqual(0)
  expect(r.load.intro).toBeGreaterThan(0)
  expect(r.load.play).toBeGreaterThan(0)
  expect(r.warm.fps).toBeGreaterThan(0)
  expect(r.memory.programs).toBeGreaterThan(20)
  expect(typeof r.device.parallel).toBe('boolean')
  expect(r.verdict.length).toBeGreaterThan(10)

  // the card: done, a line a preset, Copy; and the result went where the address asked, once, as an event of no person
  const card = page.locator('.check-card.done')
  await expect(card.locator('h2')).toHaveText('Phone check: done')
  await expect(card.locator('.check-lines li')).toHaveCount(5)
  await expect(card.locator('.check-lines li').first()).toContainText(/^Best: day \d+ fps · night \d+ fps · room ×\d · work \d+ ms$/)
  await expect(card.locator('.check-lines li').nth(3)).toContainText(/^Heaviest \((Best|Balanced|Fast), (day|night)\): (.+ \d+\.\d ms( · )?){5}$/)
  await expect(card.locator('.check-lines li').last()).toContainText(/^Loaded in \d+ s · longest stall \d+ ms · warmed up: \d+% of its first rate$/)
  await expect(card.locator('.check-note')).toHaveText(`Result ${r.code} · sent`)
  expect(told).toBe('sent')
  expect(other).toEqual([])
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({ api_key: KEY, event: 'home3d_phone_check', distinct_id: `check-${r.code}` })
  expect(sent[0].properties.$process_person_profile).toBe(false)
  expect(JSON.parse(sent[0].properties.result).steps).toHaveLength(6)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await card.getByRole('button', { name: 'Copy result' }).click()
  await expect(card.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect((await page.evaluate(() => navigator.clipboard.readText())).split('\n')[0]).toBe(`3D HOME phone check ${r.code}`)

  // the device's own storage as it was: the player's farm, and nothing of the check's
  const touched = await page.evaluate(() => [...(window as any).__touched])
  const device = await page.evaluate(() => {
    const own = (window as any).__device as Storage
    return Object.fromEntries(Array.from({ length: own.length }, (_, i) => [own.key(i)!, own.getItem(own.key(i)!)]))
  })
  expect(device).toEqual({ '3d-home:farm:v1': 'a player’s farm' })
  expect(touched).toEqual([])
  expect(errors).toEqual([])
  await context.close()
})

test('the phone check without an address to send to: nothing leaves the page', { tag: '@boot' }, async ({ browser }) => {
  test.setTimeout(900_000)
  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, baseURL: BASE })
  // (the test above measures as a player's page does; here only what leaves the page is read, so nothing is drawn)
  await undrawn(context)
  const page = await context.newPage()
  const errors: string[] = []
  watchErrors(page, errors)
  const out: string[] = []
  page.on('request', (req) => {
    if (!req.url().startsWith(BASE) && !/^(data|blob):/.test(req.url())) out.push(`${req.method()} ${req.url()}`)
  })
  await page.goto('/?check=quick')
  await page.waitForFunction(() => (window as any).__check?.result, null, { timeout: 840_000, polling: 1000 })
  await expect(page.locator('.check-card.done .check-note')).toContainText('not sent: press Copy')
  expect(out).toEqual([])
  expect(errors).toEqual([])
  await context.close()
})
