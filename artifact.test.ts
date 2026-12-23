import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { LOCKED_FILE, tweakForArtifact } from './artifact'
import { type Tweak, type TweakScene, tweakElement } from './tweak'

// "somehow possible to lock it in what i set it to ?"
// "would you not say that Claude artifacts and tweak would be a natural combo to support well?"

const PARAMS: Tweak[] = [
  { key: 'glow', label: 'glow', group: 'laye', min: 0, max: 1, step: 0.01 },
  { key: 'specks', label: 'specks', group: 'laye', on: 'shown', off: 'hidden' },
]
type Snap = { exists: boolean; data(): unknown; metadata: { fromCache: boolean; hasPendingWrites: boolean } }
const wait = (ms = 0) => new Promise(done => setTimeout(done, ms))

// 「[Opus 5.6] An artifact as its runtime contract describes it: who looks, one store, and files it saves into itself.」
function artifact(o: { owner?: boolean; stored?: unknown; publish?: (files: Record<string, string>) => Promise<unknown> } = {}) {
  const store = new Map<string, unknown>()
  if (o.stored) store.set('tweak/laye', o.stored)
  const heard: ((s: Snap) => void)[] = []
  const files: Record<string, string>[] = []
  const writes: unknown[] = []
  const snap = (path: string): Snap => ({ exists: store.has(path), data: () => store.get(path), metadata: { fromCache: false, hasPendingWrites: false } })
  const has: Record<string, unknown> = {
    user: { isOwner: async () => o.owner ?? true },
    db: {
      doc: (path: string) => ({
        get: async () => snap(path),
        set: async (body: unknown) => { writes.push(body); store.set(path, body); for (const h of heard) h(snap(path)) },
        onSnapshot: (next: (s: Snap) => void) => { heard.push(next); next(snap(path)); return () => {} },
      }),
    },
    artifact: { publish: o.publish ?? (async (f: Record<string, string>) => { files.push(f); return { version: 'v2' } }) },
  }
  ;(globalThis as any).claude = { use: async (name: string) => has[name] ?? null }
  return { files, writes, said: (body: unknown) => { store.set('tweak/laye', body); for (const h of heard) h(snap('tweak/laye')) } }
}

async function opened(values: Record<string, number | boolean> = { glow: 0.5, specks: true }) {
  const changes: Record<string, number | boolean>[] = []
  const errors: string[] = []
  const o = await tweakForArtifact({ keep: 'laye', params: PARAMS, values, onChange: v => changes.push({ ...v }), onError: (w, e) => errors.push(`${w}: ${e}`) })
  const panel = o && tweakElement(o).renderContent()
  if (panel) document.body.append(panel)
  const press = (id: string) => panel!.querySelector(`[data-press="tweak-${id}"], [data-switch="tweak-${id}"]`) as HTMLButtonElement
  const glow = () => panel!.querySelector('input[type="range"]') as HTMLInputElement
  const move = (to: string) => { glow().value = to; glow().dispatchEvent(new Event('input')) }
  return { values, changes, errors, panel, press, glow, move }
}

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '' })
afterEach(() => { delete (globalThis as any).claude })

describe('Tim: tweak on an artifact', () => {
  test('what is tuned is kept in the artifact, once for a burst of moves', async () => {
    const a = artifact()
    const t = await opened()
    for (const to of ['0.6', '0.7', '0.8']) t.move(to)
    await wait(700)
    expect(a.writes).toEqual([{ current: '1', profiles: { 1: { glow: 0.8, specks: true } } }])
    expect(t.errors).toEqual([])
  })

  test('it comes back from the artifact in a browser that never saw it', async () => {
    artifact({ stored: { current: '2', profiles: { 1: { glow: 0.1 }, 2: { glow: 0.9, specks: false } } } })
    const t = await opened()
    expect(t.values).toEqual({ glow: 0.9, specks: false })
  })

  test('lock writes what is tuned into the page’s own file, and is then held: that is what is locked', async () => {
    const a = artifact()
    const t = await opened()
    expect(t.press('lock').getAttribute('aria-checked')).toBe('true')
    t.move('0.25')
    expect(t.press('lock').getAttribute('aria-checked')).toBe('false')
    t.press('lock').click()
    await wait(20)
    expect(a.files).toEqual([{ [LOCKED_FILE]: 'globalThis.tweakLocked = {"glow":0.25,"specks":true}\n' }])
    expect(t.press('lock').getAttribute('aria-checked')).toBe('true')
    // 「[Opus 5.6] The draft is kept before the lock, so a page that reloads because of it comes back the same.」
    expect(a.writes.length).toBe(1)
  })

  test('reset goes back to what is locked', async () => {
    artifact()
    const t = await opened()
    t.move('0.25')
    t.press('lock').click()
    await wait(20)
    t.move('0.9')
    t.press('reset').click()
    expect(t.values.glow).toBe(0.25)
    expect(t.changes.at(-1)?.glow).toBe(0.25)
    expect(t.glow().value).toBe('0.25')
  })
})

