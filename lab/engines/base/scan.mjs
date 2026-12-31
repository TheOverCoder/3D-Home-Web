// `node lab/engines/base/scan.mjs`: finds every engine under lab/engines (a file that exports an `Engine`) and lists them for
// the page (../page/scanned.ts). The page's build runs it, so a new engine has a tab with nothing written anywhere.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const LIST = path.join(here, 'page/scanned.ts')
/** [the file from the page, how it is exported there] of each */
export function engines() {
  const out = []
  for (const dir of readdirSync(here, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!dir.isDirectory() || dir.name === 'page') continue
    for (const f of readdirSync(path.join(here, dir.name)).sort()) {
      if (!f.endsWith('.ts') || /\.(test|worker|check|hunt)\.ts$/.test(f)) continue
      const text = readFileSync(path.join(here, dir.name, f), 'utf8')
      for (const [, open, name] of text.matchAll(/^(export )?const (\w+): Engine<\w+> = \{/gm)) {
        const whole = new RegExp(`^export default ${name}$`, 'm').test(text)
        if (whole || open) out.push([`../${dir.name}/${f.slice(0, -3)}`, whole ? 'default' : name])
      }
    }
  }
  return out
}
export function list() {
  const all = engines()
  const name = (k) => `e${k}`
  return `// Written by ../base/scan.mjs: every engine there is. Not by hand.
import type { AnyEngine } from '../base/engine'
${all.map(([file, as], k) => `import ${as === 'default' ? name(k) : `{ ${as} as ${name(k)} }`} from '${file}'`).join('\n')}

export const ENGINES = [${all.map((_, k) => name(k)).join(', ')}] as unknown as readonly AnyEngine[]
`
}
/** Writes the list when it is another; says whether it was. */
export function scan() {
  const now = list()
  let was = ''
  try {
    was = readFileSync(LIST, 'utf8')
  } catch {}
  if (was !== now) writeFileSync(LIST, now)
  return was !== now
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(scan() ? 'written' : 'as it was')
