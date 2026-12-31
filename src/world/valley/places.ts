// Places drawn whole from their own plans: Rani Pokhari with its temple, causeway and wall, the clock
// tower beside it, and the Maitighar mandala; also where the parliament (icc.ts) the stores (stores.ts)
// and the overhead bridges (footbridges.ts) go up. Outlines are from OpenStreetMap; heights, courses and
// colours are estimates from press photographs (CREDITS.md). The pond's level bed comes from pads.ts.
import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type Material, type Object3D } from 'three'
import type { Valley } from '../../shared/valley'
import { FORE, ISLAND, PADS, planned, TOWER } from '../../shared/pads'
import { materials } from '../materials'
import { FAR_PLANTS, PLANTS } from '../plants'
import { still } from '../still'
import { assemble } from './assemble'
import { hash, pick } from './dwelling'
import { PARTS, SCALE, type Kit, type Part, type Surface } from './kit'
import { makePen, tint, type RGBA, type V } from './pen'
import { farCopy } from './coarse'
import { GROUNDS, hallGround, ICC, parliament } from './icc'
import { BRIDGES, bridged, drawBridge, middleOf, reachOf } from './footbridges'
import { drawPark, PARKS, parkOn } from './busparks'
import { drawStore, gateOf, SITES, toFront, type Site } from './stores'
import { thin, type Thin } from './thin'
import { outside } from '../../shared/pads'
import type { Network } from '../../shared/network'
import { parkedVehicle, SIZE, type VehicleKind } from '../vehicles'

type P2 = [number, number]
export interface Made { frame: Frame; trees: [number, number, number][]; disc?: { pos: number[]; uv: number[] }; flag?: { x: number; z: number; y: number }; /** Smaller flags on poles of their own: x, y, z, turn */ flags?: number[][]; /** Standing vehicles: x, z, turn, look, 1 for a motorbike */ parked?: number[][] }
type Collide = (vertices: Float32Array, indices: Uint32Array) => () => void

const RANI = PADS.find((p) => p.name === 'rani-pokhari')!

/** A frame of its own: `u` along, `v` to the right of that seen from above (south when u runs east). */
export function makeFrame(ground: (x: number, z: number) => number, ox: number, oz: number, angle: number, level: number) {
  const pen = makePen(ground), c = Math.cos(angle), s = Math.sin(angle)
  pen.level = level
  const at = (u: number, v: number): P2 => [ox + u * c - v * s, oz + u * s + v * c], V3 = (u: number, y: number, v: number): V => { const [x, z] = at(u, v); return [x, y, z] }
  const hard = (q: V[]) => { for (const i of [0, 1, 2, 0, 2, 3]) pen.built.solid.push(q[i][0], q[i][1] + level, q[i][2]) }
  /** Corners anticlockwise seen from the front, textured by the metre. */
  const face = (surface: Surface, q: [V, V, V, V], color: RGBA, solid = false, low = color) => {
    const k = SCALE[surface], w = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]) / k, h = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]) / k
    pen.quad(surface, q, [[0, 0], [w, 0], [w, h], [0, h]], [low, low, color, color])
    if (solid) hard(q)
  }
  /** A block from (u0, v0) to (u1, v1), y0 to y1. */
  const block = (surface: Surface, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, color: RGBA, solid = false, top: Surface = surface, lid = color) => {
    const dark = color.map((k, i) => (i < 3 ? k * 0.72 : k)) as RGBA
    face(surface, [V3(u0, y0, v1), V3(u1, y0, v1), V3(u1, y1, v1), V3(u0, y1, v1)], color, solid, dark)
    face(surface, [V3(u1, y0, v0), V3(u0, y0, v0), V3(u0, y1, v0), V3(u1, y1, v0)], color, solid, dark)
    face(surface, [V3(u1, y0, v1), V3(u1, y0, v0), V3(u1, y1, v0), V3(u1, y1, v1)], color, solid, dark)
    face(surface, [V3(u0, y0, v0), V3(u0, y0, v1), V3(u0, y1, v1), V3(u0, y1, v0)], color, solid, dark)
    face(top, [V3(u0, y1, v1), V3(u1, y1, v1), V3(u1, y1, v0), V3(u0, y1, v0)], lid, solid)
  }
  /** A turned shape: [radius, height] from the bottom up, round (u, v). `ribs` flattens it into sides that swell between ridges. */
  const turn = (surface: Surface, u: number, v: number, profile: P2[], sides: number, color: RGBA, ribs = 0) => {
    const spin = Math.PI / sides, r = (k: number, i: number) => profile[i][0] * (ribs && k % 2 ? 1 - ribs : 1)
    const p = (k: number, i: number): V => { const a = -k * ((Math.PI * 2) / sides) + spin; return V3(u + Math.cos(a) * r(((k % sides) + sides) % sides, i), profile[i][1], v + Math.sin(a) * r(((k % sides) + sides) % sides, i)) }
    for (let i = 1; i < profile.length; i++) for (let k = 0; k < sides; k++) { const tone = 1 - (ribs && k % 2 ? 0.06 : 0); face(surface, [p(k, i - 1), p(k + 1, i - 1), p(k + 1, i), p(k, i)], color.map((q, n) => (n < 3 ? q * tone : q)) as RGBA) }
  }
  const put = (part: Parameters<typeof pen.place>[0], u: number, y: number, v: number, sx = 1, sy = 1, sz = 1, color = '#ffffff', t = 0, tilt = 0) => { const [x, z] = at(u, v); pen.place(part, x, y, z, t - angle, sx, sy, sz, color, tilt) }
  return { pen, at, V3, face, block, turn, put, hard }
}
export type Frame = ReturnType<typeof makeFrame>

const BRICK = tint('#ffd9c8', 1.12), DARKER = tint('#e2b8a4', 0.92), CREAM = tint('#f6f2e8', 1.42), STONE = tint('#cfc8ba'), COPING = tint('#d98a66', 1.1), GOLD = tint('#e0a82c', 1.25), SHADE: RGBA = [0.035, 0.026, 0.02, 1]

