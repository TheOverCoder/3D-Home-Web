import { packed } from '../packs/index.acts'
import type { Act } from './act'
import { ACTS } from './acts'

// Which act goes with which thing: simply to have it in the hand on the way, and to work with it.

/** The way a person has each thing in the hand while they walk, stand or sit. */
const CARRIED: Record<string, string> = {
  hoe: 'shoulder',
  spade: 'shoulder',
  rake: 'shoulder',
  fork: 'shoulder',
  broom: 'shoulder',
  net: 'shoulder',
  rod: 'shoulder',
  barrow: 'barrow',
  bucket: 'carry-bucket',
  can: 'carry',
  basket: 'carry',
  bag: 'carry',
  seedbag: 'carry',
  crate: 'carry-crate',
  sack: 'carry-sack',
  log: 'carry-sack',
  stone: 'carry-sack',
  bench: 'carry-crate',
  lantern: 'carry-light',
  umbrella: 'carry-umbrella',
  flowers: 'carry-flowers',
  balloon: 'carry-balloon',
  kite: 'kite',
  cane: 'cane',
  hose: 'hose',
  reins: 'carry-reins',
  tray: 'carry-tray',
  plate: 'carry-plate',
  pan: 'carry-pan',
  cup: 'carry-cup',
  teapot: 'carry-cup',
  jug: 'carry-cup',
  wheel: 'carry-two',
  pin: 'carry-two',
  dough: 'carry-two',
  ball: 'carry-two',
  book: 'carry-two',
  camera: 'carry-two',
  apple: 'carry-small',
  bread: 'carry-small',
  phone: 'carry-small',
  letter: 'carry-small',
  rag: 'carry-small',
  pencil: 'carry-small',
  ...packed('carried'),
}
/** What is done with a thing when more than one act could be, or its own act holds another like it (null: only carried). */
const USED: Record<string, string | null> = {
  paint: 'paint-wall',
  bucket: 'feed',
  basket: 'pick-high',
  cup: 'drink',
  flowers: 'smell',
  phone: 'phone',
  jug: 'pour',
  bread: 'bite',
  plate: 'eat',
  stool: 'milk',
  ball: 'toss',
  barrow: 'barrow',
  kite: 'kite',
  cane: 'cane',
  hose: 'hose',
  log: 'put-log',
  stone: 'put-stone',
  ...packed('used'),
}
/** The act that simply carries a thing of ../tools: over a walk, a seat, or standing. */
export const carryOf = (what: string): string => CARRIED[what] ?? 'carry-low'
/** The act that works with it, or null for what is only carried. */
export function workOf(what: string): string | null {
  if (what in USED) return USED[what]
  let a: Act | undefined
  for (const b of ACTS.values()) if (!a && b.group !== 'carry' && b.holds?.[0]?.what === what) a = b
  return a?.id ?? null
}
