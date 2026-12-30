import type { Shots } from '../pack'

export const SHOTS: Shots = {
  squats: [
    { u: 0.02, view: 1.0 },
    { u: 0.3, view: 1.2 },
    { u: 0.52, view: 1.2 },
    { u: 0.52, view: 0.3 },
  ],
  curls: [
    { u: 0.01, view: 0.5 },
    { u: 0.27, view: 0.5 },
    { u: 0.27, view: -0.9 },
    { u: 0.74, view: 0.5 },
  ],
  'jog-spot': [
    { u: 0.25, view: 1.3 },
    { u: 0.5, view: 1.3 },
    { u: 0.75, view: 1.3 },
    { u: 0.25, view: 0.4 },
  ],
  box: [
    { u: 0.02, view: 0.9 },
    { u: 0.12, view: 0.9 },
    { u: 0.45, view: 0.9 },
    { u: 0.02, view: 0.2 },
  ],
  'yoga-tree': [
    { u: 0.3, view: 0.1 },
    { u: 0.66, view: 0.1 },
    { u: 0.3, view: 0.9 },
  ],
  plank: [
    { u: 0.3, view: 1.35, zoom: 0.8 },
    { u: 0.3, view: 0.7 },
    { u: 0.74, view: 1.35, zoom: 0.8 },
  ],
  'sit-ups': [
    { u: 0.02, view: 1.3 },
    { u: 0.3, view: 1.3 },
    { u: 0.5, view: 1.3 },
    { u: 0.5, view: 0.6 },
  ],
  skip: [
    { u: 0.02, view: 0.6 },
    { u: 0.25, view: 0.9 },
    { u: 0.5, view: 0.6 },
    { u: 0.78, view: 0.9 },
  ],
  'keep-up': [
    { u: 0.06, view: 0.8 },
    { u: 0.18, view: 0.8 },
    { u: 0.31, view: 0.8 },
    { u: 0.81, view: 0.8 },
  ],
  breath: [
    { u: 0.06, view: 1.2 },
    { u: 0.19, view: 1.2 },
    { u: 0.82, view: 0.7 },
  ],
}