describe('Spike: who else looks, and what fails', () => {
  test('someone who does not own it sees no tweak', async () => {
    artifact({ owner: false })
    expect((await opened()).panel).toBeNull()
  })

  test('a lock the artifact refuses is said beside the press, whole, and is not held as locked', async () => {
    artifact({ publish: async () => { throw { code: 'capability_disabled', message: 'the artifact is shared publicly' } } })
    const t = await opened()
    t.move('0.25')
    t.press('lock').click()
    await wait(20)
    expect(t.panel!.textContent).toContain('capability_disabled: the artifact is shared publicly')
    expect(t.press('lock').getAttribute('aria-checked')).toBe('false')
  })

  test('a page that is no artifact keeps in the browser, and has no lock', async () => {
    const t = await opened()
    expect(t.press('lock')).toBeNull()
    t.move('0.3')
    expect(localStorage.getItem('tweak:laye')).toContain('0.3')
  })
})

describe('Jenny: she and Claude tune the same page', () => {
  test('what is written to the artifact from elsewhere moves her sliders, and is not written back', async () => {
    const a = artifact()
    const t = await opened()
    a.said({ current: '1', profiles: { 1: { glow: 0.33, specks: false } } })
    expect(t.values).toEqual({ glow: 0.33, specks: false })
    expect(t.glow().value).toBe('0.33')
    await wait(700)
    expect(a.writes).toEqual([])
  })

  test('what arrives while she is moving a slider does not take it from her', async () => {
    const a = artifact()
    const t = await opened()
    t.move('0.8')
    a.said({ current: '1', profiles: { 1: { glow: 0.1, specks: true } } })
    expect(t.values.glow).toBe(0.8)
  })

  test('what her browser kept before the artifact did is where she starts', async () => {
    localStorage.setItem('tweak:laye', JSON.stringify({ current: '1', profiles: { 1: { glow: 0.77, specks: true } } }))
    artifact()
    expect((await opened()).values.glow).toBe(0.77)
  })
})

// "not as profiles per se, but more like scenes"
// "it would change the tweak parameters as well."
describe('Jenny: the scene she locks is the one everyone gets', () => {
  const STAGE: TweakScene[] = [
    { name: 'specks', params: [{ key: 'many', label: 'how many', group: 'the dark', min: 0, max: 12, step: 1 }] },
    { name: 'lines', params: [{ key: 'rows', label: 'rows', group: 'the dark', min: 1, max: 40, step: 1 }] },
  ]
  async function staged() {
    const values: Record<string, number | boolean | string> = { glow: 0.5, specks: true, many: 6, rows: 12 }
    const errors: string[] = []
    const o = await tweakForArtifact({ keep: 'laye', params: PARAMS, scenes: STAGE, values, onChange: () => {}, onError: (w, e) => errors.push(`${w}: ${e}`) })
    const panel = tweakElement(o!).renderContent()
    document.body.append(panel)
    const press = (id: string) => panel.querySelector(`[data-press='tweak-${id}'], [data-switch='tweak-${id}']`) as HTMLButtonElement
    const pick = (n: number) => ([...panel.querySelectorAll('.tweak-scenes button')] as HTMLButtonElement[])[n]
    return { values, errors, press, pick }
  }

  test('a page that names no scene is locked in the first, and the lock is held from the start', async () => {
    artifact()
    const t = await staged()
    expect(t.values.scene).toBe('specks')
    expect(t.press('lock').getAttribute('aria-checked')).toBe('true')
  })

  test('another scene is not what is locked; lock writes the scene and the tweaks of every scene into the file of the page', async () => {
    const a = artifact()
    const t = await staged()
    t.pick(1).click()
    expect(t.press('lock').getAttribute('aria-checked')).toBe('false')
    t.press('lock').click()
    await wait(20)
    expect(a.files).toEqual([{ [LOCKED_FILE]: `globalThis.tweakLocked = ${JSON.stringify({ glow: 0.5, specks: true, many: 6, rows: 12, scene: 'lines' })}\n` }])
    expect(t.press('lock').getAttribute('aria-checked')).toBe('true')
    expect(t.errors).toEqual([])
  })

  test('the scene is kept in the artifact with the rest, and reset goes back to the locked one', async () => {
    const a = artifact()
    const t = await staged()
    t.pick(1).click()
    await wait(700)
    expect(a.writes).toEqual([{ current: '1', profiles: { 1: { glow: 0.5, specks: true, many: 6, rows: 12, scene: 'lines' } } }])
    t.press('reset').click()
    expect(t.values.scene).toBe('specks')
    expect(t.pick(0).getAttribute('aria-pressed')).toBe('true')
  })
})

