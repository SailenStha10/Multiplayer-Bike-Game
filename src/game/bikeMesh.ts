// Original motorcycle models. Ground is y = 0, the bike faces -Z. The front end is a separate
// group that turns about the steering axis; wheels spin; dash and mirrors are live surfaces.
import {
  CanvasTexture, CircleGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, RepeatWrapping, SRGBColorSpace, Texture, TorusGeometry, type Object3D, Vector2, Vector3,
} from 'three'
import type { BikeConfig, BikeStyle } from '../config/bikes'
import { PARKED } from './moves'
import { detailFrame, detailFront, DETAIL } from './bikeDetail'
import { buildModelled, hasModel, type Fit } from './modelled'
import { buildDash, type DashState } from './dash'
import { Builder, lacquer, loft, MAT, std, type V3 } from './builder'

export interface Look {
  wheel: number; tyre: number; seat: number; bars: number; rake: number
  /** Tank half-width and depth */
  tankW: number; tankH: number
  pipe: number; spoked?: boolean; knobby?: boolean
  /** Torso lean of the rider, radians from upright */
  crouch: number
  /** How far back the rider sits, where it is not the usual place for the style */
  hipZ?: number
  /** Where a passenger sits and puts their feet, when the bike has its own place for that */
  behind?: { hip: [y: number, z: number]; foot: [x: number, y: number, z: number] }
}
export const LOOK: Record<BikeStyle, Look> = {
  street: { wheel: 0.305, tyre: 0.115, seat: 0.8, bars: 1.02, rake: 0.43, tankW: 0.17, tankH: 0.13, pipe: 0.055, crouch: 0.38 },
  faired: { wheel: 0.305, tyre: 0.135, seat: 0.81, bars: 0.95, rake: 0.41, tankW: 0.19, tankH: 0.14, pipe: 0.07, crouch: 0.66 },
  cruiser: { wheel: 0.325, tyre: 0.125, seat: 0.73, bars: 1.1, rake: 0.5, tankW: 0.18, tankH: 0.115, pipe: 0.052, spoked: true, crouch: 0.04 },
  roadster: { wheel: 0.31, tyre: 0.12, seat: 0.8, bars: 1.04, rake: 0.43, tankW: 0.17, tankH: 0.12, pipe: 0.05, crouch: 0.22 },
  naked: { wheel: 0.305, tyre: 0.14, seat: 0.83, bars: 1.02, rake: 0.41, tankW: 0.2, tankH: 0.15, pipe: 0.065, crouch: 0.4 },
  adventure: { wheel: 0.35, tyre: 0.12, seat: 0.86, bars: 1.17, rake: 0.46, tankW: 0.2, tankH: 0.16, pipe: 0.06, spoked: true, crouch: 0.12 },
  dirt: { wheel: 0.37, tyre: 0.1, seat: 0.92, bars: 1.2, rake: 0.46, tankW: 0.13, tankH: 0.12, pipe: 0.048, spoked: true, knobby: true, crouch: 0.2 },
}

/** Bikes whose own shape differs from their style's. */
const OWN: Record<string, Partial<Look>> = {
  classic350: { wheel: 0.32, tyre: 0.076, seat: 0.8, bars: 1.05, rake: 0.436, tankW: 0.17, hipZ: 0.27, behind: { hip: [0.945, 0.575], foot: [0.2, 0.355, 0.49] } },
  baap150: { wheel: 0.296, tyre: 0.066, seat: 0.775, bars: 1, rake: 0.445, tankW: 0.145, pipe: 0.045, hipZ: 0.27, crouch: 0.06, behind: { hip: [0.925, 0.6], foot: [0.19, 0.325, 0.42] } },
}
export function lookOf(bike: BikeConfig): Look & { hipZ: number } {
  return { hipZ: bike.style === 'cruiser' ? 0.24 : 0.2, ...LOOK[bike.style], ...OWN[bike.id] }
}

let treads: Record<'road' | 'block', MeshStandardMaterial> | null = null
/** Tyres with cut tread, a worn crown and lettering on the wall; the turned profile runs bead to bead up the picture. */
function tyreOf(kind: 'road' | 'block') {
  treads ??= Object.fromEntries((['road', 'block'] as const).map((k) => {
    const W = 2048, H = 256, make = (height: boolean) => {
      const canvas = document.createElement('canvas')
      canvas.width = W; canvas.height = H
      const g = canvas.getContext('2d')!, base = height ? '#9a9a9a' : '#17171a'
      g.fillStyle = base; g.fillRect(0, 0, W, H)
      // Road dust in the middle band, scrubbed rubber at the shoulders.
      if (!height) { const f = g.createLinearGradient(0, 70, 0, 186); f.addColorStop(0, 'rgba(70,62,52,0)'); f.addColorStop(0.5, 'rgba(92,82,70,0.55)'); f.addColorStop(1, 'rgba(70,62,52,0)'); g.fillStyle = f; g.fillRect(0, 60, W, 136) }
      g.strokeStyle = height ? '#101010' : '#060607'; g.lineCap = 'round'
      const n = k === 'road' ? 44 : 30
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
        const x = ((i + (s > 0 ? 0.5 : 0)) * W) / n
        g.lineWidth = k === 'road' ? 7 : 11
        g.beginPath(); g.moveTo(x, 128 + s * 6); g.quadraticCurveTo(x + 22, 128 + s * 26, x + 16, 128 + s * 58); g.stroke()
        if (k === 'road') { g.lineWidth = 4; g.beginPath(); g.moveTo(x + 26, 128 + s * 40); g.lineTo(x + 32, 128 + s * 66); g.stroke() }
      }
      if (k === 'road') { g.lineWidth = 5; g.beginPath(); g.moveTo(0, 128); g.lineTo(W, 128); g.stroke() }
      g.fillStyle = height ? '#e0e0e0' : '#3a3a3e'; g.font = 'bold 26px system-ui'; g.textAlign = 'center'
      for (let i = 0; i < 4; i++) { g.fillText('TUBELESS   110/70-17', (i + 0.5) * W / 4, 40); g.save(); g.translate((i + 0.5) * W / 4, 216); g.rotate(Math.PI); g.fillText('TUBELESS   110/70-17', 0, 8); g.restore() }
      const t = new CanvasTexture(canvas)
      t.anisotropy = 8
      t.wrapS = RepeatWrapping
      if (!height) t.colorSpace = SRGBColorSpace
      return t
    }
    return [k, new MeshStandardMaterial({ map: make(false), bumpMap: make(true), bumpScale: 2.5, roughness: 0.92 })]
  })) as Record<'road' | 'block', MeshStandardMaterial>
  return treads[kind]
}

