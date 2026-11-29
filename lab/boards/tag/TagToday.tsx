import { AnimatePresence } from 'motion/react'
import { useEffect, useState } from 'react'
import { art } from '../../../src/ui/art'
import { LockTag } from '../../../src/ui/LockTag'
import { Coins, Shell } from '../../../src/ui/Shell'
import '../../../src/ui/ThingTag.css'
import { Behind } from '../animal-tools/parts'
import { thingOf, usePlot, type TagState } from './data'

// Today: the tag on the thing as the game draws it (src/ui/ThingTag.tsx: a round paper tag, a coin and the price, a
// little above and right of the thing, popping in; a thing not open yet wears the berry ribbon) and the card it opens
// (src/farm/panels/Build.tsx in the panel sheet: the picture, the title, the coins you have, one line, Cancel and an
// armed Build with its price, or what is missing). Build here takes the coins and closes, as the game's does.

/** How long Build waits before it can be pressed (src/ui/Sheet.tsx, ARM_MS). */
const ARM_MS = 450

function BuildCard({ s, onBuilt, onClose }: { s: TagState; onBuilt: () => void; onClose: () => void }) {
  const t = thingOf(s)
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setArmed(true), ARM_MS)
    return () => clearTimeout(id)
  }, [])
  const afford = s.coins >= t.price
  return (
    <Shell
      title={t.title}
      art={t.pic}
      sub={
        <span className="tag">
          <img src={art('coin')} alt="" />
          {s.coins}
        </span>
      }
      onClose={onClose}
    >
      <p className="farm-line">{t.blurb}</p>
      <div className="farm-confirm">
        <button className="btn soft" onClick={onClose}>
          Cancel
        </button>
        {t.lock !== null ? (
          <span role="note" className="farm-lock">
            <LockTag big level={t.lock} words={`Opens at level ${t.lock}`} />
          </span>
        ) : (
          <button className={`btn farm-buy${armed ? '' : ' arming'}`} disabled={!afford} aria-disabled={!armed} onClick={() => armed && afford && onBuilt()}>
            {afford ? (
              <>
                Build · <Coins n={t.price} />
              </>
            ) : (
              <>Needs {t.price - s.coins} more</>
            )}
          </button>
        )}
      </div>
    </Shell>
  )
}

export function TagToday({ s, act }: { s: TagState; act: { set: (s: TagState) => void; close: () => void } }) {
  const p = usePlot()
  const [open, setOpen] = useState(s.open)
  const [built, setBuilt] = useState(false)
  const t = thingOf(s)
  const at = { left: p.x + 40, top: p.y - 34 }
  return (
    <>
      <Behind coins={s.coins} level={s.level} />
      {!open && !built && (
        <div className="v-tag-today-at" style={{ position: 'fixed', ...at, translate: '-50% -50%', zIndex: 12 }}>
          {t.lock !== null ? (
            <button className="thing-tag thing-lock" aria-label={t.label} onClick={() => setTimeout(() => setOpen(true), 320)}>
              <LockTag level={t.lock} />
            </button>
          ) : (
            <button className={`thing-tag thing-price calling${s.coins < t.price ? ' short' : ''}`} aria-label={t.label} onClick={() => setOpen(true)}>
              <img src={art('coin')} alt="" draggable={false} />
              <b>{t.price}</b>
            </button>
          )}
        </div>
      )}
      <AnimatePresence>
        {open && (
          <BuildCard
            key="card"
            s={s}
            onBuilt={() => {
              setBuilt(true)
              setOpen(false)
              setTimeout(act.close, 1200)
            }}
            onClose={() => setOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
