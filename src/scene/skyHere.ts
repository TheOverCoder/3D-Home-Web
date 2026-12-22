import type { SeasonId } from '../farm/season'
import { seasonNow, weatherNow } from '../farm/state'
import { CLEAR, type Weather } from '../farm/weather'
import { wildsHere } from '../lib/world'

// The season and the weather as they are seen and heard on the map in the scene: the farm's own (src/farm/state/season.ts),
// but behind the old gates it is always a clear summer (src/wilds: nature there "stays as it is"). For the picture and
// the sound only: the farm's rules (what grows, what the rain waters) go on asking the farm, wherever you are.

export const seasonHere = (): SeasonId => (wildsHere() ? 'summer' : seasonNow())
export const weatherHere = (): Weather => (wildsHere() ? CLEAR : weatherNow())
