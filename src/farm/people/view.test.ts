// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { NEIGHBOUR_IDS, personById } from '../../data/people'
import { farm, metNeighbours, nextChapterNow, postLetter, readLetter, resetFarm } from '../state'
import { CHAPTERS, chapterById, movesInAt, type ChapterId } from './chapters'
import { FRIENDS, MOST_HEARTS, type Friends } from './friends'
import { chapterLetter, freshMail, heartLetter, letterOf, thanksLetter } from './mail'
import { freshStory, type Story } from './story'
import { birthdayWords, letterView, neighboursView } from './view'

// What the letter's card and the neighbours' sheet show (./view.ts; ./LetterCard.tsx and ./NeighboursCard.tsx draw
// them): who wrote a letter and what it says, its gift only the first time it is read; everyone, met (their name, hearts,
// the way to the next, what they like, their birthday) or not yet (a silhouette and the level they come at); the act of
// the story on now with each chapter's state; the letters read, to read again.

const ACT_1 = CHAPTERS.filter((c) => c.act === 1).map((c) => c.id)
const ACT_2 = CHAPTERS.filter((c) => c.act === 2).map((c) => c.id)
const story = (done: readonly ChapterId[], on: ChapterId | null = null): Story => ({ done: [...done], on, sent: false })

describe('a birthday in words', () => {
  it('its date and its month', () => {
    expect([birthdayWords({ month: 3, date: 14 }), birthdayWords({ month: 12, date: 1 }), birthdayWords({ month: 1, date: 31 })]).toEqual(['14 March', '1 December', '31 January'])
  })
})

describe("the neighbours' sheet", () => {
  it('a new farm: everyone a silhouette with the level they come at, the first act ahead with its first chapter next, no letters', () => {
    const v = neighboursView([], {}, freshStory(), freshMail())
    expect(v.people.map((p) => p.who)).toEqual(NEIGHBOUR_IDS)
    for (const p of v.people) {
      expect(p).toEqual({ who: p.who, name: '?', met: false, hearts: 0, toNext: 0, likes: [], birthday: null, level: movesInAt(p.who) })
      expect(p.level).toBeGreaterThan(1)
    }
    expect(v.act).toBe(1)
    expect(v.road.map((c) => c.id)).toEqual(ACT_1)
    expect(v.road.map((c) => c.state)).toEqual(['next', ...ACT_1.slice(1).map(() => 'later')])
    expect(v.road.map((c) => c.level)).toEqual(ACT_1.map((id) => chapterById(id).level))
    expect(v.letters).toEqual([])
  })

  it('someone met: their name, what they like, their birthday; and their hearts with the share of the way to the next', () => {
    const steps = [0, ...FRIENDS.hearts]
    const cases: [number, number, number][] = [
      // points, hearts, the share of the way to the next
      [0, 0, 0],
      [FRIENDS.hearts[0] - 1, 0, (FRIENDS.hearts[0] - 1) / FRIENDS.hearts[0]],
      [FRIENDS.hearts[0], 1, 0],
      [5, 1, (5 - steps[1]) / (steps[2] - steps[1])],
      [FRIENDS.hearts[3] + 2, 4, 2 / (steps[5] - steps[4])],
      [FRIENDS.hearts[MOST_HEARTS - 1], MOST_HEARTS, 1],
      [999, MOST_HEARTS, 1],
    ]
    for (const [points, hearts, toNext] of cases) {
      const friends: Friends = { baker: { points, told: 0 } }
      const baker = neighboursView(['baker'], friends, story([], 'bread'), freshMail()).people.find((p) => p.who === 'baker')!
      expect([baker.hearts, baker.toNext], `${points} points`).toEqual([hearts, toNext])
      expect(baker).toMatchObject({ name: personById('baker').name, met: true, likes: personById('baker').likes, birthday: personById('baker').birthday, level: null })
    }
    // someone not met yet shows nothing of themselves, whatever their friendship holds
    const unmet = neighboursView([], { teacher: { points: 9, told: 0 } }, freshStory(), freshMail()).people.find((p) => p.who === 'teacher')!
    expect(unmet).toMatchObject({ name: '?', met: false, likes: [], birthday: null, level: movesInAt('teacher') })
  })

  it("the story's road: the act on now, each chapter done, on, next or later; the second act once the first is done; the last act when all are", () => {
    expect(neighboursView([], {}, story([], 'bread'), freshMail()).road.map((c) => c.state)).toEqual(['on', ...ACT_1.slice(1).map(() => 'later')])
    expect(neighboursView([], {}, story(ACT_1.slice(0, 2)), freshMail()).road.map((c) => c.state)).toEqual(['done', 'done', 'next', 'later', 'later'])
    const two = neighboursView([], {}, story(ACT_1), freshMail())
    expect([two.act, two.road.map((c) => c.id), two.road[0].state]).toEqual([2, ACT_2, 'next'])
    const all = neighboursView([], {}, story([...ACT_1, ...ACT_2]), freshMail())
    expect([all.act, all.road.every((c) => c.state === 'done')]).toEqual([2, true])
  })

  it('the letters read, newest first, each with its writer and kind; one that is not a letter of the game is left out', () => {
    const mail = { waiting: [], read: [thanksLetter('bread'), chapterLetter('bread'), { id: 'heart:nobody:1', from: 'baker' as const }] }
    expect(neighboursView(['baker'], {}, story(['bread']), mail).letters).toEqual([
      { id: 'thanks:bread', from: 'baker', name: personById('baker').name, kind: 'thanks' },
      { id: 'chapter:bread', from: 'baker', name: personById('baker').name, kind: 'chapter' },
    ])
  })
})

