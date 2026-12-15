// The admin dashboard's Events (./AdminPage.tsx): the week's rows (src/farm/week.ts), each to turn off and to change
// within its bounds — its weekdays, its hours, its strength — on this device. The row's words are shown as the news and
// the loading screen will say them; what was changed is kept in the settings document (./desk.ts) and put in as the
// farm starts.
import { useState } from 'react'
import { EVENTS, EVENT_IDS, TIMES_MOST, eventChanges, eventStart, hourWords, resetEvents, setEvent, timesLeast, timesStep, type EventChange, type EventDef, type EventId } from '../farm/week'
import { art } from '../ui/art'
import { keepDesk } from './desk'

/** The week as a calendar shows it, Monday first: each day's number (0 Sunday … 6 Saturday), its two letters, its name. */
const WEEK = [
  [1, 'Mo', 'Monday'],
  [2, 'Tu', 'Tuesday'],
  [3, 'We', 'Wednesday'],
  [4, 'Th', 'Thursday'],
  [5, 'Fr', 'Friday'],
  [6, 'Sa', 'Saturday'],
  [0, 'Su', 'Sunday'],
] as const

/** A row's days, hours and strength in a line: "Mo Su · 8:00 – 20:00 · ×2". */
const rowWords = (e: EventDef) =>
  `${WEEK.filter(([d]) => e.days.includes(d))
    .map(([, short]) => short)
    .join(' ')} · ${e.from === 0 && e.to === 24 ? 'All day' : `${hourWords(e.from)} – ${hourWords(e.to)}`} · ×${e.times}`

/** The whole hours from one to another, for a list to choose from (written short there: 24:00 is midnight). */
const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => from + k)

/** One event: its switch, its days, its hours, its strength, and the way back to the game's own. */
function EventCard({ id, onChange }: { id: EventId; onChange: () => void }) {
  const e = EVENTS[id]
  const changed = id in eventChanges()
  const change = (c: EventChange) => {
    setEvent(id, c)
    keepDesk()
    onChange()
  }
  const toggle = (day: number) => {
    const days = e.days.includes(day) ? e.days.filter((d) => d !== day) : [...e.days, day]
    // (an event falls on a day at least: to stop it, turn it off)
    if (days.length) change({ days })
  }
  const step = timesStep(e.boost)
  return (
    <li className={`paper ad-event${e.off ? ' off' : ''}${changed ? ' changed' : ''}`} data-event={id}>
      <div className="ad-ev-head">
        <img className="art" src={art(e.art)} alt="" />
        <h3>{e.name}</h3>
        <button className={`btn small ad-switch ${e.off ? 'soft' : 'leaf'}`} role="switch" aria-checked={!e.off} aria-label={`${e.name}: on`} onClick={() => change({ off: !e.off })}>
          {e.off ? 'Off' : 'On'}
        </button>
      </div>
      <p className="ad-ev-say">
        <span className="tag">{e.chip}</span> {e.say}
      </p>
      <div className="ad-days" role="group" aria-label={`${e.name}: days`}>
        {WEEK.map(([day, short, name]) => {
          const on = e.days.includes(day)
          return (
            <button key={day} className={`btn small${on ? '' : ' soft'}`} aria-pressed={on} aria-label={name} onClick={() => toggle(day)}>
              {short}
            </button>
          )
        })}
      </div>
      <div className="ad-hours">
        <label>
          From
          <select value={e.from} aria-label={`${e.name}: from`} onChange={(ev) => change({ from: Number(ev.target.value), to: Math.max(e.to, Number(ev.target.value) + 1) })}>
            {hours(0, 23).map((h) => (
              <option key={h} value={h}>
                {h}:00
              </option>
            ))}
          </select>
        </label>
        <label>
          To
          <select value={e.to} aria-label={`${e.name}: to`} onChange={(ev) => change({ to: Number(ev.target.value) })}>
            {hours(e.from + 1, 24).map((h) => (
              <option key={h} value={h}>
                {h}:00
              </option>
            ))}
          </select>
        </label>
        <div className="ad-strength" role="group" aria-label={`${e.name}: strength`}>
          Strength
          <span>
            <button className="btn small soft round" aria-label="Weaker" disabled={e.times <= timesLeast(e.boost)} onClick={() => change({ times: e.times - step })}>
              −
            </button>
            <output>×{e.times}</output>
            <button className="btn small soft round" aria-label="Stronger" disabled={e.times >= TIMES_MOST} onClick={() => change({ times: e.times + step })}>
              +
            </button>
          </span>
        </div>
      </div>
      <div className="ad-ev-foot">
        <small>{changed ? `The game's own: ${rowWords(eventStart(id))}` : 'As the game has it'}</small>
        <button
          className="btn small soft ad-undo"
          disabled={!changed}
          aria-label={`${e.name}: back to the game's own`}
          onClick={() => {
            resetEvents(id)
            keepDesk()
            onChange()
          }}
        >
          ↺
        </button>
      </div>
    </li>
  )
}

export function EventsSection() {
  const [, setRev] = useState(0)
  const bump = () => setRev((r) => r + 1)
  const [sure, setSure] = useState(false)
  const changed = Object.keys(eventChanges()).length
  const reset = () => {
    if (!sure) return setSure(true)
    resetEvents()
    keepDesk()
    setSure(false)
    bump()
  }
  return (
    <section className="ad-events" aria-label="Events">
      <header className="paper ad-sec-head">
        <h2>The week's events</h2>
        <p>
          {changed ? (
            <>
              <b>{changed}</b> changed on this device only. The news, the loading calendar and the farm's rules follow them the next time the game opens.
            </>
          ) : (
            "The game's own week. A change here is for this device only, to try in play."
          )}
        </p>
        <div className="ad-actions">
          <button className={`btn small ${sure ? 'berry' : 'soft'}`} disabled={!changed} onClick={reset} onBlur={() => setSure(false)}>
            {sure ? 'Reset all?' : 'Reset all'}
          </button>
        </div>
      </header>
      <ul>
        {EVENT_IDS.map((id) => (
          <EventCard key={id} id={id} onChange={bump} />
        ))}
      </ul>
    </section>
  )
}
