import { beforeEach, describe, expect, test } from 'bun:test'
import { TWEAK_CSS, type Tweak, type TweakParam, type TweakScene, tweakElement } from './tweak'

const PARAMS: TweakParam[] = [
  { key: 'zoom', label: 'zoom', group: 'shape', min: 0.2, max: 5, step: 0.01 },
  { key: 'folds', label: 'fractal folds', group: 'shape', min: 1, max: 6, step: 1 },
  { key: 'hue', label: 'hue', group: 'colour', min: 0, max: 1, step: 0.01 },
]

// 「[Opus 5.5] Each test starts from a page that has kept nothing.」
beforeEach(() => localStorage.clear())

function setup() {
  const values: Record<string, number> = { zoom: 1, folds: 3, hue: 0 }
  const changes: Record<string, number>[] = []
  const errors: string[] = []
  const glyph = tweakElement({
    params: PARAMS,
    values,
    onChange: v => changes.push({ ...v }),
    onError: (where, e) => errors.push(`${where}: ${String(e)}`),
    onReset: () => {},
  })
  const panel = glyph.renderContent()
  const ranges = [...panel.querySelectorAll('input[type="range"]')] as HTMLInputElement[]
  const numbers = [...panel.querySelectorAll('.tweak-exact')] as HTMLElement[]
  return { values, changes, errors, glyph, panel, ranges, numbers }
}

function set(input: HTMLInputElement, value: string, event: 'input' | 'change') {
  input.value = value
  input.dispatchEvent(new Event(event))
}

describe('Tim: tweak is an element that opens as a window of tweaks', () => {
  test('it is the tweak element, and opens as a window', () => {
    const { glyph } = setup()
    expect(glyph.id).toBe('tweak')
    expect(glyph.title).toBe('tweak')
    expect(glyph.opensAs).toBe('window')
  })

  test('one slider and its exact number per tweak, at the current values', () => {
    const { ranges, numbers } = setup()
    expect(ranges.map(r => Number(r.value))).toEqual([1, 3, 0])
    expect(numbers.map(n => Number(n.textContent))).toEqual([1, 3, 0])
  })

  test('each slider carries its tweak range', () => {
    const { ranges } = setup()
    expect([ranges[1].min, ranges[1].max, ranges[1].step]).toEqual(['1', '6', '1'])
  })

  test('moving a slider changes the value and reports it', () => {
    const { values, changes, ranges, numbers } = setup()
    set(ranges[0], '2.5', 'input')
    expect(values.zoom).toBe(2.5)
    expect(numbers[0].textContent).toBe('2.5')
    expect(changes.at(-1)?.zoom).toBe(2.5)
  })

  test('tweaks are grouped under headings, in order', () => {
    const { panel } = setup()
    const headings = [...panel.querySelectorAll('.tweak-group')].map(h => h.textContent)
    expect(headings).toEqual(['shape', 'colour'])
  })

  test('tweak brings its own look: one style, placed before the host’s so the host can override it', () => {
    document.head.innerHTML = '<style id="host"></style>'
    setup()
    setup()
    const styles = document.head.querySelectorAll('style[data-tweak]')
    expect(styles.length).toBe(1)
    expect(document.head.firstElementChild).toBe(styles[0])
    // The glyph element's inline white-space: nowrap would otherwise keep a
    // long label from wrapping and run it under its slider.
    expect(styles[0].textContent).toContain('white-space: normal')
  })
})

describe('Jenny: opening tweak again reveals what was always there', () => {
  test('the panel is the same element every time it is shown, never rebuilt', () => {
    const { glyph, panel } = setup()
    expect(glyph.renderContent()).toBe(panel)
  })

  test('a change made while it was closed is still there when it opens', () => {
    const { glyph, values, ranges } = setup()
    set(ranges[0], '4', 'input')
    const again = glyph.renderContent()
    const zoom = again.querySelector('input[type="range"]') as HTMLInputElement
    expect(zoom.value).toBe('4')
    expect(values.zoom).toBe(4)
  })
})

