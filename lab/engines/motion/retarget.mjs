// `node lab/engines/motion/retarget.mjs <folder of clips> <out.bin> [id …]`: recorded and hand-keyed movements of another
// skeleton, turned into ours. The folder holds <clip>/<clip>.glb and skeleton/skeleton.glb as they come (see
// clips/CREDITS.md); only their numbers are read. What is kept is what a body of any size can use: how each bone of the
// upper body is turned against a body standing with its arms down, the hips' way in legs' lengths, and each foot as a
// place on the floor, a lift and a roll. The legs are made again from these for each person, so feet stand.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { Matrix4, Quaternion, Vector3 } from 'three'

const [dir, out, ...only] = process.argv.slice(2)
const list = JSON.parse(readFileSync(new URL('./clips/list.json', import.meta.url), 'utf8')).filter((c) => !only.length || only.includes(c.id))
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })

/** ours ← theirs; an arm's bones are matched by where they point, the rest by how far they have turned from standing */
const TRUNK = [['hips', 'pelvis'], ['spine', 'spine_02'], ['chest', 'spine_03'], ['neck', 'neck_01'], ['head', 'head']] // prettier-ignore
const LIMBS = ['l', 'r'].flatMap((s) => [[`upperarm_${s}`, `lowerarm_${s}`], [`lowerarm_${s}`, `hand_${s}`], [`hand_${s}`, `middle_01_${s}`]]) // prettier-ignore
export const PER = 11 * 4 + 2 + 3 + 2 * 7

const at = (n) => new Vector3().setFromMatrixPosition(n)
const turn = (m) => new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m))
/** Every node's place in the room, with some of them moved. */
function poseOf(root, moved) {
  const all = new Map()
  const go = (n, up) => {
    const o = moved?.get(n.getName())
    const m = new Matrix4().compose(new Vector3(...(o?.translation ?? n.getTranslation())), new Quaternion(...(o?.rotation ?? n.getRotation())), new Vector3(...(o?.scale ?? n.getScale())))
    m.premultiply(up)
    all.set(n.getName(), m)
    for (const c of n.listChildren()) go(c, m)
  }
  for (const n of root) go(n, new Matrix4())
  return all
}
const still = await io.read(path.join(dir, 'skeleton/skeleton.glb'))
const rest = poseOf(still.getRoot().listScenes()[0].listChildren())
const R = (n) => turn(rest.get(n))
const P = (m, n) => at(m.get(n))
// how a hanging arm's axes lie in their standing pose (arms held straight out)
const lie = new Map()
for (const [a, b] of LIMBS) {
  const k = a.endsWith('_l') ? 1 : -1
  const out90 = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (k * Math.PI) / 2)
  const want = P(rest, b).sub(P(rest, a)).normalize()
  lie.set(a, new Quaternion().setFromUnitVectors(new Vector3(k, 0, 0), want).multiply(out90))
}
const leg = P(rest, 'thigh_l').distanceTo(P(rest, 'calf_l')) + P(rest, 'calf_l').distanceTo(P(rest, 'foot_l'))
const size = 0.815 / leg
const ankle = P(rest, 'foot_l').y
const toe = P(rest, 'ball_leaf_l').z - P(rest, 'foot_l').z
const heel = 0.07

