import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { open, strike, type Drawn, type Pose } from '../draw'
import { BONES } from '../bones'

// The sample's page: each person turned under a finger, in a few poses, and one's hair tried on another.

type Who = { id: string; name: string; what: string; skin: string; hair: string; back: string; skirt?: boolean; own: string }
const WHO: Who[] = [
  { id: 'farmer', name: 'החקלאית', what: 'שיער גלי ארוך, סרבל ג׳ינס, חולצת פסים', skin: '#eebd9a', hair: '#8a3d1c', back: '#bcd3c1', own: 'גלי ארוך' },
  { id: 'grandpa', name: 'הסבא', what: 'קרחת, שפם, חולצת משבצות, שלייקס וקורדרוי', skin: '#ecb797', hair: '#eeeae2', back: '#d9c7a8', own: 'קרחת עם צדדים' },
  { id: 'girl', name: 'הילדה', what: 'שתי צמות, מעיל גשם ומגפי גומי', skin: '#f2c4a0', hair: '#7a4520', back: '#a9cbd8', skirt: true, own: 'שתי צמות' },
  { id: 'student', name: 'הסטודנט', what: 'ראסטות קצרות, ז׳קט קולג׳, סניקרס', skin: '#6f4229', hair: '#1b1411', back: '#e0c08a', own: 'ראסטות' },
  { id: 'dancer', name: 'הרקדנית', what: 'אפרו גדול, שמלה פרחונית, סנדלים', skin: '#8f5a38', hair: '#241712', back: '#f0cdb4', skirt: true, own: 'אפרו' },
  { id: 'grandma', name: 'הסבתא', what: 'פקעת אפורה, משקפיים, סריג וחצאית ארוכה', skin: '#efc3a4', hair: '#cfcac2', back: '#c9bcd6', skirt: true, own: 'פקעת' },
  { id: 'boy', name: 'הילד', what: 'תלתלים, קפוצ׳ון, מכנסיים קצרים', skin: '#e9b48c', hair: '#5a3418', back: '#a8d0cf', own: 'תלתלים' },
  { id: 'banker', name: 'איש העסקים', what: 'שיער מסורק לאחור, חליפה ועניבה', skin: '#dba37c', hair: '#2a1c14', back: '#d4d2c6', own: 'מסורק לאחור' },
  { id: 'teacher', name: 'המורה', what: 'חיג׳אב, מעיל ארוך עם חגורה', skin: '#d9a27a', hair: '#2a1c14', back: '#c7d3b4', skirt: true, own: 'חיג׳אב' },
  { id: 'rancher', name: 'הבוקר', what: 'כובע, זקן מלא, וסט עור ומגפיים', skin: '#d1936a', hair: '#6e3f1e', back: '#e6cfa3', own: 'כובע בוקרים' },
  { id: 'painter', name: 'הציירת', what: 'קארה עם פוני, כומתה, צעיף וחצאית', skin: '#f3cfae', hair: '#17131a', back: '#b9c9dd', skirt: true, own: 'קארה וכומתה' },
  { id: 'surfer', name: 'הגולש', what: 'פקעת עליונה, זקן קצר, ז׳קט ג׳ינס', skin: '#d99f73', hair: '#c08a42', back: '#9fcfd6', own: 'פקעת גבר' },
]
const HAIR = ['#17131a', '#5a3418', '#8a3d1c', '#c08a42', '#e3cf9a', '#cfcac2', '#c2527a', '#3f7fa8']
const SKIN = ['#f3cfae', '#e9b48c', '#d1936a', '#a86f45', '#8f5a38', '#5a3422']
const POSES: [string, string][] = [
  ['stand', 'עומד'],
  ['walk', 'הולך'],
  ['wave', 'מנופף'],
  ['talk', 'מדבר'],
  ['sit', 'יושב'],
]

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('view')
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  'vec3 CustomToneMapping( vec3 color ) { color = AgXToneMapping( color ); vec3 s = pow( max( color, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) ); float l = dot( s, vec3( 0.2126, 0.7152, 0.0722 ) ); s = mix( vec3( l ), s, 1.3 ); s = ( s - 0.5 ) * 1.14 + 0.5; s = clamp( s, 0.0, 1.0 ); return pow( s, vec3( 2.2 ) ); }',
)
const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
r.toneMapping = THREE.CustomToneMapping
r.toneMappingExposure = 1.12
r.shadowMap.enabled = true
r.shadowMap.type = THREE.PCFShadowMap
const scene = new THREE.Scene()
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.35
scene.add(new THREE.HemisphereLight(0xeaf2ff, 0xa88a66, 1.5))
const sun = new THREE.DirectionalLight(0xfff0dc, 3.1)
sun.position.set(-1.6, 3.2, 2.6)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.normalBias = 0.012
sun.shadow.bias = -0.0004
sun.shadow.radius = 3
scene.add(sun)
const rim = new THREE.DirectionalLight(0xcfe4ff, 0.9)
rim.position.set(2, 2.2, -2.5)
scene.add(rim)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.24 }))
floor.receiveShadow = true
scene.add(floor)
const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60)
const orbit = new OrbitControls(cam, canvas)
orbit.enablePan = false
orbit.enableDamping = true
orbit.maxPolarAngle = 1.62
orbit.minPolarAngle = 0.5

