/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from 'node:fs'
import { test, expect, watchErrors, BASE } from './helpers'

// The sculpted models (src/models): the gallery page shows every one of them and runs the kit's checks on each (every
// piece holds on to its model, every model stands on its ground, in every variant and pose); in the game the herd,
// the flock, the hens, the queue and the garden are drawn with them — each a handful of instanced draws.

/** The gallery's entries, as src/models/gallery.ts lists them, in order (each entry's `id`; src/models/checks.test.ts holds
 *  this reading equal to GALLERY itself, and every entry to a check of MODEL_CHECKS). */
const GALLERY_IDS = [...fs.readFileSync(new URL('../../src/models/gallery.ts', import.meta.url), 'utf8').matchAll(/^ {4}id: '([\w-]+)',$/gm)].map((m) => m[1])

test.describe('sculpted models', () => {
  test('the model gallery shows every model', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 640, height: 360 }, baseURL: BASE })
    const page = await context.newPage()
    const errors: string[] = []
    watchErrors(page, errors)
    await page.goto('/?gallery&t=1')
    await page.waitForFunction(() => (window as any).__gallery?.ready, null, { timeout: 120_000, polling: 250 })
    // every entry draws something once the first frames have posed it
    await page.waitForFunction(() => (window as any).__gallery.entries.every((e: any) => e.triangles > 1000), null, { timeout: 60_000, polling: 250 })
    const entries = await page.evaluate(() => (window as any).__gallery.entries.map((e: any) => e.id))
    expect(entries).toEqual(GALLERY_IDS)
    // the checks catch a piece a centimetre off its model, and a model two centimetres above the ground
    expect(await page.evaluate(() => (window as any).__gallery.selfTest())).toEqual(['loose', 'open', 'floating'])
    // the kit's checks, on every model in every variant and pose: no piece apart from its model, nothing floating
    await page.waitForFunction(() => (window as any).__gallery.checks.done, null, { timeout: 120_000, polling: 500 })
    const issues = await page.evaluate(() => (window as any).__gallery.checks.issues as string[])
    expect(issues, issues.join('\n')).toEqual([])
    expect(errors).toEqual([])
    await context.close()
  })

  test('the farm is drawn with the sculpted animals, people and crops', async ({ game }) => {
    await game.ready('farm')
    const { page } = game
    await page.evaluate(() => {
      const f = (window as any).__home.farm
      f.reset()
      f.state.coins = 5000
      f.state.started = true
      f.buy('cow')
      f.buy('sheep')
      f.buy('hen')
      f.state.beds.forEach((b: any) => (b.built = true))
      ;['lettuce', 'carrot', 'strawberry', 'tomato', 'corn', 'pumpkin'].forEach((crop, i) => {
        if (f.plant(i, crop)) f.state.beds[i].growth = 1e6 // ripe
      })
      f.state.producers.tree.stock[0] = 3
      f.state.producers.hens.stock[0] = 2
      for (let i = 0; i < 3; i++) f.spawnVisitor({ queued: true })
    })
    // look at the garden from the path, so every group has been drawn
    await game.teleport(3.0, 1.4, 7.6, Math.PI, -0.1)
    await page.waitForTimeout(2000)
    // each crowd draws only the models in view (src/lib/visibility), and the sheep's fold is behind you: count what every
    // crowd puts, the drawing pass off for a frame
    await page.evaluate(() => ((window as any).__home.view.on = false))
    await page.waitForFunction(
      () => (window as any).__home.view.stats.renders > 0 && (window as any).__home.scene.getObjectByName('sheep')?.children.some((m: any) => m.isInstancedMesh && m.count > 0),
      null,
      {
        timeout: 30_000,
        polling: 250,
      },
    )
    const drawn = await page.evaluate(() => {
      const h = (window as any).__home
      const out: Record<string, Record<string, number>> = {}
      for (const name of ['cows', 'sheep', 'chickens', 'people', 'crops']) {
        const g = h.scene.getObjectByName(name)
        if (!g) continue
        out[name] = {}
        // a part's instances drawn whole and as its lighter copies (`-lod1`, `-lod2`: src/lib/sculpt/lod.ts) together
        for (const m of g.children) {
          if (!m.isInstancedMesh || m.count === 0) continue
          const part = m.name.replace(`${name}-`, '').replace(/-lod\d+$/, '')
          out[name][part] = (out[name][part] ?? 0) + m.count
        }
      }
      h.view.on = true
      // the market's people are drawn in the same crowd: the manager at his desk, the contractor at his window in his
      // hours, the estate agent at his desk in the office's (seated), any shoppers about (read with the counts: they
      // come and go as the farm ticks)
      const f = h.farm
      const guests = [f.managerNow?.(), f.contractorNow?.(), f.estateAgentNow?.(), ...(f.shoppersNow?.() ?? [])].filter(Boolean)
      out.guests = { all: guests.length, bare: guests.filter((w: any) => w.look?.basket === false).length, seated: guests.filter((w: any) => w.look?.seated).length }
      // and the people out on the street and in the park, those near enough for the haze to show them
      // (src/farm/strollPeople.ts): some with no basket, some with the seated legs
      out.strollers = { ...h.strollers.drawn() }
      return out
    })
    // two cows (one in each of two coats), three sheep, three hens and the rooster
    expect(drawn.cows?.body0).toBe(1)
    expect(drawn.cows?.body1).toBe(1)
    expect((drawn.cows?.front0 ?? 0) + (drawn.cows?.front1 ?? 0)).toBe(4)
    expect(drawn.sheep?.fleece).toBe(3)
    expect(drawn.sheep?.hind).toBe(6)
    expect(drawn.chickens?.henBody).toBe(3)
    expect(drawn.chickens?.roosterBody).toBe(1)
    // three buyers, each in one of the hair styles, and the tractor's driver (drawn with them, seated: his legs are
    // the seated ones, his right hand has no basket); and the market's people (the estate agent's legs seated too)
    const people = 4 + drawn.guests.all + drawn.strollers.all
    expect(drawn.people?.torso).toBe(people)
    // (a head is one of two: a softer face for women)
    expect((drawn.people?.head ?? 0) + (drawn.people?.headF ?? 0)).toBe(people)
    expect(['hairShort', 'hairLong', 'hairBun', 'hairCurly', 'hairPony'].reduce((n, part) => n + (drawn.people?.[part] ?? 0), 0)).toBe(people)
    expect(drawn.guests.seated, 'the estate agent at his desk at noon').toBe(1)
    expect(drawn.people?.thighSeated).toBe(2 + 2 * drawn.guests.seated + 2 * drawn.strollers.seated)
    expect(drawn.people?.forearmL, 'a left forearm for everyone drawn').toBe(people)
    expect((drawn.people?.forearmR ?? 0) + (drawn.people?.forearmRBare ?? 0), 'a right forearm for everyone drawn').toBe(people)
    expect(drawn.people?.forearmRBare).toBe(1 + drawn.guests.bare + drawn.strollers.bare)
    // ripe crops: tomatoes on the vine, strawberries, pumpkins, carrots' fronds; lemons and eggs
    for (const part of ['lettuceLeaf', 'lettuceHeart', 'frond', 'carrotTop', 'trefoil', 'strawberry', 'tomatoLeaf', 'tomato', 'stalk', 'grassBlade', 'cob', 'pumpkinLeaf', 'pumpkin', 'lemon', 'egg']) {
      expect(drawn.crops?.[part] ?? 0, `crops: ${part}`).toBeGreaterThan(0)
    }
    expect(game.errors).toEqual([])
  })
})
