// The instruments on the handlebars, drawn to suit each bike: chrome dials, colour screens,
// sport tachometers, the Hayabusa's twin clocks and a rally readout.
import { CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export interface DashState {
  kmh: number; gear: string; rpm: number; fuel: number
  /** Odometer and remaining range, km */
  km: number; range: number
  clock: string
  /** Next turn on the way, if any */
  turn?: { type: string; metres: number }
}

type Kind = 'retro' | 'tft' | 'sport' | 'twin' | 'rally'
const KINDS: Record<string, Kind> = {
  classic350: 'retro', meteor350: 'retro', hunter350: 'retro', gt650: 'retro',
  duke390: 'tft', adv390: 'tft', speed400: 'tft', himalayan450: 'tft', g310gs: 'tft',
  pulsar220f: 'sport', ns200: 'sport', apache200: 'sport', dominar400: 'sport', r15: 'sport', ninja400: 'sport',
  hayabusa: 'twin', xpulse200: 'rally', crf300: 'rally',
}

const W = 768, H = 384, WIDTH = 0.25, HEIGHT = 0.125
const chrome = new MeshStandardMaterial({ color: '#d9dde0', metalness: 1, roughness: 0.16 })
const housing = new MeshStandardMaterial({ color: '#101113', metalness: 0.3, roughness: 0.45 })

type Pen = CanvasRenderingContext2D
const START = Math.PI * 0.75, SWEEP = Math.PI * 1.5
const at = (value: number, max: number) => START + Math.min(1, Math.max(0, value / max)) * SWEEP

function text(g: Pen, value: string, x: number, y: number, size: number, color = '#fff', weight = 700, font = 'system-ui') {
  g.fillStyle = color
  g.font = `${weight} ${size}px ${font}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(value, x, y)
}

/** An analog dial: face, scale, needle and hub. */
function dial(g: Pen, x: number, y: number, r: number, value: number, max: number, step: number, o: { face: [string, string]; ink: string; needle: string; label: string; red?: number; show?: (v: number) => string }) {
  const face = g.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r)
  face.addColorStop(0, o.face[0])
  face.addColorStop(1, o.face[1])
  g.fillStyle = face
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  if (o.red) {
    g.strokeStyle = '#e0362c'; g.lineWidth = r * 0.07
    g.beginPath(); g.arc(x, y, r * 0.89, at(o.red, max), START + SWEEP); g.stroke()
  }
  for (let i = 0; i <= (max / step) * 5; i++) {
    const v = (i * step) / 5, a = at(v, max), big = i % 5 === 0
    g.strokeStyle = o.ink; g.lineWidth = big ? r * 0.028 : r * 0.012
    g.beginPath()
    g.moveTo(x + Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93)
    g.lineTo(x + Math.cos(a) * r * (big ? 0.8 : 0.86), y + Math.sin(a) * r * (big ? 0.8 : 0.86))
    g.stroke()
    if (big) text(g, o.show ? o.show(v) : String(v), x + Math.cos(a) * r * 0.64, y + Math.sin(a) * r * 0.64, r * 0.13, o.ink, 600, 'Georgia, serif')
  }
  text(g, o.label, x, y - r * 0.28, r * 0.11, o.ink, 600, 'Georgia, serif')
  const a = at(value, max)
  g.save()
  g.translate(x, y); g.rotate(a)
  g.shadowColor = '#0008'; g.shadowBlur = 8; g.shadowOffsetY = 4
  g.fillStyle = o.needle
  g.beginPath(); g.moveTo(-r * 0.18, -r * 0.035); g.lineTo(r * 0.86, -r * 0.006); g.lineTo(r * 0.86, r * 0.006); g.lineTo(-r * 0.18, r * 0.035); g.fill()
  g.restore()
  const hub = g.createRadialGradient(x - r * 0.04, y - r * 0.04, 1, x, y, r * 0.13)
  hub.addColorStop(0, '#fff'); hub.addColorStop(1, '#555a60')
  g.fillStyle = hub
  g.beginPath(); g.arc(x, y, r * 0.11, 0, Math.PI * 2); g.fill()
}

function fuelBar(g: Pen, x: number, y: number, w: number, fuel: number, on: string, off: string, parts = 8) {
  for (let i = 0; i < parts; i++) {
    g.fillStyle = i < Math.ceil(fuel * parts) ? (fuel < 0.2 ? '#ff4d3d' : on) : off
    g.fillRect(x + (i * w) / parts, y, w / parts - 4, 18)
  }
}

function arrow(g: Pen, type: string, x: number, y: number, s: number, color: string) {
  g.save()
  g.translate(x, y)
  if (type === 'left') g.rotate(-Math.PI / 2)
  if (type === 'right') g.rotate(Math.PI / 2)
  if (type === 'back') g.rotate(Math.PI)
  g.fillStyle = color
  g.beginPath()
  g.moveTo(0, -s); g.lineTo(s * 0.8, -s * 0.05); g.lineTo(s * 0.28, -s * 0.05); g.lineTo(s * 0.28, s); g.lineTo(-s * 0.28, s); g.lineTo(-s * 0.28, -s * 0.05); g.lineTo(-s * 0.8, -s * 0.05)
  g.fill()
  g.restore()
}
const far = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`)
const odo = (km: number) => String(Math.floor(12480 + km)).padStart(6, '0')

const PAINT: Record<Kind, (g: Pen, s: DashState) => void> = {
  retro(g, s) {
    const cream = { face: ['#fbf4e0', '#d8cba6'] as [string, string], ink: '#2a2018', needle: '#b3231a' }
    dial(g, 384, 192, 184, s.kmh, 160, 20, { ...cream, label: 'km/h' })
    // Odometer drum and gear window in the face
    g.fillStyle = '#15110c'; g.fillRect(322, 262, 124, 34)
    text(g, odo(s.km), 384, 280, 26, '#f4ecd6', 600, 'ui-monospace, monospace')
    g.beginPath(); g.fillStyle = '#15110c'; g.arc(384, 334, 26, 0, 7); g.fill()
    text(g, s.gear, 384, 336, 32, '#ffb53a', 800)
    dial(g, 100, 268, 92, s.fuel, 1, 0.5, { ...cream, label: 'FUEL', show: (v) => (v === 0 ? 'E' : v === 1 ? 'F' : '½') })
    // The little navigator pod
    g.fillStyle = '#0b0d10'; g.beginPath(); g.arc(668, 268, 92, 0, 7); g.fill()
    if (s.turn) { arrow(g, s.turn.type, 668, 248, 32, '#fff'); text(g, far(s.turn.metres), 668, 308, 28) }
    else text(g, s.clock, 668, 268, 42)
  },
  tft(g, s) {
    const bg = g.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, '#0d141d'); bg.addColorStop(1, '#05080c')
    g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, W, H, 34); g.fill()
    // Rev band across the top
    for (let i = 0; i < 40; i++) {
      const lit = i < (s.rpm / 10000) * 40
      g.fillStyle = lit ? (i > 33 ? '#ff3d2e' : i > 27 ? '#ffb020' : '#27c4f5') : '#18222e'
      const h = 16 + (i / 39) ** 2 * 50
      g.fillRect(24 + i * 18, 92 - h, 13, h)
    }
    text(g, `${(s.rpm / 1000).toFixed(1)} x1000`, 90, 112, 20, '#7f93a6')
    text(g, s.clock, 668, 120, 34)
    text(g, String(Math.round(s.kmh)), 330, 220, 176, '#fff', 800)
    text(g, 'km/h', 330, 312, 28, '#7f93a6')
    g.strokeStyle = '#ff7a1a'; g.lineWidth = 6; g.beginPath(); g.roundRect(46, 150, 116, 130, 18); g.stroke()
    text(g, s.gear, 104, 220, 92, '#ff7a1a', 800)
    if (s.turn) { arrow(g, s.turn.type, 624, 200, 40, '#46e08a'); text(g, far(s.turn.metres), 624, 270, 36, '#46e08a') }
    else text(g, 'SPORT', 624, 220, 38, '#46e08a')
    fuelBar(g, 46, 344, 300, s.fuel, '#46e08a', '#1a2632')
    text(g, `range ${Math.round(s.range)} km`, 470, 354, 26, '#9fb3c6')
    text(g, `ODO ${odo(s.km)}`, 664, 354, 24, '#7f93a6')
  },
  sport(g, s) {
    dial(g, 236, 192, 186, s.rpm, 12000, 2000, { face: ['#22262c', '#060709'], ink: '#eef2f5', needle: '#ff3b2f', label: 'x1000 r/min', red: 10000, show: (v) => String(v / 1000) })
    text(g, s.gear, 236, 300, 58, '#ffc233', 800)
    g.fillStyle = '#0a0f12'; g.beginPath(); g.roundRect(450, 56, 296, 272, 24); g.fill()
    g.fillStyle = '#9fd8c2'; g.beginPath(); g.roundRect(466, 72, 264, 240, 12); g.fill()
    text(g, String(Math.round(s.kmh)), 598, 148, 112, '#0d2019', 800, 'ui-monospace, monospace')
    text(g, 'km/h', 598, 212, 24, '#1f4436')
    text(g, s.turn ? `${s.turn.type === 'left' ? '◀' : s.turn.type === 'right' ? '▶' : '▲'} ${far(s.turn.metres)}` : s.clock, 598, 250, 32, '#0d2019', 700, 'ui-monospace, monospace')
    fuelBar(g, 486, 274, 228, s.fuel, '#0d2019', '#7fb5a1', 6)
    text(g, `ODO ${odo(s.km)}`, 598, 360, 24, '#c8d2da', 600, 'ui-monospace, monospace')
  },
  twin(g, s) {
    const face = { face: ['#1b2230', '#04060a'] as [string, string], ink: '#dfe8ff', needle: '#ff4133' }
    dial(g, 160, 192, 156, s.kmh, 320, 40, { ...face, label: 'km/h' })
    dial(g, 608, 192, 156, s.rpm, 12000, 2000, { ...face, label: 'x1000 r/min', red: 10500, show: (v) => String(v / 1000) })
    g.fillStyle = '#05080d'; g.beginPath(); g.roundRect(322, 70, 124, 252, 18); g.fill()
    text(g, s.gear, 384, 130, 72, '#ffc233', 800)
    text(g, String(Math.round(s.kmh)), 384, 204, 48)
    text(g, s.clock, 384, 252, 26, '#9fb3c6')
    fuelBar(g, 336, 286, 100, s.fuel, '#46e08a', '#1a2632', 5)
  },
  rally(g, s) {
    g.fillStyle = '#0c0e10'; g.beginPath(); g.roundRect(110, 0, 548, H, 40); g.fill()
    g.fillStyle = '#d8e6c8'; g.beginPath(); g.roundRect(136, 24, 496, 336, 16); g.fill()
    const ink = '#152010'
    for (let i = 0; i < 24; i++) { g.fillStyle = i < (s.rpm / 10000) * 24 ? ink : '#b7c7a6'; g.fillRect(156 + i * 19, 40, 14, 26 + i) }
    text(g, String(Math.round(s.kmh)), 340, 190, 150, ink, 800, 'ui-monospace, monospace')
    text(g, 'km/h', 340, 278, 26, ink)
    text(g, s.gear, 556, 172, 96, ink, 800, 'ui-monospace, monospace')
    if (s.turn) { arrow(g, s.turn.type, 520, 268, 26, ink); text(g, far(s.turn.metres), 578, 272, 24, ink) }
    else text(g, s.clock, 550, 268, 34, ink, 700, 'ui-monospace, monospace')
    fuelBar(g, 160, 316, 250, s.fuel, ink, '#b7c7a6')
    text(g, `TRIP ${s.km.toFixed(1)}`, 530, 326, 28, ink, 700, 'ui-monospace, monospace')
  },
}

