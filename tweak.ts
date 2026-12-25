import { type Element, checkboxFrom, dividerFrom, gapAt, pressFrom, sizeText, switchFrom } from '@jsr/teranos__elements'

// 「[Opus 5.5] tweak: every adjustable number of a piece, as an element. It rests in the tray」
// as a dot and opens as a window of tweaks. The panel is built once and the
// same element is shown every time it opens: nothing is reconstructed.

export interface TweakParam {
  key: string
  label: string
  group: string
  // "all the card things should be in its own thing, and then right, like the bars, they are part of the card in this case"
  // 「[Opus 5.6] The thing it is of. Once any tweak says one, tweak opens on the things there are, and each has its own behind a press.」
  of?: string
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
  of?: string
  on: string
  off: string
}

// "you would think there are places where the checkbox is actually applicable"
// 「[Opus 5.6] There or not: drawn as the package's checkbox. A switch is for two ends that each have a name.」
export interface TweakTick {
  key: string
  label: string
  group: string
  of?: string
  tick: true
}

export type Tweak = TweakParam | TweakSwitch | TweakTick

// "not as profiles per se, but more like scenes"
// "it would change the tweak parameters as well."
// 「[Fable 5.2] One of the things a piece can be. It brings tweaks of its own, shown under the ones every scene has while it is the one in use.」
export interface TweakScene {
  name: string
  params: readonly Tweak[]
}

/** The scene in use is one of the values, so it is kept, in each profile, and locked like the rest. */
export const SCENE = 'scene'

export type TweakValues = Record<string, number | boolean | string>

const asks = (query: string): boolean => typeof window.matchMedia === 'function' && window.matchMedia(query).matches

const isSwitch = (p: Tweak): p is TweakSwitch => 'on' in p
const isTick = (p: Tweak): p is TweakTick => 'tick' in p

export interface TweakOptions<V extends TweakValues = TweakValues> {
  /** Tuned whatever the scene. */
  params: readonly Tweak[]
  /** values.scene names the one in use; without it, the first is. */
  scenes?: readonly TweakScene[]
  // Changed in place, so the host keeps reading the one object it owns.
  values: V
  onChange: (values: V) => void
  onError: (where: string, e: unknown) => void
  // "the fixed one would be just like a profile in tweak terms"
  // 「[Opus 5.6] The profiles the piece brings, by name; it starts in the first. Reset and lock are told which one is in use.」
  profiles?: Readonly<Record<string, TweakValues>>
  onReset: (profile: string) => void
  // "this way the parameters you choose are all consequential"
  // 「[Fable 5.2] Told the key of the tweak the person is at: under the pointer, held, or moved by keys; and null once at none.」
  // 「[Fable 5.2] So the page can show what that tweak tunes while it is tuned.」
  onAt?: (key: string | null) => void
  // 「[Opus 5.6] Told the thing the person went into, and null once they are out: so the page can show that thing while it is tuned.」
  onIn?: (of: string | null) => void
  // 「[Opus 5.5] Where tweak keeps the values, so a reload comes back to them. One per page by default.」
  keep?: string
  // "somehow possible to lock it in what i set it to ?"
  // "for the lock i would like it if it was a toggle, and when i change the toggle should spring back to indicate unsaved, or unlocked state."
  // 「[Opus 5.6] Makes what is tuned the page's own. Given, tweak has a lock, a switch: locked while what is tuned is what is locked.」
  onLock?: (values: V, profile: string) => void | Promise<void>
  locked?: (profile: string) => TweakValues | undefined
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
.tweak-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  position: sticky; top: 0; z-index: 1; --tweak-glass: var(--glass-thin, rgb(0 0 0 / 0.42));
  background: linear-gradient(var(--tweak-glass), var(--tweak-glass)), linear-gradient(var(--tweak-glass), var(--tweak-glass)), linear-gradient(var(--tweak-glass), var(--tweak-glass)); }
