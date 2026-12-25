// The skeleton: the joints the game's people have today, and a waist, a neck, wrists and closing fingers.

export const BONES = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'armL',
  'elbowL',
  'wristL',
  'fingersL',
  'armR',
  'elbowR',
  'wristR',
  'fingersR',
  'thighL',
  'kneeL',
  'ankleL',
  'thighR',
  'kneeR',
  'ankleR',
] as const
export type Bone = (typeof BONES)[number]
export const PARENT: Record<Bone, Bone | null> = {
  hips: null,
  spine: 'hips',
  chest: 'spine',
  neck: 'chest',
  head: 'neck',
  armL: 'chest',
  elbowL: 'armL',
  wristL: 'elbowL',
  fingersL: 'wristL',
  armR: 'chest',
  elbowR: 'armR',
  wristR: 'elbowR',
  fingersR: 'wristR',
  thighL: 'hips',
  kneeL: 'thighL',
  ankleL: 'kneeL',
  thighR: 'hips',
  kneeR: 'thighR',
  ankleR: 'kneeR',
}
export const boneOf = (b: Bone) => BONES.indexOf(b)

/** The arms are sculpted held away from the body, this far from straight down: the armpit is open and the sleeve whole. */
export const ARM_OUT = 0.72
