// The bikes modelled in Blender (scripts/build-bikes.mjs). They do everything the code-built bikes do:
// steer, ride on their springs, fold their stands, and have live meters and mirrors.
import { BufferAttribute, CanvasTexture, Group, LOD, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3, type Material, type Object3D } from 'three'
import { bikeById, type BikeConfig } from '../config/bikes'
import { gltfLoader } from '../world/geometry'
import { arrow, far, odo, type DashState } from './dash'
import { lookOf, type BikeModel, type Lenses } from './bikeMesh'
import { face, MIRROR, roundPane, showing } from './mirrors'
import type { V3 } from './builder'
import type { Patch } from './sticker'

/** Saved choices and friends' games know the Lahure 350 by this id, from when it was the Classic 350. */
export const LAHURE = 'classic350'
export const BAAP = 'baap150'

type Rod = [from: V3, to: V3, radius: number, end?: number]
/** What the packed file cannot say about a bike; metres, in the game's directions (ahead is -z). */
interface Spec {
  file: string
  /** Which way the right grip points, outward */
  bar: V3
  /** Where a foot rests beside the peg */
  peg: [x: number, z: number]
  /** What of a rear strut is not spring */
  solid: number
  /** How far the fork and the rear springs may be squeezed before something touches */
  squeeze: [fork: number, shock: number]
  /** The speedometer's hand sweeps 270 degrees up to this, km/h */
  dial: number
  /** Round mirrors get a pane of this radius; others keep their modelled glass */
  mirror?: number
  /** Extras from the garage, placed for this bike. Pipes: chrome, cast, black. */
  fit: {
    walls: [front: number, rear: number]
    pipes: Record<string, { chrome: Rod[]; cast?: Rod[]; black: Rod[]; cross?: V3[] }>
    lamp: { x: number; y: number; z: number; from: number }
    box: { y: number; z: number; frame: V3[] }
    sticker: Patch
  }
}
export type Fit = Spec['fit']

const both = (rods: Rod[]): Rod[] => rods.flatMap(([a, b, ...r]) => [1, -1].map((s): Rod => [[a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], ...r]))
const SPECS: Record<string, Spec> = {
  [LAHURE]: {
    file: 'lahure350', bar: [0.165, -0.018, 0.065], peg: [0.22, 0.05], solid: 0.163, squeeze: [0.1, 0.08], dial: 160, mirror: 0.0675,
    fit: {
      walls: [0.0655, 0.0775],
      pipes: {
        sport: { chrome: [[[0.175, 0.212, 0.38], [0.183, 0.225, 0.46], 0.034, 0.06], [[0.194, 0.262, 0.86], [0.197, 0.268, 0.91], 0.05]], cast: [[[0.183, 0.225, 0.46], [0.194, 0.262, 0.86], 0.062]], black: [] },
        twin: { chrome: both([[[0.17, 0.212, 0.36], [0.177, 0.214, 0.5], 0.04], [[0.177, 0.214, 0.5], [0.186, 0.25, 0.95], 0.04]]), black: both([[[0.186, 0.25, 0.95], [0.187, 0.2525, 0.975], 0.03]]), cross: [[0.113, 0.3, -0.28], [-0.079, 0.2, -0.26], [-0.147, 0.19, 0], [-0.17, 0.212, 0.38]] },
        short: { chrome: [[[0.175, 0.212, 0.38], [0.183, 0.22, 0.6], 0.045]], black: [[[0.183, 0.22, 0.6], [0.184, 0.221, 0.625], 0.034]] },
      },
      lamp: { x: 0.195, y: 0.668, z: -0.56, from: 0.11 },
      box: { y: 0.868, z: 1.02, frame: [[0.11, 0.74, 0.715], [0.108, 0.68, 0.935]] },
      sticker: { z: -0.19, y: 0.826, long: 0.27, high: 0.105 },
    },
  },
  [BAAP]: {
    file: 'baap150', bar: [0.123, -0.0094, 0.0672], peg: [0.205, 0.042], solid: 0.193, squeeze: [0.075, 0.05], dial: 120,
    fit: {
      walls: [0.034, 0.039],
      pipes: {
        sport: { chrome: [[[0.113, 0.213, 0.08], [0.134, 0.226, 0.25], 0.022, 0.046], [[0.163, 0.284, 0.64], [0.166, 0.291, 0.68], 0.04]], cast: [[[0.134, 0.226, 0.25], [0.163, 0.284, 0.64], 0.05]], black: [] },
        twin: { chrome: both([[[0.115, 0.205, 0.09], [0.15, 0.222, 0.32], 0.022, 0.036], [[0.15, 0.222, 0.32], [0.165, 0.28, 0.78], 0.036]]), black: both([[[0.165, 0.28, 0.78], [0.166, 0.283, 0.8], 0.027]]), cross: [[0.07, 0.2, -0.1], [0, 0.155, -0.07], [-0.08, 0.165, 0], [-0.115, 0.205, 0.095]] },
        short: { chrome: [[[0.113, 0.213, 0.08], [0.136, 0.23, 0.27], 0.024, 0.038], [[0.136, 0.23, 0.27], [0.145, 0.25, 0.4], 0.038]], black: [[[0.145, 0.25, 0.4], [0.1465, 0.254, 0.42], 0.028]] },
      },
      lamp: { x: 0.18, y: 0.672, z: -0.47, from: 0.1 },
      box: { y: 0.905, z: 1.035, frame: [[0.12, 0.845, 0.94], [0.1, 0.83, 1.03]] },
      sticker: { z: -0.07, y: 0.765, long: 0.24, high: 0.085 },
    },
  },
}
/** Metres from the camera at which the lighter copies take over, and the meters are left out */
const FAR = 13, TINY = 42, DIALS = 22

