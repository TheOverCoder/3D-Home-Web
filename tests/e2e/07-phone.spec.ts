/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { test, expect, bootApp, onMap, watchErrors, BASE, undrawn } from './helpers'

/** Until the first-person camera is over (x, z): a teleport moves the body at once, and the eyes follow on a frame
 *  (from then on the game's own numbers — where you are, what is offered — are that place's). */
const eyesAt = (page: Page, x: number, z: number) =>
  page.waitForFunction(
    ([x, z]) => {
      const c = (window as any).__home.camera.position
      return Math.hypot(c.x - x, c.z - z) < 0.5
    },
    [x, z] as const,
    { timeout: 60_000, polling: 100 },
  )

/**
 * Until the game has looked round from (x, z), where you were just put (src/scene/Player.tsx: ten times a second it
 * works out what is offered here and the tag of the thing you look at). The eyes are there first; then a tag of the
 * test's own stands in the store, and the next look round writes what it found over it (nothing: none).
 */
async function lookedRound(page: Page, x: number, z: number) {
  await eyesAt(page, x, z)
  await page.evaluate(() => (window as any).__home.useHome.getState().setTag({ id: 'the-test-waits', kind: 'gear', label: '' }))
  await page.waitForFunction(() => (window as any).__home.useHome.getState().tag?.id !== 'the-test-waits', null, { timeout: 60_000, polling: 100 })
}

/** Until the view is at rest: its yaw and pitch the same, three frames of the page running (let go, the stick's turn of
 *  the view eases out: src/lib/stick.ts, followTurn). */
const viewAtRest = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done, fail) => {
        const look = (window as any).__home.look
        let last = [look.yaw, look.pitch]
        let same = 0
        // (a limit, not the wait: a view that never rests fails here and says so)
        const limit = setTimeout(() => fail(new Error('the view never came to rest')), 60_000)
        const f = () => {
          same = look.yaw === last[0] && look.pitch === last[1] ? same + 1 : 0
          last = [look.yaw, look.pitch]
          if (same < 3) return requestAnimationFrame(f)
          clearTimeout(limit)
          done()
        }
        requestAnimationFrame(f)
      }),
  )

