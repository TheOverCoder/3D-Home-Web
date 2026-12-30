import type { Shots } from '../pack'

export const SHOTS: Shots = {
  sneeze: [
    { u: 0.22, view: 0.7 },
    { u: 0.44, view: 0.9 },
    { u: 0.58, view: 0.7 },
    { u: 0.58, view: -0.7 },
  ],
  'tie-shoe': [
    { u: 0.3, view: 0.7 },
    { u: 0.5, view: 1.5 },
    { u: 0.8, view: 0.2 },
    { u: 0.5, near: 'hand', zoom: 4, view: 0.7 },
  ],
  cough: [
    { u: 0.27, view: 0.7 },
    { u: 0.38, view: 0.9 },
    { u: 0.55, view: 0.4 },
    { u: 0.27, near: 'mouth', zoom: 5, view: 0.9 },
  ],
  'nose-blow': [
    { u: 0.4, view: 0.7 },
    { u: 0.5, view: 0.2 },
    { u: 0.74, view: 0.5 },
    { u: 0.4, near: 'mouth', zoom: 5, view: 0.7 },
  ],
  'back-scratch': [
    { u: 0.25, view: -2.4 },
    { u: 0.35, view: -0.8 },
    { u: 0.75, view: 2.4 },
    { u: 0.8, view: 0.9 },
  ],
  'watch-look': [
    { u: 0.3, view: 0.5 },
    { u: 0.65, view: 0.5 },
    { u: 0.65, view: 1.2 },
    { u: 0.65, near: 'hand', zoom: 5, view: 0.3 },
  ],
  keys: [
    { u: 0.15, view: 0.5 },
    { u: 0.38, view: 1.5 },
    { u: 0.68, view: 0.5 },
    { u: 0.92, view: 0.2 },
  ],
  glasses: [
    { u: 0.18, view: 0.8 },
    { u: 0.45, view: 0.5 },
    { u: 0.76, view: 0.7 },
    { u: 0.98, near: 'mouth', zoom: 4, view: 0.5 },
  ],
  hot: [
    { u: 0.05, view: 0.5 },
    { u: 0.45, view: 0.9 },
    { u: 0.7, view: -0.5 },
    { u: 0.05, near: 'mouth', zoom: 3, view: 0.5 },
  ],
  hiccup: [
    { u: 0.06, view: 0.6 },
    { u: 0.245, view: 0.6 },
    { u: 0.55, view: 0.6 },
    { u: 0.78, view: 0.6 },
  ],
}
