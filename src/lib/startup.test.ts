// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { retryPlan } from './startup'

// When the 3D scene fails, whether it starts again and how (src/lib/startup.ts, update-v1 mission 08 c9): the decision
// table, by the kind of failure, whether the scene was up, and the restarts already made this visit.

describe('retryPlan', () => {
  it('a graphics failure gets three tries: light graphics if the scene never got going, the same settings once, then light', () => {
    expect(retryPlan('graphics', false, 0)).toEqual({ light: true })
    expect(retryPlan('graphics', true, 0)).toEqual({ light: false })
    expect(retryPlan('graphics', true, 1)).toEqual({ light: true })
    expect(retryPlan('graphics', true, 2)).toEqual({ light: true })
    expect(retryPlan('graphics', true, 3)).toBeNull()
    expect(retryPlan('graphics', false, 3)).toBeNull()
  })

  it('any other failure gets one restart, while starting in light graphics, mid-game where you stood as you were', () => {
    expect(retryPlan('other', false, 0)).toEqual({ light: true })
    // mid-game: a fresh scene, the same settings (the farm lives outside it)
    expect(retryPlan('other', true, 0)).toEqual({ light: false })
    // one, with the restarts the visit already made counted
    expect(retryPlan('other', true, 1)).toBeNull()
    expect(retryPlan('other', false, 1)).toBeNull()
  })

  it('a download that did not come, or WebAssembly that is blocked, is never tried again: the next try finds the same', () => {
    for (const kind of ['network', 'wasm'] as const) {
      for (const warm of [false, true]) expect(retryPlan(kind, warm, 0), `${kind} ${warm}`).toBeNull()
    }
  })
})

// One lost context, as it came on a slow runner (11-startup): the browser's lost event and the error a lost context
// throws both plan a restart, and timers set while the warm-up holds the page fire only once it ends. A fresh module for
// each case (the restarts are counted per visit); a canvas that has WebGL, as the restart asks.
describe('a lost context starts the scene again once', () => {
  const fresh = async () => {
    vi.resetModules()
    HTMLCanvasElement.prototype.getContext = (() => ({ getExtension: () => ({ loseContext() {} }) })) as never
    const startup = await import('./startup')
    const { useHome } = await import('../store')
    const { watchContext } = await import('./diagnostics')
    return { ...startup, useHome, watchContext }
  }
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('the lost event and the error it throws, before the scene was up: one restart, in light graphics', async () => {
    const { handleContextLost, handleSceneError, useHome, restartCount } = await fresh()
    useHome.setState({ attempt: 0, graphics: 'lost', ready: { scene: true, env: false, warm: false } })
    handleContextLost()
    handleSceneError(new TypeError("Cannot read properties of null (reading 'alpha')"))
    vi.advanceTimersByTime(10_000)
    expect(useHome.getState().attempt).toBe(1)
    expect(restartCount()).toBe(1)
    expect(useHome.getState().failure).toBeNull()
  })

  it('a restart planned for a scene that was replaced since does nothing (the timer fired late, after a warm-up)', async () => {
    const { handleContextLost, restartGraphics, useHome } = await fresh()
    useHome.setState({ attempt: 0, graphics: 'lost', ready: { scene: true, env: false, warm: false } })
    handleContextLost()
    restartGraphics(true, true)
    vi.advanceTimersByTime(10_000)
    expect(useHome.getState().attempt).toBe(1)
  })

  it('mid-game, the scene starts again only if the context was not given back meanwhile', async () => {
    const { handleContextLost, useHome } = await fresh()
    useHome.setState({ attempt: 0, graphics: 'lost', ready: { scene: true, env: true, warm: true } })
    handleContextLost()
    useHome.setState({ graphics: 'restored' })
    vi.advanceTimersByTime(10_000)
    expect(useHome.getState().attempt).toBe(0)
    useHome.setState({ graphics: 'lost' })
    handleContextLost()
    vi.advanceTimersByTime(10_000)
    expect(useHome.getState().attempt).toBe(1)
  })

  it('the context a replaced scene gives up is no loss of the scene that replaced it; one lost before it was watched counts', async () => {
    const { watchContext, useHome } = await fresh()
    const canvas = () => document.createElement('canvas')
    const ctx = (lost: boolean) => ({ isContextLost: () => lost })
    useHome.setState({ attempt: 0, graphics: 'ok' })
    const old = canvas()
    watchContext({ domElement: old, getContext: () => ctx(false) } as never)
    old.dispatchEvent(new Event('webglcontextlost'))
    expect(useHome.getState().graphics).toBe('lost')
    // the next start: the old scene's renderer, disposed, forces its own context's loss
    useHome.setState({ attempt: 1, graphics: 'ok' })
    old.dispatchEvent(new Event('webglcontextlost'))
    expect(useHome.getState().graphics).toBe('ok')
    // a context already lost by the time the canvas is watched
    watchContext({ domElement: canvas(), getContext: () => ctx(true) } as never)
    expect(useHome.getState().graphics).toBe('lost')
  })
})