// ── what is worn and shown ──
const state = { who: 0, hair: 0, hairColor: '', skin: '', pose: 'stand', near: true, all: false }
const files = new Map<string, Promise<ArrayBuffer>>()
const file = (n: string) => {
  let f = files.get(n)
  if (!f) {
    f = fetch(`p/${n}.bin`).then((q) => {
      if (!q.ok) throw new Error(String(q.status))
      return q.arrayBuffer()
    })
    f.catch(() => files.delete(n))
    files.set(n, f)
  }
  return f
}
const root = (h: string) => {
  const c = new THREE.Color(h)
  return [Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b)]
}
/** Every place of one stuff, from the colour it was made in to another. */
function dye(d: Drawn, kinds: number[], from: string, to: string) {
  if (!to || to === from) return
  const c = d.mesh.geometry.getAttribute('aA') as THREE.BufferAttribute
  const k = d.mesh.geometry.getAttribute('aUv') as THREE.BufferAttribute
  const [a, b] = [root(from), root(to)]
  const fresh = new THREE.BufferAttribute((c.array as Uint8Array).slice(), 4, true)
  for (let i = 0; i < c.count; i++) if (kinds.includes(k.getZ(i))) for (let q = 0; q < 3; q++) fresh.setComponent(i, q, Math.min(1, (c.getComponent(i, q) * b[q]) / a[q]))
  d.mesh.geometry.setAttribute('aA', fresh)
}
let people: { d: Drawn; phase: number; who: Who }[] = []
let turn = 0
async function show(reset = false) {
  const mine = ++turn
  $('wait').hidden = false
  try {
    const next: typeof people = []
    if (state.all) {
      const bufs = await Promise.all(WHO.map((w) => file(`${w.id}.light`)))
      if (mine !== turn) return
      for (const [i, b] of bufs.entries()) {
        const d = open(b)
        const row = i < 6 ? 0 : 1
        d.root.position.set(((i % 6) - 2.5) * 0.74 + row * 0.2, 0, -row * 0.95)
        next.push({ d, phase: i * 1.7, who: WHO[i] })
      }
    } else {
      const w = WHO[state.who]
      if (state.near) {
        const h = WHO[state.hair]
        const [a, b] = await Promise.all([file(`${w.id}.base`), file(`${h.id}.hair`)])
        if (mine !== turn) return
        const d = open(a)
        const top = open(b)
        // another head's hair: from that head's place and size to this one's
        const p = top.mesh.geometry.getAttribute('position') as THREE.BufferAttribute
        const k = d.info.head / top.info.head
        for (let i = 0; i < p.count; i++) p.setXYZ(i, ...([0, 1, 2].map((q) => (p.getComponent(i, q) - top.info.headAt[q]) * k + d.info.headAt[q]) as [number, number, number]))
        const hairColor = state.hairColor || w.hair
        dye(d, [0], w.skin, state.skin)
        dye(d, [6], w.hair, state.hairColor)
        dye(top, h.id === 'dancer' ? [6, 15] : [6], h.hair, hairColor)
        top.mesh.remove(top.bones.hips)
        d.mesh.add(top.mesh)
        top.mesh.scale.setScalar(1)
        top.mesh.updateMatrixWorld(true)
        const skeleton = new THREE.Skeleton(
          BONES.map((n) => d.bones[n]),
          d.mesh.skeleton.boneInverses.map((m) => m.clone()),
        )
        top.mesh.bind(skeleton, d.mesh.matrixWorld.clone())
        next.push({ d, phase: 0, who: w })
      } else {
        const b = await file(`${w.id}.light`)
        if (mine !== turn) return
        next.push({ d: open(b), phase: 0, who: w })
      }
    }
    for (const q of people) {
      scene.remove(q.d.root)
      q.d.root.traverse((m) => (m as THREE.Mesh).geometry?.dispose())
    }
    people = next
    for (const q of people) scene.add(q.d.root)
    const span = state.all ? 3.2 : 1.3
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span + 0.9, bottom: -span, near: 0.1, far: 10 })
    sun.shadow.camera.updateProjectionMatrix()
    if (reset) frame(state.all ? 'all' : 'body')
    $('wait').hidden = true
    $('fail').hidden = true
    say()
  } catch {
    if (mine !== turn) return
    $('wait').hidden = true
    $('fail').hidden = false
  }
}
function frame(what: string) {
  const w = canvas.clientWidth / canvas.clientHeight
  const tall = people[0]?.d.info.tall ?? 1
  const head = ((people[0]?.d.info.headAt[1] ?? 1.6) + 0.01) * tall
  const [y, high, wide] = what === 'face' ? [head, 0.48, 0.44] : what === 'all' ? [0.88, 2.3, 4.9] : [0.93 * tall, 2.12 * tall, 1.15]
  const t = Math.tan((cam.fov * Math.PI) / 360)
  const far = Math.max(high / 2 / t, wide / 2 / t / w)
  const side = what === 'all' ? 0 : 0.28
  orbit.target.set(0, y, 0)
  cam.position.set(Math.sin(side) * far, y + far * 0.05, Math.cos(side) * far)
  orbit.minDistance = 0.7
  orbit.maxDistance = Math.max(far * 1.3, 6)
}

