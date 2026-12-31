// What serves an aircraft on the ground, and what passengers carry: passenger steps on their lorry, the
// pushback tug, the wide apron bus, a fuel bowser, the baggage tractor and its carts, trolleys and cases,
// and the simple walkers seen from further off. Built in code; fronts face local -Z.
import { BufferAttribute, BufferGeometry, BoxGeometry, Color, CylinderGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, SphereGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Builder, lacquer, MAT, std, type Ring, type V3 } from '../../game/builder'
import { merged } from '../vehicles'
import { DOOR, ROOM, STEPS, type Gear } from './airport-life'

const STEEL = std('#aeb3b8', 0.9, 0.35), WHITE = lacquer('#eef0ef'), YELLOW = lacquer('#e8b020'), GLASS = std('#1c2b38', 0.7, 0.08), DECK = std('#4c5157', 0.4, 0.7), RAIL = std('#d9dcdf', 0.5, 0.4), ORANGE = std('#ff8a1c', 0, 0.3, { emissive: new Color('#b85400'), emissiveIntensity: 0.6 })
const wheels = (b: Builder, half: number, at: number[], r: number, w: number) => { for (const s of [-1, 1]) for (const z of at) { b.cyl([s * (half - w / 2), r, z], r, w, MAT.rubber, [0, 0, Math.PI / 2], 20); b.cyl([s * (half + 0.005), r, z], r * 0.55, 0.02, STEEL, [0, 0, Math.PI / 2], 14) } }
const shell = (b: Builder, rings: Ring[], mat: MeshStandardMaterial) => b.shell(rings, mat)
const lamps = (b: Builder, z: number, y: number, half: number, back: number) => { for (const s of [-1, 1]) { b.box([s * half, y, z], [0.24, 0.16, 0.05], MAT.lamp); b.box([s * half, y, back], [0.2, 0.14, 0.05], MAT.tail) } }

