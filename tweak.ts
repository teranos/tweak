import { type Element, gapAt, pressFrom, sizeText, switchFrom } from '@jsr/teranos__elements'

// 「[Opus 5.5] tweak: every adjustable number of a piece, as an element. It rests in the tray」
// as a dot and opens as a window of tweaks. The panel is built once and the
// same element is shown every time it opens: nothing is reconstructed.

export interface TweakParam {
  key: string
  label: string
  group: string
  min: number
  max: number
  step: number
}

// "tweak now also has access to togle"
// 「[Opus 5.6] On or off: drawn as the package's switch, both ends written on it, the lit one in effect.」
export interface TweakSwitch {
  key: string
  label: string
  group: string
  on: string
  off: string
}

export type Tweak = TweakParam | TweakSwitch

export type TweakValues = Record<string, number | boolean>

const isSwitch = (p: Tweak): p is TweakSwitch => 'on' in p

export interface TweakOptions<V extends TweakValues = TweakValues> {
  params: readonly Tweak[]
  // Changed in place, so the host keeps reading the one object it owns.
  values: V
  onChange: (values: V) => void
  onError: (where: string, e: unknown) => void
  onReset: () => void
  // 「[Opus 5.5] Where tweak keeps the values, so a reload comes back to them. One per page by default.」
  keep?: string
  // "somehow possible to lock it in what i set it to ?"
  // 「[Opus 5.6] Makes what is tuned the page's own. Given, tweak has a lock, held while what is tuned is what is locked.」
  onLock?: (values: V) => void | Promise<void>
  locked?: () => TweakValues
  // 「[Opus 5.6] Where it is kept, when not in this browser.」
  store?: TweakStore
}

export interface TweakStore {
  /** 「[Opus 5.6] What was kept, or null.」 */
  read(): unknown
  write(kept: Kept): void
  /** 「[Opus 5.6] Told what was written from elsewhere.」 */
  watch?(next: (raw: unknown) => void): void
}

// tweak's own look. The glyph element carries an inline white-space: nowrap
// that every manifestation inherits, so the panel wraps again from its root:
// a long label never runs under its slider or gets cut off.
// "and sliders should honestly look more like they belong"
// "like, the tweak panel itself should be a bit more see through, you would say"
// "and not really have a color of its own"
// "and no bold"
// "or italic"
// "and for its buttons to be correctly placed"
// "and its borders dont have to be this white and present, can be way more see through"
// 「[Opus 5.5] Everything in it is drawn in the words' colour, at less or more strength; nothing is」
// 「[Opus 5.5] weighted or slanted.」
// "and tweak font should be minimal monochromome monospace"
// "and no yellow please"
// "make sure teranos/tweak uses the new elements"
// 「[Opus 5.6] The space between things and the size of the words are the package's (gapAt, sizeText): nothing here says either.」
export const TWEAK_CSS = `
[data-element-id='tweak'], [data-element-id='tweak'] * { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 400; font-style: normal; }
.tweak { display: flex; flex-direction: column; white-space: normal; text-align: left; }
.tweak-profiles { display: flex; flex-wrap: wrap; align-items: center; }
.tweak-rows { display: flex; flex-direction: column; }
.tweak-row { display: grid; grid-template-columns: minmax(90px, 140px) 1fr 44px; align-items: center; min-height: 24px; }
.tweak-row > span:first-child { overflow-wrap: break-word; word-break: break-word; opacity: 0.85; }
.tweak-row .tweak-exact { text-align: right; opacity: 0.85; }
.tweak-row [data-switch] { grid-column: 2 / -1; justify-self: end; }
.tweak-group { opacity: 0.55; }
.tweak input[type='range'] { appearance: none; -webkit-appearance: none; width: 100%; min-width: 120px; height: 24px; background: transparent; opacity: 0.8; cursor: pointer; }
.tweak input[type='range']::-webkit-slider-runnable-track { height: 1px; background: color-mix(in srgb, currentColor 45%, transparent); }
.tweak input[type='range']::-moz-range-track { height: 1px; background: color-mix(in srgb, currentColor 45%, transparent); }
.tweak input[type='range']::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; transform: translateY(-6.5px); border: 0; border-radius: 50%; background: currentColor; }
.tweak input[type='range']::-moz-range-thumb { width: 14px; height: 14px; border: 0; border-radius: 50%; background: currentColor; }
:where([data-element-id='tweak']) .title-bar { display: flex; align-items: center; box-sizing: border-box; width: 100%; height: 32px; padding: 0 8px; flex-shrink: 0; cursor: move; user-select: none; }
:where([data-element-id='tweak']) .title-bar button { font: inherit; color: inherit; background: transparent; border: 0; opacity: 0.6; cursor: pointer; }
.tweak-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; }
.tweak button:not([data-switch]):not([data-press]) { font: inherit; color: inherit; background: transparent; cursor: pointer;
  border: 1px solid color-mix(in srgb, currentColor 22%, transparent); border-radius: 4px; opacity: 0.6; }
.tweak button[aria-pressed='true'] { opacity: 1; border-color: currentColor; }
`

