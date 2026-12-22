import { pieceUrl } from '../../home/pictures'
import { GoodPic } from '../../ui/GoodPic'
import { Coins } from '../../ui/Sheet'
import { garmentUrl, shopArtUrl } from '../icons'
import { prizeWords, type Prize } from '../prize'

// What a request or a challenge gives, as pictures: the coins as a chip, a good with its count (and where it is made),
// a piece of decoration or of the house's furniture by its own picture.

function One({ p }: { p: Prize }) {
  if ('coins' in p)
    return (
      <span className="tag">
        <Coins n={p.coins} />
      </span>
    )
  if ('item' in p) return <GoodPic good={p.item} count={p.n} walk={false} />
  const src = 'decor' in p ? shopArtUrl(p.decor) : 'garment' in p ? garmentUrl(p.garment) : pieceUrl(p.piece)
  return <img className="art wc-piece" src={src} alt={prizeWords(p)} title={prizeWords(p)} />
}

export function Prizes({ prizes, xp }: { prizes: readonly Prize[]; xp?: number }) {
  if (!prizes.length && !xp) return null
  return (
    <div className="wc-prizes">
      {prizes.map((p, i) => (
        <One key={i} p={p} />
      ))}
      {!!xp && <span className="tag level">+{xp} XP</span>}
    </div>
  )
}
