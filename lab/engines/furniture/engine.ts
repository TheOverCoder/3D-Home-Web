import { cuboid, box } from '../../../src/models/boxes'
import { merge, rgb } from '../../../src/lib/sculpt'
import type { Engine } from '../base/engine'
import type { Thing } from '../base/thing'

const furniture: Engine<Thing> = {
  id: 'furniture',
  title: 'רהיטים',
  v: 1,
  most: 3000,
  rows: [
    { key: 'wide', label: 'רוחב', group: 'גודל', kind: 'range', min: 0.6, max: 2.4, usual: 1.4, as: 'm' },
    { key: 'wood', label: 'עץ', group: 'צבע', kind: 'colour', from: ['#8a603b', '#5e3f27', '#b58a58'], usual: '#8a603b' },
  ],
  styles: [{ id: 'plain', label: 'פשוט', set: {} }],
  make: (v) => {
    const c = rgb(parseInt((v.wood as string).slice(1), 16))
    const w = (v.wide as number) / 2
    const leg = (x: number, z: number) => cuboid(box(x - 0.03, x + 0.03, 0, 0.72, z - 0.03, z + 0.03), { color: c })
    return {
      parts: { wood: { shape: merge(cuboid(box(-w, w, 0.7, 0.75, -0.4, 0.4), { color: c }), leg(-w + 0.06, -0.34), leg(w - 0.06, -0.34), leg(-w + 0.06, 0.34), leg(w - 0.06, 0.34)) } },
      size: [w, 0.75, 0.4],
    }
  },
}
export default furniture
