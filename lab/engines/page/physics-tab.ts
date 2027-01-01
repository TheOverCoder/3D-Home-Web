import * as THREE from 'three'
import type { Person, Store } from '../../people/engine/assemble'
import type { Law } from '../../physics/laws.mjs'
import { SCENES } from '../../physics/scenes/all'
import type { Bench } from '../../physics/scenes/bench'
import type { Part } from '../../physics/scenes/body'
import { played, type Claim } from '../../physics/scenes/shape'
import { acting, LAWS, switchedOff, switchOff, without, type LawId } from '../../physics/switch'
import type { Tagged } from '../../physics/tags.mjs'
import { setSculptWet } from '../../../src/lib/sculpt/material'
import { Board } from './board'
import { act, choice, toggle, type Item } from './field'
import { CODE, link, rows, say } from './laws'
import { castOf, dressed, Showing, type AnyScene } from './showing'
import type { Things } from './things'
import { $, chip, el, keep, kept, still } from './ui'

// The laws tried: a scene in which a few of them act together, with a switch to each. What is switched off is off in one of
// two showings of the same scene, side by side, and what each scene claims is measured in both. Which laws act in a scene,
// where each stands in the code and which scenes prove it are all found by themselves: nothing is listed here.

const NONE: ReadonlySet<LawId> = new Set()
const WHO = [
  ['slim', 'רזה'],
  ['heavy', 'כבדה'],
] as const
const KINDS = { nature: 'חוק טבע', body: 'חוק של גוף חי', reckoning: 'כלל חישוב' } as const
let atoms: Tagged[] = []
/** what comes of the laws (laws.json), for whoever is made of them */
let able: Law[] = []
let asked: Promise<void> | null = null
const load = () =>
  (asked ??= fetch('physics.json')
    .then((r) => (r.ok ? (r.json() as Promise<Tagged[]>) : Promise.reject(new Error(`physics.json ${r.status}`))))
    .then(async (l) => {
      atoms = l
      able = await rows().catch(() => [])
    })
    .catch((x: unknown) => {
      asked = null
      throw x
    }))
const of = (id: LawId) => atoms.find((l) => l.id === id)
export const lawName = (id: LawId) => of(id)?.name ?? id
const names = (ids: Iterable<LawId>) => [...ids].map(lawName).join(', ')
void load().catch(() => {})

/** [a scene, the laws that some claim of it cannot do without], asked of the scenes themselves, once */
let proofs: Map<string, Set<LawId>> | null = null
const provedIn = () =>
  (proofs ??= new Map(
    SCENES.map((s) => [
      s.id,
      new Set(
        s
          .make()
          .claims()
          .flatMap((c) => c.needs),
      ),
    ]),
  ))

type Tried = { off: LawId; lost: string[] }
export class Physics {
  private scene: AnyScene = SCENES.find((s) => s.id === kept('physics:scene')) ?? SCENES[0]
  /** what is off in the second showing */
  private off = new Set<LawId>()
  /** the laws that were asked for while this scene went on */
  private acts = new Set<LawId>()
  private shows: Showing[] = []
  /** what was measured when it last came to its end: with all the laws, and without */
  private got: (Claim[] | null)[] = [null, null]
  private tried: Tried[] = []
  private trying = 0
  private everywhere = false
  private readonly people = new Map<string, Person>()
  private turn = 0
  private s: Things | null = null
  /** a law that is asked for from another tab */
  private wants: LawId | null = null
  private readonly says = el('p', { className: 'note' })
  private readonly claims = el('div')
  private readonly found = el('div')
  private readonly more = el('p', { className: 'note', textContent: 'פועלים כאן גם, אבל הניסוי הזה לא עומד עליהם:' })
  private readonly list = el('div', { className: 'atoms' })
  private readonly tags = [el('span', { className: 'half', textContent: 'כל החוקים' }), el('span', { className: 'half less' })]
  readonly board = new Board({ tab: 'physics', items: () => this.fields() })

