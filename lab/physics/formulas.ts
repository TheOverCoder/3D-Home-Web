// The formulas of the laws, each once. Everything is in metres, kilos, seconds and newtons, so that what one gives another
// takes: the speed gravity gave goes into the blow, the softness that lets a thing sink is the one that eases it. Each is
// held to the book by formulas.test.ts.

/** gravity: metres a second, each second */
export const G = 9.81
/** how heavy the air is, kilos in a cube of a metre */
const AIR = 1.2
/** air: how much of its speed a thing keeps through a step of `h`. ½·ρ·C·A·v², asked at the step's end: it never turns one back. */
export const keptInAir = (kg: number, area: number, speed: number, h: number, round = 1) => 1 / (1 + (0.5 * AIR * round * area * speed * h) / kg)
/** the same on a sheet so heavy (kilos a square metre): it is its face that the air takes hold of, by so much of the speed as goes
 *  through it; along it there is next to nothing. `FLAT`: the drag of a flat plate (OpenStax, 6.4) */
export const FLAT = 1.12
export const ALONG = 0.02
export const sheetKeeps = (heavy: number, speed: number, h: number, along = false) => keptInAir(heavy, 1, speed, h, along ? ALONG : FLAT)
/** the speed at which air holds what falls: √(2mg / ρCA) */
export const fallsAt = (kg: number, area: number, round = 1) => Math.sqrt((2 * kg * G) / (AIR * round * area))
/** share: two that meet weigh together 1 / (1/a + 1/b); what is fixed weighs without end */
export const together = (a: number, b: number) => 1 / (1 / a + 1 / b)
/** soft: how hard a column of a soft matter is, newtons a metre: k = E·A / L (Hooke, Young). `young`: pascals; `area`: what presses on
 *  it, `face`: its own whole side, square metres; `long`: how thick it is there. What is pressed in the middle of a wide cushion is
 *  held by what is round it too: the load goes wider by half a metre to each metre down on every side, until the whole side
 *  carries it, and 1/k is the sum of the slices, ∫ dz / (E·A(z)). formulas.test.ts has what another engine says of it. */
export const columnOf = (young: number, area: number, face: number, long: number) => {
  const [s, whole] = [Math.sqrt(Math.min(area, face)), Math.sqrt(face)]
  const z = Math.min(long, whole - s)
  return young / (1 / s - 1 / (s + z) + (long - z) / face)
}
/** soft: a ball full of air is as hard as its air and not as its skin. Pressed in by x it lies on a round of π·2R·x, and its air
 *  presses on that (Pascal): F = p·A, k = 2π·R·p. `BLOWN`: how much more than the air outside there is in a football, pascals (it
 *  may have 0.6 to 1.1 of an atmosphere) */
export const BLOWN = 8e4
export const blownOf = (round: number, more = BLOWN) => 2 * Math.PI * round * more
/** soft: two springs one on the other, newtons a metre */
export const stiffOf = (a: number, b: number) => 1 / (1 / a + 1 / b)
/** soft: how deep a thing at rest sinks: weight / stiffness (Hooke) */
export const sinks = (kg: number, stiff: number) => (kg * G) / stiff
/** blow: the most two press each other as they meet, newtons. What moves is taken in by what gives: ½mv² + m·g·x = ½k·x², F = k·x. */
export const blowOf = (kg: number, speed: number, stiff: number, rests = 0) => {
  const w = rests * G
  return w + Math.sqrt(w * w + stiff * kg * speed * speed)
}
/** strength: what a matter of so much `holds` takes, newtons on a square centimetre. The two numbers were fitted to 59 cases
 *  of who breaks and who does not (53 come out right). */
export const limitOf = (holds: number) => 60 * 2.2 ** holds
/** grip: how far what slides at `speed` goes: v² / 2μg */
export const slides = (speed: number, grip: number) => (speed * speed) / (2 * grip * G)
/** bounce: how much of the speed two matters return together. The blow is stored in both as in two springs in a row, most of it
 *  in the softer, and each gives back its own part: e² = (a²/k₁ + b²/k₂) / (1/k₁ + 1/k₂) */
export const backOf = (a: number, b: number, k1: number, k2: number) => Math.sqrt(((a * a) / k1 + (b * b) / k2) / (1 / k1 + 1 / k2))
/** bounce: how much of its swing a spring loses so that what lands on it goes back as fast as that: e = exp(−πζ / √(1 − ζ²)) */
export const ringsOf = (back: number) => {
  const l = Math.log(Math.max(0.02, back))
  return -l / Math.sqrt(Math.PI ** 2 + l * l)
}
/** float: how heavy water is, kilos in a cube of a metre, and what so much room under it is pushed up by (Archimedes) */
export const WATER = 1000
export const floats = (room: number, g = G) => WATER * room * g
/** how long a weight on a rope takes there and back: 2π√(L / g) */
export const swings = (long: number) => 2 * Math.PI * Math.sqrt(long / G)
/** how fast what rolls gains speed down a slope, against what slides with no grip: 1 / (1 + I / mr²) */
export const rolls = (round: number) => 1 / (1 + round)
/** steps: in how many parts a move is reckoned, so that nothing goes further in one than what is thinnest there */
export const partsOf = (way: number, thin: number, most = 8) => Math.max(1, Math.min(most, Math.ceil(way / thin)))