/** Four sides of a square block with an arch and columns let into each, as the temple's storeys have. */
function arcade(f: Frame, u: number, v: number, half: number, y0: number, y1: number, wall: RGBA, bays: number) {
  f.block('brick', u - half, u + half, v - half, v + half, y0, y1, wall, true)
  for (let side = 0; side < 4; side++) {
    const c = Math.round(Math.cos((side * Math.PI) / 2)), s = Math.round(Math.sin((side * Math.PI) / 2)), P = (a: number, y: number, out: number): V => f.V3(u + a * c + (half + out) * s, y, v - a * s + (half + out) * c)
    const turn = (side * Math.PI) / 2, put = (part: Parameters<Frame['put']>[0], a: number, y: number, out: number, sx: number, sy: number, sz: number, color: string) => f.put(part, u + a * c + (half + out) * s, y, v - a * s + (half + out) * c, sx, sy, sz, color, turn)
    const step = (half * 2 - 0.7) / bays
    for (let i = 0; i < bays; i++) {
      const a = -half + 0.35 + (i + 0.5) * step, w = step * 0.31, spring = y0 + (y1 - y0) * 0.55, rise = Math.min(w, (y1 - y0) * 0.25)
      f.face('dark', [P(a - w, y0 + 0.12, 0.02), P(a + w, y0 + 0.12, 0.02), P(a + w, spring, 0.02), P(a - w, spring, 0.02)], SHADE)
      for (let k = 0; k < 8; k++) { const t = Math.PI - (k * Math.PI) / 8, q = Math.PI - ((k + 1) * Math.PI) / 8; f.face('dark', [P(a + Math.cos(t) * w, spring, 0.02), P(a + Math.cos(q) * w, spring, 0.02), P(a + Math.cos(q) * w, spring + Math.sin(q) * rise, 0.02), P(a + Math.cos(t) * w, spring + Math.sin(t) * rise, 0.02)], SHADE)
        const m = (t + q) / 2; put('box', a + Math.cos(m) * (w + 0.09), spring + Math.sin(m) * (rise + 0.09), 0.05, 0.28, 0.2, 0.12, '#f0ece2') }
      for (const e of [-1, 1]) { put('drum', a + e * (w + 0.1), y0 + 0.12, 0.1, 0.2, spring - y0 - 0.12, 0.2, '#efe9dc'); put('box', a + e * (w + 0.1), spring, 0.1, 0.32, 0.12, 0.3, '#f4f0e6'); put('box', a + e * (w + 0.1), y0 + 0.16, 0.1, 0.32, 0.14, 0.3, '#f4f0e6') }
    }
    for (const e of [-1, 1]) put('box', e * (half - 0.16), (y0 + y1) / 2, 0.05, 0.34, y1 - y0, 0.12, '#c07a5a')
  }
  f.block('concrete', u - half - 0.3, u + half + 0.3, v - half - 0.3, v + half + 0.3, y1, y1 + 0.16, CREAM)
  f.block('brick', u - half - 0.16, u + half + 0.16, v - half - 0.16, v + half + 0.16, y1 + 0.16, y1 + 0.34, wall)
}

/** A little whitewashed shrine: block, bell and pinnacle. */
function chaitya(f: Frame, u: number, v: number, y: number, s: number) {
  f.block('plaster', u - 0.62 * s, u + 0.62 * s, v - 0.62 * s, v + 0.62 * s, y, y + 1.05 * s, CREAM, true)
  f.block('plaster', u - 0.74 * s, u + 0.74 * s, v - 0.74 * s, v + 0.74 * s, y + 1.05 * s, y + 1.17 * s, CREAM)
  f.turn('plaster', u, v, [[0.52 * s, y + 1.17 * s], [0.6 * s, y + 1.5 * s], [0.5 * s, y + 1.95 * s], [0.24 * s, y + 2.3 * s], [0.14 * s, y + 2.75 * s], [0.02, y + 3.1 * s]], 12, CREAM)
  for (let k = 0; k < 4; k++) f.put('box', u + Math.round(Math.sin((k * Math.PI) / 2)) * 0.63 * s, y + 0.55 * s, v + Math.round(Math.cos((k * Math.PI) / 2)) * 0.63 * s, 0.4 * s, 0.6 * s, 0.03, '#2a201a', (k * Math.PI) / 2)
}

