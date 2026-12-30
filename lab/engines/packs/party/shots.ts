import type { Shots } from '../pack'

// prettier-ignore
export const SHOTS: Shots = {
  candles: [{ u: 0.3 }, { u: 0.45 }, { u: 0.6, view: 1.5 }, { u: 0.82 }],
  toast: [{ u: 0.05, near: 'hand', zoom: 5 }, { u: 0.36 }, { u: 0.75, near: 'mouth', view: 1.4 }, { u: 0.75 }],
  'circle-star': [{ u: 0.02 }, { u: 0.25 }, { u: 0.75 }, { u: 0.25, view: 1.5 }],
  'circle-clap': [{ u: 0.02 }, { u: 0.25 }, { u: 0.52 }],
  train: [{ u: 0.12, view: 1.3 }, { u: 0.37, view: 1.3 }, { u: 0.87, view: 1.3 }, { u: 0.87 }],
  'train-lead': [{ u: 0.02 }, { u: 0.14 }, { u: 0.4 }, { u: 0.87 }],
  'party-jump': [{ u: 0.02 }, { u: 0.27 }, { u: 0.52 }, { u: 0.77 }],
  'step-glass': [{ u: 0.1 }, { u: 0.35 }, { u: 0.6 }, { u: 0.85 }],
  confetti: [{ u: 0.2 }, { u: 0.29 }, { u: 0.45, zoom: 0.8 }, { u: 0.7, zoom: 0.8 }],
  'party-horn': [{ u: 0.05, near: 'hand', zoom: 5 }, { u: 0.4 }, { u: 0.4, near: 'mouth', view: 1.4, zoom: 5 }, { u: 0.68 }],
  'selfie-in': [{ u: 0.02 }, { u: 0.3 }, { u: 0.6 }, { u: 0.84 }],
  'cake-bite': [{ u: 0.12 }, { u: 0.12, near: 'hand', zoom: 4 }, { u: 0.38, near: 'mouth', view: 1.4 }, { u: 0.7 }],
  'shy-wall': [{ u: 0.2, view: 0.4, who: 'farmer' }, { u: 0.55, view: 0.4, who: 'farmer' }, { u: 0.2, near: 'mouth', zoom: 3, view: 0.2, who: 'farmer' }],
  'bar-lean': [{ u: 0.05, view: 2.2 }, { u: 0.32, view: 1.4 }, { u: 0.7, view: 1.4 }, { u: 0.7, view: 2.6 }],
  'stool-spin': [{ u: 0.02 }, { u: 0.25 }, { u: 0.5 }, { u: 0.75 }],
  order: [{ u: 0.02, view: 1.4 }, { u: 0.3, view: 1.4 }, { u: 0.64, view: 1.4 }, { u: 0.3, view: 2.4 }],
  'tap-pour': [{ u: 0.02, view: 1.4 }, { u: 0.3, view: 1.4 }, { u: 0.68, view: 1.4 }, { u: 0.88, view: 1.4 }],
  shaker: [{ u: 0.1 }, { u: 0.35 }, { u: 0.7 }, { u: 0.1, near: 'hand', zoom: 4 }],
  'joke-tell': [{ u: 0.12, view: 1.3 }, { u: 0.46, view: 1.3 }, { u: 0.75, view: 1.3 }],
  'joke-laugh': [{ u: 0.02, view: -1.3 }, { u: 0.22, view: -1.3 }, { u: 0.55, view: -1.3 }, { u: 0.55, view: 1.4 }],
  'bar-sleep': [{ u: 0.3, view: 1.4 }, { u: 0.65, view: 1.4 }, { u: 0.3, view: 2.4 }, { u: 0.3, view: -1.2 }],
}