// ── poses, moving a little ──
function poseAt(kind: string, t: number, skirt?: boolean): Pose {
  const b = Math.sin(t * 1.7)
  const calm: Pose = {
    armL: [0.05, 0.16 + 0.01 * b],
    armR: [-0.02, 0.14 + 0.01 * b],
    elbowL: 0.35,
    elbowR: 0.3,
    thighL: [0.06, 0.07],
    thighR: [-0.03, 0.05],
    kneeL: 0.12,
    hips: [0, 0.06, 0.02],
    chest: [-0.012 * b, -0.05, -0.02],
    head: [0.02 + 0.015 * b, 0.1 * Math.sin(t * 0.5), 0.03],
  }
  if (kind === 'walk') {
    const s = Math.sin(t * 5.2)
    const c = Math.cos(t * 5.2)
    const big = skirt ? 0.36 : 0.48
    return {
      thighL: [big * s, 0.02],
      thighR: [-big * s, 0.02],
      kneeL: 0.12 + 0.62 * Math.max(0, c) ** 1.4,
      kneeR: 0.12 + 0.62 * Math.max(0, -c) ** 1.4,
      ankleL: 0.1 * -s,
      ankleR: 0.1 * s,
      armL: [-0.42 * s, 0.1],
      armR: [0.42 * s, 0.1],
      elbowL: 0.42 + 0.18 * -s,
      elbowR: 0.42 + 0.18 * s,
      hips: [0.02, -0.07 * s, 0.025 * c],
      chest: [0.03, 0.12 * s, -0.02 * c],
      head: [0, -0.04 * s, 0],
      rise: -0.012 + 0.014 * Math.abs(c),
    }
  }
  if (kind === 'wave') return { ...calm, armR: [0.5, 1.0, 0], elbowR: 1.75, wristR: [0.35 * Math.sin(t * 7), 0], fingersR: 0, head: [0, 0.06, 0.08], spine: [0, 0, 0.03] }
  if (kind === 'talk') {
    const s = Math.sin(t * 2.6)
    return {
      ...calm,
      armL: [0.5 + 0.12 * s, 0.12, 0.5],
      elbowL: 1.35 + 0.2 * s,
      armR: [0.35 - 0.1 * s, 0.1, 0.4],
      elbowR: 1.2 - 0.25 * Math.sin(t * 2.1),
      head: [0.05 * Math.sin(t * 3.1), 0.1 * Math.sin(t * 0.9), 0.04],
    }
  }
  if (kind === 'sit')
    return {
      armL: [0.5, 0.08],
      armR: [0.5, 0.08],
      elbowL: 0.75,
      elbowR: 0.75,
      thighL: [1.45, 0.08],
      thighR: [1.45, 0.08],
      kneeL: 1.45,
      kneeR: 1.45,
      chest: [0.03 - 0.012 * b, 0, 0],
      head: [0.02, 0.12 * Math.sin(t * 0.6), 0],
      rise: -0.42,
    }
  return calm
}

