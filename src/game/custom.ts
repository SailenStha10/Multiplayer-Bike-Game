// Bolts a rider's chosen parts onto the built bike.
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three'
import type { BikeConfig } from '../config/bikes'
import type { Custom } from '../config/custom'
import { Builder, lacquer, MAT, std, type V3 } from './builder'
import { LOOK, type BikeModel } from './bikeMesh'

const decals = new Map<string, MeshBasicMaterial>()
function decal(kind: string) {
  let m = decals.get(kind)
  if (m) return m
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 96
  const g = canvas.getContext('2d')!
  const shape = (colour: string, points: number[]) => {
    g.fillStyle = colour
    g.beginPath()
    g.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1])
    g.fill()
  }
  if (kind === 'stripes') for (const [y, c] of [[24, '#fff'], [44, '#c0261c'], [64, '#fff']] as const) shape(c, [10, y, 246, y - 12, 246, y - 2, 10, y + 10])
  if (kind === 'flames') { shape('#ff5a0a', [10, 60, 90, 20, 80, 45, 180, 10, 140, 48, 250, 36, 120, 80, 40, 82]); shape('#ffd21a', [20, 62, 80, 42, 75, 58, 140, 40, 90, 74]) }
  if (kind === 'flag') {
    for (const [dy] of [[0], [34]]) { shape('#1f3f8f', [80, 4 + dy, 184, 56 + dy, 80, 60 + dy]); shape('#dc143c', [86, 12 + dy, 170, 52 + dy, 86, 55 + dy]) }
    g.fillStyle = '#fff'
    for (const [x, y, r] of [[105, 40, 7], [105, 76, 10]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
  }
  if (kind === 'mountain') { shape('#e9eef5', [10, 86, 80, 20, 115, 55, 160, 8, 248, 86]); shape('#5a6f8c', [40, 86, 85, 48, 120, 70, 165, 38, 220, 86]) }
  if (kind === 'name') { g.fillStyle = '#fff'; g.font = 'italic bold 44px system-ui'; g.textAlign = 'center'; g.lineWidth = 8; g.strokeStyle = '#8a1220'; g.strokeText('CHUNARI', 128, 44); g.fillText('CHUNARI', 128, 44); g.strokeText('CHUNARI', 128, 88); g.fillText('CHUNARI', 128, 88) }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  decals.set(kind, (m = new MeshBasicMaterial({ map, transparent: true, depthWrite: false })))
  return m
}

export function fitParts(model: BikeModel, bike: BikeConfig, custom: Custom) {
  const look = LOOK[bike.style]
  const half = bike.wheelbase / 2
  const r = look.wheel, seat = look.seat
  const rings = (radius: number, tube: number, colour: string, x: number) =>
    model.wheels.forEach((wheel) => {
      for (const s of x ? [-1, 1] : [0]) {
        const ring = new Mesh(new TorusGeometry(radius, tube, 6, 40), colour === 'black' ? MAT.rubber : std(colour, 0.5, 0.35))
        ring.rotation.y = Math.PI / 2
        ring.position.x = s * x
        wheel.add(ring)
      }
    })
  if (custom.rim) rings(r - look.tyre - 0.008, 0.016, custom.rim, 0.028)
  if (custom.tyre === 'white') rings(r - look.tyre * 0.55, 0.014, '#eeeae0', look.tyre * 0.72)
  if (custom.tyre === 'redline') rings(r - look.tyre * 0.45, 0.007, '#d62a20', look.tyre * 0.75)
  if (custom.tyre === 'knobbly') model.wheels.forEach((wheel) => {
    const knobs = new Builder()
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; knobs.box([(i % 2 ? 1 : -1) * 0.025, Math.cos(a) * r, Math.sin(a) * r], [0.07, 0.035, 0.035], MAT.rubber, [a, 0, 0]) }
    wheel.add(knobs.build())
  })

  const b = new Builder()
  if (custom.exhaust === 'sport') {
    b.rod([0.21, 0.42, half - 0.28], [0.23, 0.54, half + 0.2], 0.085, MAT.cast)
    b.rod([0.228, 0.53, half + 0.16], [0.233, 0.555, half + 0.25], 0.07, MAT.chrome)
  }
  if (custom.exhaust === 'twin') for (const s of [-1, 1]) {
    b.tube([[s * 0.12, 0.3, 0], [s * 0.19, 0.36, half - 0.3], [s * 0.2, 0.42, half + 0.22]], 0.042, MAT.chrome)
    b.rod([s * 0.2, 0.42, half + 0.22], [s * 0.2, 0.422, half + 0.25], 0.03, MAT.black)
  }
  if (custom.exhaust === 'short') { b.rod([0.18, 0.33, 0.05], [0.22, 0.36, half - 0.2], 0.065, MAT.chrome); b.rod([0.22, 0.36, half - 0.2], [0.222, 0.362, half - 0.17], 0.045, MAT.black) }
  if (custom.guard) for (const s of [-1, 1]) b.tube([[s * 0.1, 0.72, -0.34], [s * 0.34, 0.62, -0.36], [s * 0.34, 0.34, -0.26], [s * 0.1, 0.3, -0.22]], 0.02, MAT.chrome)
  if (custom.lamps) for (const s of [-1, 1]) {
    b.rod([s * 0.11, 0.66, -half + 0.16], [s * 0.2, 0.68, -half + 0.12], 0.012, MAT.black)
    b.blob([s * 0.22, 0.68, -half + 0.1], [0.09, 0.09, 0.08], MAT.black)
    b.blob([s * 0.22, 0.68, -half + 0.065], [0.065, 0.065, 0.02], std('#fff6d8', 0, 0.3, { emissive: '#bfae70' }))
  }
  model.box = custom.box
  if (custom.box) {
    const paint = lacquer(custom.paint || bike.color)
    b.box([0, seat + 0.17, half + 0.18], [0.42, 0.3, 0.36], MAT.plastic)
    b.box([0, seat + 0.34, half + 0.18], [0.44, 0.05, 0.38], paint)
  }
  if (custom.mirrors) {
    // Bar-end mirrors, turning with the handlebar.
    const m = new Builder()
    const bars = look.bars
    for (const s of [-1, 1]) {
      const from: V3 = [s * 0.41, bars, -half + 0.3], to: V3 = [s * 0.47, bars - 0.02, -half + 0.3]
      m.rod(from, to, 0.008, MAT.black)
      m.blob([s * 0.5, bars - 0.02, -half + 0.3], [0.09, 0.09, 0.03], MAT.chrome)
    }
    const ends = m.build()
    model.steer.add(ends)
    // Placed against the grips, which are known exactly.
    ends.position.set(0, model.grips[1].y - model.steer.position.y - bars, model.grips[1].z - model.steer.position.z - (-half + 0.3))
  }
  model.group.add(b.build())
  if (custom.decal !== 'none') for (const s of [-1, 1]) {
    const art = new Mesh(new PlaneGeometry(0.34, 0.13), decal(custom.decal))
    art.position.set(s * (look.tankW * 1.12 + 0.004), seat + 0.03, -0.17)
    art.rotation.y = (s * Math.PI) / 2
    model.group.add(art)
  }
}