/** Steps on a lorry's back, reaching out over its cab to the aircraft's door. */
function stairs(b: Builder, wide: boolean) {
  const sill = DOOR[wide ? 'wide' : 'narrow'].sill - 0.04, [hw, hl] = ROOM.stairs, run = sill / STEPS.slope, top = -hl + STEPS.deep, foot = top + run
  shell(b, [{ p: [0, 0.95, -hl + 1.7], w: 0.8, h: 0.5, n: 7 }, { p: [0, 1.02, -hl + 1.95], w: 0.95, h: 0.6, n: 9 }, { p: [0, 1.02, -hl + 3.0], w: 0.95, h: 0.6, n: 9 }], WHITE)
  b.box([0, 1.35, -hl + 1.72], [1.5, 0.42, 0.06], GLASS)
  for (const s of [-1, 1]) b.box([s * 0.955, 1.32, -hl + 2.4], [0.02, 0.4, 0.8], GLASS)
  lamps(b, -hl + 1.68, 0.78, 0.68, hl - 0.6)
  b.box([0, 0.62, 0.3], [1.5, 0.22, hl * 2 - 3.2], DECK)
  wheels(b, 0.95, [-hl + 2.5, hl - 2.1], 0.4, 0.26)
  // The stringers, treads and landing.
  const n = Math.round(sill / 0.19)
  for (let i = 1; i <= n; i++) b.box([0, sill - (i - 0.5) * (sill / n) - 0.02, top + ((i - 0.5) * run) / n], [1.5, 0.05, run / n + 0.06], i % 2 ? DECK : STEEL)
  b.box([0, sill - 0.05, -hl + STEPS.deep / 2], [1.9, 0.1, STEPS.deep], DECK)
  b.box([0, sill - 0.05, -hl + 0.04], [1.95, 0.16, 0.1], MAT.rubber)
  for (const s of [-1, 1]) {
    b.rod([s * 0.79, sill - 0.16, top], [s * 0.79, 0.06, foot], 0.09, WHITE)
    b.rod([s * 0.8, sill + 0.98, top], [s * 0.8, 1.02, foot], 0.035, RAIL)
    b.rod([s * 0.8, sill + 0.98, -hl + 0.15], [s * 0.8, sill + 0.98, top], 0.035, RAIL)
    b.rod([s * 0.8, sill + 0.5, top], [s * 0.8, 0.54, foot], 0.02, RAIL)
    for (let i = 0; i <= 6; i++) { const k = i / 6, y = sill * (1 - k); b.rod([s * 0.8, y, top + run * k], [s * 0.8, y + 1, top + run * k], 0.022, RAIL) }
    // White side panels, with the airport's band of blue.
    const slope = Math.atan2(sill, run), long = Math.hypot(sill, run)
    b.box([s * 0.82, sill / 2 + 0.42, top + run / 2], [0.02, 0.6, long], WHITE, [slope, 0, 0])
    b.box([s * 0.832, sill / 2 + 0.36, top + run / 2], [0.012, 0.14, long], std('#1f5f9c', 0.1, 0.4), [slope, 0, 0])
    b.box([s * 0.82, sill + 0.45, -hl + STEPS.deep / 2 + 0.05], [0.02, 0.85, STEPS.deep - 0.2], WHITE)
    // What holds it up.
    b.rod([s * 0.6, 0.7, -hl + 3.3], [s * 0.6, sill - 0.12, top + 0.1], 0.07, STEEL); b.rod([s * 0.6, 0.7, hl - 2.6], [s * 0.6, sill * 0.62, top + run * 0.36], 0.06, STEEL)
    b.rod([s * hw * 0.95, 0.5, 1.2], [s * hw * 0.95, 0.03, 1.2], 0.05, STEEL); b.cyl([s * hw * 0.95, 0.03, 1.2], 0.14, 0.05, DECK, [0, 0, 0], 12)
  }
  b.cyl([0, 1.7, -hl + 2.6], 0.09, 0.14, ORANGE, [0, 0, 0], 12)
}
/** Low and heavy, with its bar out in front to the nose wheel. */
function tug(b: Builder) {
  shell(b, [{ p: [0, 0.72, -2.45], w: 1.0, h: 0.32, n: 8 }, { p: [0, 0.75, -2.2], w: 1.18, h: 0.4, n: 10 }, { p: [0, 0.75, 2.2], w: 1.18, h: 0.4, n: 10 }, { p: [0, 0.72, 2.45], w: 1.05, h: 0.33, n: 8 }], YELLOW)
  shell(b, [{ p: [0, 1.5, -0.3], w: 0.62, h: 0.42, n: 8 }, { p: [0, 1.5, -0.1], w: 0.75, h: 0.48, n: 9 }, { p: [0, 1.5, 1.2], w: 0.75, h: 0.48, n: 9 }], YELLOW)
  b.box([0, 1.58, -0.31], [1.1, 0.5, 0.05], GLASS); b.box([0, 1.58, 1.21], [1.1, 0.5, 0.05], GLASS)
  for (const s of [-1, 1]) { b.box([s * 0.756, 1.58, 0.55], [0.02, 0.48, 1.05], GLASS); b.box([s * 1.185, 0.74, 0], [0.012, 0.14, 4.2], MAT.black) }
  wheels(b, 1.16, [-1.5, 1.5], 0.48, 0.34); lamps(b, -2.47, 0.82, 0.8, 2.47)
  b.cyl([0, 2.1, 0.6], 0.1, 0.18, ORANGE, [0, 0, 0], 12)
  b.rod([0, 0.45, -2.4], [0, 0.34, -6.5], 0.06, STEEL); b.box([0, 0.34, -6.6], [0.5, 0.08, 0.2], STEEL)
  for (const s of [-1, 1]) b.cyl([s * 0.22, 0.17, -4.4], 0.17, 0.1, MAT.rubber, [0, 0, Math.PI / 2], 14)
}
/** The wide, low bus with doors on both sides that runs between terminal and aircraft. */
function bus(b: Builder, look: number) {
  const [hw, hl] = ROOM.bus, body = WHITE, band = lacquer(look === 3 ? '#1b6b8f' : '#b5202c')
  shell(b, [{ p: [0, 1.62, -hl], w: hw - 0.12, h: 1.2, n: 9 }, { p: [0, 1.62, -hl + 0.2], w: hw, h: 1.36, n: 14 }, { p: [0, 1.62, hl - 0.2], w: hw, h: 1.36, n: 14 }, { p: [0, 1.62, hl], w: hw - 0.12, h: 1.22, n: 9 }], body)
  for (const s of [-1, 1]) {
    b.box([s * hw, 1.86, 0], [0.05, 1.0, hl * 2 - 0.7], GLASS)
    b.box([s * hw, 0.78, 0], [0.05, 0.34, hl * 2 - 0.6], band)
    // Three pairs of doors, glass nearly to the floor.
    for (const z of [-2.6, 0.2, 2.6]) { b.box([s * hw, 1.42, z], [0.075, 1.98, 1.5], GLASS); for (const d of [-0.76, 0, 0.76]) b.box([s * (hw + 0.03), 1.42, z + d], [0.03, 2.02, 0.05], MAT.black); b.box([s * (hw + 0.03), 2.46, z], [0.03, 0.06, 1.56], MAT.black) }
    for (const z of [-4.4, 4.3]) b.cyl([s * (hw - 0.08), 0.5, z], 0.58, 0.2, MAT.black, [0, 0, Math.PI / 2], 20)
    b.tube([[s * (hw - 0.1), 2.6, -hl], [s * (hw + 0.18), 2.6, -hl - 0.2], [s * (hw + 0.2), 2.3, -hl - 0.2]], 0.02, MAT.black); b.box([s * (hw + 0.2), 2.1, -hl - 0.2], [0.2, 0.4, 0.08], MAT.black)
  }
  wheels(b, hw + 0.01, [-4.4, 4.3], 0.47, 0.28); lamps(b, -hl - 0.02, 0.75, 1.02, hl + 0.02)
  b.box([0, 1.78, -hl - 0.005], [hw * 2 - 0.5, 1.25, 0.05], GLASS); b.box([0, 1.95, hl + 0.005], [hw * 2 - 0.6, 0.9, 0.05], GLASS)
  b.box([0, 2.68, -hl - 0.005], [1.5, 0.2, 0.05], std('#2a2410', 0, 0.5, { emissive: new Color('#c98a12'), emissiveIntensity: 0.5 }))
  b.box([0, 3.02, 0.8], [1.7, 0.16, 2.6], std('#d5d8da', 0.1, 0.5)); b.cyl([0, 3.08, -4.4], 0.1, 0.16, ORANGE, [0, 0, 0], 12)
}
function fuel(b: Builder) {
  const hl = ROOM.fuel[1]
  shell(b, [{ p: [0, 1.35, -hl], w: 0.98, h: 0.78, n: 8 }, { p: [0, 1.42, -hl + 0.25], w: 1.12, h: 0.92, n: 10 }, { p: [0, 1.42, -hl + 1.6], w: 1.12, h: 0.92, n: 10 }], WHITE)
  b.box([0, 1.8, -hl - 0.005], [1.85, 0.68, 0.06], GLASS)
  for (const s of [-1, 1]) { b.box([s * 1.126, 1.78, -hl + 0.95], [0.02, 0.6, 0.9], GLASS); b.box([s * 1.16, 1.78, 1.15], [0.012, 0.3, 4.2], std('#c8202f', 0.1, 0.4)) }
  shell(b, [{ p: [0, 1.75, -1.65], w: 0.95, h: 0.62, n: 3 }, { p: [0, 1.75, -1.45], w: 1.15, h: 0.82, n: 3.2 }, { p: [0, 1.75, 3.2], w: 1.15, h: 0.82, n: 3.2 }, { p: [0, 1.75, 3.4], w: 0.95, h: 0.62, n: 3 }], lacquer('#e6e8e6'))
  b.box([0, 0.75, 0.3], [0.9, 0.24, hl * 2 - 0.5], DECK); b.box([0, 2.62, 0.9], [0.5, 0.06, 3.6], DECK)
  for (const s of [-1, 1]) b.box([s * 0.86, 0.86, 0.35], [0.5, 0.5, 1.5], std('#c6cacd', 0.6, 0.4))
  wheels(b, 1.14, [-hl + 0.95, 1.5, 2.6], 0.48, 0.3); lamps(b, -hl - 0.02, 0.82, 0.8, 3.42)
  b.cyl([0, 2.42, -hl + 0.8], 0.1, 0.16, ORANGE, [0, 0, 0], 12)
}
function tractor(b: Builder) {
  shell(b, [{ p: [0, 0.62, -1.55], w: 0.5, h: 0.3, n: 7 }, { p: [0, 0.68, -1.35], w: 0.62, h: 0.36, n: 8 }, { p: [0, 0.72, -0.1], w: 0.66, h: 0.38, n: 8 }], lacquer('#e9e9e4'))
  b.box([0, 0.55, 0.65], [1.3, 0.34, 1.6], lacquer('#e9e9e4')); b.box([0, 0.86, 0.75], [1.1, 0.12, 0.5], MAT.leather); b.box([0, 1.15, 1.0], [1.1, 0.5, 0.1], MAT.leather)
  for (const s of [-1, 1]) for (const z of [-0.15, 1.35]) b.rod([s * 0.62, 0.7, z], [s * 0.62, 1.85, z], 0.03, MAT.black)
  b.box([0, 1.88, 0.6], [1.42, 0.06, 1.75], lacquer('#e9e9e4')); b.rod([0, 0.95, -0.1], [0, 1.18, 0.15], 0.025, MAT.black)
  wheels(b, 0.72, [-0.95, 1.05], 0.33, 0.22); lamps(b, -1.57, 0.7, 0.36, 1.47); b.cyl([0, 1.98, 0.6], 0.08, 0.14, ORANGE, [0, 0, 0], 10)
  driver(b, [0, 0.92, 0.72])
}
const BAGS = ['#2b2d33', '#7a2230', '#24406b', '#3f4a3a', '#8a5a2c', '#51545b', '#1d5c63', '#b8893a']
/** A cart with its rail and a load of cases. */
function cart(b: Builder, n: number) {
  b.box([0, 0.5, 0], [1.4, 0.08, 2.5], DECK); wheels(b, 0.7, [-0.8, 0.8], 0.24, 0.14); b.rod([0, 0.42, -1.25], [0, 0.4, -1.95], 0.035, STEEL)
  for (const z of [-1.22, 1.22]) { for (const s of [-1, 1]) b.rod([s * 0.66, 0.5, z], [s * 0.66, 1.5, z], 0.025, RAIL); b.rod([-0.66, 1.5, z], [0.66, 1.5, z], 0.025, RAIL); b.rod([-0.66, 1, z], [0.66, 1, z], 0.02, RAIL) }
  b.box([0, 1.56, 0], [1.44, 0.03, 2.54], std('#cfd3d2', 0.1, 0.6))
  for (let i = 0; i < 9; i++) { const y = i < 5 ? 0.74 : 1.14, k = i < 5 ? i : i - 4.6; b.box([((i * 7 + n) % 3) * 0.16 - 0.16, y, -0.98 + (k * 0.49)], [0.95, 0.38, 0.42], std(BAGS[(i * 3 + n) % BAGS.length], 0.05, 0.6), [0, ((i * 5 + n) % 7) * 0.05 - 0.15, 0]) }
}
/** Somebody at the wheel, in a hi-vis vest */
function driver(b: Builder, [x, y, z]: V3) {
  b.capsule([x, y + 0.05, z + 0.05], [x, y + 0.42, z + 0.02], 0.17, std('#e8741c', 0, 0.8)); b.blob([x, y + 0.78, z - 0.02], [0.2, 0.25, 0.22], std('#9c6b4c', 0, 0.7)); b.blob([x, y + 0.86, z], [0.24, 0.18, 0.25], std('#1b1c20', 0, 0.8))
  for (const s of [-1, 1]) { b.capsule([x + s * 0.1, y, z], [x + s * 0.12, y, z - 0.42], 0.075, std('#27324a', 0, 0.8)); b.capsule([x + s * 0.2, y + 0.4, z], [x + s * 0.14, y + 0.24, z - 0.42], 0.05, std('#e8741c', 0, 0.8)) }
}

