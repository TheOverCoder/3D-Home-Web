import type { Shots } from '../pack'

export const SHOTS: Shots = {
  'ice-cream': [
    { u: 0.18, view: 0.5 },
    { u: 0.45, view: 0.5 },
    { u: 0.64, view: 0.5 },
    { u: 0.18, near: 'mouth', zoom: 4, view: 0.5 },
  ],
  sandwich: [
    { u: 0.2, view: 0.4 },
    { u: 0.4, view: 0.4 },
    { u: 0.74, view: 0.4 },
    { u: 0.4, near: 'mouth', zoom: 4, view: 0.6 },
  ],
  noodles: [
    { u: 0.12, view: 0.5 },
    { u: 0.5, view: 0.5 },
    { u: 0.5, near: 'mouth', zoom: 4, view: 0.7 },
    { u: 0.5, view: 1.3 },
  ],
  pizza: [
    { u: 0.7, view: 0.3 },
    { u: 0.36, view: 0.9 },
    { u: 0.36, near: 'mouth', zoom: 4, view: 0.9 },
    { u: 0.14, view: 0.6 },
  ],
  'belly-full': [
    { u: 0.33, view: 0.7 },
    { u: 0.4, view: 0.7 },
    { u: 0.6, view: 0.9 },
  ],
  fridge: [
    { u: 0.1, view: -1.2 },
    { u: 0.29, view: 2.45 },
    { u: 0.56, view: 0.9 },
    { u: 0.81, view: 1.7 },
  ],
  'chop-veg': [
    { u: 0.3, view: -0.9 },
    { u: 0.2, view: 0.9 },
    { u: 0.3, near: 'hand', zoom: 4, view: 1.4 },
    { u: 0.3, near: 'hand', zoom: 4, view: -1 },
  ],
  salt: [
    { u: 0.12, view: -0.95 },
    { u: 0.45, view: -0.95 },
    { u: 0.8, view: -0.95 },
    { u: 0.45, near: 'hand', zoom: 2.5, view: -0.95 },
  ],
  'first-coffee': [
    { u: 0.82, view: 0.5 },
    { u: 0.04, view: 0.5 },
    { u: 0.04, near: 'mouth', zoom: 4, view: 0.4 },
    { u: 0.26, view: 0.5 },
  ],
  bottle: [
    { u: 0.32, view: 0.9 },
    { u: 0.32, near: 'mouth', zoom: 4, view: 0.9 },
    { u: 0.66, view: 0.5 },
    { u: 0.66, near: 'mouth', zoom: 4, view: 0.5 },
  ],
}