describe('Jenny: what she tuned is there after a reload, with nothing to copy', () => {
  test('a change is kept, and a new tweak on the same page starts from it', () => {
    localStorage.clear()
    const first = setup()
    set(first.ranges[0], '3.2', 'input')
    const again = setup()
    expect(again.values.zoom).toBe(3.2)
    expect(again.ranges[0].value).toBe('3.2')
    expect(again.changes.at(-1)?.zoom).toBe(3.2)
  })

  test('there is nothing to copy', () => {
    const { panel } = setup()
    expect([...panel.querySelectorAll('button')].map(b => b.textContent)).not.toContain('copy')
  })

  test('what was kept is pulled into its range, and anything not a number is ignored', () => {
    // 「[Opus 5.5] Kept before there were profiles: it becomes the first one.」
    localStorage.setItem(`tweak:${location.pathname}`, JSON.stringify({ zoom: 99, folds: 'many' }))
    const { values } = setup()
    expect(values.zoom).toBe(5)
    expect(values.folds).toBe(3)
  })
})

// "and tweak should have profiles,"
// "and + should create new profile"
describe('Jenny: profiles', () => {
  const profileButtons = (panel: HTMLElement) => [...panel.querySelectorAll('.tweak-profiles button')] as HTMLButtonElement[]

  test('+ makes a new profile from what is tuned now, and it is the one in use', () => {
    const { panel, ranges, changes } = setup()
    set(ranges[0], '2', 'input')
    const before = changes.length
    profileButtons(panel).at(-1)!.click()
    expect(changes.length).toBe(before + 1)
    const buttons = profileButtons(panel)
    expect(buttons.map(b => b.textContent)).toEqual(['1', '2', '+'])
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true')
    expect(ranges[0].value).toBe('2')
  })

  test('each profile keeps its own values, and picking one brings them back', () => {
    const { panel, values, ranges } = setup()
    set(ranges[0], '2', 'input')
    profileButtons(panel).at(-1)!.click()
    set(ranges[0], '4', 'input')
    profileButtons(panel)[0].click()
    expect(values.zoom).toBe(2)
    expect(ranges[0].value).toBe('2')
    profileButtons(panel)[1].click()
    expect(values.zoom).toBe(4)
  })

  test('after a reload, the profiles and the one in use are there', () => {
    const first = setup()
    set(first.ranges[0], '2', 'input')
    profileButtons(first.panel).at(-1)!.click()
    set(first.ranges[0], '4', 'input')
    const again = setup()
    expect(again.values.zoom).toBe(4)
    expect(profileButtons(again.panel).slice(0, -1).map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
  })
})

// "make sure teranos/tweak uses the new elements"
describe('Jenny: the space and the text sizes in tweak are the package’s', () => {
  test('groups stand lg apart, the rows of one group md', () => {
    const { panel } = setup()
    expect(panel.dataset.gap).toBe('lg')
    const groups = [...panel.querySelectorAll('.tweak-rows')] as HTMLElement[]
    expect(groups.map(g => g.dataset.gap)).toEqual(['md', 'md'])
    expect(groups.map(g => g.querySelectorAll('.tweak-row').length)).toEqual([2, 1])
  })

  test('tweak’s own look says no gap, margin or text size', () => {
    for (const said of ['gap:', 'margin', 'font-size']) expect(TWEAK_CSS).not.toContain(said)
  })
})

// "you would think there are places where the checkbox is actually applicable"
describe('a tweak that is there or not is a box to tick', () => {
  const ticked = (onChange: (v: Record<string, number | boolean>) => void = () => {}) => {
    const errors: string[] = []
    const values: Record<string, number | boolean> = { rings: true }
    const element = tweakElement({ params: [{ key: 'rings', label: 'rings', group: 'shape', tick: true }], values, onChange, onError: (w, e) => errors.push(`${w}: ${(e as Error).message}`), onReset: () => { values.rings = true } })
    const panel = element.renderContent()
    document.body.replaceChildren(panel)
    return { values, panel, errors, box: panel.querySelector<HTMLInputElement>('[data-checkbox="tweak-rings"] input')! }
  }

  test('Tim: it is the package’s checkbox, its name after it, and a press changes the value', () => {
    localStorage.clear()
    const seen: unknown[] = []
    const { values, box } = ticked(v => seen.push(v.rings))
    expect([box.checked, box.nextElementSibling!.textContent]).toEqual([true, 'rings'])
    box.click()
    expect([values.rings, box.checked, seen]).toEqual([false, false, [false]])
  })

  test('Spike: what the page throws is said, and it is ticked as it was', () => {
    localStorage.clear()
    const { values, box, errors } = ticked(v => { if (!v.rings) throw new Error('the rings stay') })
    box.click()
    expect([values.rings, box.checked]).toEqual([true, true])
    expect(errors).toEqual(['tweak: rings could not be changed: the rings stay'])
  })

  test('Jenny: it is kept, and reset ticks it again', () => {
    localStorage.clear()
    ticked().box.click()
    const { values, box, panel } = ticked()
    expect([values.rings, box.checked]).toEqual([false, false])
    ;(panel.querySelector('.tweak-actions button') as HTMLButtonElement).click()
    expect([values.rings, box.checked]).toEqual([true, true])
  })
})

// "tweak now also has access to togle"
describe('Tim: a tweak that is on or off is a switch', () => {
  const WITH_SWITCH: Tweak[] = [
    { key: 'zoom', label: 'zoom', group: 'shape', min: 0.2, max: 5, step: 0.01 },
    { key: 'rings', label: 'rings', group: 'shape', on: 'shown', off: 'hidden' },
  ]
  const settled = () => new Promise(done => setTimeout(done, 0))

  function switched(onChange: (v: Record<string, number | boolean>) => void = () => {}) {
    const values: Record<string, number | boolean> = { zoom: 1, rings: true }
    const element = tweakElement({ params: WITH_SWITCH, values, onChange, onError: () => {}, onReset: () => { values.rings = true } })
    const panel = element.renderContent()
    const flip = panel.querySelector('[data-switch="tweak-rings"]') as HTMLButtonElement
    return { values, panel, flip }
  }

  test('it is the package’s switch, both ends written on it, at the current value', () => {
    const { flip } = switched()
    expect(flip.getAttribute('role')).toBe('switch')
    expect([...flip.querySelectorAll('[data-switch-end]')].map(e => e.textContent)).toEqual(['shown', 'hidden'])
    expect(flip.getAttribute('aria-checked')).toBe('true')
  })

  test('pressing it changes the value and reports it', async () => {
    const seen: (number | boolean)[] = []
    const { values, flip } = switched(v => seen.push(v.rings))
    flip.click()
    await settled()
    expect(values.rings).toBe(false)
    expect(seen).toEqual([false])
    expect(flip.getAttribute('aria-checked')).toBe('false')
  })

  test('it is kept: a new tweak on the same page starts from it', async () => {
    switched().flip.click()
    await settled()
    const again = switched()
    expect(again.values.rings).toBe(false)
    expect(again.flip.getAttribute('aria-checked')).toBe('false')
  })

  test('each profile keeps its own, and reset puts it back', async () => {
    const { values, panel, flip } = switched()
    const profile = (n: number) => ([...panel.querySelectorAll('.tweak-profiles button')] as HTMLButtonElement[]).at(n)!
    profile(-1).click()
    flip.click()
    await settled()
    profile(0).click()
    expect([values.rings, flip.getAttribute('aria-checked')]).toEqual([true, 'true'])
    profile(1).click()
    expect([values.rings, flip.getAttribute('aria-checked')]).toEqual([false, 'false'])
    ;(panel.querySelector('.tweak-actions button') as HTMLButtonElement).click()
    expect([values.rings, flip.getAttribute('aria-checked')]).toEqual([true, 'true'])
  })
})

describe('Spike: a switch that cannot do what it was pressed for', () => {
  const RINGS: Tweak[] = [{ key: 'rings', label: 'rings', group: 'shape', on: 'shown', off: 'hidden' }]

  test('what the page throws is said beside the switch, and the value is what it was', async () => {
    const values: Record<string, number | boolean> = { rings: true }
    const panel = tweakElement({
      params: RINGS, values, onError: () => {}, onReset: () => {},
      onChange: () => { throw new Error('the rings are not drawn yet') },
    }).renderContent()
    ;(panel.querySelector('[role="switch"]') as HTMLButtonElement).click()
    await new Promise(done => setTimeout(done, 0))
    expect(panel.querySelector('[data-switch-said]')?.textContent).toBe('the rings are not drawn yet')
    expect(values.rings).toBe(true)
    expect(localStorage.getItem(`tweak:${location.pathname}`)).toBeNull()
  })

  test('something kept that is not on or off is left out', () => {
    localStorage.setItem(`tweak:${location.pathname}`, JSON.stringify({ current: '1', profiles: { 1: { rings: 0.4 } } }))
    const values: Record<string, number | boolean> = { rings: true }
    tweakElement({ params: RINGS, values, onChange: () => {}, onError: () => {}, onReset: () => {} })
    expect(values.rings).toBe(true)
  })
})

// "not as profiles per se, but more like scenes"
// "it would change the tweak parameters as well."
const STAGE: TweakScene[] = [
  { name: 'specks', params: [{ key: 'many', label: 'how many', group: 'the dark', min: 0, max: 12, step: 1 }] },
  {
    name: 'lines',
    params: [
      { key: 'rows', label: 'rows', group: 'the dark', min: 1, max: 40, step: 1 },
      { key: 'dashed', label: 'drawn', group: 'the dark', on: 'dashed', off: 'whole' },
    ],
  },
]

type Staged = Record<string, number | boolean | string>

function staged(o: { scene?: string; onChange?: (v: Staged) => void; scenes?: TweakScene[] } = {}) {
  const values: Staged = { zoom: 1, folds: 3, hue: 0, many: 6, rows: 12, dashed: true }
  if (o.scene) values.scene = o.scene
  const changes: Staged[] = []
  const errors: string[] = []
  const panel = tweakElement({
    params: PARAMS,
    scenes: o.scenes ?? STAGE,
    values,
    onChange: v => {
      o.onChange?.(v)
      changes.push({ ...v })
    },
    onError: (where, e) => errors.push(`${where}: ${e instanceof Error ? e.message : String(e)}`),
    onReset: () => {},
  }).renderContent()
  const picks = () => [...panel.querySelectorAll('.tweak-scenes button')] as HTMLButtonElement[]
  const inUse = () => picks().map(b => b.getAttribute('aria-pressed'))
  const own = (name: string) => panel.querySelector(`.tweak-scene[data-scene='${name}']`) as HTMLElement
  const slider = (name: string) => own(name).querySelector('input') as HTMLInputElement
  const profile = (n: number) => ([...panel.querySelectorAll('.tweak-profiles button')] as HTMLButtonElement[]).at(n)!
  return { values, changes, errors, panel, picks, inUse, own, slider, profile }
}

describe('Jenny: scenes, each with tweaks of its own', () => {
  test('one press per scene, in order; a piece that names none is in the first', () => {
    const { values, picks, inUse } = staged()
    expect(picks().map(b => b.textContent)).toEqual(['specks', 'lines'])
    expect(values.scene).toBe('specks')
    expect(inUse()).toEqual(['true', 'false'])
  })

  test('a piece that names its scene is in it', () => {
    const { values, inUse } = staged({ scene: 'lines' })
    expect(values.scene).toBe('lines')
    expect(inUse()).toEqual(['false', 'true'])
  })

  test('only the tweaks of the scene in use are shown, under the scenes and above what every scene has', () => {
    const { panel, own } = staged()
    expect([own('specks').hidden, own('lines').hidden]).toEqual([false, true])
    expect([...panel.children].map(c => c.className || (c as HTMLElement).dataset.divider)).toEqual([
      'tweak-head', 'horizontal', 'tweak-scenes', 'tweak-scene', 'tweak-scene', 'tweak-rows', 'horizontal', 'tweak-rows', 'tweak-actions',
    ])
    expect(own('lines').querySelector('.tweak-group')?.textContent).toBe('the dark')
  })

  test('pressing a scene puts the piece in it, reports it, and shows its tweaks', () => {
    const { values, changes, picks, inUse, own } = staged()
    picks()[1].click()
    expect(values.scene).toBe('lines')
    expect(changes.at(-1)?.scene).toBe('lines')
    expect(inUse()).toEqual(['false', 'true'])
    expect([own('specks').hidden, own('lines').hidden]).toEqual([true, false])
  })

  test('a tweak of a scene moves its value like any other', () => {
    const { values, changes, picks, slider } = staged()
    picks()[1].click()
    set(slider('lines'), '20', 'input')
    expect(values.rows).toBe(20)
    expect(changes.at(-1)?.rows).toBe(20)
  })

  test('the scene and what was tuned in it are kept: a new tweak on the same page starts there', () => {
    const first = staged()
    first.picks()[1].click()
    set(first.slider('lines'), '20', 'input')
    const again = staged()
    expect([again.values.scene, again.values.rows]).toEqual(['lines', 20])
    expect(again.inUse()).toEqual(['false', 'true'])
    expect(again.own('lines').hidden).toBe(false)
  })

  test('each profile keeps its own scene, and picking one brings it back', () => {
    const { values, picks, inUse, profile } = staged()
    profile(-1).click()
    picks()[1].click()
    profile(0).click()
    expect([values.scene, inUse()]).toEqual(['specks', ['true', 'false']])
    profile(1).click()
    expect([values.scene, inUse()]).toEqual(['lines', ['false', 'true']])
  })

  test('a profile kept before there were scenes is in the scene the piece starts in', () => {
    localStorage.setItem(`tweak:${location.pathname}`, JSON.stringify({ current: '1', profiles: { 1: { zoom: 2 }, 2: { zoom: 4 } } }))
    const { values, picks, profile } = staged()
    expect([values.zoom, values.scene]).toEqual([2, 'specks'])
    picks()[1].click()
    profile(1).click()
    expect([values.zoom, values.scene]).toEqual([4, 'specks'])
    profile(0).click()
    expect([values.zoom, values.scene]).toEqual([2, 'lines'])
  })

  test('a piece with no scenes has no scene row, and no scene among its values', () => {
    const { panel, values } = setup()
    expect(panel.querySelector('.tweak-scenes')).toBeNull()
    expect('scene' in values).toBe(false)
  })
})

describe('Spike: a scene that is not there, or cannot be shown', () => {
  test('a scene that was kept and is no longer one is left out: the piece is in its own', () => {
    localStorage.setItem(`tweak:${location.pathname}`, JSON.stringify({ current: '1', profiles: { 1: { zoom: 2, scene: 'gone' } } }))
    const { values, inUse } = staged()
    expect([values.zoom, values.scene]).toEqual([2, 'specks'])
    expect(inUse()).toEqual(['true', 'false'])
  })

  test('what the piece throws on its way into a scene is said, it is in the scene it was in, and nothing is kept', () => {
    const { values, errors, picks, inUse, own } = staged({
      onChange: v => {
        if (v.scene === 'lines') throw new Error('the lines are not drawn yet')
      },
    })
    picks()[1].click()
    expect(errors).toEqual(['tweak: the scene lines could not be shown: the lines are not drawn yet'])
    expect(values.scene).toBe('specks')
    expect(inUse()).toEqual(['true', 'false'])
    expect([own('specks').hidden, own('lines').hidden]).toEqual([false, true])
    expect(localStorage.getItem(`tweak:${location.pathname}`)).toBeNull()
  })

  test('two tweaks with one key are said: they would move as one', () => {
    const { errors } = staged({
      scenes: [...STAGE, { name: 'rings', params: [{ key: 'rows', label: 'rings', group: 'the dark', min: 1, max: 9, step: 1 }] }],
    })
    expect(errors).toEqual(['tweak: more than one tweak has this key, so they move as one: rows'])
  })
})

describe('Jenny: she sees which profile and which scene she is in', () => {
  const look = (b: HTMLElement) => window.getComputedStyle(b).opacity

  test('the profile in use and the scene in use look pressed, the others do not', () => {
    const { panel, picks, profile } = staged()
    document.body.append(panel)
    profile(-1).click()
    expect([look(profile(0)), look(profile(1))]).toEqual(['0.6', '1'])
    expect(picks().map(look)).toEqual(['1', '0.6'])
    picks()[1].click()
    expect(picks().map(look)).toEqual(['0.6', '1'])
    panel.remove()
  })
})

// "this way the parameters you choose are all consequential"
function attended(onAt?: (key: string | null) => void) {
  const told: (string | null)[] = []
  const errors: string[] = []
  const panel = tweakElement({
    params: [...PARAMS, { key: 'dashed', label: 'drawn', group: 'colour', on: 'dashed', off: 'whole' }],
    values: { zoom: 1, folds: 3, hue: 0, dashed: true },
    onChange: () => {},
    onError: (where, e) => errors.push(`${where}: ${e instanceof Error ? e.message : String(e)}`),
    onReset: () => {},
    onAt: onAt ?? (key => told.push(key)),
  }).renderContent()
  const page = document.createElement('main')
  document.body.append(page, panel)
  const sliders = [...panel.querySelectorAll('input[type="range"]')] as HTMLInputElement[]
  const pointer = (on: Element, type: string, pointerType = 'mouse') =>
    on.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerType }))
  const done = () => {
    page.remove()
    panel.remove()
  }
  return { told, errors, panel, page, sliders, pointer, done }
}

