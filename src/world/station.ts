// A petrol station as they stand beside the valley's roads: a lit canopy on two posts over two pumps on
// kerbed islands, an office with glass and a shutter, a price tower by the road, an air machine, oil on
// a rack, sand buckets. Four paint schemes, chosen by the stop. The stations' spots and names are from
// OpenStreetMap; how each one looks is the game's own, for hardly any could be seen in a free photo.
import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type Material } from 'three'
import { lacquer, MAT, std, type Builder, type V3 } from '../game/builder'

/** Where the pumps stand and where people serve at them. */
export const PUMPS = [-2.15, 2.15]
export const SERVERS: [number, number, number][] = [[-1.15, -1.35, 0.5], [3.2, -1.3, -0.35]]
export const STATION_SOLIDS: [V3, V3][] = [
  ...PUMPS.map((x): [V3, V3] => [[x, 0.9, -0.5], [0.5, 0.9, 0.32]]),
  ...[-4.1, 4.1].map((x): [V3, V3] => [[x, 2.2, -0.5], [0.22, 2.2, 0.22]]),
  [[0.4, 1.5, 3.5], [3.5, 1.5, 1.25]], [[-5.35, 2, -4.6], [0.55, 2, 0.16]], [[5.3, 0.7, 1.3], [0.3, 0.7, 0.3]], [[-4.6, 0.5, 3.2], [0.7, 0.5, 0.4]],
]

/** Main colour, second colour, and the lettering's */
const PAINT = [['#c4201d', '#f3c019', '#ffffff'], ['#1559a8', '#e4e8ec', '#ffffff'], ['#0f7a4a', '#f3c019', '#ffffff'], ['#127c86', '#f2efe6', '#ffffff']]

const painted = new Map<string, MeshStandardMaterial>()
function paint(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, glow = 0) {
  let m = painted.get(key)
  if (!m) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    draw(canvas.getContext('2d')!)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 8
    m = new MeshStandardMaterial({ map, roughness: 0.45, ...(glow ? { emissiveMap: map, emissive: '#ffffff', emissiveIntensity: glow } : {}) })
    m.userData.shared = true
    painted.set(key, m)
  }
  return m
}
const once = new Map<string, Material>()
const tone = (color: string, metal = 0, rough = 0.7, extra: object = {}) => { const k = `${color}${metal}${rough}`; let m = once.get(k); if (!m) once.set(k, (m = std(color, metal, rough, extra))); return m }

function face(place: (m: Mesh, x: number, y: number, z: number) => void, mat: Material, w: number, h: number, at: V3, turn = Math.PI) {
  const m = new Mesh(new PlaneGeometry(w, h), mat)
  m.rotation.y = turn
  m.receiveShadow = true
  place(m, ...at)
}

