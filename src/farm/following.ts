import { create } from 'zustand'
import { debugSet } from '../lib/debug'

// Which order you follow (the board's "Show me", ./OrdersPanel.tsx; its chip at the top, ./FollowChip.tsx): one at a
// time, by its key while the page is open. This sitting's only, never in the save: an order's key is new each time a farm
// is read, so a farm loaded follows none.

interface Following {
  /** the order's key (null: none) */
  id: number | null
  /** where the last walk for it went (its chip glows while you walk there) */
  to: string | null
}
export const useFollowing = create<Following>()(() => ({ id: null, to: null }))

/** Follows an order, in the place of the one followed before. */
export const follow = (id: number) => useFollowing.setState({ id })
/** A walk for the order followed set off to this thing. */
export const followTo = (to: string) => useFollowing.setState({ to })
/** Follows none. */
export const unfollow = () => useFollowing.setState({ id: null, to: null })

debugSet('follow', { now: () => useFollowing.getState().id, start: follow, stop: unfollow })
