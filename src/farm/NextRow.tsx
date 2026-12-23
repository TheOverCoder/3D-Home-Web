import { NavigationArrow } from '../ui/glyphs'
import { art } from '../ui/art'
import { iconUrl } from './icons'
import type { NextPress } from './nextPress'
import type { NextItem } from './nextUp'
import './NextRow.css'

/** What is next (src/farm/nextUp.ts), in one row: its picture, its words, and how far along ("22/30"). On the welcome
 *  back and in the trophy's bubble at the top. */
export function NextRow({ next }: { next: NextItem }) {
  const pic = 'item' in next.pic ? iconUrl(next.pic.item) : art(next.pic.art)
  return (
    <div className="away-next" role="group" aria-label={`Next: ${next.words}${next.of !== undefined ? `, ${next.have ?? 0} of ${next.of}` : ''}`}>
      {/* (what the words beside it name, with a button of its own: no place where a good is made) */}
      <img className="art" src={pic} alt="" draggable={false} data-face="" />
      <span className="away-next-words">
        <b>Next</b>
        {next.words}
      </span>
      {next.of !== undefined && (
        <span className="tag">
          {Math.min(next.have ?? 0, next.of)}/{next.of}
        </span>
      )}
    </div>
  )
}

/** What stands before the words of the button beside it: the picture of where it goes, else the arrow. */
export const PressPic = ({ press }: { press: NextPress }) => (press.pic ? <img className="art next-press-pic" src={press.pic} alt="" draggable={false} /> : <NavigationArrow weight="fill" />)
