// Writes the lists of the content's folders (src/content/README.md): every folder of src/content with a row.ts and a
// model.ts, by its kind, in the alphabet's order:
//
//   src/content/rows.ts     the rows (plain data, for the rules) and, from their names, the id unions
//   src/content/models.ts   their models (for the scene; never read by a rule)
//
//   node scripts/content-index.mjs            writes both, and a new good's kept.json
//   node scripts/content-index.mjs --check    writes nothing, fails when they are not what it would write
//
// Run it after adding, renaming or removing a folder, and after a merge (two branches' folders: a conflict in the two
// files is cured by running it again, whatever they hold). src/content/content.test.ts fails while they are behind.
//
// kept.json is a recipe's needs as players' saves first paid them (src/farm/recipes.kept.test.ts): written once, when
// the good is new, and never again by this script.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../src/content', import.meta.url))
const KINDS = ['good', 'crop', 'decoration']

/** The folders under `root`, in the alphabet's order, each with its kind; a folder that is not whole throws, saying what
 *  it lacks. */
export function folders(root = ROOT) {
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => (a < b ? -1 : 1))
    .map((id) => {
      for (const file of ['row.ts', 'model.ts']) if (!existsSync(join(root, id, file))) throw new Error(`src/content/${id} has no ${file} (src/content/README.md has one to copy)`)
      const kind = /^ {2}kind: '(\w+)',$/m.exec(readFileSync(join(root, id, 'row.ts'), 'utf8'))?.[1]
      if (!kind || !KINDS.includes(kind)) throw new Error(`src/content/${id}/row.ts: its first line must be one of ${KINDS.map((k) => `kind: '${k}',`).join(' ')}`)
      const name = kind === 'decoration' ? /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/ : /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/
      if (!name.test(id)) throw new Error(`src/content/${id}: a ${kind}'s folder is its id, ${kind === 'decoration' ? "as 'garden-bell'" : "as 'plum_cake'"}`)
      return { id, kind }
    })
}

/** An id as a name in the code: `plum_cake` → `plumCake`. */
const nameOf = (id) => id.replace(/[_-](.)/g, (_, c) => c.toUpperCase())
/** An id as a key of an object, as Prettier writes it. */
const keyOf = (id) => (id.includes('-') ? `'${id}'` : id)

/** One list as an object: a line for each folder of its kind. */
function list(doc, name, all, value, type = '') {
  const lines = all.map((f) => `  ${value(f)},\n`).join('')
  return `/** ${doc} */\nexport const ${name}${type} = {${lines ? `\n${lines}` : ''}}\n`
}

const HEAD = '// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).\n'

/** The two files as they should be, for the folders given. */
export function indexFiles(all) {
  const of = (kind) => all.filter((f) => f.kind === kind)
  const row = ({ id }) => `${keyOf(id)}: ${nameOf(id)}Row`
  const model = ({ id }) => `${keyOf(id)}: ${nameOf(id)}Model`
  const parts = [HEAD, ...all.map(({ id }) => `import { row as ${nameOf(id)}Row } from './${id}/row'\n`), '\n']
  const rows =
    parts.join('') +
    [
      list('The goods with a recipe.', 'GOOD_ROWS', of('good'), row),
      list('The crops.', 'CROP_ROWS', of('crop'), row),
      list('The decoration.', 'DECOR_ROWS', of('decoration'), row),
      'export type ContentGoodId = keyof typeof GOOD_ROWS\nexport type ContentCropId = keyof typeof CROP_ROWS\nexport type ContentDecorId = keyof typeof DECOR_ROWS\n',
    ].join('\n')
  const models =
    [HEAD, ...all.map(({ id }) => `import * as ${nameOf(id)}Model from './${id}/model'\n`), '\n'].join('') +
    [
      list('The goods’ models.', 'GOOD_MODELS', of('good'), model),
      list('The crops’: the good each harvest is, its plant’s own parts and how it grows.', 'CROP_MODELS', of('crop'), model),
      list('The decoration’s.', 'DECOR_MODELS', of('decoration'), model),
      list('The crops’ own parts, together: the garden’s (src/models/crops.ts).', 'CONTENT_CROP_PARTS', of('crop'), ({ id }) => `...${nameOf(id)}Model.parts`),
    ].join('\n')
  return { 'rows.ts': rows, 'models.ts': models }
}

/** A good's needs, read off its row's text: `{ egg: 2 }` → { egg: 2 }. */
export function needsOf(text) {
  const inside = /^ {2}needs: \{([^}]*)\},$/m.exec(text)?.[1]
  if (!inside) return null
  return Object.fromEntries([...inside.matchAll(/(\w+): (\d+)/g)].map((m) => [m[1], Number(m[2])]))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  const all = folders()
  let behind = 0
  for (const [file, text] of Object.entries(indexFiles(all))) {
    const at = join(ROOT, file)
    if (existsSync(at) && readFileSync(at, 'utf8') === text) continue
    behind++
    if (!check) writeFileSync(at, text)
    console.log(`${check ? 'behind' : 'wrote'} src/content/${file}`)
  }
  for (const { id, kind } of all) {
    const at = join(ROOT, id, 'kept.json')
    if (kind !== 'good' || existsSync(at)) continue
    const needs = needsOf(readFileSync(join(ROOT, id, 'row.ts'), 'utf8'))
    if (!needs) throw new Error(`src/content/${id}/row.ts: write its needs on one line, as needs: { egg: 2, flour: 1 },`)
    behind++
    if (!check) writeFileSync(at, `${JSON.stringify(needs, null, 2)}\n`)
    console.log(`${check ? 'missing' : 'wrote'} src/content/${id}/kept.json`)
  }
  console.log(`${all.length} folders: ${all.map((f) => f.id).join(', ')}`)
  if (check && behind) process.exit(1)
}