function raniPokhari(ground: (x: number, z: number) => number, valley: Valley): Made {
  // From the gate, along the causeway to the temple.
  const f = makeFrame(ground, valley.x - 4978.6, valley.z - 1970.4, Math.atan2(2, 79.2), valley.y + RANI.level)
  const { block, face, V3, put } = f, water = -RANI.pool!, P = RANI.water!.map(([x, z]) => { const dx = x + 4978.6, dz = z + 1970.4, a = Math.atan2(2, 79.2); return [dx * Math.cos(a) + dz * Math.sin(a), -dx * Math.sin(a) + dz * Math.cos(a)] as P2 })
  // ---- the edge: a paved walk, terracotta coping, and steps down into the water ----
  const centre: P2 = [P.reduce((s, p) => s + p[0] / 4, 0), P.reduce((s, p) => s + p[1] / 4, 0)]
  P.forEach((a, i) => {
    const b = P[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l
    let ix = -uz, iz = ux
    if ((centre[0] - a[0]) * ix + (centre[1] - a[1]) * iz < 0) { ix = -ix; iz = -iz }
    /** `t` along the edge, `d` in toward the water. */
    const at = (t: number, y: number, d: number) => V3(a[0] + ux * t + ix * d, y, a[1] + uz * t + iz * d), flip = ix * -uz + iz * ux < 0
    const lay = (surface: Surface, t0: number, t1: number, d0: number, d1: number, y0: number, y1: number, c: RGBA, solid = true) => { const q: [V, V, V, V] = [at(t0, y0, d0), at(t1, y0, d0), at(t1, y1, d1), at(t0, y1, d1)]; face(surface, flip ? [q[0], q[1], q[2], q[3]] : [q[1], q[0], q[3], q[2]], c, solid) }
    const n = Math.max(1, Math.round(l / 12))
    for (let k = 0; k < n; k++) {
      const t0 = (k * l) / n, t1 = ((k + 1) * l) / n
      lay('paving', t0, t1, -7.5, -0.45, -0.02, 0.02, tint('#d8d0c2'))
      lay('brick', t0, t1, -0.45, -0.44, 0.02, 0.34, BRICK)
      lay('concrete', t0 , t1, -0.5, 0.12, 0.35, 0.35, COPING)
      for (let s = 0; s < 6; s++) {
        const top = 0.34 - s * 0.42, low = top - 0.42, d = 0.1 + s * 0.7, stone = s % 2 ? tint('#c9b3a2', 0.95 - s * 0.07) : tint('#d99a7c', 0.95 - s * 0.07)
        lay('brick', t0, t1, d, d + 0.01, top, low, stone)
        lay(s > 2 ? 'concrete' : 'brick', t0, t1, d, d + 0.72, low, low, stone)
      }
    }
  })
  // ---- the causeway ----
  const L = 73.4
  block('brick', -0.6, L, -2.45, 2.45, water - 1.6, 0.5, DARKER, true, 'paving', tint('#d9d0c0', 1.05))
  for (const s of [-1, 1]) {
    block('brick', 1.2, L, s > 0 ? 1.95 : -2.5, s > 0 ? 2.5 : -1.95, 0.5, 1.42, BRICK, true)
    block('concrete', 1.1, L, s > 0 ? 1.88 : -2.57, s > 0 ? 2.57 : -1.88, 1.42, 1.54, tint('#e0a184', 1.1))
    for (let i = 0; i < 13; i++) {
      // Low arches just over the water, each with its ring of bricks.
      const u = 4.2 + i * 5.4, P2v = (a: number, y: number) => (s > 0 ? V3(u + a, y, 2.47) : V3(u - a, y, -2.47))
      face('dark', [P2v(-0.72, water - 0.3), P2v(0.72, water - 0.3), P2v(0.72, water + 0.62), P2v(-0.72, water + 0.62)], SHADE)
      for (let k = 0; k < 8; k++) { const t = Math.PI - (k * Math.PI) / 8, q = t - Math.PI / 8; face('dark', [P2v(Math.cos(t) * 0.72, water + 0.62), P2v(Math.cos(q) * 0.72, water + 0.62), P2v(Math.cos(q) * 0.72, water + 0.62 + Math.sin(q) * 0.66), P2v(Math.cos(t) * 0.72, water + 0.62 + Math.sin(t) * 0.66)], SHADE); const m = (t + q) / 2; put('box', u + Math.cos(m) * 0.86 * s, water + 0.62 + Math.sin(m) * 0.8, s * 2.5, 0.24, 0.3, 0.1, k % 2 ? '#b5623f' : '#c87a55', 0, 0) }
    }
    for (let u = 1.2; u < L; u += 10.3) { put('lamppost', u + 5, 1.5, s * 2.2, 0.5, 0.42, 0.5, '#ffffff', s > 0 ? Math.PI : 0); put('lampglass', u + 5, 1.5, s * 2.2, 0.5, 0.42, 0.5, '#ffffff', s > 0 ? Math.PI : 0) }
  }
  // Up from the walk on to the causeway: a slope, so that nothing trips.
  face('paving', [V3(-4.6, 0.03, 1.95), V3(-0.6, 0.5, 1.95), V3(-0.6, 0.5, -1.95), V3(-4.6, 0.03, -1.95)], tint('#d9d0c0'), true)
  for (const s of [-1, 1]) block('brick', -4.4, -0.6, s > 0 ? 1.95 : -2.4, s > 0 ? 2.4 : -1.95, -0.05, 1.0, BRICK, true)

  // ---- the temple on its stepped island ----
  const U = 82.9, W = 0.9
  for (let k = 0; k < 8; k++) block(k % 2 ? 'concrete' : 'brick', U - 10.6 + k * 0.42, U + 10.6 - k * 0.42, W - 10.6 + k * 0.42, W + 10.6 - k * 0.42, k ? water + k * 0.36 - 0.4 : water - 1.7, water + (k + 1) * 0.36 - 0.4, k % 2 ? tint('#d8cdbc') : DARKER, true)
  const deck = water + 8 * 0.36 - 0.4
  block('brick', U - 6.6, U + 6.6, W - 6.6, W + 6.6, deck, deck + 1.3, BRICK, true, 'paving', tint('#d9c8b4'))
  block('concrete', U - 6.8, U + 6.8, W - 6.8, W + 6.8, deck + 1.3, deck + 1.42, COPING, false, 'paving', tint('#d9c8b4'))
  // Steps up its west face, from the causeway.
  for (let k = 0; k < 6; k++) block('brick', U - 6.6 - 0.32 * (6 - k), U - 6.5, W - 2.3, W + 1.2, deck, deck + 0.237 * (k + 1), k % 2 ? BRICK : tint('#e8c8b4'), true)
  for (const a of [-1, 1]) for (const b of [-1, 1]) chaitya(f, U + a * 5.7, W + b * 5.7, deck + 1.42, 1.05)
  const y0 = deck + 1.42
  arcade(f, U, W, 4.3, y0, y0 + 3.1, BRICK, 3)
  // Over the storey: a terrace, and a smaller white-arched one with a kiosk on every side.
  arcade(f, U, W, 3.25, y0 + 3.4, y0 + 5.0, tint('#f2cdb8', 1.15), 1)
  for (let k = 0; k < 4; k++) { const c = Math.round(Math.cos((k * Math.PI) / 2)), s = Math.round(Math.sin((k * Math.PI) / 2)), u = U + s * 3.6, v = W + c * 3.6; block('plaster', u - 0.8, u + 0.8, v - 0.8, v + 0.8, y0 + 3.4, y0 + 4.9, CREAM); f.turn('plaster', u, v, [[1.0, y0 + 4.9], [0.92, y0 + 5.5], [0.55, y0 + 6.2], [0.16, y0 + 6.6], [0.02, y0 + 7.0]], 12, CREAM); put('box', u + s * 0.81, y0 + 4.1, v + c * 0.81, 0.7, 1.1, 0.03, '#2a201a', (k * Math.PI) / 2) }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const u = U + a * 3.5, v = W + b * 3.5; f.turn('plaster', u, v, [[0.42, y0 + 3.4], [0.46, y0 + 4.2], [0.3, y0 + 4.8], [0.03, y0 + 5.4]], 10, CREAM) }
  const h = y0 + 5.3
  f.turn('plaster', U, W, [[3.15, h], [3.3, h + 0.9], [3.22, h + 2.2], [2.9, h + 3.7], [2.4, h + 5.1], [1.85, h + 6.2], [1.4, h + 6.9]], 32, CREAM, 0.055)
  f.turn('dark', U, W, [[1.5, h + 6.9], [1.55, h + 7.05], [1.5, h + 7.25]], 24, tint('#a8332a'))
  f.turn('plaster', U, W, [[1.4, h + 7.25], [1.3, h + 7.8], [0.95, h + 8.3]], 24, CREAM)
  f.turn('dark', U, W, [[1.0, h + 8.3], [1.04, h + 8.42], [0.95, h + 8.6]], 20, tint('#a8332a'))
  f.turn('dark', U, W, [[0.85, h + 8.6], [0.6, h + 9.0], [0.72, h + 9.2], [0.3, h + 9.5], [0.38, h + 9.8], [0.1, h + 10.2], [0.02, h + 11]], 16, GOLD)

  // ---- the wall, its piers, the railing and the gate ----
  const corners: P2[] = ([[-4980.6, -2041.7], [-4801.1, -2036.9], [-4804.8, -1901.4], [-4983.7, -1906.2]] as P2[]).map(([x, z]) => { const dx = x + 4978.6, dz = z + 1970.4, a = Math.atan2(2, 79.2); return [dx * Math.cos(a) + dz * Math.sin(a), -dx * Math.sin(a) + dz * Math.cos(a)] })
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 5.2), t = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
    for (let k = 0; k <= n; k++) {
      const s = (k * l) / n, u = a[0] + ((b[0] - a[0]) * s) / l, v = a[1] + ((b[1] - a[1]) * s) / l, m = 1 / n, u2 = u + (b[0] - a[0]) * m, v2 = v + (b[1] - a[1]) * m
      const gate = i === 3 && Math.min(v, v2) < 0 && Math.max(v, v2) > 0
      if (k < n || i === 3) { block('brick', u - 0.36, u + 0.36, v - 0.36, v + 0.36, -0.3, 2.3, BRICK, true); block('concrete', u - 0.47, u + 0.47, v - 0.47, v + 0.47, 2.3, 2.46, STONE); block('concrete', u - 0.3, u + 0.3, v - 0.3, v + 0.3, 2.46, 2.58, STONE) }
      if (k === n) continue
      if (gate) {
        // Two iron leaves standing half open.
        for (const e of [-1, 1]) { const hv = (v + v2) / 2 + e * (Math.abs(v2 - v) / 2 - 0.5); for (let q = 0; q < 2; q++) put('fence', u + 0.3 + q * 0.95 * 0.9 + 0.45, 0.05, hv - e * (0.2 + q * 0.42), 0.98, 1.65, 1.6, '#17181a', e * 0.45) }
        continue
      }
      const pa = f.at(u, v), pb = f.at(u2, v2), len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), nx = (pb[1] - pa[1]) / len, nz = -(pb[0] - pa[0]) / len
      const near = f.pen.wall(pa, pb, nx, nz)
      near.slab('brick', 0.3, len - 0.3, -0.3, 0.85, 0.16, BRICK, -0.16)
      f.pen.wall(pa, pb, -nx, -nz).face('brick', 0.3, len - 0.3, -0.3, 0.85, 0.16, BRICK)
      near.slab('concrete', 0.3, len - 0.3, 0.85, 0.95, 0.22, STONE, -0.22)
      f.hard([[pa[0], -0.4, pa[1]], [pb[0], -0.4, pb[1]], [pb[0], 2.2, pb[1]], [pa[0], 2.2, pa[1]]])
      const bars = Math.round((len - 0.7) / 0.95)
      for (let q = 0; q < bars; q++) { const g = (0.35 + ((q + 0.5) * (len - 0.7)) / bars) / len; put('fence', u + (u2 - u) * g, 0.95, v + (v2 - v) * g, (len - 0.7) / bars, 1.05, 1.4, '#17181a', t) }
    }
  })
  // ---- the forecourt on Kantipath ----
  const pave = FORE.map(([x, z]) => [valley.x + x, valley.z + z] as P2)
  f.pen.lid('paving', pave, 0.035, tint('#dcd6ca', 1.04))
  for (const s of [-1, 1]) {
    // Tiered stone lamp pillars either side of the way in.
    const u = -9.4, v = s * 6.2
    block('concrete', u - 1.1, u + 1.1, v - 1.1, v + 1.1, 0, 0.24, STONE, true)
    block('concrete', u - 0.8, u + 0.8, v - 0.8, v + 0.8, 0.24, 0.5, STONE, true)
    f.turn('concrete', u, v, [[0.5, 0.5], [0.34, 0.75], [0.27, 1.2], [0.3, 1.55]], 10, STONE)
    for (const [k, y] of [1.55, 2.5, 3.45].entries()) {
      const r = 0.72 - k * 0.1
      f.turn('concrete', u, v, [[0.3, y], [r, y + 0.14], [r, y + 0.24], [0.26, y + 0.3], [0.24, y + 0.95]], 10, STONE)
      for (let q = 0; q < 8; q++) put('pot', u + Math.cos(q * 0.785) * (r - 0.08), y + 0.24, v + Math.sin(q * 0.785) * (r - 0.08), 0.42, 0.34, 0.42, '#d9805a')
    }
    put('drum', u, 4.4, v, 0.5, 0.12, 0.5, '#cfc8ba')
    // Stone tubs of flowers, benches and trees.
    for (const [a, b] of [[-6, 10], [-10.5, 14.5]] as const) { const tv = s * b; block('concrete', a - 0.9, a + 0.9, tv - 0.42, tv + 0.42, 0, 0.55, STONE, true); for (let q = 0; q < 11; q++) { const x = a - 0.75 + q * 0.15, g = hash(q, a, b); put('leafy', x, 0.5, tv + (g - 0.5) * 0.4, 0.75, 0.75, 0.75, '#4f8a35', q); for (let e = 0; e < 3; e++) put('goods', x + (hash(e, q) - 0.5) * 0.2, 0.78 + hash(q, e) * 0.14, tv + (hash(q, e, 2) - 0.5) * 0.6, 0.08, 0.06, 0.08, pick(['#d8262f', '#e8486a', '#f0f0ea', '#e8a020'], g)) } }
    put('bench', -5, 0.03, s * 20, 1, 1, 1, '#ffffff', Math.PI / 2)
  }
  /** Trees between wall and water, and along the forecourt. */
  const trees: [number, number, number][] = []
  corners.forEach((a, i) => { const b = corners[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 9; s < l - 6; s += 11) { const u = a[0] + ((b[0] - a[0]) * s) / l, v = a[1] + ((b[1] - a[1]) * s) / l, ix = centre[0] - u, iz = centre[1] - v, d = Math.hypot(ix, iz); if (i === 3 && Math.abs(v) < 16) continue; const [x, z] = f.at(u + (ix / d) * 2, v + (iz / d) * 2); trees.push([x, z, 1 + hash(i, s) * 0.6]) } })
  return { frame: f, trees }
}

