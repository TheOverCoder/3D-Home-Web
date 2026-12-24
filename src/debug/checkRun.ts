// The phone check (`?check` in the address; loaded by src/main.tsx in a chunk of its own, which players never
// download): the game plays by itself on a busy farm made in memory (src/lib/checkMode.ts: nothing of the device's own
// farm or settings is read or written), stands in the yard's corner looking about, and at each preset by day and at night
// reads the frames really drawn (src/debug/check.ts has what is measured and how it is read: the stall of each change,
// the steady frames, the room left, the loading, the device warming, the memory — everything in one visit). A small card over the
// game says where it has got to, then the result: a line a preset, a verdict, a code, and Copy. With `&send=…` in the
// address the result is also sent there (a PostHog project's public token: `sinkOf`), so whoever gave the link reads
// it without a word from the phone's owner. It drives the game as a test does, through `window.__home`.

import { World } from '@dimforge/rapier3d-compat'
import { addAfterEffect, addEffect } from '@react-three/fiber'
import { WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three'
import { checkAlone } from '../lib/checkMode'
import { probed } from '../lib/gpuProbe'
import { profile } from '../lib/profile'
import { useLoader } from '../lib/loader'
import { Parts } from '../lib/sculpt/parts'
import { gfxNow } from '../scene/useGfx'
import type { Quality } from '../store'
import { countingTarget } from './countingTarget'
import {
  HOUR,
  PACE,
  QUICK,
  ROOM_RUNGS,
  SPOT,
  STEPS,
  TIER_NAME,
  codeFrom,
  copyText,
  gradeOf,
  lasts,
  lines,
  readFrames,
  readWhole,
  requestFor,
  roomOf,
  sinkOf,
  spending,
  verdict,
  yawAt,
  type CheckResult,
  type Device,
  type Pace,
  type StepResult,
} from './check'
import './check.css'

/** The little of the scene's hooks the check uses (window.__home on a ?debug page and here). */
interface Hooks {
  useHome: { getState: () => { phase: string; mapReady: boolean; curtain: unknown; quality: Quality; qualityAuto: boolean; setQuality: (q: Quality, auto?: boolean) => void; closePanel: () => void } }
  settings?: { getState: () => { gfx: Record<string, unknown>; update: (patch: Record<string, unknown>) => void } }
  gl?: WebGLRenderer
  scene?: Scene
  camera?: Camera
  teleport?: (x: number, y: number, z: number) => void
  look?: { yaw: number; pitch: number } | ((to: { yaw: number; pitch: number }) => void)
  copies?: { pending: number }
  copiesNow?: () => void
  warming?: () => number
  events?: { set: (t: null) => void }
  season?: { quiet: (on: boolean) => void }
  road?: { quiet: (on: boolean) => void }
  mood?: { quiet: (on: boolean) => void }
  neighbours?: { quiet: (on: boolean) => void }
  // the farm's own hooks (src/farm/Garden.tsx), as the budget's fullest farm uses them (tests/e2e/helpers.ts, fillFarm)
  farm?: {
    state: { coins: number; beds: { built: boolean; growth: number }[]; producers: Record<string, { stock: number[] }> }
    buy: (id: string) => boolean
    buyLand: (id: string) => boolean
    buyDecor: (kind: string) => boolean
    placeDecor: (kind: string, at: unknown) => { ok: boolean }
    freeDecorSpot: (kind: string, x: number, z: number) => unknown
    plant: (bed: number, crop: string) => boolean
    inLine: () => unknown[]
    placesInLine: () => number
    spawnVisitor: (o: { queued: boolean }) => void
    setHour: (h: number) => void
    freezeDay: (on: boolean) => void
    daily?: { quiet: (on: boolean) => void }
  }
}
const home = () => (window as unknown as { __home?: Hooks }).__home

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
/** Until `test` holds (looked at ten times a second), or `ms` have passed: whether it came to hold. */
async function until(test: () => boolean, ms: number): Promise<boolean> {
  const end = performance.now() + ms
  while (performance.now() < end) {
    if (test()) return true
    await wait(100)
  }
  return test()
}

// ───────────────────────────── the card over the game ─────────────────────────────

interface Card {
  say: (text: string, share?: number) => void
  done: (r: CheckResult, sent: string) => void
}
function card(pace: Pace): Card {
  const el = document.createElement('div')
  el.className = 'check-card paper'
  el.innerHTML = `<h2>Phone check</h2><p class="check-say"></p><div class="check-bar"><i></i></div><p class="check-note">About ${Math.ceil((lasts(pace) + 25) / 60)} minutes. Keep this page open and do not touch the screen.</p>`
  document.body.append(el)
  const say = el.querySelector<HTMLElement>('.check-say')!
  const bar = el.querySelector<HTMLElement>('.check-bar i')!
  return {
    say(text, share) {
      say.textContent = text
      if (share !== undefined) bar.style.width = `${Math.round(share * 100)}%`
    },
    done(r, sent) {
      el.classList.add('done')
      el.replaceChildren()
      const add = (tag: string, text: string, cls = '') => {
        const n = document.createElement(tag)
        n.textContent = text
        if (cls) n.className = cls
        el.append(n)
        return n
      }
      add('h2', 'Phone check: done')
      add('p', r.verdict, 'check-verdict')
      const list = add('ul', '', 'check-lines')
      for (const line of lines(r)) {
        const li = document.createElement('li')
        li.textContent = line
        list.append(li)
      }
      const copy = add('button', 'Copy result', 'btn primary') as HTMLButtonElement
      copy.type = 'button'
      copy.addEventListener('click', () => {
        const text = copyText(r)
        const told = () => (copy.textContent = 'Copied')
        // (a browser without the clipboard, or that refuses it: the text is shown to be copied by hand)
        const byHand = () => {
          const box = document.createElement('textarea')
          box.className = 'check-text'
          box.readOnly = true
          box.value = text
          el.append(box)
          box.select()
        }
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(told, byHand)
        else byHand()
      })
      add('p', `Result ${r.code} · ${sent}`, 'check-note')
    },
  }
}

// ───────────────────────────── the farm the check plays on ─────────────────────────────

/** The busy farm, the budget walk's own on the farm's side (tests/e2e/helpers.ts, fillFarm: every animal, the line at
 *  its longest, a ripe crop in every bed, the farm decorated with every kind of light), through the game's own rules. */
function fill(f: NonNullable<Hooks['farm']>) {
  f.state.coins = 1_000_000
  for (let i = 0; i < 10; i++) for (const id of ['hen', 'cow', 'sheep']) f.buy(id)
  for (let i = 0; i < 12; i++) f.buy('queue')
  for (const [land, field] of [
    ['west', 'meadow'],
    ['northWest', 'far'],
  ])
    if (f.buyLand(land)) f.buy(field)
  for (let i = f.inLine().length; i < f.placesInLine(); i++) f.spawnVisitor({ queued: true })
  const crops = ['lettuce', 'carrot', 'strawberry', 'tomato', 'corn', 'pumpkin', 'wheat', 'sugarcane']
  f.state.beds.forEach((b, i) => {
    b.built = true
    if (f.plant(i, crops[i % crops.length])) b.growth = 1e6
  })
  const row = (kind: string, xs: number[], z: number, rot = 0): [string, number, number, number][] => xs.map((x) => [kind, x, z, rot])
  const decor: [string, number, number, number][] = [
    ...row('fence', [-5, -3, -1, 1, 3, 5], -6),
    ...[-5, -3, -1].flatMap((z): [string, number, number, number][] => [
      ['fence', -6, z, 1],
      ['fence', 6, z, 1],
    ]),
    ...[-5.4, -4.2, -3, -1.8, -0.6, 0.6, 1.8, 3, 4.2].map((z): [string, number, number, number] => ['path', 0, z, 0]),
    ...row('path', [1.2, 2.4, 3.6, 4.8, -1.2, -2.4, -3.6, -4.8], -1.8),
    ...row('hedge', [-6.5, -4.5, -2.5, 2.5, 4.5, 6.5], 4),
    ...row('lamp', [1, -1], -4),
    ...row('lamp', [1, -1], 1),
    ['festoon', 3.5, 5.5, 0],
    ['firepit', -3.5, 5.5, 0],
    ...row('lantern', [-4, -2, 2, 4], -3),
    ['lantern', -4, -0.5, 0],
    ['torch', -2, -0.5, 0],
    ['paper-lantern', 2, -0.5, 0],
    ['lantern', 4, -0.5, 0],
    ...row('bench', [-3, 3], -5),
    ['tree', -7.5, -3, 0],
    ['tree', 7.5, 2, 0],
    ['tree', -4, 7, 0],
    ['pine', -7.5, 1, 0],
    ['pine', 7.5, -5, 0],
    ['pine', 6, 6.5, 0],
    ...row('bush', [-4.5, -2, 2, 4.5], -4.5),
    ...row('roses', [-4.5, 4.5, -2.5, 2.5], 1.5),
    ...row('flowers', [-3.5, -2, 2, 3.5, 5, -5], 2.8),
    ['birdbath', 3, -1, 0],
    ['well', -3, 6, 0],
    ['scarecrow-farmer', -5.5, 0.5, 0],
    ['apple-tree', 7.5, -2, 0],
    ['orange-tree', 3, -8, 0],
    ['cherry-tree', 6, -8, 0],
    ['blueberry-bush', -5, 9, 0],
    ['raspberry-bush', 7.5, 4.5, 0],
  ]
  for (const [kind, x, z, rot] of decor) {
    if (!f.buyDecor(kind)) continue
    if (f.placeDecor(kind, { x, z, rot }).ok) continue
    const spot = f.freeDecorSpot(kind, x, z)
    if (spot) f.placeDecor(kind, spot)
  }
}

// ───────────────────────────── the frames ─────────────────────────────

/** Times who spends the frame while `on` says a frame is read: every crowd from its `begin` to its `end`, the physics'
 *  step and the render (the shadow map and the effects with it). They are wrapped here, by the check, so the game itself
 *  carries nothing of it and a player's page runs them as they are. */
function timeSpenders(gl: WebGLRenderer, on: () => boolean) {
  const spent = spending()
  // (each is called on its own object below)
  // oxlint-disable-next-line typescript/unbound-method
  const [begin, end, step, render] = [Parts.prototype.begin, Parts.prototype.end, World.prototype.step, gl.render]
  const timed = (name: string, run: () => void) => {
    if (!on()) return run()
    spent.begin(name, performance.now())
    run()
    spent.end(name, performance.now())
  }
  Parts.prototype.begin = function () {
    if (on()) spent.begin(this.group.name, performance.now())
    return begin.call(this)
  }
  Parts.prototype.end = function () {
    end.call(this)
    if (on()) spent.end(this.group.name, performance.now())
    return this
  }
  World.prototype.step = function (...args) {
    timed('physics', () => step.apply(this, args))
  }
  gl.render = (...args) => timed('render', () => render.apply(gl, args))
  return {
    ...spent,
    stop() {
      Object.assign(Parts.prototype, { begin, end })
      World.prototype.step = step
      gl.render = render
    },
  }
}

/** Reads the game's frames as they come (the time from one's start to the next's), and can make each heavier: the
 *  scene drawn `times` over (the frame itself, then the rest into a buffer of the picture's size, as the camera draws
 *  it: no shadow map, no effects), which is how the room left is found where the screen caps the rate. */
function meter(gl: WebGLRenderer, scene: () => Scene | undefined, camera: () => Camera | undefined, turning: () => void, starting: () => void) {
  let last = 0
  let intervals: number[] | null = null
  /** the game's own work in each frame read: its start to its last call to draw (before `over` adds to it) */
  let work: number[] = []
  let times = 1
  /** a frame read is being worked out: from its start to its last call to draw */
  let working = false
  const spenders = timeSpenders(gl, () => working)
  let buffer: WebGLRenderTarget | null = null
  const over = () => {
    working = false
    if (intervals && last) work.push(performance.now() - last)
    const s = scene()
    const c = camera()
    if (times < 2 || !s || !c) return
    const ctx = gl.getContext()
    if (!buffer || buffer.width !== ctx.drawingBufferWidth || buffer.height !== ctx.drawingBufferHeight) {
      buffer?.dispose()
      buffer = new WebGLRenderTarget(ctx.drawingBufferWidth, ctx.drawingBufferHeight)
    }
    // (the camera's pass alone: the sun's shadow map is not drawn again, as src/debug/Tune.tsx's counting does)
    const auto = gl.info.autoReset
    const shadows = gl.shadowMap.autoUpdate
    const needs = gl.shadowMap.needsUpdate
    const was = gl.getRenderTarget()
    gl.info.autoReset = false
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = false
    gl.setRenderTarget(buffer)
    for (let k = 1; k < times; k++) gl.render(s, c)
    gl.setRenderTarget(was)
    gl.info.autoReset = auto
    gl.shadowMap.autoUpdate = shadows
    gl.shadowMap.needsUpdate = needs
  }
  const stop = [
    addEffect(() => {
      const start = performance.now()
      if (last && intervals) intervals.push(start - last)
      last = start
      working = !!intervals
      turning()
    }),
    addAfterEffect(over),
  ]
  /** The frames of the next `ms` (and at least `least` of them, within a minute), the scene drawn `heavy` times over. */
  const read = async (ms: number, least: number, heavy = 1) => {
    const got: number[] = []
    starting()
    last = 0
    work = []
    spenders.clear()
    times = heavy
    intervals = got
    const end = performance.now() + ms
    await until(() => performance.now() >= end && got.length >= least, ms + 60_000)
    intervals = null
    times = 1
    return got
  }
  return {
    read,
    /** the work of the frames last read */
    worked: () => work,
    /** who spent most of it */
    spent: () => spenders.heaviest(work.length),
    stop: () => {
      stop.forEach((off) => off())
      spenders.stop()
      buffer?.dispose()
    },
  }
}

/** What the camera draws now, counted as the budget counts it (tests/e2e/05-budget: no shadow map, no effects), into a
 *  target of its own (`countingTarget`). */
function counter(gl: WebGLRenderer) {
  const target = countingTarget()
  return (scene: Scene, camera: Camera) => {
    target.setSize(1, gl.getContext().drawingBufferHeight)
    const auto = gl.info.autoReset
    const shadows = gl.shadowMap.autoUpdate
    const needs = gl.shadowMap.needsUpdate
    const was = gl.getRenderTarget()
    gl.info.autoReset = false
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = false
    gl.setRenderTarget(target)
    gl.info.reset()
    gl.render(scene, camera)
    const found = { draws: gl.info.render.calls, triangles: gl.info.render.triangles }
    gl.setRenderTarget(was)
    gl.info.autoReset = auto
    gl.shadowMap.autoUpdate = shadows
    gl.shadowMap.needsUpdate = needs
    return found
  }
}

function deviceNow(gl: WebGLRenderer, start: string, hz: number | null): Device {
  const ctx = gl.getContext()
  const ext = ctx.getExtension('WEBGL_debug_renderer_info')
  const nav = navigator as Navigator & { deviceMemory?: number }
  return {
    gpu: String(ctx.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : ctx.RENDERER)),
    webgpu: probed.gpu,
    browser: navigator.userAgent,
    kind: `${profile.device}${profile.lowMemory ? ' (low memory)' : ''}${profile.light ? ' (light)' : ''}`,
    cores: navigator.hardwareConcurrency ?? null,
    memory: nav.deviceMemory ?? null,
    screen: `${innerWidth}×${innerHeight}`,
    dpr: Math.round(devicePixelRatio * 100) / 100,
    hz,
    start,
    parallel: gl.extensions.has('KHR_parallel_shader_compile'),
    maxTexture: gl.capabilities.maxTextureSize,
  }
}

