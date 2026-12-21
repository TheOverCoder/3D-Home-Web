// first of all: the phone check (`?check`) plays on a storage of its own, put in place before anything reads the device's
import { checkAsked } from './lib/checkMode'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
// the game's type: Fredoka for titles, buttons and words on the buttons, Nunito for text and every number (its
// digits are all one width); Fredoka also carries Hebrew (only fetched when Hebrew shows)
import '@fontsource-variable/fredoka'
import '@fontsource-variable/nunito'
import './styles.css'
import './ui/uiSize' // the interface's size, from the settings, before the first paint
import { installDiagnostics } from './lib/diagnostics'
import './lib/sw' // registers the service worker that keeps the game on this device

const params = new URLSearchParams(location.search)
/** A page loaded on demand that did not arrive: say so in the console rather than leave a blank page unexplained. */
const failed = (what: string) => (e: unknown) => console.error(`[${what}] did not load`, e)

// ?console: a console, storage and network view on the page itself, for phones (src/debug/console.ts), started
// before anything else so it sees all that follows
if (params.has('console')) import('./debug/console').catch(failed('console'))

// ?check: the phone check (src/debug/checkRun.ts) plays the game by itself and measures it, in a chunk of its own
if (checkAsked) import('./debug/checkRun').then((m) => m.startCheck()).catch(failed('check'))

installDiagnostics()

// an error no part of the page caught stops it (every panel and layer of the game has a guard: src/ui/PanelGuard.tsx):
// it goes into the diagnostics (Settings → Copy diagnostics), with where it happened
const root = createRoot(document.getElementById('root')!, {
  onUncaughtError: (error, info) => console.error(`[3d-home] uncaught, the page stopped: ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`, info.componentStack ?? ''),
})
if (params.has('gallery')) {
  // the model gallery (src/models/Gallery.tsx): its own small page, loaded only when asked for
  // (its models are built at once, so the solid engine some of them are cut with loads first)
  Promise.all([import('./models/Gallery'), import('./lib/sculpt').then((k) => k.loadSolids())])
    .then(([{ Gallery }]) => root.render(<Gallery />))
    .catch(failed('gallery'))
} else if (params.has('furniture')) {
  // the furniture's pictures drawn from the pieces (src/home/FurnitureArtPage.tsx), to look at and to save
  import('./home/FurnitureArtPage').then(({ FurnitureArtPage }) => root.render(<FurnitureArtPage />)).catch(failed('furniture pictures'))
} else if (import.meta.env.DEV && params.has('gainmap')) {
  // the sky light as a JPEG with a gain map (src/tools/hdrToGainmap.ts), for scripts/hdr-to-gainmap.mjs to save
  // (while developing only: the build leaves it, and the .hdr it reads, out)
  import('./tools/hdrToGainmap')
    .then(async ({ hdrToGainmap }) => {
      ;(window as unknown as { __gainmap: Record<string, string> }).__gainmap = await hdrToGainmap()
    })
    .catch(failed('gain map'))
} else if (import.meta.env.DEV && params.get('preview') === 'machine') {
  // a machine's panel on its own, fed with sample data (src/farm/machine/Preview.tsx): while developing only
  import('./farm/machine/Preview').then(({ MachinePreview }) => root.render(<MachinePreview />)).catch(failed('machine preview'))
} else if (params.has('admin') || params.has('prices')) {
  // the admin dashboard (src/admin/AdminPage.tsx): the game's prices, the week's events and the tools' pages, set on
  // this device to try in play; `?admin=events` opens a section, `?prices` its Prices as it always did
  import('./admin/AdminPage').then(({ AdminPage }) => root.render(<AdminPage tab={params.has('admin') ? params.get('admin') : 'prices'} />)).catch(failed('admin'))
} else if (params.has('items')) {
  // the item pictures drawn from the models (src/models/ItemArtPage.tsx), to look at and to save
  import('./models/ItemArtPage').then(({ ItemArtPage }) => root.render(<ItemArtPage />)).catch(failed('item pictures'))
} else {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  // while developing: the models' checks run once the game has settled, and warn about any piece that has come
  // apart from its model or anything floating (the gallery lists them too, and the e2e suite fails on them)
  if (import.meta.env.DEV)
    setTimeout(
      () =>
        import('./models/checks').then(async ({ MODEL_CHECKS }) => {
          const { describeIssue, loadSolids } = await import('./lib/sculpt')
          await loadSolids()
          for (const c of MODEL_CHECKS) for (const i of c.run()) console.warn(`[model check] ${describeIssue(i)}`)
        }),
      8000,
    )
}