/** The white clock tower across the road from the pond. */
function clockTower(ground: (x: number, z: number) => number, valley: Valley): Made {
  const x = valley.x + TOWER[0], z = valley.z + TOWER[1], f = makeFrame(ground, x, z, 0.05, ground(x, z))
  const { block, put } = f, white = tint('#f4f1e8', 1.4)
  block('concrete', -3.2, 3.2, -3.2, 3.2, -1.5, 0.5, STONE, true)
  let y = 0.5
  for (const [half, tall] of [[2.5, 6.4], [2.2, 5.6], [1.95, 5.2]]) {
    block('plaster', -half, half, -half, half, y, y + tall, white, y < 1)
    for (const a of [-1, 1]) for (const b of [-1, 1]) block('plaster', a * half - 0.22, a * half + 0.22, b * half - 0.22, b * half + 0.22, y, y + tall, tint('#fffdf4', 1.45))
    block('concrete', -half - 0.4, half + 0.4, -half - 0.4, half + 0.4, y + tall, y + tall + 0.35, white)
    for (let k = 0; k < 4; k++) { const s = Math.round(Math.sin((k * Math.PI) / 2)), c = Math.round(Math.cos((k * Math.PI) / 2)); put('box', s * (half + 0.01), y + tall * 0.5, c * (half + 0.01), 0.9, tall * 0.46, 0.05, '#4a5a58', (k * Math.PI) / 2); put('pediment', s * half, y + tall * 0.75, c * half, 1.2, 1.2, 1, '#f4f1e8', (k * Math.PI) / 2) }
    y += tall + 0.35
  }
  // The four faces of the clock.
  block('plaster', -2.05, 2.05, -2.05, 2.05, y, y + 4, white)
  for (let k = 0; k < 4; k++) {
    const s = Math.round(Math.sin((k * Math.PI) / 2)), c = Math.round(Math.cos((k * Math.PI) / 2)), t = (k * Math.PI) / 2, on = (a: number, h: number, out: number, sx: number, sy: number, color: string) => put('box', a * c + (2.05 + out) * s, y + 2 + h, -a * s + (2.05 + out) * c, sx, sy, 0.04, color, t)
    for (let q = 0; q < 24; q++) { const a = (q * Math.PI) / 12; on(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0.03, 0.34, 0.34, '#3a3632') }
    for (let q = -6; q <= 6; q++) { const h = q * 0.21, w = Math.sqrt(Math.max(0, 1.35 * 1.35 - h * h)) * 2; on(0, h, 0.035, w, 0.215, '#f7f4ea') }
    for (let q = 0; q < 12; q++) on(Math.cos((q * Math.PI) / 6) * 1.15, Math.sin((q * Math.PI) / 6) * 1.15, 0.06, 0.09, 0.09, '#1c1a18')
    on(0, 0.4, 0.07, 0.07, 0.85, '#1c1a18'); on(0.28, 0, 0.07, 0.62, 0.08, '#1c1a18')
  }
  block('concrete', -2.4, 2.4, -2.4, 2.4, y + 4, y + 4.35, white)
  f.turn('plaster', 0, 0, [[1.9, y + 4.35], [1.9, y + 6.2]], 8, white)
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; put('box', Math.cos(a) * 1.78, y + 5.3, Math.sin(a) * 1.78, 0.75, 1.3, 0.1, '#2b2a28', Math.PI / 2 - a) }
  f.turn('plaster', 0, 0, [[2.2, y + 6.2], [2.2, y + 6.4], [1.85, y + 7.2], [1.1, y + 7.9], [0.3, y + 8.3]], 16, white)
  f.turn('dark', 0, 0, [[0.28, y + 8.3], [0.12, y + 8.9], [0.02, y + 9.8]], 8, GOLD)
  return { frame: f, trees: [] as [number, number, number][] }
}

