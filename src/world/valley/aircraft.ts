// The aircraft of Tribhuvan airport, built in code to their makers' sizes: ATR 72, Twin Otter, A320,
// A330-200 and an H125 helicopter. The nose is toward local -Z and the origin lies on the ground midway
// between the main wheels, so an aircraft can be set down on its wheels and tipped about them.
// Airlines, names and tails are the game's own. Three levels: in full, plain, and a far shape.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, Vector3, type Material, type Object3D,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { plainLook } from '../vehicles'
import type { Kind, Pose } from './flights'

type V3 = [number, number, number]
/** Metal, roughness, glow */
type Look = [number, number, number]
const PAINT: Look = [0.1, 0.32, 0], BARE: Look = [0.75, 0.3, 0], MATT: Look = [0, 0.85, 0], DARK: Look = [0.3, 0.5, 0], GLASS: Look = [0.5, 0.08, 0]

// ---------------------------------------------------------------- shapes
const colour = new Color()
/** One smooth sheet through rows of points; `paint` colours it, `inside` turns it inside out. */
function sheet(rows: V3[][], paint: (i: number, j: number) => string, look: Look = PAINT, uv?: (i: number, j: number) => [number, number], inside = false): BufferGeometry {
  const outward = !inside, n = rows[0].length, count = rows.length * n, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), fin = new Float32Array(count * 3), map = new Float32Array(count * 2), index: number[] = []
  const a = new Vector3(), b = new Vector3(), at = (i: number, j: number) => rows[Math.max(0, Math.min(rows.length - 1, i))][Math.max(0, Math.min(n - 1, j))]
  // A sheet that closes on itself has no crease where its ends meet.
  const loop = Math.hypot(...([0, 1, 2].map((k) => rows[rows.length >> 1][0][k] - rows[rows.length >> 1][n - 1][k]) as V3)) < 1e-4
  rows.forEach((row, i) => row.forEach((p, j) => {
    const k = i * n + j, u0 = at(i - 1, j), u1 = at(i + 1, j), v0 = loop && j === 0 ? at(i, n - 2) : at(i, j - 1), v1 = loop && j === n - 1 ? at(i, 1) : at(i, j + 1)
    a.set(u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]); b.set(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2])
    // Where a row shrinks to a point, use the next one's run round.
    if (b.lengthSq() < 1e-8) { const w = i ? i - 1 : 1, q0 = at(w, loop && j === 0 ? n - 2 : j - 1), q1 = at(w, loop && j === n - 1 ? 1 : j + 1); b.set(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]) }
    b.cross(a).normalize()
    if (outward) b.negate()
    pos.set(p, k * 3); nor.set([b.x, b.y, b.z], k * 3)
    colour.set(paint(i, j)); col.set([colour.r, colour.g, colour.b], k * 3); fin.set(look, k * 3)
    if (uv) map.set(uv(i, j), k * 2)
  }))
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const q = i * n + j; if (outward) index.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); else index.push(q, q + 1, q + n, q + 1, q + n + 1, q + n) }
  const g = new BufferGeometry()
  for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aLook', fin, 3], ['uv', map, 2]] as const) g.setAttribute(name, new BufferAttribute(list, size))
  g.setIndex(index)
  return g
}
/** A round thing along z: radius and place row by row, first row at the front. */
const turned = (x: number, y: number, rows: [number, number][], paint: string | ((i: number) => string), look = PAINT, round = 20, inside = false, flat = 1) =>
  sheet(rows.map(([z, r]) => Array.from({ length: round + 1 }, (_, j): V3 => { const q = (j / round) * Math.PI * 2; return [x + Math.sin(q) * r, y + Math.cos(q) * r * flat, z] })), (i) => (typeof paint === 'string' ? paint : paint(i)), look, undefined, inside)
/** A box from its middle and size. */
function box([x, y, z]: V3, [w, h, d]: V3, paint: string, look = PAINT): BufferGeometry {
  const list: BufferGeometry[] = [], q = (a: V3, b: V3, c: V3, e: V3) => list.push(sheet([[a, b], [e, c]], () => paint, look))
  const [l, r, u, o, f, k] = [x - w / 2, x + w / 2, y + h / 2, y - h / 2, z - d / 2, z + d / 2]
  q([l, u, f], [r, u, f], [r, u, k], [l, u, k]); q([r, o, f], [l, o, f], [l, o, k], [r, o, k])
  q([r, u, f], [r, o, f], [r, o, k], [r, u, k]); q([l, o, f], [l, u, f], [l, u, k], [l, o, k])
  q([l, u, f], [l, o, f], [r, o, f], [r, u, f]); q([r, u, k], [r, o, k], [l, o, k], [l, u, k])
  return mergeGeometries(list)
}
/** A strut from one spot to another. */
function rod(a: V3, b: V3, r: number, paint: string, look = BARE, round = 7, r2 = r): BufferGeometry {
  const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), t = new Vector3().crossVectors(d, s)
  const ring = (p: V3, q: number) => Array.from({ length: round + 1 }, (_, j): V3 => { const c = Math.cos((j / round) * Math.PI * 2) * q, e = Math.sin((j / round) * Math.PI * 2) * q; return [p[0] + s.x * c + t.x * e, p[1] + s.y * c + t.y * e, p[2] + s.z * c + t.z * e] })
  return sheet([ring(a, 0.0001), ring(a, r), ring(b, r2), ring(b, 0.0001)], () => paint, look, undefined, true)
}
/** A tyre with its rim, its axle across the body. */
function tyre(x: number, y: number, z: number, r: number, w: number, fine: boolean): BufferGeometry {
  const list = [[-0.5, 0.55], [-0.5, 0.86], [-0.32, 1], [0.32, 1], [0.5, 0.86], [0.5, 0.55]], n = fine ? 18 : 9
  const ring = (k: number, q: number) => Array.from({ length: n + 1 }, (_, j): V3 => [x + k * w, y + Math.cos((j / n) * Math.PI * 2) * r * q, z - Math.sin((j / n) * Math.PI * 2) * r * q])
  const parts = [sheet(list.map(([k, q]) => ring(k, q)), (i) => (i === 0 || i === 5 ? '#26272a' : '#141416'), MATT)]
  for (const side of [-1, 1]) parts.push(sheet([ring(side * 0.44, 0.02), ring(side * 0.36, 0.56)], () => '#b9bdc1', BARE, undefined, side > 0))
  return mergeGeometries(parts)
}

/** One slice of a wing: its leading edge, chord, thickness, how far it leans over (0 flat, 90 upright), and droop of its nose. */
interface Slice { at: V3; chord: number; thick: number; lean?: number }
const FOIL: [number, number][] = [[1, 0], [0.82, 0.3], [0.6, 0.66], [0.38, 0.92], [0.2, 0.86], [0.08, 0.58], [0.02, 0.3], [0, 0], [0.02, -0.24], [0.1, -0.42], [0.3, -0.5], [0.6, -0.3], [0.85, -0.06], [1, 0]]
/** A wing, fin or tailplane through its slices; `side` mirrors it. */
function wing(slices: Slice[], side: 1 | -1, paint: (i: number, chord: number, under: boolean) => string, look = PAINT, uv?: (p: V3) => [number, number]): BufferGeometry {
  const rows = slices.map(({ at, chord, thick, lean = 0 }) => FOIL.map(([c, h]): V3 => { const t = h * thick * chord * 0.62, a = (lean * Math.PI) / 180; return [side * (at[0] - Math.sin(a) * t), at[1] + Math.cos(a) * t, at[2] + c * chord] }))
  const g = [sheet(rows, (i, j) => paint(i, FOIL[j][0], j > 7), look, uv && ((i, j) => uv(rows[i][j])), side < 0)]
  // The end is closed with a flat cap.
  const end = rows[rows.length - 1]
  g.push(sheet([end.slice(0, 8), end.slice(6).reverse()], () => paint(rows.length - 1, 0.5, false), look, uv && ((i, j) => uv(i ? end[13 - j] : end[j])), side > 0))
  return mergeGeometries(g)
}

// ---------------------------------------------------------------- the liveries
export interface Livery { name: string; body: string; belly: string; fin: string; accent: string; mark: string; text: string; engine: string; reg: string; style: 'swoosh' | 'band' | 'dip' | 'plain'; emblem: 'peak' | 'flower' | 'bird' | 'sail' | 'lotus' | 'wheel' | 'cloud' | 'crane' }
/** Every airline here is made up. */
export const LIVERIES: Record<string, Livery> = {
  gurans: { name: 'Gurans Air', body: '#f6f5f2', belly: '#b9202f', fin: '#b9202f', accent: '#e4475a', mark: '#ffffff', text: '#a51626', engine: '#b9202f', reg: '9N-GRA', style: 'dip', emblem: 'flower' },
  himchuli: { name: 'Himchuli', body: '#f4f6f8', belly: '#dfe5ea', fin: '#1b6b8f', accent: '#f0a22e', mark: '#ffffff', text: '#164f70', engine: '#f4f6f8', reg: '9N-HMC', style: 'band', emblem: 'peak' },
  lekali: { name: 'LEKALI', body: '#f7f3e6', belly: '#2d7d4f', fin: '#2d7d4f', accent: '#f2b632', mark: '#f7f3e6', text: '#1f5c39', engine: '#f7f3e6', reg: '9N-LKL', style: 'dip', emblem: 'bird' },
  annapurna: { name: 'Annapurna International', body: '#f7f7f5', belly: '#cfd4d9', fin: '#23306e', accent: '#c8202f', mark: '#ffffff', text: '#23306e', engine: '#23306e', reg: '9N-ANP', style: 'swoosh', emblem: 'peak' },
  dhow: { name: 'Dhow Gulf', body: '#f1ece2', belly: '#a9a194', fin: '#5a1f3c', accent: '#b98b4e', mark: '#e7cfa2', text: '#5a1f3c', engine: '#b7ab9b', reg: 'DHW-07', style: 'plain', emblem: 'sail' },
  siam: { name: 'Siam Orchid', body: '#f8f6fa', belly: '#d9cfe4', fin: '#6a2f8e', accent: '#e05aa0', mark: '#f6d36a', text: '#5b2580', engine: '#6a2f8e', reg: 'SMO-19', style: 'swoosh', emblem: 'lotus' },
  indus: { name: 'Induswing', body: '#f5f5f3', belly: '#1f3f8f', fin: '#1f3f8f', accent: '#ee7f2d', mark: '#ee7f2d', text: '#1f3f8f', engine: '#ee7f2d', reg: 'IDW-21', style: 'band', emblem: 'wheel' },
  jade: { name: 'Jade Cloud', body: '#f3f7f5', belly: '#c4d6cf', fin: '#157a68', accent: '#7fc8b4', mark: '#ffffff', text: '#0f6152', engine: '#f3f7f5', reg: 'JDC-80', style: 'swoosh', emblem: 'cloud' },
  heli: { name: 'Danda Heli', body: '#c62828', belly: '#f3efe6', fin: '#c62828', accent: '#f3efe6', mark: '#ffffff', text: '#ffffff', engine: '#c62828', reg: '9N-DHC', style: 'plain', emblem: 'bird' },
}