describe('Jenny: the page is told which tweak she is at', () => {
  test('the pointer over a row is at its tweak, and over anything else at none', () => {
    const { told, panel, page, sliders, pointer, done } = attended()
    pointer(sliders[0], 'pointerover')
    pointer(sliders[2], 'pointerover')
    pointer(panel.querySelector('.tweak-group')!, 'pointerover')
    pointer(sliders[1], 'pointerover')
    pointer(page, 'pointerover')
    expect(told).toEqual(['zoom', 'hue', null, 'folds', null])
    done()
  })

  test('a switch is a tweak she can be at like any other', () => {
    const { told, panel, pointer, done } = attended()
    pointer(panel.querySelector("[data-tweak-key='dashed'] span")!, 'pointerover')
    expect(told).toEqual(['dashed'])
    done()
  })

  test('a slider she drags is hers while the pointer strays off it, and let go she is where the pointer is', () => {
    const { told, page, sliders, pointer, done } = attended()
    pointer(sliders[0], 'pointerover')
    pointer(sliders[0], 'pointerdown')
    pointer(sliders[1], 'pointerover')
    pointer(page, 'pointerover')
    expect(told).toEqual(['zoom'])
    pointer(page, 'pointerup')
    expect(told).toEqual(['zoom', null])
    done()
  })

  test('a finger that lifts is at none', () => {
    const { told, sliders, pointer, done } = attended()
    pointer(sliders[2], 'pointerover', 'touch')
    pointer(sliders[2], 'pointerdown', 'touch')
    pointer(sliders[2], 'pointerup', 'touch')
    expect(told).toEqual(['hue', null])
    done()
  })

  test('keys that move a slider put her at it, until they go elsewhere', () => {
    const { told, sliders, done } = attended()
    sliders[1].value = '4'
    sliders[1].dispatchEvent(new Event('input', { bubbles: true }))
    sliders[1].dispatchEvent(new Event('focusout', { bubbles: true }))
    expect(told).toEqual(['folds', null])
    done()
  })

  test('she is told once for as long as she stays', () => {
    const { told, panel, sliders, pointer, done } = attended()
    pointer(sliders[0], 'pointerover')
    pointer(panel.querySelector("[data-tweak-key='zoom'] span")!, 'pointerover')
    pointer(sliders[0], 'pointerover')
    expect(told).toEqual(['zoom'])
    done()
  })
})

