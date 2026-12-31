// The moving parts of the Fun Park at Bhrikutimandap: the giant wheel, the carousel, the Columbus ship,
// the flying chairs, the toy train, the little coaster, pedal boats and bumper cars. Where each is at any
// moment follows from the game clock, so friends see the same. What stands still (legs, rails, fences,
// signs) is built in Blender (scripts/blender/funpark.py) from the same rides.json. Sizes are estimates.
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Valley } from '../../shared/valley'
import { gameMinutes } from '../../state/clock'
import R from './rides.json'

export const RIDES = R
/** Open from eight in the morning to seven in the evening. */
export const OPENS = 8 * 60, CLOSES = 19 * 60
const TAU = Math.PI * 2

/** Seconds a ride has been running today: it starts and stops gently, and stands still when shut. */
export const running = (now: number) => Math.min(Math.max(now, OPENS), CLOSES) - OPENS
/** How far the ship has swung, in radians: a ride of forty seconds, then twenty at rest. */
export function swing(t: number) { const u = t % 60; return u > 40 ? 0 : Math.sin((u * TAU) / 5) * 0.95 * Math.sin((Math.PI * u) / 40) }
/** Turns the flying chairs have made and how far they hang outward. */
export function chairs(t: number) { const u = t % 70, f = Math.min(1, u / 12, Math.max(0, (52 - u) / 12)); return { turn: Math.floor(t / 70) * 40 * 0.9 + 0.9 * (u < 12 ? (u * u) / 24 : u < 40 ? u - 6 : u < 52 ? 40 - ((52 - u) ** 2) / 24 : 40), lean: 0.62 * Math.max(0, f) ** 2 } }
/** The coaster's track over its ground, at a fraction of the way round: the same sum as `coaster` in funpark.py. */
export function track(f: number) { const a = f * TAU, o = R.coaster; return { x: o.x + o.a * Math.cos(a), y: 2.1 + 1.35 * Math.cos(2 * a) + 0.35 * Math.sin(3 * a), z: o.z + o.b * Math.sin(a) } }
/** Where bumper car `i` is on its floor. */
export function dodgem(i: number, t: number) { const o = R.dodgems, a = (i * TAU) / o.count + t * 0.32 + 0.22 * Math.sin(t * 0.9 + i * 2.3), r = 0.72 + 0.24 * Math.sin(t * 0.43 + i * 1.9); return { x: o.x + o.a * r * Math.cos(a), z: o.z + o.b * r * Math.sin(a) } }
export function boat(i: number, t: number) { const o = R.boats, a = (i * TAU) / o.count + t * 0.03; return { x: o.x + o.a * Math.cos(a), z: o.z + o.b * Math.sin(a) } }

class Shape {
  private list: BufferGeometry[] = []
  add(g: BufferGeometry, tone: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = g.index ? g.toNonIndexed() : g, c = new Color(tone), n = m.getAttribute('position').count, col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3)
    m.setAttribute('color', new BufferAttribute(col, 3))
    m.deleteAttribute('uv')
    m.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    this.list.push(m)
    return this
  }
  box(w: number, h: number, d: number, tone: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.add(new BoxGeometry(w, h, d), tone, x, y, z, rx, ry, rz) }
  ball(r: number, tone: string, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, fine = 10) { return this.add(new SphereGeometry(r, fine, Math.ceil(fine * 0.7)).scale(sx, sy, sz), tone, x, y, z) }
  rod(a: number[], b: number[], r: number, tone: string, sides = 6) {
    const from = new Vector3(...a), to = new Vector3(...b), l = from.distanceTo(to), o = new Object3D()
    const g = new CylinderGeometry(r, r, l, sides).toNonIndexed()
    o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize())
    o.position.copy(from.add(to).multiplyScalar(0.5))
    o.updateMatrix()
    return this.add(g.applyMatrix4(o.matrix), tone)
  }
  /** Somebody sitting: head, hair, shirt, arms, legs forward (-Z). */
  sitter(x: number, y: number, z: number, i: number, up = 0) {
    const shirt = ['#c8323a', '#2f6fae', '#e8a22a', '#3f8a5a', '#8a4a9a', '#e6e2d8', '#d86a8a'][i % 7], skin = ['#a9754f', '#b98560', '#8f6040'][i % 3]
    this.ball(0.17, shirt, x, y + 0.3, z, 1.15, 1.6, 0.8, 8).ball(0.105, skin, x, y + 0.68, z, 1, 1.15, 1, 8).ball(0.115, '#1c1613', x, y + 0.72, z + 0.02, 1, 1.05, 1, 8)
    for (const s of [-1, 1]) this.rod([x + s * 0.19, y + 0.42, z], up ? [x + s * 0.28, y + 0.42 + up, z - 0.12] : [x + s * 0.17, y + 0.22, z - 0.3], 0.042, shirt).rod([x + s * 0.09, y + 0.06, z], [x + s * 0.09, y + 0.04, z - 0.36], 0.065, '#2b3345')
    return this
  }
  done() { return mergeGeometries(this.list) }
}