/** How each body is made: rows of [z from the main wheels, middle height, half width, half height], nose first. */
interface Form {
  body: [number, number, number, number][]; /** Squareness of its section */ square: number
  /** Windows: from z, to z, how far apart, height over the ground, size */ windows: [number, number, number, number, number, number]
  /** Doors: z, height of the sill, width, height, and side (0 both, 1 right only) */ doors: [number, number, number, number, number][]
  /** The windscreen's lower edge, and where it lies */ eyes: [number, number, number]
  /** Name: z of its middle, height, letters' height */ title: [number, number, number]
}
export const FORMS: Record<Exclude<Kind, 'heli'>, Form> = {
  narrow: {
    body: [[-17.7, 3.35, 0.02, 0.02], [-17.5, 3.36, 0.42, 0.4], [-17, 3.42, 0.85, 0.82], [-16.2, 3.53, 1.27, 1.28], [-15.2, 3.68, 1.6, 1.66], [-14, 3.8, 1.83, 1.93], [-12.6, 3.85, 1.95, 2.04], [-11, 3.86, 1.975, 2.07], [8, 3.86, 1.975, 2.07], [10.5, 3.97, 1.95, 1.97], [13, 4.27, 1.72, 1.66], [15.5, 4.65, 1.32, 1.24], [17.8, 5, 0.85, 0.8], [19.3, 5.2, 0.45, 0.45], [19.9, 5.27, 0.16, 0.18]], square: 2,
    windows: [-12.2, 11.6, 0.533, 4.25, 0.25, 0.36], doors: [[-13.35, 3.42, 0.82, 1.85, 0], [12.5, 3.42, 0.82, 1.85, 0], [-2.6, 3.75, 0.5, 1, 0], [-1.7, 3.75, 0.5, 1, 0], [-8.4, 2.05, 1.85, 1.2, 1], [6.8, 2.05, 1.85, 1.2, 1]],
    eyes: [-16.75, 4.1, 0.55], title: [-6.4, 5.1, 1.3],
  },
  wide: {
    body: [[-28.9, 4.35, 0.02, 0.02], [-28.6, 4.36, 0.6, 0.6], [-27.9, 4.45, 1.2, 1.2], [-26.7, 4.62, 1.83, 1.85], [-25.2, 4.82, 2.3, 2.36], [-23.4, 4.96, 2.63, 2.66], [-21.4, 5.02, 2.79, 2.79], [-19, 5.03, 2.82, 2.82], [11, 5.03, 2.82, 2.82], [15, 5.25, 2.74, 2.62], [19, 5.75, 2.35, 2.16], [23, 6.35, 1.72, 1.55], [26.5, 6.85, 1.02, 0.95], [28.9, 7.15, 0.52, 0.52], [29.9, 7.25, 0.18, 0.2]], square: 2,
    windows: [-22.3, 18, 0.533, 5.55, 0.25, 0.38], doors: [[-22.9, 4.55, 1.07, 1.93, 0], [-9.5, 4.55, 1.07, 1.93, 0], [19, 4.75, 1.07, 1.93, 0], [6.6, 4.55, 0.7, 1.4, 0], [-16.5, 2.75, 2.7, 1.65, 1], [12, 2.9, 2.7, 1.65, 1]],
    eyes: [-27.2, 5.35, 0.68], title: [-14.6, 6.8, 1.95],
  },
  atr: {
    body: [[-12.6, 1.83, 0.02, 0.02], [-12.4, 1.84, 0.28, 0.27], [-11.8, 1.92, 0.62, 0.6], [-10.9, 2.07, 0.97, 0.96], [-9.8, 2.2, 1.25, 1.24], [-8.6, 2.24, 1.4, 1.36], [-7.4, 2.25, 1.435, 1.385], [6, 2.25, 1.435, 1.385], [8.2, 2.42, 1.35, 1.24], [10.4, 2.78, 1.05, 0.94], [12.4, 3.16, 0.62, 0.58], [14, 3.45, 0.22, 0.25], [14.6, 3.55, 0.04, 0.06]], square: 2.15,
    windows: [-7.6, 6.7, 0.76, 2.52, 0.27, 0.38], doors: [[8, 1.5, 0.72, 1.75, 2], [-8.9, 1.45, 1.3, 1.55, 2], [-8.8, 1.6, 0.6, 1.2, 1], [8, 1.6, 0.65, 1.25, 1]],
    eyes: [-11.45, 2.42, 0.45], title: [4.3, 3.16, 0.85],
  },
  twin: {
    body: [[-6.6, 1.5, 0.02, 0.02], [-6.45, 1.5, 0.2, 0.18], [-5.8, 1.53, 0.42, 0.4], [-4.9, 1.6, 0.57, 0.54], [-4.2, 1.72, 0.68, 0.68], [-3.6, 1.86, 0.76, 0.82], [-3, 1.9, 0.79, 0.86], [2.6, 1.9, 0.79, 0.86], [4.6, 2.05, 0.66, 0.7], [6.8, 2.26, 0.42, 0.46], [8.6, 2.4, 0.18, 0.24], [9.2, 2.44, 0.06, 0.1]], square: 3.4,
    windows: [-2.5, 2.4, 0.78, 2.08, 0.36, 0.42], doors: [[-3.4, 1.2, 0.7, 1.35, 0], [2.2, 1.15, 1.25, 1.35, 2]],
    eyes: [-4.25, 2.02, 0.5], title: [-1.75, 1.6, 0.4],
  },
}
const monotone = (list: [number, number, number, number][], z: number, k: number) => {
  let i = 0
  while (i < list.length - 2 && list[i + 1][0] < z) i++
  const p = (n: number) => list[Math.max(0, Math.min(list.length - 1, n))], a = p(i), b = p(i + 1), h = b[0] - a[0] || 1, t = Math.max(0, Math.min(1, (z - a[0]) / h)), d = (b[k] - a[k]) / h
  const slope = (n: number) => { const l = p(n - 1), m = p(n), r = p(n + 1); if (l === m || m === r) return m === r ? d * 0.6 : d * (k === 1 ? 1 : 1.6); const s0 = (m[k] - l[k]) / (m[0] - l[0]), s1 = (r[k] - m[k]) / (r[0] - m[0]); return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1) }
  const t2 = t * t, t3 = t2 * t
  return a[k] * (2 * t3 - 3 * t2 + 1) + slope(i) * h * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + slope(i + 1) * h * (t3 - t2)
}
const section = (f: Form, z: number) => ({ y: monotone(f.body, z, 1), w: Math.max(0.01, monotone(f.body, z, 2)), h: Math.max(0.01, monotone(f.body, z, 3)) })
/** Round the section from the top (0) to the keel (1). */
const onSkin = (f: Form, z: number, t: number, side: number): V3 => { const s = section(f, z), a = t * Math.PI, e = 2 / f.square, c = Math.cos(a), q = Math.sin(a); return [side * Math.max(0, q) ** e * s.w, s.y + Math.sign(c) * Math.abs(c) ** e * s.h, z] }
/** Where on the picture a height on the side of the body lies, top 0 to keel 1. */
const round01 = (f: Form, z: number, y: number) => { const s = section(f, z), k = Math.max(-1, Math.min(1, (y - s.y) / s.h)); return Math.acos(Math.sign(k) * Math.abs(k) ** (f.square / 2)) / Math.PI }

/** The picture: the left side in the top third, the right side below it, then the fin and the engines' covers. */
const WIDE = 2048, HIGH = 1024, SIDE = 368, LOW = 736
const noseOf = (f: Form) => f.body[0][0], tailOf = (f: Form) => f.body[f.body.length - 1][0]
const across = (f: Form, z: number) => (z - noseOf(f)) / (tailOf(f) - noseOf(f))