const made = new Map<string, Object3D>()
/** Modelled, whether or not the file has arrived */
export const isModelled = (id: string) => id in SPECS
export const hasModel = (id: string) => made.has(id)

/** Loaded once, before the first screen. If one fails, its code-built bike stands in. */
export async function loadModelled() {
  await Promise.all(Object.entries(SPECS).map(async ([id, { file }]) => {
    try {
      made.set(id, prepare((await gltfLoader.loadAsync(`/bikes/${file}.glb`)).scene))
    } catch (error) {
      console.warn(`Could not load ${file}`, error)
    }
  }))
}

/** Puts each part's three versions into one object that shows whichever suits the distance. */
function prepare(scene: Object3D): Object3D {
  const bike = scene.getObjectByName('bike')!
  bike.removeFromParent()
  bike.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const m = o.material as MeshStandardMaterial
    o.castShadow = !m.transparent
    if (m.map) m.map.anisotropy = 8
    if (m.name === 're_lcd' || m.name === 're_navigator') o.material = new MeshBasicMaterial({ name: m.name, map: m.map, toneMapped: false })
    if (m.transparent) m.depthWrite = false
  })
  const nodes: Object3D[] = []
  bike.traverse((o) => { if (bike.getObjectByName(`${o.name}_far`) && o.name) nodes.push(o) })
  const named = new Set([...nodes.map((o) => o.name), 'gauge', 'gauge_glass', 'gauge_lcd', 'gauge_navigator', 'gauge_needle', 'gauge_needle_fuel', 'headlight', 'headlight_glass', 'mirror_left', 'mirror_right', 'mirror_arm_left', 'mirror_arm_right', 'grip_left', 'grip_right', 'tank_name'])
  for (const node of nodes) {
    const near = new Group(), far = bike.getObjectByName(`${node.name}_far`)!, tiny = bike.getObjectByName(`${node.name}_tiny`)!
    for (const c of [...node.children]) if (c !== far && c !== tiny && !named.has(c.name)) near.add(c)
    const lod = new LOD()
    lod.addLevel(near, 0, 0.08)
    lod.addLevel(far, FAR, 0.08)
    lod.addLevel(tiny, TINY, 0.08)
    node.add(lod)
  }
  // Each in a holder of its own, which keeps the name and the place.
  for (const name of ['gauge', 'gauge_glass', 'gauge_lcd', 'gauge_navigator', 'gauge_needle', 'gauge_needle_fuel', 'headlight_glass']) {
    const part = bike.getObjectByName(name)
    if (!part) continue
    const lod = new LOD(), holder = new Group()
    part.parent!.add(holder)
    holder.position.copy(part.position)
    holder.quaternion.copy(part.quaternion)
    part.position.set(0, 0, 0)
    part.quaternion.identity()
    part.name = ''
    holder.name = name
    lod.addLevel(part, 0)
    lod.addLevel(new Group(), name === 'headlight_glass' ? TINY : DIALS, 0.08)
    holder.add(lod)
  }
  return bike
}

