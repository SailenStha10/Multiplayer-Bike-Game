// Bolts a rider's chosen parts onto the built bike.
import { CanvasTexture, Mesh, MeshStandardMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, type Material } from 'three'
import type { BikeConfig } from '../config/bikes'
import type { Custom } from '../config/custom'
import { Builder, lacquer, MAT, std, type V3 } from './builder'
import { lookOf, type BikeModel } from './bikeMesh'
import { face, MIRROR, roundPane, showing } from './mirrors'
import { stick } from './sticker'
import { topBox } from './topbox'

const decals = new Map<string, MeshStandardMaterial>()
function decal(kind: string) {
  let m = decals.get(kind)
  if (m) return m
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 384
  const g = canvas.getContext('2d')!
  g.scale(4, 4)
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
  if (kind === 'name') { g.fillStyle = '#fff'; g.font = 'italic bold 40px system-ui'; g.textAlign = 'center'; g.lineWidth = 8; g.strokeStyle = '#8a1220'; g.strokeText('GHUMANTE', 128, 44); g.fillText('GHUMANTE', 128, 44); g.strokeText('NEPAL', 128, 88); g.fillText('NEPAL', 128, 88) }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  decals.set(kind, (m = new MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.38, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })))
  return m
}

export function fitParts(model: BikeModel, bike: BikeConfig, custom: Custom) {
  const look = lookOf(bike)
  const half = bike.wheelbase / 2
  const r = look.wheel, seat = look.seat
  const rings = (radius: number, tube: number, colour: string, x: number) =>
    model.wheels.forEach((wheel, n) => {
      for (const s of x ? [-1, 1] : [0]) {
        const ring = new Mesh(new TorusGeometry(radius, tube, 6, 40), colour === 'black' ? MAT.rubber : std(colour, 0.5, 0.35))
        ring.rotation.y = Math.PI / 2
        ring.position.x = s * (x && model.stock && x > 0.03 ? model.stock.fit.walls[n] : x)
        wheel.add(ring)
      }
    })
  if (custom.rim) rings(r - look.tyre - 0.008, 0.016, custom.rim, 0.028)
  if (custom.tyre === 'white') rings(r - look.tyre * 0.55, 0.014, '#eeeae0', look.tyre * 0.72)
  if (custom.tyre === 'redline') rings(r - look.tyre * 0.45, 0.007, '#d62a20', look.tyre * 0.75)
  if (custom.tyre === 'knobbly') model.wheels.forEach((wheel, n) => {
    const knobs = new Builder()
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; knobs.box([(i % 2 ? 1 : -1) * 0.025, Math.cos(a) * r, Math.sin(a) * r], [0.07, 0.035, 0.035], MAT.rubber, [a, 0, 0]) }
    const set = knobs.build()
    if (model.stock) set.scale.x = model.stock.fit.walls[n] / 0.0655 // no wider than the tyre
    wheel.add(set)
  })

  const b = new Builder()
  const { stock } = model
  if (stock) {
    // A modelled bike: the chosen pipe goes on where its own silencer comes off.
    stock.silencer.visible = custom.exhaust === 'stock'
    if (custom.exhaust !== 'stock') {
      const { chrome, cast, black, cross } = stock.fit.pipes[custom.exhaust]
      for (const [from, to, radius, end] of chrome) b.rod(from, to, radius, MAT.chrome, end)
      for (const [from, to, radius, end] of cast ?? []) b.rod(from, to, radius, MAT.cast, end)
      for (const [from, to, radius, end] of black) b.rod(from, to, radius, MAT.black, end)
      if (cross) b.tube(cross, 0.022, MAT.chrome)
    }
  } else if (custom.exhaust === 'sport') {
    b.rod([0.21, 0.42, half - 0.28], [0.23, 0.54, half + 0.2], 0.085, MAT.cast)
    b.rod([0.228, 0.53, half + 0.16], [0.233, 0.555, half + 0.25], 0.07, MAT.chrome)
  }
  if (!stock && custom.exhaust === 'twin') for (const s of [-1, 1]) {
    b.tube([[s * 0.12, 0.3, 0], [s * 0.19, 0.36, half - 0.3], [s * 0.2, 0.42, half + 0.22]], 0.042, MAT.chrome)
    b.rod([s * 0.2, 0.42, half + 0.22], [s * 0.2, 0.422, half + 0.25], 0.03, MAT.black)
  }
  if (!stock && custom.exhaust === 'short') { b.rod([0.18, 0.33, 0.05], [0.22, 0.36, half - 0.2], 0.065, MAT.chrome); b.rod([0.22, 0.36, half - 0.2], [0.222, 0.362, half - 0.17], 0.045, MAT.black) }
  // The bike's own leg guard makes way for the bigger one.
  if (custom.guard && stock?.guard) stock.guard.visible = false
  if (custom.guard) for (const s of [-1, 1]) b.tube([[s * 0.1, 0.72, -0.34], [s * 0.34, 0.62, -0.36], [s * 0.34, 0.34, -0.26], [s * 0.1, 0.3, -0.22]], 0.02, MAT.chrome)
  if (custom.lamps) {
    // Round auxiliary lights on brackets from the fork, so that they turn with the headlamp.
    const turns = bike.style !== 'faired', m = new Builder(), { x: wide, y, z, from } = stock?.fit.lamp ?? { x: 0.2, y: 0.68, z: -half + 0.07, from: 0.105 }
    const origin = turns ? model.steer.position : new Vector3()
    const holder = turns ? model.steer : model.group
    model.extra = []
    for (const s of [-1, 1]) {
      const x = s * wide
      m.rod([s * from, y - 0.004, z + 0.03], [x, y - 0.004, z + 0.03], 0.009, MAT.black)
      m.rod([x, y, z + 0.05], [x, y, z + 0.004], 0.03, MAT.black, 0.046)
      m.blob([x, y, z + 0.05], [0.06, 0.06, 0.04], MAT.black)
      m.add(new TorusGeometry(0.044, 0.005, 10, 32), MAT.chrome, [x, y, z])
      const glass = new Mesh(new SphereGeometry(0.041, 24, 12), std('#e9e6d8', 0.1, 0.12))
      glass.scale.z = 0.35
      glass.position.set(x, y, z).sub(origin)
      holder.add(glass)
      model.extra.push(glass)
    }
    const set = m.build(origin.toArray() as V3)
    // A modelled bike's handlebar rests at its own angle.
    holder.add(set)
    if (turns) for (const o of [set, ...model.extra]) { o.position.applyQuaternion(model.steer.quaternion.clone().invert()); o.quaternion.copy(model.steer.quaternion).invert() }
  }
  model.box = custom.box
  if (custom.box) {
    const paint = lacquer(custom.paint || bike.color)
    if (stock) topBox(b, stock.fit.box.y, stock.fit.box.z, paint, stock.fit.box.frame)
    else topBox(b, seat + 0.04, half + 0.2, paint, [[0.08, seat - 0.03, half - 0.06], [0.06, seat - 0.05, half + 0.06]])
  }
  if (custom.mirrors) {
    // Bar-end mirrors take the place of the ordinary ones, and turn with the handlebar.
    for (const o of model.mirrors) o.visible = false
    const m = new Builder(), home = model.steer.position
    const panes = [-1, 1].map((s, i) => {
      const out = model.bars?.[i].clone() ?? new Vector3(s, 0, 0)
      const tip = model.grips[i].clone().addScaledVector(out, stock ? 0.066 : 0.075), arm = tip.clone().addScaledVector(out, 0.03)
      const at = arm.clone().add(new Vector3(s * 0.045, 0.085, -0.012)), to = model.eye.clone().sub(at).normalize().lerp(new Vector3(0, 0, 1), 0.45).normalize()
      const p = (v: Vector3) => v.toArray() as V3
      m.rod(p(tip), p(arm), 0.0135, MAT.black, 0.012)
      m.rod(p(arm), p(at.clone().addScaledVector(to, -0.014)), 0.0065, MAT.black)
      m.rod(p(at.clone().addScaledVector(to, -0.02)), p(at.clone().addScaledVector(to, -0.006)), 0.028, MAT.black, 0.046)
      m.rod(p(at.clone().addScaledVector(to, -0.006)), p(at), 0.046, MAT.chrome)
      const pane = new Mesh(roundPane(!!i, 0.0425), MIRROR)
      pane.position.copy(at).addScaledVector(to, 0.0012)
      face(pane, to)
      return pane
    })
    for (const o of [m.build(), ...panes]) {
      const undo = model.steer.quaternion.clone().invert()
      o.position.sub(home).applyQuaternion(undo)
      o.quaternion.premultiply(undo)
      model.steer.add(o)
    }
    model.setMirror = showing(panes, MIRROR)
  }
  model.group.add(b.build())
  if (custom.decal !== 'none') {
    const painted = lacquer(custom.paint || bike.color)
    const tank = (m: Material) => m === painted || m === MAT.rubber || m.name === 're_paint'
    const art = stick(model.group, tank, stock?.fit.sticker ?? { z: -0.2, y: seat + 0.065, long: 0.3, high: 0.115 }, decal(custom.decal))
    model.group.add(...art)
    // The maker's name comes off to make room.
    model.group.traverse((o) => { if (o.name === 'tank_name') o.visible = false })
  }
}