function emblem(g: CanvasRenderingContext2D, what: Livery['emblem'], x: number, y: number, r: number, ink: string, accent: string) {
  g.save(); g.translate(x, y); g.scale(r, r); g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 0.12; g.lineJoin = g.lineCap = 'round'
  const poly = (...p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill() }
  if (what === 'peak') { poly(-1, 0.6, -0.35, -0.45, -0.1, -0.1, 0.25, -0.85, 1, 0.6); g.fillStyle = accent; poly(0.25, -0.85, 0.02, -0.36, 0.2, -0.46, 0.34, -0.3, 0.5, -0.38); g.beginPath(); g.arc(-0.62, -0.62, 0.2, 0, 7); g.fill() }
  else if (what === 'flower') { for (let i = 0; i < 5; i++) { g.save(); g.rotate((i * Math.PI * 2) / 5); g.beginPath(); g.ellipse(0, -0.55, 0.3, 0.46, 0, 0, 7); g.fill(); g.restore() } g.fillStyle = accent; g.beginPath(); g.arc(0, 0, 0.2, 0, 7); g.fill() }
  else if (what === 'bird') { g.beginPath(); g.moveTo(-1, -0.35); g.quadraticCurveTo(-0.3, -0.7, 0, 0.1); g.quadraticCurveTo(0.3, -0.7, 1, -0.35); g.quadraticCurveTo(0.35, -0.3, 0, 0.6); g.quadraticCurveTo(-0.35, -0.3, -1, -0.35); g.fill() }
  else if (what === 'sail') { g.beginPath(); g.moveTo(-0.1, -1); g.quadraticCurveTo(0.95, -0.1, 0.6, 0.45); g.lineTo(-0.1, 0.45); g.fill(); g.beginPath(); g.moveTo(-0.95, 0.55); g.quadraticCurveTo(0, 1.05, 0.95, 0.5); g.lineTo(0.7, 0.85); g.quadraticCurveTo(0, 1.15, -0.65, 0.85); g.fill() }
  else if (what === 'lotus') { for (const a of [-1.05, -0.55, 0, 0.55, 1.05]) { g.save(); g.translate(0, 0.5); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(0.34, -0.6, 0, -1.25); g.quadraticCurveTo(-0.34, -0.6, 0, 0); g.globalAlpha = 0.85; g.fill(); g.restore() } }
  else if (what === 'wheel') { g.beginPath(); g.arc(0, 0, 0.75, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos((i * Math.PI) / 4) * 0.75, Math.sin((i * Math.PI) / 4) * 0.75); g.lineWidth = 0.07; g.stroke() } }
  else { for (const [a, b, c] of [[-0.45, 0.15, 0.4], [0.1, -0.2, 0.5], [0.55, 0.2, 0.35]]) { g.beginPath(); g.arc(a, b, c, 0, 7); g.fill() } g.fillRect(-0.8, 0.15, 1.65, 0.4) }
  g.restore()
}

/** Paints one airline's aircraft. */
function skin(kind: Exclude<Kind, 'heli'>, l: Livery, scale: number): CanvasTexture {
  const f = FORMS[kind], canvas = document.createElement('canvas')
  canvas.width = WIDE * scale; canvas.height = HIGH * scale
  const g = canvas.getContext('2d')!, long = tailOf(f) - noseOf(f), px = WIDE / long
  g.scale(scale, scale)
  g.fillStyle = l.fin; g.fillRect(0, 0, WIDE, HIGH)
  for (const right of [false, true]) {
    const top = right ? SIDE : 0
    /** From metres to the picture; the right side is painted nose to the right, so that it reads properly. */
    const X = (z: number) => (right ? 1 - across(f, z) : across(f, z)) * WIDE, Y = (z: number, y: number) => top + round01(f, z, y) * SIDE, way = right ? -1 : 1
    g.save(); g.beginPath(); g.rect(0, top, WIDE, SIDE); g.clip()
    g.fillStyle = l.body; g.fillRect(0, top, WIDE, SIDE)
    const area = (list: [number, number][], ink: string) => { g.fillStyle = ink; g.beginPath(); for (const [z, t] of list) g.lineTo(X(z), top + t * SIDE); g.closePath(); g.fill() }
    const n = noseOf(f), t = tailOf(f), steps = Array.from({ length: 41 }, (_, i) => i / 40)
    // The colours: a coloured belly, a band under the windows, or a sweep up into the tail.
    if (l.style === 'dip') {
      area([...steps.map((k): [number, number] => [n + k * long, 0.71 - 0.5 * Math.max(0, k - 0.55) ** 1.6 * 4]), [t, 1], [n, 1]], l.accent)
      area([...steps.map((k): [number, number] => [n + k * long, 0.76 - 0.5 * Math.max(0, k - 0.58) ** 1.6 * 4]), [t, 1], [n, 1]], l.belly)
    } else if (l.style === 'band') {
      area([[n, 0.78], [t, 0.78], [t, 1], [n, 1]], l.belly)
      area([...steps.map((k): [number, number] => [n + k * long, 0.64 - 0.55 * Math.max(0, k - 0.6) ** 1.5 * 3]), ...steps.map((k): [number, number] => [t - k * long, 0.7 - 0.45 * Math.max(0, 0.4 - k) ** 1.5 * 3])], l.fin)
      area([...steps.map((k): [number, number] => [n + k * long, 0.715 - 0.45 * Math.max(0, k - 0.62) ** 1.5 * 3]), ...steps.map((k): [number, number] => [t - k * long, 0.735 - 0.42 * Math.max(0, 0.38 - k) ** 1.5 * 3])], l.accent)
    } else {
      area([[n, 0.8], [t, 0.8], [t, 1], [n, 1]], l.belly)
      if (l.style === 'swoosh') {
        area([[t, 0], [t, 1], [t - long * 0.17, 1], ...steps.map((k): [number, number] => [t - long * (0.17 + 0.13 * k), 1 - k])], l.accent)
        area([[t, 0], [t, 1], [t - long * 0.13, 1], ...steps.map((k): [number, number] => [t - long * (0.13 + 0.13 * k), 1 - k])], l.fin)
      } else area([[t, 0], [t, 1], ...steps.map((k): [number, number] => [t - long * (0.1 + 0.1 * Math.sin(k * 1.5)), 1 - k])], l.fin)
    }
    // Plating: faint seams round and along, and the dirt that runs down and aft.
    g.lineWidth = 1; g.strokeStyle = 'rgba(40,46,54,0.13)'
    for (let z = n + long * 0.09; z < t - long * 0.05; z += long / 19) { g.beginPath(); g.moveTo(X(z), top); g.lineTo(X(z), top + SIDE); g.stroke() }
    for (const k of [0.14, 0.3, 0.55, 0.68, 0.86]) { g.beginPath(); g.moveTo(X(n + long * 0.07), top + k * SIDE); g.lineTo(X(t - long * 0.1), top + k * SIDE); g.stroke() }
    const dirt = g.createLinearGradient(0, top + SIDE * 0.72, 0, top + SIDE)
    dirt.addColorStop(0, 'rgba(60,52,42,0)'); dirt.addColorStop(1, 'rgba(60,52,42,0.34)')
    g.fillStyle = dirt; g.fillRect(0, top + SIDE * 0.72, WIDE, SIDE * 0.28)
    // Windows, each with its pale surround.
    const [w0, w1, gapW, wy, ww, wh] = f.windows, blocked = (z: number) => f.doors.some(([dz, , dw, dh, side]) => (side === 0 || (side === 1) === right) && dh > 1.1 && dz > -14 - 20 && Math.abs(z - dz) < dw / 2 + ww && wh)
    for (let z = w0; z <= w1; z += gapW) {
      if (blocked(z)) continue
      const x = X(z), y0 = Y(z, wy + wh / 2), y1 = Y(z, wy - wh / 2), w = ww * px
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(x - w / 2 - 2.4, y0 - 2.6, w + 4.8, y1 - y0 + 5.2, w * 0.55); g.fill()
      g.strokeStyle = 'rgba(70,76,84,0.45)'; g.lineWidth = 0.8; g.stroke()
      g.fillStyle = '#151b22'; g.beginPath(); g.roundRect(x - w / 2, y0, w, y1 - y0, w * 0.45); g.fill()
      g.fillStyle = 'rgba(150,175,195,0.35)'; g.fillRect(x - w * 0.3, y0 + 1.5, w * 0.6, (y1 - y0) * 0.28)
    }
    // Doors and holds.
    for (const [z, sill, w, h, side] of f.doors) {
      if ((side === 1 && !right) || (side === 2 && right)) continue
      const y0 = Y(z, sill + h), y1 = Y(z, sill), x = X(z) - (w * px) / 2
      g.strokeStyle = 'rgba(48,54,62,0.8)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y0, w * px, y1 - y0, side === 1 ? 5 : 9); g.stroke()
      if (h > 1.3 && side !== 1) { g.fillStyle = '#1b222a'; g.beginPath(); g.roundRect(X(z) - 4, y0 + (y1 - y0) * 0.24, 8, 12, 4); g.fill(); g.fillStyle = '#8d949b'; g.fillRect(X(z) - 9 * way - 6, y0 + (y1 - y0) * 0.55, 12, 4) }
      if (side === 1) { g.fillStyle = 'rgba(48,54,62,0.55)'; g.fillRect(X(z) - 7, y1 - 10, 14, 4) }
    }
    // The windscreen: panes divided by posts, wrapped round the nose.
    const [ez, ey, eh] = f.eyes, panes = kind === 'twin' ? [[0, 0.55, 0.1, 0.02], [0.62, 1.2, 0.02, -0.02]] : kind === 'atr' ? [[-0.05, 0.62, 0.32, 0.12], [0.68, 1.25, 0.1, 0.02], [1.31, 1.75, 0, -0.04]] : [[-0.1, 0.72, 0.42, 0.16], [0.79, 1.42, 0.14, 0.04], [1.49, 2.02, 0.02, 0]], big = kind === 'wide' ? 1.32 : 1
    g.fillStyle = '#20262d'
    { const zs = panes[0][0] * big + ez - 0.12, ze = panes[panes.length - 1][1] * big + ez + 0.1; g.beginPath(); g.moveTo(X(zs), top); g.lineTo(X(zs), Y(ez, ey - 0.02) + 4); g.lineTo(X(ze), Y(ze, ey - 0.06) + 4); g.lineTo(X(ze), Y(ze, ey + eh * 0.92) - 3); g.lineTo(X(ez + 0.75 * big), top); g.closePath(); if (kind !== 'twin') g.globalAlpha = 0.92; g.fill(); g.globalAlpha = 1 }
    for (const [a, b, up, up2] of panes) {
      const za = ez + a * big, zb = ez + b * big, shine = g.createLinearGradient(0, Y(zb, ey + eh), 0, Y(zb, ey))
      shine.addColorStop(0, '#6f8798'); shine.addColorStop(0.5, '#26323c'); shine.addColorStop(1, '#11171d')
      g.fillStyle = shine; g.beginPath(); g.moveTo(X(za), Y(za, ey)); g.lineTo(X(zb), Y(zb, ey - 0.02)); g.lineTo(X(zb), Y(zb, ey + eh * (0.96 + up2 * 0.1))); g.lineTo(X(za + (up > 0.2 ? 0.42 * big : 0.05)), Y(za + 0.3, ey + eh * (1 + up * 0.25))); g.closePath(); g.fill()
      g.strokeStyle = '#c9ced2'; g.lineWidth = 1.6; g.stroke()
    }
    // The name, the registration and the flag.
    const [tz, ty, th] = f.title, size = th * px * 0.98
    g.fillStyle = l.text; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = `italic 900 ${size}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`
    // A heavy hand: thin letters fade to nothing in the bright sun a short way off.
    { const wide = (kind === 'twin' ? 3.4 : kind === 'atr' ? 8 : kind === 'wide' ? 20 : 14) * px; g.strokeStyle = l.text; g.lineWidth = size * 0.06; g.lineJoin = 'round'; g.strokeText(l.name, X(tz), Y(tz, ty), wide); g.fillText(l.name, X(tz), Y(tz, ty), wide) }
    g.font = `600 ${Math.max(15, 0.42 * px)}px "Segoe UI", Arial, sans-serif`
    const rz = t - long * (kind === 'twin' ? 0.3 : kind === 'atr' ? 0.2 : 0.27)
    g.fillStyle = l.style === 'dip' ? l.text : '#3a4048'; g.fillText(l.reg, X(rz), Y(rz, section(f, rz).y + section(f, rz).h * 0.52))
    if (l.reg.startsWith('9N')) { const q = Math.max(9, 0.3 * px), fx = X(rz - long * 0.055), fy = Y(rz, section(f, rz).y + section(f, rz).h * 0.52); g.fillStyle = '#b5152b'; g.strokeStyle = '#1f3f8f'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(fx, fy - q); g.lineTo(fx + q * 1.1, fy); g.lineTo(fx + q * 0.45, fy); g.lineTo(fx + q * 1.1, fy + q); g.lineTo(fx, fy + q); g.closePath(); g.fill(); g.stroke() }
    g.restore()
  }
  // The fin, both sides alike: 0..768 across, and the engine's cover beside it.
  g.save(); g.translate(0, LOW)
  g.fillStyle = l.fin; g.fillRect(0, 0, 900, 288)
  g.fillStyle = l.accent; g.beginPath(); g.moveTo(0, 288); g.quadraticCurveTo(420, 250, 900, 120); g.lineTo(900, 190); g.quadraticCurveTo(480, 288, 200, 288); g.fill()
  emblem(g, l.emblem, 470, 120, 88, l.mark, l.style === 'dip' ? l.accent : l.accent)
  g.strokeStyle = 'rgba(20,24,30,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(650, 0); g.lineTo(700, 288); g.stroke()
  g.translate(912, 0)
  g.fillStyle = l.engine; g.fillRect(0, 0, WIDE - 912, 288)
  g.fillStyle = l.engine === l.body ? l.text : l.body; g.font = 'italic 700 76px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  for (const x of [284, 852]) g.fillText(l.name.split(' ')[0], x, 120, 430)
  g.strokeStyle = 'rgba(20,24,30,0.28)'; g.lineWidth = 2
  for (const x of [330, 900]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 288); g.stroke() }
  g.restore()
  const made = new CanvasTexture(canvas)
  made.colorSpace = SRGBColorSpace; made.anisotropy = 8; made.flipY = false
  return made
}
/** Which windows are lit at night: one picture for each type. */
function lit(kind: Exclude<Kind, 'heli'>): CanvasTexture {
  const f = FORMS[kind], canvas = document.createElement('canvas'), k = 0.5
  canvas.width = WIDE * k; canvas.height = HIGH * k
  const g = canvas.getContext('2d')!, px = WIDE / (tailOf(f) - noseOf(f)), [w0, w1, step, wy, ww, wh] = f.windows
  g.scale(k, k); g.fillStyle = '#000'; g.fillRect(0, 0, WIDE, HIGH)
  for (const right of [false, true]) {
    const X = (z: number) => (right ? 1 - across(f, z) : across(f, z)) * WIDE, Y = (z: number, y: number) => (right ? SIDE : 0) + round01(f, z, y) * SIDE
    let n = 0
    for (let z = w0; z <= w1; z += step) {
      const shut = (n++ * 7 + (right ? 3 : 0)) % 11 < 3
      if (shut || f.doors.some(([dz, , dw, dh, side]) => (side === 0 || (side === 1) === right) && dh > 1.1 && Math.abs(z - dz) < dw / 2 + ww)) continue
      g.fillStyle = n % 5 ? '#ffdca0' : '#fff1d2'; g.fillRect(X(z) - (ww * px) / 2, Y(z, wy + wh / 2), ww * px, Y(z, wy - wh / 2) - Y(z, wy + wh / 2))
    }
    const [ez, ey, eh] = f.eyes
    g.fillStyle = '#4a4436'; g.fillRect(Math.min(X(ez), X(ez + 1.3)), Y(ez + 0.7, ey + eh * 0.8), Math.abs(X(ez + 1.3) - X(ez)), Y(ez + 0.7, ey) - Y(ez + 0.7, ey + eh * 0.8))
  }
  const made = new CanvasTexture(canvas)
  made.colorSpace = SRGBColorSpace; made.flipY = false
  return made
}