const lerpTrack = (c, t) => {
  const s = c.getSampler()
  const [ti, v] = [s.getInput().getArray(), s.getOutput()]
  const n = ti.length
  let i = 0
  while (i < n - 1 && ti[i + 1] <= t) i++
  const [a, b] = [v.getElement(i, []), v.getElement(Math.min(n - 1, i + 1), [])]
  const h = i < n - 1 ? (t - ti[i]) / (ti[i + 1] - ti[i]) : 0
  if (a.length === 4) return new Quaternion(...a).slerp(new Quaternion(...b), Math.max(0, Math.min(1, h))).toArray()
  return a.map((x, k) => x + (b[k] - x) * Math.max(0, Math.min(1, h)))
}
const clips = []
for (const row of list) {
  const doc = await io.read(path.join(dir, row.file, `${row.file}.glb`))
  const a = doc.getRoot().listAnimations()[0]
  const chans = a.listChannels()
  const whole = Math.max(...chans.map((c) => c.getSampler().getInput().getMax([])[0]))
  const [from, to] = [row.from ?? 0, row.to ?? whole]
  const long = to - from
  const n = Math.max(4, Math.round(long * (row.rate ?? 12)))
  const keys = row.loop ? n : n + 1
  const data = new Float64Array(keys * PER)
  const roots = doc.getRoot().listScenes()[0].listChildren()
  let before = null
  for (let f = 0; f < keys; f++) {
    const t = from + (long * f) / n
    const moved = new Map()
    for (const c of chans) {
      const name = c.getTargetNode().getName()
      if (!moved.has(name)) moved.set(name, {})
      moved.get(name)[c.getTargetPath()] = lerpTrack(c, t)
    }
    const m = poseOf(roots, moved)
    const g = new Map()
    for (const [ours, theirs] of TRUNK) g.set(ours, turn(m.get(theirs)).multiply(R(theirs).invert()))
    for (const [b] of LIMBS) g.set(b, turn(m.get(b)).multiply(R(b).invert()).multiply(lie.get(b)))
    const over = (b, up) => g.get(up).clone().invert().multiply(g.get(b)).normalize()
    const q = [g.get('hips'), over('spine', 'hips'), over('chest', 'spine'), over('neck', 'chest'), over('head', 'neck')]
    for (const s of ['l', 'r']) q.push(over(`upperarm_${s}`, 'chest'), over(`lowerarm_${s}`, `upperarm_${s}`), over(`hand_${s}`, `lowerarm_${s}`))
    let o = f * PER
    q.forEach((v, i) => {
      // (each turn on the same side as the one before it, so the way between them is short)
      if (before && before[i].dot(v) < 0) v.set(-v.x, -v.y, -v.z, -v.w)
      v.toArray(data, o)
      o += 4
    })
    before = q
    for (const s of ['l', 'r']) {
      // the fingers' curl: how far the middle one's bones are turned from the hand
      const flat = R(`hand_${s}`).invert().multiply(R(`middle_02_${s}`))
      const now = turn(m.get(`hand_${s}`)).invert().multiply(turn(m.get(`middle_02_${s}`)))
      data[o++] = Math.min(1.7, now.angleTo(flat) * 0.95)
    }
    const hip = P(m, 'pelvis').sub(P(rest, 'pelvis')).multiplyScalar(size)
    hip.toArray(data, o)
    o += 3
    for (const s of ['l', 'r']) {
      const k = s === 'l' ? 1 : -1
      const F = turn(m.get(`foot_${s}`)).multiply(R(`foot_${s}`).invert())
      const fw = new Vector3(0, 0, 1).applyQuaternion(F)
      const top = new Vector3(0, 1, 0).applyQuaternion(F)
      // (a foot that points up or down has its yaw from its other side)
      const flat = Math.hypot(fw.x, fw.z) > 0.35
      const yaw = flat ? Math.atan2(fw.x, fw.z) : Math.atan2(-Math.sign(fw.y) * top.x, -Math.sign(fw.y) * top.z)
      const p = Math.atan2(-fw.y, flat ? Math.sign(top.y || 1) * Math.hypot(fw.x, fw.z) : fw.x * Math.sin(yaw) + fw.z * Math.cos(yaw))
      const piv = p > 0 ? toe : -heel
      const up = ankle * Math.cos(p) + piv * Math.sin(p)
      const go = piv + ankle * Math.sin(p) - piv * Math.cos(p)
      const A = P(m, `foot_${s}`)
      const [H, K] = [P(m, `thigh_${s}`), P(m, `calf_${s}`)]
      // the knee's way out from where the toes look
      const line = A.clone().sub(H).normalize()
      const pole = K.clone().sub(H)
      pole.addScaledVector(line, -pole.dot(line))
      const kn = pole.length() > 0.03 ? Math.atan2(Math.sin(Math.atan2(pole.x, pole.z) - yaw), Math.cos(Math.atan2(pole.x, pole.z) - yaw)) * k : 0
      data[o++] = (A.x - Math.sin(yaw) * go) * size
      data[o++] = (A.z - Math.cos(yaw) * go) * size
      data[o++] = Math.max(0, (A.y - up) * size)
      data[o++] = p
      data[o++] = yaw
      data[o++] = Math.max(-1.3, Math.min(1.3, kn))
      data[o++] = 0
    }
  }
  // which feet stand: low, and hardly moving over the floor
  const pace = long / n
  for (let f = 0; f < keys; f++)
    for (let s = 0; s < 2; s++) {
      const i = f * PER + 49 + s * 7
      const j = (row.loop ? (f + 1) % keys : Math.min(keys - 1, f + 1)) * PER + 49 + s * 7
      const fast = Math.hypot(data[j] - data[i], data[j + 1] - data[i + 1]) / pace
      data[i + 6] = data[i + 2] < (row.low ?? 0.035) && fast < (row.belt ? 1e9 : 0.22) ? 1 : 0
    }
  clips.push({ id: row.id, long, keys, loop: !!row.loop, data })
  console.log(row.id, long.toFixed(2), 's', keys, 'keys', (keys * PER * 2) / 1024, 'KB', 'hips', data.slice(46, 49).map((v) => +v.toFixed(3)).join(' '), 'feet', [0, 1].map((s) => Array.from(data.slice(49 + s * 7, 56 + s * 7), (v) => v.toFixed(2)).join(' ')).join(' | ')) // prettier-ignore
}
// one file: a line of text that says what is where, then every number in 16 bits (1/8192: turns to ±4, places to ±4 m)
const head = Buffer.from(JSON.stringify(clips.map(({ id, long, keys, loop }) => ({ id, long: +long.toFixed(4), keys, loop }))))
const pad = Buffer.alloc((4 - ((4 + head.length) % 4)) % 4, 32)
const first = Buffer.alloc(4)
first.writeUInt32LE(head.length + pad.length)
const body = clips.map((c) => Buffer.from(Int16Array.from(c.data, (v) => Math.max(-32767, Math.min(32767, Math.round(v * 8192)))).buffer))
writeFileSync(out, Buffer.concat([first, head, pad, ...body]))
console.log(clips.length, 'clips', body.reduce((s, b) => s + b.length, 0) / 1024, 'KB')
