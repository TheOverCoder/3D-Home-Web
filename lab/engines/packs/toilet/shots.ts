import type { Shots } from '../pack'

export const SHOTS: Shots = {
  'wait-cross': [
    { u: 0.02, view: 0.4 },
    { u: 0.31, view: 0 },
    { u: 0.31, view: 1 },
    { u: 0.31, near: 'mouth', zoom: 4, view: 0.3 },
  ],
  'wait-dance': [
    { u: 0.25, view: 0.5 },
    { u: 0.75, view: 0.5 },
    { u: 0.31, near: 'mouth', zoom: 3, view: 0.4 },
  ],
  'knock-wait': [
    { u: 0.15, view: -1.9 },
    { u: 0.45, view: -2.5 },
    { u: 0.8, view: -1.9 },
    { u: 0.45, view: 1.4 },
  ],
  'door-in': [
    { u: 0.14, view: -0.8 },
    { u: 0.27, view: -0.3 },
    { u: 0.5, view: -0.3 },
    { u: 0.85, view: -0.3 },
  ],
  'door-out': [
    { u: 0.05, view: 0.2 },
    { u: 0.48, view: 0.5 },
    { u: 0.68, view: 0.5 },
    { u: 0.84, view: 0.2 },
  ],
  flush: [
    { u: 0.1, view: 2.6 },
    { u: 0.42, view: 2.6 },
    { u: 0.42, view: -2.2 },
    { u: 0.72, view: 2.6 },
  ],
  'air-out': [
    { u: 0.115, view: 0.5 },
    { u: 0.3, view: 0.5 },
    { u: 0.3, near: 'mouth', zoom: 3, view: 0.8 },
    { u: 0.7, view: 0.4 },
  ],
  'paper-out': [
    { u: 0.05, view: 0 },
    { u: 0.45, view: 0 },
    { u: 0.55, view: 0.35 },
  ],
  hurry: [
    { u: 0.25, view: 0.5 },
    { u: 0.75, view: 1.2 },
    { u: 0.25, near: 'mouth', zoom: 3, view: 0.4 },
  ],
  'sink-odd': [
    { u: 0.1, view: 3.14 },
    { u: 0.35, view: 3.14 },
    { u: 0.78, view: 3.14 },
    { u: 0.35, view: 2.3 },
  ],
}
