// Written by ../base/scan.mjs: every engine there is. Not by hand.
import type { AnyEngine } from '../base/engine'
import e0 from '../buildings/engine'
import { lines as e1 } from '../buildings/line'
import { yard as e2 } from '../buildings/yard'
import e3 from '../cloth/engine'
import e4 from '../clothes/engine'
import e5 from '../furniture/engine'
import e6 from '../furniture/room'
import e7 from '../motion/engine'
import e8 from '../nature/engine'
import { land as e9 } from '../nature/land'
import e10 from '../place/engine'
import e11 from '../tools/engine'

export const ENGINES = [e0, e1, e2, e3, e4, e5, e6, e7, e8, e9, e10, e11] as unknown as readonly AnyEngine[]
