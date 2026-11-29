import { AnimatePresence, m } from 'motion/react'
import { useRef, useState } from 'react'
import { iconUrl } from '../../../src/farm/icons'
import { art } from '../../../src/ui/art'
import { flyGoods } from '../../../src/ui/fly'
import { ArrowCounterClockwise, Clock } from '../../../src/ui/glyphs'
import { LockTag, opensWords, useNope } from '../../../src/ui/LockTag'
import { CountUp, ITEM, SPRING, SQUISH, did, nope } from '../../../src/ui/motion'
import { PanelSheet } from '../../../src/ui/PanelSheet'
import { Behind } from '../animal-tools/parts'
import { cap, packetsOf, type Packet, type SeedsState } from './data'
import './SeedsA.css'

// A · A low tray of packets: the sheet half as tall (the bed and the farm stay in view), three packets a row, each a
// seed packet that says what one press costs and gives — the price of every bed in reach on its foot (no "/bed" sum to
// do), and the harvest as the picture's count (×12: three beds of four). What is in the silo is a clear chip, and the
// crop planted last comes first, marked Again (✦: the game does not keep it yet). A packet the coins do not reach
// says so in its price and, tapped, in words. Planting: the seeds fly out to the bed, the coins count down, the tray
// goes. Every rule is under .v-seeds-a.

function Pack({ p, all, onPlant, onShort }: { p: Packet; all: number; onPlant: (p: Packet, pic: HTMLElement | null) => void; onShort: (p: Packet, el: HTMLElement) => void }) {
  const pic = useRef<HTMLSpanElement>(null)
  return (
    <m.button
      className={`sd-pack${p.afford ? '' : ' short'}${p.again ? ' again' : ''}`}
      variants={ITEM}
      {...(p.afford ? SQUISH : {})}
      aria-disabled={!p.afford || undefined}
      aria-label={`${cap(p.c.plural)}: ${p.time.night ? 'ready tomorrow ' : ''}${p.time.text}, ${p.cost} coins${p.beds < all ? ` for ${p.beds} of ${all} beds` : ''}, gives ${p.gives}, ${p.stock} in the silo`}
      onClick={(e) => (p.afford ? onPlant(p, pic.current) : onShort(p, e.currentTarget))}
    >
      {p.again && (
        <span className="sd-again">
          <ArrowCounterClockwise weight="bold" />
          Again
        </span>
      )}
      <span className={`sd-stock${p.stock ? '' : ' none'}`}>
        <img src={iconUrl('silo')} alt="" />
        {p.stock}
      </span>
      <span ref={pic} className="item-pic sd-pic">
        <img className="art" src={iconUrl(p.c.id)} alt="" draggable={false} />
        <b className="qty">×{p.gives}</b>
      </span>
      <span className="sd-name">{cap(p.c.plural)}</span>
      <span className="sd-time">
        {p.time.night ? <img src={art('crescent-moon')} alt="" /> : <Clock weight="bold" />}
        {p.time.text}
      </span>
      <span className="sd-price">
        <img src={art('coin')} alt="" />
        {p.afford ? p.cost : p.c.seedCost}
        {/* the coins reach fewer beds than are in reach: how many this press plants */}
        {p.afford && p.beds < all && <small>· {p.beds === 1 ? '1 bed' : `${p.beds} beds`}</small>}
      </span>
    </m.button>
  )
}

function Later({ p }: { p: Packet }) {
  const [scope, shake] = useNope<HTMLButtonElement>()
  return (
    <button ref={scope} className="sd-later" aria-disabled="true" aria-label={`${cap(p.c.plural)}: ${opensWords(p.lock!)}`} onClick={shake}>
      <img className="art" src={iconUrl(p.c.id)} alt="" draggable={false} />
      <LockTag level={p.lock!} words={`Lv ${p.lock}`} />
    </button>
  )
}

export function SeedsA({ s, act }: { s: SeedsState; act: { set: (s: SeedsState) => void; close: () => void } }) {
  const { open, later } = packetsOf(s, true)
  const [paid, setPaid] = useState<number | null>(null)
  const [closing, setClosing] = useState(false)
  // planted, the tray goes and the farm stays; a moment later it opens again (the lab's, to try it once more)
  const [round, setRound] = useState(0)
  const [say, setSay] = useState<{ id: number; text: string } | null>(null)
  const bed = useRef<HTMLSpanElement>(null)
  const timer = useRef(0)
  const plant = (p: Packet, pic: HTMLElement | null) => {
    if (paid !== null) return
    setPaid(p.cost)
    did(pic)
    void flyGoods(iconUrl(p.c.id), Math.min(p.gives, 4), pic, bed.current, { size: 34, stagger: 70, duration: 520 })
    window.setTimeout(() => setClosing(true), 480)
  }
  const short = (p: Packet, el: HTMLElement) => {
    nope(el)
    window.clearTimeout(timer.current)
    setSay({ id: Date.now(), text: `${cap(p.c.plural)} need ${p.c.seedCost - s.coins} more coins` })
    timer.current = window.setTimeout(() => setSay(null), 2400)
  }
  return (
    <div className="v-seeds-a">
      <Behind coins={s.coins} level={s.level} />
      {/* where the bed is on the screen: the seeds fly there (the game knows the bed's place) */}
      <span ref={bed} className="sd-bed" aria-hidden="true" />
      {/* (a new key: a new tray comes in, once the last one has gone) */}
      <PanelSheet
        key={round}
        label={s.beds > 1 ? `Plant ${s.beds} beds` : 'Plant seeds'}
        title={s.beds > 1 ? `Plant ${s.beds} beds` : 'Plant seeds'}
        pic={art('seedling')}
        size="card"
        className="v-seeds-a-sheet"
        closing={closing}
        onClose={() => {
          if (paid === null) return act.close()
          window.setTimeout(() => {
            setPaid(null)
            setClosing(false)
            setRound((r) => r + 1)
          }, 1100)
        }}
        sub={
          <span className="tag sd-purse" aria-label={`${s.coins} coins`}>
            <img src={art('coin')} alt="" />
            {paid === null ? s.coins : <CountUp from={s.coins} to={s.coins - paid} duration={0.45} />}
          </span>
        }
      >
        {/* (the packets scroll inside their own box, which ends above the home bar: none slides under it) */}
        <m.div className="sd-scroll" variants={{ show: { transition: { staggerChildren: 0.035 } } }}>
          <div className="sd-shelf">
            {open.map((p) => (
              <Pack key={p.c.id} p={p} all={s.beds} onPlant={plant} onShort={short} />
            ))}
          </div>
          {later.length > 0 && (
            <m.div className="sd-fold" variants={ITEM} role="group" aria-label="Seeds at later levels">
              <span className="sd-fold-name">Later</span>
              {later.map((p) => (
                <Later key={p.c.id} p={p} />
              ))}
            </m.div>
          )}
        </m.div>
        <AnimatePresence>
          {say && (
            <m.p
              key={say.id}
              className="sd-say"
              role="status"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={SPRING.pop}
            >
              {say.text}
            </m.p>
          )}
        </AnimatePresence>
      </PanelSheet>
    </div>
  )
}
