import { expect, test } from 'vitest'
import { dice } from '../lib/dice'
import { TAGS } from './tags'
import { CHARACTERS, type Character } from './temper'
import { LEANS, NEVER, WHO, chanceOf, chooses, kilosAt, rareOf, readHand, sheetOf, strengthOf, tagsIn, tasteOf, wordsOf, type Body, type Hand, type Sheet } from './who'

const body = (more: Partial<Body> = {}): Body => ({ age: 35, height: 1.7, heights: [1.55, 1.7, 1.87], kg: 68, weight: 0, muscle: 0, she: false, strong: 60, ...more })
const has = (s: Sheet, id: string) => (tagsIn(s)[id] ?? 0) > 0
const SEEDS = Array.from({ length: 400 }, (_, k) => k)
/** Any hand at all: some of its keys, whatever they say. */
function anyHand(n: number): Hand {
  const d = dice(n).of('hand')
  const some = () => TAGS.filter(() => d.yes(0.12)).map((t) => t.id as string)
  return {
    ...(d.yes() ? { character: d.pick([...(Object.keys(CHARACTERS) as Character[]), null]) } : {}),
    ...(d.yes() ? { tags: Object.fromEntries([...some(), ...(d.yes() ? ['smoke', 'tipsy'] : [])].map((id) => [id, d.pick([1, 0.6, -0.5, -1])])) } : {}),
    ...(d.yes() ? { off: some() } : {}),
    ...(d.yes(0.2) ? { life: 'late' } : {}),
  }
}

