import { readFileSync, writeFileSync } from 'node:fs'
import { ready } from '../sdf'
import { readPart } from './file'
import { middle } from './kit'
import { coverOf, overFile, partFile } from './making'
import { PARTS } from './parts'
import { goesOver } from './rules'

// `node` this (bundled) with a folder and what to do: `part <id>` makes one part; `over <id>` works out what it covers of
// the parts it is worn over (they must be there already); `list` writes the catalogue; `ids` prints their names.

await ready
const [out, what, ...ids] = process.argv.slice(2)
const t0 = performance.now()
const s = middle()
if (what === 'ids') console.log(PARTS.map((p) => p.id).join('\n'))
if (what === 'covers')
  console.log(
    PARTS.filter((p) => PARTS.some((q) => q !== p && goesOver(p, q)))
      .map((p) => p.id)
      .join('\n'),
  )
if (what === 'list')
  writeFileSync(
    `${out}/parts.json`,
    JSON.stringify(
      PARTS.map((p) => {
        const card: Partial<typeof p> = { ...p }
        delete card.make
        return card
      }),
    ),
  )
for (const id of ids) {
  const spec = PARTS.find((p) => p.id === id)
  if (!spec) throw new Error(`no part ${id}`)
  const made = spec.make(s)
  if (what === 'part') {
    const b = partFile(id, spec.slot, made, s)
    writeFileSync(`${out}/${id}.bin`, b)
    console.log(id, 'KB', Math.round(b.length / 1024), 's', ((performance.now() - t0) / 1000).toFixed(1))
  }
  if (what === 'over') {
    const covers = coverOf(spec.slot, made)
    const on = PARTS.flatMap((inner) => {
      if (inner === spec || !goesOver(spec, inner)) return []
      const file = readFileSync(`${out}/${inner.id}.bin`)
      const v = covers(inner.slot, readPart(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer))
      return v ? [{ id: inner.id, v }] : []
    })
    writeFileSync(`${out}/${id}.over.bin`, overFile(id, on))
    console.log('over', id, on.length, 's', ((performance.now() - t0) / 1000).toFixed(1))
  }
}
