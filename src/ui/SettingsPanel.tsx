import { useState, type ReactNode } from 'react'
import { appleTouch, canVibrate, coarsePointer } from '../lib/device'
import { AnimatePresence } from 'motion/react'
import { art } from './art'
import { PanelSheet } from './PanelSheet'
import { collectDiagnostics } from '../lib/diagnostics'
import { DEFAULT_SETTINGS, uiSizeOf, useSettings, type Settings, type UiSize } from '../settings'
import { useHome } from '../store'
import { MusicPlayer } from './MusicPlayer'
import { COST_WORD, GFX_ROWS, PRESETS, presetName, shownPicks, type Cost, type GfxKey, type GfxPicks } from '../lib/graphics'
import { deviceLabel, profile, setLightMode } from '../lib/profile'
import { useFps } from '../scene/frameRate'
import { restartGraphics } from '../lib/startup'
import { useLessMotion } from './still'
import { UI_SIZES, uiScale } from './uiSize'
import { resumeSteps, stepsResumable, useFarm } from '../farm/state'

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** How much a graphics switch costs in speed, written beside its name. */
function CostTag({ cost }: { cost: Cost }) {
  return <span className={`tag cost ${cost}`}>{COST_WORD[cost]}</span>
}

function Row({ label, hint, tag, wide, children }: { label: string; hint?: string; tag?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'row wide' : 'row'}>
      <div className="row-text">
        <span className="row-label">
          {label}
          {tag}
        </span>
        {hint && <span className="row-hint">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

function Toggle({ id, checked, onChange, label, disabled = false }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button id={id} role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className={checked ? 'switch on' : 'switch'} onClick={() => onChange(!checked)} />
}

function Slider({ id, value, min, max, step, onChange, label }: { id: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="slider">
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} />
      <output htmlFor={id}>{Number.isInteger(step) ? value : value.toFixed(1)}</output>
    </div>
  )
}

const KEYS: { action: string; keys: string[] }[] = [
  { action: 'Move', keys: ['W', 'A', 'S', 'D'] },
  { action: 'Look', keys: ['Mouse'] },
  { action: 'Run', keys: ['Shift'] },
  { action: 'Jump', keys: ['Space'] },
  { action: 'Interact (or the nearest thing)', keys: ['E'] },
  { action: 'Change view', keys: ['V'] },
  { action: 'Settings', keys: ['Esc'] },
]

const TOUCH: { action: string; how: string }[] = [
  { action: 'Move', how: 'The stick (it comes to your thumb)' },
  { action: 'Run', how: 'Stick past its ring' },
  { action: 'Look', how: 'Drag the scene' },
  { action: 'Look where you walk', how: 'Arrow over the stick' },
  { action: 'Walk on by yourself', how: 'Walker over the stick' },
  { action: 'Turn round', how: 'U-turn over the stick' },
  { action: 'Do what is near you', how: 'Round button or its label' },
  { action: 'The next things near you', how: 'Small round buttons' },
  { action: 'Jump', how: 'Jump button' },
]

/** What Less motion says under its name: that it follows the device while it does, what it stills once chosen. */
/** The interface size's line: what it is on this screen, and when the screen holds it back. */
function sizeHint(pick: UiSize): string {
  const now = uiScale(pick, innerWidth, innerHeight)
  const pct = `${Math.round(now * 100)}%`
  return now < UI_SIZES[pick] ? `${pct}: as large as this screen allows` : pick === 'medium' ? `${pct}: as the game was drawn` : pct
}

const MOTION_HINT: Record<Settings['motion'], string | undefined> = { device: 'Follows your device', less: 'No flights, confetti or walking sway', full: undefined }

/** The settings (opened from the top corner's menu, src/ui/HudMode.tsx, or Esc): every control, shortcut and visual
 *  option in one place. */
/** The sections a row at the drawer's top jumps to: the list is six screens long on a phone, the graphics four down. */
const JUMPS = ['View', 'Sound', 'Graphics', 'Screen'] as const

export function SettingsPanel() {
  const open = useHome((s) => s.settingsOpen)
  const setOpen = useHome((s) => s.setSettingsOpen)
  const phase = useHome((s) => s.phase)
  const view = useHome((s) => s.view)
  const setView = useHome((s) => s.setView)
  const quality = useHome((s) => s.quality)
  const qualityAuto = useHome((s) => s.qualityAuto)
  const setQuality = useHome((s) => s.setQuality)
  const settings = useSettings()
  const update = (patch: Partial<Settings>) => settings.update(patch)
  const still = useLessMotion()
  // the graphics switches: what each shows now (the preset's value, or the player's pin over it)
  const picks = settings.gfx
  const shown = shownPicks(profile, quality, picks)
  const pinned = Object.keys(picks).length
  /** A switch set by hand: pinned there, or let go where that is what the preset gives anyway. */
  const pin = <K extends GfxKey>(key: K, value: NonNullable<GfxPicks[K]>) => {
    const next: GfxPicks = { ...picks }
    delete next[key]
    if (shownPicks(profile, quality, next)[key] !== value) next[key] = value
    update({ gfx: Object.keys(next).length ? next : DEFAULT_SETTINGS.gfx })
  }
  const fps = useFps(open)
  // the first steps' tips, skipped on a farm still young enough for them: they can come back (src/farm/state/steps.ts)
  const tips = useFarm(() => stepsResumable())
  const [copied, setCopied] = useState<'idle' | 'ok' | 'failed'>('idle')
  const copyReport = async () => {
    const text = collectDiagnostics()
    try {
      await navigator.clipboard.writeText(text)
      setCopied('ok')
    } catch {
      // clipboard blocked (embedded frame, insecure origin): show the text so it can be copied by hand
      window.prompt('Copy this report:', text)
      setCopied('failed')
    }
    setTimeout(() => setCopied('idle'), 2500)
  }

  if (phase !== 'playing') return null

  // the game's one sheet (src/ui/PanelSheet.tsx): on the right sideways and on a computer, from the bottom upright; its
  // ✕, a swipe, the shade and Esc close it
  return (
    <AnimatePresence>
      {open && (
        <PanelSheet key="settings" label="Settings" title="Settings" pic={art('gear')} side className="settings-sheet" onClose={() => setOpen(false)}>
          <div className="drawer-body">
            <nav className="set-jump" aria-label="Jump to">
              {JUMPS.map((name) => (
                <button
                  key={name}
                  className="btn small soft"
                  onClick={() => document.getElementById(`sec-${name.toLowerCase()}`)?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' })}
                >
                  {name}
                </button>
              ))}
            </nav>
            <section>
              <h3>Controls</h3>
              {coarsePointer ? (
                <ul className="keylist">
                  {TOUCH.map((k) => (
                    <li key={k.action}>
                      <span>{k.action}</span>
                      <span className="how">{k.how}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  <ul className="keylist">
                    {KEYS.map((k) => (
                      <li key={k.action}>
                        <span>{k.action}</span>
                        <span className="caps">
                          {k.keys.map((key) => (
                            <kbd key={key}>{key}</kbd>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="muted">On a touch screen, use the left joystick to walk and drag the scene to look.</p>
                </>
              )}
              {tips && (
                <Row label="Show the tips again" hint="The farmer's hints, from where you skipped them">
                  <button
                    id="set-tips"
                    className="ghost"
                    onClick={() => {
                      if (resumeSteps()) setOpen(false)
                    }}
                  >
                    Show
                  </button>
                </Row>
              )}
            </section>

            <section id="sec-view">
              <h3>View</h3>
              <Row label="Camera">
                <Segmented
                  label="Camera"
                  value={view}
                  onChange={setView}
                  options={[
                    { value: 'first', label: 'First person' },
                    { value: 'third', label: 'Third person' },
                  ]}
                />
              </Row>
              <Row label="Field of view">
                <Slider id="set-fov" label="Field of view" value={settings.fov} min={60} max={100} step={1} onChange={(fov) => update({ fov })} />
              </Row>
              <Row label="Look speed">
                <Slider id="set-sens" label="Look speed" value={settings.sensitivity} min={0.4} max={2.5} step={0.1} onChange={(sensitivity) => update({ sensitivity })} />
              </Row>
              <Row label="Invert vertical look">
                <Toggle id="set-invert" label="Invert vertical look" checked={settings.invertY} onChange={(invertY) => update({ invertY })} />
              </Row>
              <Row label="Walking sway">
                <Toggle id="set-bob" label="Walking sway" checked={settings.headBob} onChange={(headBob) => update({ headBob })} />
              </Row>
              {coarsePointer && (
                <Row label="Look where you walk" hint="The view turns with the stick (the arrow over it)">
                  <Toggle id="set-follow" label="Look where you walk" checked={settings.followMove} onChange={(followMove) => update({ followMove })} />
                </Row>
              )}
              <Row label="Less motion" hint={MOTION_HINT[settings.motion]}>
                <Toggle id="set-motion" label="Less motion" checked={still} onChange={(less) => update({ motion: less ? 'less' : 'full' })} />
              </Row>
            </section>

            <section id="sec-sound">
              <h3>Sound</h3>
              <Row label="Sound" hint="Footsteps, switches, doors and the room">
                <Toggle id="set-sound" label="Sound" checked={settings.sound} onChange={(sound) => update({ sound })} />
              </Row>
              <Row label="Volume" hint={appleTouch ? 'On iPhone, the ring switch silences the game' : undefined}>
                <Slider
                  id="set-volume"
                  label="Volume"
                  value={Math.round(settings.volume * 100)}
                  min={0}
                  max={100}
                  step={5}
                  onChange={(v) => update({ volume: v / 100, sound: v > 0 ? true : settings.sound })}
                />
              </Row>
              <Row label="Effects" hint="Work, coins, the animals, footsteps">
                <Slider id="set-effects" label="Effects volume" value={Math.round(settings.effectsVolume * 100)} min={0} max={100} step={5} onChange={(v) => update({ effectsVolume: v / 100 })} />
              </Row>
              <Row label="Ambience" hint="Wind, birds and the rooms">
                <Slider id="set-ambience" label="Ambience volume" value={Math.round(settings.ambienceVolume * 100)} min={0} max={100} step={5} onChange={(v) => update({ ambienceVolume: v / 100 })} />
              </Row>
              <Row label="Music" hint="Composed as it plays · four moods">
                <Toggle id="set-music" label="Music" checked={settings.music} onChange={(music) => update({ music })} />
              </Row>
              <MusicPlayer compact />
              {coarsePointer && canVibrate && (
                <Row label="Vibration" hint="A buzz as you collect, sell, buy, open a gift or reach a level">
                  <Toggle id="set-vibration" label="Vibration" checked={settings.vibration} onChange={(vibration) => update({ vibration })} />
                </Row>
              )}
            </section>

            <section id="sec-graphics">
              <h3>Graphics</h3>
              <p className="muted gfx-now">
                {deviceLabel()}
                {fps > 0 && ` · ${fps} frames a second now`}
              </p>
              <Row label="Quality" hint={qualityAuto ? `Follows the frame rate · now ${presetName(quality)}` : 'Stays as you set it'}>
                <Segmented
                  label="Quality"
                  value={qualityAuto ? 'auto' : quality}
                  onChange={(q) => {
                    // a preset picked is the preset as it is: what was set by hand is let go
                    if (pinned) update({ gfx: DEFAULT_SETTINGS.gfx })
                    if (q === 'auto') setQuality(quality, true)
                    else setQuality(q)
                  }}
                  options={[{ value: 'auto', label: 'Auto' }, ...PRESETS]}
                />
              </Row>
              {pinned > 0 && (
                <Row label={pinned === 1 ? '1 switch set by you' : `${pinned} switches set by you`} hint="The rest follow the quality above">
                  <button id="gfx-clear" className="ghost" onClick={() => update({ gfx: DEFAULT_SETTINGS.gfx })}>
                    Clear
                  </button>
                </Row>
              )}
              {/* what costs speed, heaviest first: each says how much */}
              <p className="muted gfx-costs">Each switch says what it costs in speed, heaviest first</p>
              {GFX_ROWS.map((row) => {
                const hint = picks[row.key] === undefined ? row.hint : `${row.hint} · set by you`
                return (
                  <Row key={row.key} label={row.label} hint={hint} tag={<CostTag cost={row.cost} />} wide={row.kind === 'choice'}>
                    {row.kind === 'switch' ? (
                      <Toggle id={`gfx-${row.key}`} label={row.label} checked={shown[row.key] as boolean} onChange={(v) => pin(row.key, v as never)} />
                    ) : (
                      <Segmented label={row.label} value={shown[row.key] as string} onChange={(v) => pin(row.key, v as never)} options={row.options} />
                    )}
                  </Row>
                )
              })}
              {/* the lens blur only exists on a computer's Best: say so instead of offering a switch that does nothing
                  (a phone has no lens effects at all: no row) */}
              {profile.lensEffects && (
                <Row label="Depth of field" hint={quality === 'high' ? 'Soft focus, like a lens' : 'Soft focus, like a lens · Best quality only'} tag={<CostTag cost="medium" />}>
                  <Toggle id="set-dof" label="Depth of field" checked={settings.depthOfField} disabled={quality !== 'high'} onChange={(depthOfField) => update({ depthOfField })} />
                </Row>
              )}
              <Row label="Atmosphere" hint="Haze in the distance" tag={<CostTag cost="light" />}>
                <Toggle id="set-haze" label="Atmosphere" checked={settings.haze} onChange={(haze) => update({ haze })} />
              </Row>
              <Row label="Film grain" tag={<CostTag cost="light" />}>
                <Toggle id="set-grain" label="Film grain" checked={settings.filmGrain} onChange={(filmGrain) => update({ filmGrain })} />
              </Row>
              <Row label="Frame rate" hint={settings.frameRate === 30 ? 'A steady 30 a second: saves the battery, and steadier on older phones' : 'As smooth as the screen can draw'}>
                <Segmented
                  label="Frame rate"
                  value={settings.frameRate === 30 ? '30' : '60'}
                  onChange={(r) => update({ frameRate: r === '30' ? 30 : 60 })}
                  options={[
                    { value: '60', label: '60' },
                    { value: '30', label: '30' },
                  ]}
                />
              </Row>
              <Row label="Light graphics" hint="For older phones: smaller textures, no extra effects · restarts the graphics where you stand">
                <Toggle
                  id="set-light"
                  label="Light graphics"
                  checked={profile.light}
                  onChange={(on) => {
                    setLightMode(on)
                    if (on) restartGraphics(true)
                    else location.reload() // back to full size: start clean
                  }}
                />
              </Row>
            </section>

            <section id="sec-screen">
              <h3>Screen</h3>
              <Row label="Interface size" hint={sizeHint(settings.uiSize)}>
                <Segmented
                  label="Interface size"
                  value={settings.uiSize}
                  onChange={(v) => update({ uiSize: uiSizeOf(v) })}
                  options={[
                    { value: 'small', label: 'Small' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'large', label: 'Large' },
                    { value: 'larger', label: 'Larger' },
                  ]}
                />
              </Row>
              <Row label="Cinema bars">
                <Toggle id="set-cinema" label="Cinema bars" checked={settings.cinema} onChange={(cinema) => update({ cinema })} />
              </Row>
            </section>

            <section>
              <h3>Something looks wrong?</h3>
              <Row label="Copy a report" hint="GPU, browser, where you stand, recent errors — paste it in the chat">
                <button id="copy-report" className="ghost" onClick={copyReport}>
                  {copied === 'ok' ? 'Copied ✓' : copied === 'failed' ? 'Shown above' : 'Copy diagnostics'}
                </button>
              </Row>
            </section>

            <footer>
              <button className="ghost" onClick={() => settings.reset()} disabled={Object.entries(DEFAULT_SETTINGS).every(([k, v]) => settings[k as keyof Settings] === v)}>
                Reset to defaults
              </button>
              <button className="primary small" onClick={() => setOpen(false)}>
                Done
              </button>
            </footer>
          </div>
        </PanelSheet>
      )}
    </AnimatePresence>
  )
}