function wheel() {
  const s = new Shape(), { r, cabins } = R.wheel
  for (const z of [-0.8, 0.8]) {
    for (const [q, t] of [[r, 0.075], [r * 0.86, 0.045], [r * 0.3, 0.05]]) s.add(new TorusGeometry(q, t, 6, 56), '#f2f3f0', 0, 0, z)
    for (let i = 0; i < cabins; i++) {
      const a = (i * TAU) / cabins, b = ((i + 1) * TAU) / cabins, at = (q: number, t: number) => [Math.cos(t) * q, Math.sin(t) * q, z]
      s.rod(at(0.4, a), at(r, a), 0.045, '#f2f3f0').rod(at(r * 0.86, a), at(r, (a + b) / 2), 0.026, '#2a62b0').rod(at(r, (a + b) / 2), at(r * 0.86, b), 0.026, '#2a62b0')
    }
  }
  for (let i = 0; i < cabins; i++) { const a = (i * TAU) / cabins; s.rod([Math.cos(a) * r, Math.sin(a) * r, -0.95], [Math.cos(a) * r, Math.sin(a) * r, 0.95], 0.05, '#c9ccd0') }
  s.add(new CylinderGeometry(0.5, 0.5, 2.0, 16), '#d8322c', 0, 0, 0, Math.PI / 2)
  for (const z of [-1.02, 1.02]) for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i * TAU) / 5; s.add(new ConeGeometry(0.13, 0.5, 3), '#f3c62a', Math.cos(a) * 0.32, Math.sin(a) * 0.32, z, 0, 0, a - Math.PI / 2) }
  return s.done()
}
function cabin() {
  const s = new Shape(), blue = '#2a6fc0'
  s.box(1.24, 0.08, 1.24, '#24415f', 0, -1.62, 0)
  for (const [x, z, w, d] of [[0, 0.6, 1.24, 0.05], [0, -0.6, 1.24, 0.05], [0.6, 0, 0.05, 1.24], [-0.6, 0, 0.05, 1.24]]) s.box(w, 0.62, d, blue, x, -1.28, z).box(w * 1.01, 0.09, d * 1.1, '#f3c62a', x, -0.94, z)
  for (const x of [-0.58, 0.58]) for (const z of [-0.58, 0.58]) s.box(0.05, 0.86, 0.05, '#f2f3f0', x, -0.54, z)
  s.add(new ConeGeometry(1.02, 0.42, 8), blue, 0, 0.08, 0).box(1.4, 0.06, 1.4, '#f2f3f0', 0, -0.13, 0)
  return s.sitter(-0.26, -1.36, 0.22, 3).sitter(0.26, -1.36, 0.22, 5).done()
}
function carousel() {
  const s = new Shape(), r = R.carousel.r
  s.add(new CylinderGeometry(r, r, 0.14, 36), '#c9a06a', 0, 0.42).add(new CylinderGeometry(r + 0.03, r + 0.03, 0.12, 36, 1, true), '#8a1f28', 0, 0.4)
  s.add(new CylinderGeometry(0.75, 0.75, 3.1, 12), '#f3e6c8', 0, 2)
  for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; s.box(0.34, 1.6, 0.03, i % 2 ? '#8a1f28' : '#d2a02e', Math.sin(a) * 0.77, 1.8, Math.cos(a) * 0.77, 0, a) }
  for (let i = 0; i < 24; i++) {
    // The canopy: dark red gores and cream, with a scalloped edge.
    const a = (i * TAU) / 24, b = ((i + 1) * TAU) / 24, tone = i % 2 ? '#7a1a24' : '#94222d', g = new ConeGeometry(r + 0.35, 1.5, 1, 1, true, a, b - a)
    s.add(g, tone, 0, 4.35).add(new ConeGeometry(r + 0.33, 1.44, 1, 1, true, a, b - a).scale(-1, 1, 1), '#c9b48a', 0, 4.35)
    s.box(((r + 0.35) * TAU) / 24, 0.42, 0.05, i % 2 ? '#e9dcc0' : '#a32631', Math.sin((a + b) / 2) * (r + 0.32), 3.42, Math.cos((a + b) / 2) * (r + 0.32), 0, (a + b) / 2)
  }
  return s.ball(0.24, '#d2a02e', 0, 5.2, 0).done()
}
/** A painted horse on its pole, facing -Z, with a child on it. */
function horse(tone: string, i: number) {
  const s = new Shape()
  s.rod([0, -0.9, 0], [0, 2.1, 0], 0.03, '#d2a02e', 8).ball(0.26, tone, 0, 0, 0, 0.8, 0.85, 1.75, 12).ball(0.17, tone, 0, 0.3, -0.5, 0.65, 1.5, 0.8).ball(0.13, tone, 0, 0.56, -0.68, 0.7, 0.8, 1.6)
  s.box(0.04, 0.34, 0.2, '#e8d9b0', 0, 0.46, -0.4, 0.5).box(0.05, 0.36, 0.09, '#e8d9b0', 0, -0.02, 0.5, -0.5).box(0.4, 0.05, 0.34, '#c8323a', 0, 0.22, 0.02)
  for (const x of [-0.12, 0.12]) s.rod([x, -0.12, -0.3], [x, -0.42, -0.52], 0.045, tone).rod([x, -0.42, -0.52], [x, -0.62, -0.36], 0.036, tone).rod([x, -0.12, 0.3], [x, -0.46, 0.4], 0.05, tone).rod([x, -0.46, 0.4], [x, -0.66, 0.6], 0.036, tone)
  if (i % 3) s.sitter(0, 0.24, 0.02, i)
  return s.done()
}
/** Columbus: a gilded hull hung from its axle, a figurehead at each end, benches of people. */
function ship() {
  const s = new Shape(), arm = R.ship.arm
  for (let i = -8; i <= 8; i++) {
    // Planks along a curve that rises to both ends.
    const u = i / 8, x = u * 4.2, y = -arm + 1.5 * u * u * u * u + 0.55 * u * u, w = 1.35 * (1 - 0.55 * u ** 4), tilt = Math.atan2(6 * u ** 3 + 1.1 * u, 4.2)
    s.box(0.58, 0.14, w * 2, '#7a4526', x, y - 0.5, 0, 0, 0, tilt)
    for (const z of [-1, 1]) s.box(0.58, 0.5, 0.08, i % 2 ? '#2a62b0' : '#1f4f94', x, y - 0.22, z * w, 0, 0, tilt).box(0.58, 0.22, 0.1, '#f3c62a', x, y + 0.13, z * w, 0, 0, tilt).box(0.58, 0.07, 0.12, '#d8322c', x, y + 0.27, z * w, 0, 0, tilt)
    if (Math.abs(i) < 7 && i % 2) { s.box(0.12, 0.42, w * 1.8, '#d8322c', x + Math.sign(u) * 0.2, y + 0.05, 0, 0, 0, tilt); for (const z of [-0.6, 0, 0.6]) if ((i * 3 + z * 5) % 4) s.ball(0.17, ['#c8323a', '#e8a22a', '#3f8a5a', '#2f6fae'][Math.abs(i + z * 5) % 4], x, y + 0.28, z, 0.9, 1.5, 1.1, 7).ball(0.11, '#a9754f', x, y + 0.66, z, 1, 1.1, 1, 7).ball(0.115, '#1c1613', x + Math.sign(u) * 0.02, y + 0.71, z, 1, 1, 1, 7) }
  }
  for (const e of [-1, 1]) {
    s.rod([e * 4.2, -arm + 1.9, 0], [e * 4.9, -arm + 3.5, 0], 0.16, '#f3c62a', 8).ball(0.3, '#f3c62a', e * 5.0, -arm + 3.7, 0, 1.2, 1, 0.8).add(new ConeGeometry(0.12, 0.42, 6), '#d8322c', e * 5.35, -arm + 3.66, 0, 0, 0, -e * 1.5)
    for (const z of [-1.7, 1.7]) s.rod([e * 2.6, -arm + 0.6, z * 0.78], [0, 0, z], 0.075, '#f4f4f0', 8)
  }
  for (const z of [-1.7, 1.7]) s.rod([0, -arm + 0.1, z * 0.78], [0, 0, z], 0.075, '#f4f4f0', 8).add(new CylinderGeometry(0.34, 0.34, 0.14, 16), '#d8322c', 0, 0, z, Math.PI / 2)
  return s.done()
}
function mastTop() {
  const s = new Shape(), r = R.swings.r
  s.add(new CylinderGeometry(0.34, 0.42, 5.2, 14), '#f3e6c8', 0, 2.9).add(new ConeGeometry(r * 0.8, 1.0, 20, 1), '#c8323a', 0, 6.05).add(new CylinderGeometry(r * 0.8, r * 0.8, 0.34, 20), '#f3c62a', 0, 5.45)
  for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; s.box(0.26, 3.4, 0.03, i % 2 ? '#c8323a' : '#2a62b0', Math.sin(a) * 0.4, 2.7, Math.cos(a) * 0.4, 0, a) }
  return s.done()
}
/** A chair on its chains, hung from the origin. */
function chair() { const s = new Shape(); for (const x of [-0.22, 0.22]) for (const z of [-0.18, 0.18]) s.rod([x * 0.5, 0, 0], [x, -3.0, z], 0.012, '#9aa0a4', 4); return s.box(0.5, 0.05, 0.42, '#2a62b0', 0, -3.02, 0).box(0.05, 0.42, 0.42, '#2a62b0', 0.24, -2.8, 0).done() }
function chairRider() { const s = new Shape(); return s.sitter(0, -3.0, 0, 2).done() }
function engine() {
  const s = new Shape()
  s.box(1.0, 0.2, 2.1, '#23282b', 0, 0.42).add(new CylinderGeometry(0.36, 0.36, 1.2, 16), '#2a7a4c', 0, 0.9, -0.42, Math.PI / 2).add(new CylinderGeometry(0.37, 0.37, 0.08, 16), '#d2a02e', 0, 0.9, -1.0, Math.PI / 2).add(new CylinderGeometry(0.15, 0.1, 0.5, 10), '#23282b', 0, 1.45, -0.72).ball(0.14, '#d2a02e', 0, 1.3, -0.3, 1, 1.2, 1)
  s.box(0.95, 0.75, 0.75, '#c8323a', 0, 0.9, 0.62).box(1.1, 0.08, 0.95, '#f3c62a', 0, 1.88, 0.62).ball(0.13, '#fdf3d0', 0, 0.98, -1.06)
  for (const x of [-0.42, 0.42]) { for (const z of [0.3, 0.94]) s.box(0.06, 0.62, 0.06, '#c8323a', x, 1.55, z); for (const z of [-0.7, -0.1, 0.65]) s.add(new CylinderGeometry(0.24, 0.24, 0.08, 14), '#d8322c', x * 1.05, 0.34, z, 0, 0, Math.PI / 2) }
  return s.sitter(0, 1.02, 0.62, 5).done()
}
function wagon(tone: string, i: number) {
  const s = new Shape()
  s.box(1.0, 0.12, 1.7, '#23282b', 0, 0.4)
  for (const x of [-0.5, 0.5]) { s.box(0.05, 0.42, 1.7, tone, x, 0.66).box(0.07, 0.06, 1.74, '#f3e6c8', x, 0.88); for (const z of [-0.8, 0.8]) s.box(0.05, 1.0, 0.05, '#f3e6c8', x, 1.36, z); for (const z of [-0.5, 0.5]) s.add(new CylinderGeometry(0.2, 0.2, 0.08, 12), '#d8322c', x, 0.3, z, 0, 0, Math.PI / 2) }
  for (const z of [-0.82, 0.82]) s.box(1.0, 0.42, 0.05, tone, 0, 0.66, z)
  return s.box(1.2, 0.07, 1.86, '#f3e6c8', 0, 1.88).box(1.0, 0.08, 1.6, tone, 0, 1.95).sitter(-0.24, 0.68, 0.35, i).sitter(0.24, 0.68, 0.35, i + 3).sitter(0, 0.68, -0.4, i + 1).done()
}
/** The coaster's cars: a green dragon, its head on the first. */
function dragon(head: boolean, i: number) {
  const s = new Shape(), tone = '#2f9a5a'
  s.box(0.9, 0.24, 1.35, tone, 0, 0.3).box(0.95, 0.09, 1.4, '#f3c62a', 0, 0.45)
  for (const x of [-0.45, 0.45]) s.box(0.06, 0.34, 1.2, tone, x, 0.6, 0.05)
  s.box(0.8, 0.55, 0.08, '#d8322c', 0, 0.7, 0.55, -0.15)
  if (head) { s.ball(0.42, tone, 0, 0.95, -0.95, 0.9, 0.8, 1.2).ball(0.26, tone, 0, 0.88, -1.42, 1, 0.7, 1.2).box(0.42, 0.05, 0.4, '#d8322c', 0, 0.72, -1.42); for (const x of [-0.2, 0.2]) s.ball(0.11, '#f8f4e0', x, 1.24, -1.12, 1, 1, 1).ball(0.05, '#111111', x, 1.27, -1.21, 1, 1, 1).add(new ConeGeometry(0.07, 0.36, 6), '#f3c62a', x * 1.2, 1.42, -0.8, 0.5) }
  else s.add(new ConeGeometry(0.13, 0.32, 4), '#f3c62a', 0, 1.1, 0.6)
  return s.sitter(-0.2, 0.42, 0.25, i, 0.45).sitter(0.2, 0.42, 0.25, i + 4, 0.45).done()
}
/** A pedal boat with a duck's or a frog's head. */
function pedalo(i: number) {
  const s = new Shape(), tone = ['#f3c62a', '#4fae4a', '#f4f2ea', '#e87aa0', '#4a9ad8'][i % 5]
  for (const x of [-0.55, 0.55]) s.ball(0.3, tone, x, 0.12, 0, 0.9, 0.85, 4, 12)
  s.box(1.2, 0.08, 1.7, '#e6e2d8', 0, 0.26, 0.1).box(1.1, 0.5, 0.08, tone, 0, 0.55, 0.62).rod([0, 0.3, -0.85], [0, 0.95, -1.05], 0.16, tone, 8).ball(0.27, tone, 0, 1.12, -1.1, 1, 0.95, 1.05)
  if (i % 2) for (const x of [-0.15, 0.15]) s.ball(0.12, '#f8f4e0', x, 1.36, -1.18, 1, 1, 1).ball(0.055, '#111111', x, 1.38, -1.28, 1, 1, 1)
  else s.add(new ConeGeometry(0.11, 0.32, 6), '#e8762a', 0, 1.06, -1.46, -Math.PI / 2).ball(0.04, '#111111', -0.13, 1.2, -1.32, 1, 1, 1).ball(0.04, '#111111', 0.13, 1.2, -1.32, 1, 1, 1)
  return s.sitter(-0.27, 0.34, 0.3, i).sitter(0.27, 0.34, 0.3, i + 2).done()
}
function bumper(i: number) {
  const s = new Shape(), tone = ['#d8322c', '#2a62b0', '#f3c62a', '#2f9a5a', '#8a4a9a', '#e8762a', '#2ab0b0'][i % 7]
  s.ball(0.62, '#1c1e20', 0, 0.2, 0, 1.05, 0.26, 1.5, 16).ball(0.56, tone, 0, 0.36, -0.12, 0.98, 0.5, 1.42, 14).box(0.66, 0.5, 0.12, tone, 0, 0.7, 0.55, -0.2).add(new TorusGeometry(0.15, 0.022, 6, 14), '#1c1e20', 0, 0.78, -0.18, -0.9).rod([0, 0.4, 0.7], [0, 3.3, 0.8], 0.018, '#b9bec2')
  for (const x of [-0.24, 0.24]) s.ball(0.08, '#fdf3d0', x, 0.46, -0.84, 1, 1, 0.6)
  return s.sitter(0, 0.5, 0.26, i + 1).done()
}

