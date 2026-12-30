import { groundKeptFrom, placesAwayFrom } from './layout'
import { machineLevel } from './machineView'
import { priceBoosts, priceEvents } from './prices'
import { farm, placesAway, saveNow, switchesByPage, writeWith } from './state/core'
import { dayFactor } from './state/day'
import { load, resumeFrom, startSlot, writeSlot } from './state/save'
import { forPlay } from '../admin/source'
import { applyPrices } from './priceBook'
import { applyEvents } from './week'
import { stepsByPage } from './state/steps'
import { chestsGround } from './state/chests'

// The farm's state: one import for the whole game (`./state`), its parts in src/farm/state/, one module an area. The
// farm runs on a plain object that the scene reads every frame (growth, water, people walking), so nothing re-renders
// 60 times a second; anything the interface shows changes in steps (planted, thirsty, ripe, sold), and each step bumps
// `useFarm`'s revision so the panels and the HUD redraw.
//
// A module holds functions and its own few values: none reads the farm, or calls into another, as it loads. The farm is
// read from its save once, here, in start(), after every module is in. A new module is one line below.

export * from './state/core'
export * from './state/rewards'
export * from './state/levels'
export * from './state/stores'
export * from './state/ladders'
export * from './state/beds'
export * from './state/producers'
export * from './state/machines'
export * from './state/ready'
export * from './state/shop'
export * from './state/decor'
export * from './state/buyers'
export * from './state/orders'
export * from './state/contractor'
export * from './state/day'
export * from './state/market'
export * from './state/steps'
export * from './state/daily'
export * from './state/tick'
export * from './state/away'
export * from './state/save'
export * from './state/season'
export * from './state/ledger'
export * from './state/neighbours'
export * from './state/album'
export * from './state/seasonRoad'
export * from './state/charm'
export * from './state/car'
export * from './state/special'
export * from './state/chests'
export * from './state/corner'
export * from './state/wilds'

/**
 * The farm as the page opens, once: this device's settings put in, the switches as the page has them (the week's events, the levels' locks, the first
 * steps: off where the game is tested), the slot this device played last read and made safe into the farm, the prices
 * told the machines' levels and the lucky draw, the layout told which machines are not on the farm, the farm written
 * into its slot as it changes and as the page hides, and then the line at the gate as it was left and the time since it
 * was saved played on.
 */
function start() {
  // what the admin dashboard set on this device (`?admin`: the settings document, src/admin/source.ts), to try it in
  // play: the prices changed and the week's events changed. Nothing of it where the game is tested (`forPlay`)
  const settings = forPlay()
  applyPrices(settings.prices)
  applyEvents(settings.events)
  switchesByPage()
  stepsByPage()
  startSlot()
  const loaded = load()
  Object.assign(farm, loaded.data)
  // what a machine makes sells for more at its level (every sale asks src/farm/prices.ts); only once the farm is here:
  // a save that loads before it asks nothing of it
  priceBoosts((id) => machineLevel(farm.machines[id].worked).boost.coins)
  // a machine not bought yet is not on the farm: it takes no ground in the layout (src/farm/layout.ts)
  placesAwayFrom(() => placesAway())
  // nothing is put down on a treasure chest where it hides (src/farm/state/chests.ts)
  groundKeptFrom(chestsGround)
  writeWith(writeSlot)
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', saveNow)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveNow()
    })
  }
  // the lucky draw's goods sell for double on its day, and every good by the market's mood, wherever they are sold
  // (every sale prices a good through priceOf; state/day.ts)
  priceEvents(dayFactor)
  // the line at the gate as you left it; then the time the page was closed
  resumeFrom(loaded)
}

start()
