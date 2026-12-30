import type { Shots } from '../pack'

export const SHOTS: Shots = {
  'wash-soap': [
    { u: 0.2, view: 1 },
    { u: 0.48, view: 1 },
    { u: 0.48, near: 'hand', zoom: 4, view: 0.9 },
    { u: 0.94, view: 1 },
  ],
  'dry-towel': [
    { u: 0.35, view: 1.8 },
    { u: 0.35, near: 'hand', zoom: 4, view: 1.6 },
    { u: 0.7, view: 1.2 },
    { u: 0.94, view: 1.2 },
  ],
  teeth: [
    { u: 0.24, view: 1.1 },
    { u: 0.24, near: 'mouth', zoom: 4, view: 0.5 },
    { u: 0.86, view: 1.1 },
    { u: 0.24, view: -1.1 },
  ],
  shave: [
    { u: 0.19, view: -0.9 },
    { u: 0.19, near: 'mouth', zoom: 4, view: -0.4 },
    { u: 0.76, near: 'mouth', zoom: 4, view: 0.6 },
    { u: 0.76, view: 1.1 },
  ],
  comb: [
    { u: 0.12, view: -0.9 },
    { u: 0.22, near: 'mouth', zoom: 3, view: -1.1 },
    { u: 0.78, view: 0.7 },
    { u: 0.55, view: -1.2 },
  ],
  'face-splash': [
    { u: 0.06, view: 1.1 },
    { u: 0.31, view: 1.1 },
    { u: 0.31, near: 'mouth', zoom: 4, view: 0.9 },
    { u: 0.88, view: 1.1 },
  ],
  lipstick: [
    { u: 0.3, view: 1.1 },
    { u: 0.3, near: 'mouth', zoom: 4, view: 0.7 },
    { u: 0.8, view: 1 },
    { u: 0.8, view: 2.6 },
  ],
  perfume: [
    { u: 0.19, view: -0.4 },
    { u: 0.42, view: 0.5 },
    { u: 0.65, view: 0.5 },
    { u: 0.88, view: 0.5 },
  ],
  'mirror-pose': [
    { u: 0.2, view: -0.7 },
    { u: 0.7, view: 0.8 },
    { u: 0.2, view: 2.6 },
    { u: 0.7, view: 2.6 },
  ],
  choose: [
    { u: 0.12, view: 1.8 },
    { u: 0.52, view: 1.2 },
    { u: 0.76, view: 1.8 },
    { u: 0.9, view: 2.6 },
  ],
  change: [
    { u: 0.12, view: 0.5 },
    { u: 0.24, view: 0.5 },
    { u: 0.31, view: 0.5 },
    { u: 0.45, view: 0.5 },
  ],
  outfit: [
    { u: 0.02, view: 0.9 },
    { u: 0.15, view: 0.9 },
    { u: 0.62, view: 0.9 },
    { u: 0.62, view: 2.6 },
  ],
}