// ───────────────────────────── the run ─────────────────────────────

/** The screen's own rate (Hz): the page's frames as they come while nothing of the game draws yet (null: too few). */
async function screenRate(): Promise<number | null> {
  const at: number[] = []
  await new Promise<void>((done) => {
    const tick = (now: number) => {
      at.push(now)
      if (at.length < 40 && !document.hidden) requestAnimationFrame(tick)
      else done()
    }
    requestAnimationFrame(tick)
    setTimeout(done, 3000)
  })
  const gaps = at
    .slice(1)
    .map((v, k) => v - at[k])
    .sort((a, b) => a - b)
  return gaps.length >= 10 ? Math.round(1000 / gaps[Math.floor(gaps.length / 2)]) : null
}

/** The check, start to end: the result, also left on `window.__check` (the tests read it there). */
async function run(pace: Pace, show: Card): Promise<CheckResult> {
  const began = performance.now()
  const errors: string[] = []
  const fail = (text: string) => void (errors.length < 8 && errors.push(text.slice(0, 200)))
  window.addEventListener('error', (e) => fail(`error: ${e.message}`))
  window.addEventListener('unhandledrejection', (e) => fail(`rejection: ${String(e.reason)}`))
  // a page hidden (a call, another app, the screen off) draws no frames: what was being read is read again
  let hid = false
  document.addEventListener('visibilitychange', () => void (document.hidden && (hid = true)))
  const result: CheckResult = {
    v: 5,
    code: codeFrom(Math.random),
    at: new Date().toISOString(),
    seconds: 0,
    device: null as unknown as Device,
    load: null,
    fill: null,
    steps: [],
    warm: null,
    shadows: null,
    memory: null,
    verdict: '',
    errors,
  }
  const close = () => {
    result.seconds = Math.round((performance.now() - began) / 1000)
    result.verdict = result.steps.length === STEPS.length ? verdict(result.steps).text : 'The check did not finish.'
    return result
  }

  // the screen kept on meanwhile, where the browser offers it
  void (navigator as Navigator & { wakeLock?: { request: (kind: 'screen') => Promise<unknown> } }).wakeLock?.request('screen').catch(() => {})

  // into the game: the intro's button, pressed for the player once it has loaded
  show.say('Loading the game…', 0.02)
  const go = () => document.querySelector<HTMLButtonElement>('.intro .primary')
  if (!(await until(() => !!go() && !go()!.disabled, 300_000))) {
    fail('the game did not load')
    return close()
  }
  // (how long that took from the page's own start, and the screen's rate while the game does not draw yet)
  const intro = Math.round(performance.now())
  const hz = await screenRate()
  // (what Auto began on, before the check pins anything)
  const start = home()?.useHome.getState().quality ?? '?'
  const pressed = performance.now()
  go()!.click()
  const playing = () => {
    const s = home()?.useHome.getState()
    return !!s && s.phase === 'playing' && s.mapReady && !s.curtain
  }
  if (!(await until(playing, 180_000)) || !(await until(() => !!home()?.farm && !!home()?.gl && !!home()?.teleport, 30_000))) {
    fail('the game did not start')
    return close()
  }
  // (what the loading was: the files, building the farm, the graphics' warm-up; and how much of the files was here already)
  const l = useLoader.getState()
  const phases = {
    files: Math.round(l.downloadedAt),
    build: Math.round(l.compileAt - l.downloadedAt),
    warm: Math.round(l.readyAt - l.compileAt),
    kb: Math.round(l.total / 1024),
    kbHere: Math.round(l.fromDevice / 1024),
  }
  result.load = { intro, play: Math.round(performance.now() - pressed), phases }
  const h = home()!
  const f = h.farm!
  const gl = h.gl!
  result.device = deviceNow(gl, start, hz)

  // quiet, as a test's page is, and the busy farm
  show.say('Making a busy farm…', 0.06)
  f.daily?.quiet(true)
  h.events?.set(null)
  for (const part of [h.season, h.road, h.mood, h.neighbours]) part?.quiet(true)
  h.settings?.getState().update({ learnt: { stick: true, look: true }, hudMode: 'clean', music: false })
  f.freezeDay(false)
  f.setHour(HOUR.day)
  try {
    fill(f)
  } catch (e) {
    fail(`the farm: ${String(e)}`)
  }
  h.useHome.getState().closePanel()
  h.teleport!(SPOT.x, SPOT.y, SPOT.z)
  // the lighter copies of what is far made now, as on a phone that has played a while
  await until(() => {
    h.copiesNow?.()
    return !((h.copies?.pending ?? 0) > 0)
  }, 60_000)

  // you look about where you stand: the same sweep from the same start in every part read (`fixed`: straight at the
  // farm, for the count)
  let sweptFrom = performance.now()
  let fixed = false
  const turning = () => {
    const yaw = yawAt(fixed ? 0 : (performance.now() - sweptFrom) / 1000)
    const look = home()?.look
    if (typeof look === 'function') look({ yaw, pitch: SPOT.pitch })
    else if (look) {
      look.yaw = yaw
      look.pitch = SPOT.pitch
    }
  }
  const frames = meter(
    gl,
    () => home()?.scene,
    () => home()?.camera,
    turning,
    () => (sweptFrom = performance.now()),
  )
  const count = counter(gl)
  /** The longest frame of the next `ms` (what a change just made costs). */
  const stall = async (ms: number) => Math.round(Math.max(0, ...(await frames.read(ms, 2))))
  /** The same of a switch that waits for its shaders before it shows (src/scene/Lighting.tsx): from the press until a
   *  moment after they are made (within half a minute). */
  const switched = async () => {
    let worst = 0
    const end = performance.now() + 30_000
    do worst = Math.max(worst, await stall(pace.settle))
    while ((home()?.warming?.() ?? 0) > 0 && performance.now() < end)
    return Math.max(worst, await stall(pace.settle))
  }
  /** Until no shaders are being made in play (within a minute): how long that took, and the longest frame meanwhile. */
  const making = async () => {
    const from = performance.now()
    let worst = 0
    while ((home()?.warming?.() ?? 0) > 0 && performance.now() - from < 60_000) worst = Math.max(worst, await stall(250))
    return { ms: worst ? Math.round(performance.now() - from) : 0, worst }
  }
  /** The shaders compiled since this was last asked. */
  const known = new Set<number>()
  const made = () => {
    let n = 0
    for (const p of gl.info.programs ?? []) {
      if (known.has(p.id)) continue
      known.add(p.id)
      n++
    }
    return n
  }
  /** Until the page shows again (it says so meanwhile). */
  const shown = async (say: string) => {
    if (!document.hidden) return
    show.say('Come back to this page: the check waits for you.')
    await until(() => !document.hidden, 600_000)
    show.say(say)
  }
  await frames.read(pace.settle, 2)
  // everything bought at once, as no player does: its shaders are made before anything is read
  result.fill = await making()
  made()

  /** One preset in one light, read from its change to the room left. */
  const measure = async (step: (typeof STEPS)[number]): Promise<StepResult> => {
    if (h.useHome.getState().quality !== step.tier || h.useHome.getState().qualityAuto) h.useHome.getState().setQuality(step.tier)
    f.setHour(HOUR[step.light])
    const stalled = await stall(pace.settle)
    // the first look all the way round: what is first seen in this preset and light
    const first = readFrames(await frames.read(pace.first, pace.frames))
    // then the steady frames, once what the change set going is made
    const after = await making()
    const compiled = made()
    const free = readFrames(await frames.read(pace.free, pace.frames))
    const { p50, p95 } = readFrames(frames.worked())
    const spent = frames.spent()
    // the room left: the scene drawn again and again in a frame, until the rate is no longer smooth
    const rungs: StepResult['rungs'] = []
    for (const times of ROOM_RUNGS) {
      const fps = readFrames(await frames.read(pace.room, Math.min(pace.frames, 4), times)).fps
      rungs.push({ times, fps })
      if (gradeOf(fps) !== 'smooth') break
    }
    // what the camera draws, looking straight at the farm (two frames there first: the drawing pass has judged it)
    fixed = true
    await frames.read(0, 2)
    const c = h.scene && h.camera ? count(h.scene, h.camera) : { draws: 0, triangles: 0 }
    fixed = false
    const ctx = gl.getContext()
    const gfx = gfxNow()
    return {
      ...step,
      ...free,
      work: { p50, p95 },
      spent,
      stall: stalled,
      making: after,
      first: { long: first.long, worst: first.worst, made: compiled },
      rungs,
      room: gradeOf(free.fps) === 'smooth' ? roomOf(rungs) : 1,
      ...c,
      pixels: `${ctx.drawingBufferWidth}×${ctx.drawingBufferHeight}`,
      lamps: step.light === 'night' ? gfx.lamps : 0,
      gfx: { ...gfx },
    }
  }
  /** The same, read again while the page was hidden meanwhile (three more times at most). */
  const steady = async (step: (typeof STEPS)[number], say: string): Promise<StepResult> => {
    const { found, again, whole } = await readWhole(
      () => measure(step),
      async () => {
        await shown(say)
        hid = false
      },
      () => hid,
    )
    if (!whole) fail('the page was hidden again and again: a step was read with frames missing')
    return again ? { ...found, again } : found
  }

  for (const [k, step] of STEPS.entries()) {
    const say = `${TIER_NAME[step.tier]}, ${step.light === 'day' ? 'by day' : 'at night'}… (${k + 1} of ${STEPS.length})`
    show.say(say, 0.1 + (0.75 * k) / STEPS.length)
    result.steps.push(await steady(step, say))
  }

  // the first step once more: a device that has warmed up meanwhile draws it slower
  show.say('Once more, warmed up…', 0.87)
  const again = await steady(STEPS[0], 'Once more, warmed up…')
  const before = result.steps[0].fps
  result.warm = { fps: again.fps, p95: again.p95, against: before > 0 ? Math.round((again.fps / before) * 100) / 100 : 1 }

  // the sun's shadows turned off and on again, on Balanced by day: the stall each costs (the lit programs are made
  // again; src/scene/Warmup.tsx compiles them before they show)
  show.say('The shadows’ switch…', 0.96)
  const set = h.settings?.getState()
  if (set) {
    h.useHome.getState().setQuality('medium')
    f.setHour(HOUR.day)
    await frames.read(pace.settle, 2)
    made()
    const picks = { ...set.gfx }
    set.update({ gfx: { ...picks, shadows: 'off' } })
    const off = await switched()
    set.update({ gfx: picks })
    result.shadows = { off, on: await switched(), made: made() }
  }
  const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize
  result.memory = { js: heap ? Math.round(heap / 1_048_576) : null, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs?.length ?? 0 }
  frames.stop()
  return close()
}