// ── the screen ──
const chip = (box: HTMLElement, text: string, on: () => boolean, go: () => void, look?: string) => {
  const b = document.createElement('button')
  b.type = 'button'
  if (look) {
    b.className = 'dot'
    b.style.setProperty('--c', look)
    b.setAttribute('aria-label', text)
  } else b.textContent = text
  b.onclick = () => {
    go()
    marks()
  }
  box.append(b)
  all.push(() => b.setAttribute('aria-pressed', String(on())))
  return b
}
const all: (() => void)[] = []
const marks = () => {
  for (const f of all) f()
  const w = WHO[state.who]
  document.documentElement.style.setProperty('--back', state.all ? '#c3d2c4' : w.back)
  $('name').textContent = state.all ? 'כולם יחד' : w.name
  $('what').textContent = state.all ? '12 דמויות בגרסה הקלה, כמו שהן ייראו במשחק מרחוק' : w.what
  $('mix').toggleAttribute('inert', state.all || !state.near)
  sit.disabled = !state.all && Boolean(w.skirt)
}
for (const [i, w] of WHO.entries()) {
  const b = chip(
    $('people'),
    '',
    () => !state.all && state.who === i,
    () => pick(i),
  )
  const im = new Image()
  im.src = `t/${w.id}.jpg`
  im.alt = ''
  im.width = 72
  im.height = 84
  const s = document.createElement('span')
  s.textContent = w.name
  b.append(im, s)
}
function pick(i: number) {
  Object.assign(state, { who: i, hair: i, hairColor: '', skin: '', all: false })
  if (state.pose === 'sit' && WHO[i].skirt) state.pose = 'stand'
  void show(true)
}
let sit = null as unknown as HTMLButtonElement
for (const [k, t] of POSES) {
  const b = chip(
    $('poses'),
    t,
    () => state.pose === k,
    () => (state.pose = k),
  )
  if (k === 'sit') sit = b
}
chip(
  $('looks'),
  'גוף מלא',
  () => false,
  () => frame(state.all ? 'all' : 'body'),
)
chip(
  $('looks'),
  'פנים',
  () => false,
  () => frame('face'),
)
chip(
  $('looks'),
  'גרסה קלה',
  () => !state.near,
  () => {
    state.near = !state.near
    void show()
  },
)
chip(
  $('looks'),
  'כולם יחד',
  () => state.all,
  () => {
    state.all = !state.all
    if (state.pose === 'sit') state.pose = 'stand'
    void show(true)
  },
)
for (const [i, w] of WHO.entries())
  chip(
    $('hairs'),
    w.own,
    () => state.hair === i,
    () => {
      state.hair = i
      void show()
    },
  )
for (const c of HAIR)
  chip(
    $('dyes'),
    `צבע שיער ${c}`,
    () => state.hairColor === c,
    () => {
      state.hairColor = state.hairColor === c ? '' : c
      void show()
    },
    c,
  )
for (const c of SKIN)
  chip(
    $('skins'),
    `גוון עור ${c}`,
    () => state.skin === c,
    () => {
      state.skin = state.skin === c ? '' : c
      void show()
    },
    c,
  )
let frames = 0
let since = performance.now()
let fps = 0
const say = () => {
  const tris = people.reduce((s, q) => {
    q.d.root.traverse((m) => {
      const g = (m as THREE.Mesh).geometry
      if (g?.index) s += g.index.count / 3
    })
    return s
  }, 0)
  $('count').textContent = `${Math.round(tris / 100) / 10} אלף משולשים${fps ? ` · ${fps} תמונות בשנייה` : ''}`
}
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
r.setAnimationLoop((ms) => {
  const [w, h] = [canvas.clientWidth, canvas.clientHeight]
  if (!w || !h) return
  const d = Math.min(devicePixelRatio, 2)
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
    r.setPixelRatio(d)
    r.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    frame(state.all ? 'all' : 'body')
  }
  const t = still ? 0.6 : ms / 1000
  for (const q of people) strike(q.d, poseAt(state.pose === 'sit' && q.who.skirt ? 'stand' : state.pose, t + q.phase, q.who.skirt))
  orbit.update()
  r.render(scene, cam)
  frames++
  if (performance.now() - since > 1000) {
    fps = Math.round((frames * 1000) / (performance.now() - since))
    frames = 0
    since = performance.now()
    if (people.length) say()
  }
})
$('again').onclick = () => void show(true)
marks()
void show(true)
// (for a picture of it)
;(window as unknown as { sample: unknown }).sample = { state, show, frame, marks, WHO }
