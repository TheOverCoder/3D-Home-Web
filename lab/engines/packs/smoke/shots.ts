import type { Shots } from '../pack'

export const SHOTS: Shots = {
  smoke: [{ u: 0.03 }, { u: 0.27, near: 'mouth' }, { u: 0.55 }],
  'smoke-light': [{ u: 0.15 }, { u: 0.56, near: 'mouth', view: 0.35 }, { u: 0.75 }],
  'smoke-tap': [{ u: 0.45 }, { u: 0.45, near: 'hand', zoom: 5 }],
  'smoke-out': [{ u: 0.38 }, { u: 0.55, near: 'hand', zoom: 5 }, { u: 0.9 }],
  'smoke-talk': [{ u: 0.03 }, { u: 0.15 }, { u: 0.43 }],
  'smoke-lean': [{ u: 0.03 }, { u: 0.03, view: 1.57 }, { u: 0.25 }],
  'smoke-sit': [{ u: 0.03 }, { u: 0.25 }, { u: 0.79 }],
  'smoke-nervous': [{ u: 0.04 }, { u: 0.12 }, { u: 0.38 }],
  'smoke-roll': [{ u: 0.4 }, { u: 0.4, near: 'hand', zoom: 5, view: 0 }, { u: 0.8 }],
  'smoke-cough': [{ u: 0.1 }, { u: 0.42 }, { u: 0.42, view: 0 }],
}
