import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { LAWS } from './switch'
import { strays, tagged } from './tags.mjs'

it('every law has a folder of its own, with its paper, and every folder is a law', () => {
  const l = tagged()
  expect(l.map((q) => q.id).sort()).toEqual([...LAWS].sort())
  for (const q of l) {
    const file = `lab/physics/laws/${q.id}/README.md`
    expect(existsSync(file), file).toBe(true)
    const text = readFileSync(file, 'utf8')
    for (const part of [`# ${q.name}`, q.formula, q.math, 'הבסיס:', 'בלעדיו:', 'מה יכול להשתבש:']) expect(text, `${file} says ${part}`).toContain(part)
  }
})
it('a law of nature says where its formula is written down, and a law that has no such place is no law of nature', () => {
  for (const q of tagged()) {
    if (q.kind === 'nature') expect(q.source, q.id).toBeDefined()
    if (!q.source) continue
    expect(q.source.link, q.id).toMatch(/^https:\/\/[^\s()]+$/)
    expect(readFileSync(`lab/physics/laws/${q.id}/README.md`, 'utf8'), q.id).toContain(`**המקור:** [${q.source.name}](${q.source.link})`)
  }
})
it('every law has its tag in an engine, and every tag is a law', () => {
  expect(
    tagged()
      .filter((q) => !q.acts.length)
      .map((q) => q.id),
  ).toEqual([])
  expect(strays()).toEqual([])
})
it('a law that is written and that nobody sets going is told so', () => {
  // (when an engine gives the wind its number, this line of the page goes by itself: take this check away with it)
  expect(
    tagged()
      .filter((q) => q.idle)
      .map((q) => q.id),
  ).toEqual(['wind'])
})
it('a law that can be made stronger says how far, in its own folder, and one that only acts or not says nothing', () => {
  for (const q of tagged()) expect([q.id, q.most !== undefined], q.id).toEqual([q.id, q.strong])
})