const moulds = new Map<string, Group>()
/** One of the airport's own vehicles, or a baggage cart; the shapes are shared. */
export function gearModel(what: Exclude<Gear, 'car' | 'taxi' | 'van'> | 'cart', look = 0): Group {
  const key = `${what}${look}`
  let m = moulds.get(key)
  if (!m) {
    const b = new Builder()
    if (what === 'stairs') stairs(b, look === 1); else if (what === 'tug') tug(b); else if (what === 'bus') bus(b, look); else if (what === 'fuel') fuel(b); else if (what === 'baggage') tractor(b); else cart(b, look)
    moulds.set(key, (m = merged(b.build(), true)))
  }
  return m.clone()
}

// ---------------------------------------------------------------- what people carry
const painted = (g: BufferGeometry, ink: string, extra?: (g: BufferGeometry) => void) => { const f = g.index ? g.toNonIndexed() : g, n = f.getAttribute('position').count, c = new Color(ink), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); f.setAttribute('color', new BufferAttribute(a, 3)); f.deleteAttribute('uv'); extra?.(f); return f }
const block = (at: V3, size: V3, ink: string, lean = 0) => painted(new BoxGeometry(...size).rotateX(lean).translate(...at), ink)
/** A wheeled case pulled along behind on its handle: white parts take each one's own colour. */
export function caseShape() {
  const lean = -0.55, at = (y: number, z: number): V3 => [0.27, 0.06 + y * Math.cos(lean) + z * Math.sin(lean) * -1, 0.62 + y * Math.sin(lean) + z]
  return mergeGeometries([block(at(0.33, 0), [0.4, 0.58, 0.24], '#ffffff', lean), block(at(0.33, 0.125), [0.3, 0.4, 0.02], '#cfcfcf', lean), block(at(0.72, -0.03), [0.02, 0.36, 0.02], '#8d9196', lean), block(at(0.9, -0.03), [0.16, 0.03, 0.03], '#2a2b2e', lean), block([0.12, 0.05, 0.62], [0.04, 0.09, 0.09], '#1a1a1c'), block([0.42, 0.05, 0.62], [0.04, 0.09, 0.09], '#1a1a1c')])
}
/** An airport trolley with two cases and a bag, pushed in front. */
export function trolleyShape() {
  const bar = (a: V3, b: V3, r: number) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new CylinderGeometry(r, r, d, 6), y = Math.acos((b[1] - a[1]) / d), t = Math.atan2(b[0] - a[0], b[2] - a[2]); return painted(g.rotateX(y).rotateY(t).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), '#aeb4ba') }
  return mergeGeometries([
    ...[-1, 1].flatMap((s) => [bar([s * 0.27, 0.16, -0.45], [s * 0.27, 1.02, -0.4], 0.016), bar([s * 0.27, 0.16, -0.45], [s * 0.2, 0.14, -1.3], 0.016), block([s * 0.25, 0.07, -0.5], [0.05, 0.14, 0.14], '#1a1a1c')]),
    bar([-0.29, 1.02, -0.4], [0.29, 1.02, -0.4], 0.022), block([0, 0.07, -1.24], [0.05, 0.14, 0.14], '#1a1a1c'), block([0, 0.2, -0.86], [0.5, 0.025, 0.85], '#9aa0a6'),
    block([0, 0.36, -0.84], [0.5, 0.28, 0.74], '#ffffff'), block([0.02, 0.62, -0.82], [0.46, 0.22, 0.66], '#a8a29a'), block([-0.03, 0.82, -0.72], [0.36, 0.17, 0.42], '#5b6470'),
  ])
}
/** An orange cone with its white band */
export const coneShape = () => mergeGeometries([block([0, 0.02, 0], [0.4, 0.04, 0.4], '#c4430f'), painted(new CylinderGeometry(0.11, 0.155, 0.24, 10).translate(0, 0.16, 0), '#e8540f'), painted(new CylinderGeometry(0.075, 0.11, 0.16, 10).translate(0, 0.36, 0), '#f2f2ee'), painted(new CylinderGeometry(0.03, 0.075, 0.22, 10).translate(0, 0.55, 0), '#e8540f')])
export const CASE_INKS = ['#7a2230', '#24406b', '#2c2e33', '#1d6a5c', '#b3762e', '#6a4a80', '#a33a24', '#4d5661']
export const luggage = (shape: BufferGeometry, count: number) => { const m = new InstancedMesh(shape, new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), count); m.frustumCulled = false; m.castShadow = true; m.count = 0; return m }

