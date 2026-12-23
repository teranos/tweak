import { tray } from '@jsr/teranos__elements'
import { tweakPage } from '../page'

// "i dont know of tweak has an example, but it should be demonstrated"
// 「[Opus 5.6] A piece of rings, every number of it a slider and each either-or a switch. Tune it, press + for a second profile, reload.」

const START = { rings: 9, radius: 0.36, petals: 5, wave: 0.12, twist: 0.35, width: 1.2, light: 0.7, moving: true, dots: false }
const look = { ...START }

const broke = document.getElementById('broke')!
const show = (where: string, e: unknown) => {
  broke.hidden = false
  broke.textContent += `${where}\n${e instanceof Error ? e.stack ?? e.message : String(e)}\n`
}
addEventListener('error', ev => show(`${ev.filename}:${ev.lineno}`, ev.error ?? ev.message))
addEventListener('unhandledrejection', ev => show('unhandled', ev.reason))

const canvas = document.getElementById('piece') as HTMLCanvasElement
const g = canvas.getContext('2d')!
const still = matchMedia('(prefers-reduced-motion: reduce)')
let turned = 0
let last = 0
let waiting = false

function draw(now: number): void {
  waiting = false
  const moves = look.moving && !still.matches
  if (moves && last) turned += Math.min(64, now - last) / 6000
  last = moves ? now : 0
  const ratio = Math.min(devicePixelRatio || 1, 2)
  const w = innerWidth
  const h = innerHeight
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
  }
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  g.clearRect(0, 0, w, h)
  g.lineWidth = look.width
  g.lineCap = 'round'
  g.setLineDash(look.dots ? [0, look.width * 4] : [])
  for (let i = 1; i <= look.rings; i++) {
    const out = i / look.rings
    g.strokeStyle = `rgb(226 232 255 / ${look.light * (1.1 - out * 0.8)})`
    g.beginPath()
    for (let s = 0; s <= 240; s++) {
      const a = (s / 240) * Math.PI * 2
      const r = Math.min(w, h) * look.radius * out * (1 + look.wave * Math.sin(a * look.petals + out * look.twist * 12 + turned * Math.PI * 2))
      g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r)
    }
    g.stroke()
  }
  if (moves) wake()
}
function wake(): void {
  if (waiting) return
  waiting = true
  requestAnimationFrame(draw)
}
addEventListener('resize', wake)

const first = localStorage.getItem('tweak-open:tweak-example') === null
tweakPage({
  keep: 'tweak-example',
  params: [
    { key: 'rings', label: 'rings', group: 'shape', min: 1, max: 24, step: 1 },
    { key: 'radius', label: 'radius', group: 'shape', min: 0.1, max: 0.48, step: 0.01 },
    { key: 'petals', label: 'petals', group: 'shape', min: 0, max: 12, step: 1 },
    { key: 'wave', label: 'wave', group: 'shape', min: 0, max: 0.4, step: 0.01 },
    { key: 'twist', label: 'twist', group: 'shape', min: 0, max: 1, step: 0.01 },
    { key: 'width', label: 'line width', group: 'line', min: 0.4, max: 5, step: 0.1 },
    { key: 'light', label: 'light', group: 'line', min: 0.1, max: 1, step: 0.01 },
    { key: 'dots', label: 'drawn as', group: 'line', on: 'dots', off: 'lines' },
    { key: 'moving', label: 'rings', group: 'motion', on: 'moving', off: 'still' },
  ],
  values: look,
  onChange: wake,
  onError: show,
  onReset: () => { Object.assign(look, START); wake() },
})
wake()
// 「[Opus 5.6] The first time it is seen it stands open; after that it is as it was left.」
if (first) tray.open('tweak')
