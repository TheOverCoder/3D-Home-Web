import * as THREE from 'three'
import type { Person, Store } from '../../people/engine/assemble'
import type { Law } from '../../physics/laws.mjs'
import { SCENES } from '../../physics/scenes/all'
import type { Bench } from '../../physics/scenes/bench'
import type { Part } from '../../physics/scenes/body'
import { played, type Claim } from '../../physics/scenes/shape'
import { acting, LAWS, lawsNow, setLaws, under, without, type LawId, type Much } from '../../physics/switch'
import type { Tagged } from '../../physics/tags.mjs'
import { setSculptWet } from '../../../src/lib/sculpt/material'
import { Board } from './board'
import { act, choice, range, toggle, type Item } from './field'
import { Link, OF, Ref, Sum, type Entry, type Subject } from './info'
import { CODE, rows } from './laws'
import { resets } from './reset'
import { spare } from './quiet'
import { formula } from './sticker'
import { castOf, dressed, Showing, type AnyScene } from './showing'
import type { Things } from './things'
import { $, el, keep, kept, still } from './ui'

// The laws tried: a scene in which a few of them act together, each put out or lit by a press, and made weaker or stronger by a
// slide where its engine asks how strong it is. Once any is not as in nature the scene is shown twice, side by side, and what
// it claims is measured in both. Which laws act in a scene, where each stands in the code and which scenes prove it are all
// found by themselves: nothing is listed here. What explains is not on the page: the "i" tells it, of what a hand was on last.