export function buildDash(bikeId: string) {
  const kind = KINDS[bikeId] ?? 'sport'
  const group = new Group()
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const face = new Mesh(new PlaneGeometry(WIDTH, HEIGHT), new MeshBasicMaterial({ map, toneMapped: false, transparent: true, alphaTest: 0.05 }))
  group.add(face)

  // Round instruments sit in chromed cups; screens in one moulded case.
  const px = WIDTH / W
  const cup = (x: number, y: number, r: number) => {
    const at: [number, number] = [(x - W / 2) * px, (H / 2 - y) * px]
    const body = new Mesh(new CylinderGeometry(r * px * 1.06, r * px * 0.8, 0.035, 40), kind === 'retro' ? chrome : housing)
    body.rotation.x = Math.PI / 2
    body.position.set(at[0], at[1], -0.019)
    const rim = new Mesh(new TorusGeometry(r * px * 1.015, 0.0035, 10, 48), chrome)
    rim.position.set(at[0], at[1], 0.001)
    group.add(body, rim)
  }
  const box = (x: number, y: number, w: number, h: number) => {
    const m = new Mesh(new RoundedBoxGeometry(w * px, h * px, 0.026, 3, 0.008), housing)
    m.position.set((x - W / 2) * px, (H / 2 - y) * px, -0.015)
    group.add(m)
  }
  if (kind === 'retro') { cup(384, 192, 184); cup(100, 268, 92); cup(668, 268, 92) }
  else if (kind === 'twin') { cup(160, 192, 156); cup(608, 192, 156); box(384, 196, 150, 280) }
  else if (kind === 'sport') { cup(236, 192, 186); box(598, 192, 320, 296) }
  else if (kind === 'tft') box(384, 192, 800, 414)
  else box(384, 192, 572, 400)

  let drawn = ''
  const draw = (s: DashState) => {
    const key = [Math.round(s.kmh), s.gear, Math.round(s.rpm / 150), Math.round(s.fuel * 40), s.km.toFixed(1), s.clock, s.turn?.type, s.turn && Math.round(s.turn.metres / 10)].join()
    if (key === drawn) return
    drawn = key
    const g = canvas.getContext('2d')!
    g.clearRect(0, 0, W, H)
    PAINT[kind](g, s)
    map.needsUpdate = true
  }
  draw({ kmh: 0, gear: 'N', rpm: 1200, fuel: 1, km: 0, range: 300, clock: '08:00' })
  return { group, draw }
}
