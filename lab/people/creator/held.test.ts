import * as THREE from 'three'
import { expect, it } from 'vitest'
import { Held } from './held'

const make = () => {
  const cam = new THREE.PerspectiveCamera()
  const orbit = Object.assign(new THREE.EventDispatcher<{ start: object; change: object; end: object }>(), { target: new THREE.Vector3(), update: () => false })
  const held = new Held(orbit as never, cam)
  const usual = (y: number, far: number) => () => {
    orbit.target.set(0, y, 0)
    cam.position.set(0, y, far)
  }
  const hand = (x: number, y: number, z: number) => {
    orbit.dispatchEvent({ type: 'start' })
    cam.position.set(x, y, z)
    orbit.dispatchEvent({ type: 'change' })
    orbit.dispatchEvent({ type: 'end' })
  }
  return { cam, orbit, held, usual, hand }
}
it('until a hand moves it the camera stands where each framing puts it, and a press without a move is no move', () => {
  const { cam, orbit, held, usual } = make()
  held.frame(usual(1, 4))
  orbit.dispatchEvent({ type: 'start' })
  orbit.dispatchEvent({ type: 'end' })
  orbit.dispatchEvent({ type: 'change' })
  held.frame(usual(1, 5))
  expect([held.on, cam.position.z]).toEqual([false, 5])
})
it('where a hand put it stays through every framing: the same one changes nothing, a larger one is seen from the same side', () => {
  const { cam, orbit, held, usual, hand } = make()
  held.frame(usual(1, 4))
  hand(-2, 1, 0)
  orbit.target.x += 0.5
  cam.position.x += 0.5
  for (let k = 0; k < 9; k++) held.frame(usual(1, 4))
  expect(cam.position.distanceTo(new THREE.Vector3(-1.5, 1, 0))).toBeLessThan(1e-9)
  held.frame(usual(2, 8))
  expect(cam.position.distanceTo(new THREE.Vector3(0.5 - 4, 2, 0))).toBeLessThan(1e-9)
  // (a press that comes nearer keeps the side alone, and the usual look nothing)
  held.frame(usual(1, 1), 'side')
  expect(cam.position.distanceTo(new THREE.Vector3(-1, 1, 0))).toBeLessThan(1e-9)
  held.frame(usual(1, 4), 'none')
  expect([held.on, cam.position.x, cam.position.z]).toEqual([false, 0, 4])
})