export function makeRides(valley: Valley) {
  const root = new Group(), look = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }), glow = new MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffb84a', emissiveIntensity: 0 })
  const ground = (x: number, z: number) => valley.ground(valley.x + x, valley.z + z)
  const put = (g: BufferGeometry, into: Object3D = root) => { const m = new Mesh(g, look); m.castShadow = m.receiveShadow = true; into.add(m); return m }
  const place = (o: Object3D, x: number, y: number, z: number, yaw = 0) => { o.position.set(valley.x + x, y, valley.z + z); o.rotation.y = yaw; root.add(o); return o }
  const many = (g: BufferGeometry, n: number, into: Object3D = root) => { const m = new InstancedMesh(g, look, n); m.castShadow = true; m.frustumCulled = false; into.add(m); return m }

  const W = R.wheel, wheelAt = place(new Group(), W.x, ground(W.x, W.z) + W.axle, W.z, W.yaw), rim = put(wheel(), wheelAt), cabins = many(cabin(), W.cabins, wheelAt)
  const bulbs = new InstancedMesh(new IcosahedronGeometry(0.08, 0), glow, 56)
  for (let i = 0; i < 56; i++) { const a = (i * TAU) / 56; bulbs.setMatrixAt(i, new Matrix4().makeTranslation(Math.cos(a) * W.r, Math.sin(a) * W.r, i % 2 ? 0.9 : -0.9)) }
  rim.add(bulbs)
  const C = R.carousel, round = place(new Group(), C.x, ground(C.x, C.z), C.z)
  put(carousel(), round)
  const horses = ['#f4f0e6', '#8a5a3c', '#2b2624', '#d9a86a'].map((tone, k) => many(horse(tone, k), 4, round))
  const S = R.ship, hung = place(new Group(), S.x, ground(S.x, S.z) + S.axle, S.z, S.yaw), hull = put(ship(), hung)
  const F = R.swings, flying = place(new Group(), F.x, ground(F.x, F.z), F.z)
  put(mastTop(), flying)
  const seats = many(chair(), 14, flying), sitters = many(chairRider(), 10, flying)
  const T = R.train, cars = [put(engine()), ...['#c8323a', '#2a62b0', '#f3c62a', '#2f9a5a'].slice(0, T.cars - 1).map((tone, i) => put(wagon(tone, i)))]
  const K = R.coaster, dragons = Array.from({ length: K.cars }, (_, i) => put(dragon(!i, i))), base = ground(K.x, K.z)
  const boats = Array.from({ length: R.boats.count }, (_, i) => put(pedalo(i))), bumpers = Array.from({ length: R.dodgems.count }, (_, i) => put(bumper(i)))
  const D = R.dodgems, floor = Math.max(...[[-7.8, -7.4], [7.8, -7.4], [7.8, 7.4], [-7.8, 7.4]].map(([a, b]) => ground(D.x + a, D.z + b))) + 0.27
  const m = new Matrix4(), o = new Object3D(), mid = new Vector3(valley.x - 4482, 0, valley.z - 1212)
  /** Set down at one place, facing the next. */
  const drive = (car: Object3D, a: { x: number; z: number }, b: { x: number; z: number }, y: number, pitch = 0) => { car.position.set(valley.x + a.x, y, valley.z + a.z); car.rotation.set(pitch, Math.atan2(a.x - b.x, a.z - b.z), 0, 'YXZ') }

  return {
    root,
    update(x: number, z: number, night: number) {
      root.visible = Math.hypot(x - mid.x, z - mid.z) < 520
      if (!root.visible) return
      const t = running(gameMinutes())
      glow.emissiveIntensity = night * 2.6
      const a = t * 0.11
      rim.rotation.z = a
      for (let i = 0; i < W.cabins; i++) { const b = a + (i * TAU) / W.cabins; cabins.setMatrixAt(i, m.makeRotationZ(Math.sin(t * 1.3 + i) * 0.03).setPosition(Math.cos(b) * W.r, Math.sin(b) * W.r, 0)) }
      cabins.instanceMatrix.needsUpdate = true
      hull.rotation.z = swing(t)
      // The smaller rides are too small to follow from far away.
      const near = Math.hypot(x - mid.x, z - mid.z) < 230
      for (const g of [...boats, ...bumpers, ...dragons, ...cars, flying, round]) g.visible = near || g === flying || g === round
      if (!near) return
      round.rotation.y = t * 0.42
      horses.forEach((h, k) => { for (let i = 0; i < 4; i++) { const n = i * 4 + k, b = (n * TAU) / 16, r = n % 2 ? C.r - 0.75 : C.r - 1.95; o.position.set(Math.cos(b) * r, 1.55 + Math.sin(t * 1.9 + n * 1.7) * 0.22, Math.sin(b) * r); o.rotation.set(0, Math.PI - b, 0); o.updateMatrix(); h.setMatrixAt(i, o.matrix) } h.instanceMatrix.needsUpdate = true })
      const f = chairs(t)
      flying.rotation.y = f.turn
      for (let i = 0; i < 14; i++) { const b = (i * TAU) / 14; o.position.set(Math.cos(b) * F.r * 0.76, 5.3, Math.sin(b) * F.r * 0.76); o.rotation.set(0, -b, f.lean, 'YXZ'); o.updateMatrix(); seats.setMatrixAt(i, o.matrix); if (i < 10) sitters.setMatrixAt(i, o.matrix) }
      seats.instanceMatrix.needsUpdate = sitters.instanceMatrix.needsUpdate = true
      const oval = (b: number) => ({ x: T.x + T.a * Math.cos(b), z: T.z + T.b * Math.sin(b) })
      cars.forEach((c, i) => { const b = t * 0.2 - i * 0.29, p = oval(b); drive(c, p, oval(b + 0.05), ground(p.x, p.z) + 0.14) })
      dragons.forEach((c, i) => { const b = (t / 19 - i * 0.03) % 1, p = track(b), q = track(b + 0.01); drive(c, p, q, base + p.y, Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z))) })
      boats.forEach((c, i) => drive(c, boat(i, t), boat(i, t + 0.6), valley.y + R.boats.level + Math.sin(t * 0.9 + i) * 0.03 + 0.02))
      bumpers.forEach((c, i) => drive(c, dodgem(i, t), dodgem(i, t + 0.25), floor))
    },
    dispose() { root.traverse((g) => { if (g instanceof Mesh) g.geometry.dispose() }); look.dispose(); glow.dispose() },
  }
}
