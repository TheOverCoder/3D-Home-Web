import * as THREE from 'three'
import { creator } from '../../people/creator/app'
import { HOW } from '../../people/creator/stage'
import { stitching, type Person } from '../../people/engine/assemble'
import { Cutter, type Ready } from '../../people/engine/cut'
import { person, type Wish } from '../../people/engine/people'
import { MOODS } from '../../people/engine/recipe'
import { cardsIn } from '../checks/lived'
import motion from '../motion/engine'
import { COUNT, FORTY, fortyOf, textOf, type Mark, type Marks, type One } from './forty'
import { chip, copy, el, keep, kept, row } from './ui'

// "40 אנשים לשיפוט" in the checks' tab: forty people out of one number, each a picture that is drawn once, and one of them large
// (on the behaviour tab, with their sheet) to be marked. Who they are and the copied text are ./forty.ts.

/** a picture's points, and the least of the world that it shows from the floor up (metres): a child is small beside the grown */
const SIZE = [300, 540] as const
const HIGH = 2.16
const breath = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()))
/** Goes through steps a few milliseconds a frame. Null: `go` said no. */
async function gently<T, R>(g: Generator<T, R>, go: () => boolean, each?: (v: T) => void): Promise<R | null> {
  let from = performance.now()
  for (;;) {
    const q = g.next()
    if (q.done) return q.value
    each?.(q.value)
    if (performance.now() - from < 8) continue
    await breath()
    if (!go()) return null
    from = performance.now()
  }
}

export class Forty {
  n = kept<number>('forty:n') ?? 1
  readonly root = el('div')
  private all: One[] = []
  /** the pictures of this number, by the place in the forty */
  private readonly done = new Map<number, string>()
  /** whose forty `all` and `done` are */
  private of = 0
  private cutter: Cutter | null = null
  private turn = 0
  /** who was large last: the page goes back to them */
  private last = 0

  constructor(
    /** somebody large, with this bar above their sheet */
    private readonly meet: (w: Wish & { name: string }, bar: Node) => void,
    private readonly back: () => void,
  ) {}
  get hash() {
    return `${FORTY}/${this.n}`
  }
  open(n = this.n) {
    this.n = n
    keep('forty:n', n)
    if (this.of !== n) {
      this.of = n
      this.all = []
      this.done.clear()
      this.last = 0
    }
    this.draw()
    this.root.querySelector(`#one-${this.last}`)?.scrollIntoView({ block: 'center' })
    void this.fill(++this.turn)
  }
  /** (what is drawn stays; the rest is drawn when it is opened again) */
  leave() {
    this.turn++
    this.cutter?.drop()
    this.cutter = null
  }

  // ── what was marked ──
  private marks = () => kept<Marks>(`forty:marks:${this.n}`) ?? {}
  private mark(k: number, m: Mark) {
    const { [k]: _, ...rest } = this.marks()
    keep(`forty:marks:${this.n}`, m.ok === undefined && !m.word ? rest : { ...rest, [k]: m })
  }

  // ── the pictures ──
  private async fill(mine: number) {
    const go = () => mine === this.turn
    const store = await creator.ready()
    if (!go()) return
    if (this.all.length < COUNT) {
      const all: One[] = []
      await gently(fortyOf(cardsIn(creator.cards()), this.n), go, (q) => all.push(q))
      if (!go()) return
      this.all = all
      this.draw()
    }
    const due = this.all.filter((q) => !this.done.has(q.k))
    if (!due.length) return
    const cutter = (this.cutter ??= new Cutter(store, 'cut.js'))
    // (the next one is cut while this one is drawn)
    const cut = (q?: One) =>
      q
        ? cutter.make(person(q.name, q.w)).catch((e: unknown) => {
            console.error(q.seed, e)
          })
        : undefined
    let next = cut(due[0])
    for (const [i, q] of due.entries()) {
      const now = await next
      if (!go()) return
      next = cut(due[i + 1])
      const url = now && (await this.picture(now, go))
      if (!go()) return
      if (url) this.done.set(q.k, url)
      const box = this.root.querySelector(`#one-${q.k} .whole`)
      if (url) box?.replaceChildren(el('img', { alt: '', src: url }))
      else if (box) box.textContent = 'לא צויר'
      this.says()
      await breath()
      if (!go()) return
    }
    cutter.drop()
    this.cutter = null
  }
  private async picture(r: Ready, go: () => boolean): Promise<string | null> {
    const p = await gently(stitching(r.cut, r.recipe), go)
    if (!p) return null
    const mover = motion.make(HOW, 1)
    mover.meet(p)
    mover.ground = 'stays'
    mover.step(p, 0.6, 0)
    p.face.set(MOODS.calm)
    const url = await shoot(p)
    p.mesh.geometry.dispose()
    p.mesh.skeleton.dispose()
    return url
  }