// ---------------------------------------------------------------- the parts
const GREY = '#b9bec3', PALE = '#d8dcdf', EDGE = '#e4e7ea', PANEL = '#a7adb3'
const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

/** The painted body. */
function hull(f: Form, detail: number): BufferGeometry[] {
  const n = noseOf(f), t = tailOf(f), long = t - n, m = [18, 10, 6][detail]
  const zs = [...range(0, 0.16, [16, 8, 4][detail]).map((k) => n + long * 0.16 * (k / 0.16) ** 1.7), ...range(n + long * 0.16, t - long * 0.36, [12, 4, 1][detail]).slice(1), ...range(t - long * 0.36, t, [16, 7, 3][detail]).slice(1)]
  return [-1, 1].map((side) => sheet(zs.map((z) => range(0, 1, m).map((k) => onSkin(f, z, side < 0 ? 1 - k : k, side))), () => '#ffffff', PAINT, (i, j) => { const k = side < 0 ? 1 - j / m : j / m; return [side < 0 ? across(f, zs[i]) : 1 - across(f, zs[i]), ((side < 0 ? 0 : SIDE) + Math.max(0.004, Math.min(0.996, k)) * SIDE) / HIGH] }))
}
/** The painted body alone, left side then right, for checking that its lettering reads properly. */
export const hullOf = (kind: Exclude<Kind, 'heli'>) => hull(FORMS[kind], 1)
/** The fin with its painted sides. */
function finned(slices: Slice[]): BufferGeometry[] {
  const y0 = slices[0].at[1], y1 = slices[slices.length - 1].at[1], z0 = Math.min(...slices.map((s) => s.at[2])), z1 = Math.max(...slices.map((s) => s.at[2] + s.chord))
  return [wing(slices.map((s) => ({ ...s, lean: 90 })), 1, () => '#ffffff', PAINT, ([, y, z]) => [(((z - z0) / (z1 - z0)) * 880 + 10) / WIDE, (LOW + 278 - ((y - y0) / (y1 - y0)) * 268) / HIGH])]
}
const PLAIN = (i: number, c: number, under: boolean) => (c < 0.06 ? EDGE : c > 0.74 ? PANEL : under ? PALE : GREY)

/** A jet engine: painted cover, bright lip, dark duct, and the hot end. Fans are separate. */
function jet(x: number, y: number, z0: number, long: number, r: number, detail: number): { painted: BufferGeometry[]; plain: BufferGeometry[] } {
  const n = [26, 14, 8][detail], cover: [number, number][] = [[0.03, 0.965], [0.1, 1.0], [0.25, 1.04], [0.45, 1.03], [0.62, 0.95], [0.72, 0.86]]
  const painted = [sheet(cover.map(([k, q]) => Array.from({ length: n + 1 }, (_, j): V3 => { const a = (j / n) * Math.PI * 2; return [x + Math.sin(a) * r * q, y + Math.cos(a) * r * q * (Math.cos(a) < 0 ? 0.97 : 1), z0 + k * long] })), () => '#ffffff', PAINT, (i, j) => [(912 + 8 + (j / n) * 1120) / WIDE, (LOW + 8 + (cover[i][0] / 0.72) * 268) / HIGH])]
  const plain = [
    turned(x, y, [[z0 + 0.1 * long, 0.84 * r], [z0 + 0.03 * long, 0.86 * r], [z0, 0.91 * r], [z0 + 0.03 * long, 0.966 * r]], '#dfe3e6', BARE, n),
    turned(x, y, [[z0 + 0.72 * long, 0.86 * r], [z0 + 0.715 * long, 0.6 * r]], '#2a2c30', DARK, n),
    turned(x, y, [[z0 + 0.66 * long, 0.6 * r], [z0 + 0.84 * long, 0.55 * r], [z0 + 0.93 * long, 0.42 * r], [z0 + 0.925 * long, 0.36 * r]], '#77726b', BARE, n),
    turned(x, y, [[z0 + 0.88 * long, 0.3 * r], [z0 + 1.02 * long, 0.03 * r]], '#5d5850', BARE, Math.max(6, n >> 1)),
  ]
  if (detail < 2) plain.push(turned(x, y, [[z0 + 0.04 * long, 0.86 * r], [z0 + 0.24 * long, 0.88 * r]], '#4b4f55', DARK, n, true))
  else plain.push(turned(x, y, [[z0 + 0.05 * long, 0.001], [z0 + 0.05 * long, 0.88 * r]], '#1b1d20', DARK, n))
  return { painted, plain }
}
/** The turning fan, about its own middle. */
function fan(r: number): BufferGeometry {
  const list = [turned(0, 0, [[-0.34 * r, 0.004], [-0.22 * r, 0.12 * r], [0, 0.25 * r]], '#2a2c30', DARK, 14)]
  // The white curl by which one sees that it turns.
  list.push(sheet(range(0, 1, 6).map((k): V3[] => { const a = k * 3.6, q = (0.05 + 0.14 * k) * r, z = (-0.31 + 0.2 * k) * r; return [[Math.cos(a) * q, Math.sin(a) * q, z - 0.02 * r], [Math.cos(a + 0.5) * q, Math.sin(a + 0.5) * q, z - 0.02 * r]] }), () => '#ffffff', MATT, undefined, true))
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, b = a + 0.2, row = (q: number, tw: number): V3[] => [[Math.cos(a - tw) * q, Math.sin(a - tw) * q, -0.02 * r], [Math.cos(b - tw) * q, Math.sin(b - tw) * q, 0.1 * r]]; list.push(sheet([row(0.2 * r, 0.1), row(0.55 * r, 0.04), row(0.86 * r, 0)], () => '#5b6067', BARE, undefined, true)) }
  list.push(turned(0, 0, [[0.12 * r, 0.001], [0.12 * r, 0.88 * r]], '#141518', DARK, 18))
  return mergeGeometries(list)
}
/** A propeller about its own hub. */
function propeller(r: number, blades: number, tip: string): BufferGeometry {
  const list = [turned(0, 0, [[-0.2 * r, 0.003], [-0.15 * r, 0.06 * r], [-0.04 * r, 0.115 * r], [0.06 * r, 0.125 * r]], '#d5d9dc', PAINT, 14)]
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
    const row = (q: number, w: number, bow: number, tw: number): V3[] => [-0.5, 0, 0.5].map((k): V3 => { const u = k * w * r + bow * r, v = q * r; return [c * v - s * u * Math.cos(tw), s * v + c * u * Math.cos(tw), u * Math.sin(tw) + (k === 0 ? -0.012 * r : 0)] })
    const rows = [row(0.08, 0.07, 0, 1.1), row(0.28, 0.13, -0.01, 0.95), row(0.55, 0.16, 0, 0.7), row(0.82, 0.14, 0.03, 0.5), row(0.93, 0.11, 0.05, 0.45), row(1, 0.05, 0.075, 0.42)], paint = (k: number) => (k > 3 ? tip : '#25272a')
    list.push(sheet(rows, paint, DARK), sheet(rows, paint, DARK, undefined, true))
  }
  return mergeGeometries(list)
}