function wheel(look: Look, width: number, rim: ReturnType<typeof std>, discs: number): Group {
  const b = new Builder()
  const r = look.wheel
  // Tyre: a rounded profile turned about the axle.
  const profile = [[r - 0.075, -width * 0.36], [r - 0.055, -width * 0.5], [r - 0.02, -width * 0.46], [r - 0.004, -width * 0.28], [r, 0], [r - 0.004, width * 0.28], [r - 0.02, width * 0.46], [r - 0.055, width * 0.5], [r - 0.075, width * 0.36]]
  b.add(new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 48), tyreOf(look.knobby || look.spoked ? 'block' : 'road'), [0, 0, 0], [0, 0, Math.PI / 2])
  const rimR = r - 0.082
  for (const x of [-width * 0.3, width * 0.3]) b.add(new TorusGeometry(rimR, 0.016, 10, 48), rim, [x, 0, 0], [0, Math.PI / 2, 0])
  b.add(new LatheGeometry([new Vector2(rimR - 0.012, -width * 0.3), new Vector2(rimR + 0.01, 0), new Vector2(rimR - 0.012, width * 0.3)], 48), rim, [0, 0, 0], [0, 0, Math.PI / 2])
  const spokes = look.spoked ? 32 : 5
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2
    const c = Math.cos(a), s = Math.sin(a)
    if (look.spoked) {
      const side = i % 2 ? 0.035 : -0.035
      b.rod([side, Math.cos(a + 0.55) * 0.05, Math.sin(a + 0.55) * 0.05], [0, c * rimR, s * rimR], 0.0028, MAT.chrome)
    } else {
      // Twin-spoke alloy
      for (const off of [-0.1, 0.1]) b.rod([0, c * 0.05, s * 0.05], [0, Math.cos(a + off) * rimR, Math.sin(a + off) * rimR], 0.017, rim, 0.01)
    }
  }
  if (look.knobby) for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2
    b.box([i % 2 ? 0.022 : -0.022, Math.cos(a) * r, Math.sin(a) * r], [width * 0.45, 0.028, 0.032], MAT.rubber, [a, 0, 0])
  }
  b.cyl([0, 0, 0], 0.05, width + 0.07, MAT.cast)
  b.cyl([0, 0, 0], 0.014, width + 0.13, MAT.chrome)
  for (let d = 0; d < discs; d++) {
    const x = (d ? -1 : 1) * (width * 0.5 + 0.012)
    b.add(new TorusGeometry(r * 0.43, 0.02, 2, 48), MAT.alloy, [x, 0, 0], [0, Math.PI / 2, 0], [0.3, 1, 1])
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      b.rod([x, Math.cos(a) * 0.045, Math.sin(a) * 0.045], [x, Math.cos(a + 0.4) * r * 0.42, Math.sin(a + 0.4) * r * 0.42], 0.008, MAT.cast)
    }
  }
  return b.build()
}

function plate(): Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = 160
  canvas.height = 112
  const g = canvas.getContext('2d')!
  g.fillStyle = '#b3201b'
  g.fillRect(0, 0, 160, 112)
  g.strokeStyle = g.fillStyle = '#fff'
  g.lineWidth = 4
  g.strokeRect(5, 5, 150, 102)
  g.textAlign = 'center'
  g.font = '700 34px system-ui'
  g.fillText('बा ६५ प', 80, 46)
  g.font = '700 42px system-ui'
  g.fillText('२०७७', 80, 93)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return new Mesh(new PlaneGeometry(0.16, 0.112), new MeshBasicMaterial({ map }))
}


export interface BikeModel {
  group: Group
  /** Rotate with setSteer */
  steer: Group
  wheels: Group[]
  setSteer(angle: number): void
  /** Slide the fork and swing the rear arm; metres of compression at each wheel */
  setSuspension(fork: number, shock: number): void
  /** Side stand on the left: 0 folded back, 1 down, touching the ground when the bike leans on it */
  setStand(down: number): void
  /** Hand grips in bike space for the current steering angle: left, right */
  grips: [Vector3, Vector3]
  pegs: [Vector3, Vector3]
  hip: Vector3
  /** Carries a top box behind the seat, which the leg has to pass in front of */
  box?: boolean
  crouch: number
  /** Where the rider's eyes are */
  eye: Vector3
  /** Where the instruments are */
  meter: Vector3
  drawDash(state: DashState): void
  /** Show a rear-view image in the mirrors; null restores plain glass */
  setMirror(texture: Texture | null): void
  /** The ordinary mirrors, which bar-end ones replace */
  mirrors: Object3D[]
  /** Which way each handgrip points, outwards, for the current steering angle; straight across if left out */
  bars?: [Vector3, Vector3]
  /** Lenses that light up themselves, on a modelled bike */
  lenses?: Lenses
  /** Otherwise, where the lamps are: x, y, z and size. `turns` if the front ones go with the handlebar. */
  lamps?: { front: Spot; rear: Spot; tail: Spot; head: Spot; turns: boolean }
  /** Extra lights from the garage, lit with the headlamp */
  extra?: Mesh[]
  /** A modelled bike's own silencer, which the garage's replace, and how far out its tyre walls are */
  stock?: { silencer: Object3D; guard?: Object3D; fit: Fit }
}
export type Spot = [x: number, y: number, z: number, size: number]
export interface Lenses { left: Mesh[]; right: Mesh[]; tail: Mesh[]; head: Mesh[]; /** In front of the headlamp */ glass: Mesh[] }