/** The painted flower bed: rings of petals and lotus shapes in blue, green, red, white and yellow. */
function mandalaPicture() {
  const canvas = document.createElement('canvas'), S = 1024
  canvas.width = canvas.height = S
  const g = canvas.getContext('2d')!
  g.fillStyle = '#e0a81c'; g.fillRect(0, 0, S, S)
  g.translate(S / 2, S / 2)
  const ring = (r: number, colour: string) => { g.fillStyle = colour; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill() }
  const petals = (n: number, r: number, l: number, w: number, colours: string[], edge: string) => { for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * Math.PI * 2); g.beginPath(); g.moveTo(r, 0); g.quadraticCurveTo(r + l * 0.45, -w, r + l, 0); g.quadraticCurveTo(r + l * 0.45, w, r, 0); g.fillStyle = colours[i % colours.length]; g.fill(); g.lineWidth = 5; g.strokeStyle = edge; g.stroke(); g.restore() } }
  ring(505, '#1f6b3a'); ring(470, '#f0ead8'); ring(455, '#c42a2a'); ring(425, '#e8b420'); petals(24, 330, 92, 26, ['#1f4f9a', '#2f8a48'], '#f0ead8')
  ring(330, '#f0ead8'); ring(318, '#1f4f9a'); petals(16, 210, 100, 30, ['#e8b420', '#f0ead8'], '#c42a2a')
  // The square court with its four gates, as mandalas have.
  g.fillStyle = '#2f8a48'; g.fillRect(-150, -150, 300, 300); g.fillStyle = '#f0ead8'; g.fillRect(-138, -138, 276, 276); g.fillStyle = '#c42a2a'; g.fillRect(-126, -126, 252, 252)
  for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 2); g.fillStyle = '#e8b420'; g.fillRect(-36, -186, 72, 62); g.fillStyle = '#1f4f9a'; g.fillRect(-22, -174, 44, 44); g.restore() }
  ring(112, '#e8b420'); petals(12, 48, 62, 20, ['#1f4f9a', '#2f8a48', '#f0ead8'], '#8a1c1c'); ring(48, '#c42a2a'); petals(8, 4, 42, 14, ['#f0ead8'], '#c42a2a'); ring(12, '#e8b420')
  // Flower heads: speckles of light and dark.
  g.setTransform(1, 0, 0, 1, 0, 0)
  for (let i = 0; i < 42000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,230,0.16)' : 'rgba(20,35,10,0.2)'; g.fillRect((i * 7919) % S, (i * 104729) % S, 3, 3) }
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** The national flag: two crimson pennons edged in blue, with the moon above and the sun below. */
function flagPicture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512; canvas.height = 640
  const g = canvas.getContext('2d')!, shape = (m: number) => { g.beginPath(); g.moveTo(m, m); g.lineTo(m, 640 - m); g.lineTo(486 - m * 2.1, 640 - m); g.lineTo(170 + m * 1.1, 330 + m * 0.2); g.lineTo(486 - m * 2.4, 330 + m * 0.2); g.closePath() }
  shape(0); g.fillStyle = '#17357f'; g.fill(); shape(20); g.fillStyle = '#c8143c'; g.fill()
  g.fillStyle = '#ffffff'
  g.beginPath(); g.arc(125, 200, 52, 0, Math.PI); g.arc(125, 184, 54, Math.PI * 0.93, Math.PI * 0.07, true); g.fill()
  for (const [x, y, r, n] of [[125, 196, 26, 16], [125, 480, 58, 12]]) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n, q = i % 2 ? r * 0.62 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) } g.closePath(); g.fill() }
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  return t
}