/** Sends a result where the address asked (`&send=…`): what the card then says of it. */
async function send(r: CheckResult): Promise<string> {
  const sink = sinkOf(location.search)
  if (!sink) return 'not sent: press Copy and paste it to whoever gave you the link'
  try {
    const { url, body } = requestFor(sink, r)
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
    return res.ok ? 'sent' : `not sent (${res.status}): press Copy and paste it`
  } catch {
    return 'not sent (no connection to the service): press Copy and paste it'
  }
}

/** Starts the check on this page (src/main.tsx, on `?check`; `?check=quick` is the tests' pace). */
export async function startCheck() {
  const pace = new URLSearchParams(location.search).get('check') === 'quick' ? QUICK : PACE
  const show = card(pace)
  const state: { result: CheckResult | null; sent: string | null } = { result: null, sent: null }
  ;(window as unknown as { __check: typeof state }).__check = state
  if (!checkAlone) {
    // the browser would not give the page a storage of its own: the check never runs on a player's farm
    show.say('This browser cannot run the check apart from your farm, so it was not run. Nothing was changed.', 0)
    return
  }
  const r = await run(pace, show)
  const sent = await send(r)
  console.log('[check]', JSON.stringify(r))
  show.done(r, sent)
  state.sent = sent
  state.result = r
}