interface Built {
  /** Drawn with the airline's picture; with plain colours; and those that move, each about its own pivot */ painted: BufferGeometry[]; plain: BufferGeometry[]
  moving: { what: 'gear' | 'prop' | 'fan' | 'flap' | 'rotor' | 'tail'; at: V3; shape: BufferGeometry[]; /** Which way and how far it folds or turns */ turn?: V3; slide?: V3; r?: number }[]
}
const shift = (g: BufferGeometry, [x, y, z]: V3) => g.translate(-x, -y, -z)

function legs(kind: Kind, fine: boolean): Built['moving'] {
  const strut = (a: V3, b: V3, r: number) => rod(a, b, r, '#c6cace', BARE, fine ? 9 : 5), out: Built['moving'] = []
  if (kind === 'narrow') {
    out.push({ what: 'gear', at: [0, 1.75, -12.64], turn: [-1.75, 0, 0], shape: [strut([0, 1.9, -12.5], [0, 0.4, -12.64], 0.09), rod([0, 1.5, -13.6], [0, 0.95, -12.65], 0.05, '#9aa0a5'), tyre(-0.25, 0.38, -12.64, 0.38, 0.22, fine), tyre(0.25, 0.38, -12.64, 0.38, 0.22, fine), box([0.42, 1.45, -12.4], [0.04, 0.55, 1.2], '#eceeee'), box([-0.42, 1.45, -12.4], [0.04, 0.55, 1.2], '#eceeee'), box([0, 1.15, -12.78], [0.3, 0.2, 0.1], '#f2f2ec', [0, 0.2, 0.2])] })
    for (const s of [-1, 1]) out.push({ what: 'gear', at: [s * 3.8, 2.35, 0], turn: [0, 0, s * -1.45], shape: [strut([s * 3.8, 2.6, 0], [s * 3.8, 0.6, 0], 0.14), rod([s * 2.2, 2.3, -0.1], [s * 3.75, 1.25, 0], 0.07, '#9aa0a5'), rod([s * 3.34, 0.585, 0], [s * 4.26, 0.585, 0], 0.09, '#9aa0a5'), tyre(s * 3.36, 0.585, 0, 0.585, 0.42, fine), tyre(s * 4.24, 0.585, 0, 0.585, 0.42, fine), box([s * 4.55, 1.75, 0.05], [0.05, 1.35, 0.95], '#dfe2e4')] })
  } else if (kind === 'wide') {
    out.push({ what: 'gear', at: [0, 2.5, -22.2], turn: [-1.75, 0, 0], shape: [strut([0, 2.6, -22], [0, 0.55, -22.2], 0.13), rod([0, 2.3, -23.7], [0, 1.4, -22.25], 0.07, '#9aa0a5'), tyre(-0.34, 0.52, -22.2, 0.52, 0.36, fine), tyre(0.34, 0.52, -22.2, 0.52, 0.36, fine), box([0.6, 2.15, -21.8], [0.05, 0.8, 1.9], '#eceeee'), box([-0.6, 2.15, -21.8], [0.05, 0.8, 1.9], '#eceeee'), box([0, 1.7, -22.4], [0.45, 0.28, 0.12], '#f2f2ec', [0, 0.2, 0.2])] })
    for (const s of [-1, 1]) out.push({ what: 'gear', at: [s * 5.34, 3.1, 0], turn: [0, 0, s * -1.45], shape: [strut([s * 5.34, 3.4, 0], [s * 5.34, 0.75, 0], 0.21), rod([s * 3.2, 3.1, -0.1], [s * 5.3, 1.8, 0], 0.1, '#9aa0a5'), rod([s * 5.34, 0.7, -1], [s * 5.34, 0.7, 1], 0.14, '#8c9297'), ...[-0.99, 0.99].flatMap((z) => [rod([s * 4.64, 0.7, z], [s * 6.04, 0.7, z], 0.09, '#9aa0a5'), tyre(s * 4.64, 0.7, z, 0.7, 0.5, fine), tyre(s * 6.04, 0.7, z, 0.7, 0.5, fine)]), box([s * 6.45, 2.5, 0.1], [0.06, 1.7, 1.5], '#dfe2e4')] })
  } else if (kind === 'atr') {
    out.push({ what: 'gear', at: [0, 1.15, -10.77], turn: [-1.6, 0, 0], shape: [strut([0, 1.3, -10.65], [0, 0.32, -10.77], 0.07), tyre(-0.2, 0.32, -10.77, 0.32, 0.2, fine), tyre(0.2, 0.32, -10.77, 0.32, 0.2, fine), box([0, 0.85, -10.9], [0.24, 0.16, 0.08], '#f2f2ec', [0, 0.2, 0.2])] })
    for (const s of [-1, 1]) out.push({ what: 'gear', at: [s * 1.65, 0.95, 0], turn: [0, 0, s * -1.1], shape: [strut([s * 1.4, 1.1, 0], [s * 1.95, 0.45, 0], 0.09), tyre(s * 1.86, 0.43, 0, 0.43, 0.26, fine), tyre(s * 2.24, 0.43, 0, 0.43, 0.26, fine)] })
  } else if (kind === 'twin') {
    // Fixed legs on the Twin Otter: they are drawn with the rest.
    out.push({ what: 'gear', at: [0, 1, -4.53], shape: [strut([0, 1.2, -4.5], [0, 0.3, -4.53], 0.06), tyre(0, 0.36, -4.53, 0.36, 0.28, fine), ...[-1, 1].flatMap((s) => [rod([s * 0.65, 1.15, 0], [s * 1.82, 0.5, 0], 0.09, '#d8dcdf', PAINT), tyre(s * 1.85, 0.5, 0, 0.5, 0.34, fine)])] })
  }
  return out
}