/** Many simple walkers in one draw: some 230 triangles each, their legs and arms swung by the graphics card. */
export function crowd(count: number) {
  const parts: BufferGeometry[] = [], part = (g: BufferGeometry, limb: number, tone: number) => parts.push(painted(g, '#ffffff', (f) => { const n = f.getAttribute('position').count; f.setAttribute('aLimb', new BufferAttribute(new Float32Array(n).fill(limb), 1)); f.setAttribute('aTone', new BufferAttribute(new Float32Array(n).fill(tone), 1)) }))
  part(new CylinderGeometry(0.15, 0.17, 0.56, 8).scale(1.15, 1, 0.72).translate(0, 1.17, 0), 0, 0); part(new SphereGeometry(0.175, 8, 5).scale(1.2, 0.5, 0.72).translate(0, 1.44, 0), 0, 0)
  part(new CylinderGeometry(0.055, 0.06, 0.1, 6).translate(0, 1.5, 0), 0, 2); part(new SphereGeometry(0.105, 8, 7).scale(0.92, 1.18, 1).translate(0, 1.62, -0.01), 0, 2); part(new SphereGeometry(0.118, 8, 6, 0, Math.PI * 2, 0, 1.7).scale(0.96, 1.1, 1.05).translate(0, 1.65, 0.018), 0, 3)
  for (const [s, limb] of [[-1, 1], [1, 2]] as const) { part(new CylinderGeometry(0.085, 0.055, 0.86, 6).translate(s * 0.09, 0.49, 0), limb, 1); part(new BoxGeometry(0.09, 0.07, 0.24).translate(s * 0.09, 0.035, -0.04), limb, 3); part(new CylinderGeometry(0.048, 0.036, 0.56, 6).translate(s * 0.225, 1.16, 0), limb + 2, 0); part(new SphereGeometry(0.045, 6, 4).translate(s * 0.225, 0.85, 0), limb + 2, 2) }
  const shape = mergeGeometries(parts), gait = new InstancedBufferAttribute(new Float32Array(count * 4), 4), ink = new InstancedBufferAttribute(new Float32Array(count * 3), 3)
  shape.setAttribute('aGait', gait); shape.setAttribute('aInk', ink)
  const look = new MeshStandardMaterial({ roughness: 0.85 })
  look.onBeforeCompile = (s) => {
    // Gait: phase, how far the legs swing, the arms held forward, and the shade of trousers and skin.
    const swing = `float limb = aLimb, hipY = limb > 2.5 ? 1.42 : 0.92, sgn = mod(limb, 2.0) > 0.5 ? 1.0 : -1.0, turn = limb < 0.5 ? 0.0 : limb > 2.5 ? mix(-sin(aGait.x) * sgn * aGait.y * 0.8, 0.85, aGait.z) : sin(aGait.x) * sgn * aGait.y; float ct = cos(turn), st = sin(turn);`
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLimb, aTone; attribute vec4 aGait; attribute vec3 aInk; varying vec3 vInk;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${swing}\nobjectNormal.yz = vec2(objectNormal.y * ct + objectNormal.z * st, objectNormal.z * ct - objectNormal.y * st);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec2 rel = vec2(transformed.y - hipY, transformed.z); transformed.y = hipY + rel.x * ct + rel.y * st; transformed.z = rel.y * ct - rel.x * st;\nvInk = aTone < 0.5 ? aInk : aTone < 1.5 ? mix(vec3(0.03, 0.04, 0.07), vec3(0.16, 0.13, 0.1), aGait.w) : aTone < 2.5 ? mix(vec3(0.36, 0.2, 0.12), vec3(0.55, 0.33, 0.22), aGait.w) : vec3(0.02, 0.018, 0.016);`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vInk;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vInk;')
  }
  const mesh = new InstancedMesh(shape, look, count), tint = new Color()
  mesh.count = 0; mesh.frustumCulled = false
  return {
    mesh, triangles: shape.getAttribute('position').count / 3,
    put(i: number, at: Matrix4, phase: number, stride: number, hold: number, shade: number, colour: string) { mesh.setMatrixAt(i, at); gait.setXYZW(i, phase, stride, hold, shade); tint.set(colour); ink.setXYZ(i, tint.r, tint.g, tint.b) },
    done(n: number) { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = gait.needsUpdate = ink.needsUpdate = true },
  }
}

