// The laws of physics, as rows (laws.json): what measures go in, what comes out. Each says how it stands: it `works` in the
// code, is written `byhand` there, is `free` (all it needs is defined and it is not given yet), or is worth defining (`easy`,
// `harder`). Whatever is said of the code is proved by it: the line itself is found here, so a law whose code was changed or
// taken away stops the build and the test, and nobody has to remember to look.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
/** the rows, each proof with its line now; throws all that is wrong with them, together */
export function laws(rows = JSON.parse(readFileSync(join(import.meta.dirname, 'laws.json'), 'utf8'))) {
  const bad = []
  const ids = new Set(rows.map((r) => r.id))
  const atoms = new Set(readdirSync(join(import.meta.dirname, 'laws')))
  const read = (r, file) => {
    if (existsSync(join(root, file))) return readFileSync(join(root, file), 'utf8')
    bad.push(`${r.id}: no file ${file}`)
    return ''
  }
  const out = rows.map((r) => {
    if (!r.needs?.length || !r.gives?.length) bad.push(`${r.id}: a law is what goes in and what comes out`)
    if (['works', 'byhand', 'free'].includes(r.state) && !r.proof?.length) bad.push(`${r.id}: it says it is in the code, and shows no line of it`)
    if (r.of && !ids.has(r.of)) bad.push(`${r.id}: stands on no law: ${r.of}`)
    for (const m of r.made ?? []) if (!atoms.has(m)) bad.push(`${r.id}: made of no law: ${m}`)
    if (r.test) read(r, r.test)
    const proof = (r.proof ?? []).map((p) => {
      const all = read(r, p.file)
      const at = all.indexOf(p.text)
      if (at < 0) bad.push(`${r.id}: not in ${p.file} any more: ${p.text}`)
      else if (all.includes(p.text, at + 1)) bad.push(`${r.id}: more than once in ${p.file}: ${p.text}`)
      return { ...p, line: all.slice(0, at).split('\n').length }
    })
    return { ...r, proof }
  })
  if (ids.size !== rows.length) bad.push('two laws of one id')
  if (bad.length) throw new Error(`lab/physics/laws.json\n${bad.join('\n')}`)
  return out
}
