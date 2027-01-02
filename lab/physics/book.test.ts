import { Vector3 } from 'three'
import { expect, it } from 'vitest'
import { dice } from '../engines/base/dice'
import { G } from './formulas'
import { PHYS } from './matters'
import { without, type LawId } from './switch'
import { World, type Thing } from './world'

// The engine against the book: each case has one right answer that is worked out without the engine, and together they ask the one sum
// (world.ts) about all it holds: what slides, spins, rolls, leans, hangs, leans over an edge and swings, alone and many at once.
// How near it must come is written at each: a step by step reckoning is never exact, and what it may be off is a promise too.

const floor: Thing = { id: 'floor', is: 'wood', kg: 1, size: [6, 0.5, 6], at: [0, -0.5, 0], held: true, earth: true }
const { grip: MU, stick: STICK } = PHYS.wood
const go = (w: World, secs: number, each?: () => void) => {
  for (let k = 0; k < Math.round(secs * 120); k++) {
    w.run(1 / 120)
    each?.()
  }
  return w
}
const no = <T>(more: LawId[], f: () => T) => without(['air', 'strength', ...more], f)
/** no further off than so much of it */
const near = (got: number, book: number, by: number, what = '') => expect(Math.abs(got / book - 1), `${what} ${got.toFixed(4)}, the book ${book.toFixed(4)}`).toBeLessThan(by)

