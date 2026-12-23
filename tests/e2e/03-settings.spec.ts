/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, bootApp } from './helpers'

test.describe('settings', () => {
  test('Esc opens the drawer; a toggle persists across reload', async ({ game }) => {
    await game.ready()
    const { page } = game
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => (window as any).__home.useHome.getState().settingsOpen === true, null, { timeout: 30_000 })
    const toggle = page.locator('#set-cinema')
    await expect(toggle).toBeVisible()
    const was = (await toggle.getAttribute('aria-checked')) === 'true'
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-checked', String(!was))
    const stored = await page.evaluate(() => localStorage.getItem('3d-home:settings:v1'))
    expect(JSON.parse(stored!).cinema).toBe(!was)

    await bootApp(page) // loads the page afresh
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => (window as any).__home.useHome.getState().settingsOpen === true, null, { timeout: 30_000 })
    await expect(page.locator('#set-cinema')).toHaveAttribute('aria-checked', String(!was))

    // restore the default so later tests start clean
    await page.locator('#set-cinema').click()
    await expect(page.locator('#set-cinema')).toHaveAttribute('aria-checked', String(was))
  })

  test('three volumes: effects and ambience under the main one set their buses and persist; the drawer steps the room tone back', async ({ game }) => {
    await game.ready()
    const { page } = game
    const audio = () => page.evaluate(() => (window as any).__home.audio())
    const drawer = (open: boolean) => page.waitForFunction((open) => (window as any).__home.useHome.getState().settingsOpen === open, open, { timeout: 30_000 })
    // a key opens the drawer (and, a gesture, unlocks the sound: browsers start audio only on one)
    await page.keyboard.press('Escape')
    await drawer(true)
    await page.waitForFunction(() => (window as any).__home.audio?.() != null, null, { timeout: 10_000 })
    // the drawer has your attention: the room tone steps back, the effects and the music do not
    let a = await audio()
    expect(a.buses.amb.duck).toBe(-7)
    expect([a.buses.sfx.duck, a.buses.music.duck]).toEqual([0, 0])
    // effects to 40 % and ambience to 60 % with the keys, as a player can (each step 5 %)
    const slide = async (id: string, to: number) => {
      const el = page.locator(id)
      await el.focus()
      await page.keyboard.press('End')
      for (let v = 100; v > to; v -= 5) await page.keyboard.press('ArrowLeft')
      await expect(el).toHaveValue(String(to))
    }
    await slide('#set-effects', 40)
    await slide('#set-ambience', 60)
    const stored = JSON.parse((await page.evaluate(() => localStorage.getItem('3d-home:settings:v1')))!)
    expect([stored.effectsVolume, stored.ambienceVolume]).toEqual([0.4, 0.6])
    a = await audio()
    expect(a.buses.sfx.volume).toBe(0.4)
    expect(a.buses.sfx.gain).toBeCloseTo(0.16, 6)
    expect(a.buses.amb.volume).toBe(0.6)
    expect(a.buses.amb.gain).toBeCloseTo(0.36, 6)
    expect(a.buses.music.volume).toBe(stored.musicVolume)
    expect(a.volume).toBe(stored.volume)

    // a reload keeps them, in the sliders and in the buses
    await bootApp(page)
    await page.keyboard.press('Escape')
    await drawer(true)
    await expect(page.locator('#set-effects')).toHaveValue('40')
    await expect(page.locator('#set-ambience')).toHaveValue('60')
    await page.waitForFunction(() => (window as any).__home.audio?.()?.buses.sfx.volume === 0.4, null, { timeout: 10_000 })

    // back to full (later tests start clean), and the drawer closed (its button: Esc in a slider is the slider's) lets
    // the room tone come again
    await slide('#set-effects', 100)
    await slide('#set-ambience', 100)
    await page.getByRole('button', { name: 'Close (Esc)' }).click()
    await drawer(false)
    a = await audio()
    expect([a.buses.sfx.volume, a.buses.amb.volume, a.buses.amb.duck]).toEqual([1, 1, 0])
  })

  test('less motion: chosen in Settings, nothing flies or animates and walking sway is off; it persists, and off brings motion back', async ({ game }) => {
    // on the farm: its compass opens with a move, and its particles play
    await game.ready('farm')
    const { page } = game
    const drawer = async (open: boolean) => {
      if (open) await page.keyboard.press('Escape')
      else await page.getByRole('button', { name: 'Close (Esc)' }).click()
      await page.waitForFunction((open) => (window as any).__home.useHome.getState().settingsOpen === open, open, { timeout: 30_000 })
    }
    // what moves, read at once: <html data-motion>, the compass strip's opening, the stored choice, walking sway, and
    // whether the particles' engine is up (it goes under less motion)
    const look = async () => {
      // (the compass stands at the top on the farm: wait for it, as it mounts with the map)
      await expect(page.locator('.compass-strip')).toHaveCount(1, { timeout: 30_000 })
      return page.evaluate(() => {
        const strip = document.querySelector('.compass-strip')
        return {
          marked: document.documentElement.dataset.motion === 'less',
          compass: strip ? getComputedStyle(strip).animationName : null,
          motion: JSON.parse(localStorage.getItem('3d-home:settings:v1') ?? '{}').motion ?? 'device',
          sway: (window as any).__home.settings.getState().headBob as boolean,
        }
      })
    }
    const fxUp = (up: boolean) => page.waitForFunction((up) => (window as any).__home.fx?.stats.loaded === up, up, { timeout: 60_000 })
    await fxUp(true)
    expect(await look()).toEqual({ marked: false, compass: 'compass-open', motion: 'device', sway: true })

    await drawer(true)
    const row = page.locator('#set-motion')
    await expect(row).toHaveAttribute('aria-checked', 'false')
    await expect(page.getByText('Follows your device')).toBeVisible()
    await row.click()
    await expect(row).toHaveAttribute('aria-checked', 'true')
    await drawer(false)
    expect(await look()).toEqual({ marked: true, compass: 'none', motion: 'less', sway: false })
    // the particles' engine goes, and an effect asked for starts nothing
    await fxUp(false)
    const started = await page.evaluate(() => {
      const fx = (window as any).__home.fx
      fx.play('water', 0, 0.4, 0)
      return fx.stats.started as number
    })
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => (window as any).__home.fx.stats.started)).toBe(started)

    // a reload keeps it, still from the first frame
    await bootApp(page)
    expect(await look()).toMatchObject({ marked: true, compass: 'none', motion: 'less' })
    await drawer(true)
    await expect(page.locator('#set-motion')).toHaveAttribute('aria-checked', 'true')

    // off: full motion, walking sway back, the particles again
    await page.locator('#set-motion').click()
    await expect(page.locator('#set-motion')).toHaveAttribute('aria-checked', 'false')
    await drawer(false)
    expect(await look()).toEqual({ marked: false, compass: 'compass-open', motion: 'full', sway: true })
    await fxUp(true)
    const before = await page.evaluate(() => {
      const fx = (window as any).__home.fx
      fx.play('water', 0, 0.4, 0)
      return fx.stats.started as number
    })
    await page.waitForFunction((n) => (window as any).__home.fx.stats.started > n, before, { timeout: 30_000, polling: 100 })

    // left to the device again, as later tests expect
    await page.evaluate(() => (window as any).__home.settings.getState().update({ motion: 'device', headBob: true }))
    expect(await look()).toEqual({ marked: false, compass: 'compass-open', motion: 'device', sway: true })
  })

  test('interface size: chosen in Settings, the whole interface grows from its one root size, as far as the screen lets it; kept, and medium again as drawn', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    const root = () => page.evaluate(() => ({ px: parseFloat(getComputedStyle(document.documentElement).fontSize), size: (window as any).__home.settings.getState().uiSize as string }))
    const pick = async (name: string) => {
      await page.getByRole('radiogroup', { name: 'Interface size' }).getByRole('radio', { name }).click()
    }
    expect(await root()).toEqual({ px: 16, size: 'medium' })
    // a screen with room: every size is what it says (16 px × 1.25 for Larger), and a panel's words grow with it
    await page.setViewportSize({ width: 1280, height: 800 })
    try {
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => (window as any).__home.useHome.getState().settingsOpen === true, null, { timeout: 30_000 })
      const heading = page.locator('.farm-panel').first()
      const words = () => heading.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
      const before = await words()
      await pick('Larger')
      await expect.poll(root, { timeout: 10_000 }).toEqual({ px: 20, size: 'larger' })
      expect(await words()).toBeCloseTo(before * 1.25, 1)
      await expect(page.locator('.settings-panel, .farm-panel').getByText('125%')).toBeVisible()
      // a phone's 390 px: it grows only as far as leaves 320 px on its short side
      await page.setViewportSize({ width: 390, height: 844 })
      await expect.poll(async () => (await root()).px, { timeout: 10_000 }).toBeCloseTo((16 * 390) / 320, 1)
      await page.setViewportSize({ width: 1280, height: 800 })
      await pick('Small')
      await expect.poll(root, { timeout: 10_000 }).toEqual({ px: 14.4, size: 'small' })
    } finally {
      await pick('Medium')
      await expect.poll(root, { timeout: 10_000 }).toEqual({ px: 16, size: 'medium' })
      await page.getByRole('button', { name: 'Close (Esc)' }).click()
      await page.setViewportSize({ width: 640, height: 360 })
    }
  })

  test('graphics: a quality picked, each switch says what it costs; one set by hand stays over the quality and says so, and Clear lets it go', async ({ game }) => {
    // Settings → Graphics (src/lib/graphics.ts): the rows are GFX_ROWS, heaviest first; the scene draws with the result
    await game.ready('farm')
    const { page } = game
    const picks = () => page.evaluate(() => (window as any).__home.settings.getState().gfx as Record<string, unknown>)
    /** What the scene draws with: the edges' pass in the film look, whether the sun casts, the tier. */
    const scene = () =>
      page.evaluate(() => {
        const h = (window as any).__home
        let casts = false
        h.scene.traverse((o: any) => {
          if (o.isDirectionalLight) casts = o.castShadow
        })
        const smooth = h.composer.passes.some((p: any) => (p.effects ?? []).some((e: any) => /SMAA|FXAA/.test(e.name)))
        return { casts, smooth, quality: h.useHome.getState().quality as string }
      })
    const group = (name: string) => page.getByRole('radiogroup', { name })
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => (window as any).__home.useHome.getState().settingsOpen === true, null, { timeout: 30_000 })
    try {
      // the row at the drawer's top jumps to a section: the graphics, four sections down
      await expect(page.locator('#sec-graphics h3')).not.toBeInViewport()
      await page.getByRole('navigation', { name: 'Jump to' }).getByRole('button', { name: 'Graphics' }).click()
      await expect(page.locator('#sec-graphics h3')).toBeInViewport()
      // the shared page is pinned to the lowest quality: Fast, as the row shows it; nothing set by hand
      await expect(group('Quality').getByRole('radio', { name: 'Fast' })).toBeChecked()
      expect(await picks()).toEqual({})
      expect(await scene()).toEqual({ casts: true, smooth: false, quality: 'low' })
      await expect(page.locator('#gfx-clear')).toHaveCount(0)
      // every switch a row with what it costs beside its name, heaviest first
      const rows = await page
        .locator('.settings-sheet .row:has(.tag.cost)')
        .evaluateAll((els) => els.map((e) => [e.querySelector('.row-label')!.firstChild!.textContent, e.querySelector('.tag.cost')!.textContent]))
      expect(rows.slice(0, 6)).toEqual([
        ['Sharpness', 'Heavy'],
        ['Shadows', 'Heavy'],
        ['Soft shading', 'Heavy'],
        ['Lamp light', 'Medium'],
        ['Smooth edges', 'Medium'],
        ['Glow', 'Medium'],
      ])
      // set by hand: the shadows off, the edges smoothed. The scene follows, the rows say whose they are
      await group('Shadows').getByRole('radio', { name: 'Off' }).click()
      await page.locator('#gfx-smooth').click()
      expect(await picks()).toEqual({ shadows: 'off', smooth: true })
      // (the shaders without shadows are compiled before they are switched to: long, on the software renderer)
      await expect.poll(scene, { timeout: 90_000 }).toEqual({ casts: false, smooth: true, quality: 'low' })
      await expect(page.locator('.settings-sheet')).toContainText('2 switches set by you')
      await expect(page.locator('.settings-sheet .row', { hasText: 'Shadows' })).toContainText('set by you')
      // put back to what the quality gives: no longer set by hand
      await page.locator('#gfx-smooth').click()
      expect(await picks()).toEqual({ shadows: 'off' })
      await expect(page.locator('.settings-sheet')).toContainText('1 switch set by you')
      // kept across a visit
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('3d-home:settings:v1') ?? '{}').gfx)).toEqual({ shadows: 'off' })
      // another quality picked is that quality as it is: what was set by hand is let go
      await group('Quality').getByRole('radio', { name: 'Balanced' }).click()
      expect(await picks()).toEqual({})
      await expect.poll(scene, { timeout: 30_000 }).toMatchObject({ casts: true, quality: 'medium' })
      // Clear does the same and keeps the quality
      await group('Lamp light').getByRole('radio', { name: '8' }).click()
      expect(await picks()).toEqual({ lamps: 'many' })
      await page.locator('#gfx-clear').click()
      expect(await picks()).toEqual({})
      await expect(group('Quality').getByRole('radio', { name: 'Balanced' })).toBeChecked()
    } finally {
      // the shared page as it was: the lowest quality, nothing set by hand
      await page.evaluate(() => {
        const h = (window as any).__home
        h.settings.getState().update({ gfx: {} })
        h.useHome.getState().setQuality('low')
      })
      await page.getByRole('button', { name: 'Close (Esc)' }).click()
    }
    await expect.poll(scene, { timeout: 30_000 }).toEqual({ casts: true, smooth: false, quality: 'low' })
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('Show the tips again: a young farm that skipped its first steps has them back from Settings, where it was', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    const drawer = async (open: boolean) => {
      if (open) await page.keyboard.press('Escape')
      await page.waitForFunction((open) => (window as any).__home.useHome.getState().settingsOpen === open, open, { timeout: 30_000 })
    }
    const record = () => page.evaluate(() => (window as any).__home.farm.steps.record() as { step: number; over: boolean })
    // a new farm, its steps running (as src/farm/firstSteps.ts plays them): nothing to bring back
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.reset()
      f.steps.quiet(false)
      f.useFarm.setState((s: any) => ({ rev: s.rev + 1 }))
    })
    await expect(page.locator('.step-hint')).toBeVisible({ timeout: 30_000 })
    await drawer(true)
    await expect(page.locator('#set-tips')).toHaveCount(0)
    await page.getByRole('button', { name: 'Close (Esc)' }).click()
    await drawer(false)
    // skipped: gone, and Settings offers them again
    await page.evaluate(() => (window as any).__home.farm.steps.skip())
    await expect(page.locator('.step-hint')).toHaveCount(0)
    expect(await record()).toMatchObject({ step: 0, over: true })
    await drawer(true)
    await page.locator('#set-tips').click()
    // back on the step they were skipped at, the drawer closed so the hint shows; offered no more
    await drawer(false)
    expect(await record()).toMatchObject({ step: 0, over: false })
    await expect(page.locator('.step-hint')).toBeVisible({ timeout: 30_000 })
    await drawer(true)
    await expect(page.locator('#set-tips')).toHaveCount(0)
    await page.getByRole('button', { name: 'Close (Esc)' }).click()
    await drawer(false)
  })

  // The phone mix (src/audio/measure.ts): every sound the player causes rendered offline at full size, as the game
  // plays it. `SOUND_MEASURE=1` prints the table without the checks (as BUDGET_MEASURE does for the drawing budget).
  test('the phone mix: every sound the player causes carries on a phone’s speaker, peaks under −1 dBFS and sits at its family’s loudness', async ({ game }) => {
    await game.ready()
    const rows: { kind: string; family: string; peak: number; loud: number; band: number; seconds: number; faults: string[] }[] = await game.page.evaluate(() => (window as any).__home.audio.measure())
    const head = ['sound', 'family', 'peak dBFS', 'LUFS', 'in 0.5–4 kHz', 's', 'faults']
    const lines = rows.map((r) => [r.kind, r.family, r.peak.toFixed(1), r.loud.toFixed(1), `${Math.round(r.band * 100)} %`, r.seconds.toFixed(2), r.faults.join('; ')])
    const widths = head.map((h, i) => Math.max(h.length, ...lines.map((l) => l[i].length)))
    const fmt = (l: string[]) => `| ${l.map((c, i) => c.padEnd(widths[i])).join(' | ')} |`
    if (process.env.SOUND_MEASURE) {
      console.log([fmt(head), fmt(widths.map((w) => '-'.repeat(w))), ...lines.map(fmt)].join('\n'))
      return
    }
    // (which sounds the player causes is src/audio/measure.test.ts's: here they are all there and each is held)
    expect(rows.length).toBeGreaterThan(25)
    expect(new Set(rows.map((r) => r.kind)).size).toBe(rows.length)
    expect(rows.filter((r) => r.faults.length).map((r) => `${r.kind}: ${r.faults.join('; ')}`)).toEqual([])
  })
})
