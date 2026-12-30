import type { Shots } from '../pack'

export const SHOTS: Shots = {
  sing: [
    { u: 0.16, view: 0.5 },
    { u: 0.75, view: 0.5 },
    { u: 0.75, near: 'mouth', zoom: 3, view: 0.4 },
    { u: 0.75, view: -0.9 },
  ],
  'sing-mic': [
    { u: 0.22, view: 0.4 },
    { u: 0.75, view: 0.4 },
    { u: 0.22, near: 'mouth', zoom: 3, view: 0.6 },
    { u: 0.46, view: 0.4 },
  ],
  whistle: [
    { u: 0.25, view: 0.4 },
    { u: 0.75, view: 0.4 },
    { u: 0.25, near: 'mouth', zoom: 3, view: 0.4 },
  ],
  drum: [
    { u: 0.03, view: 0.4 },
    { u: 0.67, view: 0.4 },
    { u: 0.53, near: 'hand', zoom: 3, view: 0.1 },
    { u: 0.67, view: 1.2 },
  ],
  flute: [
    { u: 0.3, view: 0.3 },
    { u: 0.55, view: 0.3 },
    { u: 0.3, near: 'mouth', zoom: 3, view: 0.1 },
    { u: 0.8, view: -0.7 },
  ],
  newspaper: [
    { u: 0.15, view: 0.4 },
    { u: 0.4, view: 0.4 },
    { u: 0.69, view: 0.4 },
    { u: 0.69, view: 2.5 },
  ],
  crossword: [
    { u: 0.14, view: 0.4 },
    { u: 0.34, view: 0.4 },
    { u: 0.7, view: 0.4 },
    { u: 0.7, near: 'hand', zoom: 3, view: 0.7 },
  ],
  selfie: [
    { u: 0.18, view: 0.8 },
    { u: 0.38, view: 0.8 },
    { u: 0.6, view: 0.8 },
    { u: 0.85, view: 0.8 },
  ],
  'text-fast': [
    { u: 0.3, view: 0.5 },
    { u: 0.68, view: 0.5 },
    { u: 0.3, near: 'hand', zoom: 3, view: 0.5 },
    { u: 0.3, view: 1.4 },
  ],
  'knit-real': [
    { u: 0.2, view: 0.4 },
    { u: 0.77, view: 0.4 },
    { u: 0.3, near: 'hand', zoom: 3, view: 0.3 },
    { u: 0.4, near: 'hand', zoom: 3, view: 0.3 },
  ],
}