.tweak-profiles, .tweak-scenes { display: flex; flex-wrap: wrap; align-items: center; }
.tweak-scene { display: flex; flex-direction: column; }
.tweak-scene[hidden] { display: none; }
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
.tweak-place { display: flex; flex-direction: column; }
.tweak-place[hidden] { display: none; }
.tweak-road { overflow-x: clip; }
.tweak-things { display: flex; flex-direction: column; }
.tweak-pair { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); }
.tweak-cell { display: flex; align-items: center; min-height: 44px; cursor: pointer; }
.tweak button[hidden] { display: none; }
.tweak-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; }
.tweak button:not([data-switch]):not([data-press]) { font: inherit; color: inherit; background: transparent; cursor: pointer;
  border: 1px solid color-mix(in srgb, currentColor 22%, transparent); border-radius: 4px; opacity: 0.6; }
.tweak button.tweak-thing:not([data-press]), .tweak button.tweak-out:not([data-press]) { min-height: 44px; border: 0; padding: 0; text-align: left; opacity: 1; }
.tweak button[aria-pressed='true']:not([data-switch]):not([data-press]) { opacity: 1; border-color: currentColor; }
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

/** Every tweak there is: the ones every scene has, then each scene's own. */
const every = (o: TweakOptions): readonly Tweak[] => [...o.params, ...(o.scenes ?? []).flatMap(s => s.params)]

/** 「[Opus 5.6] The things there are, each once: the scene first when there are scenes, then as the tweaks name them. None, when no tweak names any.」 */
const thingsOf = (o: TweakOptions): string[] => {
  const named = o.params.flatMap(p => (p.of ? [p.of] : []))
  return named.length ? [...new Set([...(o.scenes?.length ? [SCENE] : []), ...named])] : []
}

/** A piece with scenes is always in one of them: the one its values name, or the first. */
export function startScene(o: Pick<TweakOptions, 'scenes' | 'values'>): void {
  if (o.scenes?.length && !o.scenes.some(s => s.name === o.values[SCENE])) o.values[SCENE] = o.scenes[0].name
}

/** 「[Opus 5.6] The profiles the piece brings, each whole: what one leaves out is as the piece starts.」 */
export const profilesOf = (o: Pick<TweakOptions, 'profiles' | 'values'>): Record<string, TweakValues> =>
  Object.fromEntries(Object.entries(o.profiles ?? {}).map(([name, values]) => [name, { ...o.values, ...values }]))