// "so i can tweak both the QNTX and Laye circle buttons."
// "well, the fixed one would be just like a profile in tweak terms"
describe('Tim: the profiles a piece brings', () => {
  const FIXED = { laye: { glow: 0.77, specks: true }, QNTX: { glow: 0.1, specks: false } }
  async function brought() {
    const values: Record<string, number | boolean> = { glow: 0, specks: false }
    const errors: string[] = []
    const o = await tweakForArtifact({ keep: 'laye', params: PARAMS, profiles: FIXED, values, onChange: () => {}, onError: (w, e) => errors.push(`${w}: ${e}`) })
    const panel = tweakElement(o!).renderContent()
    document.body.append(panel)
    const names = () => ([...panel.querySelectorAll('.tweak-profiles button')] as HTMLButtonElement[])
    const pick = (name: string) => names().find(b => b.textContent === name)!.click()
    const press = (id: string) => panel.querySelector(`[data-press='tweak-${id}'], [data-switch='tweak-${id}']`) as HTMLButtonElement
    const move = (to: string) => { const r = panel.querySelector('input[type="range"]') as HTMLInputElement; r.value = to; r.dispatchEvent(new Event('input')) }
    return { values, errors, names, pick, press, move }
  }

  test('they are there by name, it starts in the first, and nothing is written by looking', async () => {
    const a = artifact()
    const t = await brought()
    expect(t.names().map(b => b.textContent)).toEqual(['laye', 'QNTX', '+'])
    expect(t.values).toEqual(FIXED.laye)
    expect(t.press('lock').getAttribute('aria-checked')).toBe('true')
    await wait(700)
    expect(a.writes).toEqual([])
  })

  test('each is tuned by itself, and reset gives each its own back', async () => {
    artifact()
    const t = await brought()
    t.move('0.5')
    t.pick('QNTX')
    expect(t.values).toEqual(FIXED.QNTX)
    t.move('0.2')
    t.pick('laye')
    expect(t.values.glow).toBe(0.5)
    t.pick('QNTX')
    expect(t.values.glow).toBe(0.2)
    t.press('reset').click()
    expect(t.values).toEqual(FIXED.QNTX)
    t.pick('laye')
    expect(t.values.glow).toBe(0.5)
    expect(FIXED.laye.glow).toBe(0.77)
  })

  test('lock locks the one in use and leaves the other as it is', async () => {
    const a = artifact()
    const t = await brought()
    t.pick('QNTX')
    t.move('0.2')
    t.press('lock').click()
    await wait(20)
    expect(a.files).toEqual([{ [LOCKED_FILE]: `globalThis.tweakLocked = ${JSON.stringify({ laye: FIXED.laye, QNTX: { glow: 0.2, specks: false } })}\n` }])
    expect(t.press('lock').getAttribute('aria-checked')).toBe('true')
    t.pick('laye')
    expect(t.press('lock').getAttribute('aria-checked')).toBe('true')
    expect(t.errors).toEqual([])
  })

  test('one made with + stands after them, and reset takes it to the first', async () => {
    artifact()
    const t = await brought()
    t.pick('QNTX')
    t.pick('+')
    expect(t.names().map(b => b.textContent)).toEqual(['laye', 'QNTX', '3', '+'])
    expect(t.values).toEqual(FIXED.QNTX)
    t.press('reset').click()
    expect(t.values).toEqual(FIXED.laye)
  })

  test('what was kept before the piece brought any is still there, beside them', async () => {
    artifact({ stored: { current: '1', profiles: { 1: { glow: 0.33, specks: true } } } })
    const t = await brought()
    expect(t.names().map(b => b.textContent)).toEqual(['laye', 'QNTX', '1', '+'])
    expect(t.values.glow).toBe(0.33)
  })
})

