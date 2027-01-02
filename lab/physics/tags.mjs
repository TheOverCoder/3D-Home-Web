// Where each law acts, found in the code by itself: a law's line asks `on('gravity')` (switch.ts), and that call is its tag.
// The page's build reads this, so a law added to an engine, moved or taken away is so on the page with nothing written.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const LAWS = join(import.meta.dirname, 'laws')
/** what an engine's file is called on the page; one that is not here goes by its own name */
const NAMES = {
  'lab/people/engine/cage.ts': 'חצאיות ומעילים',
  'lab/people/engine/locks.ts': 'שיער',
  'lab/people/engine/full.ts': 'שק מלא',
  'lab/people/engine/cuff.ts': 'שולי מכנסיים ושרוולים',
  'lab/people/engine/girth.ts': 'מותן ובגד',
  'lab/engines/motion/gait.ts': 'הליכה',
  'lab/engines/motion/load.ts': 'סחיבה',
  'lab/engines/motion/recoil.ts': 'אדם שנפגע',
  'lab/engines/base/wear.ts': 'מה מחזיק את מה',
  'lab/engines/nature/tree.ts': 'עצים',
  'lab/engines/place/weather.ts': 'גשם',
  'lab/physics/world.ts': 'חפצים',
}
const files = (dir) =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((f) => {
    const at = join(dir, f.name)
    if (f.isDirectory()) return f.name === 'node_modules' || f.name === 'dist' ? [] : files(at)
    return f.name.endsWith('.ts') && !/\.(test|d)\.ts$/.test(f.name) ? [at] : []
  })
let code = null
const all = () => (code ??= ['lab', 'src'].flatMap(files).map((f) => [relative('', f).replaceAll('\\', '/'), readFileSync(join(root, f), 'utf8')]))

/** a law's line asks whether it acts, or how strong it is */
const asks = (id) => new RegExp(`\\b(on|much)\\('${id}'\\)`)
/** every law: what its folder says, and where its tag stands now ([] : nowhere) */
export function tagged() {
  const engines = all().filter(([f, t]) => !f.startsWith('lab/physics/scenes/') && f !== 'lab/physics/switch.ts' && /from '[./]+(physics\/)?switch'/.test(t))
  return readdirSync(LAWS)
    .sort()
    .map((id) => {
      const law = JSON.parse(readFileSync(join(LAWS, id, 'law.json'), 'utf8'))
      const acts = engines.flatMap(([file, text]) => {
        const lines = text.split('\n').flatMap((l, k) => (asks(id).test(l) ? [k + 1] : []))
        return lines.length ? [{ file, name: NAMES[file] ?? file.split('/').pop(), line: lines[0], text: text.split('\n')[lines[0] - 1].trim() }] : []
      })
      // (written, but nobody gives it its number)
      const given = law.idle && all().some(([f, t]) => !f.startsWith('lab/physics/') && new RegExp(law.idle.asks).test(t))
      const { idle, ...rest } = law
      // (an engine asks how strong it is, and not only whether it acts)
      const strong = engines.some(([, t]) => t.includes(`much('${id}')`))
      return { id, ...rest, acts, strong, ...(idle && !given ? { idle: idle.says } : {}) }
    })
}
/** tags that are no law */
export const strays = () => {
  const ids = new Set(readdirSync(LAWS))
  return all().flatMap(([f, t]) => (/from '[./]+(physics\/)?switch'/.test(t) ? [...t.matchAll(/\b(?:on|much)\('([a-z]+)'\)/g)].filter(([, id]) => !ids.has(id)).map(([, id]) => `${f}: ${id}`) : []))
}
