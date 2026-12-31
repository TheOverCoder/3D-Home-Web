import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { affected, ciPlan, globToRegExp, kindOf, loadAreas, resolveSpec, specFiles } from '../scripts/affected-specs.mjs'
import { deal, loadTimes, nightTimes, problems, shardCount } from '../scripts/ci-shards.mjs'
import { slower } from '../tests/e2e/fileTimes'

// The checks' own maps (update-v1/CHECKS.md): which e2e specs a changed file reaches (tests/e2e/areas.json, read by
// scripts/affected-specs.mjs) and each spec's time on CI (tests/e2e/times.json, by which scripts/ci-shards.mjs deals the
// files into shards). Both stay complete: a new file of the repository in no area, a new spec no area reaches or with
// no time, an area or a time for nothing fails here, in seconds, not in a wrong list on a merge.

const root = fileURLToPath(new URL('..', import.meta.url))
// every file of the repository, the new ones not yet committed included
const repo = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean)
const map = loadAreas(root)
const specs = specFiles(root)
const times = loadTimes(root)

// CI runs `npm run check` in parts, each on a machine of its own: a step added to the one and not the other would be
// checked on a computer and never on a push
describe('the quick checks on CI (.github/workflows/ci.yml)', () => {
  const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')
  const check: string = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts.check

  it('run every step of npm run check', () => {
    const runs = [...ci.matchAll(/- run: (.+)/g)].map((m) => m[1].replace(/^npx /, ''))
    for (const step of check.split(' && '))
      expect(
        runs.map((run) => run.replace(/ --shard=.*/, '')),
        step,
      ).toContain(step)
  })

  it('run every part the unit tests are dealt into', () => {
    const parts = JSON.parse(/part: (\[.*\])/.exec(ci)![1]) as number[]
    const of = Number(/--shard=\$\{\{ matrix\.part \}\}\/(\d+)/.exec(ci)![1])
    expect(parts).toEqual(Array.from({ length: of }, (_, i) => i + 1))
  })
})

