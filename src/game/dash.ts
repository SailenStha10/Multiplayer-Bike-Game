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

export function arrow(g: Pen, type: string, x: number, y: number, s: number, color: string) {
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
export const far = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`)
export const odo = (km: number) => String(Math.floor(12480 + km)).padStart(6, '0')

const MONO = 'ui-monospace, monospace'
const arrowText = (turn?: DashState['turn']) => (turn ? `${turn.type === 'left' ? '◀' : turn.type === 'right' ? '▶' : turn.type === 'back' ? '▼' : '▲'} ${far(turn.metres)}` : '')
function panel(g: Pen, x: number, y: number, w: number, h: number, color: string, round = 24) {
  g.fillStyle = color
  g.beginPath(); g.roundRect(x, y, w, h, round); g.fill()
}
/** A row or curve of rev segments. */
function revs(g: Pen, x: number, y: number, w: number, rpm: number, o: { n: number; h: number; rise?: number; on: string; off: string; hot?: string }) {
  for (let i = 0; i < o.n; i++) {
    const k = i / (o.n - 1)
    g.fillStyle = i < (rpm / 10000) * o.n ? (o.hot && k > 0.8 ? o.hot : o.on) : o.off
    g.fillRect(x + (i * w) / o.n, y - (o.rise ?? 0) * Math.sin(k * Math.PI * 0.6), w / o.n - 3, o.h + (o.rise ?? 0) * k * 0.4)
  }
}
/** A ring gauge around a round screen. */
function ring(g: Pen, x: number, y: number, r: number, value: number, width: number, on: string, off: string) {
  g.lineWidth = width
  g.strokeStyle = off; g.beginPath(); g.arc(x, y, r, START, START + SWEEP); g.stroke()
  g.strokeStyle = on; g.beginPath(); g.arc(x, y, r, START, at(value, 1)); g.stroke()
}

type Shape = ({ cup: [number, number, number]; chrome?: boolean } | { box: [number, number, number, number] })[]
interface Design { shape: Shape; paint: (g: Pen, s: DashState) => void }

const CREAM = { face: ['#fbf4e0', '#d8cba6'] as [string, string], ink: '#2a2018', needle: '#b3231a' }
const NIGHT = { face: ['#22262c', '#060709'] as [string, string], ink: '#eef2f5', needle: '#ff3b2f' }
const revDial = (v: number) => String(v / 1000)

const DESIGNS: Record<string, Design> = {
  // The chrome thumper: cream speedo, fuel dial and navigator pod.
  classic350: {
    shape: [{ cup: [384, 192, 184], chrome: true }, { cup: [100, 268, 92], chrome: true }, { cup: [668, 268, 92], chrome: true }],
    paint(g, s) {
      dial(g, 384, 192, 184, s.kmh, 160, 20, { ...CREAM, label: 'km/h' })
      g.fillStyle = '#15110c'; g.fillRect(322, 262, 124, 34)
      text(g, odo(s.km), 384, 280, 26, '#f4ecd6', 600, MONO)
      g.beginPath(); g.fillStyle = '#15110c'; g.arc(384, 334, 26, 0, 7); g.fill()
      text(g, s.gear, 384, 336, 32, '#ffb53a', 800)
      dial(g, 100, 268, 92, s.fuel, 1, 0.5, { ...CREAM, label: 'FUEL', show: (v) => (v === 0 ? 'E' : v === 1 ? 'F' : '½') })
      g.fillStyle = '#0b0d10'; g.beginPath(); g.arc(668, 268, 92, 0, 7); g.fill()
      if (s.turn) { arrow(g, s.turn.type, 668, 248, 32, '#fff'); text(g, far(s.turn.metres), 668, 308, 28) }
      else text(g, s.clock, 668, 268, 42)
    },
  },
  // Commuter: a speedometer and a fuel dial, side by side.
  baap150: {
    shape: [{ cup: [230, 192, 184] }, { cup: [580, 210, 150] }],
    paint(g, s) {
      dial(g, 230, 192, 184, s.kmh, 120, 20, { ...NIGHT, label: 'km/h' })
      panel(g, 166, 262, 128, 32, '#b0be9e', 4)
      text(g, `${odo(s.km)} ${s.gear}`, 230, 279, 22, '#181e1a', 700, MONO)
      dial(g, 580, 210, 150, s.fuel, 1, 0.5, { ...NIGHT, label: 'FUEL', show: (v) => (v === 0 ? 'E' : v === 1 ? 'F' : '½') })
      if (s.turn) text(g, arrowText(s.turn), 580, 312, 26)
    },
  },
  // Cruiser: one big black clock with a blue screen let into it, and a round navigator beside.
  meteor350: {
    shape: [{ cup: [300, 192, 190], chrome: true }, { cup: [620, 210, 128], chrome: true }],
    paint(g, s) {
      dial(g, 300, 192, 190, s.kmh, 160, 20, { ...NIGHT, needle: '#f4f4f4', label: 'km/h' })
      panel(g, 222, 238, 156, 92, '#0c2c4a', 14)
      text(g, `${s.gear}  ${s.clock}`, 300, 262, 28, '#8fd3ff', 700, MONO)
      text(g, odo(s.km), 300, 292, 24, '#8fd3ff', 600, MONO)
      fuelBar(g, 236, 308, 132, s.fuel, '#8fd3ff', '#153a5c', 6)
      g.fillStyle = '#05070a'; g.beginPath(); g.arc(620, 210, 128, 0, 7); g.fill()
      ring(g, 620, 210, 112, s.fuel, 10, '#8fd3ff', '#1a2632')
      if (s.turn) { arrow(g, s.turn.type, 620, 190, 46, '#fff'); text(g, far(s.turn.metres), 620, 268, 36) }
      else { text(g, s.clock, 620, 200, 56); text(g, 'ROYAL', 620, 262, 24, '#7f93a6') }
    },
  },
  // City roadster: a single small round dial, mostly digital.
  hunter350: {
    shape: [{ cup: [384, 192, 190] }],
    paint(g, s) {
      g.fillStyle = '#0a0c0f'; g.beginPath(); g.arc(384, 192, 190, 0, 7); g.fill()
      for (let i = 0; i <= 8; i++) { const a = at(i, 8); text(g, String(i * 20), 384 + Math.cos(a) * 160, 192 + Math.sin(a) * 160, 24, '#cfd6dd', 600) }
      ring(g, 384, 192, 132, s.kmh / 160, 8, '#ffb020', '#20252c')
      panel(g, 294, 118, 180, 150, '#e9a43a', 18)
      text(g, String(Math.round(s.kmh)), 384, 170, 82, '#1c1206', 800, MONO)
      text(g, `gear ${s.gear}`, 384, 220, 24, '#1c1206')
      fuelBar(g, 312, 240, 148, s.fuel, '#1c1206', '#b57d24', 6)
      text(g, s.turn ? arrowText(s.turn) : s.clock, 384, 312, 30, '#ffb020')
    },
  },
  // Café racer: matched speedo and tachometer in chrome.
  gt650: {
    shape: [{ cup: [196, 192, 188], chrome: true }, { cup: [572, 192, 188], chrome: true }],
    paint(g, s) {
      const face = { face: ['#1d1a16', '#050403'] as [string, string], ink: '#f1e6c8', needle: '#e8552e' }
      dial(g, 196, 192, 188, s.kmh, 200, 20, { ...face, label: 'km/h' })
      dial(g, 572, 192, 188, s.rpm, 10000, 1000, { ...face, label: 'RPM x1000', red: 7500, show: revDial })
      g.fillStyle = '#e8dcb8'; g.fillRect(140, 268, 112, 30)
      text(g, odo(s.km), 196, 284, 24, '#1a140a', 700, MONO)
      text(g, s.gear, 572, 280, 46, '#ffb53a', 800, 'Georgia, serif')
      fuelBar(g, 524, 312, 96, s.fuel, '#f1e6c8', '#3a342a', 4)
      if (s.turn) text(g, arrowText(s.turn), 196, 330, 24, '#f1e6c8')
    },
  },
  // Orange on black, with a huge gear number.
  duke390: {
    shape: [{ box: [384, 192, 800, 414] }],
    paint(g, s) {
      panel(g, 0, 0, W, H, '#07080a', 34)
      revs(g, 24, 56, 720, s.rpm, { n: 36, h: 30, rise: 34, on: '#ff6a00', off: '#221a14', hot: '#ff2b1a' })
      panel(g, 24, 140, 250, 218, '#ff6a00', 10)
      text(g, s.gear, 149, 252, 170, '#0a0705', 900)
      text(g, String(Math.round(s.kmh)), 510, 218, 170, '#fff', 900, 'system-ui')
      text(g, 'km/h', 690, 262, 30, '#ff6a00')
      text(g, s.turn ? arrowText(s.turn) : 'READY TO RACE', 500, 312, 34, '#ff6a00', 800)
      fuelBar(g, 300, 344, 250, s.fuel, '#ff6a00', '#2a211a')
      text(g, s.clock, 676, 354, 30)
    },
  },
  // Adventure tourer: speed to one side, a route panel to the other.
  adv390: {
    shape: [{ box: [384, 192, 800, 414] }],
    paint(g, s) {
      panel(g, 0, 0, W, H, '#f2f4f6', 34)
      panel(g, 420, 20, 328, 344, '#12181f', 18)
      revs(g, 28, 30, 370, s.rpm, { n: 24, h: 26, on: '#ff6a00', off: '#d4d9de', hot: '#d81f12' })
      text(g, String(Math.round(s.kmh)), 200, 178, 168, '#10151b', 900)
      text(g, 'km/h', 200, 272, 28, '#5a6673')
      text(g, `GEAR ${s.gear}`, 110, 328, 34, '#ff6a00', 800)
      text(g, `${Math.round(s.range)} km`, 296, 328, 30, '#10151b')
      if (s.turn) { arrow(g, s.turn.type, 584, 150, 70, '#ff8a2a'); text(g, far(s.turn.metres), 584, 268, 46) }
      else { text(g, 'N', 584, 80, 34, '#ff8a2a'); g.strokeStyle = '#4a5866'; g.lineWidth = 4; g.beginPath(); g.arc(584, 180, 80, 0, 7); g.stroke(); arrow(g, 'straight', 584, 180, 44, '#ff8a2a') }
      text(g, s.clock, 520, 334, 28, '#9fb3c6')
      fuelBar(g, 604, 322, 120, s.fuel, '#46e08a', '#27323d', 6)
    },
  },
  // Modern classic: an analogue speedo with a small screen under the needle.
  speed400: {
    shape: [{ cup: [384, 192, 190] }, { box: [112, 250, 170, 130] }],
    paint(g, s) {
      dial(g, 384, 192, 190, s.kmh, 180, 20, { face: ['#2a2e34', '#0a0b0d'], ink: '#f4f1e8', needle: '#d8232a', label: 'TRIUMPH' })
      panel(g, 310, 236, 148, 100, '#05070a', 16)
      text(g, `${s.gear}`, 344, 272, 52, '#fff', 800)
      text(g, `${(s.rpm / 1000).toFixed(1)}k`, 420, 272, 26, '#9fb3c6')
      fuelBar(g, 326, 306, 120, s.fuel, '#f4f1e8', '#2a323c', 6)
      panel(g, 34, 192, 156, 116, '#0d141d', 14)
      text(g, s.turn ? arrowText(s.turn) : s.clock, 112, 230, 26)
      text(g, odo(s.km), 112, 276, 24, '#9fb3c6', 600, MONO)
    },
  },
  // The round colour screen of the new Himalayan.
  himalayan450: {
    shape: [{ cup: [384, 192, 192] }],
    paint(g, s) {
      const bg = g.createRadialGradient(384, 192, 20, 384, 192, 192)
      bg.addColorStop(0, '#1b2b33'); bg.addColorStop(1, '#05090b')
      g.fillStyle = bg; g.beginPath(); g.arc(384, 192, 192, 0, 7); g.fill()
      ring(g, 384, 192, 170, s.rpm / 9500, 18, '#5fd6c0', '#152227')
      text(g, s.clock, 384, 66, 26, '#9fc9c2')
      text(g, String(Math.round(s.kmh)), 384, 160, 124, '#fff', 800)
      text(g, 'km/h', 384, 232, 22, '#7fa9a3')
      text(g, s.gear, 294, 270, 44, '#ffd23a', 800)
      if (s.turn) { arrow(g, s.turn.type, 450, 262, 20, '#5fd6c0'); text(g, far(s.turn.metres), 458, 300, 24, '#5fd6c0') }
      else text(g, `${Math.round(s.range)} km`, 460, 270, 26, '#5fd6c0')
      fuelBar(g, 324, 318, 120, s.fuel, '#5fd6c0', '#152227', 6)
    },
  },
  // A plain, square, blue-white screen.
  g310gs: {
    shape: [{ box: [384, 192, 580, 410] }],
    paint(g, s) {
      panel(g, 130, 10, 508, 364, '#1a1d22', 40)
      panel(g, 156, 34, 456, 316, '#cfe4f4', 10)
      const ink = '#0d2438'
      revs(g, 172, 48, 424, s.rpm, { n: 20, h: 26, on: ink, off: '#aac6dc' })
      text(g, String(Math.round(s.kmh)), 344, 170, 140, ink, 800, MONO)
      text(g, 'km/h', 344, 250, 24, ink)
      panel(g, 500, 100, 96, 110, ink, 8)
      text(g, s.gear, 548, 156, 76, '#cfe4f4', 800)
      text(g, s.turn ? arrowText(s.turn) : s.clock, 290, 296, 30, ink, 700, MONO)
      text(g, `ODO ${odo(s.km)}`, 496, 296, 24, ink, 600, MONO)
      fuelBar(g, 180, 320, 408, s.fuel, ink, '#aac6dc', 10)
    },
  },
  // Analogue tachometer beside an orange-lit screen.
  pulsar220f: {
    shape: [{ cup: [236, 192, 186] }, { box: [598, 192, 320, 296] }],
    paint(g, s) {
      dial(g, 236, 192, 186, s.rpm, 12000, 2000, { ...NIGHT, ink: '#cfe0ff', label: 'x1000 r/min', red: 10000, show: revDial })
      panel(g, 450, 56, 296, 272, '#0a0c10')
      panel(g, 466, 72, 264, 240, '#e8892a', 12)
      const ink = '#1c0f02'
      text(g, String(Math.round(s.kmh)), 598, 146, 112, ink, 800, MONO)
      text(g, `km/h · gear ${s.gear}`, 598, 212, 24, ink)
      text(g, arrowText(s.turn) || s.clock, 598, 250, 30, ink, 700, MONO)
      fuelBar(g, 486, 274, 228, s.fuel, ink, '#b86a1c', 6)
    },
  },
  // NS200: a tall tachometer in the middle, red-lit digits below it.
  ns200: {
    shape: [{ cup: [384, 150, 148] }, { box: [384, 328, 420, 108] }],
    paint(g, s) {
      dial(g, 384, 150, 148, s.rpm, 11000, 1000, { face: ['#f4f4f2', '#c8cacc'], ink: '#111', needle: '#d81f12', label: 'RPM', red: 9500, show: revDial })
      panel(g, 188, 286, 392, 90, '#19050a', 14)
      text(g, String(Math.round(s.kmh)), 318, 332, 66, '#ff4a3d', 800, MONO)
      text(g, s.gear, 224, 332, 50, '#ffb020', 800)
      text(g, s.turn ? arrowText(s.turn) : s.clock, 488, 316, 26, '#ff8a80', 700, MONO)
      fuelBar(g, 420, 338, 140, s.fuel, '#ff4a3d', '#3c1018', 6)
    },
  },
  // Apache: a race-style screen with a shift light.
  apache200: {
    shape: [{ box: [384, 192, 700, 380] }],
    paint(g, s) {
      panel(g, 66, 16, 636, 352, '#050607', 46)
      for (let i = 0; i < 5; i++) { g.fillStyle = s.rpm > 6500 + i * 700 ? (i > 2 ? '#ff2b1a' : '#ffd21a') : '#1d2024'; g.beginPath(); g.arc(264 + i * 60, 46, 14, 0, 7); g.fill() }
      revs(g, 92, 84, 580, s.rpm, { n: 30, h: 34, rise: 8, on: '#fff', off: '#23272c', hot: '#ff2b1a' })
      text(g, String(Math.round(s.kmh)), 384, 222, 150, '#fff', 800, MONO)
      text(g, s.gear, 158, 214, 96, '#ff2b1a', 900)
      text(g, 'RTR', 620, 190, 40, '#ff2b1a', 900)
      text(g, s.clock, 620, 236, 28, '#c8d0d8', 700, MONO)
      text(g, arrowText(s.turn) || `trip ${s.km.toFixed(1)} km`, 384, 312, 30, '#c8d0d8', 700, MONO)
      fuelBar(g, 160, 338, 448, s.fuel, '#fff', '#23272c', 10)
    },
  },
  // Dominar: a wide grey screen, and a second small one that sits below it.
  dominar400: {
    shape: [{ box: [384, 140, 720, 270] }, { box: [384, 330, 300, 100] }],
    paint(g, s) {
      panel(g, 28, 8, 712, 266, '#101418', 28)
      panel(g, 48, 26, 672, 230, '#aebfae', 12)
      const ink = '#132015'
      revs(g, 66, 40, 636, s.rpm, { n: 32, h: 30, on: ink, off: '#93a693' })
      text(g, String(Math.round(s.kmh)), 340, 162, 130, ink, 800, MONO)
      text(g, 'km/h', 470, 194, 24, ink)
      text(g, s.gear, 626, 152, 90, ink, 800, MONO)
      text(g, s.clock, 140, 134, 34, ink, 700, MONO)
      text(g, `${Math.round(s.range)} km`, 140, 184, 30, ink, 600, MONO)
      fuelBar(g, 82, 222, 600, s.fuel, ink, '#93a693', 12)
      panel(g, 238, 284, 292, 92, '#0a0d10', 16)
      text(g, arrowText(s.turn) || `ODO ${odo(s.km)}`, 384, 330, 34, '#8fe0a0', 700, MONO)
    },
  },
  // R15: black screen, a sweeping arc of revs.
  r15: {
    shape: [{ box: [384, 192, 640, 400] }],
    paint(g, s) {
      panel(g, 96, 6, 576, 370, '#080a14', 90)
      ring(g, 384, 226, 186, s.rpm / 10500, 30, s.rpm > 8800 ? '#ff3d2e' : '#2f7bff', '#151a30')
      for (let i = 0; i <= 10; i += 2) { const a = at(i, 10.5); text(g, String(i), 384 + Math.cos(a) * 148, 226 + Math.sin(a) * 148, 22, '#8fa4d8') }
      text(g, String(Math.round(s.kmh)), 384, 208, 118, '#fff', 800)
      text(g, 'km/h', 384, 278, 22, '#8fa4d8')
      text(g, s.gear, 218, 318, 62, '#2f7bff', 900)
      text(g, arrowText(s.turn) || s.clock, 536, 318, 28, '#fff')
      fuelBar(g, 302, 340, 164, s.fuel, '#2f7bff', '#151a30', 6)
    },
  },
  // Ninja: analogue tachometer centre, screens either side.
  ninja400: {
    shape: [{ cup: [240, 192, 172] }, { box: [588, 120, 320, 200] }, { box: [588, 300, 320, 120] }],
    paint(g, s) {
      dial(g, 240, 192, 172, s.rpm, 14000, 2000, { face: ['#101512', '#030504'], ink: '#d8ffe0', needle: '#4cff6a', label: 'x1000 r/min', red: 12000, show: revDial })
      panel(g, 444, 36, 288, 168, '#e4ece6', 14)
      text(g, String(Math.round(s.kmh)), 564, 116, 108, '#07120a', 800)
      text(g, s.gear, 690, 116, 62, '#1d8a35', 900)
      text(g, 'km/h', 564, 180, 22, '#3c5443')
      panel(g, 444, 252, 288, 96, '#0a140d', 14)
      text(g, arrowText(s.turn) || s.clock, 588, 282, 30, '#4cff6a', 700, MONO)
      fuelBar(g, 470, 312, 236, s.fuel, '#4cff6a', '#173021')
    },
  },
  // The Hayabusa's row of clocks: fuel, tachometer, speedometer and temperature.
  hayabusa: {
    shape: [{ cup: [66, 250, 62], chrome: true }, { cup: [252, 180, 134], chrome: true }, { cup: [516, 180, 134], chrome: true }, { cup: [702, 250, 62], chrome: true }],
    paint(g, s) {
      const face = { face: ['#1b2230', '#04060a'] as [string, string], ink: '#dfe8ff', needle: '#ff4133' }
      dial(g, 66, 250, 62, s.fuel, 1, 0.5, { ...face, label: 'FUEL', show: (v) => (v === 0 ? 'E' : v === 1 ? 'F' : '') })
      dial(g, 252, 180, 134, s.rpm, 13000, 1000, { ...face, label: 'x1000 r/min', red: 11000, show: revDial })
      dial(g, 516, 180, 134, s.kmh, 320, 40, { ...face, label: 'km/h' })
      dial(g, 702, 250, 62, 0.45, 1, 0.5, { ...face, label: 'TEMP', show: (v) => (v === 0 ? 'C' : v === 1 ? 'H' : '') })
      panel(g, 334, 322, 100, 58, '#05080d', 12)
      text(g, s.gear, 384, 352, 46, '#ffc233', 800)
      text(g, String(Math.round(s.kmh)), 516, 246, 34)
      if (s.turn) text(g, arrowText(s.turn), 252, 246, 22, '#9fd0ff')
    },
  },
  // Rally readout on a tall tower.
  xpulse200: {
    shape: [{ box: [384, 192, 572, 400] }],
    paint(g, s) {
      panel(g, 110, 0, 548, H, '#0c0e10', 40)
      panel(g, 136, 24, 496, 336, '#d8e6c8', 16)
      const ink = '#152010'
      revs(g, 156, 40, 456, s.rpm, { n: 24, h: 26, rise: 14, on: ink, off: '#b7c7a6' })
      text(g, String(Math.round(s.kmh)), 340, 190, 150, ink, 800, MONO)
      text(g, 'km/h', 340, 278, 26, ink)
      text(g, s.gear, 556, 172, 96, ink, 800, MONO)
      if (s.turn) { arrow(g, s.turn.type, 520, 268, 26, ink); text(g, far(s.turn.metres), 578, 272, 24, ink) }
      else text(g, s.clock, 550, 268, 34, ink, 700, MONO)
      fuelBar(g, 160, 316, 250, s.fuel, ink, '#b7c7a6')
      text(g, `TRIP ${s.km.toFixed(1)}`, 530, 326, 28, ink, 700, MONO)
    },
  },
  // Trail bike: a small, bare grey screen and warning lamps.
  crf300: {
    shape: [{ box: [384, 196, 440, 300] }],
    paint(g, s) {
      panel(g, 164, 50, 440, 292, '#141619', 26)
      panel(g, 186, 74, 396, 208, '#b9c4bd', 8)
      const ink = '#0f1712'
      text(g, String(Math.round(s.kmh)), 360, 158, 136, ink, 800, MONO)
      text(g, 'km/h', 530, 196, 22, ink)
      text(g, s.gear, 530, 118, 58, ink, 800, MONO)
      text(g, s.turn ? arrowText(s.turn) : `${s.clock}   ${s.km.toFixed(1)} km`, 384, 250, 28, ink, 700, MONO)
      for (const [x, color, on] of [[248, '#2bd14a', s.gear === 'N'], [316, '#ffb020', s.fuel < 0.2], [384, '#2f7bff', false], [452, '#ff3d2e', s.rpm > 9000]] as const) {
        g.fillStyle = on ? color : '#33383e'; g.beginPath(); g.arc(x + 0, 313, 13, 0, 7); g.fill()
      }
      fuelBar(g, 484, 304, 98, s.fuel, '#e8ece9', '#33383e', 4)
    },
  },
}

export function buildDash(bikeId: string) {
  const design = DESIGNS[bikeId] ?? DESIGNS.xpulse200
  const group = new Group()
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const face = new Mesh(new PlaneGeometry(WIDTH, HEIGHT), new MeshBasicMaterial({ map, toneMapped: false, transparent: true, alphaTest: 0.05 }))
  group.add(face)

  // Round instruments sit in cups; screens in moulded cases.
  const px = WIDTH / W
  for (const part of design.shape) {
    if ('cup' in part) {
      const [x, y, r] = part.cup
      const body = new Mesh(new CylinderGeometry(r * px * 1.06, r * px * 0.8, 0.035, 40), part.chrome ? chrome : housing)
      body.rotation.x = Math.PI / 2
      body.position.set((x - W / 2) * px, (H / 2 - y) * px, -0.019)
      const rim = new Mesh(new TorusGeometry(r * px * 1.015, 0.0035, 10, 48), part.chrome ? chrome : housing)
      rim.position.set((x - W / 2) * px, (H / 2 - y) * px, 0.001)
      group.add(body, rim)
    } else {
      const [x, y, w, h] = part.box
      const m = new Mesh(new RoundedBoxGeometry(w * px, h * px, 0.026, 3, 0.008), housing)
      m.position.set((x - W / 2) * px, (H / 2 - y) * px, -0.015)
      group.add(m)
    }
  }

  let drawn = ''
  const draw = (s: DashState) => {
    const key = [Math.round(s.kmh), s.gear, Math.round(s.rpm / 150), Math.round(s.fuel * 40), s.km.toFixed(1), s.clock, s.turn?.type, s.turn && Math.round(s.turn.metres / 10)].join()
    if (key === drawn) return
    drawn = key
    const g = canvas.getContext('2d')!
    g.clearRect(0, 0, W, H)
    design.paint(g, s)
    map.needsUpdate = true
  }
  draw({ kmh: 0, gear: 'N', rpm: 1200, fuel: 1, km: 0, range: 300, clock: '08:00' })
  return { group, draw }
}