// One style, first in <head>, so any host stylesheet that follows wins.
function ensureStyle(): void {
  if (document.head.querySelector('style[data-tweak]')) return
  const style = document.createElement('style')
  style.setAttribute('data-tweak', '')
  style.textContent = TWEAK_CSS
  document.head.prepend(style)
}

// "To keep them, press copy in the tweak window"
// "i want to kill this idea ASAP"
// "also kill it in tweak itself, because the pattern isnt acceptable"
// 「[Opus 5.5] What is tuned is kept as it is tuned: every change is written to the browser's storage,」
// 「[Opus 5.5] and tweak puts it back into the host's values the moment it is made.」
// "and tweak should have profiles,"
// "and + should create new profile"
// 「[Opus 5.5] Kept as profiles, each its own values, and which one is in use.」
export interface Kept {
  current: string
  profiles: Record<string, TweakValues>
}

export function browserStore(keep: string | undefined, onError: TweakOptions['onError']): TweakStore {
  const where = `tweak:${keep ?? location.pathname}`
  return {
    read() {
      try {
        const text = localStorage.getItem(where)
        return text === null ? null : JSON.parse(text)
      } catch (e) {
        onError(`tweak: could not read what was kept at ${where}`, e)
        return null
      }
    },
    write(kept) {
      try {
        localStorage.setItem(where, JSON.stringify(kept))
      } catch (e) {
        onError(`tweak: could not keep the values at ${where}`, e)
      }
    },
  }
}

function keeper(o: TweakOptions) {
  const store = o.store ?? browserStore(o.keep, o.onError)
  const kept: Kept = { current: '1', profiles: {} }
  // 「[Opus 5.5] What was kept, pulled into each tweak's range; what is not a number is left out.」
  const usable = (raw: unknown): TweakValues => {
    const values: TweakValues = {}
    if (raw === null || typeof raw !== 'object') return values
    for (const p of o.params) {
      const v = (raw as Record<string, unknown>)[p.key]
      if (isSwitch(p)) {
        if (typeof v === 'boolean') values[p.key] = v
      } else if (typeof v === 'number' && Number.isFinite(v)) values[p.key] = Math.min(p.max, Math.max(p.min, v))
    }
    return values
  }
  const write = () => store.write(kept)
  const take = (raw: unknown) => {
    if (raw === null || raw === undefined) return
    kept.profiles = {}
    const r = raw as Partial<Kept>
    if (r && typeof r === 'object' && r.profiles && typeof r.profiles === 'object') {
      for (const [name, values] of Object.entries(r.profiles)) kept.profiles[name] = usable(values)
      kept.current = typeof r.current === 'string' && r.current in kept.profiles ? r.current : Object.keys(kept.profiles)[0] ?? '1'
    } else {
      // 「[Opus 5.5] Kept before there were profiles: that is the first one.」
      kept.profiles['1'] = usable(raw)
    }
    const values = kept.profiles[kept.current]
    if (values && Object.keys(values).length) {
      Object.assign(o.values, values)
      o.onChange(o.values)
    }
  }
  return {
    restore: () => take(store.read()),
    watch: (then: () => void) => store.watch?.(raw => {
      take(raw)
      then()
    }),
    save() {
      kept.profiles[kept.current] = { ...o.values }
      write()
    },
    names: () => (Object.keys(kept.profiles).length ? Object.keys(kept.profiles) : [kept.current]),
    current: () => kept.current,
    // 「[Opus 5.5] A new profile starts from what is tuned now, and is the one in use.」
    add(): string {
      const names = new Set(Object.keys(kept.profiles))
      names.add(kept.current)
      let n = names.size + 1
      while (names.has(String(n))) n++
      kept.profiles[kept.current] = { ...o.values }
      kept.current = String(n)
      kept.profiles[kept.current] = { ...o.values }
      write()
      o.onChange(o.values)
      return kept.current
    },
    use(name: string) {
      if (!(name in kept.profiles)) return
      kept.current = name
      Object.assign(o.values, kept.profiles[name])
      write()
      o.onChange(o.values)
    },
  }
}

type Keeper = ReturnType<typeof keeper>

