/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { CORNER, CORNER_EACH, CORNER_SEATS, CORNER_STEPS, CORNER_WHOLE } from '../../src/data/corner'
import { FARM_START, expect, onMap, test, yawTo } from './helpers'

// The old corner of the brook's park (src/data/corner.ts, src/farm/Corner.tsx): found on the round path, brought back
// with fifteen presses of the action button, each of which changes what stands there; then it is a place to sit, and
// the button is gone. No pixel is read here: how it looks is src/models/corner.ts's, its weight and its checks the
// unit tests'; what it may not touch (coins, XP) src/farm/state.corner.test.ts's.

/** On the round path at its bend, the corner before you. */
const PATH = { x: -39.4, z: 36.2 }

const now = (page: Page) =>
  page.evaluate(() => {
    const h = (window as any).__home
    const s = h.useHome.getState()
    const group = h.scene.getObjectByName('park-corner')
    const meshes: { name: string; triangles: number }[] = []
    group.traverseVisible((o: any) => {
      if (o.isMesh && o.count !== 0) meshes.push({ name: o.name, triangles: (o.geometry.index?.count ?? 0) / 3 })
    })
    return {
      presses: h.farm.state.corner as number,
      near: (s.nearby?.id === 'corner' ? { label: s.nearby.label, word: s.nearby.icon?.word } : null) as { label: string; word: string } | null,
      toast: (s.toast?.text ?? null) as string | null,
      marks: (s.compass as { id: string }[]).map((m) => m.id),
      meshes,
    }
  })

test.describe("the park's old corner", () => {
  test('found on the path, no mark leading to it; fifteen presses bring it back, each step with its words and a line at its end; then nothing is left to press', async ({ game }) => {
    test.setTimeout(300_000)
    await game.ready('farm')
    const { page } = game
    await page.evaluate(() => {
      const h = (window as any).__home
      h.farm.reset()
      h.farm.setHour(12)
      h.farm.freezeDay(true)
    })
    // from the farm's start: not drawn (the haze hides it), not offered, and no mark on the compass
    await page.waitForFunction(() => !(window as any).__home.corner.shown(), null, { timeout: 30_000 })
    expect((await now(page)).marks).not.toContain('corner')
    await game.teleport(PATH.x, 1.4, PATH.z, yawTo(PATH.x, PATH.z, CORNER.x, CORNER.z), -0.2)
    await page.waitForFunction(() => (window as any).__home.corner.shown() && (window as any).__home.useHome.getState().nearby?.id === 'corner', null, { timeout: 60_000 })
    expect((await now(page)).marks).not.toContain('corner')

    const before = JSON.stringify((await now(page)).meshes)
    for (let k = 0; k < CORNER_WHOLE; k++) {
      const step = CORNER_STEPS[Math.floor(k / CORNER_EACH)]
      await page.waitForFunction((label) => (window as any).__home.useHome.getState().nearby?.label === label, step.label, { timeout: 30_000 })
      expect((await now(page)).near).toEqual({ label: step.label, word: step.word })
      await page.keyboard.press('KeyE')
      await page.waitForFunction((n) => (window as any).__home.farm.state.corner === n, k + 1, { timeout: 30_000 })
      if ((k + 1) % CORNER_EACH === 0) expect((await now(page)).toast).toBe(step.done)
    }
    // what is drawn is another corner, in few draws (its own meshes, the shadows, and its light at night)
    await page.waitForFunction(
      (was) => {
        const group = (window as any).__home.scene.getObjectByName('park-corner')
        const meshes: any[] = []
        group.traverseVisible((o: any) => {
          if (o.isMesh && o.count !== 0) meshes.push({ name: o.name, triangles: (o.geometry.index?.count ?? 0) / 3 })
        })
        return JSON.stringify(meshes) !== was
      },
      before,
      { timeout: 30_000 },
    )
    const done = await now(page)
    expect(done.meshes.length, JSON.stringify(done.meshes)).toBeLessThanOrEqual(5)
    // finished: nothing offered, and a press does nothing
    await page.waitForFunction(() => (window as any).__home.useHome.getState().nearby?.id !== 'corner', null, { timeout: 30_000 })
    await page.keyboard.press('KeyE')
    expect(await page.evaluate(() => (window as any).__home.farm.state.corner)).toBe(CORNER_WHOLE)
    // and from the next morning on the people of the park sit there: they learn of it in the small hours, nobody out
    const sat = () =>
      page.evaluate((seats) => {
        const people = (window as any).__home.strollers
        let n = 0
        for (let h = 8; h <= 19; h += 0.25) {
          people.hour(h)
          for (const o of people.now()) if (seats.some((q) => Math.hypot(q.x - o.x, q.z - o.z) < 0.45)) n++
        }
        return n
      }, CORNER_SEATS)
    expect(await sat()).toBe(0)
    await page.evaluate(() => (window as any).__home.strollers.hour(3.5))
    expect(await sat()).toBeGreaterThan(0)
    // the house and back: as it was left
    await onMap(page, 'home')
    await onMap(page, 'farm')
    expect(await page.evaluate(() => (window as any).__home.farm.state.corner)).toBe(CORNER_WHOLE)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })

  test('what stands there has a body; there is a way to it from the farm and room to stand on its stones', async ({ game }) => {
    test.setTimeout(240_000)
    await game.ready('farm')
    const { page } = game
    const found = await page.evaluate(
      ([seats, middle, start]) => {
        const h = (window as any).__home
        h.farm.reset()
        const { world, rapier } = h.physics
        const flags = rapier.QueryFilterFlags.ONLY_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS
        const still = { x: 0, y: 0, z: 0, w: 1 }
        const hit = (x: number, y: number, z: number, shape: any) => !!world.intersectionWithShape({ x, y, z }, still, shape, flags)
        return {
          seats: seats.map((s) => hit(s.x, 0.3, s.z, new rapier.Ball(0.05))),
          stones: hit(middle.x, 0.75, middle.z, new rapier.Capsule(0.35, 0.3)),
          way: !!h.walk.plan('corner', { x: start.x, z: start.z })?.found,
        }
      },
      [CORNER_SEATS, CORNER, FARM_START] as const,
    )
    expect(found).toEqual({ seats: [true, true, true, true], stones: false, way: true })
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })
})