test('every tag that is said of people has a chance of its own; no body leads to television, a habit or anything wild', () => {
  expect(LEANS.filter((l) => !l.when).map((l) => l.gives)).toEqual(TAGS.filter((t) => t.on === 'both').map((t) => t.id))
  expect(new Set(LEANS.flatMap((l) => (l.when && ('weight' in l.when || 'muscle' in l.when) ? [l.gives] : [])))).toEqual(new Set(['food', 'sport', 'looks']))
})
test('heavy loves food and muscular sport and looks, always, at any age; and nothing else of anyone changes with the body', () => {
  for (const n of SEEDS) {
    const age = 7 + (n % 74)
    const [plain, heavy, muscular] = [{}, { weight: 0.7 }, { muscle: 0.7 }].map((q) => sheetOf(n, body({ age, ...q })))
    expect(tagsIn(heavy).food, `${n}`).toBe(1)
    expect([tagsIn(muscular).sport, tagsIn(muscular).looks], `${n}`).toEqual([1, 1])
    // (what nobody expects of them goes against their body, so another body has another)
    const rest = (s: Sheet) => s.likes.filter((l) => !['food', 'sport', 'looks'].includes(l.tag) && l.why !== 'surprise')
    expect(rest(heavy)).toEqual(rest(plain))
    expect(rest(muscular)).toEqual(rest(plain))
    // (once it is theirs, more weight never takes it)
    const by = [0, 0.3, 0.4, 0.5, 0.6, 0.7, 1.2].map((weight) => has(sheetOf(n, body({ age, weight })), 'food'))
    expect(by).toEqual(by.toSorted((a, b) => +a - +b))
  }
  // (a hand takes it off, and it stays off)
  for (const n of SEEDS) expect(tagsIn(sheetOf(n, body({ weight: 1.2 }), { off: ['food'] })).food).toBeUndefined()
})
test('whatever a hand set is as it set it, and two likes are left that neither body nor age gave', () => {
  for (const n of SEEDS) {
    const hand = anyHand(n)
    const age = 7 + (n % 74)
    const s = sheetOf(n, body({ age, weight: (n % 5) / 4, muscle: (n % 3) / 2 }), hand)
    const tags = tagsIn(s)
    for (const [id, how] of Object.entries(hand.tags ?? {})) {
      const row = TAGS.find((t) => t.id === id)!
      expect(tags[id], `${n}: ${id}`).toBe(row.on === 'act' || ('from' in row && age < row.from) ? undefined : how)
    }
    for (const id of hand.off ?? []) if (hand.tags?.[id] === undefined) expect(tags[id], `${n}: ${id}`).toBeUndefined()
    if (hand.life) expect(s.life).toBe(hand.life)
    const own = s.likes.filter(
      (l) => l.how > 0 && !['smoke', 'tipsy', 'wild'].includes(l.tag) && (l.why === 'hand' || (!['body', 'age'].includes(l.why as string) && !['food', 'sport', 'looks'].includes(l.tag))),
    )
    expect(own.length, `${n}: ${JSON.stringify(s.likes)}`).toBeGreaterThanOrEqual(2)
    expect(sheetOf(n, s.body, hand)).toEqual(s)
  }
})
test('a tag taken off brings another when too few are left, and one added takes none away', () => {
  for (const n of SEEDS) {
    const was = sheetOf(n, body())
    const gone = was.likes.find((l) => l.how > 0 && l.tag !== 'work')!.tag
    const less = tagsIn(sheetOf(n, body(), { off: [gone] }))
    expect(Object.keys(less)).toEqual(expect.arrayContaining(Object.keys(tagsIn(was)).filter((id) => id !== gone)))
    expect(Object.keys(tagsIn(sheetOf(n, body(), { off: [gone], tags: { work: 1 } })))).toEqual(expect.arrayContaining(Object.keys(less)))
  }
})
test('nobody under 18 smokes or likes a drink, whatever a hand says; at 18 what the hand said is there again', () => {
  const hand: Hand = { tags: { smoke: 1, tipsy: 0.6 } }
  for (let age = 7; age < 18; age++)
    for (const n of SEEDS.slice(0, 100)) for (const h of [{}, hand]) expect(sheetOf(n, body({ age }), h).likes.filter((l) => l.tag === 'smoke' || l.tag === 'tipsy')).toEqual([]) // prettier-ignore
  expect(tagsIn(sheetOf(1, body({ age: 18 }), hand))).toMatchObject({ smoke: 1, tipsy: 0.6 })
  const act = { id: 'smoke-tap', tags: ['smoke'] }
  expect(chanceOf(sheetOf(1, body({ age: 17 }), hand), act)).toEqual({ share: 0, why: 'מגיל 18' })
  expect(chanceOf(sheetOf(1, body({ age: 18 }), hand), act)).toEqual({ share: 2.5, why: { tag: 'smoke' } })
})
test('kilos and levels are the same thing said twice, and each has its word', () => {
  for (let level = 1; level <= 10; level++) expect(strengthOf(kilosAt(level))).toBe(level)
  const said = (more: Partial<Body>) => wordsOf(sheetOf(1, body(more)))
  expect(said({ strong: 30, she: true, height: 1.86, weight: -0.6 })).toEqual({ strength: 'חלשה מאוד', tall: 'גבוהה', build: 'רזה' })
  expect(said({ strong: 140, height: 1.57, muscle: 1 })).toEqual({ strength: 'חזק מאוד', tall: 'נמוך', build: 'שרירי' })
  expect([said({ muscle: 0.58, weight: 0.67 }).build, said({ muscle: 0.7, weight: 0.45 }).build]).toEqual(['רחב', 'שרירי'])
  expect(said({ age: 9, strong: 9 }).strength).toBe('כוח של ילד')
})
test('a liking raises an act by the one rule, two raise it to four times at most, and never is never', () => {
  expect([tasteOf({}, ['tv']), tasteOf({ tv: 1 }, ['tv']), tasteOf({ tv: 1, food: 1 }, ['tv', 'food'])].map((v) => +v.toFixed(2))).toEqual([1, 2.5, 3.95])
  expect(tasteOf({ tv: -0.5 }, ['tv'])).toBeCloseTo(0.63, 2)
  const s = sheetOf(3, body({ strong: 30 }), { tags: { tv: NEVER, music: 1 } })
  expect(chanceOf(s, { id: 'zap', tags: ['tv', 'music'] })).toEqual({ share: 0, why: { tag: 'tv' } })
  expect(chanceOf(s, { id: 'sack', kg: 40 })).toEqual({ share: 0, why: 'אין מספיק כוח' })
  expect(chanceOf(s, { id: 'hop', who: 'kid' }).share).toBe(0)
  expect(chanceOf(s, { id: 'odd', only: ['tipsy'] }).share).toBe(tagsIn(s).tipsy ? 1 : 0)
})
test('who chooses: the liked act far more, the rare one as seldom however many rare ones there are', () => {
  const likes = (tags: Hand['tags']) => sheetOf(5, body(), { tags, off: TAGS.map((t) => t.id).filter((id) => !tags?.[id]) })
  const acts = [{ id: 'sing', tags: ['music'] }, { id: 'hoe', tags: ['garden'] }, { id: 'look' }, ...Array.from({ length: 50 }, (_, k) => ({ id: `rare${k}`, tags: ['wild'], odds: 1 }))]
  const count = (s: Sheet) => {
    const all = Array.from({ length: 4000 }, (_, k) => chooses(s, dice(k).of('now'), acts)!)
    return { sing: all.filter((q) => q === 'sing').length / 4000, rare: all.filter((q) => q.startsWith('rare')).length / 4000 }
  }
  const [singer, wild] = [count(likes({ music: 1, art: 1 })), count(likes({ wild: 1, read: 1, art: 1 }))]
  expect(singer.sing).toBeCloseTo(0.97 * (2.5 / 4.5), 1)
  expect(Math.abs(singer.rare - WHO.rare.plain)).toBeLessThan(0.015)
  expect(Math.abs(wild.rare - WHO.rare.wild)).toBeLessThan(0.03)
  expect(rareOf({ wild: 1, tipsy: 1 })).toBe(WHO.rare.tipsy)
  expect(chooses(likes({ music: 1, art: 1 }), dice(1), [])).toBeNull()
})
test('a hand comes back from text as it was, and junk in it is left out', () => {
  const hand: Hand = { body: { age: 65, height: 1.75 }, strength: 3, character: null, life: 'late', tags: { smoke: 1, tv: -1 }, off: ['food'] }
  expect(readHand(JSON.parse(JSON.stringify(hand)))).toEqual(hand)
  expect(readHand({ body: { age: 'old', weight: 9 }, strength: NaN, character: 'king', life: '<b>', tags: { fly: 1, all: 1, tv: 'x', food: 7 }, off: ['fly', 'tv', 'tv'] })).toEqual({
    body: { weight: 1.5 },
    tags: { food: 1 },
    off: ['tv'],
  })
  const more: Hand = { self: { born: 'man', is: 'woman', turned: 0.6, full: false }, taste: { neat: 0.2, colour: { id: 'blue', often: 0.5 }, style: null, mark: 'hat' } }
  expect(readHand(JSON.parse(JSON.stringify(more)))).toEqual(more)
  expect(readHand({ self: { is: 'king', turned: 7 }, taste: { neat: 'x', colour: { id: 'mud' }, style: { id: 'sport' }, mark: 'crown' } })).toEqual({
    self: { turned: 0.9 },
    taste: { style: { id: 'sport', often: 1 } },
  })
  for (const v of [null, 7, 'x', [], { tags: null, off: 'tv' }, { self: 'woman', taste: [] }]) expect(readHand(v)).toEqual({})
})
test('one in four grown people likes one thing that nobody expects of them, beside all they liked; a child never', () => {
  const N = 4000
  let odd = 0
  for (let n = 0; n < N; n++) {
    const s = sheetOf(n, body({ age: 40, muscle: 1 }))
    const l = s.likes.filter((q) => q.why === 'surprise')
    expect(l.length).toBeLessThanOrEqual(1)
    if (!l.length) continue
    odd++
    expect(l[0].how).toBeGreaterThan(0)
    expect(['sport', 'looks']).not.toContain(l[0].tag)
    // (a hand takes it off as any other)
    expect(tagsIn(sheetOf(n, body({ age: 40, muscle: 1 }), { off: [l[0].tag] }))[l[0].tag]).toBeUndefined()
  }
  expect(odd / N).toBeCloseTo(0.25, 1)
  for (const n of SEEDS) expect(sheetOf(n, body({ age: 12 })).likes.some((q) => q.why === 'surprise')).toBe(false)
})
test('who covers their hair never has a glass, and nothing else of them changes; a hand may still say so', () => {
  let had = 0
  for (let n = 0; n < 1500; n++) {
    const [plain, scarf] = [sheetOf(n, body()), sheetOf(n, body({ scarf: true }))]
    if (tagsIn(plain).tipsy) had++
    expect(tagsIn(scarf).tipsy).toBe(NEVER)
    expect(Object.keys(tagsIn(scarf))).toEqual(expect.arrayContaining(Object.keys(tagsIn(plain)).filter((id) => id !== 'tipsy')))
  }
  expect(had).toBeGreaterThan(20)
  expect(tagsIn(sheetOf(1, body({ scarf: true }), { tags: { tipsy: 1 } })).tipsy).toBe(1)
  expect(tagsIn(sheetOf(1, body({ scarf: true }), { off: ['tipsy'] })).tipsy).toBeUndefined()
  // (a child has no such line, whatever they wear)
  expect(tagsIn(sheetOf(1, body({ age: 12, scarf: true }))).tipsy).toBeUndefined()
})
