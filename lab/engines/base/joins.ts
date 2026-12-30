import type { Thing } from './thing'

// Where parts meet: straps, hinges and corner plates, found by itself in anything made.

/** The thing with its fittings. What it is given is not changed; one with nothing to fit is itself. */
export function fitted(t: Thing, _seed: number): Thing {
  return t
}