it('what slides stops after v² / 2μg', () => {
  no([], () => near(go(new World([floor, { id: 'a', is: 'wood', kg: 2, size: [0.15, 0.05, 0.15], at: [0, 0.05, 0], v: [2, 0, 0] }]), 3).of('a').at.x, 4 / (2 * MU * G), 0.01))
})
it('a plate that spins on its face is held all over it: 2/3·μ·m·g·R', () => {
  no([], () => {
    const w = new World([floor, { id: 'a', is: 'wood', kg: 2, form: 'drum', size: [0.15, 0.03], at: [0, 0.03, 0] }])
    const a = go(w, 0.2).of('a')
    a.w.set(0, 10, 0)
    let t = 0
    go(w, 1, () => (t += a.w.y > 0.05 ? 1 / 120 : 0))
    near(t, (10 * 0.15 ** 2) / 2 / ((2 / 3) * MU * G * 0.15), 0.06)
  })
})
it('a ball that is thrown along slides until it rolls, and then goes 5/7 as fast', () => {
  no([], () => {
    const b = go(new World([floor, { id: 'a', is: 'wood', kg: 1, form: 'ball', size: [0.1], at: [0, 0.1, 0], v: [2, 0, 0] }]), 1.5).of('a')
    near(b.v.x, (5 / 7) * 2, 0.005)
    near(-b.w.z * 0.1, b.v.x, 0.005)
  })
})
it('a rod that leans on a wall with no grip stands until tan = 1 / 2μ, and slips just past it', () => {
  no([], () => {
    const slid = (deg: number) => {
      const a = (deg * Math.PI) / 180
      const [half, r] = [0.5, 0.02]
      const w = new World([floor, { id: 'rod', is: 'wood', kg: 2, form: 'rod', size: [r, half], at: [-Math.sin(a) * half, r + Math.cos(a) * half, 0], turn: [0, 0, -a] }])
      const rod = w.of('rod')
      const [top, f] = [new Vector3(0, half, 0), new Vector3()]
      const was = rod.at.x
      // (the wall: as hard as it takes to keep the top where it is, and never up or down)
      const [edge, rest] = [rod.at.x + Math.sin(a) * half, Math.tan(a) * G] // m·g·tan / 2, of two kilos
      for (let k = 0; k < 240; k++) {
        w.run(1 / 120, () => {
          const p = top.clone().applyQuaternion(rod.q)
          const x = rod.at.x + p.x - edge
          const v = rod.v.x + rod.w.clone().cross(p).x
          w.push(rod, top, f.set(Math.min(0, -rest - 2000 * x - 40 * v), 0, 0))
        })
      }
      return Math.abs(rod.at.x - was)
    }
    // N·μ holds against the wall's push m·g·tan/2
    const most = (Math.atan(2 * STICK) * 180) / Math.PI
    expect(slid(most - 2), 'stands').toBeLessThan(0.01)
    expect(slid(most + 2), 'slips').toBeGreaterThan(0.05)
  })
})
it('two boards stand out over an edge by 3/4 of their length, and not by more', () => {
  no([], () => {
    const falls = (over: number) => {
      const L = 0.4
      const ledge: Thing = { id: 'ledge', is: 'wood', kg: 1, size: [0.5, 0.25, 0.5], at: [-0.5, 1, 0], held: true }
      const board = (id: string, x: number, y: number): Thing => ({ id, is: 'wood', kg: 1, size: [L / 2, 0.01, 0.05], at: [x, y, 0] })
      // the lower a quarter out, the upper a half out over it
      const w = go(new World([ledge, board('low', -L / 2 + (L / 4) * over, 1.26), board('high', -L / 2 + (L / 4) * over + (L / 2) * over, 1.28)]), 2)
      return Math.min(w.of('low').at.y - 1.26, w.of('high').at.y - 1.28)
    }
    expect(falls(0.97)).toBeGreaterThan(-0.001)
    expect(falls(1.04)).toBeLessThan(-0.1)
  })
})
it('a weight on a rope swings as the book says, high too, and keeps its height', () => {
  no([], () => {
    const [long, a] = [0.8, Math.PI / 3]
    const w = new World([{ id: 'b', is: 'iron', kg: 5, form: 'ball', size: [0.03], at: [Math.sin(a) * long, -Math.cos(a) * long, 0] }], [{ id: 'b', on: [0, 0, 0], from: [0, 0, 0], long }])
    const b = w.of('b')
    const over: number[] = []
    let [was, top] = [1, -9]
    go(w, 6, () => {
      if (was > 0 && b.at.x <= 0) over.push(w.time)
      was = b.at.x
      if (w.time > 4) top = Math.max(top, b.at.y)
    })
    // (from sixty degrees it takes 1.0732 times as long as a small swing)
    near((over[over.length - 1] - over[0]) / (over.length - 1), 2 * Math.PI * Math.sqrt(long / G) * 1.0732, 0.005)
    near((top + long) / (long - Math.cos(a) * long), 1, 0.005)
  })
})
it('a weight that goes round on a rope: 2π·√(L·cos / g)', () => {
  no([], () => {
    const [long, a] = [1, 0.6]
    const v = Math.sqrt(G * long * Math.sin(a) * Math.tan(a))
    const w = new World(
      [{ id: 'b', is: 'iron', kg: 2, form: 'ball', size: [0.03], at: [Math.sin(a) * long, -Math.cos(a) * long, 0], v: [0, 0, v] }],
      [{ id: 'b', on: [0, 0, 0], from: [0, 0, 0], long }],
    )
    const b = w.of('b')
    let [round, was] = [0, Math.atan2(b.at.z, b.at.x)]
    go(w, 8, () => {
      const is = Math.atan2(b.at.z, b.at.x)
      round += ((is - was + 3 * Math.PI) % (2 * Math.PI)) - Math.PI
      was = is
    })
    near((8 * 2 * Math.PI) / round, 2 * Math.PI * Math.sqrt((long * Math.cos(a)) / G), 0.005)
    near(-b.at.y, Math.cos(a) * long, 0.02)
  })
})
it('a chain with twenty times its weight on its end grows no longer', () => {
  no([], () => {
    const n = 6
    const links = Array.from({ length: n }, (_, k): Thing => ({ id: `${k}`, is: 'iron', kg: k === n - 1 ? 4 : 0.2, form: 'ball', size: [0.02], at: [0, 3 - 0.1 * (k + 1), 0] }))
    const w = new World(links, links.map((_, k) => (k ? { id: `${k}`, on: [0, 0, 0], to: `${k - 1}`, from: [0, 0, 0], long: 0.1 } : { id: '0', on: [0, 0, 0], from: [0, 3, 0], long: 0.1 }))) // prettier-ignore
    let most = 0
    go(w, 2, () => (most = Math.max(most, 3 - w.of(`${n - 1}`).at.y)))
    near(most, 0.1 * n, 0.005)
  })
})
it('a wheel that spins on a string’s end goes round and does not fall: m·g·r / I·ω', () => {
  no([], () => {
    const [R, half, arm, spin] = [0.15, 0.02, 0.1, 120]
    // (its axle lies along x, its own y; it hangs by a place `arm` from its middle)
    const w = new World(
      [{ id: 'w', is: 'iron', kg: 1, form: 'drum', size: [R, half], at: [arm, 1, 0], turn: [0, 0, -Math.PI / 2], spin: [spin, 0, 0] }],
      [{ id: 'w', on: [0, -arm, 0], from: [0, 1, 0], long: 0 }],
    )
    const b = w.of('w')
    const book = (G * arm) / ((R * R) / 2) / spin
    b.w.y = book
    b.v.z = -book * arm
    let [round, was, low] = [0, 0, 0]
    go(w, 2, () => {
      const is = Math.atan2(-b.at.z, b.at.x)
      round += ((is - was + 3 * Math.PI) % (2 * Math.PI)) - Math.PI
      was = is
      low = Math.min(low, b.at.y - 1)
    })
    near(round / 2, book, 0.03)
    expect(low).toBeGreaterThan(-0.01)
  })
})
it('three balls in a line: what the first had goes on to the last', () => {
  no(['gravity'], () => {
    const e = PHYS.iron.back
    const w = go(new World([0, 1, 2].map((k): Thing => ({ id: `${k}`, is: 'iron', kg: 1, form: 'ball', size: [0.05], at: [k ? 0.101 * k : -0.3, 5, 0], v: [k ? 0 : 2, 0, 0] }))), 0.6)
    near(w.of('2').v.x, 2 * ((1 + e) / 2) ** 2, 0.01)
  })
})
it('fifty times as heavy stands on a light one', () => {
  no([], () => {
    const w = go(new World([floor, { id: 'a', is: 'wood', kg: 1, size: [0.1, 0.1, 0.1], at: [0, 0.1, 0] }, { id: 'b', is: 'iron', kg: 50, size: [0.1, 0.1, 0.1], at: [0, 0.3, 0] }]), 3)
    near(w.of('b').at.y, 0.3, 0.005)
  })
})
it('things that fall in a heap: never more energy than a moment before, hardly in one another, and they come to rest', () => {
  no([], () => {
    const r = dice(5).of('heap')
    for (let n = 0; n < 12; n++) {
      const all = Array.from({ length: 6 }, (_, k): Thing => {
        const [form, s] = [r.pick(['box', 'ball', 'drum', 'rod'] as const), 0.06 + r() * 0.08]
        return {
          id: `${k}`,
          is: r.pick(['wood', 'stone', 'iron'] as const),
          kg: 0.4 + r() * 4,
          form,
          size: form === 'ball' ? [s] : form === 'box' ? [s, s * 0.7, s] : [s * 0.6, s * 1.3],
          at: [r() * 0.2, 0.3 + k * 0.3, r() * 0.2],
          spin: [r() * 4, r() * 4, r() * 4],
        }
      })
      const w = new World([{ ...floor, is: 'stone', size: [9, 0.5, 9] }, ...all])
      const most = w.energy()
      const last: number[] = []
      go(w, 4, () => {
        const e = w.energy()
        if (last.length === 18) {
          expect(e, `${n}, ${w.time}`).toBeLessThan(Math.max(...last) + 0.002 * most)
          last.shift()
        }
        last.push(e)
      })
      for (const b of w.bodies) {
        expect(b.deep, `${n} ${b.id}`).toBeLessThan(0.007)
        if (b.form === 'box') expect(b.v.length(), `${n} ${b.id}`).toBeLessThan(0.05)
      }
    }
  })
})
it('a plank on two trestles lies on each by the lever: what stands nearer to one is borne by it more', () => {
  no([], () => {
    const held = (id: string, x: number) => ({ id, is: 'wood', kg: 1, size: [0.05, 0.25, 0.3], at: [x, 0.25, 0], held: true }) as const
    const bears = (x: number) => {
      const w = new World([
        held('l', -0.75),
        held('r', 0.75),
        { id: 'plank', is: 'wood', kg: 6, size: [1, 0.02, 0.15], at: [0, 0.52, 0] },
        { id: 'box', is: 'wood', kg: 20, size: [0.1, 0.1, 0.1], at: [x, 0.64, 0] },
      ])
      go(w, 2)
      const [l, r] = [w.of('l'), w.of('r')]
      l.push.set(0, 0, 0)
      r.push.set(0, 0, 0)
      go(w, 1)
      return [l, r].map((b) => Math.abs(b.push.y))
    }
    for (const x of [0, 0.3, 0.55]) {
      const [l, r] = bears(x)
      // (each touches with its inner edge as much as its outer: the plank lies on all of its width)
      near(r / (l + r), (3 * 0.75 + 10 * (0.75 + x)) / (26 * 0.75), 0.05)
      near(l + r, 26 * G, 0.03)
    }
    // past the end of the trestle by more than the plank weighs against it, over it goes
    const tips = (x: number) => {
      const w = new World([
        floor,
        held('l', -0.45),
        held('r', 0.45),
        { id: 'plank', is: 'wood', kg: 6, size: [1, 0.02, 0.15], at: [0, 0.52, 0] },
        { id: 'box', is: 'wood', kg: 20, size: [0.05, 0.1, 0.1], at: [x, 0.64, 0] },
      ])
      return Math.abs(go(w, 2).of('plank').q.z)
    }
    const edge = 0.5 + (6 * 0.5) / 20
    expect(tips(edge - 0.04)).toBeLessThan(0.02)
    expect(tips(edge + 0.04)).toBeGreaterThan(0.1)
  })
})