// "for the lock i would like it if it was a toggle, and when i change the toggle should spring back to indicate unsaved, or unlocked state."
describe('Tim: the lock is a toggle', () => {
  test('a change springs it back to unlocked, and tuning back to what is locked locks it again', async () => {
    const a = artifact()
    const t = await opened()
    const lock = () => [t.press('lock').getAttribute('role'), t.press('lock').getAttribute('aria-checked')]
    expect(lock()).toEqual(['switch', 'true'])
    t.move('0.25')
    expect(lock()).toEqual(['switch', 'false'])
    t.move('0.5')
    expect(lock()).toEqual(['switch', 'true'])
    expect(a.files).toEqual([])
  })

  test('flipping it while nothing is unsaved leaves it locked, and writes nothing', async () => {
    const a = artifact()
    const t = await opened()
    t.press('lock').click()
    await wait(20)
    expect(t.press('lock').getAttribute('aria-checked')).toBe('true')
    expect(a.files).toEqual([])
  })

  test('what is moved while it is being locked is not locked', async () => {
    let done = () => {}
    artifact({ publish: () => new Promise<void>(ok => { done = ok }) })
    const t = await opened()
    t.move('0.25')
    t.press('lock').click()
    await wait(20)
    t.move('0.3')
    done()
    await wait(20)
    expect(t.press('lock').getAttribute('aria-checked')).toBe('false')
  })
})

describe('Spike: a profile that leaves something out', () => {
  const some = async (profiles: Record<string, Record<string, number | boolean>>, stored?: unknown) => {
    artifact({ stored })
    const values: Record<string, number | boolean> = { glow: 0, specks: false }
    const o = await tweakForArtifact({ keep: 'laye', params: PARAMS, profiles, values, onChange: () => {}, onError: () => {} })
    const panel = tweakElement(o!).renderContent()
    return { values, o: o!, pick: (name: string) => ([...panel.querySelectorAll('.tweak-profiles button')] as HTMLButtonElement[]).find(b => b.textContent === name)!.click() }
  }

  test('has it as the piece starts, on reset too', async () => {
    const t = await some({ laye: { glow: 0.77 } })
    t.values.specks = true
    t.o.onReset('laye')
    expect(t.values).toEqual({ glow: 0.77, specks: false })
  })

  test('has it as the piece starts, whatever was kept and whatever the first one says', async () => {
    const t = await some({ laye: { glow: 0.77, specks: true }, QNTX: { glow: 0.1 } }, { current: '1', profiles: { 1: { glow: 0.33, specks: true } } })
    t.pick('QNTX')
    expect(t.values).toEqual({ glow: 0.1, specks: false })
  })

  test('kept before the piece had a number, it has that number as the piece brings it, not as the other profile has it', async () => {
    const t = await some({ laye: { glow: 0.77, specks: true }, QNTX: { glow: 0.1, specks: false } }, { current: 'laye', profiles: { laye: { glow: 0.5, specks: true }, QNTX: { glow: 0.2 } } })
    expect(t.values).toEqual({ glow: 0.5, specks: true })
    t.pick('QNTX')
    expect(t.values).toEqual({ glow: 0.2, specks: false })
  })

  test('no profiles at all is a piece without them: reset goes back to where it started', async () => {
    const t = await some({})
    t.values.glow = 0.9
    t.o.onReset('1')
    expect(t.values).toEqual({ glow: 0, specks: false })
  })
})