export function buildStation(b: Builder, name: string, variant: number, place: (m: Mesh, x: number, y: number, z: number) => void) {
  const [main, second, text] = PAINT[variant % PAINT.length], k = variant % PAINT.length
  const body = lacquer(main), trim = lacquer(second), white = tone('#e9e7e0', 0, 0.6), kerb = tone('#c9c5ba', 0, 0.9), steel = tone('#c3c8cc', 0.7, 0.4)
  // ---- the forecourt: concrete in slabs, a drain, yellow lines where to stop ----
  b.box([0, -1.55, -0.3], [12, 3, 10.2], tone('#8d897f', 0, 0.95))
  b.box([0, -0.035, -0.3], [11.8, 0.045, 10], tone('#a5a197', 0, 0.95))
  for (const x of [-3, 0, 3]) b.box([x, -0.011, -0.3], [0.03, 0.006, 10], tone('#6d6a62', 0, 1))
  for (const z of [-3.6, 1.9]) b.box([0, -0.011, z], [11.8, 0.006, 0.03], tone('#6d6a62', 0, 1))
  b.box([0, -0.009, -5.15], [11.6, 0.008, 0.24], tone('#3d4043', 0.6, 0.6))
  for (let i = 0; i < 38; i++) b.box([-5.7 + i * 0.308, -0.004, -5.15], [0.05, 0.01, 0.22], tone('#17181a', 0.4, 0.7))
  for (const x of PUMPS) b.box([x, -0.009, -1.75], [2.6, 0.008, 0.09], tone('#e0b323', 0, 0.8))
  for (const [x, z, r] of [[-1.6, -2.5, 0.42], [2.5, -2.3, 0.3], [0.3, -1.6, 0.24]]) b.cyl([x, -0.009, z], r, 0.006, tone('#55514b', 0.1, 0.35), [0, 0, 0])

  // ---- the canopy ----
  for (const x of [-4.1, 4.1]) {
    b.box([x, 2.25, -0.5], [0.34, 4.5, 0.34], white)
    b.box([x, 0.55, -0.5], [0.4, 1.1, 0.4], body)
    b.box([x, 1.14, -0.5], [0.42, 0.08, 0.42], trim)
    b.box([x, 0.07, -0.5], [0.9, 0.16, 0.9], kerb)
  }
  b.box([0, 4.62, -0.7], [10.6, 0.24, 6.6], tone('#dcdad2', 0, 0.8))
  for (let i = 0; i < 17; i++) b.box([-5 + i * 0.625, 4.49, -0.7], [0.02, 0.02, 6.4], tone('#aeb1b0', 0.2, 0.7))
  for (const x of [-3.2, 0, 3.2]) for (const z of [-2.5, 0.9]) { b.box([x, 4.48, z], [0.62, 0.05, 0.62], steel); b.box([x, 4.45, z], [0.52, 0.02, 0.52], MAT.lamp) }
  for (const [z, d] of [[-4.02, 0.06], [2.62, 0.06]]) { b.box([0, 4.86, z], [10.72, 0.82, d], body); b.box([0, 4.52, z - Math.sign(-z) * -0.01], [10.74, 0.12, d + 0.03], trim); b.box([0, 5.29, z], [10.76, 0.05, d + 0.06], white) }
  for (const x of [-5.34, 5.34]) { b.box([x, 4.86, -0.7], [0.06, 0.82, 6.7], body); b.box([x, 4.52, -0.7], [0.09, 0.12, 6.72], trim); b.box([x, 5.29, -0.7], [0.12, 0.05, 6.76], white) }
  face(place, paint(`name:${k}:${name}`, 1712, 128, (g) => {
    g.fillStyle = main; g.fillRect(0, 0, 1712, 128); g.translate(340, 0)
    g.fillStyle = second; g.beginPath(); g.arc(64, 64, 42, 0, 7); g.fill()
    // A drop of fuel in the disc.
    g.fillStyle = main; g.beginPath(); g.moveTo(64, 34); g.quadraticCurveTo(92, 72, 64, 92); g.quadraticCurveTo(36, 72, 64, 34); g.fill()
    g.fillStyle = text; g.textBaseline = 'middle'; g.font = '700 60px "Mukta", "Noto Sans Devanagari", system-ui'; g.fillText(name, 132, 50, 860)
    g.font = '500 30px "Mukta", "Noto Sans Devanagari", system-ui'; g.fillStyle = k === 1 ? '#d9e6f6' : '#fff2c4'; g.fillText('पेट्रोल पम्प · PETROL · DIESEL', 134, 104, 700)
  }, 0.12), 10.7, 0.72, [0, 4.92, -4.06])

  // ---- pumps on their islands ----
  const screen = paint('dial', 256, 256, (g) => {
    g.fillStyle = '#d9dcda'; g.fillRect(0, 0, 256, 256)
    g.fillStyle = '#101a14'; g.fillRect(18, 16, 220, 150)
    g.font = '700 34px monospace'; g.textAlign = 'right'
    for (const [i, [v, u]] of [['500.00', 'Rs'], ['2.94', 'L'], ['170.00', 'Rs/L']].entries()) { g.fillStyle = '#ff5b3a'; g.fillText(v, 176, 52 + i * 46); g.fillStyle = '#d8dcd8'; g.font = '20px system-ui'; g.fillText(u, 230, 50 + i * 46); g.font = '700 34px monospace' }
    g.fillStyle = '#33383a'; for (let i = 0; i < 8; i++) { g.fillRect(28 + (i % 4) * 52, 182 + Math.floor(i / 4) * 34, 42, 26) }
  }, 0.35)
  PUMPS.forEach((x, i) => {
    b.box([x, 0.06, -0.5], [2.1, 0.2, 1.05], kerb)
    for (let q = 0; q < 7; q++) b.box([x - 0.9 + q * 0.3, 0.08, -1.03], [0.15, 0.17, 0.02], q % 2 ? tone('#f0c022', 0, 0.7) : tone('#1b1c1e', 0, 0.7))
    b.box([x, 0.24, -0.5], [0.92, 0.16, 0.56], tone('#34373a', 0.3, 0.6))
    b.box([x, 0.78, -0.5], [0.86, 0.94, 0.5], body)
    b.box([x, 0.78, -0.757], [0.62, 0.78, 0.02], tone('#f0efea', 0, 0.45))
    b.box([x, 1.47, -0.5], [0.86, 0.46, 0.46], white)
    b.box([x, 1.77, -0.5], [0.94, 0.16, 0.54], body)
    b.box([x, 1.87, -0.5], [0.8, 0.05, 0.42], trim)
    for (const [z, turn] of [[-0.735, Math.PI], [-0.265, 0]] as const) face(place, screen, 0.66, 0.42, [x, 1.47, z], turn)
    face(place, paint(`fuel${i}`, 128, 128, (g) => { g.fillStyle = i ? '#1f8a4c' : '#d43a22'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 30px system-ui'; g.fillText(i ? 'DIESEL' : 'PETROL', 64, 56, 116); g.font = '600 28px system-ui'; g.fillText(i ? 'डिजेल' : 'पेट्रोल', 64, 96, 116) }), 0.4, 0.4, [x, 0.8, -0.77])
    // Two hoses, each hung in its holster.
    for (const s of [-1, 1]) {
      const u = x + s * 0.47
      b.box([u, 1.12, -0.52], [0.08, 0.34, 0.2], tone('#222427', 0.1, 0.5))
      b.tube([[u, 1.68, -0.5], [u + s * 0.2, 1.5, -0.55], [u + s * 0.3, 0.75, -0.66], [u + s * 0.2, 0.34, -0.72], [u + s * 0.1, 0.62, -0.7], [u + s * 0.06, 0.98, -0.62]], 0.022, MAT.rubber)
      b.box([u + s * 0.06, 1.1, -0.62], [0.06, 0.2, 0.07], i ? tone('#1f8a4c', 0, 0.5) : tone('#d43a22', 0, 0.5))
      b.rod([u + s * 0.06, 1.2, -0.62], [u + s * 0.04, 1.3, -0.52], 0.014, MAT.chrome)
    }
    // Hoops of steel at the island's ends.
    for (const s of [-1, 1]) b.tube([[x + s * 0.92, 0.1, -0.86], [x + s * 0.92, 0.72, -0.84], [x + s * 0.92, 0.76, -0.5], [x + s * 0.92, 0.72, -0.16], [x + s * 0.92, 0.1, -0.14]], 0.035, tone('#f0c022', 0.2, 0.5))
  })

  // ---- the office: glass front, a shuttered store, a flat roof with a tank ----
  b.box([0.4, 1.5, 3.55], [7, 3, 2.3], white)
  b.box([0.4, 0.22, 3.5], [7.06, 0.5, 2.34], body)
  b.box([0.4, 3.08, 3.45], [7.4, 0.2, 2.75], tone('#d8d5cb', 0, 0.8))
  b.box([0.4, 3.32, 2.12], [7.4, 0.34, 0.07], body)
  b.box([0.4, 3.13, 2.11], [7.42, 0.07, 0.08], trim)
  const pane = tone('#2b3b45', 0.55, 0.12), frame = tone('#dfe2e3', 0.5, 0.4)
  b.box([-0.75, 1.4, 2.4], [3.5, 2.1, 0.05], frame)
  for (let i = 0; i < 3; i++) b.box([-1.9 + i * 1.15, 1.45, 2.37], [1.02, 1.9, 0.03], pane)
  b.box([-0.18 - 0.42, 1.35, 2.33], [0.04, 0.5, 0.05], MAT.chrome)
  for (const [x, w, h, y, c] of [[-2.2, 0.36, 0.5, 1.9, '#f2d24a'], [-1.7, 0.3, 0.42, 1.95, '#e7eef2'], [0.75, 0.4, 0.55, 1.8, '#c8443a']] as const) b.box([x, y, 2.35], [w, h, 0.015], tone(c, 0, 0.7))
  b.box([2.55, 1.3, 2.39], [2.1, 2.35, 0.05], tone('#8b9094', 0.5, 0.55))
  for (let i = 0; i < 15; i++) b.box([2.55, 0.2 + i * 0.155, 2.355], [2.04, 0.05, 0.03], tone('#a3a8ab', 0.55, 0.5))
  b.box([0.4, -0.0, 2.05], [7.2, 0.14, 0.7], kerb)
  b.cyl([2.9, 3.75, 3.8], 0.5, 1.1, tone('#17181b', 0, 0.6), [0, 0, 0])
  b.cyl([2.9, 4.34, 3.8], 0.3, 0.1, tone('#17181b', 0, 0.6), [0, 0, 0])
  b.box([-2.2, 3.4, 3.8], [1.3, 0.05, 0.9], tone('#1b2a44', 0.4, 0.25), [0.4, 0, 0])
  b.box([3.4, 2.75, 2.28], [0.3, 0.14, 0.2], steel)
  // Oil on a rack, a bench, a plant, a bin.
  b.box([-4.6, 0.5, 3.2], [1.3, 0.05, 0.5], steel)
  b.box([-4.6, 0.95, 3.32], [1.3, 0.05, 0.3], steel)
  for (const x of [-5.2, -4]) b.box([x, 0.62, 3.25], [0.05, 1.24, 0.5], steel)
  for (let i = 0; i < 14; i++) { const c = tone(['#d8322c', '#e9b21e', '#2459a6', '#1c1d20', '#2f8f52'][(i * 3) % 5], 0, 0.45), y = i < 7 ? 0.64 : 1.09; b.box([-5.07 + (i % 7) * 0.16, y, i < 7 ? 3.15 : 3.3], [0.12, 0.23, 0.09], c); b.cyl([-5.07 + (i % 7) * 0.16, y + 0.14, i < 7 ? 3.15 : 3.3], 0.025, 0.05, tone('#111', 0, 0.6), [0, 0, 0], 8) }
  for (const x of [-4.8, -4.2]) { b.cyl([x, 0.42, 4.15], 0.29, 0.86, tone(x < -4.5 ? '#2459a6' : '#b32a22', 0.35, 0.5), [0, 0, 0]); for (const y of [0.16, 0.42, 0.68]) b.cyl([x, y, 4.15], 0.3, 0.03, tone('#3b3e42', 0.5, 0.5), [0, 0, 0]) }
  // Red buckets of sand on a stand, and the extinguisher.
  b.box([5.2, 1.3, 3.0], [0.06, 0.06, 1.7], tone('#a3201b', 0.2, 0.5))
  for (const z of [2.2, 3.8]) b.rod([5.2, 0, z], [5.2, 1.34, z], 0.03, tone('#a3201b', 0.2, 0.5))
  for (let i = 0; i < 4; i++) { const z = 2.4 + i * 0.4; b.cyl([5.2, 0.98, z], 0.14, 0.26, tone('#c22a22', 0.1, 0.45), [0, 0, 0], 14); b.cyl([5.2, 1.115, z], 0.125, 0.01, tone('#c9b184', 0, 1), [0, 0, 0], 14) }
  b.cyl([4.25, 0.36, 2.45], 0.09, 0.5, tone('#c22a22', 0.1, 0.4), [0, 0, 0])
  b.cyl([4.25, 0.65, 2.45], 0.03, 0.1, MAT.black, [0, 0, 0])
  // Air for the tyres.
  b.box([5.3, 0.62, 1.3], [0.46, 1.24, 0.42], tone('#2459a6', 0.1, 0.45))
  b.box([5.3, 1.02, 1.08], [0.34, 0.26, 0.02], white)
  b.cyl([5.3, 1.42, 1.3], 0.17, 0.12, white, [Math.PI / 2, 0, 0])
  for (const r of [0.16, 0.2, 0.24]) b.tube(Array.from({ length: 13 }, (_, i): V3 => [5.05 - 0.02, 0.6 + Math.sin(i * 0.5236) * r, 1.3 + Math.cos(i * 0.5236) * r]), 0.016, MAT.rubber)
  face(place, paint('air', 128, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#2459a6'; g.textAlign = 'center'; g.font = '700 26px system-ui'; g.fillText('AIR हावा', 64, 42, 116) }), 0.32, 0.18, [5.3, 1.03, 1.066])

  // ---- the price tower by the road ----
  b.box([-5.35, 0.1, -4.6], [1.35, 0.3, 0.6], kerb)
  b.box([-5.35, 2.05, -4.6], [1.05, 3.8, 0.24], body)
  b.box([-5.35, 4.0, -4.6], [1.15, 0.12, 0.32], trim)
  const board = paint(`price${k}`, 256, 860, (g) => {
    g.fillStyle = main; g.fillRect(0, 0, 256, 860)
    g.fillStyle = second; g.beginPath(); g.arc(128, 124, 84, 0, 7); g.fill()
    g.fillStyle = main; g.beginPath(); g.moveTo(128, 58); g.quadraticCurveTo(186, 142, 128, 184); g.quadraticCurveTo(70, 142, 128, 58); g.fill()
    g.textAlign = 'center'
    for (const [i, [np, en, rs]] of [['पेट्रोल', 'PETROL', '170'], ['डिजेल', 'DIESEL', '155'], ['मट्टितेल', 'KEROSENE', '155']].entries()) {
      const y = 246 + i * 196
      g.fillStyle = '#f4f3ee'; g.fillRect(14, y, 228, 178)
      g.fillStyle = '#23272a'; g.font = '600 30px "Mukta", "Noto Sans Devanagari", system-ui'; g.fillText(np, 128, y + 36); g.font = '600 20px system-ui'; g.fillText(en, 128, y + 62)
      g.fillStyle = '#101314'; g.fillRect(28, y + 76, 200, 88); g.fillStyle = '#ff5b3a'; g.font = '700 72px monospace'; g.fillText(rs, 128, y + 146)
    }
  }, 0.25)
  face(place, board, 0.96, 3.3, [-5.35, 2.15, -4.725])
  face(place, board, 0.96, 3.3, [-5.35, 2.15, -4.475], 0)
  face(place, paint('nosmoke', 256, 128, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#c8201c'; g.lineWidth = 9; g.beginPath(); g.arc(62, 64, 42, 0, 7); g.moveTo(32, 34); g.lineTo(92, 94); g.stroke()
    g.fillStyle = '#23272a'; g.fillRect(36, 60, 50, 9); g.textAlign = 'center'; g.font = '700 24px "Mukta", "Noto Sans Devanagari", system-ui'; g.fillStyle = '#c8201c'; g.fillText('धूम्रपान निषेध', 180, 56, 140); g.font = '600 20px system-ui'; g.fillText('NO SMOKING', 180, 90, 140)
  }), 0.9, 0.45, [3.2, 2.2, 2.34])
}
