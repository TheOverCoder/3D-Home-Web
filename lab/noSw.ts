// The game's service worker (src/lib/sw.ts) as the lab has it: none. A lab page is no copy of the game's site, so it
// registers no worker (the built lab has no sw.js: the browser's ask for it came back a page, an error on every board
// that draws the game's loading screen) and keeps no files. vite.lab.config.ts puts this in the game module's place;
// each export is typed as the game's own, so the two cannot drift apart.
import type * as Game from '../src/lib/sw'

export type { StorageInfo } from '../src/lib/sw'
export const swRegistration: typeof Game.swRegistration = Promise.resolve(null)
export const swControlling: typeof Game.swControlling = async () => false
export const storageInfo: typeof Game.storageInfo = async () => null
export const persistStorage: typeof Game.persistStorage = async () => false
export const clearGameFiles: typeof Game.clearGameFiles = async () => {}
