import type { Shots } from '../pack'

export const SHOTS: Shots = {
  'tv-watch': [
    { u: 0.2, view: 1.0 },
    { u: 0.7, view: 0.4 },
    { u: 0.3, view: 2.65, zoom: 0.7 },
  ],
  'tv-zap': [
    { u: 0.05, view: 0.9 },
    { u: 0.38, view: 0.9 },
    { u: 0.05, view: 0.4, zoom: 1.6 },
    { u: 0.38, view: 0.4 },
  ],
  'tv-snack': [
    { u: 0.1, view: 0.6 },
    { u: 0.42, view: 0.6 },
    { u: 0.42, near: 'mouth', zoom: 5, view: 0.9 },
    { u: 0.1, near: 'hand', zoom: 4, view: 0.6 },
  ],
  'tv-lean': [
    { u: 0.3, view: 0.4 },
    { u: 0.58, view: 0.9 },
    { u: 0.76, view: 0.4 },
    { u: 0.3, near: 'mouth', zoom: 4, view: 0.6 },
  ],
  'tv-goal': [
    { u: 0.4, view: 0.7 },
    { u: 0.57, view: 0.7 },
    { u: 0.69, view: 0.3 },
    { u: 0.95, view: 0.7 },
  ],
  'tv-doze': [
    { u: 0.1, view: 0.7 },
    { u: 0.6, view: -0.7 },
    { u: 0.68, view: 0.7 },
    { u: 0.6, view: 0.7 },
  ],
  'tv-cry': [
    { u: 0.24, view: 0.5 },
    { u: 0.7, view: 0.5 },
    { u: 0.2, near: 'mouth', zoom: 4, view: 0.5 },
  ],
  'tv-floor': [
    { u: 0.12, view: 1.4 },
    { u: 0.4, view: 0.7 },
    { u: 0.6, view: 2.4 },
  ],
  'tv-fix': [
    { u: 0.2, view: 1.8 },
    { u: 0.27, view: 1.8 },
    { u: 0.7, view: 2.2 },
    { u: 0.3, near: 'hand', zoom: 4, view: 1.6 },
  ],
  gamepad: [
    { u: 0.2, view: 0.4 },
    { u: 0.7, view: 0.4 },
    { u: 0.2, near: 'hand', zoom: 4, view: 1.1 },
  ],
}