describe('Spike: a page that cannot show what she is at', () => {
  test('what the page throws is said, and she is told of the next one', () => {
    const seen: (string | null)[] = []
    const { errors, sliders, pointer, done } = attended(key => {
      seen.push(key)
      if (key === 'zoom') throw new Error('no such step')
    })
    pointer(sliders[0], 'pointerover')
    pointer(sliders[2], 'pointerover')
    expect(errors).toEqual(['tweak: the page could not be told the person is at zoom: no such step'])
    expect(seen).toEqual(['zoom', 'hue'])
    done()
  })
})

// "All of them are just crammed together on like the same thing."
// "the normal Tweak window to be like the entry point"
// "all the scene things should go in there, and then all the card things should be in its own thing"
describe('each thing has its own tweaks', () => {
  const n = (key: string, group: string, of?: string) => ({ key, label: key, group, min: 0, max: 10, step: 1, ...(of ? { of } : {}) })
  const made = (more: object = {}) => {
    localStorage.clear()
    const values: Record<string, number | boolean | string> = { round: 1, tall: 2, row: 3, haze: 4, drift: 5, near: 6 }
    const went: (string | null)[] = []
    const panel = tweakElement({
      params: [n('haze', 'light', 'scene'), n('round', '', 'card'), n('tall', 'bars', 'card'), n('row', '', 'list')],
      scenes: [{ name: 'mist', params: [n('drift', '')] }, { name: 'lines', params: [n('near', '')] }],
      values, onChange() {}, onError() {}, onReset() {}, onIn: (name: string | null) => went.push(name), ...more,
    }).renderContent()
    document.body.replaceChildren(panel)
    const things = () => [...panel.querySelectorAll<HTMLButtonElement>('.tweak-things button')]
    const seen = () => [...panel.querySelectorAll<HTMLElement>('[data-tweak-key]')].filter(r => !r.closest('[hidden]')).map(r => r.dataset.tweakKey!)
    return { values, went, panel, things, seen, into: (name: string) => things().find(b => b.textContent === name)!.click() }
  }
  const swipe = (on: Element, dx: number, dy = 0) => {
    const touch = (type: string, x: number, y: number) => {
      const ev = new Event(type, { bubbles: true }) as Event & Record<string, unknown>
      const at = [{ clientX: x, clientY: y }]
      Object.assign(ev, { touches: type === 'touchend' ? [] : at, changedTouches: at })
      on.dispatchEvent(ev)
    }
    touch('touchstart', 100, 100)
    touch('touchend', 100 + dx, 100 + dy)
  }

  test('Tim: it opens on the things there are, each once, and no slider', () => {
    const { things, seen, panel } = made()
    expect(things().map(b => b.textContent)).toEqual(['scene', 'card', 'list'])
    expect(seen()).toEqual([])
    expect(panel.querySelector('.tweak-scenes')!.closest('[hidden]')).not.toBeNull()
  })

  // "It's not utilizing space really." / "can't we use the new divider"
  test('Tim: the things stand two beside each other, a line between the rows and between the two', () => {
    const { panel } = made()
    const list = panel.querySelector('.tweak-things')!
    expect([...list.querySelectorAll('.tweak-pair')].map(r => [...r.querySelectorAll('button')].map(b => b.textContent))).toEqual([['scene', 'card'], ['list']])
    expect([...list.children].map(e => (e as HTMLElement).dataset.divider ?? 'pair')).toEqual(['pair', 'horizontal', 'pair'])
    expect(list.querySelectorAll('.tweak-pair [data-divider="vertical"]').length).toBe(1)
  })

  test('Tim: anywhere in its half of the row goes into it, not only on its name', () => {
    const { panel, seen, went } = made()
    ;(panel.querySelectorAll('.tweak-cell')[1] as HTMLElement).click()
    expect(seen()).toEqual(['round', 'tall'])
    expect(went).toEqual(['card'])
  })

  test('Tim: inside a thing its name is on the line of the profiles, and a line stands between its groups', () => {
    const { panel, into } = made()
    into('card')
    expect([...panel.querySelectorAll<HTMLElement>('.tweak-head button')].filter(b => !b.closest('[hidden]')).map(b => b.textContent)).toEqual(['card', '1', '+'])
    const place = [...panel.querySelectorAll<HTMLElement>('.tweak-place')].find(p => !p.hidden)!
    expect([...place.children].map(e => (e as HTMLElement).dataset.divider ?? 'rows')).toEqual(['rows', 'horizontal', 'rows'])
  })

  test('Tim: a press goes into one thing, and shows that thing and nothing else', () => {
    const { into, seen, went, panel } = made()
    into('card')
    expect(seen()).toEqual(['round', 'tall'])
    expect(panel.querySelector('.tweak-things')!.closest('[hidden]')).not.toBeNull()
    expect(went).toEqual(['card'])
  })

  test('Tim: the scenes and what is of the scene in use are in the scene', () => {
    const { into, seen, panel } = made()
    into('scene')
    expect(panel.querySelector('.tweak-scenes')!.closest('[hidden]')).toBeNull()
    expect(seen()).toEqual(['drift', 'haze'])
    ;([...panel.querySelectorAll<HTMLButtonElement>('.tweak-scenes button')].find(b => b.textContent === 'lines')!).click()
    expect(seen()).toEqual(['near', 'haze'])
  })

  test('Tim: swiped left to right it comes out again', () => {
    const { into, seen, panel, went } = made()
    into('list')
    swipe(panel.querySelector('[data-tweak-key="row"] span')!, 90)
    expect(seen()).toEqual([])
    expect(went).toEqual(['list', null])
  })

  test('Tim: swiped in the empty room under the tweaks it comes out too', () => {
    const { into, seen, panel } = made()
    into('list')
    const element = document.createElement('div')
    element.dataset.form = 'panel'
    panel.replaceWith(element)
    element.append(panel)
    swipe(element, 90)
    expect(seen()).toEqual([])
    element.remove()
    into('list')
    swipe(document.body, 90)
    expect(seen()).toEqual(['row'])
  })

  test('Spike: a slider moved left to right is a slider, and up, down or right to left goes nowhere', () => {
    const { into, seen, panel } = made()
    into('list')
    swipe(panel.querySelector('[data-tweak-key="row"] input')!, 90)
    const name = panel.querySelector('[data-tweak-key="row"] span')!
    swipe(name, -90)
    swipe(name, 70, 90)
    swipe(name, 20)
    expect(seen()).toEqual(['row'])
  })

  test('Spike: with a mouse there is no swipe, so the name of the thing goes out', () => {
    const { into, seen, panel } = made()
    into('card')
    const name = [...panel.querySelectorAll<HTMLButtonElement>('.tweak-out')].find(b => !b.closest('[hidden]'))!
    expect(name.textContent).toBe('card')
    name.click()
    expect(seen()).toEqual([])
  })

  test('Spike: tweaks that are of nothing are all on one, as they were', () => {
    const { things, seen } = made({ params: [n('round', 'card'), n('row', 'list')], scenes: undefined })
    expect(things()).toEqual([])
    expect(seen()).toEqual(['round', 'row'])
  })

  test('Jenny: a profile picked inside a thing shows that thing as the profile has it, and stays there', () => {
    const { into, seen, panel, values } = made()
    into('card')
    ;[...panel.querySelectorAll<HTMLButtonElement>('.tweak-profiles button')].find(b => b.textContent === '+')!.click()
    const slider = panel.querySelector<HTMLInputElement>('[data-tweak-key="round"] input')!
    slider.value = '9'
    slider.dispatchEvent(new Event('input', { bubbles: true }))
    ;[...panel.querySelectorAll<HTMLButtonElement>('.tweak-profiles button')].find(b => b.textContent === '1')!.click()
    expect(values.round).toBe(1)
    expect(seen()).toEqual(['round', 'tall'])
  })

  // "when I open Tweak on the phone, it opens for the bottom half of the phone screen"
  test('Jenny: under a finger it is a panel however little its entry holds, and with a mouse a window', () => {
    const had = window.matchMedia
    const options = { params: PARAMS, values: { zoom: 1, folds: 3, hue: 0 }, onChange() {}, onError() {}, onReset() {} }
    try {
      for (const [points, opens] of [['coarse', 'panel'], ['fine', 'window']] as const) {
        window.matchMedia = ((query: string) => ({ matches: query.includes(`pointer: ${points}`) })) as unknown as typeof window.matchMedia
        expect(tweakElement(options).opensAs).toBe(opens)
      }
    } finally {
      window.matchMedia = had
    }
  })
})