const paints = new Map<string, MeshStandardMaterial>()
function painted(factory: MeshStandardMaterial, color: string) {
  let m = paints.get(color)
  if (!m) { paints.set(color, (m = factory.clone())); m.color.set(color) }
  return m
}

const ON = '#181e1a', OFF = '#a3b194'
const SEGMENTS: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', N: 'egc', '-': 'g' }
/** One digit of the small screen; its unlit segments show faintly, as they do on the real thing. */
function digit(g: CanvasRenderingContext2D, ch: string, x: number, y: number, w: number, h: number, t: number) {
  const lit = SEGMENTS[ch] ?? '', bar = (on: boolean, points: number[]) => {
    g.fillStyle = on ? ON : OFF
    g.beginPath()
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1])
    g.fill()
  }
  const flat = (s: string, at: number) => bar(lit.includes(s), [x + t * 0.6, at, x + t, at - t / 2, x + w - t, at - t / 2, x + w - t * 0.6, at, x + w - t, at + t / 2, x + t, at + t / 2])
  const tall = (s: string, at: number, a: number, b: number) => bar(lit.includes(s), [at, a + t * 0.15, at + t / 2, a + t * 0.6, at + t / 2, b - t * 0.6, at, b - t * 0.15, at - t / 2, b - t * 0.6, at - t / 2, a + t * 0.6])
  const top = y + t / 2, mid = y + h / 2, low = y + h - t / 2, left = x + t / 2, right = x + w - t / 2
  flat('a', top); flat('g', mid); flat('d', low)
  tall('f', left, top, mid); tall('b', right, top, mid); tall('e', left, mid, low); tall('c', right, mid, low)
}

