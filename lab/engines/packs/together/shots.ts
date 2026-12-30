import type { Shots } from '../pack'

// Alone, as one of the two is seen; the two together are drawn by ../../motion/shoot.ts (`pair`, a name of touches.ts).

export const SHOTS: Shots = {
  clink: [{ u: 0.24, view: 0.7 }, { u: 0.58, view: 0.7 }], // prettier-ignore
  'light-other': [{ u: 0.5, view: 0.7 }, { u: 0.5, near: 'hand', zoom: 4, view: 0.7 }], // prettier-ignore
  'light-bend': [{ u: 0.5, view: 0.9 }, { u: 0.95, view: 0.7 }], // prettier-ignore
  'tv-two': [{ u: 0.2, view: 0.5 }, { u: 0.45, view: 0.5 }, { u: 0.7, view: 0.5 }], // prettier-ignore
  'tv-grab': [{ u: 0.15, view: 0.5 }, { u: 0.45, view: 0.5 }, { u: 0.65, view: 0.5 }], // prettier-ignore
}