  // ── what is seen ──
  private says() {
    const m = Object.values(this.marks()).filter((q) => q.ok !== undefined).length
    const drawn = this.done.size
    this.root.querySelector('#forty-says')!.textContent = `${drawn < COUNT ? `מציירים: ${drawn} מתוך ${COUNT}. ` : ''}סומנו ${m} מתוך ${COUNT}.`
  }
  private draw() {
    const marks = this.marks()
    const input = el('input', { type: 'text', inputMode: 'numeric', value: String(this.n) })
    input.onchange = () => this.go(Math.min(9_999_999, Math.max(1, Math.round(Number(input.value)) || 1)))
    const note = el('p', { className: 'note' })
    note.setAttribute('role', 'status')
    const text = el('textarea', { readOnly: true, rows: 4, value: textOf(this.n, this.all, marks, document.documentElement.dataset.build) })
    text.setAttribute('aria-label', 'מה שסומן, כטקסט')
    this.root.replaceChildren(
      el('h1', { textContent: '40 אנשים לשיפוט' }),
      el('p', { className: 'note', textContent: 'לחיצה על מישהו מראה אותו גדול, ושם מסמנים ✓ או ✗. אותו מספר נותן תמיד את אותם 40.' }),
      el('div', { className: 'row world' }, el('label', {}, 'מספר', input), chip('עוד 40', false, () => this.go((this.n % 9_999_999) + 1))), // prettier-ignore
      el('p', { className: 'note', id: 'forty-says' }),
      ...(this.all.length && Object.keys(marks).length ? [row(chip('להעתיק מה שסימנתי', false, () => copy(text, note))), note, text] : []),
      el('div', { className: 'forty' }, ...this.all.map((q) => this.card(q, marks[q.k]))),
    )
    this.says()
  }
  private go(n: number) {
    this.open(n)
    history.replaceState(null, '', this.hash)
  }
  private card(q: One, m?: Mark) {
    const url = this.done.get(q.k)
    const b = el(
      'button',
      { type: 'button', id: `one-${q.k}`, onclick: () => this.large(q) },
      el('span', { className: 'whole' }, ...(url ? [el('img', { alt: '', src: url })] : [])),
      el('b', { textContent: `${q.k}. ${q.name}, ${Math.round(q.s.body.age)}` }),
      el('small', { textContent: q.words }),
    )
    if (m) b.append(el('i', { className: m.ok === false ? 'no' : 'yes', textContent: m.ok === undefined ? '…' : m.ok ? '✓' : '✗' }))
    if (m?.word) b.append(el('small', { textContent: `„${m.word}”` }))
    return b
  }
  /** One of them on the stage, and what is said of them. */
  private large(q: One) {
    this.last = q.k
    const m: Mark = { ...this.marks()[q.k] }
    const save = () => this.mark(q.k, m)
    const word = el('input', { type: 'text', placeholder: 'מה לא טוב? מילה או שתיים', value: m.word ?? '', maxLength: 200 })
    word.setAttribute('aria-label', 'מילה חופשית')
    word.oninput = () => {
      m.word = word.value.trim() || undefined
      save()
    }
    const say = (ok: boolean) =>
      chip(ok ? '✓ טוב' : '✗ לא טוב', m.ok === ok, () => {
        m.ok = m.ok === ok ? undefined : ok
        save()
        for (const [b, is] of [[yes, true], [no, false]] as const) b.setAttribute('aria-pressed', String(m.ok === is)) // prettier-ignore
      })
    const [yes, no] = [say(true), say(false)]
    const next = this.all.find((o) => o.k > q.k)
    this.meet(
      { ...q.w, name: q.name },
      el(
        'div',
        { className: 'judge' },
        row(chip('‹ כל ה־40', false, this.back), el('b', { textContent: `${q.k} מתוך ${COUNT}` }), ...(next ? [chip('הבא ›', false, () => this.large(next))] : [])),
        row(yes, no),
        word,
      ),
    )
  }
}

const cam = new THREE.PerspectiveCamera(24, SIZE[0] / SIZE[1], 0.05, 60)
/** Somebody as they stand, on the people's own stage: it is not seen meanwhile, and takes its own size again when it is. The
 *  picture is pressed small while the page goes on. */
function shoot(p: Person): Promise<string | null> {
  const { r, scene, canvas } = creator.stage
  const there = scene.children.filter((o) => o.visible && !(o instanceof THREE.Light) && !(o instanceof THREE.Mesh))
  for (const o of there) o.visible = false
  scene.add(p.root)
  p.root.updateWorldMatrix(true, true)
  const high = Math.max(HIGH, 2 * p.info.tall)
  const far = high / 2 / Math.tan((cam.fov * Math.PI) / 360)
  cam.position.set(Math.sin(0.12) * far, high * 0.52, Math.cos(0.12) * far)
  cam.lookAt(0, high * 0.47, 0)
  if (canvas.width !== SIZE[0] || canvas.height !== SIZE[1]) {
    r.setPixelRatio(1)
    r.setSize(...SIZE, false)
  }
  r.render(scene, cam)
  scene.remove(p.root)
  for (const o of there) o.visible = true
  return new Promise((ok) =>
    canvas.toBlob(
      (b) => {
        if (!b) return ok(null)
        const f = new FileReader()
        f.onload = () => ok(f.result as string)
        f.onerror = () => ok(null)
        f.readAsDataURL(b)
      },
      'image/webp',
      0.85,
    ),
  )
}