/** Wings, tail, engines and the rest of each type. */
function build(kind: Exclude<Kind, 'heli'>, detail: number): Built {
  const f = FORMS[kind], fine = detail === 0, painted = hull(f, detail), plain: BufferGeometry[] = [], moving: Built['moving'] = []
  const two = (make: (s: 1 | -1) => BufferGeometry | BufferGeometry[]) => { for (const s of [-1, 1] as const) plain.push(...[make(s)].flat()) }
  /** Trailing-edge flaps as one piece, lying under the wing's rear edge. */
  const flaps = (span: [number, number, number, number, number][], thick: number) => {
    const list: BufferGeometry[] = [], first = span[0]
    for (const s of [-1, 1] as const) for (let i = 0; i < span.length - 1; i += 1) { const [x0, y0, z0, c0] = span[i], [x1, y1, z1, c1] = span[i + 1]; list.push(wing([{ at: [x0, y0, z0], chord: c0, thick }, { at: [x1, y1, z1], chord: c1, thick }], s, () => PANEL)) }
    const at: V3 = [0, first[1], first[2]]
    moving.push({ what: 'flap', at, turn: [-0.5, 0, 0], slide: [0, -0.1, first[4]], shape: list })
  }
  const jets = (x: number, y: number, z0: number, long: number, r: number, wingY: number, back: number) => {
    for (const s of [-1, 1]) {
      const e = jet(s * x, y, z0, long, r, detail)
      painted.push(...e.painted); plain.push(...e.plain)
      plain.push(sheet([[[s * x - 0.16, y + r * 0.7, z0 + long * 0.25], [s * x - 0.16, y + r * 1.08, z0 + long * 0.3], [s * x + 0.16, y + r * 1.08, z0 + long * 0.3], [s * x + 0.16, y + r * 0.7, z0 + long * 0.25]], [[s * x - 0.2, y + r * 0.5, z0 + long * 0.8], [s * x - 0.2, wingY, z0 + long * 0.72], [s * x + 0.2, wingY, z0 + long * 0.72], [s * x + 0.2, y + r * 0.5, z0 + long * 0.8]], [[s * x - 0.06, y + r * 0.75, back], [s * x - 0.06, wingY - 0.1, back], [s * x + 0.06, wingY - 0.1, back], [s * x + 0.06, y + r * 0.75, back]]], () => PALE))
      if (detail < 2) moving.push({ what: 'fan', at: [s * x, y, z0 + long * 0.17], r, shape: [fan(r)] })
    }
  }
  if (kind === 'narrow') {
    two((s) => wing([{ at: [1.2, 2.55, -5.4], chord: 6.5, thick: 0.15 }, { at: [6.4, 2.98, -2.9], chord: 3.9, thick: 0.12 }, { at: [16.2, 3.85, 2.2], chord: 1.75, thick: 0.11 }, ...(detail < 2 ? [{ at: [16.95, 4.0, 2.65] as V3, chord: 1.5, thick: 0.1, lean: 25 }, { at: [17.45, 4.5, 3.1] as V3, chord: 1.25, thick: 0.09, lean: 62 }] : []), { at: [17.9, 6.3, 4.3], chord: 0.55, thick: 0.08, lean: 78 }], s, PLAIN))
    two((s) => wing([{ at: [0.5, 5.0, 13.7], chord: 4.1, thick: 0.1 }, { at: [6.22, 5.6, 17.4], chord: 1.35, thick: 0.09 }], s, PLAIN))
    painted.push(...finned([{ at: [0, 5.55, 9.2], chord: 9.2, thick: 0.03 }, { at: [0, 6.3, 11.8], chord: 6.2, thick: 0.1 }, { at: [0, 11.76, 16.7], chord: 1.95, thick: 0.09 }]))
    // The fairing where the wings meet the body.
    plain.push(sheet([[-7, 0.02], [-5.4, 0.7], [-3, 1], [1.5, 1], [3.5, 0.75], [5.6, 0.02]].map(([z, k]) => range(-1, 1, 10).map((q): V3 => [q * 1.95 * (0.35 + 0.65 * k), 2.95 - Math.cos(q * 1.45) * 1.28 * k, z])), () => PALE, PAINT, undefined, true))
    flaps([[2.1, 2.5, -0.6, 1.5, 0.5], [6.4, 2.9, 0.1, 1.15, 0.5], [12.6, 3.45, 2.1, 0.9, 0.5]], 0.12)
    jets(5.75, 1.78, -7.2, 4.4, 1.2, 2.85, -1.2)
    if (detail < 2) two((s) => [3.4, 7.9, 11.4].map((x) => turned(s * x, 2.35 + x * 0.075, [[-1.9 + x * 0.22, 0.01], [-1 + x * 0.24, 0.19], [0.6 + x * 0.24, 0.2], [2.1 + x * 0.24, 0.02]], PALE, PAINT, 8, false, 1.25)))
  } else if (kind === 'wide') {
    two((s) => wing([{ at: [1.8, 3.35, -10.8], chord: 12.2, thick: 0.15 }, { at: [9.4, 4.05, -6.1], chord: 7.4, thick: 0.12 }, { at: [19, 5.15, 0.4], chord: 4.4, thick: 0.11 }, { at: [28.4, 6.35, 6.9], chord: 2.35, thick: 0.1 }, ...(detail < 2 ? [{ at: [29.2, 6.6, 7.6] as V3, chord: 1.9, thick: 0.09, lean: 30 }] : []), { at: [30.05, 8.0, 9.0], chord: 0.8, thick: 0.08, lean: 66 }], s, PLAIN))
    two((s) => wing([{ at: [0.7, 6.5, 20.4], chord: 5.9, thick: 0.1 }, { at: [9.7, 7.4, 26.6], chord: 2.1, thick: 0.09 }], s, PLAIN))
    painted.push(...finned([{ at: [0, 7.1, 13.6], chord: 13.6, thick: 0.03 }, { at: [0, 8.3, 17.6], chord: 9, thick: 0.1 }, { at: [0, 17.3, 25.5], chord: 3, thick: 0.09 }]))
    plain.push(sheet([[-13, 0.02], [-10.5, 0.7], [-6, 1], [3, 1], [6.5, 0.75], [10, 0.02]].map(([z, k]) => range(-1, 1, 12).map((q): V3 => [q * 2.85 * (0.35 + 0.65 * k), 4 - Math.cos(q * 1.45) * 2 * k, z])), () => PALE, PAINT, undefined, true))
    flaps([[2.9, 3.35, -0.6, 2.6, 0.9], [9.4, 3.95, 0.2, 2, 0.9], [19.5, 5.05, 3.7, 1.5, 0.9]], 0.12)
    jets(9.37, 2.3, -13.3, 6.6, 1.5, 3.95, -3.6)
    if (detail < 2) two((s) => [5, 12, 16, 20].map((x) => turned(s * x, 3.05 + x * 0.11, [[-3.2 + x * 0.36, 0.01], [-1.4 + x * 0.36, 0.3], [1.2 + x * 0.36, 0.32], [3.6 + x * 0.36, 0.02]], PALE, PAINT, 8, false, 1.25)))
  } else if (kind === 'atr') {
    two((s) => wing([{ at: [0, 3.85, -1.95], chord: 2.6, thick: 0.18 }, { at: [4.9, 3.88, -1.95], chord: 2.6, thick: 0.17 }, { at: [13.3, 4.2, -1.35], chord: 1.6, thick: 0.13 }, { at: [13.53, 4.24, -1.1], chord: 1.1, thick: 0.08 }], s, PLAIN))
    plain.push(sheet([[-3.6, 0.02], [-2.4, 0.75], [-1.2, 1], [0.7, 1], [2, 0.6], [3.6, 0.02]].map(([z, k]) => range(-1, 1, 8).map((q): V3 => [q * 1.05, 3.35 + Math.cos(q * 1.4) * 0.72 * k, z])), () => '#eef0f0'))
    painted.push(...finned([{ at: [0, 3.0, 5.6], chord: 8, thick: 0.03 }, { at: [0, 3.9, 8.6], chord: 5, thick: 0.1 }, { at: [0, 7.45, 12.05], chord: 2.25, thick: 0.1 }]))
    two((s) => wing([{ at: [0, 7.5, 12.0], chord: 1.95, thick: 0.11 }, { at: [3.65, 7.56, 12.5], chord: 1.15, thick: 0.1 }], s, PLAIN))
    flaps([[1.5, 3.75, 0.1, 0.65, 0.25], [4.9, 3.78, 0.1, 0.65, 0.25], [9.4, 3.92, 0, 0.55, 0.25]], 0.14)
    for (const s of [-1, 1]) {
      // The engines hang under the wing; the wheels fold into bulges on the body's sides.
      plain.push(sheet([[-4.55, 3.42, 0.3, 0.3], [-4.3, 3.4, 0.42, 0.48], [-3.6, 3.36, 0.5, 0.58], [-2, 3.4, 0.52, 0.6], [0.2, 3.52, 0.5, 0.52], [1.6, 3.7, 0.34, 0.3], [2.5, 3.8, 0.06, 0.06]].map(([z, y, w, h]) => range(0, 1, fine ? 18 : 9).map((k): V3 => [s * 4.05 + Math.sin(k * Math.PI * 2) * w, y + Math.cos(k * Math.PI * 2) * h, z])), () => '#f1f2f1'))
      plain.push(turned(s * 4.05, 2.98, [[-4.3, 0.02], [-4.32, 0.19], [-3.9, 0.22]], '#17181b', DARK, 10, false, 0.6), rod([s * 4.5, 3.35, -2.2], [s * 4.75, 3.25, -1.3], 0.13, '#4a453e'))
      plain.push(sheet([[-3.1, 0.02], [-2.2, 0.75], [-0.8, 1], [0.9, 1], [2.2, 0.7], [3.4, 0.02]].map(([z, k]) => range(0, 1, 10).map((q): V3 => [s * (1.05 + 0.85 * k * Math.sin(q * Math.PI)), 1.0 + Math.cos(q * Math.PI) * 0.62 * (0.3 + 0.7 * k), z])), () => '#e8eaea', PAINT, undefined, s < 0))
      moving.push({ what: 'prop', at: [s * 4.05, 3.42, -4.72], r: 1.965, shape: [propeller(1.965, 6, '#e9e9e4')] })
    }
  } else {
    two((s) => wing([{ at: [0, 2.98, -1.35], chord: 1.98, thick: 0.17 }, { at: [9.75, 3.42, -1.35], chord: 1.98, thick: 0.17 }, { at: [9.9, 3.46, -1], chord: 1.4, thick: 0.1 }], s, PLAIN))
    two((s) => wing([{ at: [0, 2.75, 7.1], chord: 1.55, thick: 0.12 }, { at: [3.15, 2.75, 7.25], chord: 1.35, thick: 0.12 }], s, PLAIN))
    painted.push(...finned([{ at: [0, 2.6, 5], chord: 4, thick: 0.04 }, { at: [0, 3.2, 6.4], chord: 2.6, thick: 0.12 }, { at: [0, 5.94, 7.6], chord: 1.3, thick: 0.11 }]))
    two((s) => rod([s * 0.75, 1.25, -0.4], [s * 4.1, 2.98, -0.5], 0.07, '#eceeee', PAINT, 7))
    flaps([[1, 2.92, 0.35, 0.5, 0.2], [9.6, 3.3, 0.35, 0.5, 0.2]], 0.16)
    for (const s of [-1, 1]) {
      plain.push(sheet([[-3.05, 2.92, 0.22, 0.24], [-2.8, 2.9, 0.33, 0.36], [-1.8, 2.92, 0.38, 0.42], [-0.6, 2.98, 0.36, 0.38], [0.7, 3.08, 0.12, 0.12]].map(([z, y, w, h]) => range(0, 1, fine ? 14 : 8).map((k): V3 => [s * 2.85 + Math.sin(k * Math.PI * 2) * w, y + Math.cos(k * Math.PI * 2) * h, z])), () => '#f3efe2'))
      plain.push(rod([s * 2.85 + 0.3, 2.75, -2.4], [s * 2.85 + 0.5, 2.65, -2.05], 0.09, '#4a453e'), rod([s * 2.85 - 0.3, 2.75, -2.4], [s * 2.85 - 0.5, 2.65, -2.05], 0.09, '#4a453e'))
      moving.push({ what: 'prop', at: [s * 2.85, 2.92, -3.15], r: 1.3, shape: [propeller(1.3, 3, '#e5b13a')] })
    }
  }
  if (fine) {
    // Aerials, the beacons' domes and the exhaust at the tail.
    const top = (z: number) => section(f, z).y + section(f, z).h, low = (z: number) => section(f, z).y - section(f, z).h, n = noseOf(f), long = tailOf(f) - n
    plain.push(box([0, top(n + long * 0.28) + 0.14, n + long * 0.28], [0.03, 0.34, 0.3], '#e8eaea'), box([0, top(n + long * 0.62) + 0.12, n + long * 0.62], [0.03, 0.3, 0.26], '#e8eaea'), box([0, low(n + long * 0.36) - 0.12, n + long * 0.36], [0.03, 0.3, 0.26], '#e8eaea'), turned(0, top(n + long * 0.46) + 0.02, [[n + long * 0.46 - 0.12, 0.01], [n + long * 0.46, 0.1], [n + long * 0.46 + 0.12, 0.01]], '#a01616', GLASS, 8))
    two((s) => rod([s * section(f, n + long * 0.055).w * 0.9, section(f, n + long * 0.055).y - 0.15, n + long * 0.055], [s * (section(f, n + long * 0.055).w + 0.12), section(f, n + long * 0.055).y - 0.15, n + long * 0.045], 0.02, '#8f959a'))
  }
  moving.push(...legs(kind, fine))
  return { painted, plain, moving }
}

