import { writeFileSync } from 'node:fs'
import { CAST } from './cast'
import { pack } from './pack'
import { make } from './piece'
import { ready } from './sdf'

// `node` this (bundled: see README) with a folder and, if only some are wanted, their names: makes each person's file.

await ready
const [out, ...names] = process.argv.slice(2)
// (LIGHT=0.35: the same people for further away)
const light = Number(process.env.LIGHT ?? 1)
for (const [name, person] of Object.entries(CAST)) {
  if (names.length && !names.includes(name)) continue
  const t = performance.now()
  const { body, pieces } = person()
  // (PART=base or hair: a person and their hair and hat apart, to try one's hair on another)
  const part = process.env.PART
  const onTop = ['hair', 'bows', 'hat', 'beret', 'hijab']
  if (part === 'base') for (const p of pieces) if (p.name === 'head') p.under = undefined
  const mine = part ? pieces.filter((p) => onTop.includes(p.name) === (part === 'hair')) : pieces
  if (light < 1) for (const p of pieces) p.tris = Math.max(p.mirror ? 24 : 12, p.tris * light)
  const made = make(mine, body, pieces)
  const bytes = pack(made, { name, tall: body.b.tall, joints: body.joints, headAt: body.headAt, head: body.b.head })
  writeFileSync(`${out}/${name}${light < 1 ? '.light' : ''}${part ? `.${part}` : ''}.bin`, bytes)
  console.log(name, 'triangles', made.i.length / 3, 'corners', made.p.length / 3, 'KB', Math.round(bytes.length / 1024), 's', ((performance.now() - t) / 1000).toFixed(1), JSON.stringify(made.tris))
}
