import { configureElements, tray } from '@jsr/teranos__elements'
import { type ArtifactTweakOptions, tweakForArtifact } from './artifact'
import { type TweakOptions, type TweakValues, tweakElement } from './tweak'

// 「[Opus 5.6] tweak on a page that has nothing else on elements: the tray, tweak in it, and whether it was open, kept.」
export function tweakPage<V extends TweakValues>(o: TweakOptions<V>): void {
  const where = `tweak-open:${o.keep ?? location.pathname}`
  const say = (open: boolean) => {
    try {
      localStorage.setItem(where, String(open))
    } catch (e) {
      o.onError(`tweak: could not keep whether it is open at ${where}`, e)
    }
  }
  const wasOpen = () => {
    try {
      return localStorage.getItem(where) === 'true'
    } catch (e) {
      o.onError(`tweak: could not read whether it was open at ${where}`, e)
      return false
    }
  }
  // 「[Opus 5.6] What the package warns of or fails at is the page's to show, like any error of tweak's own.」
  const said = (_segment: string, message: string, metadata?: Record<string, unknown>) =>
    o.onError(message, metadata ? JSON.stringify(metadata) : '')
  configureElements({
    dotSymbol: true,
    logger: { debug() {}, info() {}, warn: (...a) => console.warn(...a), error: said },
    persistence: {
      getResting: () => [],
      addResting() {},
      removeResting() {},
      getOpen: () => (wasOpen() ? ['tweak'] : []),
      addOpen: () => say(true),
      removeOpen: () => say(false),
    },
  })
  tray.init()
  // 「[Opus 5.6] At the right edge, beside the dot it opens from: what is tuned stands in the middle, and is not under it.」
  tray.add({ ...tweakElement(o), defaultX: Math.max(0, innerWidth - 380), defaultY: 24 })
}

// "would you not say that Claude artifacts and tweak would be a natural combo to support well?"
// 「[Opus 5.6] The same on a Claude artifact: in the tray for its owner, and not there for anyone else.」
export async function tweakArtifact<V extends TweakValues>(o: ArtifactTweakOptions<V>): Promise<void> {
  const mine = await tweakForArtifact(o)
  if (mine) tweakPage(mine)
}
