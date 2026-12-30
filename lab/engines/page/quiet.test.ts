import { expect, test } from 'vitest'
import { quietly } from './quiet'

/** Ten steps of 2 ms, in frames that leave `room` ms each; `busy`: the frames in which a hand moves something. */
const run = async (room: number, busy: readonly number[] = [], end = Infinity) => {
  let [at, frame] = [0, 0]
  const steps: number[] = []
  const g = (function* () {
    for (let k = 0; k < 10; k++) {
      at += 2
      steps.push(frame)
      yield
    }
    return 'done'
  })()
  const idle = async () => {
    frame++
    const from = at
    return () => room - (at - from)
  }
  return { said: await quietly(g, () => frame < end, { idle, quiet: () => !busy.includes(frame) }), steps }
}

test('no step is begun where the frame has no room for it, and a frame with none still gives one', async () => {
  expect((await run(10)).steps).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 4])
  expect((await run(0)).steps).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
})

test('it waits while a hand moves something, goes on after, and is let go when it is told', async () => {
  expect((await run(10, [2, 3])).steps).toEqual([1, 1, 1, 4, 4, 4, 5, 5, 5, 6])
  expect(await run(10, [], 3)).toEqual({ said: null, steps: [1, 1, 1, 2, 2, 2] })
})
