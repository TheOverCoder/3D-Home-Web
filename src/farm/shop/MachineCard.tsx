import { uiClick } from '../../audio/sound'
import { coinSum } from '../../ui/coinSum'
import { Coins } from '../../ui/Coins'
import { Check } from '../../ui/glyphs'
import { LockCorner, opensWords, useNope } from '../../ui/LockTag'
import type { MachineId } from '../data'
import type { MachineItemView } from '../decor'
import { machineArtUrl } from '../icons'

/** A machine for sale, the one tile of it: on the farm shop's Machines (./ShopCard.tsx) and on the edit mode shop's tab
 *  (src/farm/DecorShop.tsx). Its picture, its name and its price; one not open yet faded with its level, one the farm
 *  has marked as on the farm (nothing to buy). `onOpen`: its card, which asks first (and says how many more coins it
 *  takes while they are short). */
export function MachineCard({ item, onOpen }: { item: MachineItemView; onOpen: (id: MachineId) => void }) {
  const [scope, nope] = useNope<HTMLButtonElement>()
  const face = (
    <>
      {/* (a machine with no picture of its own shows what it makes: its face, not a good to look up) */}
      <img className="art" src={machineArtUrl(item.id)} alt="" data-face="" />
      <span className="farm-card-name">{item.name}</span>
    </>
  )
  if (item.locked !== undefined)
    return (
      <button ref={scope} className="farm-card decor-card machine-card locked" aria-disabled="true" aria-label={`${item.name}: ${opensWords(item.locked)}`} onClick={nope}>
        <LockCorner level={item.locked} />
        {face}
      </button>
    )
  if (item.owned)
    return (
      <div className="farm-card decor-card machine-card" role="group" aria-label={`${item.name}: on your farm`}>
        {face}
        <span className="farm-card-tags">
          <span className="tag ok">
            <Check weight="bold" />
            On the farm
          </span>
        </span>
      </div>
    )
  return (
    <button
      className="farm-card decor-card machine-card"
      aria-label={`${item.name}: ${coinSum(item.price)} coins`}
      onClick={() => {
        uiClick()
        onOpen(item.id)
      }}
    >
      {face}
      <span className="farm-card-tags">
        <span className={`tag${item.can ? '' : ' short'}`}>
          <Coins n={item.price} short={!item.can} />
        </span>
      </span>
    </button>
  )
}
