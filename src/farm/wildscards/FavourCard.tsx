import { useEffect, useState } from 'react'
import { uiClick } from '../../audio/sound'
import { span } from '../../lib/time'
import { useHome } from '../../store'
import { VILLAGER_IDS, personById } from '../../data/people'
import type { Line } from '../../talk/lines'
import { lineAt } from '../../talk/rules'
import { sayLine } from '../../talk/speech'
import { art } from '../../ui/art'
import { Check, Clock } from '../../ui/glyphs'
import { GoodPic } from '../../ui/GoodPic'
import { Portrait } from '../../ui/Portrait'
import { Shell } from '../../ui/Sheet'
import type { Prize } from '../prize'
import { farm, giveAsk, houseNow, knownGoods, passAsk, useFarm } from '../state'
import { favourXp, wishSoon, wishWords } from './view'
import { Prizes } from './Prizes'
import './Wilds.css'

// A villager at their door (src/farm/wilds.ts: what they ask for): their line, the goods they would like with how many
// of each the stores have, and what comes for them. Given, the card says their thanks and what came; a house that asks
// for nothing has a line of its own.

/** What was given, kept on the card for its thanks. */
interface Given {
  prizes: Prize[]
  xp: number
  /** the villager's own words for a wish granted; a favour's come from their lines */
  thanks: string | null
}

export function FavourCard({ house }: { house: number }) {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const who = VILLAGER_IDS[house] ?? VILLAGER_IDS[0]
  const h = houseNow(house)
  const ask = h.ask
  const [given, setGiven] = useState<Given | null>(null)
  const [roll] = useState(() => Math.random())
  const wish = wishWords(house, ask)
  const own = given ? given.thanks : (wish?.say ?? null)
  const said: Line = lineAt(given ? `${who}-gift` : ask ? `${who}-asks` : `${who}-quiet`, roll)
  const { mood } = said
  const say = own ?? said.say
  useEffect(() => {
    sayLine({ who, say, mood })
  }, [who, say, mood])
  const says = (
    <div className="wc-says">
      <Portrait who={who} mood={mood} size={64} beat={say} />
      <p>{say}</p>
    </div>
  )
  const name = personById(who).name
  const soon = wishSoon(house, farm.wilds.ties[house], knownGoods())
  const next = soon && <p className="wc-soon">{soon}</p>
  if (given)
    return (
      <Shell title="Thank you!" art={art('red-heart')} sub={<span className="tag">{name}</span>} foot={{ action: { label: 'Lovely', onPress: close } }} onClose={close}>
        {says}
        <Prizes prizes={given.prizes} xp={given.xp} />
        {next}
      </Shell>
    )
  if (!ask)
    return (
      <Shell title={name} art={art('house')} sub={<span className="tag">Nothing needed now</span>} foot={{ cancel: { label: 'Close', onPress: close } }} onClose={close}>
        {says}
        {next}
      </Shell>
    )
  const prizes: Prize[] = [{ coins: ask.coins }, ask.thing]
  const xp = favourXp(ask)
  const give = () => {
    if (giveAsk(house)) setGiven({ prizes, xp, thanks: wish?.thanks ?? null })
  }
  const pass = () => {
    if (passAsk(house)) close()
  }
  return (
    <Shell
      title={wish ? wish.title : name}
      art={art('house')}
      sub={
        <span className="tag" title="How long they will still want it">
          <Clock weight="bold" />
          Asking for another {span(h.left)}
        </span>
      }
      foot={
        h.canGive
          ? { cancel: { label: 'Not now', onPress: close }, action: { label: 'Give', price: ask.coins, onPress: give } }
          : {
              cancel: { label: 'Something else', onPress: pass },
              action: {
                label: "I'll bring it",
                onPress: () => {
                  uiClick()
                  close()
                },
              },
            }
      }
      onClose={close}
    >
      {says}
      <div className="wc-wants">
        {ask.lines.map((l, i) => {
          const all = h.have[i] >= l.want
          return (
            <span key={l.good} className={`wc-want${all ? ' ok' : ''}`}>
              <GoodPic good={l.good} walk={false} />
              <b>
                {h.have[i]} of {l.want}
              </b>
              {all && <Check weight="bold" />}
            </span>
          )
        })}
      </div>
      <Prizes prizes={prizes} xp={xp} />
    </Shell>
  )
}
