#!/usr/bin/env bun
// 「[Opus 5.6] Runs tweak's example. Bundled on each request, so an edit is a reload.」
import { join } from 'path'

const PORT = Number(process.env.PORT ?? 5181)

Bun.serve({
  port: PORT,
  async fetch(req) {
    if (new URL(req.url).pathname === '/main.js') {
      const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'main.ts')], sourcemap: 'inline' })
      if (!built.success) return new Response(built.logs.join('\n'), { status: 500 })
      return new Response(await built.outputs[0].text(), { headers: { 'Content-Type': 'text/javascript' } })
    }
    return new Response(Bun.file(join(import.meta.dir, 'index.html')), { headers: { 'Content-Type': 'text/html' } })
  },
})

console.log(`tweak example → http://localhost:${PORT}`)
