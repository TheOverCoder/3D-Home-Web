import { useEffect, useState } from 'react'
import { farmSound, uiClick } from '../audio/sound'
import { playGesture } from '../lib/gestures'
import { useHome } from '../store'
import { art } from '../ui/art'
import type { OfficeUpgradeId } from './data'
import { followOf } from './followOrder'
import { follow, followTo } from './following'
import { sourceOf } from './goods/sources'
import { GAME_WAYS, walkThere } from './goods/ways'
import { iconUrl } from './icons'
import { OrdersBoard } from './orderBoard/OrdersBoard'
import { SPECIAL_KEY, officeRows, requestOf, specialPlank, type OrderWay, type OrdersActions, type OrdersView } from './orderBoard/view'
import type { Order } from './orders'
import {
  buyOffice,
  canUndoDecline,
  canUndoSpecial,
  declineOrder,
  declineSpecial,
  farm,
  fillOrder,
  fillRequest,
  fillSpecial,
  machineOwned,
  orderWaitSeconds,
  sendOrder,
  sendRequest,
  specialNow,
  undoDecline,
  undoSpecial,
  useFarm,
} from './state'
import { DRIVE_OPENS, SPECIAL } from './special'
import { toTrack } from '../drive/session'
import { walkTarget } from './walkTargets'

// The order board on the office's computer (the action button at the office opens it): the designed board
// (./orderBoard/OrdersBoard.tsx, which draws an OrdersView and calls OrdersActions) fed with the farm's, with the game's
// sounds on what it does. Each order with what it asks for, what it pays and whether it brings a surprise: Put in (what
// the silo and the barn have of it; the rest can follow), Send once it is all in (paid at once; its crates go out on
// the tractor), or × to decline it (what was put in goes back); a place whose order was declined counts down to the
// next. The office's two upgrades are its second tab; `office-upgrade` (an upgrade asked for) is the same board with
// the card that asks open. A good's picture says where it is made (src/ui/GoodPic.tsx; its way there:
// ./goods/GoodWays.ts).

/** Draws again every second while open: the waits count down with the farm. */
function useSeconds() {
  const [, setNow] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setNow((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
}

/** The board as the farm has it now (copies: the farm's orders change in place). */
export const ordersView = (): OrdersView => ({
  slots: farm.orders.map((slot) => ('order' in slot ? { order: { ...slot.order, lines: slot.order.lines.map((l) => ({ ...l })) } } : { wait: slot.wait })),
  inv: { ...farm.inv },
  wait: orderWaitSeconds(),
  office: officeRows(farm.office),
  coins: farm.coins,
  // a chapter's request, pinned above the places (src/farm/people)
  requests: farm.requests.map((o) => ({ ...o, lines: o.lines.map((l) => ({ ...l })) })),
  // the special order, which you deliver yourself (src/farm/special.ts)
  undo: [...farm.orders.keys(), SPECIAL_KEY].filter((k) => (k === SPECIAL_KEY ? canUndoSpecial() : canUndoDecline(k))),
  special: specialPlank(specialNow(), DRIVE_OPENS.special, SPECIAL.every),
})

/** The way on for an order with nothing in store to put in: the first thing that can be done for it now, down to what a
 *  good is made from (./followOrder.ts) — a remote owned opens its machine or its tool, else a walk there — and the order
 *  is followed from then on (its chip at the top: ./FollowChip.tsx). */
export function orderWay(o: Order): OrderWay {
  const next = followOf(farm, o, machineOwned)
  // (nothing on the farm gives it: where it does come from, as its picture's bubble says)
  const why = sourceOf((o.lines.find((l) => l.want - l.have > farm.inv[l.good]) ?? o.lines[0]).good).words
  if (!next) return { kind: 'none', why }
  const { link } = next
  const remote = link.good && GAME_WAYS.go(link.good)
  if (remote && remote.kind === 'open') {
    return {
      ...remote,
      run: () => {
        follow(o.id)
        remote.run()
      },
    }
  }
  const to = useHome.getState().map === 'farm' ? walkTarget(link.target) : null
  if (!to) return { kind: 'none', why }
  return {
    kind: 'walk',
    pic: link.good ? iconUrl(link.good) : art('basket'),
    say: link.say,
    run: () => {
      follow(o.id)
      followTo(to)
      walkThere(to, link.good)
    },
  }
}

/** The farm's order actions, each with its sound when it did something. */
const actions: OrdersActions = {
  put: (k) => {
    const n = k === SPECIAL_KEY ? fillSpecial() : k < 0 ? fillRequest(requestOf(k)) : fillOrder(k)
    if (n) {
      uiClick()
      farmSound('crate')
    }
    return n
  },
  send: (k) => {
    // the special order is not sent: you drive it (the tractor to the track, the board away)
    if (k === SPECIAL_KEY) {
      if (specialNow().drive !== 'go' || !toTrack('delivery')) return false
      uiClick()
      useHome.getState().closePanel()
      return true
    }
    const ok = k < 0 ? sendRequest(requestOf(k)) : sendOrder(k)
    if (ok) playGesture('interact')
    return ok
  },
  decline: (k) => (k === SPECIAL_KEY ? declineSpecial() : declineOrder(k)),
  undo: (k) => {
    const ok = k === SPECIAL_KEY ? undoSpecial() : undoDecline(k)
    if (ok) uiClick()
    return ok
  },
  buy: (id) => {
    const ok = buyOffice(id)
    if (ok) {
      farmSound('build')
      playGesture('interact')
    }
    return ok
  },
  way: orderWay,
  follow: (o) => follow(o.id),
}

export function OrdersPanel({ asking = null }: { asking?: OfficeUpgradeId | null }) {
  useFarm((s) => s.rev)
  useSeconds()
  const openPanel = useHome((s) => s.openPanel)
  const close = useHome((s) => s.closePanel)
  return <OrdersBoard v={ordersView()} act={actions} asking={asking} onAsk={(id) => openPanel(id ? { kind: 'office-upgrade', id } : { kind: 'orders' })} onClose={close} />
}
