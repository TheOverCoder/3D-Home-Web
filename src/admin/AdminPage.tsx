// The admin dashboard (`?admin`; `?prices` opens it on its Prices): one page for whoever sets the game's numbers, its
// sections side by side as tabs — Prices (every price of the price book: src/farm/PricesPage.tsx), Events (the week's
// rows: ./EventsSection.tsx), Document (everything set here as one text, to copy, to paste and to clear) and Tools (the
// pages that show the game's parts rather than set them). What it sets is one settings document kept on this device
// (./source.ts) and put in as the farm starts: nothing is sent anywhere, and there are no accounts. Its own small page,
// loaded only when asked for (main.tsx), in the dev-pages chunk the loader never downloads (vite.config.ts).
import { useState } from 'react'
import { PricesPage } from '../farm/PricesPage'
import { EventsSection } from './EventsSection'
import { deskDoc, keepDesk, openDesk, putDoc } from './desk'
import { changesIn, docText, emptyDoc, parseDoc } from './source'
import './AdminPage.css'

openDesk()

const TABS = [
  { id: 'prices', name: 'Prices' },
  { id: 'events', name: 'Events' },
  { id: 'document', name: 'Document' },
  { id: 'tools', name: 'Tools' },
] as const
type Tab = (typeof TABS)[number]['id']

/** The pages that are tools, not settings: each opens on its own. */
const TOOLS = [
  { href: './?gallery', name: 'Model gallery', say: 'Every sculpted model in the game’s light, moving as it does, with the kit’s checks.' },
  { href: './?items', name: 'Item pictures', say: 'The goods’ pictures drawn from their models, to look at and to save.' },
  { href: './?furniture', name: 'Furniture pictures', say: 'The house’s pieces drawn from their models.' },
  {
    href: './?check',
    name: 'Phone check',
    say: 'The game plays by itself on a busy farm of its own and says the frames this device draws on each preset, by day and at night. It touches no farm kept here.',
  },
  { href: './?tune', name: 'Tuning panel', say: 'The game with a live panel: timers, the film look, the lights, frames and draws.' },
  {
    href: './?debug&settings=on',
    name: 'The game with its hooks',
    say: 'window.__home for the console; events, locks and the first steps are off there, as the tests see it. This device’s settings are put in (settings=on).',
  },
  { href: './?console', name: 'The game with a console', say: 'A console, storage and network view on the page itself, for a phone.' },
] as const

/** Everything set on this device as one text: to copy and send, to paste (from another device, from a file), to clear. */
function DocumentSection() {
  const [text, setText] = useState(() => docText(deskDoc()))
  const [word, setWord] = useState('')
  const [sure, setSure] = useState(false)
  const n = changesIn(deskDoc())
  const copy = async () => {
    const now = docText(deskDoc())
    setText(now)
    try {
      await navigator.clipboard.writeText(now)
      setWord(`Copied ${n} ${n === 1 ? 'change' : 'changes'}`)
    } catch {
      setWord('Select the text and copy it')
    }
  }
  const put = () => {
    const doc = parseDoc(text)
    if (!doc) return setWord('That is not a settings document')
    const kept = putDoc(doc)
    keepDesk()
    setText(docText(kept))
    const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`
    setWord(`Set on this device: ${count(Object.keys(kept.prices).length, 'price')}, ${count(Object.keys(kept.events).length, 'event')}`)
  }
  const reset = () => {
    if (!sure) return setSure(true)
    setText(docText(putDoc(emptyDoc())))
    keepDesk()
    setSure(false)
    setWord('Everything as the game has it')
  }
  return (
    <section className="ad-doc" aria-label="Document">
      <div className="paper ad-sec-head">
        <h2>The settings document</h2>
        <p>
          {n ? (
            <>
              <b>{n}</b> {n === 1 ? 'change' : 'changes'} from the game’s own, kept on this device. Copy it to send or to keep; paste one to set this device as it says.
            </>
          ) : (
            'Nothing is changed on this device: the game’s own everything. Paste a document to set this device as it says.'
          )}
        </p>
        <textarea value={text} onChange={(e) => setText(e.target.value)} aria-label="Settings as text" rows={12} spellCheck={false} />
        <div className="ad-actions">
          <button className="btn small" onClick={copy}>
            Copy
          </button>
          <button className="btn soft small" disabled={!text.trim()} onClick={put}>
            Set these
          </button>
          <button className={`btn small ${sure ? 'berry' : 'soft'}`} disabled={!n} onClick={reset} onBlur={() => setSure(false)}>
            {sure ? 'Reset everything?' : 'Reset everything'}
          </button>
        </div>
        {word && (
          <p className="ad-word" role="status">
            {word}
          </p>
        )}
      </div>
    </section>
  )
}

function ToolsSection() {
  return (
    <section className="paper ad-tools" aria-label="Tools">
      <h2>Tools</h2>
      <p>Pages that show the game’s parts. None of them sets anything.</p>
      <ul>
        {TOOLS.map((t) => (
          <li key={t.href}>
            <a href={t.href}>
              <b>{t.name}</b>
              <span>{t.say}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The dashboard, open on `tab` (a section's name; anything else: Prices). */
export function AdminPage({ tab: first }: { tab?: string | null }) {
  const [tab, setTab] = useState<Tab>(TABS.find((t) => t.id === first)?.id ?? 'prices')
  const open = (id: Tab) => {
    setTab(id)
    // (the address says which section, so a reload comes back to it)
    history.replaceState(null, '', `?admin=${id}`)
  }
  return (
    <main className="admin-page">
      <header className="paper ad-head">
        <div className="ad-title">
          <h1>Admin</h1>
          <a className="btn leaf small" href="./">
            Play
          </a>
        </div>
        <p className="ad-note">
          Sets <b>this device only</b>: what you change is kept here and put in as the farm starts. No account, nothing is sent.
        </p>
        <div className="ad-tabs" role="tablist" aria-label="Sections">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" className={`btn small${tab === t.id ? '' : ' soft'}`} aria-selected={tab === t.id} onClick={() => open(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
      </header>
      {tab === 'prices' && <PricesPage />}
      {tab === 'events' && <EventsSection />}
      {tab === 'document' && <DocumentSection />}
      {tab === 'tools' && <ToolsSection />}
    </main>
  )
}
