import type { Shots } from '../pack'

// Each twice: the moment that says it, from where it reads best, and another one.
export const SHOTS: Shots = {
  'hair-dry': [
    { u: 0.3, view: 1.1 },
    { u: 0.86, view: 0.6 },
  ],
  'closet-choose': [
    { u: 0.06, view: 1.9 },
    { u: 0.78, view: 1.7 },
  ],
  'shirt-mirror': [
    { u: 0.22, view: 0.9 },
    { u: 0.8, view: 2.4 },
  ],
  'hair-wrap': [
    { u: 0.12, view: 1 },
    { u: 0.76, view: 0.6 },
  ],
  'fold-laundry': [
    { u: 0.22, view: 0.9 },
    { u: 0.6, view: 0.9 },
  ],
  ironing: [
    { u: 0.2, view: 0.9 },
    { u: 0.78, view: 0.5 },
  ],
  'sheet-hang': [
    { u: 0.08, view: 0.8 },
    { u: 0.55, view: 1.9 },
  ],
  'coat-brush': [
    { u: 0.05, view: 1.2 },
    { u: 0.52, view: -1 },
  ],
  'shoe-shine': [
    { u: 0.3, view: 0.6 },
    { u: 0.78, view: 0.9 },
  ],
  'phone-signal': [
    { u: 0.54, view: 0.7 },
    { u: 0.8, view: 0.2 },
  ],
  'video-call': [
    { u: 0.08, view: 1 },
    { u: 0.5, view: -1.1 },
  ],
  'voice-note': [
    { u: 0.3, view: 0.9 },
    { u: 0.76, view: -0.8 },
  ],
  'smell-low': [
    { u: 0.42, view: -1.3 },
    { u: 0.76, view: -0.5 },
  ],
  'cloud-point': [
    { u: 0.2, view: -1.2 },
    { u: 0.6, view: -0.6 },
  ],
  'sun-face': [
    { u: 0.42, view: 0.8 },
    { u: 0.02, view: 1.4 },
  ],
  'stone-skip': [
    { u: 0.34, view: -0.9 },
    { u: 0.49, view: -0.5 },
  ],
}
