// What kind of house stands on an outline, and its shape: floors that jut out, step back or are cut
// into, balconies, stair room, tanks and roof. Plain numbers, worked out once per house, so the
// detailed house close by (facade.ts) and the plain one far off (far.ts) have the same outline.
import type { Network } from '../../shared/network'
import type { House } from './build'
import type { Surface } from './kit'
import { guessFloors, wallLook } from './tones'

export type Outline = [number, number][]
export type Kind = 'family' | 'modern' | 'mixed' | 'apartment' | 'old' | 'building' | 'premium'
export interface Finish { surface: Surface; paint: string }
/** One floor (or the stair room): its own outline, anticlockwise from above, z being south. */
export interface Level { p: Outline; y0: number; y1: number; role: 'floor' | 'stair' | 'frame' }
export type Rail = 'iron' | 'steel' | 'glass' | 'baluster' | 'solid'
export interface Balcony { floor: number; u0: number; u1: number; depth: number }
export interface Sheet { q: [number, number, number][]; surface: 'tin' | 'tiles'; paint: string }
/** How the front is dressed: plainly; with columns, gables and louvred shutters, as the old shopping streets are; or in glass. */
export type Dress = 'plain' | 'classic' | 'glass'
export interface Dwelling {
  kind: Kind; seed: number; dress: Dress
  front: Finish; side: Finish; trim: string; metal: string; window: string; rail: Rail
  /** Outward direction of the front, and how far its wall is from the edge of the road */
  nx: number; nz: number; gap: number; cls: number; busy: boolean
  levels: Level[]; balconies: Balcony[]; sheets: Sheet[]
  tanks: { x: number; y: number; z: number; colour: string }[]
  columns: { x: number; z: number; y0: number; y1: number }[]
  garage: boolean; height: number
}

export const hash = (a: number, b: number, c = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s) }
export const pick = <T,>(list: readonly T[], r: number) => list[Math.floor(r * list.length) % list.length]
export const inside = (x: number, z: number, p: Outline) => {
  let odd = false
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length]
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd
  }
  return odd
}
export const signedArea = (p: Outline) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2

// ---------------------------------------------------------------- neighbourhoods
type Mix = Record<Kind, number>
/** Shares wanted across the valley, set by the user as a look and not a survey. */
const USUAL: Mix = { family: 45, modern: 20, mixed: 10, apartment: 10, old: 6, building: 4, premium: 5 }
/** Newer, better-off districts; districts still being built up; and busy ones full of shops. */
const SMART: Mix = { family: 26, modern: 36, mixed: 6, apartment: 14, old: 3, building: 3, premium: 12 }
const GROWING: Mix = { family: 50, modern: 16, mixed: 8, apartment: 5, old: 8, building: 10, premium: 3 }
/** Middles in game metres from the valley's middle: from the map's place names, or their usual coordinates. */
const QUARTERS: [number, number, number, 'smart' | 'growing' | 'busy'][] = [
  [-5812, 3740, 900, 'smart'], [-3350, -3825, 600, 'smart'], [-2809, -5140, 700, 'smart'], [-4360, -3483, 450, 'smart'],
  [-5089, 1941, 450, 'smart'], [-5757, 604, 500, 'smart'], [-4591, 513, 400, 'smart'], [-296, -7400, 900, 'smart'], [-5716, 2864, 500, 'smart'],
  [-128, -5140, 900, 'growing'], [1183, -3814, 800, 'growing'], [-3400, -7300, 700, 'growing'], [-2041, 2562, 800, 'growing'],
  [-8684, -2400, 800, 'growing'], [594, 795, 700, 'growing'], [4500, 1500, 700, 'growing'], [7000, 1500, 600, 'growing'],
  [-5155, -2947, 520, 'busy'], [-5350, -1800, 420, 'busy'], [-2267, -166, 450, 'busy'], [-1577, 1271, 400, 'busy'], [-1808, -3004, 350, 'busy'],
  [-4418, -5847, 450, 'busy'], [-8417, -620, 350, 'busy'], [-6445, -938, 400, 'busy'], [-3937, 3590, 350, 'busy'], [-3203, 2598, 300, 'busy'],
  [-296, -3482, 400, 'busy'], [-6596, -4526, 350, 'busy'], [5717, 2985, 300, 'busy'],
]
/** Coordinates here are from the middle of the valley. */
export const quarterAt = (x: number, z: number) => QUARTERS.find(([qx, qz, r]) => Math.hypot(x - qx, z - qz) < r)?.[3]