/** The helicopter, all in plain colours. */
function chopper(l: Livery, detail: number): Built {
  const fine = detail === 0, n = fine ? 16 : 8, plain: BufferGeometry[] = []
  const pod: [number, number, number, number][] = [[-3.2, 1.15, 0.02, 0.02], [-3.05, 1.15, 0.35, 0.3], [-2.6, 1.22, 0.65, 0.55], [-1.9, 1.35, 0.85, 0.78], [-1, 1.42, 0.93, 0.9], [0.3, 1.42, 0.93, 0.9], [1.2, 1.5, 0.72, 0.72], [2, 1.72, 0.4, 0.42], [2.8, 1.86, 0.24, 0.25], [6.6, 2.1, 0.13, 0.14], [7.2, 2.12, 0.1, 0.1]]
  const zs = [...range(-3.2, -1, fine ? 12 : 5), ...range(-1, 2.8, fine ? 12 : 5).slice(1), ...range(2.8, 7.2, 3).slice(1)]
  plain.push(sheet(zs.map((z) => range(0, 1, n * 2).map((k): V3 => { const a = k * Math.PI * 2, w = Math.max(0.01, monotone(pod, z, 2)), h = Math.max(0.01, monotone(pod, z, 3)); return [Math.sin(a) * w, monotone(pod, z, 1) + Math.cos(a) * h, z] })), (i, j) => { const z = zs[i], up = Math.cos((j / (n * 2)) * Math.PI * 2); return z < -0.9 && z > -3 && up > -0.25 && up < 0.93 ? '#1a242d' : z > -0.8 && z < 0.5 && up > -0.05 && up < 0.6 ? '#1a242d' : up < -0.35 ? l.belly : l.body }, [0.3, 0.16, 0]))
  plain.push(sheet([[-1, 0.02], [-0.5, 0.7], [0.5, 1], [1.4, 0.8], [2.3, 0.1]].map(([z, k]) => range(-1, 1, 8).map((q): V3 => [q * 0.55, 2.1 + Math.cos(q * 1.4) * 0.55 * k, z])), () => l.body))
  plain.push(rod([0, 2.5, 0], [0, 3.12, 0], 0.07, '#6b7076'), rod([0.1, 2.35, 1.9], [0.12, 2.3, 2.5], 0.13, '#3d3a36'))
  for (const s of [-1, 1]) plain.push(rod([s * 1.05, 0.06, -2.2], [s * 1.05, 0.06, 1.3], 0.05, '#2d3034', DARK), rod([s * 1.05, 0.06, -2.2], [s * 1.05, 0.28, -2.65], 0.05, '#2d3034', DARK), rod([s * 0.45, 0.72, -1.3], [s * 1.05, 0.08, -1.3], 0.04, '#2d3034', DARK), rod([s * 0.45, 0.72, 0.5], [s * 1.05, 0.08, 0.5], 0.04, '#2d3034', DARK), wing([{ at: [0, 2.05, 5.2], chord: 0.55, thick: 0.1 }, { at: [1.1, 2.05, 5.2], chord: 0.5, thick: 0.1 }], s as 1, () => l.body))
  plain.push(wing([{ at: [0, 1.35, 7.0], chord: 0.4, thick: 0.1, lean: 90 }, { at: [0, 2.1, 6.4], chord: 0.8, thick: 0.1, lean: 90 }, { at: [0, 3.0, 7.2], chord: 0.45, thick: 0.1, lean: 90 }], 1, () => l.accent))
  const blade = (r: number, w: number, count: number) => Array.from({ length: count }, (_, i) => { const a = (i / count) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), at = (q: number, k: number, y: number): V3 => [c * q - s * k, y, s * q + c * k], rows = [[at(0.15, -w, 0), at(0.15, w, 0)], [at(r * 0.92, -w, -0.05), at(r * 0.92, w, -0.05)], [at(r, -w, -0.06), at(r, w, -0.06)]]; return [sheet(rows, (k) => (k === 2 ? '#e0b02c' : '#2a2c2f'), DARK), sheet(rows, (k) => (k === 2 ? '#e0b02c' : '#2a2c2f'), DARK, undefined, true)] }).flat()
  return { painted: [], plain, moving: [{ what: 'rotor', at: [0, 3.14, 0], r: 5.35, shape: blade(5.35, 0.17, 3) }, { what: 'tail', at: [-0.22, 2.15, 6.75], r: 0.93, shape: blade(0.93, 0.09, 2).map((g) => g.rotateZ(Math.PI / 2)) }] }
}

// ---------------------------------------------------------------- put together
export interface Aircraft {
  group: Group; kind: Kind; livery: string
  /** Show it in full (0), plainly (1), far off (2) or not at all (3) */ detail(level: number): void
  /** Turn, fold and light its parts; `door` 0..1 opens the door on the left */ set(pose: Pose, dt: number, dark: number, door: boolean): void
}
const shapes = new Map<string, { full: BufferGeometry[]; moving: Built['moving']; mid: BufferGeometry[]; far: BufferGeometry }>()
const skins = new Map<string, MeshStandardMaterial>(), lights = new Map<Kind, CanvasTexture>()
const merge = (list: BufferGeometry[]) => { const g = mergeGeometries(list); g.computeBoundingSphere(); for (const o of list) o.dispose(); return g }
const farLook = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 })
/** A spinning propeller seen as a grey haze, thicker toward its tip */
let haze: MeshBasicMaterial | null = null
let hazeShape: BufferGeometry | null = null
function blur(): Mesh {
  haze ??= new MeshBasicMaterial({ color: '#6f747a', transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide })
  hazeShape ??= (() => { const g = turned(0, 0, [[0, 0.16], [0, 1]], '#ffffff', MATT, 28); return g })()
  const m = new Mesh(hazeShape, haze)
  m.renderOrder = 1
  return m
}
function shapeOf(kind: Kind, livery: string) {
  const key = kind === 'heli' ? `heli${livery}` : kind
  let s = shapes.get(key)
  if (s) return s
  const make = (d: number) => (kind === 'heli' ? chopper(LIVERIES[livery], d) : build(kind, d)), full = make(0), mid = make(1), far = make(2)
  const whole = (b: Built) => b.moving.filter((m) => m.what === 'gear').flatMap((m) => m.shape)
  s = {
    full: [...(full.painted.length ? [merge(full.painted)] : []), merge(full.plain)],
    moving: full.moving.map((m) => ({ ...m, shape: [merge(m.what === 'gear' || m.what === 'flap' ? m.shape.map((g) => shift(g, m.at)) : m.shape)] })),
    mid: [...(mid.painted.length ? [merge(mid.painted)] : []), merge([...mid.plain, ...whole(mid)])],
    far: merge([...far.painted, ...far.plain, ...far.moving.filter((m) => m.what === 'rotor').flatMap((m) => m.shape.map((g) => g.translate(...m.at)))]),
  }
  shapes.set(key, s)
  return s
}
/** Far off, the body, fin and engines are plain colours: one shape and one draw for each. */
function farOf(kind: Kind, livery: string): BufferGeometry {
  const g = shapeOf(kind, livery).far
  if (kind === 'heli') return g
  const key = `far ${kind} ${livery}`, had = farShapes.get(key)
  if (had) return had
  const out = g.clone(), l = LIVERIES[livery], uv = out.getAttribute('uv'), col = out.getAttribute('color')
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i)
    if (!u && !v) continue
    const t = v * HIGH, k = (t % SIDE) / SIDE, aft = t < SIDE ? u : 1 - u
    colour.set(t >= LOW ? (u * WIDE < 905 ? l.fin : l.engine) : l.style !== 'dip' && aft > 0.86 ? l.fin : k > 0.75 ? l.belly : l.body)
    col.setXYZ(i, colour.r, colour.g, colour.b)
  }
  farShapes.set(key, out)
  return out
}
const farShapes = new Map<string, BufferGeometry>()
function skinOf(kind: Exclude<Kind, 'heli'>, livery: string, sharp: number): MeshStandardMaterial {
  const key = `${kind} ${livery} ${sharp}`
  let m = skins.get(key)
  if (!m) {
    if (!lights.has(kind)) lights.set(kind, lit(kind))
    skins.set(key, (m = new MeshStandardMaterial({ map: skin(kind, LIVERIES[livery], sharp), roughness: 0.46, metalness: 0, envMapIntensity: 0.7, emissiveMap: lights.get(kind)!, emissive: '#ffffff', emissiveIntensity: 0 })))
  }
  return m
}

