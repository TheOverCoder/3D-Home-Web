import { checkPieces } from '../../../src/lib/sculpt'
import { structurePieces } from '../../../src/models/structures'
import { box, cuboid } from '../../../src/models/boxes'
import { dice } from './dice'
import { read, settled, surprise, type Engine } from './engine'
import { thingTris, type Thing } from './thing'
import { fit, type Values } from './rows'
import { SPARE, wear } from './wear'

// What every engine of things owes, tried by its own test: any mix a hand can reach makes a whole thing under its
// ceiling, the same recipe the same thing, and a recipe goes to text and back.

/** What hangs on a wall is held by it: several frames in one company need not touch each other. */
const theWall = { shape: cuboid(box(-4, 4, 0, 4, -0.1, 0), { color: [1, 1, 1] }) }
/** What is wrong with it (nothing: it may go out): loose pieces, holes, floating, a number that is no number. */
export function wrong(name: string, t: Thing, most: number): string[] {
  const out: string[] = []
  const n = thingTris(t)
  if (n > most) out.push(`${n} triangles of ${most}`)
  if (!n) out.push('nothing')
  for (const [k, p] of Object.entries(t.parts)) if (p.shape.p.some((v) => !Number.isFinite(v))) out.push(`${k}: not a number`)
  if (!out.length)
    for (const i of checkPieces(name, structurePieces(t.marks?.some((m) => m.kind === 'wall') ? { ...t.parts, theWall } : t.parts), {
      ground: 0,
      open: Object.entries(t.parts).flatMap(([k, p]) => (p.material?.doubleSided ? [k] : [])),
    }))
      out.push(`${i.kind} ${i.where} ${i.gap.toFixed(3)}`)
  return out
}

/** Any mix at all: rows at their ends more often than not. */
export function anyMix<T>(e: Engine<T>, seed: number): Values {
  const d = dice(seed)
  const v: Values = {}
  for (const r of e.rows) {
    if (r.kind === 'range') v[r.key] = fit(r, d.yes(0.5) ? d.pick([r.min, r.max]) : d.in(r.min, r.max))
    else if (r.kind === 'choice') v[r.key] = d.pick(r.options)[0]
    else if (r.kind === 'toggle') v[r.key] = d.yes()
    else v[r.key] = d.pick(r.from)
  }
  return settled(e, v)
}
const same = (a: Thing, b: Thing) =>
  Object.keys(a.parts).join() === Object.keys(b.parts).join() &&
  Object.entries(a.parts).every(([k, p]) => p.shape.p.length === b.parts[k].shape.p.length && p.shape.p.every((x, i) => x === b.parts[k].shape.p[i]))
/** `n` out of the dice and `n` of any mix: what was wrong, each with the seed to see it again. */
export function trial(e: Engine<Thing>, n: number, from = 1): string[] {
  const out: string[] = []
  for (let k = from; k < from + n; k++) {
    const r = surprise(e, k)
    const mix = anyMix(e, k)
    for (const [how, v] of [
      [`${e.id} seed ${k} (${r.style})`, r.values],
      [`${e.id} mix ${k}`, mix],
    ] as const) {
      try {
        const t = e.make(v, k)
        for (const w of wrong(how, t, e.most)) out.push(`${how}: ${w}`)
        if (k % 8 === 1 && !same(t, e.make(v, k))) out.push(`${how}: not the same twice`)
      } catch (x) {
        out.push(`${how}: ${x instanceof Error ? x.message : String(x)}`)
      }
    }
    const back = read(e, JSON.stringify(r))
    if (JSON.stringify(back?.values) !== JSON.stringify(r.values)) out.push(`${e.id} seed ${k}: its text brings another one back`)
  }
  return out
}

/** How far each thing is let go, to be tried. */
export const STAGES = [0.25, 0.5, 0.75, 1] as const
const bytes = (t: Thing) => JSON.stringify([t.size, t.solids, t.marks, Object.entries(t.parts).map(([k, p]) => [k, p.is, ...(['p', 'c', 'c2', 'm', 't', 's', 'i'] as const).map((l) => p.shape[l])])])
/** What there still is of the faces it was made with. */
const faces = (t: Thing, was: Thing) =>
  new Set(
    Object.entries(t.parts).flatMap(([k, p]) => {
      const [i, n] = [p.shape.i, was.parts[k].shape.count]
      return i.flatMap((a, j) => (j % 3 === 0 && a < n && i[j + 1] < n && i[j + 2] < n ? [`${k} ${a} ${i[j + 1]} ${i[j + 2]}`] : []))
    }),
  )
/** The same things years after nobody looked after them (wear.ts): still whole, never more of them than two boards nailed
 *  over, less left at every stage, the same on the way back, and what was given is as it was. */
export function worn(e: Engine<Thing>, n: number, from = 1): string[] {
  const out: string[] = []
  for (let k = from; k < from + n; k++) {
    const r = surprise(e, k)
    for (const [how, v] of [
      [`${e.id} seed ${k} (${r.style})`, r.values],
      [`${e.id} mix ${k}`, anyMix(e, k)],
    ] as const) {
      const t = e.make(v, k)
      // (all of it is compared on one in eight: slow)
      const slow = k % 8 === 1
      const was = slow ? bytes(t) : ''
      const start = thingTris(t)
      const kept: string[] = []
      let left = slow ? faces(t, t) : null
      for (const at of STAGES) {
        const w = wear(t, 1, at, k)
        const bad = wrong(how, w, start + SPARE)
        // (what was wrong as it was made is `trial`'s to tell)
        if (bad.length) for (const x of bad.slice(wrong(how, t, 1e9).length)) out.push(`${how} at ${at}: ${x}`)
        if (!left) continue
        kept.push(bytes(w))
        const now = faces(w, t)
        for (const f of now) if (!left.has(f)) out.push(`${how} at ${at}: ${f} came back`)
        left = now
      }
      if (!slow) continue
      if (bytes(t) !== was) out.push(`${how}: what was given is changed`)
      if (bytes(wear(t, 1, 0, k)) !== was) out.push(`${how}: not itself at no neglect`)
      for (const [i, at] of [...STAGES.entries()].reverse()) if (bytes(wear(t, 1, at, k)) !== kept[i]) out.push(`${how} at ${at}: another way back`)
    }
  }
  return out
}