// A phone in portrait, then turned to landscape: its own page with touch emulation (coarse pointer).
test.describe('phone', { tag: '@boot' }, () => {
  test('touch controls: the stick comes to the thumb and walks, drag looks, a second finger does not jerk the view, the action button and label work, and the buttons over the stick', async ({
    browser,
  }) => {
    // a phone boot under software rendering (CI) takes four to five minutes on its own
    test.setTimeout(720_000) // a long walk through every touch control, in software rendering
    const context = await browser.newContext({
      viewport: { width: 390, height: 720 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      baseURL: BASE,
    })
    await undrawn(context)
    const page = await context.newPage()
    const errors: string[] = []
    watchErrors(page, errors)
    await bootApp(page)
    // a phone's picture (src/lib/graphics.ts, src/lib/profile.ts): sharper than a CSS pixel (the page's quality is the
    // lowest: 1.25 buffer pixels each, of this phone's 2), its edges smoothed in the film look's last pass
    const picture = await page.evaluate(() => {
      const h = (window as any).__home
      const canvas = document.querySelector('canvas')!
      const passes = (h.composer?.passes ?? []).map((p: any) => (p.effects ?? []).map((e: any) => e.name as string))
      return { ratio: +(canvas.width / canvas.clientWidth).toFixed(2), last: passes.filter((e: string[]) => e.length).pop() ?? [] }
    })
    expect(picture.ratio).toBe(1.25)
    expect(
      picture.last.some((e: string) => /FXAA|SMAA/.test(e)),
      JSON.stringify(picture),
    ).toBe(true)
    // a new farm starts on the farm: into the house first (src/scene/Maps.tsx), its living room
    await onMap(page, 'home')
    await page.evaluate(() => {
      const h = (window as any).__home
      h.teleport(-3.5, 1.4, 1.3)
      h.look.yaw = Math.PI
      h.look.pitch = 0.6 // at the ceiling: nothing to interact with, so no label covers the scene
    })
    // (what is offered there, worked out from there: no action button then means nothing to do)
    await lookedRound(page, -3.5, 1.3)

    // on-screen controls: the stick with its three round buttons over it, and a jump button; the round action button
    // only appears when there is something to do
    await expect(page.locator('.stick-zone')).toBeVisible()
    await expect(page.locator('.stick-tool')).toHaveCount(3)
    await expect(page.locator('#ecctrl-virtual-button')).toHaveCount(1)
    await expect(page.locator('.act-btn')).toHaveCount(0)
    // the scene takes every drag itself (no browser panning, zooming or pull-to-refresh)
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('canvas')!.parentElement!.parentElement!).touchAction)).toBe('none')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

    // the stick comes to where the thumb lands, away from where it rests (nothing moves for that alone), and pushed up
    // it walks: hold until the player has clearly moved
    const zone = (await page.locator('.stick-zone').boundingBox())!
    const at = { x: zone.x + zone.width * 0.7, y: zone.y + zone.height * 0.6 }
    const p0 = await page.evaluate(() => ({ ...(window as any).__home.playerState.position }))
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    try {
      const base = (await page.locator('.stick-base').boundingBox())!
      expect(Math.hypot(base.x + base.width / 2 - at.x, base.y + base.height / 2 - at.y), 'the stick came to the thumb').toBeLessThan(4)
      await page.mouse.move(at.x, at.y - 30, { steps: 4 })
      await page.waitForFunction((a) => Math.hypot((window as any).__home.playerState.position.x - a.x, (window as any).__home.playerState.position.z - a.z) > 0.4, p0, {
        timeout: 60_000,
        polling: 250,
      })
    } finally {
      await page.mouse.up()
    }

    // drag on the scene turns the view; a second finger landing elsewhere does not make it jump
    const cdp = await context.newCDPSession(page)
    const touch = (type: string, touchPoints: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints } as any)
    // touch moves reach the page aligned to animation frames (and software rendering is slow): read the view
    // only after two frames, when every move sent so far has been handled
    const yaw = () => page.evaluate(() => new Promise<number>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve((window as any).__home.look.yaw as number)))))
    const y0 = await yaw()
    await touch('touchStart', [{ x: 220, y: 220, id: 1 }])
    for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: 220 + i * 12, y: 220, id: 1 }])
    const y1 = await yaw()
    expect(Math.abs(y1 - y0), 'dragging turned the view').toBeGreaterThan(0.05)
    await touch('touchStart', [
      { x: 292, y: 220, id: 1 },
      { x: 120, y: 420, id: 2 },
    ])
    await touch('touchMove', [
      { x: 292, y: 220, id: 1 },
      { x: 150, y: 430, id: 2 },
    ])
    const y2 = await yaw()
    expect(Math.abs(y2 - y1), 'a second finger leaves the view alone').toBeLessThan(0.01)
    await touch('touchEnd', [])

    // the action label: offered in front of the living-room screen, clear of the stick, and tapping it opens the screen
    await page.evaluate(() => {
      const h = (window as any).__home
      h.teleport(-3.5, 1.4, 4.8)
      h.look.yaw = Math.PI
      h.look.pitch = 0
    })
    await page.waitForFunction(() => (window as any).__home.useHome.getState().nearby?.id === 'screen-living', null, { timeout: 60_000, polling: 250 })
    const label = page.locator('.prompt')
    await expect(label).toBeVisible()
    const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    const ring = (await page.locator('.stick-base').boundingBox())!
    const tools = page.locator('.stick-tool')
    const toolBoxes = () => tools.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number }))
    expect(overlaps((await label.boundingBox())!, ring), 'label clear of the stick (portrait)').toBe(false)
    // the round action button shows what it does (a screen to watch), under the right thumb, clear of everything else
    const action = page.locator('.act-btn.main')
    await expect(action).toBeVisible()
    await expect(action).toHaveAttribute('data-verb', 'watch')
    const actionP = (await action.boundingBox())!
    const jumpP = (await page.locator('#ecctrl-virtual-button').boundingBox())!
    for (const [name, box] of [
      ['stick', ring],
      ['jump', jumpP],
      ['label', (await label.boundingBox())!],
    ] as const) {
      expect(overlaps(actionP, box), `action button clear of the ${name} (portrait)`).toBe(false)
    }
    expect(actionP.x + actionP.width <= 390 && actionP.y + actionP.height <= 720, 'action button on screen (portrait)').toBe(true)
    // the stick's buttons: 44 px, on screen, clear of the stick, the jump and action buttons and the label
    for (const [i, box] of (await toolBoxes()).entries()) {
      expect(box.width >= 44 && box.height >= 44, `stick button ${i} 44 px`).toBe(true)
      expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 720, `stick button ${i} on screen (portrait)`).toBe(true)
      for (const [name, other] of [
        ['stick', ring],
        ['jump', jumpP],
        ['action button', actionP],
        ['label', (await label.boundingBox())!],
      ] as const) {
        expect(overlaps(box, other), `stick button ${i} clear of the ${name} (portrait)`).toBe(false)
      }
    }
    await label.tap()
    await page.waitForFunction(() => (window as any).__home.useHome.getState().screen === 'screen-living', null, { timeout: 30_000, polling: 250 })
    await page.evaluate(() => (window as any).__home.useHome.getState().closeScreen())
    await page.waitForFunction(() => (window as any).__home.useHome.getState().screen === null, null, { timeout: 30_000, polling: 250 })

    // turned to landscape: controls re-measure, stay on screen, and the label stays clear of them
    await page.setViewportSize({ width: 800, height: 360 })
    await page.waitForFunction(() => (window as any).__home.useHome.getState().nearby?.id === 'screen-living', null, { timeout: 60_000, polling: 250 })
    await expect(label).toBeVisible()
    const view = { x: 0, y: 0, width: 800, height: 360 }
    const ringL = (await page.locator('.stick-base').boundingBox())!
    const jump = (await page.locator('#ecctrl-virtual-button').boundingBox())!
    const labelL = (await label.boundingBox())!
    const toolsL = await toolBoxes()
    for (const [name, box] of [['stick', ringL], ['jump', jump], ['label', labelL], ...toolsL.map((b, i) => [`stick button ${i}`, b] as const)] as const) {
      expect(box.x >= view.x && box.y >= view.y && box.x + box.width <= view.width && box.y + box.height <= view.height, `${name} on screen`).toBe(true)
    }
    expect(overlaps(labelL, ringL), 'label clear of the stick (landscape)').toBe(false)
    expect(overlaps(labelL, jump), 'label clear of the jump button (landscape)').toBe(false)
    for (const [i, box] of toolsL.entries()) {
      for (const [name, other] of [
        ['stick', ringL],
        ['jump', jump],
        ['label', labelL],
      ] as const)
        expect(overlaps(box, other), `stick button ${i} clear of the ${name} (landscape)`).toBe(false)
    }

    // on the farm: a ripe bed behind you shows on the round button as a hand with a lettuce; one tap turns you
    // round to it and harvests — and the smaller buttons beside it offer the next things within reach (a farm started
    // again starts on the farm: the scene goes there)
    await page.evaluate(() => (window as any).__home.farm.reset())
    await onMap(page, 'farm')
    await page.evaluate(() => {
      const h = (window as any).__home
      const f = h.farm
      f.plant(0, 'lettuce')
      for (let i = 0; i < 12; i++) {
        f.water(0)
        f.tick(5)
      }
      h.teleport(-1.2, 1.4, 9.0)
      h.look.yaw = -Math.PI / 2 // looking east, away from the bed, up at the sky
      h.look.pitch = 0.5
    })
    await page.waitForFunction(() => (window as any).__home.useHome.getState().nearby?.id === 'farm-bed-0', null, { timeout: 60_000, polling: 250 })
    await expect(action).toHaveAttribute('data-verb', 'pick')
    // the lettuce itself, big, with the verb's mark, and the word for what a press does
    await expect(action.locator('img.act-face-item')).toHaveCount(1)
    await expect(action.locator('.act-word')).toHaveText('Harvest')
    await expect(action.locator('.act-turn.back')).toHaveCount(1)
    // the label above it is no sentence: the lettuce and how many, ×4
    await expect(label.locator('.prompt-pic img')).toHaveCount(1)
    await expect(label.locator('.prompt-count')).toHaveText('×4')
    await expect(label.locator('.prompt-text')).toHaveCount(0)
    const buttons = await page.locator('.act-btn').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))
    expect(buttons.length, 'more things within reach').toBeGreaterThan(1)
    const jumpL = (await page.locator('#ecctrl-virtual-button').boundingBox())!
    const labelG = (await label.boundingBox())!
    for (const [i, box] of buttons.entries()) {
      expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= 800 && box.y + box.height <= 360, `action button ${i} on screen`).toBe(true)
      for (const [name, other] of [['stick', ringL], ['jump', jumpL], ['label', labelG], ...toolsL.map((b, k) => [`stick button ${k}`, b] as const)] as const) {
        expect(overlaps(box, other), `action button ${i} clear of the ${name} (landscape)`).toBe(false)
      }
      for (const [j, other] of buttons.entries()) if (j !== i) expect(overlaps(box, other), `action buttons ${i} and ${j} apart`).toBe(false)
    }
    // (pressed with the other thumb on the stick, as you walk: a browser makes no click of a second finger's tap)
    const onStick = { x: ringL.x + ringL.width / 2, y: ringL.y + ringL.height / 2, id: 1 }
    const main = (await action.boundingBox())!
    await touch('touchStart', [onStick])
    const press = { x: main.x + main.width / 2, y: main.y + main.height / 2, id: 2 }
    await touch('touchStart', [onStick, press])
    await touch('touchEnd', [press]) // (the finger that lifts; the thumb stays down)
    await page.waitForFunction(() => (window as any).__home.farm.state.inv.lettuce === 4, null, { timeout: 30_000, polling: 250 })
    await page.waitForFunction(
      () => {
        const y = (window as any).__home.look.yaw - Math.PI / 2
        return Math.abs(Math.atan2(Math.sin(y), Math.cos(y))) < 0.25
      },
      null,
      { timeout: 30_000, polling: 250 },
    )
    await touch('touchEnd', [])

    // the stick on the right (Settings → Stick side): the whole layout is its mirror image, and the stick still comes to
    // the thumb there
    await page.evaluate(() => (window as any).__home.settings.getState().update({ stickSide: 'right' }))
    const { zoneR, jumpR, toolsR } = await page.evaluate(() => {
      const box = (el: Element) => el.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number }
      return {
        zoneR: box(document.querySelector('.stick-zone')!),
        jumpR: box(document.querySelector('#ecctrl-virtual-button')!),
        toolsR: Array.from(document.querySelectorAll('.stick-tool'), box),
      }
    })
    expect(zoneR.x + zoneR.width, 'the stick on the right edge').toBeCloseTo(800, 0)
    expect(jumpR.x, 'the jump button mirrored').toBeCloseTo(800 - jumpL.x - jumpL.width, 0)
    for (const [k, b] of toolsR.entries()) expect(b.x > 400 && b.x + b.width <= 800 && !overlaps(b, jumpR), `stick button ${k} over the stick`).toBe(true)
    const thumbR = { x: zoneR.x + zoneR.width * 0.4, y: zoneR.y + zoneR.height * 0.7 }
    await touch('touchStart', [{ ...thumbR, id: 1 }])
    const baseR = (await page.locator('.stick-base').boundingBox())!
    await touch('touchEnd', [])
    expect(Math.hypot(baseR.x + baseR.width / 2 - thumbR.x, baseR.y + baseR.height / 2 - thumbR.y), 'the stick came to the right thumb').toBeLessThan(4)
    await page.evaluate(() => (window as any).__home.settings.getState().update({ stickSide: 'left' }))
    await expect.poll(async () => (await page.locator('.stick-zone').boundingBox())?.x, { message: 'the stick back on the left edge' }).toBe(0)

    // the buttons over the stick, out on the lawn by the gate, facing the lane (put there, and the eyes there: where
    // you are and where you look are then read from that spot)
    const stand = async () => {
      await page.evaluate(() => {
        const h = (window as any).__home
        h.teleport(6.0, 1.4, 8.6)
        h.look.yaw = Math.PI
        h.look.pitch = 0
      })
      await eyesAt(page, 6.0, 8.6)
    }
    const zoneL = (await page.locator('.stick-zone').boundingBox())!
    const thumb = { x: zoneL.x + zoneL.width * 0.5, y: zoneL.y + zoneL.height * 0.62 }
    // turn round: half a turn
    await stand()
    const t0 = await yaw()
    await tools.nth(2).tap()
    await page.waitForFunction((y0) => Math.abs((window as any).__home.look.yaw - y0 - Math.PI) < 0.05, t0, { timeout: 30_000, polling: 250 })
    // walk on by yourself: it walks until you take the stick
    await stand()
    const w0 = await page.evaluate(() => ({ ...(window as any).__home.playerState.position }))
    await tools.nth(1).tap()
    await expect(tools.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await page.waitForFunction((a) => Math.hypot((window as any).__home.playerState.position.x - a.x, (window as any).__home.playerState.position.z - a.z) > 0.4, w0, {
      timeout: 60_000,
      polling: 250,
    })
    await touch('touchStart', [{ ...thumb, id: 1 }])
    await touch('touchEnd', [])
    await expect(tools.nth(1)).toHaveAttribute('aria-pressed', 'false')
    // look where you walk: remembered; the stick held to the right then turns the view right, held back it does not
    await tools.nth(0).tap()
    await expect(tools.nth(0)).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('3d-home:settings:v1') ?? '{}').followMove)).toBe(true)
    // (from the stand with the view at rest, the stick pushed and held: where you stood and looked as it was pushed)
    const push = async (dx: number, dy: number) => {
      await stand()
      await viewAtRest(page)
      const from = { yaw: await yaw(), ...(await page.evaluate(() => ({ x: (window as any).__home.playerState.position.x as number, z: (window as any).__home.playerState.position.z as number }))) }
      await touch('touchStart', [{ ...thumb, id: 1 }])
      for (let i = 1; i <= 4; i++) await touch('touchMove', [{ x: thumb.x + (dx * i) / 4, y: thumb.y + (dy * i) / 4, id: 1 }])
      return from
    }
    // held to the right: until the view has turned right
    const right = await push(36, -12)
    await expect.poll(async () => (await yaw()) - right.yaw, { timeout: 60_000, message: 'the view turned right, towards where you walk' }).toBeLessThan(-0.2)
    await touch('touchEnd', [])
    // held back: a metre walked backwards (the view follows only a walk), and the view as it was
    const back = await push(0, 36)
    await page.waitForFunction((a) => Math.hypot((window as any).__home.playerState.position.x - a.x, (window as any).__home.playerState.position.z - a.z) > 1, back, { timeout: 60_000, polling: 100 })
    expect(Math.abs((await yaw()) - back.yaw), 'walking backwards keeps the view').toBeLessThan(0.01)
    await touch('touchEnd', [])
    await tools.nth(0).tap()
    await expect(tools.nth(0)).toHaveAttribute('aria-pressed', 'false')

    // the controls taught once on this device (src/settings.ts, learnt; src/ui/TouchControls.tsx): a new farm on its
    // steps, on a device that has not walked with the stick yet. On the first step nothing is taught (the farmer's tap
    // is) and the buttons over the stick wait; after it a ring breathes round the stick; a walk with it is learnt
    // (kept), the buttons come in where they always were, and a hand teaches the drag until the view is turned
    const learnt = () => page.evaluate(() => ({ ...(window as any).__home.settings.getState().learnt }))
    await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.reset()
      h.farm.steps.quiet(false)
      h.settings.getState().update({ learnt: { stick: false, look: false } })
      h.farm.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    })
    await stand()
    await expect(tools).toHaveCount(0)
    await expect(page.locator('.stick-teach')).toHaveCount(0)
    await page.evaluate(() => (window as any).__home.farm.plant(0, 'lettuce'))
    await expect(page.locator('.stick-teach')).toHaveCount(1, { timeout: 15_000 })
    await expect(page.locator('.look-teach')).toHaveCount(0)
    await touch('touchStart', [{ ...thumb, id: 1 }])
    for (let i = 1; i <= 4; i++) await touch('touchMove', [{ x: thumb.x, y: thumb.y - 9 * i, id: 1 }])
    // (the stick has taken the push — its ring no longer at rest —: that is the walk it learns from, once let go)
    await expect(page.locator('.stick-base')).not.toHaveAttribute('data-state', 'rest')
    await touch('touchEnd', [])
    await expect.poll(learnt, { timeout: 15_000 }).toEqual({ stick: true, look: false })
    expect(JSON.parse((await page.evaluate(() => localStorage.getItem('3d-home:settings:v1')))!).learnt).toEqual({ stick: true, look: false })
    await expect(tools).toHaveCount(3)
    await expect(page.locator('.stick-teach')).toHaveCount(0)
    await expect(page.locator('.look-teach')).toBeVisible()
    expect(
      (await toolBoxes()).map((b) => [Math.round(b.x), Math.round(b.y)]),
      'the buttons over the stick where they always were',
    ).toEqual(toolsL.map((b) => [Math.round(b.x), Math.round(b.y)]))
    await touch('touchStart', [{ x: 400, y: 160, id: 1 }])
    for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: 400 + i * 12, y: 160, id: 1 }])
    await touch('touchEnd', [])
    await expect.poll(learnt, { timeout: 15_000 }).toEqual({ stick: true, look: true })
    await expect(page.locator('.look-teach')).toHaveCount(0)
    await page.evaluate(() => (window as any).__home.farm.steps.quiet(true))

    expect(errors, errors.join('\n')).toEqual([])
    await context.close()
  })
})
