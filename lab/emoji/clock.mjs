// How long each sticker took, by the machine's clock: `node lab/emoji/clock.mjs start <id>` before thinking about it,
// `done <id>` when it is finished. More rounds on one add up. Writes `times.json`: { "<id>": seconds }.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const TIMES = join(import.meta.dirname, 'times.json')
const [verb, id] = process.argv.slice(2)
if (!['start', 'done'].includes(verb) || !/^[a-z0-9-]+$/.test(id ?? '')) {
  console.error('usage: node lab/emoji/clock.mjs start|done <id>')
  process.exit(1)
}

// A running clock is only a note on this machine, never a file of the project.
const running = join(tmpdir(), `emoji-clock-${id}`)
if (verb === 'start') {
  writeFileSync(running, String(Date.now()))
} else {
  if (!existsSync(running)) {
    console.error(`${id} was never started`)
    process.exit(1)
  }
  const spent = (Date.now() - Number(readFileSync(running, 'utf8'))) / 1000
  const times = existsSync(TIMES) ? JSON.parse(readFileSync(TIMES, 'utf8')) : {}
  times[id] = Math.round((times[id] ?? 0) + spent)
  writeFileSync(TIMES, JSON.stringify(times, null, 2) + '\n')
  rmSync(running)
  console.log(`${id}: ${Math.round(spent)} s now, ${times[id]} s in all`)
}