// ---------------------------------------------------------------- shapes
/** A four-sided plot measured from its front: u from the left as seen from the street, v back from it. */
interface Plot { w: number; d: number; at(u: number, v: number): [number, number] }

function plotOf(p: Outline, front: number): Plot | null {
  if (p.length !== 4) return null
  // Square enough at every corner for rooms to be laid out in it.
  for (let i = 0; i < 4; i++) {
    const a = p[(i + 3) % 4], b = p[i], c = p[(i + 1) % 4]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1])
    if (((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (l || 1) < 0.8) return null
  }
  const right = p[front], left = p[(front + 1) % 4], backLeft = p[(front + 2) % 4], backRight = p[(front + 3) % 4]
  const w = Math.hypot(right[0] - left[0], right[1] - left[1])
  const d = (Math.hypot(backLeft[0] - left[0], backLeft[1] - left[1]) + Math.hypot(backRight[0] - right[0], backRight[1] - right[1])) / 2
  return {
    w, d,
    at(u, v) {
      const s = u / w, t = v / d
      return [0, 1].map((k) => (left[k] * (1 - s) + right[k] * s) * (1 - t) + (backLeft[k] * (1 - s) + backRight[k] * s) * t) as [number, number]
    },
  }
}
/** Corners given as seen from the street, turned the way every outline runs. */
const shape = (plot: Plot, corners: [number, number][]): Outline => {
  const p = corners.map(([u, v]) => plot.at(u, v))
  return signedArea(p) < 0 ? p.reverse() : p
}

/** The part of an outline farther than `d` behind the line of the front, or null if it falls to pieces. */
function cut(p: Outline, x: number, z: number, nx: number, nz: number, d: number): Outline | null {
  const deep = (q: [number, number]) => -(q[0] - x) * nx - (q[1] - z) * nz - d
  const out: Outline = []
  let crossings = 0
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], da = deep(a), db = deep(b)
    if (da >= 0) out.push(a)
    if (da >= 0 !== db >= 0) { crossings++; const f = da / (da - db); out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]) }
  })
  return crossings === 2 && out.length > 2 && Math.abs(signedArea(out)) > 14 ? out : null
}

/** Four slopes over deep eaves, meeting in a ridge along the longer way. `pitch` is the rise for each metre of the shorter side. */
function slopesOf(plot: Plot, e: number, y: number, pitch: number): Sheet['q'][] {
  const { w: W, d: D } = plot, rise = Math.min(W, D) * pitch, long = W > D
  const ridge = long ? [[D / 2, D / 2], [W - D / 2, D / 2]] : [[W / 2, W / 2], [W / 2, D - W / 2]]
  const c = ([[-e, -e], [W + e, -e], [W + e, D + e], [-e, D + e]] as const).map(([u, v]) => { const [x, z] = plot.at(u, v); return [x, y, z] as [number, number, number] })
  const [k, m] = ridge.map(([u, v]) => { const [x, z] = plot.at(u, v); return [x, y + rise, z] as [number, number, number] })
  return long ? [[c[0], c[1], m, k], [c[1], c[2], m, m], [c[2], c[3], k, m], [c[3], c[0], k, k]] : [[c[0], c[1], k, k], [c[1], c[2], m, k], [c[2], c[3], m, m], [c[3], c[0], k, m]]
}
/** The roof of an old-town house, or null for one too broad or odd: those are built round a court. */
export function oldRoof(outline: Outline, y: number) {
  const p = signedArea(outline) < 0 ? [...outline].reverse() : outline, plot = plotOf(p, 0)
  return plot && Math.min(plot.w, plot.d) < 12 ? slopesOf(plot, 0.65, y, 0.3) : null
}

// ---------------------------------------------------------------- the house
const ACCENTS = ['#f1ede2', '#8d4a36', '#5f6f7a', '#7a5a42', '#d8d2c4', '#6d8a7a']
const MODERN = ['#f4f2ec', '#efece4', '#dcdad4', '#f1e9da']
const METAL = ['#2a2a2c', '#5b3328', '#3e5a62', '#dcdcd8']
const ALUMINIUM = ['#2b2a29', '#4a3526', '#b9bcbd', '#e9e8e4']
const TANK = ['#17181b', '#17181b', '#17181b', '#1f5a96', '#c9ccce']
export const TIN = ['#4f7fb0', '#4f7fb0', '#8a4a36', '#9aa3a6', '#4c7f68']

export interface Site { net: Network; houses: House[]; /** Middle of the valley */ x: number; z: number }

