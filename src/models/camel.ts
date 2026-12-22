// TEMPORARY stand-in until the camel is merged
import { Parts, blob, rgb } from '../lib/sculpt'
import type { Structure } from './structures'
export interface CamelPose {
  gait: number
  stride: number
  head: number
  couched: number
}
export const stillCamel = (): Structure => ({ body: { shape: blob(1, 2).place([0, 1.2, 0], [0, 0, 0], [0.4, 0.6, 1]).fill(rgb(0xc49a62), 0) } })
export const camelParts = (max: number) => new Parts({ body: { geometry: stillCamel().body.shape.geometry(), max } }, 'camels')
export const putCamel = (p: any, x: number, z: number, turn: number, _pose: CamelPose, _o: unknown) => {
  p.at(x, 0, z, turn)
  p.put('body', 0, 0, 0)
}
