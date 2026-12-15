// The admin dashboard's desk (./AdminPage.tsx): the settings document (./source.ts) and the game's tables kept in step
// while the dashboard is open. The page works on the tables themselves (the price book's rows, the week's rows: what
// the game reads), and what differs from the game's own is the document it keeps — so only what this version knows is
// ever kept. Part of the dashboard (the dev-pages chunk): the game itself reads the document through ./source.ts alone.

import { applyPrices, priceOverrides, resetPrices } from '../farm/priceBook'
import { applyEvents, eventChanges } from '../farm/week'
import { load, save, type SettingsDoc } from './source'

/** The document the tables say now: what differs from the game's own. */
export const deskDoc = (): SettingsDoc => ({ v: 1, prices: priceOverrides(), events: eventChanges() })

/** Keeps what the tables say now as this device's document. */
export function keepDesk() {
  save(deskDoc())
}

/** A document put into the tables, whole: every price and event it does not name is the game's own again. What it
 *  became there (an unknown price passed over, every number within its bounds). */
export function putDoc(doc: SettingsDoc): SettingsDoc {
  resetPrices()
  applyPrices(doc.prices)
  applyEvents(doc.events)
  return deskDoc()
}

/** The dashboard opens: this device's document put into the tables. */
export const openDesk = (): SettingsDoc => putDoc(load())