function maitighar(ground: (x: number, z: number) => number, valley: Valley): Made {
  const ox = valley.x - 4400.5, oz = valley.z - 497.5, f = makeFrame(ground, ox, oz, 0, 0)
  f.pen.level = null
  const { pen } = f, { built } = pen, ring = ISLAND.map(([x, z]) => [valley.x + x, valley.z + z] as P2), N = ring.length
  const mid: P2 = [ring.reduce((s, p) => s + p[0] / N, 0), ring.reduce((s, p) => s + p[1] / N, 0)], inset = (p: P2, d: number): P2 => { const l = Math.hypot(mid[0] - p[0], mid[1] - p[1]); return [p[0] + ((mid[0] - p[0]) * d) / l, p[1] + ((mid[1] - p[1]) * d) / l] }
  const hard = (q: V[]) => { for (const i of [0, 1, 2, 0, 2, 3]) built.solid.push(q[i][0], q[i][1] + ground(q[i][0], q[i][2]), q[i][2]) }
  // Lawn in rings that follow the ground, a painted kerb and a low railing.
  const area = ring.reduce((s, a, i) => { const b = ring[(i + 1) % N]; return s + a[0] * b[1] - b[0] * a[1] }, 0)
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % N], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.9))
    for (let k = 0; k < n; k++) {
      const p: P2 = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], q: P2 = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n], c = tint(k % 2 ? '#26262a' : '#e8b81c')
      const lay = (s: Surface, d0: number, d1: number, y0: number, y1: number, t: RGBA) => { const [m, n2, o, r] = [inset(p, d0), inset(q, d0), inset(q, d1), inset(p, d1)], v: V[] = [[m[0], y0, m[1]], [n2[0], y0, n2[1]], [o[0], y1, o[1]], [r[0], y1, r[1]]], w = (area > 0 ? [v[1], v[0], v[3], v[2]] : v) as [V, V, V, V]; pen.quad(s, w, w.map((e) => [e[0] / SCALE[s], e[2] / SCALE[s]] as P2), [t, t, t, t]); hard(w) }
      lay('concrete', 0, 0.12, 0.02, 0.17, c); lay('concrete', 0.12, 0.34, 0.17, 0.17, c)
      if (k % 3 === 0 && k + 3 <= n) { const e: P2 = [a[0] + ((b[0] - a[0]) * (k + 3)) / n, a[1] + ((b[1] - a[1]) * (k + 3)) / n], big = (d0: number, d1: number) => { const v = [inset(p, d0), inset(e, d0), inset(e, d1), inset(p, d1)].map(([x, z]) => [x, 0.16, z] as V), w = (area > 0 ? [v[1], v[0], v[3], v[2]] : v) as [V, V, V, V]; pen.quad('lawn', w, w.map((c) => [c[0] / 4, c[2] / 4] as P2), [1, 1, 1, 1].map(() => tint('#ffffff'))); hard(w) }; for (let d = 0.34; d < 16; d += 4) big(d, Math.min(16, d + 4)) }
      else if (k >= n - (n % 3)) { const big = (d0: number, d1: number) => { const v = [inset(p, d0), inset(q, d0), inset(q, d1), inset(p, d1)].map(([x, z]) => [x, 0.16, z] as V), w = (area > 0 ? [v[1], v[0], v[3], v[2]] : v) as [V, V, V, V]; pen.quad('lawn', w, w.map((c) => [c[0] / 4, c[2] / 4] as P2), [1, 1, 1, 1].map(() => tint('#ffffff'))); hard(w) }; for (let d = 0.34; d < 16; d += 4) big(d, Math.min(16, d + 4)) }
      const r = inset(p, 0.75), t = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
      pen.place('fence', r[0], 0.16, r[1], t, 0.9, 0.5, 1, '#1c1c1e')
    }
  })
  // The bed: a tilted disc on a low brick wall, highest at the back, with marigolds all round.
  const R = 10.4, high = (x: number, z: number) => 2.1 + (x * 0.55 - z * 0.83) * 0.2, base = ground(ox, oz)
  const disc: { pos: number[]; uv: number[] } = { pos: [], uv: [] }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, b = ((i + 1) / 48) * Math.PI * 2, P = (t: number, r: number, up = 0) => [ox + Math.cos(t) * r, base + high(Math.cos(t) * r, Math.sin(t) * r) + up, oz + Math.sin(t) * r]
    const E = (t: number, r: number) => [0.5 + (Math.cos(t) * r) / (2 * R), 0.5 - (Math.sin(t) * r) / (2 * R)]
    for (const [r0, r1] of [[0, R / 2], [R / 2, R]]) { disc.pos.push(...P(a, r0), ...P(b, r1), ...P(a, r1), ...P(a, r0), ...P(b, r0), ...P(b, r1)); disc.uv.push(...E(a, r0), ...E(b, r1), ...E(a, r1), ...E(a, r0), ...E(b, r0), ...E(b, r1)) }
    const rim = R + 0.35, foot = (t: number): V => [ox + Math.cos(t) * rim, 0, oz + Math.sin(t) * rim], top = (t: number): V => { const p = P(t, rim, 0.06); return [p[0], p[1] - ground(p[0], p[2]), p[2]] }, q: [V, V, V, V] = [foot(b), foot(a), top(a), top(b)]
    pen.quad('brick', q, [[0, 0], [0.7, 0], [0.7, top(a)[1] / 2], [0, top(b)[1] / 2]], [BRICK, BRICK, BRICK, BRICK]); hard(q)
    const e = P((a + b) / 2, rim - 0.12, 0.08)
    pen.place('box', e[0], e[1] - ground(e[0], e[2]), e[2], Math.PI / 2 - (a + b) / 2, 1.42, 0.12, 0.42, '#d8d0c0')
    for (let k = 0; k < 5; k++) { const r = rim + 0.45 + hash(i, k) * 1.3, t = a + hash(k, i) * 0.13; pen.place('bush', ox + Math.cos(t) * r, 0.02, oz + Math.sin(t) * r, k, 1, 0.8, 1, pick(['#f0a81c', '#f2c02c', '#e88a1a'], hash(i, k, 2))) }
  }
  // The great flag on its stepped brick base.
  const fx = valley.x - 4381, fz = valley.z - 522
  for (let k = 0; k < 4; k++) { const h = 3.2 - k * 0.62, w = f.pen; const corner = (a: number, b: number, y: number): V => [fx + a * h, y, fz + b * h], y0 = k ? k * 0.36 : -0.3, y1 = (k + 1) * 0.36; for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) { const q: [V, V, V, V] = [corner(a[0], a[1], y0), corner(b[0], b[1], y0), corner(b[0], b[1], y1), corner(a[0], a[1], y1)]; w.quad('brick', q, [[0, 0], [h, 0], [h, 0.2], [0, 0.2]], [BRICK, BRICK, BRICK, BRICK]); hard(q) } const t: [V, V, V, V] = [corner(-1, 1, y1), corner(1, 1, y1), corner(1, -1, y1), corner(-1, -1, y1)]; w.quad('brick', t, [[0, 0], [h, 0], [h, h], [0, h]], [DARKER, DARKER, DARKER, DARKER]); hard(t) }
  pen.place('drum', fx, 1.44, fz, 0, 0.42, 30, 0.42, '#e4e6e8'); pen.place('drum', fx, 31.4, fz, 0, 0.6, 0.5, 0.6, '#e0a82c')
  // Solar lamps, benches, and trees at the back.
  for (const [x, z] of [[-4413, -505], [-4408, -480], [-4386, -478], [-4377, -500], [-4392, -524]]) { const a = Math.atan2(valley.x + x - ox, valley.z + z - oz); pen.place('light', valley.x + x, 0.16, valley.z + z, a); pen.place('lens', valley.x + x, 0.16, valley.z + z, a); built.poles.push([valley.x + x, valley.z + z]) }
  for (const [x, z, t] of [[-4390, -514, 0.5], [-4384, -505, 1.3]]) pen.place('bench', valley.x + x, 0.16, valley.z + z, t)
  const trees = ([[-4374, -528, 1.5], [-4378, -511, 1.2], [-4391, -526.5, 1.2], [-4376, -494, 1.1], [-4404, -512, 0.95]] as const).map(([x, z, s]) => [valley.x + x, valley.z + z, s] as [number, number, number])
  return { frame: f, trees, disc, flag: { x: fx, z: fz, y: ground(fx, fz) + 30.6 } }
}

