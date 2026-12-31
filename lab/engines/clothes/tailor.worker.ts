import { sew, warm, type Order, type Parcel } from './bench'

// The tailor's Worker: orders in, parcels out; a newer order is heard between two steps of an older one.

const port = globalThis as unknown as { onmessage: ((e: MessageEvent<Order>) => void) | null; postMessage: (p: Parcel | 'here', give?: Transferable[]) => void; setTimeout: typeof setTimeout }
// (between two steps it says that it is still at it)
const breathe = () => {
  port.postMessage('here')
  return new Promise<void>((go) => void port.setTimeout(go, 0))
}
port.onmessage = (e) => void sew(e.data, (p) => port.postMessage(p, p.bytes ? [p.bytes] : []), breathe)
void warm()
port.postMessage('here')