/** Makes one aircraft. Shapes and pictures are shared between those of a kind, so never dispose of them. */
export function makeAircraft(kind: Kind, livery: string, sharp = 1): Aircraft {
  const group = new Group(), full = new Group(), mid = new Group(), s = shapeOf(kind, livery), paint: Material = kind === 'heli' ? plainLook : skinOf(kind, livery, sharp)
  const add = (to: Object3D, g: BufferGeometry, m: Material, shadow = true) => { const mesh = new Mesh(g, m); mesh.castShadow = shadow; mesh.receiveShadow = shadow; mesh.userData.shared = true; to.add(mesh); return mesh }
  const dress = (to: Group, list: BufferGeometry[]) => list.forEach((g, i) => add(to, g, list.length > 1 && i === 0 ? paint : plainLook))
  dress(full, s.full); dress(mid, s.mid)
  const parts = s.moving.map((m) => {
    const pivot = new Group()
    pivot.position.set(...m.at)
    add(pivot, m.shape[0], plainLook, m.what !== 'fan')
    full.add(pivot)
    return { ...m, pivot, angle: 0 }
  })
  const discs = parts.filter((p) => p.what === 'prop' || p.what === 'rotor').flatMap((p) => [full, mid].map((to) => {
    const d = blur()
    d.position.set(...p.at); d.scale.setScalar(p.r!)
    if (p.what === 'rotor') d.rotation.x = Math.PI / 2
    to.add(d)
    return { d, p, full: to === full }
  }))
  // The open door: a dark way in, and the leaf swung out beside it.
  const door = kind === 'heli' ? null : openDoor(kind)
  if (door) full.add(door)
  const far = new Mesh(farOf(kind, livery), farLook)
  far.userData.shared = true
  group.add(full, mid, far)
  let level = -1
  return {
    group, kind, livery,
    detail(n) { if (n === level) return; level = n; full.visible = n === 0; mid.visible = n === 1; far.visible = n === 2; group.visible = n < 3 },
    set(pose, dt, dark, open) {
      if (paint instanceof MeshStandardMaterial && paint !== plainLook) paint.emissiveIntensity = dark * 0.9
      if (level > 1) return
      for (const { d, p } of discs) { d.visible = pose.spin > 0.45; (d.material as MeshBasicMaterial).opacity = p.what === 'rotor' ? 0.13 : 0.2 }
      if (level) return
      if (door) door.visible = open
      for (const p of parts) {
        if (p.what === 'gear') { p.pivot.visible = pose.gear > 0.02; if (p.turn) p.pivot.rotation.set(p.turn[0] * (1 - pose.gear), 0, p.turn[2] * (1 - pose.gear)); if (p.at[0] === 0 && p.turn) p.pivot.rotation.y = pose.gear > 0.98 ? -pose.steer : 0 }
        else if (p.what === 'flap') { p.pivot.rotation.x = p.turn![0] * pose.flaps * -1; p.pivot.position.set(p.at[0], p.at[1] + p.slide![1] * pose.flaps, p.at[2] + p.slide![2] * pose.flaps) }
        else {
          // Real propellers turn about 20 times a second at work; slower here near the eye's limit, so they do not seem to stand still.
          p.angle += dt * pose.spin * (p.what === 'fan' ? 34 : p.what === 'rotor' ? 27 : 38) * (0.55 + 0.45 * pose.power)
          if (p.what === 'rotor') p.pivot.rotation.y = p.angle
          else if (p.what === 'tail') p.pivot.rotation.x = p.angle * 2
          else p.pivot.rotation.z = p.angle * (p.at[0] > 0 ? 1 : 1)
          if (p.what !== 'fan') p.pivot.visible = pose.spin < 0.85
        }
      }
    },
  }
}
/** Where people go in and out: the door on the left side, its sill, and the way out from it. */
export function doorOf(kind: Kind): { z: number; sill: number; x: number; own: boolean } {
  if (kind === 'heli') return { z: -0.9, sill: 0.6, x: 0.95, own: true }
  const [z, sill, , h] = FORMS[kind].doors.find((d) => d[4] !== 1 && d[3] > 1.3)!
  return { z: kind === 'atr' ? 8 : kind === 'twin' ? 2.2 : z, sill: kind === 'atr' ? 1.5 : kind === 'twin' ? 1.15 : sill, x: Math.abs(onSkin(FORMS[kind], kind === 'atr' ? 8 : kind === 'twin' ? 2.2 : z, 0.5, 1)[0]) + (h ? 0 : 0), own: kind === 'atr' || kind === 'twin' }
}
function openDoor(kind: Exclude<Kind, 'heli'>): Group {
  const f = FORMS[kind], d = doorOf(kind), g = new Group(), w = kind === 'atr' ? 0.72 : kind === 'twin' ? 0.8 : kind === 'wide' ? 1.07 : 0.82, h = kind === 'twin' ? 1.3 : kind === 'atr' ? 1.72 : 1.85
  const at = (z: number, y: number, out: number): V3 => { const t = round01(f, z, y), p = onSkin(f, z, t, -1); return [p[0] - out, p[1], p[2]] }
  const rows = range(0, 1, 6).map((k) => [at(d.z - w / 2, d.sill + h * (1 - k), 0.012), at(d.z + w / 2, d.sill + h * (1 - k), 0.012)])
  const list = [sheet(rows, (i) => (i < 2 ? '#c9b78f' : '#3c362c'), [0, 0.8, 0.25], undefined, true), sheet(rows, (i) => (i < 2 ? '#c9b78f' : '#3c362c'), [0, 0.8, 0.25])]
  if (d.own) {
    // It lets down as its own steps, to the ground.
    const x = -d.x, foot = x - d.sill * 0.85, n = kind === 'atr' ? 6 : 4
    for (const z of [d.z - w / 2, d.z + w / 2]) list.push(rod([x, d.sill, z], [foot, 0.08, z], 0.035, '#c6cace'), rod([x, d.sill + 0.8, z], [foot + 0.05, 0.75, z], 0.018, '#8f959a'), rod([foot + 0.05, 0.75, z], [foot, 0.08, z], 0.018, '#8f959a'))
    for (let i = 0; i < n; i++) { const k = (i + 0.6) / n; list.push(box([x + (foot - x) * k, d.sill * (1 - k) + 0.02, d.z], [0.24, 0.035, w], '#6f757b')) }
  } else list.push(...[0].map(() => { const leaf = rows.map((r) => r.map(([px, py, pz]): V3 => [px - 0.42, py, pz - w - 0.12])); return mergeGeometries([sheet(leaf, () => '#e9ebeb'), sheet(leaf, () => '#cfd3d6', PAINT, undefined, true)]) }))
  const mesh = new Mesh(merge(list), plainLook)
  mesh.userData.shared = true
  g.add(mesh)
  g.visible = false
  return g
}

/** Its lamps: where, colour, how they shine. `way` is the way a beam points (0 all round, 1 ahead, 2 astern, 3 left, 4 right). */
export interface Lamp { at: V3; colour: string; what: 'nav' | 'beacon' | 'strobe' | 'landing' | 'taxi' | 'logo'; way: number; size: number }
export const LAMPS: Record<Kind, Lamp[]> = (() => {
  const set = (span: V3, tail: V3, top: V3, low: V3, land: V3[], nose: V3): Lamp[] => [
    { at: [-span[0], span[1], span[2]], colour: '#ff2a1e', what: 'nav', way: 0, size: 0.5 }, { at: [span[0], span[1], span[2]], colour: '#23ff6a', what: 'nav', way: 0, size: 0.5 }, { at: tail, colour: '#ffffff', what: 'nav', way: 2, size: 0.4 },
    { at: top, colour: '#ff1a10', what: 'beacon', way: 0, size: 0.8 }, { at: low, colour: '#ff1a10', what: 'beacon', way: 0, size: 0.8 },
    { at: [-span[0], span[1], span[2] + 0.3], colour: '#ffffff', what: 'strobe', way: 0, size: 1.5 }, { at: [span[0], span[1], span[2] + 0.3], colour: '#ffffff', what: 'strobe', way: 0, size: 1.5 },
    ...land.map((at): Lamp => ({ at, colour: '#fff4d8', what: 'landing', way: 1, size: 2.2 })), { at: nose, colour: '#fff4d8', what: 'taxi', way: 1, size: 1.1 },
  ]
  return {
    narrow: set([17.3, 4.4, 3.3], [0, 5.3, 20], [0, 6, 0], [0, 1.6, -1], [[-2.4, 2.75, -5.2], [2.4, 2.75, -5.2]], [0, 1.15, -12.9]),
    wide: set([29.6, 7, 8.2], [0, 7.3, 30], [0, 8, 0], [0, 1.95, -1], [[-3.4, 3.7, -10], [3.4, 3.7, -10]], [0, 1.7, -22.6]),
    atr: set([13.5, 4.25, -0.9], [0, 3.6, 14.7], [0, 7.75, 12.6], [0, 0.85, 0], [[-1.9, 1.1, -2.6], [1.9, 1.1, -2.6]], [0, 0.85, -11]),
    twin: set([9.9, 3.5, -0.8], [0, 2.5, 9.3], [0, 6, 8], [0, 1, 0], [[-8.6, 3.35, -1.4], [8.6, 3.35, -1.4]], [0, 1.1, -5.2]),
    heli: set([1.05, 0.3, -0.5], [0, 2.2, 7.3], [0, 3, 6.9], [0, 0.5, 0], [[0, 0.65, -2.4]], [0, 0.65, -2.6]),
  }
})()
