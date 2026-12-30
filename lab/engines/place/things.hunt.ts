import * as THREE from 'three'
import type { Dice } from '../base/dice'
import { settled, surprise, type Engine } from '../base/engine'
import { STEPS, type Left, type Step } from '../base/keep'
import type { Values } from '../base/rows'
import { thingTris, type Thing } from '../base/thing'
import type { Item, Place } from './engine'
import { thingPrint } from './prints.hunt'
import { PlaceStage, still } from './stage'

// The hunter's own tools for the things' line (update-v1/WORLD-PLAN.md, section 9): every engine of things there is and every
// kind it makes, found by themselves; a thing's faces, so that it can be seen what went and what came back; and a place's
// triangles, draws and what its stage lets go of. Nothing here mends anything.

/** Every engine that makes a thing, whichever file it stands in: what is added later is here by itself. */
export function enginesOfThings(): Engine<Thing>[] {
  const files = import.meta.glob<Record<string, unknown>>(['../*/engine.ts', '../buildings/{yard,line}.ts', '../furniture/room.ts', '../nature/land.ts'], { eager: true })
  const out = new Map<string, Engine<Thing>>()
  for (const [path, m] of Object.entries(files)) {
    // (a place is made of the others; people, cloth and motion are no things)
    if (/\/(place|cloth|clothes|motion|page)\//.test(path)) continue
    for (const e of Object.values(m)) {
      const q = e as Partial<Engine<Thing>> | null
      if (!q || typeof q !== 'object' || typeof q.make !== 'function' || !Array.isArray(q.rows) || !Array.isArray(q.styles) || typeof q.id !== 'string' || out.has(q.id)) continue
      try {
        const r = surprise(q as Engine<Thing>, 1)
        const t = (q as Engine<Thing>).make(r.values, r.seed) as Partial<Thing>
        if (t && typeof t === 'object' && t.parts && t.size) out.set(q.id, q as Engine<Thing>)
      } catch {
        // (it is told of where its own things are tried)
      }
    }
  }
  return [...out.values()]
}
/** Every kind an engine makes (its row `kind`, or `room`; none: its styles), each as the dice dress it for this number. */
export function kindsOf(e: Engine<Thing>, n: number): { name: string; values: Values; seed: number }[] {
  const row = e.rows.find((r) => r.kind === 'choice' && (r.key === 'kind' || r.key === 'room'))
  if (row?.kind !== 'choice')
    return (e.styles.length ? e.styles : [undefined]).map((s) => {
      const r = surprise(e, n, { style: s?.id })
      return { name: `${e.id} ${s?.id ?? ''} ${n}`, values: r.values, seed: r.seed }
    })
  return row.options.map(([id], k) => {
    const r = surprise(e, n * 131 + k)
    return { name: `${e.id} ${row.key}=${id} ${n}`, values: settled(e, { ...r.values, [row.key]: id }), seed: r.seed }
  })
}

/** How a thing is left, of any kind: a plain number, or each step its own; at the ends more often than not. */
export function anyLeft(d: Dice): Left {
  const one = () => (d.yes(0.5) ? d.pick([0, 1]) : Math.round(d() * 100) / 100)
  if (d.yes(0.3)) return one()
  return Object.fromEntries(STEPS.filter(() => d.yes(0.8)).map((s) => [s, one()]))
}
export const stepLeft = (l: Left, s: Step): number => (typeof l === 'number' ? l : (l[s] ?? 0))
/** The same and more of it: each step as much left or more. */
export const moreLeft = (l: Left, d: Dice): Left => Object.fromEntries(STEPS.map((s) => [s, d.yes(0.5) ? stepLeft(l, s) : stepLeft(l, s) + (1 - stepLeft(l, s)) * d()]))

/** What there still is of the faces a thing was made with (what was nailed over it later is not counted). */
export function faces(t: Thing, was: Thing): Set<string> {
  const out = new Set<string>()
  for (const [k, p] of Object.entries(t.parts)) {
    const made = was.parts[k]
    if (!made) continue
    const [i, n] = [p.shape.i, made.shape.count]
    for (let j = 0; j < i.length; j += 3) if (i[j] < n && i[j + 1] < n && i[j + 2] < n) out.add(`${k} ${i[j]} ${i[j + 1]} ${i[j + 2]}`)
  }
  return out
}
/** Numbers that are none, in a thing: which part. */
export function notNumbers(t: Thing): string[] {
  const out: string[] = []
  for (const [k, p] of Object.entries(t.parts)) {
    for (const l of ['p', 'c', 'c2', 'm', 't', 's'] as const) if (p.shape[l].some((x) => !Number.isFinite(x))) out.push(`${k}.${l}`)
    if (p.shape.i.some((x) => !Number.isInteger(x) || x < 0 || x >= p.shape.count)) out.push(`${k}.i`)
  }
  if (![...t.size, ...(t.solids ?? []).flatMap((s) => [...s.at, ...s.half]), ...(t.marks ?? []).flatMap((m) => m.at)].every(Number.isFinite)) out.push('size, solids or marks')
  return out
}
/** The lowest and highest point of a thing. */
export function spanY(t: Thing): [number, number] {
  let [lo, hi] = [Infinity, -Infinity]
  for (const p of Object.values(t.parts))
    for (const v of new Set(p.shape.i)) {
      const y = p.shape.p[v * 3 + 1]
      if (y < lo) lo = y
      if (y > hi) hi = y
    }
  return [lo, hi]
}
export const same = (a: Thing, b: Thing) => thingPrint(a) === thingPrint(b)

// ── a place ──

export const trisOf = (items: readonly Item[]) => items.reduce((n, i) => n + thingTris(i.thing) * i.spots.length, 0)
/** What is wrong with a place as plain data: a number that is none, a thing with nothing, a spot off the ground. */
export function unsound(p: Place): string[] {
  const out: string[] = []
  for (const [n, i] of [...p.items.entries(), ...(p.grown ?? []).map((g, k): [number, Item] => [-1 - k, g])]) {
    const name = `${n < 0 ? 'grown ' : ''}${i.what} ${i.recipe?.values?.kind ?? ''} (${n})`
    for (const s of i.spots) if (![...s.at, s.yaw, s.scale ?? 1, s.y ?? 0].every(Number.isFinite)) out.push(`${name}: a spot that is no number`)
    for (const q of notNumbers(i.thing)) out.push(`${name}: ${q} is no number`)
    if (p.ground)
      for (const s of i.spots)
        if (Math.hypot(s.at[0] - p.ground.mid[0], s.at[1] - p.ground.mid[1]) > p.ground.r * 1.6 + 4)
          out.push(`${name}: stands ${Math.hypot(...s.at).toFixed(1)} m out, and the ground is ${p.ground.r.toFixed(1)}`)
  }
  for (const w of p.people) if (![...w.at, w.yaw].every(Number.isFinite)) out.push('somebody at no number')
  if (!Number.isFinite(p.tris)) out.push('triangles: no number')
  return out
}
/** A place as it is drawn (what stands; the ground and the people are not here): meshes, triangles, and its geometries. */
export function drawnOf(p: Place, seed: number): { draws: number; tris: number; geometries: THREE.BufferGeometry[]; stage: PlaceStage } {
  // (only what `stand` needs of a stage: a whole one wants a canvas)
  const stage = Object.create(PlaceStage.prototype) as PlaceStage
  Object.assign(stage, { root: new THREE.Group(), stands: [], seed, tris: 0 })
  stage.stand(p)
  return { ...countOf(stage), stage }
}
export function countOf(stage: PlaceStage): { draws: number; tris: number; geometries: THREE.BufferGeometry[] } {
  const geometries: THREE.BufferGeometry[] = []
  let [draws, tris] = [0, 0]
  stage.root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry
    if (!g) return
    draws++
    tris += (g.index ?? g.getAttribute('position')).count / 3
    geometries.push(g)
  })
  return { draws, tris, geometries }
}
/** Which of these geometries are let go of from now on (asked when it matters). */
export function watch(l: readonly THREE.BufferGeometry[]): () => number {
  let gone = 0
  for (const g of l) g.addEventListener('dispose', () => void gone++)
  return () => gone
}
export { still }