const ALL: Much = new Map()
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
/** how the laws are other than in nature, in words */
const told = (m: Much) => [...m].map(([l, v]) => (v ? `${lawName(l)} ×${v}` : `בלי ${lawName(l)}`)).join(', ')
/** the first of each family: the same laws in other conditions stand under it */
const FAMILIES = SCENES.filter((s) => (s.of ?? s.id) === s.id)
const familyOf = (s: AnyScene) => SCENES.filter((q) => (q.of ?? q.id) === (s.of ?? s.id))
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
/** `law gravity`: a press or a slide of that law */
const lawIn = (id: string) => LAWS.find((l) => id === `law ${l}`)
export class Physics {
  private scene: AnyScene = SCENES.find((s) => s.id === kept('physics:scene')) ?? SCENES[0]
  /** how the laws are in the second showing, where it is not as in nature */
  private much: Much = ALL
  /** those that are asked how strong they are, here */
  private readonly strong = new Set<LawId>()
  /** the laws that were asked for while this scene went on */
  private acts = new Set<LawId>()
  private shows: Showing[] = []
  /** what was measured when it last came to its end: with all the laws, and without */
  private got: (Claim[] | null)[] = [null, null]
  private tried: Tried[] = []
  private trying = 0
  private everywhere = false
  private readonly people = new Map<string, Promise<Person>>()
  private turn = 0
  private s: Things | null = null
  /** a law that is asked for from another tab */
  private wants: LawId | null = null
  private readonly claims = el('div')
  private readonly found = el('div')
  private readonly hint = el('p', { className: 'note', textContent: 'חוקים: לחיצה מכבה ומדליקה, גרירה מחלישה ומחזקת.' })
  /** the formula of the law that was pressed or moved last, drawn */
  private readonly sum = el('div', { className: 'sum-here' })
  private last: LawId | null = null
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
    const { scene, much } = this
    // (those it stands on, and then those that only act in it)
    const here = LAWS.filter((l) => this.acts.has(l)).sort((a, b) => Number(first.has(b)) - Number(first.has(a)))
    const strong = here.filter((l) => this.strong.has(l))
    const kinds = familyOf(scene)
    const last = this.last && here.includes(this.last) ? this.last : here[0]
    this.sum.replaceChildren(...(last ? [el('small', { textContent: lawName(last) }), formula(last) ?? ''] : []))
    return [
      choice('ניסוי', scene.of ?? scene.id, FAMILIES.map((s) => ({ id: s.id, label: s.name, count: familyOf(s).length })), (id) => this.show(id), { id: 'scene' }), // prettier-ignore
      // (flesh and cloth are another thing on another build)
      ...('cast' in scene && scene.cast.length === 1 ? [choice('גוף', scene.cast[0].body, WHO, (b) => this.build(b as Part['body']), { id: 'body' })] : []),
      ...(kinds.length > 1 ? [choice('באילו תנאים', scene.id, kinds.map((s) => [s.id, s.kind ?? s.name] as const), (id) => this.show(id), { id: 'kind', prefers: 'buttons' })] : []), // prettier-ignore
      this.hint,
      this.sum,
      ...strong.map((l) => range(lawName(l), much.get(l) ?? 1, [0, of(l)?.most ?? 2], (v) => (v ? `×${v}` : 'כבוי'), (v, live) => !live && this.set(l, v), { id: `law ${l}`, step: 0.25, small: true, press: () => this.turnOf(l) })), // prettier-ignore
      ...here.filter((l) => !strong.includes(l)).map((l) => toggle(lawName(l), much.get(l) !== 0, () => this.turnOf(l), { id: `law ${l}`, small: true })), // prettier-ignore
      act('מהתחלה', () => void this.begin()),
      act(this.trying ? 'בודק…' : 'מה קורה בלי כל חוק', () => void this.each(), { main: true, off: !!this.trying }),
      this.claims,
      this.found,
      toggle('גם בכל שאר המנועים', this.everywhere, (v) => this.all(v), { id: 'everywhere', why: 'מה שכבוי או חזק יותר כאן הוא כך גם בהתנהגות, בעולם החי, במקום ובדמויות, עד שמחזירים או טוענים את הדף מחדש. עובי ענפים משתנה רק בעץ שנבנה מחדש.' }), // prettier-ignore
      resets('כל החוקים כמו בטבע', () => this.only([]), !much.size),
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
    }
    // (with no names the laws are told by their ids, and all the scenes work)
    load().then(ready, () => void this.begin())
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
    this.only([[law, 0]])
  }
  private change(s: AnyScene) {
    // (the same under other laws or on another build is seen from where a hand left the camera)
    if ((s.of ?? s.id) !== (this.scene.of ?? this.scene.id)) this.s?.held.forget()
    this.scene = s
    this.acts = new Set()
    this.strong.clear()
    this.tried = []
    this.trying = 0
    keep('physics:scene', s.id)
  }
  private show(id: string) {
    const s = SCENES.find((q) => q.id === id)
    if (!s || id === this.scene.id) return
    // (to the same in other conditions the laws go along: it is them that are looked at)
    const same = (s.of ?? s.id) === (this.scene.of ?? this.scene.id)
    this.change(s)
    this.only(same ? this.much : [])
  }
  /** The same scene on another build. */
  private build(b: Part['body']) {
    if ('on' in this.scene) this.change(this.scene.on(b))
    void this.begin()
  }
  // ── the switches ──
  /** A press: out, or as in nature again. */
  private turnOf(l: LawId) {
    this.set(l, this.much.get(l) === 0 ? 1 : 0)
  }
  private set(l: LawId, v: number) {
    this.last = l
    this.only([...this.much].filter(([q]) => q !== l).concat([[l, v]]))
  }
  private only(to: Iterable<readonly [LawId, number]>) {
    this.much = new Map([...to].filter(([, v]) => v !== 1))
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
    setLaws(this.everywhere ? this.much : ALL)
    const now = lawsNow()
    const b = $('laws-off')
    b.hidden = !now.size
    b.textContent = `בכל המנועים: ${told(now)}. לחיצה מחזירה`
  }
  // ── the picture ──
  private drop() {
    for (const s of this.shows) s.drop()
    this.shows = []
  }
  private async begin() {
    const n = ++this.turn
    const { scene, much, s } = this
    this.got = [null, null]
    this.paint()
    if (!s) return
    const cast = castOf(scene)
    const sides = much.size ? [ALL, much] : [ALL]
    const who: Person[][] = []
    if (cast.length) {
      // (most are made by now: it is said only of who is not)
      const late = setTimeout(() => this.busy(true), 150)
      try {
        for (const [side] of sides.entries()) who.push(await Promise.all(cast.map((p, k) => this.one(s, p, side, k))))
      } finally {
        clearTimeout(late)
        if (n === this.turn) this.busy(false)
      }
      if (n !== this.turn) return
    }
    this.drop()
    const seen = new Set<LawId>()
    this.shows = sides.map((o, side) => {
      let q!: Showing
      acting(seen, () => (q = new Showing(scene, o, who[side] ?? [])), this.strong)
      s.scene.add(q.root)
      return q
    })
    for (const l of seen) this.acts.add(l)
    this.frame()
    this.paint()
    void this.ahead(s, n)
  }
  /** Someone of a scene, for one of its two showings: made once, and drawn only when the screen's card knows how. */
  private one(s: Things, p: Part, side: number, k: number): Promise<Person> {
    const key = `${p.body} ${p.says} ${side} ${k}`
    let q = this.people.get(key)
    if (!q) {
      q = this.store().then(async (store) => {
        const made = await dressed(store, p)
        // (the first of them waits for the card here, while what is on the stage goes on; the rest are of the same material)
        await s.ready(made.root)
        return made
      })
      q.catch(() => this.people.delete(key))
      this.people.set(key, q)
    }
    return q
  }
  /** Whoever the other scenes will ask for, made while nobody waits: first the second one of this scene, for a law that is put out. */
  private async ahead(s: Things, n: number) {
    const of = (q: AnyScene, side: number) => castOf(q).map((p, k) => [p, side, k] as const)
    for (const [p, side, k] of [...of(this.scene, 1), ...SCENES.flatMap((q) => of(q, 0))]) {
      if (this.people.has(`${p.body} ${p.says} ${side} ${k}`)) continue
      if (!(await spare(() => n === this.turn))) return
      await this.one(s, p, side, k).catch(() => {})
    }
  }
  /** All of it in the picture; two of them one beside the other, and what is wide one over the other. */
  private frame() {
    const s = this.s!
    const two = this.shows.length > 1
    const { at, size, over, side } = view(this.scene, this.shows[0])
    s.halves = two ? { over, half: (k) => this.half(k) } : null
    s.scene.getObjectByName('floor')!.visible = 'cast' in this.scene || !('world' in this.shows[0].run)
    // (who sits is seen from above, where the hand and the cloth lie)
    s.framed = () => s.look(at, size, side, ['skirt', 'hand'].includes(this.scene.of ?? this.scene.id) ? 0.85 : 0.16)
    s.framed()
    s.step = (_, dt) => this.step(dt)
    this.tags[0].hidden = !two
    this.tags[1].hidden = !two
    this.tags[1].textContent = told(this.much)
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
    // (one that is on its way out tells nothing of the next)
    if (!a || a.scene !== this.scene) return
    const { secs } = this.scene
    const n = this.acts.size
    if (a.t < secs) {
      acting(
        this.acts,
        () => {
          const t0 = performance.now()
          for (const q of this.shows) q.step(Math.min(dt, 1 / 20))
          const ms = (performance.now() - t0) / this.shows.length
          this.cost += (ms - this.cost) * (this.cost ? 0.03 : 1)
        },
        this.strong,
      )
      if (a.t >= secs) {
        this.got = [0, 1].map((k) => this.shows[k] && under(this.shows[k].laws, () => this.shows[k].run.claims()))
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
      const to = new Showing(q.scene, q.laws, q.cast)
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
      el(
        'table',
        { className: 'claims' },
        el('tr', {}, el('th', { textContent: 'מה צריך לקרות' }), el('th', { textContent: 'כל החוקים' }), ...(this.much.size ? [el('th', { textContent: 'אחרי השינוי' })] : [])),
        ...say.map((c, k) => el('tr', {}, el('td', { textContent: c.says }), cell(all?.[k]), ...(this.much.size ? [cell(less?.[k])] : []))),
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
    const [lost, same] = [this.tried.filter((q) => q.lost.length), this.tried.filter((q) => !q.lost.length)]
    const line = (className: string, name: string, text: string) => el('li', { className }, el('b', { textContent: name }), text)
    this.found.replaceChildren(
      ...(this.tried.length
        ? [
            el(
              'ul',
              { className: 'tried' },
              ...lost.map((q) => line('', `בלי ${lawName(q.off)}: `, `✕ ${q.lost.join(' · ✕ ')}`)),
              ...(same.length ? [line('same', 'לא משנים כאן: ', same.map((q) => lawName(q.off)).join(', '))] : []),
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
  // ── what the "i" tells ──
  /** A law as its page in the "i": all that its folder says of it, where it acts, and what proves it. */
  private about(l: Tagged) {
    return {
      'מה הוא עושה': l.says,
      סוג: KINDS[l.kind],
      ...(l.idle && { 'כתוב ולא מופעל': l.idle }),
      הנוסחה: l.formula,
      במתמטיקה: new Sum(l.id, l.math),
      'המקור של הנוסחה': l.source ? new Link(l.source.name, l.source.link) : 'כלל שלנו, לא מספר לימוד',
      ...(l.source?.note && { 'מה בה שלנו': l.source.note }),
      בלעדיו: l.without,
      ...(l.strong && { 'אפשר לחזק עד': l.most === 1 ? 'רק להחליש' : `פי ${l.most ?? 2}` }),
      'איזו יכולת יוצאת ממנו': able.filter((q) => q.made?.includes(l.id)).map((q) => q.name),
      'מוכח בניסויים': provers(l.id).map((s) => s.name),
      'איפה הוא פועל בקוד': Object.fromEntries(l.acts.map((a) => [a.name, new Link(`שורה ${a.line}`, `${CODE}${a.file}#L${a.line}`)])),
      'המסמך שלו': new Link('לפתוח', `${CODE}lab/physics/laws/${l.id}/README.md`),
    }
  }
  /** Every law, as a row that may be looked for and opened. */
  entries = (): Entry[] => atoms.map((l) => ({ kind: OF.law, id: l.id, label: l.name, row: this.about(l) }))
  /** From a law's page: to each experiment that proves it, without it. */
  tries = (id: string) =>
    provers(id as LawId).map((s) => ({
      text: `לנסות בלעדיו: ${s.name}`,
      go: () => {
        if (s.id !== this.scene.id) this.change(s)
        this.only([[id as LawId, 0]])
        scrollTo({ top: 0 })
      },
    }))
  /** What is on the screen: the law that a hand was on last, this experiment, and all the laws. */
  subjects(touched: { id: string } | null): Subject[] {
    const { scene } = this
    const on = touched && of(lawIn(touched.id) ?? ('' as LawId))
    const law = (l: LawId) => new Ref(OF.law, l, lawName(l))
    const first = provedIn().get(scene.id)!
    const says = (c: Claim[] | null) => c && Object.fromEntries(c.map((q) => [q.says, `${q.ok ? '✓' : '✕'} ${q.got}`]))
    return [
      ...(on ? [{ title: on.name, id: on.id, body: this.about(on) }] : []),
      {
        title: scene.kind ? `${scene.name}: ${scene.kind}` : scene.name,
        id: scene.id,
        body: {
          'מה רואים': scene.says,
          'עומד על החוקים': [...first].map(law),
          'פועלים כאן גם': [...this.acts].filter((l) => !first.has(l)).map(law),
          ...(this.much.size && { 'מה שינית': told(this.much) }),
          'מה נמדד עם כל החוקים': says(this.got[0]),
          'ואחרי השינוי': says(this.got[1]),
          'זמן החישוב': this.cost ? `${this.cost.toFixed(2)} אלפיות שנייה לתמונה. לתמונה חלקה יש 16.` : undefined,
        },
      },
      { title: `כל החוקים (${atoms.length})`, body: {}, rows: atoms.map((l) => [OF.law, l.id] as const) },
    ]
  }
  /** what the "i" tells here, and whoever looks that all is well */
  now = () => ({ scene: this.scene.id, much: [...this.much], acts: [...this.acts], got: this.got, tried: this.tried, t: this.shows[0]?.t ?? 0, showings: this.shows.length, laws: atoms })
}
const provedClaims = (s: AnyScene): Claim[] => {
  let l = claimed.get(s.id)
  // (things alone are quick to reckon to the end, and some of what they claim tells the number that was due)
  if (!l) claimed.set(s.id, (l = 'cast' in s ? s.make().claims() : under(ALL, () => played(s))))
  return l
}
/** the experiments that prove a law, a family once */
const provers = (l: LawId) => FAMILIES.flatMap((f) => familyOf(f).find((s) => provedIn().get(s.id)!.has(l)) ?? [])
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
      under(ALL, () => one.step(1 / 30))
    }
    const [w, h] = [r - l, u - d]
    return { at: new THREE.Vector3((l + r) / 2, (u + d) / 2, 0), size: new THREE.Vector3(w, h, 1.2), over: w > h * 0.9, side: 0.1 }
  }
  const seen: Record<string, [V: [number, number, number], size: [number, number, number], over: boolean, side: number]> = {
    skirt: [[0.14, 0.6, 0.06], [0.46, 1, 0.46], false, 0.75],
    breeze: [[0.06, 0.6, 0], [1.5, 1.1, 0.4], true, 0.1],
    hand: [[0.16, 0.6, 0.04], [0.36, 0.6, 0.36], false, 0.8],
    hair: [[0.26, 1.36, 0], [0.62, 0.66, 0.3], false, 0.25],
    walk: [[0, 0.85, 0], [1.3, 1.8, 0.5], false, 0.9],
    load: [[0, 0.85, 0], [1.3, 1.8, 0.5], false, 0.9],
    person: [[0.08, 0.92, 0], [0.95, 1.7, 0.4], false, 0.5],
    girth: [[0, 1.03, 0], [0.44, 0.38, 0.34], false, 0.45],
    push: [[0.55, 0.85, 0], [2.7, 1.8, 0.7], true, 0.25],
    rain: [[0, 0.5, 0], [2.6, 1.6, 2.6], false, 0.3],
  } // prettier-ignore
  const v = seen[s.of ?? s.id]
  if (v) return { at: new THREE.Vector3(...v[0]), size: new THREE.Vector3(...v[1]), over: v[2], side: v[3] }
  const all = new THREE.Box3().setFromObject(q.root)
  return { at: all.getCenter(new THREE.Vector3()), size: all.getSize(new THREE.Vector3()), over: false, side: 0.6 }
}