/** Worked out once and kept with the house: near and far must agree. */
export function dwelling(h: House, site: Site): Dwelling {
  return (h.plan ??= design(h, site))
}

function design(h: House, { net, houses, x: midX, z: midZ }: Site): Dwelling {
  const p = signedArea(h.p) < 0 ? [...h.p].reverse() : h.p
  const seed = Math.abs(Math.round(h.p[0][0] * 7 + h.p[0][1] * 13))
  const r = (k: number) => hash(seed, k, 5)
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length
  const area = signedArea(p)

  // It faces the nearest road, whichever wall that is.
  let front = 0, best = Infinity, gap = 99, cls = 0
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 2.6) return
    const near = net.nearest((a[0] + b[0]) / 2 + ((b[1] - a[1]) / l) * 1.2, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / l) * 1.2, 1)
    const d = near ? near.dist : 90 - l
    if (d < best) { best = d; front = i; gap = near ? near.dist + 1.2 - near.half : 99; cls = near ? net.chains[near.chain].cls ?? 0 : 0 }
  })
  const a = p[front], b = p[(front + 1) % p.length], w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const nx = (b[1] - a[1]) / w, nz = -(b[0] - a[0]) / w

  const quarter = quarterAt(cx - midX, cz - midZ), busy = quarter === 'busy'
  const mix = quarter === 'smart' ? SMART : quarter === 'growing' ? GROWING : USUAL
  const n = Math.min(14, Math.round(h.levels) || guessFloors(h.p[0][0], h.p[0][1], false))
  // Shops where people pass: most fronts on a main road or in a busy district, few up a lane.
  const trade = gap < 5 && w > 3 ? (cls >= 2 ? 0.7 : busy ? 0.55 : cls === 1 ? 0.1 : 0.05) : 0
  let kind: Kind = 'family'
  if (n >= 4 && area > 95 && r(1) < 0.75) kind = 'apartment'
  else if (r(2) < trade) kind = 'mixed'
  else {
    const others = (['family', 'modern', 'old', 'building', 'premium'] as const).filter((k) => (k === 'modern' || k === 'premium' ? area > 48 && n > 1 : k === 'building' ? n > 1 : true))
    let left = r(3) * others.reduce((s, k) => s + mix[k], 0)
    for (const k of others) if ((left -= mix[k]) < 0) { kind = k; break }
  }

  // ---- how the front is dressed ----
  // Columns and gables in the old middle of Kathmandu and Patan, thinning outward; glass on the main roads.
  const oldCity = Math.min(Math.hypot(cx - midX + 5350, cz - midZ + 1650) / 1100, Math.hypot(cx - midX + 4450, cz - midZ - 2650) / 800)
  let dress: Dress = 'plain'
  if (gap < 7 && n > 1 && w > 3.4 && kind !== 'building' && kind !== 'modern') {
    const main = cls >= 2 || busy
    if (n >= 4 && w > 6 && cls >= 2 && (kind === 'mixed' || kind === 'apartment') && r(50) < 0.16) dress = 'glass'
    else if (r(51) < (oldCity < 1 ? (main ? 0.62 : 0.36) : main ? (kind === 'mixed' ? 0.26 : 0.14) : 0.05)) dress = 'classic'
  }

  // ---- colours ----
  const look = wallLook(cx, cz)
  let face: Finish = look, side: Finish = face, trim = pick(ACCENTS, r(5))
  // The front is painted and the sides left as bare brick or cement: seen all over the city.
  const bare: Finish = r(6) < 0.62 ? { surface: 'brick', paint: '#e6d2c6' } : { surface: 'concrete', paint: '#b9b5aa' }
  if (kind === 'modern' || kind === 'premium') { face = side = look.surface === 'brick' && r(7) < 0.4 ? look : { surface: 'plaster', paint: pick(MODERN, r(8)) }; trim = kind === 'modern' ? pick(['#3f4144', '#4a4c4f', '#6b4a33', '#8f8c86'], r(5)) : trim }
  else if (kind === 'building') face = side = { surface: 'brick', paint: '#e2cdbf' }
  else if (look.surface !== 'plaster') side = r(9) < 0.6 ? { surface: 'brick', paint: '#d9c4b6' } : face
  else if (r(9) < 0.52) side = bare

  if (dress === 'classic') { face = { surface: 'plaster', paint: pick(['#ece4d2', '#e6dcc4', '#efeae0', '#e2d2b4', '#dcd6c8', '#e8cfae'], r(52)) }; trim = '#efe9dc'; if (side.surface === 'plaster') side = r(53) < 0.5 ? { surface: 'brick', paint: '#e6d2c6' } : face }
  if (dress === 'glass') { face = { surface: 'concrete', paint: '#8d9092' }; trim = '#c4c7c8' }

  // ---- floors ----
  const levels: Level[] = [], balconies: Balcony[] = [], sheets: Sheet[] = [], tanks: Dwelling['tanks'] = [], columns: Dwelling['columns'] = []
  const storey = 2.82 + r(10) * 0.22, first = kind === 'mixed' ? 3.35 : 3.05
  const base = (f: number) => (f ? first + (f - 1) * storey : 0)
  const plot = plotOf(p, front)
  const near = houses.filter((o) => o !== h && Math.abs(o.p[0][0] - cx) < 45 && Math.abs(o.p[0][1] - cz) < 45)
  const free = (x: number, z: number) => !near.some((o) => inside(x, z, o.p))
  /** May something stand out from the front by this much, over neither a neighbour nor the middle of the road? */
  const room = (out: number) => {
    if (!plot || gap + 0.4 < out && cls >= 2) return false
    for (const s of [0.02, 0.5, 0.98]) {
      const [x, z] = plot.at(plot.w * s, -out - 0.25)
      if (!free(x, z) || (net.nearest(x, z, 1)?.dist ?? 99) < 1.7) return false
    }
    return true
  }
  /** The top floor of a house still being built is only posts. */
  const posts = kind === 'building' ? 1 : 0
  let top: Outline = p
  if (plot && plot.w > 4 && plot.d > 4 && n > 1) {
    const { w: W, d: D } = plot, wide = kind === 'modern' ? 0.9 : 0.6 + r(11) * 0.4
    const flat = dress !== 'plain', jut = !flat && r(12) < (kind === 'apartment' ? 0.35 : 0.72) && room(wide) ? wide : 0
    // Which part of the front stands out: all of it, or a bay to one side.
    const bay = jut && W > 6.5 && r(13) < 0.5 ? (r(14) < 0.5 ? [0, W * (0.45 + r(15) * 0.12)] : [W * (0.43 + r(15) * 0.12), W]) : [0, W]
    const upper: [number, number][] = !jut ? [[0, 0], [W, 0]] : bay[0] === 0 && bay[1] === W ? [[0, -jut], [W, -jut]]
      : bay[0] === 0 ? [[0, -jut], [bay[1], -jut], [bay[1], 0], [W, 0]] : [[0, 0], [bay[0], 0], [bay[0], -jut], [W, -jut]]
    const middle = jut ? shape(plot, [...upper, [W, D], [0, D]]) : p
    // A balcony let into one corner, on a front that does not stand out in part.
    const inset = Math.min(1.5, D * 0.2), from = r(16) < 0.5 ? 0 : W * 0.52
    const cutIn = !flat && kind !== 'building' && bay[1] - bay[0] === W && W > 6 && r(17) < (kind === 'modern' ? 0.55 : 0.3)
    const line = -jut
    const notched = cutIn && shape(plot, from === 0
      ? [[0, line + inset], [W * 0.48, line + inset], [W * 0.48, line], [W, line], [W, D], [0, D]]
      : [[0, line], [from, line], [from, line + inset], [W, line + inset], [W, D], [0, D]])
    // Cars or shops under the upper floors, on posts.
    const under = !flat && (kind === 'apartment' || (kind === 'modern' && gap > 3)) && W > 7 && D > 7 && r(18) < 0.6
    const deep = Math.min(4.8, D * 0.45), port = kind === 'apartment' ? W : W * 0.5
    levels.push({ p: under ? shape(plot, port === W ? [[0, deep], [W, deep], [W, D], [0, D]] : [[0, deep], [port, deep], [port, 0], [W, 0], [W, D], [0, D]]) : p, y0: 0, y1: first, role: 'floor' })
    if (under) for (let u = 0.25, k = Math.max(1, Math.round(port / 3.6)), i = 0; i <= k; i++) {
      const [x, z] = plot.at(u + ((port - 0.5) * i) / k, 0.25)
      columns.push({ x, z, y0: 0, y1: first })
    }
    // The top: whole, or drawn back to leave a terrace in front or to one side, once or twice.
    const crown = kind === 'building' || (flat && r(54) < 0.6) ? 0 : r(19)
    const stepped = n >= 3 ? 1 + (n >= 4 && crown > 0.8 ? 1 : 0) : 0
    const s1 = D * (0.3 + r(20) * 0.16), s2 = Math.min(D * 0.62, s1 + 2.4)
    const back = (s: number): [number, number][] => [[0, s], [W, s], [W, D], [0, D]]
    const beside = (s: number): [number, number][] => (r(21) < 0.5 ? [[0, 0], [W - s, 0], [W - s, D], [0, D]] : [[s, 0], [W, 0], [W, D], [s, D]])
    const corner = (s: number): [number, number][] => (r(21) < 0.5 ? [[0, 0], [W * 0.5, 0], [W * 0.5, s], [W, s], [W, D], [0, D]] : [[0, s], [W * 0.5, s], [W * 0.5, 0], [W, 0], [W, D], [0, D]])
    const drawn = crown < 0.1 ? null : crown < 0.48 ? back(s1) : crown < 0.7 ? beside(W * (0.34 + r(22) * 0.14)) : crown < 0.8 ? corner(s1) : back(s1)
    for (let f = 1; f < n; f++) {
      const last = n - f
      let shaped = notched && (kind === 'apartment' || f < 4) ? notched : middle
      if (drawn && last <= stepped) shaped = shape(plot, stepped === 2 && last === 1 ? back(s2) : drawn)
      levels.push({ p: shaped, y0: base(f), y1: base(f + 1), role: posts && last === 1 ? 'frame' : 'floor' })
      top = shaped
      // Balconies stand on the front of floors that reach it, and there is one wherever the front is cut in.
      const reaches = !(drawn && last <= stepped)
      if (!reaches || flat || kind === 'building') continue
      if (notched && shaped === notched) balconies.push({ floor: f, u0: from === 0 ? 0 : from, u1: from === 0 ? W * 0.48 : W, depth: 0 })
      else if (bay[1] - bay[0] < W) balconies.push({ floor: f, u0: bay[0] === 0 ? bay[1] : 0, u1: bay[0] === 0 ? W : bay[0], depth: jut + 0.1 })
      else if (r(23) < 0.85 && (room(jut + 1) || room(jut + 0.6))) {
        const reach = room(jut + 1) ? 0.95 + r(27) * 0.3 : 0.55
        const most = r(24) < 0.4, half = Math.max(2.6, W * (0.42 + r(25) * 0.15))
        const u0 = most ? 0.15 : r(26) < 0.5 ? 0.15 : W - half - 0.15
        // Flats have a pair, left and right.
        if (kind === 'apartment' && W > 9) balconies.push({ floor: f, u0: 0.4, u1: W * 0.4, depth: reach }, { floor: f, u0: W * 0.6, u1: W - 0.4, depth: reach })
        else balconies.push({ floor: f, u0, u1: most ? W - 0.15 : u0 + half, depth: reach })
      }
    }
  } else {
    // Odd-shaped plots keep their outline; the top floor still draws back where it can.
    const back = n >= 3 && r(19) > 0.3 && kind !== 'building' ? cut(p, a[0], a[1], nx, nz, 2.6 + r(20) * 1.6) : null
    for (let f = 0; f < n; f++) {
      top = back && f === n - 1 ? back : p
      levels.push({ p: top, y0: base(f), y1: base(f + 1), role: posts && n > 1 && f === n - 1 ? 'frame' : 'floor' })
      if (f && top === p && dress === 'plain' && kind !== 'building' && w > 3.5 && r(23) < 0.6 && f < 6) balconies.push({ floor: f, u0: 0.15, u1: r(24) < 0.4 ? w - 0.15 : Math.max(2.6, w * 0.5), depth: 0.95 })
    }
  }
  const height = base(n)
  if (posts) for (const [i, q] of p.entries()) {
    const c = p[(i + 1) % p.length], l = Math.hypot(c[0] - q[0], c[1] - q[1]), k = Math.max(1, Math.round(l / 3.6))
    for (let s = 0; s < k; s++) {
      const f = (s + 0.03) / k
      const x = q[0] + (c[0] - q[0]) * f, z = q[1] + (c[1] - q[1]) * f
      columns.push({ x: x + (cx - x) * 0.03, z: z + (cz - z) * 0.03, y0: base(n - 1), y1: height + (r(28 + s) < 0.5 ? 0 : 0.9) })
    }
  }

  // ---- roof ----
  const over = plotOf(top, 0)
  const lean = (at: Plot, u0: number, u1: number, v0: number, v1: number, low: number, high: number): Sheet['q'] =>
    ([[u0, v0, low], [u1, v0, low], [u1, v1, high], [u0, v1, high]] as const).map(([u, v, y]) => { const [x, z] = at.at(u, v); return [x, y, z] })
  const hip = over && n > 1 && over.w > 4 && over.d > 4 && r(30) < (kind === 'premium' ? 0.6 : kind === 'family' ? 0.05 : 0)
  if (hip) {
    const paint = pick(['#8a4a38', '#7a4336', '#5f6a70'], r(31))
    for (const q of slopesOf(over, 0.55, height + 0.05, 0.24)) sheets.push({ q, surface: 'tiles', paint })
  } else if (n === 1 && over && r(30) < 0.7) {
    // Single rooms and workshops lie under a sheet of tin.
    sheets.push({ q: lean(over, -0.3, over.w + 0.3, -0.35, over.d + 0.3, height + 0.12, height + 0.12 + Math.min(1.2, over.d * 0.14)), surface: 'tin', paint: pick(TIN, r(31)) })
  } else if (kind !== 'building') {
    // The stair comes out through a small room with the water tank on it.
    const plan = over ?? null
    const sw = 2.5, sd = 3.1
    let head: Outline | null = null
    if (plan && plan.w > sw + 1.4 && plan.d > sd + 1) {
      const u = r(32) < 0.5 ? 0.15 : plan.w - sw - 0.15, v = r(33) < 0.6 ? plan.d - sd - 0.15 : 0.2 + (plan.d - sd) * 0.4
      head = shape(plan, [[u, v], [u + sw, v], [u + sw, v + sd], [u, v + sd]])
    } else if (!plan && area > 60) {
      const q: Outline = [[-1.2, -1.5], [1.2, -1.5], [1.2, 1.5], [-1.2, 1.5]].map(([u, v]) => [cx + nz * u - nx * v, cz - nx * u - nz * v])
      if (q.every(([x, z]) => inside(x, z, top))) head = signedArea(q) < 0 ? q.reverse() : q
    }
    const roomy = n > 1 && r(34) < 0.82
    const colour = pick(TANK, r(35)), pair = kind === 'apartment' || r(36) < 0.35
    if (head && roomy) {
      levels.push({ p: head, y0: height, y1: height + 2.35, role: 'stair' })
      const hx = head.reduce((s, q) => s + q[0] / 4, 0), hz = head.reduce((s, q) => s + q[1] / 4, 0)
      tanks.push({ x: hx + nz * (pair ? 0.62 : 0), y: height + 2.5, z: hz - nx * (pair ? 0.62 : 0), colour })
      if (pair) tanks.push({ x: hx - nz * 0.62, y: height + 2.5, z: hz + nx * 0.62, colour })
    } else if (inside(cx, cz, top) && r(37) < 0.8) tanks.push({ x: cx, y: height, z: cz, colour })
    // Part of the terrace is often under tin, for a kitchen or the washing.
    if (plan && n > 1 && r(38) < (kind === 'modern' || kind === 'premium' ? 0.05 : 0.2) && plan.w > 5) {
      const u = r(32) < 0.5 ? plan.w - 2.9 : 0.2
      sheets.push({ q: lean(plan, u - 0.2, u + 2.8, plan.d * 0.35, plan.d - 0.2, height + 2.05, height + 2.5), surface: 'tin', paint: pick(TIN, r(39)) })
    }
  }

  const rail: Rail = kind === 'modern' ? pick(['glass', 'steel', 'solid'], r(40)) : kind === 'premium' ? pick(['baluster', 'glass', 'steel'], r(40)) : kind === 'apartment' ? pick(['iron', 'solid', 'steel'], r(40)) : kind === 'old' ? 'iron' : pick(['baluster', 'iron', 'iron', 'baluster', 'solid', 'steel'], r(40))
  return {
    kind, seed, dress, front: face, side, trim, rail,
    metal: kind === 'old' ? '#6b3d2a' : pick(METAL, r(41)), window: dress === 'classic' ? pick(['#2c6a45', '#2c6a45', '#6a3626', '#245a3c', '#4c5f6a'], r(55)) : dress === 'glass' ? '#c9cccd' : kind === 'modern' ? '#242526' : kind === 'old' ? pick(['#4a3526', '#5d6a70', '#77736b'], r(42)) : pick(ALUMINIUM, r(42)),
    nx, nz, gap, cls, busy, levels, balconies, sheets, tanks, columns,
    garage: kind !== 'mixed' && kind !== 'apartment' && gap > 2 && w > 6.4 && r(43) < 0.5,
    height,
  }
}