export function buildBike(bike: BikeConfig): BikeModel {
  if (hasModel(bike.id)) return buildModelled(bike)
  const look = lookOf(bike)
  const { wheel: r, tyre, seat, bars, rake, tankW, tankH } = look
  const half = bike.wheelbase / 2
  const style = bike.style
  const retro = style === 'cruiser' || style === 'roadster'
  const trail = style === 'dirt' || style === 'adventure'
  const body = lacquer(bike.color)
  const accent = lacquer(bike.color === '#dfe3e8' || bike.color === '#e5e7eb' ? '#1f4e9b' : '#d8dade')
  const rim = retro ? MAT.chrome : MAT.black
  const detail = DETAIL[bike.id] ?? {}
  const forkMat = detail.fork === 'gold' ? MAT.gold : detail.fork === 'black' ? MAT.black : retro ? MAT.chrome : style === 'naked' || style === 'faired' ? MAT.gold : MAT.black

  const group = new Group()
  const frame = new Builder()

  // ---- front end (turns) ----
  const headY = bars - 0.16
  const axisZ = (y: number) => -half + (y - r) * Math.tan(rake)
  const head: V3 = [0, headY, axisZ(headY)]
  const front = new Builder()
  const stalks = new Builder() // the mirrors, which can be taken off
  const lower = new Builder() // slides on the fork with the wheel
  for (const x of [-0.105, 0.105]) {
    lower.rod([x, r, -half], [x, r + 0.34, axisZ(r + 0.34)], 0.036, MAT.alloy) // slider
    front.rod([x, r + 0.16, axisZ(r + 0.16)], [x, headY + 0.1, axisZ(headY + 0.1)], 0.025, forkMat) // stanchion
    lower.box([x * 0.95, r + 0.1, axisZ(r + 0.1) + 0.06], [0.045, 0.1, 0.05], MAT.red) // caliper
    front.tube([[x * 0.9, bars - 0.02, head[2] + 0.02], [x * 1.1, headY - 0.2, axisZ(headY - 0.2) - 0.09], [x, r + 0.14, axisZ(r + 0.14) + 0.07]], 0.006, MAT.black) // brake hose
  }
  front.rod([-0.12, headY + 0.08, axisZ(headY + 0.08)], [0.12, headY + 0.08, axisZ(headY + 0.08)], 0.028, MAT.cast) // top yoke
  front.rod([-0.12, headY - 0.08, axisZ(headY - 0.08)], [0.12, headY - 0.08, axisZ(headY - 0.08)], 0.026, MAT.cast)

  // Handlebar, grips, levers, switchgear
  const barZ = head[2] + 0.07
  const gripX = 0.34
  for (const s of [-1, 1]) {
    front.tube([[0, bars - 0.06, barZ - 0.05], [s * 0.1, bars - 0.02, barZ - 0.04], [s * 0.22, bars, barZ - 0.005], [s * 0.3, bars, barZ]], 0.014, MAT.black)
    front.capsule([s * 0.29, bars, barZ], [s * 0.4, bars, barZ + 0.008], 0.021, MAT.rubber)
    front.blob([s * 0.415, bars, barZ + 0.009], [0.03, 0.045, 0.045], MAT.chrome)
    front.box([s * 0.262, bars, barZ], [0.05, 0.055, 0.055], MAT.plastic)
    front.tube([[s * 0.265, bars, barZ - 0.035], [s * 0.3, bars - 0.004, barZ - 0.07], [s * 0.4, bars - 0.008, barZ - 0.062]], 0.007, MAT.alloy)
    stalks.tube([[s * 0.24, bars + 0.01, barZ - 0.01], [s * 0.31, bars + 0.1, barZ - 0.07], [s * 0.41, bars + 0.165, barZ - 0.095]], 0.007, MAT.black) // mirror stalk
  }
  // What the rider looks down on: risers and clamp, ribbed grips, fluid pots, buttons and cables.
  for (const s of [-1, 1]) {
    front.rod([s * 0.045, headY + 0.07, axisZ(headY + 0.07)], [s * 0.045, bars - 0.035, barZ - 0.045], 0.016, MAT.cast)
    front.cyl([s * 0.045, bars - 0.035, barZ - 0.045], 0.024, 0.03, MAT.alloy)
    front.add(new TorusGeometry(0.026, 0.006, 8, 20), MAT.rubber, [s * 0.292, bars, barZ], [0, Math.PI / 2, 0])
    for (let i = 0; i < 6; i++) front.add(new TorusGeometry(0.0205, 0.0022, 6, 18), MAT.black, [s * (0.312 + i * 0.015), bars, barZ + 0.001 + i * 0.0012], [0, Math.PI / 2, 0])
    front.box([s * 0.232, bars + 0.006, barZ - 0.012], [0.028, 0.045, 0.05], MAT.cast) // lever perch
    front.blob([s * 0.4, bars - 0.008, barZ - 0.062], [0.018, 0.018, 0.018], MAT.alloy) // lever end
    front.tube([[s * 0.25, bars - 0.02, barZ - 0.03], [s * 0.17, bars + 0.03, barZ - 0.11], [s * 0.07, bars - 0.1, barZ - 0.09]], 0.0055, MAT.plastic)
    front.tube([[s * 0.262, bars - 0.025, barZ], [s * 0.15, bars - 0.075, barZ - 0.07], [s * 0.05, bars - 0.17, barZ - 0.05]], 0.0045, MAT.black)
  }
  front.box([0, bars - 0.035, barZ - 0.045], [0.14, 0.022, 0.042], MAT.alloy) // bar clamp
  front.cyl([0.215, bars + 0.034, barZ - 0.025], 0.024, 0.035, MAT.plastic, [0, 0, 0]) // brake fluid
  front.cyl([0.215, bars + 0.055, barZ - 0.025], 0.026, 0.008, MAT.cast, [0, 0, 0])
  front.blob([0.262, bars + 0.03, barZ + 0.012], [0.022, 0.014, 0.022], MAT.red) // engine stop
  front.blob([-0.262, bars + 0.03, barZ + 0.016], [0.02, 0.012, 0.02], MAT.amber) // indicators
  front.blob([-0.262, bars + 0.028, barZ - 0.014], [0.016, 0.01, 0.016], MAT.alloy) // horn
  // Mirror housings; the glass is added separately so it can show a live image.
  // Both are turned to the rider's eye, as anyone sets them.
  const hip = new Vector3(0, seat + 0.09, look.hipZ)
  const eye = new Vector3(0, hip.y + 0.72, hip.z - Math.sin(look.crouch) * 0.52 - 0.02)
  const mirrorAt = ([[-0.43, bars + 0.18, barZ - 0.06], [0.43, bars + 0.18, barZ - 0.06]] as V3[]).map((at) => {
    const to = eye.clone().sub(new Vector3(...at)).normalize()
    return { at, to, turn: [-Math.asin(to.y), Math.atan2(to.x, to.z), 0] as V3 }
  })
  for (const { at, turn } of mirrorAt) stalks.add(loft([
    { p: [0, 0, -0.05], w: 0.022, h: 0.018 }, { p: [0, 0, -0.04], w: 0.055, h: 0.034 }, { p: [0, 0, -0.016], w: 0.088, h: 0.053, n: 3 }, { p: [0, 0, 0.004], w: 0.092, h: 0.057, n: 3.4 },
  ]), MAT.black, at, turn)

  detailFront(front, bike, detail, { bars, barZ, axisZ, r, half, head })
  // Headlight and surround
  const lampY = bars - 0.17
  const lampZ = axisZ(lampY) - 0.12
  if (detail.lamp) {
    // Drawn by detailFront.
  } else if (retro) {
    front.blob([0, lampY, lampZ + 0.02], [0.2, 0.2, 0.17], style === 'cruiser' ? MAT.chrome : MAT.black)
    front.add(new TorusGeometry(0.082, 0.012, 8, 32), MAT.chrome, [0, lampY, lampZ - 0.055])
    front.blob([0, lampY, lampZ - 0.05], [0.155, 0.155, 0.04], MAT.lamp)
  } else if (style !== 'faired') {
    front.shell([
      { p: [0, lampY + 0.01, lampZ - 0.075], w: 0.05, h: 0.045 }, { p: [0, lampY + 0.015, lampZ - 0.04], w: 0.095, h: 0.085, n: 3.5 },
      { p: [0, lampY + 0.03, lampZ + 0.04], w: 0.11, h: 0.1, n: 3.5 }, { p: [0, lampY + 0.02, lampZ + 0.1], w: 0.06, h: 0.06 },
    ], trail || style === 'naked' ? body : MAT.plastic)
    front.blob([0, lampY + 0.005, lampZ - 0.07], [0.1, 0.075, 0.03], MAT.lamp)
  }
  if (style !== 'faired') for (const s of [-1, 1]) {
    front.rod([s * 0.08, lampY - 0.04, lampZ + 0.04], [s * 0.19, lampY - 0.04, lampZ + 0.04], 0.008, MAT.black)
    front.blob([s * 0.2, lampY - 0.04, lampZ + 0.035], [0.05, 0.035, 0.07], MAT.amber)
  }
  // Front mudguard
  const arch = (z0: number, radius: number, from: number, to: number, w: number) =>
    Array.from({ length: 7 }, (_, i) => {
      const a = from + ((to - from) * i) / 6
      return { p: [0, r + Math.cos(a) * radius, z0 + Math.sin(a) * radius] as V3, w: w * (i === 0 || i === 6 ? 0.5 : 1), h: 0.012, n: 3 }
    })
  if (trail) {
    front.shell([
      { p: [0, r * 2 + 0.06, -half - 0.36], w: 0.025, h: 0.012 }, { p: [0, r * 2 + 0.11, -half - 0.2], w: 0.07, h: 0.022 },
      { p: [0, r * 2 + 0.13, -half - 0.02], w: 0.095, h: 0.028 }, { p: [0, r * 2 + 0.09, -half + 0.17], w: 0.075, h: 0.02 },
    ], body)
  } else lower.shell(arch(-half, r + 0.04, -0.85, 0.95, tyre * 0.62), body)

  // Screen and dash surround
  if (style === 'adventure') {
    front.shell([
      { p: [0, bars + 0.02, head[2] - 0.13], w: 0.11, h: 0.008 }, { p: [0, bars + 0.13, head[2] - 0.1], w: 0.14, h: 0.008 },
      { p: [0, bars + 0.25, head[2] - 0.045], w: 0.1, h: 0.008 },
    ], MAT.glass)
    for (const x of [-0.09, 0.09]) front.rod([x, bars - 0.08, head[2] - 0.09], [x, bars + 0.08, head[2] - 0.11], 0.008, MAT.black)
  }
  const dashAt: V3 = [0, bars + 0.045, barZ - 0.09]

  // The bracket that carries the front plate.
  const tagAt: V3 = [0, r * 2 + (trail ? 0.2 : 0.14), -half - (trail ? 0.14 : 0.12)]
  front.rod([0, tagAt[1] - 0.02, tagAt[2] + 0.012], [0, tagAt[1] + 0.02, -half + 0.16], 0.008, MAT.black)
  front.box([0, tagAt[1], tagAt[2] + 0.008], [0.145, 0.1, 0.006], MAT.black, [0.18, 0, 0])
  const steer = new Group()
  const steerParts = front.build(head)
  const mirrors = stalks.build(head)
  steer.add(steerParts, mirrors)
  steer.position.set(...head)

  const frontWheel = wheel(look, tyre, detail.rim ? std(detail.rim, 0.6, 0.35) : rim, detail.discs ?? (style === 'naked' || style === 'faired' ? 2 : 1))
  frontWheel.position.set(0, r - head[1], -half - head[2])
  const slider = new Group()
  slider.add(lower.build(head), frontWheel)
  steer.add(slider)

  const local = (p: V3) => new Vector3(p[0] - head[0], p[1] - head[1], p[2] - head[2])

  // Instruments, tilted up toward the rider
  const dash = buildDash(bike.id)
  dash.group.position.copy(local([dashAt[0], dashAt[1] + 0.012, dashAt[2]]))
  dash.group.rotation.x = -0.75
  steer.add(dash.group)

  // Mirrors: a cupped shell with a rim, and glass that can show the road behind, turned to the rider.
  const blank = std('#6f8494', 1, 0.08)
  const glasses = mirrorAt.map(({ at, to, turn }, i) => {
    // A rounded pane, each showing its own side of the road behind.
    const pane = new CircleGeometry(1, 48), p = pane.getAttribute('position'), uv = pane.getAttribute('uv')
    for (let k = 1; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), e = 2 / 3.4
      p.setXY(k, Math.sign(x) * Math.abs(x) ** e * 0.083, Math.sign(y) * Math.abs(y) ** e * 0.049)
    }
    for (let k = 0; k < p.count; k++) uv.setXY(k, (i ? 0.69 : 0.31) + (p.getX(k) / 0.083) * 0.31, 0.5 + (p.getY(k) / 0.049) * 0.375)
    const glass = new Mesh(pane, blank)
    glass.position.copy(local(at)).addScaledVector(to, 0.0075)
    glass.rotation.set(turn[0], turn[1], 0, 'YXZ')
    steer.add(glass)
    return glass
  })
  // The front number plate, on its bracket over the mudguard.
  const tag = plate()
  tag.scale.setScalar(0.85)
  tag.rotation.set(-0.18, Math.PI, 0, 'YXZ')
  tag.position.set(0, tagAt[1] - head[1], tagAt[2] - head[2])
  steer.add(tag)
  group.add(steer)

  // ---- rear wheel and frame ----
  const rearWheel = wheel(look, tyre * (style === 'dirt' ? 1.15 : 1.35), detail.rim ? std(detail.rim, 0.6, 0.35) : rim, 0)
  const b = frame
  const pivot: V3 = [0, 0.43, 0.16]
  const swing = new Builder() // turns about the pivot with the wheel
  rearWheel.position.set(0, r - pivot[1], half - pivot[2])
  for (const x of [-0.1, 0.1]) {
    swing.rod([x, pivot[1], pivot[2]], [x, r, half], 0.034, retro ? MAT.black : MAT.alloy, 0.022) // swingarm
    b.tube([[x * 0.5, headY, head[2] + 0.03], [x, seat - 0.12, -0.14], [x, pivot[1] + 0.1, pivot[2]]], 0.028, MAT.black)
    b.tube([[x * 0.5, headY - 0.1, head[2]], [x * 0.9, 0.38, -0.26], [x, 0.24, -0.06], [x, pivot[1] - 0.08, pivot[2]]], 0.024, MAT.black)
    b.tube([[x, seat - 0.14, -0.1], [x * 0.95, seat - 0.1, half - 0.25], [x * 0.5, seat - 0.06, half + 0.02]], 0.018, MAT.black) // subframe
    b.rod([x * 0.95, pivot[1] + 0.12, pivot[2] + 0.06], [x * 0.9, seat - 0.11, half - 0.24], 0.018, MAT.black)
    b.rod([x * 1.2, 0.37, 0.1], [x * 2.1, 0.37, 0.1], 0.018, MAT.rubber) // pegs
    b.rod([x * 1.3, 0.45, half - 0.3], [x * 2, 0.45, half - 0.3], 0.014, MAT.alloy) // pillion peg
  }
  // Shock absorber with spring
  const shockA = new Vector3(0, 0.45, 0.24), shockB = new Vector3(0, seat - 0.16, 0.3)
  b.rod(shockA.toArray() as V3, shockB.toArray() as V3, 0.02, MAT.chrome)
  b.tube(Array.from({ length: 49 }, (_, i) => {
    const t = i / 48, a = t * Math.PI * 14
    const p = shockA.clone().lerp(shockB, 0.1 + t * 0.8)
    return [p.x + Math.cos(a) * 0.038, p.y, p.z + Math.sin(a) * 0.038] as V3
  }), 0.008, MAT.red)

  // Engine: crankcase, side covers, finned cylinder and head
  b.shell([{ p: [0, 0.37, -0.24], w: 0.08, h: 0.07 }, { p: [0, 0.38, -0.12], w: 0.14, h: 0.12, n: 3 }, { p: [0, 0.39, 0.04], w: 0.13, h: 0.11, n: 3 }, { p: [0, 0.4, 0.14], w: 0.08, h: 0.07 }], MAT.cast)
  for (const x of [-0.145, 0.145]) {
    b.cyl([x, 0.38, -0.02], 0.11, 0.045, MAT.black)
    b.cyl([x * 1.15, 0.38, -0.02], 0.065, 0.02, MAT.alloy)
    for (let i = 0; i < 6; i++) b.cyl([x * 1.17, 0.38 + Math.cos(i) * 0.085, -0.02 + Math.sin(i) * 0.085], 0.008, 0.02, MAT.chrome)
  }
  const lean = -0.3
  for (let i = 0; i < 10; i++) {
    const y = 0.48 + i * 0.022
    b.box([0, y, -0.14 - i * 0.022 * 0.3], [0.21 - (i > 7 ? 0.04 : 0), 0.008, 0.18], retro ? MAT.alloy : MAT.cast, [lean, 0, 0])
  }
  b.rod([0, 0.46, -0.13], [0, 0.7, -0.2], 0.07, MAT.black)
  b.blob([0, 0.71, -0.2], [0.17, 0.09, 0.15], MAT.cast, [lean, 0, 0])
  if (!retro) {
    b.box([0, 0.52, axisZ(0.55) + 0.14], [0.24, 0.22, 0.035], MAT.black, [-0.3, 0, 0]) // radiator
    for (let i = 0; i < 9; i++) b.box([0, 0.43 + i * 0.022, axisZ(0.55) + 0.12 - i * 0.007], [0.22, 0.004, 0.012], MAT.alloy, [-0.3, 0, 0])
  }

  // Chain and sprockets (left side)
  const cx = -0.085
  b.cyl([cx, 0.39, 0.1], 0.045, 0.012, MAT.cast)
  swing.cyl([cx, r, half], 0.1, 0.01, MAT.alloy)
  for (const dy of [-1, 1]) swing.rod([cx, 0.39 + dy * 0.045, 0.1], [cx, r + dy * 0.1, half], 0.009, MAT.cast)

  // Exhaust
  if (!detail.exhaust) {
  const tipY = trail ? seat - 0.2 : 0.4
  b.tube([[0.04, 0.62, -0.27], [0.1, 0.45, -0.38], [0.11, 0.24, -0.26], [0.13, 0.23, 0.08], [0.17, tipY * 0.7 + 0.08, half - 0.36], [0.18, tipY, half - 0.22]], 0.027, retro ? MAT.chrome : MAT.alloy)
  b.tube([[0.175, tipY, half - 0.26], [0.19, tipY + 0.035, half - 0.04], [0.19, tipY + 0.07, half + 0.18]], look.pipe, retro ? MAT.chrome : MAT.cast)
  b.cyl([0.19, tipY + 0.074, half + 0.2], look.pipe * 0.75, 0.04, MAT.black, [Math.PI / 2 - 0.15, 0, 0])
  if (!retro) b.box([0.19 + look.pipe * 0.9, tipY + 0.045, half - 0.02], [0.012, look.pipe * 1.1, 0.22], MAT.alloy, [-0.15, 0, 0])
  }

  // Fuel tank with a racing stripe and filler cap
  const tankY = seat + 0.02
  const front0 = head[2] + 0.1
  const tank: [number, number, number, number][] = style === 'cruiser' || style === 'roadster'
    ? [[front0, tankY - 0.02, 0.4, 0.4], [front0 + 0.1, tankY + 0.035, 0.95, 0.95], [-0.14, tankY + 0.035, 1, 1], [0.0, tankY, 0.75, 0.8], [0.09, tankY - 0.045, 0.45, 0.35]]
    : [[front0, tankY, 0.45, 0.45], [front0 + 0.08, tankY + 0.06, 1, 1.05], [-0.16, tankY + 0.07, 1.05, 1.1], [-0.02, tankY + 0.01, 0.62, 0.8], [0.08, tankY - 0.05, 0.42, 0.35]]
  b.shell(tank.map(([z, y, w, h]) => ({ p: [0, y, z] as V3, w: tankW * w, h: tankH * h * 0.8, n: style === 'naked' || trail ? 3.4 : 2.4 })), body)
  b.shell(tank.slice(1, 4).map(([z, y, , h]) => ({ p: [0, y + tankH * h * 0.8 - 0.006, z] as V3, w: 0.035, h: 0.008 })), retro ? MAT.chrome : accent)
  b.cyl([0, tankY + tankH * 0.9 + (retro ? 0 : 0.04), -0.19], 0.042, 0.018, MAT.chrome, [0, 0, 0])
  if (retro) for (const x of [-tankW * 0.97, tankW * 0.97]) b.blob([x, tankY + 0.02, -0.14], [0.02, 0.09, 0.2], MAT.rubber) // knee pads

  // Seat
  const tailUp = style === 'faired' || style === 'naked' ? 0.1 : trail ? 0.02 : style === 'cruiser' ? 0.0 : 0.03
  b.shell([
    { p: [0, seat - 0.035, 0.02], w: 0.07, h: 0.03 }, { p: [0, seat - 0.04, 0.14], w: 0.13, h: 0.045, n: 3 }, { p: [0, seat - 0.035, 0.27], w: 0.12, h: 0.04, n: 3 },
    { p: [0, seat + tailUp * 0.5, 0.4], w: 0.1, h: 0.038, n: 3 }, { p: [0, seat + tailUp, half - 0.1], w: 0.085, h: 0.032, n: 3 },
  ], MAT.leather)
  // Welted seams along both edges, and a strap for the passenger.
  for (const s of [-1, 1]) b.tube([[s * 0.105, seat - 0.012, 0.1], [s * 0.112, seat - 0.008, 0.24], [s * 0.093, seat + tailUp * 0.5 + 0.024, 0.4], [s * 0.074, seat + tailUp + 0.022, half - 0.12]], 0.0035, std('#4a4648', 0, 0.8))
  b.box([0, seat + tailUp * 0.35 + 0.024, 0.335], [0.2, 0.008, 0.034], MAT.black, [0.12, 0, 0])

  // Tail section, lights, plate, rear mudguard
  const end = half + 0.1
  b.shell([
    { p: [0, seat - 0.11, 0.16], w: 0.11, h: 0.05 }, { p: [0, seat - 0.08, 0.36], w: 0.135, h: 0.06, n: 3 },
    { p: [0, seat - 0.05 + tailUp * 0.6, half - 0.08], w: 0.1, h: 0.05, n: 3 }, { p: [0, seat - 0.015 + tailUp, end], w: 0.035, h: 0.022 },
  ], style === 'cruiser' ? MAT.black : body)
  b.blob([0, seat - 0.035 + tailUp, end + 0.005], [0.09, 0.045, 0.035], MAT.tail)
  const plateY = seat - 0.2
  b.rod([0, seat - 0.08, half - 0.05], [0, plateY + 0.02, end + 0.08], 0.014, MAT.black)
  for (const s of [-1, 1]) {
    b.rod([0, plateY + 0.1, end + 0.02], [s * 0.15, plateY + 0.1, end + 0.02], 0.007, MAT.black)
    b.blob([s * 0.16, plateY + 0.1, end + 0.02], [0.05, 0.035, 0.07], MAT.amber)
  }
  if (style === 'cruiser' || style === 'roadster') b.shell(arch(half, r + 0.045, style === 'cruiser' ? -0.7 : -0.5, style === 'cruiser' ? 1.6 : 0.9, tyre * 0.75), body)
  else b.shell(arch(half, r + 0.05, -0.3, 1.15, tyre * 0.5), MAT.plastic)

  // Style-specific bodywork
  if (style === 'faired') {
    const nose = axisZ(bars - 0.2) - 0.25
    b.shell([
      { p: [0, bars - 0.19, nose - 0.02], w: 0.04, h: 0.035 }, { p: [0, bars - 0.17, nose + 0.08], w: 0.15, h: 0.11, n: 2.8 },
      { p: [0, bars - 0.16, nose + 0.2], w: 0.19, h: 0.14, n: 3 }, { p: [0, bars - 0.21, nose + 0.29], w: 0.17, h: 0.1, n: 3 },
    ], body)
    for (const s of [-1, 1]) {
      b.blob([s * 0.075, bars - 0.19, nose + 0.035], [0.085, 0.038, 0.05], MAT.lamp, [0, s * 0.5, s * 0.25])
      b.blob([s * 0.19, bars - 0.17, nose + 0.17], [0.04, 0.03, 0.09], MAT.amber)
      // Side fairing panels with vents
      b.shell([
        { p: [s * 0.14, 0.66, nose + 0.2], w: 0.02, h: 0.11 }, { p: [s * 0.165, 0.56, -0.3], w: 0.03, h: 0.2, n: 4 },
        { p: [s * 0.16, 0.5, -0.1], w: 0.028, h: 0.19, n: 4 }, { p: [s * 0.12, 0.48, 0.1], w: 0.012, h: 0.07 },
      ], body)
      for (let i = 0; i < 3; i++) b.box([s * 0.195, 0.53 - i * 0.04, -0.21 + i * 0.03], [0.008, 0.012, 0.13], MAT.black, [0.55, 0, 0])
    }
    b.shell([{ p: [0, 0.23, -0.34], w: 0.07, h: 0.04 }, { p: [0, 0.21, -0.14], w: 0.14, h: 0.06, n: 4 }, { p: [0, 0.23, 0.1], w: 0.1, h: 0.05 }], body)
    b.shell([{ p: [0, bars - 0.06, nose + 0.1], w: 0.12, h: 0.008 }, { p: [0, bars + 0.04, nose + 0.2], w: 0.11, h: 0.008 }, { p: [0, bars + 0.1, nose + 0.3], w: 0.06, h: 0.008 }], MAT.glass)
  }
  if (style === 'naked') for (const s of [-1, 1]) {
    b.shell([{ p: [s * 0.13, seat - 0.06, axisZ(seat) + 0.02], w: 0.012, h: 0.04 }, { p: [s * 0.2, seat - 0.02, -0.29], w: 0.035, h: 0.1, n: 4 }, { p: [s * 0.16, seat - 0.11, -0.1], w: 0.015, h: 0.06 }], body)
  }
  if (style === 'adventure') {
    b.shell([{ p: [0, bars - 0.19, head[2] - 0.2], w: 0.02, h: 0.012 }, { p: [0, bars - 0.23, head[2] - 0.08], w: 0.09, h: 0.025 }], body) // beak
    b.box([0, seat - 0.005, half + 0.1], [0.28, 0.022, 0.22], MAT.black)
    for (const s of [-1, 1]) {
      b.shell([{ p: [s * 0.235, seat - 0.16, 0.34], w: 0.05, h: 0.1, n: 5 }, { p: [s * 0.25, seat - 0.15, half - 0.1], w: 0.08, h: 0.13, n: 5 }, { p: [s * 0.235, seat - 0.15, half + 0.16], w: 0.055, h: 0.11, n: 5 }], MAT.alloy)
      b.tube([[s * 0.1, 0.76, -0.33], [s * 0.21, 0.7, -0.4], [s * 0.22, 0.5, -0.34], [s * 0.13, 0.4, -0.25]], 0.014, MAT.black)
    }
    b.shell([{ p: [0, 0.22, -0.3], w: 0.08, h: 0.015 }, { p: [0, 0.19, -0.12], w: 0.13, h: 0.02, n: 4 }, { p: [0, 0.22, 0.1], w: 0.09, h: 0.015 }], MAT.alloy)
  }
  if (trail) for (const s of [-1, 1]) b.shell([{ p: [s * 0.11, seat - 0.04, axisZ(seat) + 0.04], w: 0.012, h: 0.05 }, { p: [s * 0.15, seat - 0.13, -0.24], w: 0.02, h: 0.12, n: 4 }, { p: [s * 0.12, seat - 0.12, -0.05], w: 0.01, h: 0.05 }], accent)
  // Side covers
  for (const s of [-1, 1]) b.shell([{ p: [s * 0.11, seat - 0.14, 0.04], w: 0.008, h: 0.04 }, { p: [s * 0.13, seat - 0.16, 0.2], w: 0.016, h: 0.085, n: 4 }, { p: [s * 0.11, seat - 0.13, 0.36], w: 0.008, h: 0.035 }], style === 'cruiser' || style === 'roadster' ? body : MAT.plastic)

  detailFrame(b, group, bike, detail, { seat, bars, half, r, tankW, tankH, tankY, headZ: head[2], tailUp })
  group.add(b.build())
  const arm = new Group()
  arm.position.set(...pivot)
  arm.add(swing.build(pivot), rearWheel)
  group.add(arm)
  const sign = plate()
  sign.position.set(0, plateY, end + 0.095)
  sign.rotation.x = -0.2
  group.add(sign)

  const restGrips = [-1, 1].map((s) => local([s * gripX, bars, barZ])) as [Vector3, Vector3]
  const axis = new Vector3(0, Math.cos(rake), Math.sin(rake))
  const turn = new Quaternion()
  const grips: [Vector3, Vector3] = [new Vector3(), new Vector3()]
  const setSteer = (angle: number) => {
    steer.quaternion.copy(turn.setFromAxisAngle(axis, -angle))
    restGrips.forEach((g, i) => grips[i].copy(g).applyQuaternion(turn).add(steer.position))
  }
  setSteer(0)
  const setSuspension = (fork: number, shock: number) => {
    slider.position.copy(axis).multiplyScalar(fork)
    arm.rotation.x = -Math.asin(shock / (half - pivot[2]))
  }

  const hinge = new Vector3(-0.12, 0.29, -0.02), foot = new Vector3(-0.3, 0.3 * Math.tan(PARKED), 0.0)
  const reach = foot.distanceTo(hinge), leg = new Builder()
  leg.rod([0, 0, 0], [0, -reach + 0.012, 0], 0.013, MAT.black, 0.01)
  leg.box([-0.012, -reach + 0.012, 0], [0.065, 0.012, 0.05], MAT.black)
  const stand = leg.build()
  stand.position.copy(hinge)
  group.add(stand)
  const below = new Vector3(0, -1, 0)
  const lowered = new Quaternion().setFromUnitVectors(below, foot.sub(hinge).normalize())
  const folded = new Quaternion().setFromUnitVectors(below, new Vector3(-0.08, -0.05, 1).normalize())
  const setStand = (down: number) => { stand.quaternion.slerpQuaternions(folded, lowered, down) }
  setStand(0)

  let mirrorMaterial: MeshBasicMaterial | null = null
  const setMirror = (texture: Texture | null) => {
    if (texture && !mirrorMaterial) mirrorMaterial = new MeshBasicMaterial({ map: texture, toneMapped: false, color: '#d6dee4' })
    glasses.forEach((m) => (m.material = (texture ? mirrorMaterial! : blank) as typeof blank))
  }

  return {
    group, steer, wheels: [frontWheel, rearWheel], setSteer, setSuspension, setStand, grips, hip, crouch: look.crouch, drawDash: dash.draw, setMirror,
    pegs: [new Vector3(-0.19, 0.4, 0.06), new Vector3(0.19, 0.4, 0.06)],
    meter: new Vector3(0, dashAt[1], dashAt[2]),
    eye, mirrors: [mirrors, ...glasses],
    lamps: {
      front: style === 'faired' ? [0.19, bars - 0.17, axisZ(bars - 0.2) - 0.08, 0.036] : [0.2, lampY - 0.04, lampZ + 0.03, 0.036], turns: style !== 'faired',
      rear: [0.16, plateY + 0.1, end + 0.022, 0.036], tail: [0, seat - 0.035 + tailUp, end + 0.005, 0.045],
      head: style === 'faired' ? [0, bars - 0.19, axisZ(bars - 0.2) - 0.235, 0.04] : [0, lampY, lampZ - 0.045, 0.045],
    },
  }
}