describe('which specs a change reaches (tests/e2e/areas.json)', () => {
  it('reads globs as paths: ** any directories, * within one, {a,b} either', () => {
    expect(globToRegExp('**/*.md').test('CLAUDE.md')).toBe(true)
    expect(globToRegExp('**/*.md').test('update-v1/missions/01-loop-economy.md')).toBe(true)
    expect(globToRegExp('src/*.ts').test('src/farm/data.ts')).toBe(false)
    expect(globToRegExp('src/farm/**').test('src/farm/machine/queue.ts')).toBe(true)
    expect(globToRegExp('src/farm/{daily,goals}.ts').test('src/farm/goals.ts')).toBe(true)
    expect(globToRegExp('src/farm/{daily,goals}.ts').test('src/farm/goalsView.ts')).toBe(false)
    expect(globToRegExp('scripts/lab-*.mjs').test('scripts/lab-tools.mjs')).toBe(true)
  })

  it('puts every file of the repository in an area', () => {
    const r = affected(repo, map, specs)
    expect(r.unknown, 'files in no area of tests/e2e/areas.json: give them a row').toEqual([])
  })

  it('has no area that matches nothing', () => {
    const empty = map.areas.filter((a) => !repo.some((path) => a.paths.some((glob) => globToRegExp(glob).test(path)))).map((a) => a.name)
    expect(empty).toEqual([])
  })

  it('names only specs that exist, and reaches every spec', () => {
    const refs = [...map.smoke, ...Object.keys(map.heavy), ...map.nightly, ...map.areas.flatMap((a) => a.specs)]
    expect(
      refs.filter((ref) => resolveSpec(ref, specs).length === 0),
      'names of no spec file',
    ).toEqual([])
    const reached = new Set([...map.nightly, ...map.areas.flatMap((a) => a.specs)].flatMap((ref) => resolveSpec(ref, specs)))
    expect(
      specs.filter((f) => !reached.has(f)),
      'specs no area reaches: name each in the areas whose files it tests',
    ).toEqual([])
  })

  it('a spec split in parts is still named by its stem', () => {
    const files = ['16-view-farm.spec.ts', '16-view-house.spec.ts', '16-viewer.spec.ts', '17-stores-orders.spec.ts']
    expect(resolveSpec('16-view', files)).toEqual(['16-view-farm.spec.ts', '16-view-house.spec.ts'])
    expect(kindOf('16-view-house.spec.ts', map).kind).toBe('heavy')
  })

  it('a path takes its areas: a final one stops, a fallback counts alone, the whole suite says so', () => {
    const reach = (path: string) => [...affected([path], map, specs).specs.keys()].sort()
    expect(reach('src/farm/daily.ts')).toEqual(['35-daily.spec.ts'])
    expect(reach('src/farm/daily.test.ts')).toEqual([])
    expect(reach('update-v1/CHECKS.md')).toEqual([])
    expect(reach('tests/e2e/21-goals.spec.ts')).toEqual(['21-goals.spec.ts'])
    expect(reach('src/lib/sculpt/lod.ts')).toEqual([
      '05-budget-and-fallback.spec.ts',
      '16-view-buildings.spec.ts',
      '16-view-farm.spec.ts',
      '16-view-openings.spec.ts',
      '16-view-rooms.spec.ts',
      '27-far-copies.spec.ts',
    ])
    const everything = affected(['tests/e2e/helpers.ts'], map, specs)
    expect(everything.all).toEqual(['tests/e2e/helpers.ts'])
    expect([...everything.specs.keys()].sort()).toEqual(map.smoke.map((s) => `${s}.spec.ts`).sort())
    const fresh = affected(['src/farm/somethingNew.ts'], map, specs)
    expect(fresh.fallback).toEqual(['src/farm/somethingNew.ts'])
    expect(fresh.specs.size).toBeGreaterThan(0)
    expect(affected(['somewhere/else.txt'], map, specs).unknown).toEqual(['somewhere/else.txt'])
  })

  // Every red push since 13.11 had its failing spec chosen by the map (checked when CI began to run only what a change
  // reaches, 30.11): nine by changes that reach everything, these by their area. They must stay chosen.
  it('reaches the specs that once failed from the files that broke them', () => {
    const reach = (path: string) => ciPlan([path], map, specs).specs
    const panels = ['39-panels-a.spec.ts', '39-panels-b.spec.ts', '39-panels-c.spec.ts']
    expect(reach('src/ui/TopStack.tsx')).toEqual(expect.arrayContaining(panels))
    expect(reach('src/farm/AwayPanel.tsx')).toEqual(expect.arrayContaining(panels))
    expect(reach('src/lib/saved.ts')).toContain('17-stores-orders.spec.ts')
    expect(reach('src/models/checks.ts')).toContain('12-models.spec.ts')
    // (08.12: the reading checks gained four, and the computer's screens, read by the same checks, were not run)
    expect(reach('tests/e2e/readable.ts')).toContain('41-computer.spec.ts')
    // (22.12: the street grew over the place a test threw the body to as out of the world)
    expect(reach('src/data/stroll.ts')).toContain('04-physics.spec.ts')
  })

  it("CI's plan: no browser test for the lab, the documents or a unit test; the whole core for what reaches everything or is in no area", () => {
    expect(ciPlan(['lab/boards/touch/index.tsx', 'vite.lab.config.ts', 'CLAUDE.md', 'src/farm/daily.test.ts'], map, specs)).toEqual({ all: false, none: true, specs: [], run: [] })
    // a push runs what it reaches and its own two: the boot, the action button on farms of every kind
    expect(ciPlan(['src/farm/daily.ts', 'lab/map.ts'], map, specs)).toEqual({ all: false, none: false, specs: ['35-daily.spec.ts'], run: ['01-boot.spec.ts', '25-button.spec.ts', '35-daily.spec.ts'] })
    expect(ciPlan(['.github/workflows/ci.yml'], map, specs)).toMatchObject({ all: true, none: false })
    expect(ciPlan(['somewhere/else.txt'], map, specs)).toMatchObject({ all: true, none: false })
    // a heavy spec runs whole; one that runs only at night is left out
    expect(ciPlan(['src/lib/sculpt/lod.ts'], map, specs).specs).toContain('16-view-rooms.spec.ts')
    for (const f of ciPlan(['src/lib/sculpt/lod.ts'], map, specs).specs) expect(kindOf(f, map).kind).not.toBe('nightly')
  })
})