  constructor(
    private readonly store: () => Promise<Store>,
    private readonly busy: (on: boolean) => void,
  ) {
    $('laws-off').onclick = () => this.all(false)
  }
  private fields(): Item[] {
    const first = provedIn().get(this.scene.id)!
    const of = (proved: boolean) => LAWS.filter((l) => this.acts.has(l) && first.has(l) === proved).map((l) => choice(lawName(l), this.off.has(l) ? 'off' : 'on', [['on', 'פועל'], ['off', 'כבוי']], (v) => this.turnOf(l, v === 'off'), { id: `law ${l}` })) // prettier-ignore
    return [
      choice('ניסוי', this.scene.id, SCENES.map((s) => ({ id: s.id, label: s.name, more: s.says })), (id) => this.show(id), { id: 'scene' }), // prettier-ignore
      this.says,
      // (cloth is another thing on another build)
      ...('cast' in this.scene && this.scene.cast.some((p) => p.cut) ? [choice('גוף', this.scene.cast[0].body, WHO, (b) => this.build(b as Part['body']), { id: 'body' })] : []),
      ...of(true),
      this.claims,
      act('מהתחלה', () => void this.begin()),
      act('להדליק הכול', () => this.only([]), { off: !this.off.size }),
      act(this.trying ? 'בודק…' : 'לכבות כל חוק בתורו', () => void this.each(), { main: true, off: !!this.trying }),
      this.found,
      ...(of(false).length ? [this.more, ...of(false)] : []),
      toggle('לכבות גם בכל שאר המנועים', this.everywhere, (v) => this.all(v), { id: 'everywhere', why: 'מה שכבוי כאן כבוי גם בהתנהגות, בעולם החי, במקום ובדמויות, עד שמדליקים או טוענים את הדף מחדש. עובי ענפים משתנה רק בעץ שנבנה מחדש.' }), // prettier-ignore
      this.list,
    ]
  }
  // ── coming and going ──
  /** `law`: to a scene that proves it, with it switched off */
  enter(s: Things, law?: string) {
    this.s = s
    $('e-things').classList.add('two')
    $('panel2').replaceChildren(this.board.root)
    $('stage2').append(...this.tags)
    if (law) this.wants = LAWS.find((l) => l === law) ?? null
    const ready = () => {
      if (!this.s) return
      const w = this.wants
      this.wants = null
      if (w) this.to(w)
      else void this.begin()
      this.laws()
    }
    load().then(ready, () => {
      this.list.replaceChildren(el('p', { className: 'note', textContent: 'השמות של החוקים לא נטענו. הניסויים עובדים גם בלעדיהם.' }))
      void this.begin()
    })
  }
  leave() {
    this.turn++
    this.trying = 0
    this.drop()
    setSculptWet(0)
    this.s = null
    for (const t of this.tags) t.remove()
    $('e-things').classList.remove('two')
  }
  /** To a scene that proves this law, without it. */
  to(law: LawId) {
    const s = SCENES.find((q) => provedIn().get(q.id)!.has(law))
    if (!s) return
    if (s.id !== this.scene.id) this.change(s)
    this.only([law])
  }
  private change(s: AnyScene) {
    this.scene = s
    this.acts = new Set()
    this.tried = []
    this.trying = 0
    keep('physics:scene', s.id)
  }
  private show(id: string) {
    const s = SCENES.find((q) => q.id === id)
    if (!s || id === this.scene.id) return
    this.change(s)
    this.only([])
  }
  /** The same scene on another build. */
  private build(b: Part['body']) {
    if ('on' in this.scene) this.change(this.scene.on(b))
    void this.begin()
  }
  // ── the switches ──
  private turnOf(l: LawId, off: boolean) {
    const now = new Set(this.off)
    if (off) now.add(l)
    else now.delete(l)
    this.only(now)
  }
  private only(off: Iterable<LawId>) {
    this.off = new Set(off)
    this.spread()
    void this.begin()
  }
  /** In all the engines too, or in this tab alone. */
  private all(on: boolean) {
    this.everywhere = on
    this.spread()
    this.board.show()
  }
  private spread() {
    switchOff(this.everywhere ? this.off : NONE)
    const off = switchedOff()
    const b = $('laws-off')
    b.hidden = !off.size
    b.textContent = `כבוי בכל המנועים: ${names(off)}. לחיצה מדליקה`
  }
  // ── the picture ──
  private drop() {
    for (const s of this.shows) s.drop()
    this.shows = []
  }
  private async begin() {
    const n = ++this.turn
    const { scene, off, s } = this
    this.got = [null, null]
    this.says.textContent = scene.says
    this.paint()
    if (!s) return
    const cast = castOf(scene)
    const sides = off.size ? [NONE, off] : [NONE]
    const who: Person[][] = []
    if (cast.length) {
      const store = await this.store()
      for (const [side] of sides.entries())
        for (const [k, p] of cast.entries()) {
          const key = `${p.body} ${p.says} ${side} ${k}`
          if (!this.people.has(key)) {
            this.busy(true)
            this.people.set(key, await dressed(store, p))
          }
          if (n !== this.turn) return this.busy(false)
          ;(who[side] ??= []).push(this.people.get(key)!)
        }
      this.busy(false)
    }
    this.drop()
    const seen = new Set<LawId>()
    this.shows = sides.map((o, side) => {
      let q!: Showing
      acting(seen, () => (q = new Showing(scene, o, who[side] ?? [])))
      s.scene.add(q.root)
      return q
    })
    for (const l of seen) this.acts.add(l)
    this.frame()
    this.paint()
  }
  /** All of it in the picture; two of them one beside the other, and what is wide one over the other. */
  private frame() {
    const s = this.s!
    const two = this.shows.length > 1
    const { at, size, over, side } = view(this.scene, this.shows[0])
    s.halves = two ? { over, half: (k) => this.half(k) } : null
    s.scene.getObjectByName('floor')!.visible = 'cast' in this.scene || !('world' in this.shows[0].run)
    // (who sits is seen from above, where the hand and the cloth lie)
    s.framed = () => s.look(at, size, side, ['skirt', 'hand'].includes(this.scene.id) ? 0.42 : 0.16)
    s.framed()
    s.step = (_, dt) => this.step(dt)
    this.tags[0].hidden = !two
    this.tags[1].hidden = !two
    this.tags[1].textContent = `בלי: ${names(this.off)}`
    this.tags[1].classList.toggle('under', over)
    this.tags[1].classList.toggle('beside', !over)
  }
  private half(k: number) {
    for (const [j, q] of this.shows.entries()) q.root.visible = j === k
    setSculptWet(this.shows[k]?.wet ?? 0)
  }
  /** how long the reckoning of one of them takes, a picture: on this very device */
  private cost = 0
  private step(dt: number) {
    const [a] = this.shows
    if (!a) return
    const { secs } = this.scene
    const n = this.acts.size
    if (a.t < secs) {
      acting(this.acts, () => {
        const t0 = performance.now()
        for (const q of this.shows) q.step(Math.min(dt, 1 / 20))
        const ms = (performance.now() - t0) / this.shows.length
        this.cost += (ms - this.cost) * (this.cost ? 0.03 : 1)
      })
      if (a.t >= secs) {
        this.got = [0, 1].map((k) => this.shows[k] && without(this.shows[k].off, () => this.shows[k].run.claims()))
        this.measured()
      }
    } else {
      a.t += dt
      // (and again, a moment after its end; who asked for less motion begins it by a press)
      if (a.t > secs + 1.6 && !still()) this.again()
    }
    if (this.shows.length < 2) setSculptWet(a.wet)
    if (this.acts.size !== n) this.paint()
  }
  /** The same once more, on the same people. */
  private again() {
    const { shows } = this
    this.shows = shows.map((q) => {
      q.drop()
      const to = new Showing(q.scene, q.off, q.cast)
      this.s!.scene.add(to.root)
      return to
    })
  }
  // ── what was measured ──
  private measured() {
    const [all, less] = this.got
    const cell = (c?: Claim) => el('td', { className: c && !c.ok ? 'no' : '' }, ...(c ? [el('b', { textContent: c.ok ? '✓ ' : '✕ ' }), c.got] : ['…']))
    const say = all ?? provedClaims(this.scene)
    this.claims.replaceChildren(
      ...(all ? [el('p', { className: 'note', textContent: `החישוב לוקח כאן ${this.cost.toFixed(2)} אלפיות שנייה לתמונה. לתמונה חלקה יש 16.` })] : []),
      el(
        'table',
        { className: 'claims' },
        el('tr', {}, el('th', { textContent: 'מה צריך לקרות' }), el('th', { textContent: 'כל החוקים' }), ...(this.off.size ? [el('th', { textContent: 'בלי מה שכבוי' })] : [])),
        ...say.map((c, k) => el('tr', {}, el('td', { textContent: c.says }), cell(all?.[k]), ...(this.off.size ? [cell(less?.[k])] : []))),
      ),
    )
  }
  /** Each law that acts here off by itself, and what is lost without it: reckoned with no picture. */
  private async each() {
    const n = (this.trying = Math.random())
    const { scene } = this
    this.tried = []
    this.paint()
    for (const off of LAWS.filter((l) => this.acts.has(l))) {
      await new Promise((ok) => setTimeout(ok))
      if (this.trying !== n) return
      const lost = without(new Set([off]), () => played(scene)).filter((c) => !c.ok)
      this.tried.push({ off, lost: lost.map((c) => `${c.says} (${c.got})`) })
      this.results()
    }
    this.trying = 0
    this.paint()
  }
  private results() {
    this.found.replaceChildren(
      ...(this.tried.length
        ? [
            el(
              'ul',
              { className: 'tried' },
              ...this.tried.map(({ off, lost }) =>
                el(
                  'li',
                  { className: lost.length ? '' : 'same' },
                  el('b', { textContent: `בלי ${lawName(off)}: ` }),
                  lost.length ? `✕ ${lost.join(' · ✕ ')}` : 'הכול עדיין קורה. בניסוי הזה הוא לא מכריע.',
                ),
              ),
            ),
          ]
        : []),
    )
  }
  private paint() {
    this.measured()
    this.results()
    if (this.s) this.board.show()
  }
  // ── every law there is ──
  private laws() {
    this.list.replaceChildren(
      el('h2', { textContent: `כל החוקים (${atoms.length})` }),
      el('p', { className: 'note', textContent: 'איפה כל חוק פועל נמצא בקוד לבד. לחיצה פותחת את הנוסחה, את המקומות ואת הניסויים שמוכיחים אותו.' }),
      ...atoms.map((l) => this.card(l)),
    )
  }
  private card(l: Tagged) {
    const d = el('details', { className: 'law', id: `atom-${l.id}` })
    const from = able.filter((q) => q.made?.includes(l.id))
    d.append(
      el(
        'summary',
        {},
        el('span', { className: 'name' }, el('b', { textContent: l.name }), el('small', { textContent: l.idle ? 'כתוב ולא מופעל' : KINDS[l.kind] })),
        el('span', { textContent: l.says }),
      ),
    )
    d.ontoggle = () =>
      d.open &&
      d.children.length === 1 &&
      d.append(
        ...(l.idle ? [el('p', { className: 'idle', textContent: l.idle })] : []),
        ...say('הנוסחה', l.formula),
        el('p', { dir: 'ltr' }, el('code', { textContent: l.math })),
        ...say('בלעדיו', l.without),
        ...say('איזו יכולת יוצאת ממנו', from.map((q) => q.name).join(' · ')),
        el('p', {}, el('b', { textContent: 'איפה הוא פועל עכשיו: ' }), ...l.acts.flatMap((a, k) => [k ? ' · ' : '', link(`${CODE}${a.file}#L${a.line}`, a.name)])),
        el('p', {}, link(`${CODE}lab/physics/laws/${l.id}/README.md`, 'המסמך שלו')),
        el('div', { className: 'pills' }, ...SCENES.filter((s) => provedIn().get(s.id)!.has(l.id)).map((s) => chip(`לנסות: ${s.name}`, false, () => this.try(s, l.id)))),
      )
    return d
  }
  private try(s: AnyScene, l: LawId) {
    if (s.id !== this.scene.id) this.change(s)
    this.only([l])
    scrollTo({ top: 0 })
  }
  /** what the "i" tells here, and whoever looks that all is well */
  now = () => ({ scene: this.scene.id, off: [...this.off], acts: [...this.acts], got: this.got, tried: this.tried, t: this.shows[0]?.t ?? 0, showings: this.shows.length, laws: atoms })
}
const provedClaims = (s: AnyScene): Claim[] => {
  let l = claimed.get(s.id)
  if (!l) claimed.set(s.id, (l = s.make().claims()))
  return l
}
const claimed = new Map<string, Claim[]>()
const [BOX, MAT] = [new THREE.Box3(), new THREE.Matrix4()]
/** From where a scene is seen, and how much of it. */
function view(s: AnyScene, q: Showing): { at: THREE.Vector3; size: THREE.Vector3; over: boolean; side: number } {
  if ('world' in q.run && !('cast' in s)) {
    // (all that it goes through with its laws on: played once, unseen)
    const one = s.make() as Bench
    let [l, r, d, u] = [9, -9, 9, -9]
    for (let t = 0; t < s.secs; t += 1 / 30) {
      for (const b of one.world.bodies) {
        if (b.broken || b.at.y < -1) continue
        // (how far it goes to each side, however it is turned)
        BOX.set(new THREE.Vector3(), b.size).applyMatrix4(MAT.makeRotationFromQuaternion(b.q)).translate(b.at)
        ;[l, r, d, u] = [Math.min(l, BOX.min.x), Math.max(r, BOX.max.x), Math.min(d, BOX.min.y), Math.max(u, BOX.max.y)]
      }
      without(NONE, () => one.step(1 / 30))
    }
    const [w, h] = [r - l, u - d]
    return { at: new THREE.Vector3((l + r) / 2, (u + d) / 2, 0), size: new THREE.Vector3(w, h, 1.2), over: w > h * 0.9, side: 0.1 }
  }
  const seen: Record<string, [V: [number, number, number], size: [number, number, number], over: boolean, side: number]> = {
    skirt: [[0.14, 0.6, 0.06], [0.46, 1, 0.46], false, 0.75],
    hand: [[0.16, 0.6, 0.04], [0.36, 0.6, 0.36], false, 0.8],
    hair: [[0.26, 1.36, 0], [0.62, 0.66, 0.3], false, 0.25],
    walk: [[0, 0.85, 0], [1.3, 1.8, 0.5], false, 0.9],
    load: [[0, 0.85, 0], [1.3, 1.8, 0.5], false, 0.9],
    hold: [[0, 0.62, 0], [1.15, 1.25, 0.3], false, 0.45],
    person: [[0, 0.95, 0], [1.1, 2.1, 0.6], false, 0.5],
    rain: [[0, 0.5, 0], [2.6, 1.6, 2.6], false, 0.3],
  } // prettier-ignore
  const v = seen[s.of ?? s.id]
  if (v) return { at: new THREE.Vector3(...v[0]), size: new THREE.Vector3(...v[1]), over: v[2], side: v[3] }
  const all = new THREE.Box3().setFromObject(q.root)
  return { at: all.getCenter(new THREE.Vector3()), size: all.getSize(new THREE.Vector3()), over: false, side: 0.6 }
}