function keeper(o: TweakOptions) {
  const store = o.store ?? browserStore(o.keep, o.onError)
  const given = profilesOf(o)
  const brought = Object.keys(given)
  const kept: Kept = { current: brought[0] ?? '1', profiles: {} }
  // 「[Opus 5.6] What the piece brings is there from the start, and stays there whatever was kept; a number kept before there was one is as it brings it.」
  const bring = () => {
    for (const name of brought) kept.profiles[name] = { ...given[name], ...kept.profiles[name] }
  }
  bring()
  if (brought.length) Object.assign(o.values, kept.profiles[kept.current])
  // 「[Fable 5.2] A profile kept before there were scenes names none: it is in the scene the piece starts in.」
  const own: TweakValues = o.scenes?.length ? { [SCENE]: o.values[SCENE] } : {}
  // 「[Opus 5.5] What was kept, pulled into each tweak's range; what is not a number is left out.」
  const usable = (raw: unknown): TweakValues => {
    const values: TweakValues = {}
    if (raw === null || typeof raw !== 'object') return values
    for (const p of every(o)) {
      const v = (raw as Record<string, unknown>)[p.key]
      if (isSwitch(p) || isTick(p)) {
        if (typeof v === 'boolean') values[p.key] = v
      } else if (typeof v === 'number' && Number.isFinite(v)) values[p.key] = Math.min(p.max, Math.max(p.min, v))
    }
    // 「[Fable 5.2] A scene that was kept and is no longer one is left out.」
    const scene = (raw as Record<string, unknown>)[SCENE]
    if (typeof scene === 'string' && o.scenes?.some(s => s.name === scene)) values[SCENE] = scene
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
      kept.current = '1'
    }
    bring()
    const values = kept.profiles[kept.current]
    if (values && Object.keys(values).length) {
      Object.assign(o.values, own, values)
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
    names: () => {
      const names = Object.keys(kept.profiles)
      return names.length ? [...brought, ...names.filter(name => !brought.includes(name))] : [kept.current]
    },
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
      Object.assign(o.values, own, kept.profiles[name])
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
  const keys = [SCENE, ...every(o).map(p => p.key)]
  const twice = keys.filter((key, i) => keys.indexOf(key) !== i)
  if (twice.length) o.onError('tweak: more than one tweak has this key, so they move as one', new Error(twice.join(', ')))
  startScene(o)
  const kept = keeper(o)
  kept.restore()
  return {
    id: 'tweak',
    title: 'tweak',
    symbol: '≈',
    // "when I open Tweak on the phone, it opens for the bottom half of the phone screen"
    // 「[Opus 5.6] Half is a panel's: its entry alone would fit in a window, and that stands over what is tuned.」
    opensAs: asks('(pointer: coarse)') ? 'panel' : 'window',
    opensHalf: true,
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
  row.dataset.tweakKey = p.key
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

function tickRow(o: TweakOptions, kept: Keeper, p: TweakTick, shown: (() => void)[], showLock: () => void): HTMLElement {
  const box = checkboxFrom({ id: `tweak-${p.key}`, label: p.label, value: o.values[p.key] === true })
  box.element.dataset.tweakKey = p.key
  box.input.addEventListener('change', () => {
    const was = o.values[p.key]
    o.values[p.key] = box.input.checked
    try {
      o.onChange(o.values)
    } catch (e) {
      o.values[p.key] = was
      box.set(was === true)
      o.onError(`tweak: ${p.label} could not be changed`, e)
      return
    }
    kept.save()
    showLock()
  })
  shown.push(() => box.set(o.values[p.key] === true))
  return box.element
}

function build(o: TweakOptions, kept: Keeper): HTMLElement {
  ensureStyle()
  const panel = document.createElement('div')
  panel.className = 'tweak'
  gapAt(panel, thingsOf(o).length ? 'md' : 'lg')
  sizeText(panel, 'sm')
  const shown: (() => void)[] = []
  const showAll = () => {
    for (const show of shown) show()
  }
  const { onLock } = o
  const isLocked = () => {
    const locked = o.locked?.(kept.current())
    return !!locked && locked[SCENE] === o.values[SCENE] && every(o).every(p => locked[p.key] === o.values[p.key])
  }
  // 「[Opus 5.6] It says what is so, whoever pressed it: a change unlocks, and what is locked and unchanged stays locked.」
  const lock = onLock && switchFrom({
    id: 'tweak-lock',
    label: 'lock',
    on: 'locked',
    off: 'unlocked',
    value: isLocked(),
    does: async next => {
      if (next) await onLock(o.values, kept.current())
      showLock()
    },
  })
  const showLock = () => lock?.set(isLocked())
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
  // 「[Opus 5.6] The lock is the profile's, so it stands beside it: in sight, however far down the change is, when it springs back.」
  const head = document.createElement('div')
  head.className = 'tweak-head'
  gapAt(head, 'md')
  head.append(profiles)
  if (lock) head.append(lock.element)
  panel.append(head, dividerFrom())

  // "the normal Tweak window to be like the entry point"
  // 「[Opus 5.6] Each thing is a place with its tweaks in it, built once; the entry is the place with the things. Of nothing, there is one place.」
  const things = thingsOf(o)
  const road = document.createElement('div')
  road.className = 'tweak-road'
  if (things.length) panel.append(road)
  const placeOf = (): HTMLElement => {
    const place = document.createElement('div')
    place.className = 'tweak-place'
    gapAt(place, 'md')
    road.append(place)
    return place
  }
  const entry = things.length ? placeOf() : panel
  const places = new Map(things.map(of => [of, placeOf()]))
  if (things.length) wayIn(o, panel, head, entry, places)
  const scenePlace = places.get(SCENE) ?? entry

  const rowsOf = (params: readonly Tweak[], into: HTMLElement): void => {
    let group: string | null = null
    let rows = into
    for (const p of params) {
      if (p.group !== group) {
        // "can't we use the new divider" 「[Opus 5.6] Between one group and the next.」
        if (group !== null) into.append(dividerFrom())
        group = p.group
        rows = document.createElement('div')
        rows.className = 'tweak-rows'
        gapAt(rows, 'md')
        into.append(rows)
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
      if (isTick(p)) {
        rows.append(tickRow(o, kept, p, shown, showLock))
        continue
      }
      const row = document.createElement('label')
      row.className = 'tweak-row'
      row.dataset.tweakKey = p.key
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
  }
  // 「[Fable 5.2] The scenes: one press each, the one in use held, and under them the tweaks of the one in use.」
  // 「[Fable 5.2] Every scene's tweaks are built once; only those of the one in use are shown.」
  if (o.scenes?.length) {
    const scenes = document.createElement('div')
    scenes.className = 'tweak-scenes'
    gapAt(scenes, 'sm')
    scenePlace.append(scenes)
    const each = o.scenes.map(scene => {
      const pick = document.createElement('button')
      pick.textContent = scene.name
      // 「[Fable 5.2] What the piece throws on its way into a scene is said, and it is in the scene it was in; nothing is kept.」
      pick.addEventListener('click', () => {
        const was = o.values[SCENE]
        o.values[SCENE] = scene.name
        try {
          o.onChange(o.values)
        } catch (e) {
          o.values[SCENE] = was
          o.onError(`tweak: the scene ${scene.name} could not be shown`, e)
          return
        }
        kept.save()
        showAll()
      })
      scenes.append(pick)
      const own = document.createElement('div')
      own.className = 'tweak-scene'
      own.dataset.scene = scene.name
      gapAt(own, 'md')
      rowsOf(scene.params, own)
      scenePlace.append(own)
      return { scene, pick, own }
    })
    shown.push(() => {
      for (const { scene, pick, own } of each) {
        const inUse = o.values[SCENE] === scene.name
        pick.setAttribute('aria-pressed', String(inUse))
        own.hidden = !inUse || scene.params.length === 0
      }
    })
  }

  rowsOf(o.params.filter(p => !p.of), entry)
  for (const [of, place] of places) {
    const own = o.params.filter(p => p.of === of)
    if (own.length && place.childElementCount) place.append(dividerFrom())
    rowsOf(own, place)
  }

  const actions = document.createElement('div')
  actions.className = 'tweak-actions'
  gapAt(actions, 'md')
  const reset = pressFrom({
    id: 'tweak-reset',
    title: 'reset',
    does: () => {
      o.onReset(kept.current())
      showAll()
      kept.save()
    },
  })
  actions.append(reset.element)
  entry.append(actions)
  showAll()
  kept.watch(showAll)
  if (o.onAt) attend(o, panel)
  return panel
}

/** px: how far a finger goes to the right to come out. Seconds: how long going in or out takes. */
const OUT = 60
const ROAD = 0.28

// "going deeper is like going right, and like coming out of it is like swiping left to right"
// 「[Opus 5.6] From the entry into a thing, and out again. A mouse has no swipe: the thing's name, over its tweaks, is pressed.」
function wayIn(o: TweakOptions, panel: HTMLElement, head: HTMLElement, entry: HTMLElement, places: ReadonlyMap<string, HTMLElement>): void {
  let at: string | null = null
  let left = 0
  const scroller = () => panel.closest<HTMLElement>('[data-scroller="body"]')
  const go = (of: string | null): void => {
    if (of === at) return
    const next = of === null ? entry : places.get(of)
    if (!next) return
    const body = scroller()
    if (at === null && body) left = body.scrollTop
    at = of
    for (const place of [entry, ...places.values()]) place.hidden = place !== next
    for (const [name, out] of outs) out.hidden = name !== of
    if (body) body.scrollTop = of === null ? left : 0
    if (typeof next.animate === 'function' && !asks('(prefers-reduced-motion: reduce)')) {
      next.animate([{ transform: `translateX(${of === null ? -100 : 100}%)` }, { transform: 'none' }], { duration: ROAD * 1000, easing: 'ease-out' })
    }
    try {
      o.onIn?.(of)
    } catch (e) {
      o.onError(`tweak: the page could not be told the person is in ${of ?? 'none of its things'}`, e)
    }
  }
  const press = (kind: string, name: string): HTMLButtonElement => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = kind
    button.textContent = name
    return button
  }
  // 「[Opus 5.6] The thing a person is in is named on the line of the profiles, and the name is the way out for a mouse.」
  const outs = new Map<string, HTMLElement>()
  // "It's not utilizing space really."
  // 「[Opus 5.6] Two things to a row, each the whole of its half; the package's line between the two and between the rows.」
  const list = document.createElement('div')
  list.className = 'tweak-things'
  gapAt(list, 'none')
  entry.append(list)
  let pair: HTMLElement | null = null
  for (const [of, place] of places) {
    place.hidden = true
    const out = press('tweak-out', of)
    out.hidden = true
    out.addEventListener('click', () => go(null))
    outs.set(of, out)
    const cell = document.createElement('div')
    cell.className = 'tweak-cell'
    cell.append(press('tweak-thing', of))
    cell.addEventListener('click', () => go(of))
    if (pair) {
      pair.append(dividerFrom({ axis: 'vertical' }), cell)
      pair = null
      continue
    }
    if (list.childElementCount) list.append(dividerFrom())
    pair = document.createElement('div')
    pair.className = 'tweak-pair'
    gapAt(pair, 'md')
    pair.append(cell)
    list.append(pair)
  }
  head.prepend(...outs.values())
  let from: { x: number; y: number } | null = null
  // 「[Opus 5.6] What tweak holds can be shorter than the element it is in: the empty room under it is tweak's too.」
  const within = (at: EventTarget | null) => (panel.closest('[data-form]') ?? panel).contains(at as Node)
  document.addEventListener('touchstart', ev => {
    from = null
    if (!within(ev.target)) return
    const finger = ev.touches.length === 1 ? ev.touches[0] : undefined
    // 「[Opus 5.6] A finger on a slider or a switch moves that.」
    const moves = (ev.target as HTMLElement).closest('input, [data-switch]')
    from = finger && !moves ? { x: finger.clientX, y: finger.clientY } : null
  }, { passive: true })
  document.addEventListener('touchend', ev => {
    const finger = ev.changedTouches[0]
    if (!from || !finger) return
    const right = finger.clientX - from.x
    const down = Math.abs(finger.clientY - from.y)
    from = null
    if (right >= OUT && right >= 2 * down) go(null)
  }, { passive: true })
}

// "this way the parameters you choose are all consequential"
// 「[Fable 5.2] Which tweak the person is at, told to the page each time it changes.」
function attend(o: TweakOptions, panel: HTMLElement): void {
  let at: string | null = null
  let held = false
  let over: EventTarget | null = null
  const tell = (key: string | null): void => {
    if (key === at) return
    at = key
    try {
      o.onAt?.(key)
    } catch (e) {
      o.onError(`tweak: the page could not be told the person is at ${key ?? 'no tweak'}`, e)
    }
  }
  const rowOf = (t: EventTarget | null): string | null => {
    const el = t as HTMLElement | null
    if (!el || typeof el.closest !== 'function' || !panel.contains(el)) return null
    return el.closest<HTMLElement>('[data-tweak-key]')?.dataset.tweakKey ?? null
  }
  // 「[Fable 5.2] The pointer is over one thing at a time, anywhere on the page: over a row it is at that tweak, over anything else at none.」
  document.addEventListener('pointerover', ev => {
    over = ev.target
    if (!held) tell(rowOf(over))
  })
  // 「[Fable 5.2] A slider being dragged is held, also while the pointer strays off its row.」
  panel.addEventListener('pointerdown', ev => {
    const key = rowOf(ev.target)
    if (!key) return
    held = true
    tell(key)
  })
  // 「[Fable 5.2] Let go, a mouse is where it was last over; a finger that lifted is over nothing.」
  const letGo = (ev: Event): void => {
    if (!held) return
    held = false
    tell((ev as PointerEvent).pointerType === 'mouse' ? rowOf(over) : null)
  }
  document.addEventListener('pointerup', letGo)
  document.addEventListener('pointercancel', letGo)
  // 「[Fable 5.2] Keys move a slider with the pointer anywhere, until the keys go elsewhere.」
  panel.addEventListener('input', ev => tell(rowOf(ev.target)))
  panel.addEventListener('focusout', ev => {
    if (!held && rowOf(ev.target) === at && rowOf(over) !== at) tell(null)
  })
}

// 「[Opus 5.5] The name it had while elements were glyphs.」
export const tweakGlyph = tweakElement