/** The compound of a store with the way in from its road. Metres from the valley's middle; negative inside. */
export function compoundGap(s: Site, x: number, z: number) {
  if (Math.hypot(x - s.at[0], z - s.at[1]) > 150) return 99
  const [u, v] = toFront(s, x, z), [u0, u1, depth] = s.lot, lot = Math.max(u0 - u, u - u1, -v, v - depth)
  const [a, b] = gateOf(s), [c, d] = toFront(s, s.into[s.into.length - 1][0], s.into[s.into.length - 1][1]), l = Math.hypot(c - a, d - b) || 1, t = Math.max(0, Math.min(1, ((u - a) * (c - a) + (v - b) * (d - b)) / (l * l)))
  return Math.min(lot, outside(s.ring, x, z), Math.hypot(u - a - (c - a) * t, v - b - (d - b) * t) - 3.4)
}
/** Ground the stores, malls and parliament stand on: `houses` asks only where an ordinary house has to go. */
export function builtOn(x: number, z: number, margin = 0, houses = false) {
  if (parkOn(x, z, margin, houses)) return true
  if (x > -2900 && x < -2560 && z > -110 && z < 250 && (hallGround(x, z, margin) || (!houses && outside(GROUNDS, x, z) < 1 + margin && z > -30))) return true
  for (const s of SITES) {
    if (Math.abs(x - s.at[0]) > 150 || Math.abs(z - s.at[1]) > 150) continue
    if (compoundGap(s, x, z) < margin || (houses && s.gone.some((g) => Math.hypot(g[0] - x, g[1] - z) < 2.5))) return true
  }
  return false
}

/** What stands parked, by the last number of `Made.parked` */
const STANDING: VehicleKind[] = ['car', 'motorbike', 'bus', 'microbus']
/** A long vehicle leans with the ground under its four wheels. */
function resting(m: Matrix4, x: number, z: number, turn: number, long: number, ground: (x: number, z: number) => number) {
  const c = Math.cos(turn), s = Math.sin(turn), h = (a: number, b: number) => ground(x + a * c + b * s, z - a * s + b * c), front = h(0, -long), back = h(0, long), left = h(-0.9, 0), right = h(0.9, 0)
  const side = new Vector3(c * 1.8, right - left, -s * 1.8).normalize(), rear = new Vector3(s * long * 2, back - front, c * long * 2).normalize(), up = rear.clone().cross(side).normalize()
  return m.makeBasis(side, up, side.clone().cross(up)).setPosition(x, (front + back) / 2, z)
}

