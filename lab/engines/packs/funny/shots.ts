import type { Shots } from '../pack'

export const SHOTS: Shots = {
  'beer-sip': [{ u: 0.05, near: 'hand', zoom: 5 }, { u: 0.34, near: 'mouth', view: 1.4 }, { u: 0.34 }, { u: 0.63 }],
  'wine-swirl': [{ u: 0.15 }, { u: 0.45 }, { u: 0.62, near: 'mouth', view: 1.4 }, { u: 0.86 }],
  'tipsy-stand': [{ u: 0.2 }, { u: 0.4 }, { u: 0.57 }, { u: 0.84 }],
  'tipsy-walk': [
    { u: 0.27, view: 0.2 },
    { u: 0.44, view: 0.2 },
    { u: 0.75, view: 0.2 },
    { u: 0.27, view: 0.6, speed: 0.8 },
  ],
  'tipsy-sing': [{ u: 0.1 }, { u: 0.45, near: 'mouth', zoom: 5 }, { u: 0.45 }, { u: 0.82 }],
  'lamp-hug': [{ u: 0.2 }, { u: 0.2, view: 1.5 }, { u: 0.55, view: 2.4 }, { u: 0.2, near: 'mouth', zoom: 4 }],
  'statue-chat': [{ u: 0.1 }, { u: 0.16 }, { u: 0.5 }, { u: 0.85 }],
  'air-guitar': [{ u: 0.03 }, { u: 0.35 }, { u: 0.75 }, { u: 0.75, view: 1.5 }],
  chicken: [{ u: 0.02 }, { u: 0.27 }, { u: 0.27, view: 1.5 }, { u: 0.52, view: 1.5 }],
  'bucket-hat': [{ u: 0.02 }, { u: 0.19 }, { u: 0.65 }, { u: 0.65, view: 1.5 }],
}