const FONT = '"DIN Alternate", "Bahnschrift", system-ui'
function label(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left') {
  g.fillStyle = color; g.font = `700 ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'
  g.fillText(s, x, y)
}

function paintLcd(g: CanvasRenderingContext2D, s: DashState) {
  const back = g.createRadialGradient(512, 240, 40, 512, 240, 620)
  back.addColorStop(0, '#bac9aa'); back.addColorStop(1, '#9dab8e')
  g.fillStyle = back; g.fillRect(0, 0, 1024, 480)
  ;[...odo(s.km)].slice(-6).forEach((c, i) => digit(g, c, 50 + i * 92, 40, 74, 150, 17))
  label(g, 'km', 612, 146, 60, ON)
  label(g, 'ODO', 50, 262, 44, ON)
  label(g, `RANGE ${Math.round(s.range)}`, 190, 262, 44, ON)
  g.strokeStyle = ON; g.lineWidth = 7
  g.beginPath(); g.roundRect(760, 40, 215, 250, 18); g.stroke()
  digit(g, s.gear[0] ?? '-', 818, 70, 98, 188, 22)
  label(g, 'E', 50, 378, 76, ON); label(g, 'F', 628, 378, 76, ON)
  for (let i = 0; i < 8; i++) {
    // The last bar blinks by being drawn hollow: nearly empty.
    g.fillStyle = i < Math.ceil(s.fuel * 8) ? ON : OFF
    g.beginPath(); g.moveTo(118 + i * 62, 412); g.lineTo(166 + i * 62, 412); g.lineTo(166 + i * 62, 372 - i * 6); g.lineTo(118 + i * 62, 378 - i * 6); g.fill()
  }
  ;[...s.clock.replace(/\D/g, '').padStart(4, '0')].slice(0, 4).forEach((c, i) => digit(g, c, 722 + i * 64 + (i > 1 ? 18 : 0), 335, 50, 100, 12))
  g.fillStyle = ON
  for (const y of [365, 405]) { g.beginPath(); g.arc(852, y, 6, 0, 7); g.fill() }
}

/** The Baap's narrow window: the odometer and gear, or the next turn when there is one. */
function paintWindow(g: CanvasRenderingContext2D, s: DashState) {
  g.fillStyle = '#b0be9e'; g.fillRect(0, 0, 512, 112)
  if (s.turn) { arrow(g, s.turn.type, 52, 56, 40, ON); label(g, far(s.turn.metres), 112, 60, 80, ON) }
  else label(g, `${odo(s.km)} km`, 18, 60, 80, ON)
  label(g, s.gear, 494, 60, 92, ON, 'right')
}

function paintNavigator(g: CanvasRenderingContext2D, s: DashState) {
  g.fillStyle = '#05070a'; g.fillRect(0, 0, 512, 512)
  g.lineWidth = 8; g.strokeStyle = '#222a34'
  g.beginPath(); g.arc(256, 256, 232, 0, Math.PI * 2); g.stroke()
  if (s.turn) {
    // The ring closes as the turn comes up.
    g.strokeStyle = '#ffb328'
    g.beginPath(); g.arc(256, 256, 232, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.03, 1 - Math.min(1, s.turn.metres / 500))); g.stroke()
    arrow(g, s.turn.type, 256, 196, 92, '#fff')
    label(g, far(s.turn.metres), 256, 372, 76, '#fff', 'center')
  } else {
    label(g, s.clock, 256, 250, 124, '#fff', 'center')
    label(g, 'GHUMANTE', 256, 352, 34, '#96a6b8', 'center')
  }
}

/** A picture drawn live on one of the screens; made when first needed, so friends' bikes cost nothing. */
function screen(mesh: Mesh, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  map.flipY = false // as glTF has it
  mesh.material = new MeshBasicMaterial({ map, toneMapped: false })
  return { g: canvas.getContext('2d')!, map }
}

const Y = new Vector3(0, 1, 0)
const RAD = Math.PI / 180

/** A modelled mirror glass that is not round, given its own side of the picture of the road behind. */
function ownPane(glass: Mesh, right: boolean) {
  const g = glass.geometry.clone(), p = g.getAttribute('position')
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (right ? 0.69 : 0.31) + ((p.getX(i) - min.x) / (max.x - min.x) - 0.5) * 0.54
    uv[i * 2 + 1] = 0.5 + ((p.getY(i) - min.y) / (max.y - min.y) - 0.5) * 0.7
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  glass.geometry = g
}

export function buildModelled(bike: BikeConfig): BikeModel {
  const spec = SPECS[bike.id], group = new Group(), body = made.get(bike.id)!.clone(true)
  group.add(body)
  const get = (name: string) => body.getObjectByName(name)!
  const at = (name: string) => get(name).getWorldPosition(new Vector3())
  group.updateMatrixWorld(true)
  const look = lookOf(bike), factory = bike.color === bikeById(bike.id).color
  const screens: Record<string, Mesh> = {}
  body.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const m = o.material as MeshStandardMaterial
    if (m.name === 're_paint' && !factory) o.material = painted(m, bike.color)
    if (m.name === 're_lcd' || m.name === 're_navigator') screens[m.name] = o
  })

  const steer = get('steer') as Group, slider = get('fork_lower'), arm = get('swingarm'), stand = get('stand_side'), needle = get('gauge_needle'), fuel = body.getObjectByName('gauge_needle_fuel')
  const upper = get('shock_upper'), lower = get('shock_lower'), coil = get('shock_spring')
  const ahead = steer.quaternion.clone(), down = slider.position.y, zero = needle.quaternion.clone(), empty = fuel?.quaternion.clone(), turn = new Quaternion()

  const restGrips = (['grip_left', 'grip_right'] as const).map((n) => get(n).position.clone())
  const grips: [Vector3, Vector3] = [new Vector3(), new Vector3()]
  // The grips are swept back and droop a little, as the bar is bent.
  const restBars = [-1, 1].map((s) => new Vector3(s * spec.bar[0], spec.bar[1], spec.bar[2]).normalize().applyQuaternion(ahead.clone().invert()))
  const bars: [Vector3, Vector3] = [new Vector3(), new Vector3()]
  const setSteer = (angle: number) => {
    steer.quaternion.copy(ahead).multiply(turn.setFromAxisAngle(Y, -angle))
    restGrips.forEach((g, i) => {
      grips[i].copy(g).applyQuaternion(steer.quaternion).add(steer.position)
      bars[i].copy(restBars[i]).applyQuaternion(steer.quaternion)
    })
  }
  setSteer(0)

  // The springs are fixed to the frame at the top and to the swinging arm at the bottom.
  const top = upper.position.clone(), foot = lower.position.clone(), line = foot.clone().add(arm.position).sub(top)
  const long = line.length(), straight = line.clone().normalize(), upperRest = upper.quaternion.clone(), lowerRest = lower.quaternion.clone()
  const reach = bike.wheelbase / 2 - arm.position.z, now = new Vector3(), tilt = new Quaternion(), undo = new Quaternion()
  const setSuspension = (fork: number, shock: number) => {
    slider.position.y = down + Math.max(-0.05, Math.min(spec.squeeze[0], fork))
    arm.rotation.x = -Math.asin(Math.max(-0.05, Math.min(spec.squeeze[1], shock)) / reach)
    now.copy(foot).applyQuaternion(arm.quaternion).add(arm.position).sub(top)
    coil.scale.y = (now.length() - spec.solid) / (long - spec.solid)
    tilt.setFromUnitVectors(straight, now.normalize())
    upper.quaternion.copy(tilt).multiply(upperRest)
    lower.quaternion.copy(undo.copy(arm.quaternion).invert()).multiply(tilt).multiply(lowerRest)
  }
  const setStand = (d: number) => { stand.rotation.x = -(1 - d) * 1.536 }
  setStand(0)

  // Mirrors: panes in the modelled shells, each showing its own side of the road behind.
  let plain: Material = MIRROR
  const panes = ['mirror_left', 'mirror_right'].map((name, i) => {
    const old = get(name), s = i ? 1 : -1, to = new Vector3(-s * 0.16, -0.03, 1).normalize()
    let own: Mesh | null = null
    old.traverse((o) => { if (o instanceof Mesh) { own = o; plain = o.material } })
    if (!spec.mirror) { ownPane(own!, !!i); return own! as Mesh }
    const glass = new Mesh(roundPane(!!i, spec.mirror), plain)
    // Placed in the bike's own directions, then hung on the handlebar.
    glass.position.copy(old.getWorldPosition(new Vector3())).addScaledVector(to, 0.0016)
    face(glass, to)
    group.add(glass)
    steer.attach(glass)
    old.removeFromParent()
    return glass
  })
  const setMirror = showing(panes, plain)

  // Every level of detail has its own copy of each lens.
  const lenses: Lenses = { left: [], right: [], tail: [], head: [], glass: [] }
  body.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const which = /^re_lamp_(left|right|tail|head)$/.exec((o.material as MeshStandardMaterial).name)?.[1]
    if (which) lenses[which as keyof Lenses].push(o)
    if ((o.material as MeshStandardMaterial).name === 're_glass') lenses.glass.push(o)
  })

  type Screen = ReturnType<typeof screen>
  let drawn = '', lcd: Screen | null = null, pod: Screen | null = null
  const drawDash = (s: DashState) => {
    needle.quaternion.copy(zero).multiply(turn.setFromAxisAngle(Y, (-Math.min(spec.dial * 1.03, s.kmh) * 270 * RAD) / spec.dial))
    // Empty is ten degrees on from where the hand was modelled, full 250 further.
    fuel?.quaternion.copy(empty!).multiply(turn.setFromAxisAngle(Y, -(10 + 250 * Math.max(0, Math.min(1, s.fuel))) * RAD))
    const key = [s.gear, Math.ceil(s.fuel * 8), Math.floor(s.km), Math.round(s.range), s.clock, s.turn?.type, s.turn && Math.round(s.turn.metres / 10)].join()
    if (key === drawn) return
    drawn = key
    const small = !screens.re_navigator
    lcd ??= small ? screen(screens.re_lcd, 512, 112) : screen(screens.re_lcd, 1024, 480)
    if (small) paintWindow(lcd.g, s)
    else {
      pod ??= screen(screens.re_navigator, 512, 512)
      paintLcd(lcd.g, s)
      paintNavigator(pod.g, s)
      pod.map.needsUpdate = true
    }
    lcd.map.needsUpdate = true
  }

  const hip = new Vector3(0, look.seat + 0.09, look.hipZ), meter = at('gauge')
  if (fuel) meter.x = 0 // two dials, side by side
  const peg = at('peg_left').y + 0.02
  return {
    group, steer, wheels: [get('wheel_front') as Group, get('wheel_rear') as Group], setSteer, setSuspension, setStand, grips, bars, lenses, hip, crouch: look.crouch, drawDash, setMirror,
    pegs: [new Vector3(-spec.peg[0], peg, spec.peg[1]), new Vector3(spec.peg[0], peg, spec.peg[1])],
    meter,
    // A little nearer than the rider's own eyes, so the meters, kept to their true size, can be read.
    eye: new Vector3(0, hip.y + 0.6, hip.z - 0.08),
    mirrors: [get('mirror_arm_left'), get('mirror_arm_right'), ...panes],
    stock: { silencer: get('silencer'), guard: body.getObjectByName('leg_guard'), fit: spec.fit },
  }
}
