import { merge, rgb } from '../../lib/sculpt'
import { berry, cake } from '../../models/kit/goods'

/** A cheesecake: a pale baked cream on a biscuit base, three strawberries on top. */
export const make = () => cake(rgb(0xc9935a), rgb(0xfbf1dc), merge(berry([0.048, 0.132, 0.0], 0), berry([-0.026, 0.132, 0.044], 2), berry([-0.026, 0.132, -0.044], 4)))