export function tweakElement<V extends TweakValues>(options: TweakOptions<V>): Element {
  // 「[Opus 5.6] The host's own type is for the host; in here a value is a number or a boolean.」
  const o = options as unknown as TweakOptions
  let panel: HTMLElement | null = null
  const kept = keeper(o)
  kept.restore()
  return {
    id: 'tweak',
    title: 'tweak',
    symbol: '≈',
    opensAs: 'window',
    // 「[Opus 5.5] vitreous's thin glass, made of what the page says its glass is made of (--glass-rgb).」
    color: 'var(--glass-thin, rgb(0 0 0 / 0.42))',
    border: '1px solid var(--glass-thin-border, rgb(255 255 255 / 0.12))',
    renderContent: () => {
      panel ??= build(o, kept)
      return panel
    },
  }
}

function switchRow(o: TweakOptions, kept: Keeper, p: TweakSwitch, shown: (() => void)[], showLock: () => void): HTMLElement {
  const row = document.createElement('div')
  row.className = 'tweak-row'
  gapAt(row, 'md')
  const name = document.createElement('span')
  name.textContent = p.label
  const flip = switchFrom({
    id: `tweak-${p.key}`,
    label: p.label,
    on: p.on,
    off: p.off,
    value: o.values[p.key] === true,
    // 「[Opus 5.6] What the page throws is said beside the switch, by the switch; the value is then what it was, and nothing is kept.」
    does: next => {
      const was = o.values[p.key]
      o.values[p.key] = next
      try {
        o.onChange(o.values)
      } catch (e) {
        o.values[p.key] = was
        throw e
      }
      kept.save()
      showLock()
    },
  })
  shown.push(() => flip.set(o.values[p.key] === true))
  row.append(name, flip.element)
  return row
}

function build(o: TweakOptions, kept: Keeper): HTMLElement {
  ensureStyle()
  const panel = document.createElement('div')
  panel.className = 'tweak'
  gapAt(panel, 'lg')
  sizeText(panel, 'sm')
  const shown: (() => void)[] = []
  const showAll = () => {
    for (const show of shown) show()
  }
  const { onLock } = o
  const lock = onLock && pressFrom({
    id: 'tweak-lock',
    title: 'lock',
    does: async () => {
      await onLock(o.values)
      showLock()
    },
  })
  const showLock = () => {
    const locked = o.locked?.()
    lock?.hold(locked && o.params.every(p => locked[p.key] === o.values[p.key]) ? 'this is what is locked' : null)
  }
  shown.push(showLock)

  const profiles = document.createElement('div')
  profiles.className = 'tweak-profiles'
  gapAt(profiles, 'sm')
  const showProfiles = () => {
    profiles.replaceChildren()
    for (const name of kept.names()) {
      const pick = document.createElement('button')
      pick.textContent = name
      pick.setAttribute('aria-pressed', String(name === kept.current()))
      pick.addEventListener('click', () => {
        kept.use(name)
        showAll()
      })
      profiles.append(pick)
    }
    const add = document.createElement('button')
    add.textContent = '+'
    add.setAttribute('aria-label', 'new profile')
    add.addEventListener('click', () => {
      kept.add()
      showAll()
    })
    profiles.append(add)
  }
  shown.push(showProfiles)
  panel.append(profiles)

  let group: string | null = null
  let rows = panel
  for (const p of o.params) {
    if (p.group !== group) {
      group = p.group
      rows = document.createElement('div')
      rows.className = 'tweak-rows'
      gapAt(rows, 'md')
      panel.append(rows)
      if (group) {
        const heading = document.createElement('div')
        heading.className = 'tweak-group'
        heading.textContent = group
        rows.append(heading)
      }
    }
    if (isSwitch(p)) {
      rows.append(switchRow(o, kept, p, shown, showLock))
      continue
    }
    const row = document.createElement('label')
    row.className = 'tweak-row'
    gapAt(row, 'md')
    const name = document.createElement('span')
    name.textContent = p.label
    const range = document.createElement('input')
    range.type = 'range'
    range.min = String(p.min)
    range.max = String(p.max)
    range.step = String(p.step)
    const exact = document.createElement('span')
    exact.className = 'tweak-exact'
    const show = () => {
      range.value = exact.textContent = String(o.values[p.key])
    }
    show()
    shown.push(show)
    range.addEventListener('input', () => {
      o.values[p.key] = Math.min(p.max, Math.max(p.min, Number(range.value)))
      exact.textContent = String(o.values[p.key])
      kept.save()
      o.onChange(o.values)
      showLock()
    })
    row.append(name, range, exact)
    rows.append(row)
  }

  const actions = document.createElement('div')
  actions.className = 'tweak-actions'
  gapAt(actions, 'md')
  const reset = pressFrom({
    id: 'tweak-reset',
    title: 'reset',
    does: () => {
      o.onReset()
      showAll()
      kept.save()
    },
  })
  actions.append(reset.element)
  if (lock) actions.append(lock.element)
  panel.append(actions)
  showAll()
  kept.watch(showAll)
  return panel
}

// 「[Opus 5.5] The name it had while elements were glyphs.」
export const tweakGlyph = tweakElement
