import { iconUrl } from '../../../src/farm/icons'
import { art } from '../../../src/ui/art'
import { Clock } from '../../../src/ui/glyphs'
import { LockCorner, LockTag, opensWords, useNope } from '../../../src/ui/LockTag'
import { Shell } from '../../../src/ui/Shell'
import { Behind } from '../animal-tools/parts'
import { cap, packetsOf, type Packet, type SeedsState } from './data'

// Today: the seed packets as the game draws them (src/farm/panels/Seeds.tsx, the panel sheet): "Plant seeds" (or
// "Plant 3 beds"), the coins, a grid of packets — the picture, the name, how long, the seeds' price (per bed when more
// than one) and how many are in the silo in a small chip in the corner — and the crops of later levels folded under
// them. A tap plants and closes; a packet the coins do not reach is faded and does nothing.

function SeedCard({ p, perBed, onChoose }: { p: Packet; perBed: boolean; onChoose: () => void }) {
  const [scope, nope] = useNope<HTMLButtonElement>()
  const stock = (
    <span className={`tag farm-stock${p.stock ? '' : ' none'}`} aria-label={`${p.stock} in the silo`}>
      <img src={iconUrl('silo')} alt="" />
      {p.stock}
    </span>
  )
  const time = (
    <span className="tag">
      {p.time.night ? <img src={art('crescent-moon')} alt="" /> : <Clock weight="bold" />}
      {p.time.text}
    </span>
  )
  if (p.lock !== null)
    return (
      <button ref={scope} className="farm-card locked" aria-disabled="true" aria-label={`${cap(p.c.plural)}: ${opensWords(p.lock)}`} onClick={nope}>
        <LockCorner level={p.lock} />
        {stock}
        <img className="art" src={iconUrl(p.c.id)} alt="" />
        <span className="farm-card-name">{cap(p.c.plural)}</span>
        <span className="farm-card-tags">{time}</span>
      </button>
    )
  return (
    <button className="farm-card" disabled={!p.afford} onClick={onChoose}>
      {stock}
      <img className="art" src={iconUrl(p.c.id)} alt="" />
      <span className="farm-card-name">{cap(p.c.plural)}</span>
      <span className="farm-card-tags">
        {time}
        <span className="tag">
          <img src={art('coin')} alt="" />
          {p.c.seedCost}
          {perBed ? '/bed' : ''}
        </span>
      </span>
    </button>
  )
}

function Folded({ p }: { p: Packet }) {
  const [scope, nope] = useNope<HTMLButtonElement>()
  return (
    <button
      ref={scope}
      className="seed-folded locked"
      aria-disabled="true"
      aria-label={`${cap(p.c.plural)}: ${opensWords(p.lock!)}`}
      onClick={nope}
      style={{ display: 'grid', justifyItems: 'center', gap: 2, flex: 'none', minWidth: 48, minHeight: 48, padding: '2px 0', border: 0, background: 'none', cursor: 'default' }}
    >
      <img className="art" src={iconUrl(p.c.id)} alt="" style={{ width: 34, height: 34 }} />
      <LockTag level={p.lock!} words={`Lv ${p.lock}`} />
    </button>
  )
}

export function SeedsToday({ s, act }: { s: SeedsState; act: { set: (s: SeedsState) => void; close: () => void } }) {
  const { open, later } = packetsOf(s)
  return (
    <>
      <Behind coins={s.coins} level={s.level} />
      <Shell
        title={s.beds > 1 ? `Plant ${s.beds} beds` : 'Plant seeds'}
        art={art('seedling')}
        sub={
          <span className="tag">
            <img src={art('coin')} alt="" />
            {s.coins}
          </span>
        }
        onClose={act.close}
      >
        <div className="farm-grid compact">
          {open.map((p) => (
            <SeedCard key={p.c.id} p={p} perBed={s.beds > 1} onChoose={act.close} />
          ))}
        </div>
        {later.length > 0 && (
          <div className="seed-fold" role="group" aria-label="Seeds at later levels" style={{ display: 'flex', gap: 8, marginTop: 12, padding: '6px 4px', overflowX: 'auto', scrollbarWidth: 'none' }}>
            {later.map((p) => (
              <Folded key={p.c.id} p={p} />
            ))}
          </div>
        )}
      </Shell>
    </>
  )
}