describe('the specs on the drawing-free context (the `fast` list of tests/e2e/areas.json)', () => {
  // On a push these run with nothing drawn (playwright.config.ts's `fast` project; every night on a real context). So
  // none may look at what is drawn: no screenshot, no pixel read, no lost context; nor the boot, whose shaders only a
  // real context compiles, nor a heavy or nightly spec.
  it('are specs that exist, none of them the boot, heavy or nightly, and none looks at what is drawn', () => {
    expect(map.fast.filter((ref) => resolveSpec(ref, specs).length !== 1)).toEqual([])
    const looks = /screenshot\(|readPixels|toDataURL|getImageData|__viewProbe|loseContext|countingTest/
    const bad = map.fast.filter((ref) => ref === '01-boot' || kindOf(`${ref}.spec.ts`, map).kind !== 'run' || looks.test(readFileSync(join(root, 'tests/e2e', `${ref}.spec.ts`), 'utf8')))
    expect(bad, 'a spec that looks at what is drawn keeps a real context: take it off the `fast` list').toEqual([])
  })
})

describe("each spec's time on CI (tests/e2e/times.json)", () => {
  it('times every spec, and only specs', () => {
    expect(problems(times, specs, 1, Infinity), 'a new spec gets its seconds from the push that first ran it (the job summary of tests/e2e/fileTimes.ts)').toEqual([])
  })

  it('times every spec for the night too, and only specs', () => {
    expect(problems(nightTimes(times), specs, 1, Infinity), "a new spec gets its night's seconds (`full`) from the first night that ran it").toEqual([])
  })

  it('deals each file into exactly one shard, longest first, the same way every time', () => {
    for (let n = 1; n <= 8; n++) {
      const shards = deal(times.seconds, specs, n, times.newFile)
      expect(shards).toHaveLength(n)
      expect(shards.flatMap((s) => s.files).sort()).toEqual(specs)
      expect(deal(times.seconds, specs, n, times.newFile)).toEqual(shards)
      // no shard is longer than an even share and the longest file
      const total = specs.reduce((sum, f) => sum + times.seconds[f], 0)
      const longest = Math.max(...specs.map((f) => times.seconds[f]))
      for (const s of shards) expect(s.seconds).toBeLessThanOrEqual(total / n + longest)
    }
  })

  it('names a file that ran well over its time in the table, past a boot’s minute', () => {
    expect(slower({ 'a.spec.ts': 100, 'b.spec.ts': 400, 'c.spec.ts': 70 }, { 'a.spec.ts': 60, 'b.spec.ts': 200, 'c.spec.ts': 1 })).toEqual([
      'b.spec.ts: 200 s in the table, 400 s now',
      'c.spec.ts: 1 s in the table, 70 s now',
    ])
    expect(slower({ 'new.spec.ts': 900 }, {})).toEqual([])
  })

  it("a push's shards: about five minutes of tests each, twelve at most, never more than its files", () => {
    expect(shardCount({ 'a.spec.ts': 60 }, ['a.spec.ts'], 150)).toBe(1)
    expect(shardCount({ 'a.spec.ts': 400, 'b.spec.ts': 400 }, ['a.spec.ts', 'b.spec.ts'], 150)).toBe(2)
    // the whole core: twelve (nine, as seven minutes of tests a shard gave once the specs that read no pixel ran on
    // the drawing-free context, took 14.8 minutes on GitHub for 9.8 in twelve, and more runner minutes: 02.12)
    expect(shardCount(times.seconds, specs, times.newFile)).toBe(12)
    expect(shardCount({}, ['a.spec.ts', 'b.spec.ts'], 600)).toBe(2)
  })

  it('counts a file with no time yet as a new one', () => {
    const shards = deal({ 'a.spec.ts': 100 }, ['a.spec.ts', 'b.spec.ts'], 2, 150)
    expect(shards).toEqual([
      { files: ['b.spec.ts'], seconds: 150 },
      { files: ['a.spec.ts'], seconds: 100 },
    ])
  })
})

describe("the specs' fixed waits", () => {
  // A wait for something is a wait on it (`waitForFunction`, `expect.poll`, a locator's own wait), not on a clock: a
  // fixed wait is too short on a slow runner and too long on a fast one, and the first cause of the flaky runs. There
  // were 113 on 30.11; the number only falls — take one away and lower it here.
  const MOST = 81
  it(`only fall: ${MOST} at most`, () => {
    const waits = repo.filter((p) => p.startsWith('tests/e2e/') && p.endsWith('.ts')).reduce((n, p) => n + (readFileSync(join(root, p), 'utf8').match(/waitForTimeout\(/g) ?? []).length, 0)
    expect(waits, 'a new waitForTimeout in tests/e2e: wait on what it waits for instead').toBeLessThanOrEqual(MOST)
  })
})