export function makePlaces(kit: Kit, valley: Valley, maps: boolean, collide: Collide, net: Network) {
  const root = new Group(), plants = materials(maps), ground = (x: number, z: number) => valley.ground(x, z)
  const pictures = [mandalaPicture(), flagPicture()]
  const bed = new MeshStandardMaterial({ map: pictures[0], roughness: 0.95 }), cloth = new MeshStandardMaterial({ map: pictures[1], alphaTest: 0.5, side: DoubleSide, roughness: 0.85 })
  const banner = new PlaneGeometry(9.6, 12, 14, 8)
  const waves = { value: 0 }
  let beat = 0
  cloth.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waves
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
float loose = uv.x; transformed.z += sin(uv.x * 7.0 - uTime * 3.2 + uv.y * 1.5) * 0.55 * loose; transformed.y -= loose * loose * (1.1 + 0.25 * sin(uTime * 1.3));`)
  }
  cloth.customProgramCacheKey = () => 'greatflag'
  // The parliament's rows of flags: smaller, and no two waving in step.
  const small = new PlaneGeometry(1.76, 2.2, 8, 5).translate(0.95, -1.1, 0), smallCloth = new MeshStandardMaterial({ map: pictures[1], color: '#d8c8c8', alphaTest: 0.5, side: DoubleSide, roughness: 0.85 })
  smallCloth.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waves
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
float loose = uv.x, own = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z; transformed.z += sin(uv.x * 6.0 - uTime * 4.1 + uv.y + own) * 0.16 * loose; transformed.y -= loose * loose * (0.35 + 0.12 * sin(uTime * 1.7 + own));`)
  }
  smallCloth.customProgramCacheKey = () => 'smallflag'
  const onRoad = (x: number, z: number, margin: number) => net.covered(x, z, -1, margin)
  const list = [
    { x: valley.x - 4895, z: valley.z - 1970, r: 110, make: () => raniPokhari(ground, valley) },
    { x: valley.x + TOWER[0], z: valley.z + TOWER[1], r: 10, make: () => clockTower(ground, valley) },
    { x: valley.x - 4397, z: valley.z - 503, r: 40, make: () => maitighar(ground, valley) },
    { x: valley.x - 2740, z: valley.z + 95, r: 135, make: () => parliament(ground, valley, onRoad), wide: 1.5 },
    ...SITES.map((s) => ({ x: valley.x + s.at[0], z: valley.z + s.at[1], r: Math.max(...s.ring.map(([x, z]) => Math.hypot(x - s.at[0], z - s.at[1]))), make: () => drawStore(s, ground, valley, onRoad), wide: 1.5 })),
    ...PARKS.map((p) => ({ x: valley.x + p.at[0], z: valley.z + p.at[1], r: p.r, make: () => drawPark(p, ground, valley, (x, z) => !onRoad(valley.x + x, valley.z + z, 0.3)), wide: 1.2 })),
    ...BRIDGES.map((b) => ({ x: valley.x + middleOf(b)[0], z: valley.z + middleOf(b)[1], r: reachOf(b), make: () => drawBridge(b, ground, valley, onRoad) })),
  ].map((p) => ({ ...p, fine: [] as Object3D[], thins: [] as Thin[], group: null as Group | null, solid: [] as number[], poles: [] as P2[], free: null as (() => void) | null }))

  function build(p: (typeof list)[number]) {
    const made = p.make(), built = made.frame.pen.built, group = assemble(built.tile, kit)
    p.solid = built.solid
    p.poles = [...built.poles, ...made.trees.map(([x, z]) => [x, z] as P2)]
    if (made.trees.length) for (const [geometry, material] of [[PLANTS.tree.leaves, plants.leaf], [FAR_PLANTS.tree.wood!, plants.bark]] as const) {
      const mesh = new InstancedMesh(geometry, material, made.trees.length), m = new Matrix4()
      made.trees.forEach(([x, z, s], i) => mesh.setMatrixAt(i, m.makeRotationY(i * 2.4).scale(new Vector3(s, s, s)).setPosition(x, ground(x, z), z)))
      mesh.computeBoundingSphere()
      mesh.castShadow = mesh.receiveShadow = true
      mesh.userData.shared = true
      group.add(mesh)
    }
    if (made.disc && made.flag) {
      const g = new BufferGeometry()
      g.setAttribute('position', new Float32BufferAttribute(made.disc.pos, 3))
      g.setAttribute('uv', new Float32BufferAttribute(made.disc.uv, 2))
      g.computeVertexNormals()
      const disc = new Mesh(g, bed)
      disc.receiveShadow = true
      const flag = new Mesh(banner, cloth)
      flag.userData.shared = true
      flag.position.set(made.flag.x + 4.4, made.flag.y - 6.4, made.flag.z + 1.6)
      flag.rotation.y = -0.35
      flag.castShadow = true
      group.add(disc, flag)
    }
    if (made.flags?.length) {
      const mesh = new InstancedMesh(small, smallCloth, made.flags.length), m = new Matrix4()
      made.flags.forEach(([x, y, z, turn, size = 1], i) => mesh.setMatrixAt(i, m.makeRotationY(turn).scale(new Vector3(size, size, size)).setPosition(x, y, z)))
      mesh.computeBoundingSphere()
      mesh.castShadow = true
      group.add(mesh)
    }
    // Standing vehicles, alike ones together, plainer from further off.
    const sorts = new Map<string, number[][]>()
    for (const v of made.parked ?? []) { const key = `${STANDING[v[4] ?? 0]}|${v[3]}`; (sorts.get(key) ?? sorts.set(key, []).get(key)!).push(v) }
    for (const [key, all] of sorts) {
      const [kind, look] = key.split('|') as [VehicleKind, string], m = new Matrix4(), [reach, plain, fine] = kind === 'bus' ? [260, 0.17, 19] : kind === 'microbus' ? [220, 0.1, 19] : kind === 'car' ? [190, 0.16, 18] : [120, 0.09, 18]
      for (const part of parkedVehicle(kind, +look).children as Mesh[]) {
        const draw = (shape: BufferGeometry) => { const mesh = new InstancedMesh(shape, part.material as Material, all.length); all.forEach(([x, z, turn], i) => mesh.setMatrixAt(i, kind === 'bus' || kind === 'microbus' ? resting(m, x, z, turn, SIZE[kind][2] * 0.65, ground) : m.makeRotationY(turn).setPosition(x, ground(x, z), z))); mesh.computeBoundingSphere(); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh }
        p.thins.push(thin(draw(part.geometry), reach, draw(farCopy(part.geometry, plain)), fine))
      }
    }
    for (const [x, z, turn, , sort] of made.parked ?? []) { const [w, , l] = SIZE[STANDING[sort ?? 0]], y = ground(x, z), c = Math.cos(turn), q = Math.sin(turn), k = [[-w, -l], [w, -l], [w, l], [-w, l]].map(([a, b]) => [x + a * c + b * q, z - a * q + b * c]); k.forEach((a, i) => { const b = k[(i + 1) % 4]; p.solid.push(a[0], y - 0.3, a[1], b[0], y - 0.3, b[1], b[0], y + 1.4, b[1], a[0], y - 0.3, a[1], b[0], y + 1.4, b[1], a[0], y + 1.4, a[1]) }) }
    // The smaller pieces are left out from afar.
    const littles = new Set((Object.keys(built.tile.parts) as Part[]).filter((k) => PARTS[k].tier === 'near' && k !== 'box').map((k) => kit.parts[k][0]))
    p.fine = group.children.filter((o) => o instanceof InstancedMesh && littles.has(o.geometry))
    root.add(still(group))
    p.group = group
  }

  return {
    root,
    /** Ground with a plan of its own: no ordinary house, wall or tree here. */
    own(x: number, z: number, margin = 0) {
      return planned(x - valley.x, z - valley.z, margin) || builtOn(x - valley.x, z - valley.z, margin) || bridged(x - valley.x, z - valley.z, margin) && !onRoad(x, z, 0)
    },
    /** Where an ordinary house has made way. */
    cleared(x: number, z: number, margin = 0) {
      return planned(x - valley.x, z - valley.z, margin) || builtOn(x - valley.x, z - valley.z, margin, true)
    },
    update(x: number, z: number, far: number, time: number) {
      waves.value = time
      beat++
      for (const p of list) {
        const d = Math.hypot(p.x - x, p.z - z) - p.r
        const reach = far * (('wide' in p && p.wide) || 1)
        if (!p.group && d < reach) { build(p); for (const t of p.thins) t.update(x, z); break }
        if (p.group) {
          p.group.visible = d < reach * 1.4
          for (const o of p.fine) o.visible = d < 110
          if (p.group.visible && beat % 20 === 0) for (const t of p.thins) t.update(x, z)
        }
        if (p.group && !p.free && d < 90) {
          const solid = [...p.solid]
          // A trunk or post is a slim square pillar.
          for (const [a, b] of p.poles) for (let k = 0; k < 4; k++) { const s = (k * Math.PI) / 2, t = s + Math.PI / 2, y = ground(a, b), q = [[a + Math.cos(s) * 0.2, y - 0.5, b + Math.sin(s) * 0.2], [a + Math.cos(t) * 0.2, y - 0.5, b + Math.sin(t) * 0.2], [a + Math.cos(t) * 0.2, y + 3, b + Math.sin(t) * 0.2], [a + Math.cos(s) * 0.2, y + 3, b + Math.sin(s) * 0.2]]; for (const i of [0, 1, 2, 0, 2, 3]) solid.push(...q[i]) }
          p.free = collide(new Float32Array(solid), Uint32Array.from({ length: solid.length / 3 }, (_, i) => i))
        } else if (p.free && d > 160) { p.free(); p.free = null }
      }
    },
    /** Is the ground under this spot in place? */
    solid: (x: number, z: number) => list.every((p) => p.free || Math.hypot(p.x - x, p.z - z) - p.r > 15),
    dispose() {
      for (const p of list) { p.free?.(); p.group?.traverse((o) => { if (o instanceof InstancedMesh) o.dispose(); else if (o instanceof Mesh && !o.userData.shared) o.geometry.dispose() }) }
      banner.dispose(); small.dispose()
      for (const m of [bed, cloth, smallCloth] as Material[]) m.dispose()
      for (const t of pictures) t.dispose()
      root.removeFromParent()
    },
  }
}
export type Places = ReturnType<typeof makePlaces>
