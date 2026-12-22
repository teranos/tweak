import { tweakPage } from './page'

// 「[Opus 5.6] For a page with no build: one script, and tweakPage is there.」
;(globalThis as unknown as { tweakPage: typeof tweakPage }).tweakPage = tweakPage
