import type { Kept, TweakOptions, TweakStore, TweakValues } from './tweak'
import { browserStore, profilesOf, startScene } from './tweak'

// "somehow possible to lock it in what i set it to ?"
// "would you not say that Claude artifacts and tweak would be a natural combo to support well?"
// 「[Opus 5.6] tweak on a Claude artifact. What is tuned is kept in the artifact's database, where Claude reads and writes it too;」
// 「[Opus 5.6] lock saves it into the artifact as a file of the page's own, so everyone who opens the page gets it, signed in or not.」
// 「[Opus 5.6] The page puts that file first and starts from it: { ...START, ...globalThis.tweakLocked }.」
// 「[Opus 5.6] It declares: { artifact: {}, db: { rules: [{ path: 'tweak', read: 'owner', write: 'owner' }] } }.」

export const LOCKED_FILE = 'tweak-locked.js'

/** 「[Opus 5.6] ms after the last move that a burst of moves is written, once.」 */
const PAUSE_MS = 500
/** 「[Opus 5.6] ms the artifact has to answer the first read.」 */
const ANSWER_MS = 10000

interface Snapshot { exists: boolean; data(): unknown; metadata: { fromCache: boolean; hasPendingWrites: boolean } }
interface Doc {
  get(): Promise<Snapshot>
  set(body: unknown): Promise<void>
  onSnapshot(next: (s: Snapshot) => void, error: (e: unknown) => void): () => void
}
interface ClaudeHere {
  use(name: 'user'): Promise<{ isOwner(): Promise<boolean> } | null>
  use(name: 'db'): Promise<{ doc(path: string): Doc } | null>
  use(name: 'artifact'): Promise<{ publish(files: Record<string, string>): Promise<unknown> } | null>
}

export type ArtifactTweakOptions<V extends TweakValues = TweakValues> =
  Omit<TweakOptions<V>, 'onReset' | 'onLock' | 'locked' | 'store' | 'keep'> & { keep: string }

// 「[Opus 5.6] The runtime rejects with { code, message }, not an Error: said whole, it has both.」
const whole = (e: unknown): Error => {
  if (e instanceof Error) return e
  const said = e as { code?: string; message?: string } | null
  return new Error(said?.code ? `${said.code}: ${said.message ?? ''}` : String(e))
}

// 「[Opus 5.6] The store may hand keys back in another order; what is said is the same.」
const said = (value: unknown): string => JSON.stringify(value, (_, v) =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)

function artifactStore(doc: Doc, first: unknown, onError: TweakOptions['onError']): TweakStore & { flush(): Promise<void> } {
  let known = said(first)
  let waiting: Kept | null = null
  let sending: Promise<void> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const send = async (): Promise<void> => {
    while (waiting) {
      const body = waiting
      waiting = null
      try {
        await doc.set(body)
      } catch (e) {
        onError('tweak: the artifact did not keep what was tuned', whole(e))
      }
    }
  }
  // 「[Opus 5.6] One write at a time.」
  const flush = (): Promise<void> => {
    clearTimeout(timer)
    sending ??= send().finally(() => { sending = null })
    return sending
  }
  return {
    read: () => first,
    write(kept) {
      waiting = structuredClone(kept)
      known = said(waiting)
      clearTimeout(timer)
      timer = setTimeout(flush, PAUSE_MS)
    },
    // 「[Opus 5.6] What someone else wrote. While something of hers waits or is on its way, hers is the newer.」
    watch(next) {
      doc.onSnapshot(snap => {
        if (!snap.exists || snap.metadata.fromCache || snap.metadata.hasPendingWrites || waiting || sending) return
        const now = said(snap.data())
        if (now === known) return
        known = now
        next(snap.data())
      }, e => onError('tweak: the artifact no longer says what changes', whole(e)))
    },
    flush,
  }
}

/** 「[Opus 5.6] What tweak needs on this page for whoever is looking: null when it is not theirs to tune.」 */
export async function tweakForArtifact<V extends TweakValues>(options: ArtifactTweakOptions<V>): Promise<TweakOptions | null> {
  const o = options as unknown as ArtifactTweakOptions
  startScene(o)
  // "the fixed one would be just like a profile in tweak terms"
  // 「[Opus 5.6] A piece that brings profiles has each of them locked by itself, and the file has them all by name:」
  // 「[Opus 5.6] the page starts from { ...PROFILES, ...globalThis.tweakLocked }.」
  const brought = profilesOf(o)
  const each = Object.keys(brought).length ? brought : null
  let locked: TweakValues = { ...o.values }
  const lockedAs = (profile: string): TweakValues | undefined => (each ? each[profile] : locked)
  const browser = browserStore(o.keep, o.onError)
  const here: TweakOptions = {
    ...o,
    store: browser,
    // 「[Opus 5.6] A profile that was never locked goes back to the one the piece starts in.」
    onReset: profile => { Object.assign(o.values, lockedAs(profile) ?? Object.values(each!)[0]); o.onChange(o.values) },
  }
  const claude = (globalThis as { claude?: ClaudeHere }).claude
  if (!claude) return here
  if (!((await (await claude.use('user'))?.isOwner()) ?? false)) return null

  let flush = async () => {}
  try {
    const db = await claude.use('db')
    if (!db) throw new Error('this view has no database')
    const doc = db.doc(`tweak/${o.keep}`)
    let late: ReturnType<typeof setTimeout> | undefined
    const snap = await Promise.race([
      doc.get(),
      new Promise<never>((_, no) => { late = setTimeout(() => no(new Error(`no answer in ${ANSWER_MS / 1000} seconds`)), ANSWER_MS) }),
    ]).finally(() => clearTimeout(late))
    // 「[Opus 5.6] Nothing in the artifact yet: what this browser kept before is where it starts. Written with the next change, not now.」
    const store = artifactStore(doc, snap.exists ? snap.data() : browser.read(), o.onError)
    flush = store.flush
    here.store = store
  } catch (e) {
    o.onError('tweak: the artifact cannot be reached; what is tuned is kept in this browser', whole(e))
  }

  const self = await claude.use('artifact')
  if (self) {
    here.locked = lockedAs
    here.onLock = async (values, profile) => {
      const lock = { ...values }
      await flush()
      try {
        await self.publish({ [LOCKED_FILE]: `globalThis.tweakLocked = ${JSON.stringify(each ? { ...each, [profile]: lock } : lock)}\n` })
      } catch (e) {
        throw whole(e)
      }
      if (each) each[profile] = lock
      else locked = lock
    }
  }
  return here
}