describe('a letter as its card shows it', () => {
  it('its writer, what it says, and its gift the first time only; read again, no gift', () => {
    const friends: Friends = { baker: { points: FRIENDS.hearts[1], told: 2 } }
    const first = letterView(thanksLetter('bread'), friends, false)!
    expect(first).toEqual({
      id: 'thanks:bread',
      kind: 'thanks',
      from: 'baker',
      name: personById('baker').name,
      lines: letterOf('thanks:bread')!.lines,
      prize: chapterById('bread').reward,
      again: false,
      hearts: 2,
    })
    const again = letterView(thanksLetter('bread'), friends, true)!
    expect(again.again).toBe(true)
    expect('prize' in again).toBe(false)
    // a letter that asks has no gift; a heart's letter has its own; a stranger to the farm's friendships, no hearts
    expect('prize' in letterView(chapterLetter('class'), {}, false)!).toBe(false)
    expect(letterView(heartLetter('child', 2, 10), {}, false)).toMatchObject({ kind: 'heart', from: 'child', hearts: 0, prize: heartLetter('child', 2, 10).prize })
    expect(letterView({ id: 'heart:baker:9', from: 'baker' }, {}, false)).toBeNull()
  })
})

describe('on the farm', () => {
  beforeEach(() => {
    localStorage.clear()
    resetFarm()
  })

  it('the first chapter begun: its writer met, the chapter on; its letter read is on the sheet to read again, with no gift then', () => {
    expect(nextChapterNow()).toBe(true)
    const on = farm.story.on!
    const who = chapterById(on).who
    const v = neighboursView(metNeighbours(), farm.friends, farm.story, farm.mail)
    expect(v.people.filter((p) => p.met).map((p) => p.who)).toEqual([who])
    expect(v.road.find((c) => c.id === on)?.state).toBe('on')
    expect(v.letters).toEqual([])
    readLetter(`chapter:${on}`)
    expect(neighboursView(metNeighbours(), farm.friends, farm.story, farm.mail).letters.map((l) => l.id)).toEqual([`chapter:${on}`])
    // a heart's letter posted and read: its gift on the card while it waits; read again, none
    expect(postLetter(`heart:${who}:1`)).toBe(true)
    const waiting = farm.mail.waiting.find((l) => l.id === `heart:${who}:1`)!
    expect(letterView(waiting, farm.friends, false)?.prize).toEqual(waiting.prize)
    readLetter(waiting.id)
    expect(letterView(farm.mail.read[0], farm.friends, true)?.prize).toBeUndefined()
  })
})
