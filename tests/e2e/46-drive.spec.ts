/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test'
import { test, expect } from './helpers'
import { ARRIVE } from '../../src/data/maps'
import { GRID } from '../../src/drive/circuit'

// Driving (src/drive): the track is a third map, where you sit in a vehicle from the moment it comes in until you
// leave. The car's sheet drives you there; the vehicle is a body of the game's own physics, told what the driver asks
// once a physics step, so it drives the same at any frame rate; Leave drives you back, on your feet again.

const settled = (page: Page, map: 'home' | 'farm' | 'track') =>
  page.waitForFunction(
    (map) => {
      const s = (window as any).__home.useHome.getState()
      return s.map === map && s.mapReady && !s.curtain
    },
    map,
    { timeout: 180_000, polling: 100 },
  )
/** No film on the drives of a test (the film has its own spec, 29-maps); the returned function puts the game's back. */
const noFilm = (page: Page) => page.evaluate(() => void ((window as any).__noFilm ??= (window as any).__home.maps.setDriveFilm(async () => {})))
const filmAgain = (page: Page) =>
  page.evaluate(() => {
    ;(window as any).__noFilm?.()
    ;(window as any).__noFilm = null
  })
const driving = (page: Page) =>
  page.evaluate(() => {
    const h = (window as any).__home
    const s = h.useHome.getState()
    return { map: s.map, place: h.farm.state.place, body: h.ecctrl().body.isEnabled(), you: { ...h.playerState.position }, actions: s.actions.length, ...h.drive.state() }
  })

test.describe('driving', () => {
  test.afterEach(async ({ game }) => {
    await filmAgain(game.page)
  })

  test('the car drives you to the track: you sit in it, it drives by the keys, and Leave brings you back on your feet', async ({ game }) => {
    test.setTimeout(600_000)
    const { page } = game
    await game.ready('farm')
    await noFilm(page)
    await page.evaluate(() => (window as any).__home.useHome.getState().openPanel({ kind: 'car' }))
    await page.getByRole('button', { name: 'Drive to the track' }).click()
    await settled(page, 'track')
    await page.waitForFunction(() => (window as any).__home.drive?.state().grounded === 4)
    const sat = await driving(page)
    expect(sat.place).toBe('track')
    expect(sat.on).toBe(true)
    // the walking body is out of the world, and you are where the car is: on the grid, on its four wheels
    expect(sat.body).toBe(false)
    expect(Math.hypot(sat.pose.x - GRID.x, sat.pose.z - GRID.z)).toBeLessThan(0.3)
    expect(Math.hypot(sat.you.x - sat.pose.x, sat.you.z - sat.pose.z)).toBeLessThan(0.3)
    expect(sat.pose.up).toBeGreaterThan(0.99)
    expect(sat.actions).toBe(0)
    await expect(page.locator('.run-chip')).toBeVisible()

    // the pedal: it pulls away along the straight (+x), and the brake stops it
    await page.keyboard.down('KeyW')
    await page.waitForFunction(() => (window as any).__home.drive.state().speed > 6, null, { timeout: 60_000 })
    await page.keyboard.up('KeyW')
    const went = await driving(page)
    expect(went.pose.x).toBeGreaterThan(GRID.x + 3)
    expect(Math.abs(went.pose.z - GRID.z)).toBeLessThan(0.5)
    await page.keyboard.down('Space')
    await page.waitForFunction(() => Math.abs((window as any).__home.drive.state().speed) < 0.05, null, { timeout: 60_000 })
    await page.keyboard.up('Space')

    // Leave: back to the farm, out of the car where a drive there always ends, walking
    await page.getByRole('button', { name: 'Leave the track' }).click()
    await settled(page, 'farm')
    await page.waitForFunction(() => (window as any).__home.ecctrl().body.isEnabled())
    const back = await driving(page).catch(() => null)
    const now = await page.evaluate(() => {
      const h = (window as any).__home
      return { place: h.farm.state.place, on: h.drive.seat.on, body: h.ecctrl().body.isEnabled(), at: { ...h.playerState.position } }
    })
    expect(back === null || back.on === false).toBe(true)
    expect(now).toMatchObject({ place: 'farm', on: false, body: true })
    await page.waitForFunction((at) => Math.hypot((window as any).__home.playerState.position.x - at.x, (window as any).__home.playerState.position.z - at.z) < 1.5, ARRIVE.farm, { timeout: 30_000 })
    await expect(page.locator('.run-chip')).toHaveCount(0)
  })
})
