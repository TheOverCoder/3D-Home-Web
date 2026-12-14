// Driving, as the farm's rules have it: the levels the track and the special orders open at. Pure data: the rules
// (src/farm/state) and the scene (src/drive) both read it.

/** The level the car drives to the track from, and the level the orders board's special orders come from. */
export const DRIVE_OPENS = { track: 5, special: 8 } as const
