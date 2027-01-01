// @vitest-environment happy-dom
import * as THREE from 'three'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { surprise } from '../base/engine'
import place, { type Place } from '../place/engine'
import { Restore } from './restore'

// Putting a place right, tapped faster than it is done: nothing is lost, the panel is told, and a button stays the one
// under the finger. The place here is a real plan with nothing drawn.

vi.setConfig({ testTimeout: 120_000 })
beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = (() => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, drawImage() {} })) as never
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})
const r = surprise(place, 5, { style: 'farm' })
const left = place.make({ ...r.values, houses: 1, yard: 1, trees: 1, years: 1, neglect: 1 }, r.seed)
function setup() {
  const [div, canvas] = [document.createElement('div'), document.createElement('canvas')]
  div.append(canvas)
  document.body.append(div)
  const orbit = Object.assign(new THREE.EventDispatcher(), { target: new THREE.Vector3(), enabled: true, minDistance: 1, maxDistance: 99 })
  const cam = new THREE.PerspectiveCamera()
  cam.position.set(0, 9, 20)
  const whole = vi.fn()
  const fix = new Restore({ canvas, orbit, cam, scene: new THREE.Scene(), r: { render() {} }, framed() {}, held: { forget() {} }, wide: 1, high: 1 } as never, div, () => {}, whole)
  const stage = {
    plan: left as Place,
    seed: r.seed,
    gone: false,
    *standing(p: Place): Generator<void, void> {
      yield
      this.plan = p
    },
  }
  document.body.append(...(fix.panel() as Node[]))
  return { fix, stage, whole }
}
const all = () => document.querySelector<HTMLButtonElement>('.fixall')!

test('while a deed is done or taken back the page is told so, and a second tap does nothing', async () => {
  const { fix, stage } = setup()
  expect([fix.holds, await fix.play()]).toEqual([false, false])
  fix.take(stage as never)
  expect([fix.holds, fix.working]).toEqual([true, false])
  await fix.deed()
  const second = fix.deed()
  expect([fix.working, fix.back, await fix.deed('roof')]).toEqual([true, false, false])
  await second
  const undo = fix.undo()
  expect([fix.working, fix.back]).toEqual([true, false])
  await fix.undo()
  await undo
  // (one deed is left to take back, and one to do again)
  expect([fix.working, fix.back, fix.ahead]).toEqual([false, true, true])
})

test('all of it played: told once at the end, by the same buttons all along, and a tap between two deeds is no deed', async () => {
  const { fix, stage, whole } = setup()
  fix.take(stage as never)
  const [button, row] = [all(), document.querySelector<HTMLButtonElement>('.fix')!]
  row.focus()
  let done: boolean | null = null
  const play = fix.play().then((q) => (done = q))
  while (done === null) {
    row.click()
    void fix.undo()
    expect(all()).toBe(button)
    await new Promise((ok) => setTimeout(ok, 4))
  }
  await play
  expect([done, fix.restored, whole.mock.calls.length]).toEqual([true, true, 1])
  expect(document.activeElement).toBe(row)
})

test('stopped in the middle, it is not whole', async () => {
  const { fix, stage, whole } = setup()
  fix.take(stage as never)
  const play = fix.play()
  all().click()
  expect([await play, fix.restored, fix.back, whole.mock.calls.length]).toEqual([false, false, true, 0])
})
