import { tweakArtifact, tweakPage } from './page'

// 「[Opus 5.6] For a page with no build: one script, and tweakPage and tweakArtifact are there.」
Object.assign(globalThis, { tweakPage, tweakArtifact })
