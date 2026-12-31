// The valley's bus parks: Gongabu with its terminal and roofed platforms, Sundhara's row of micro-buses,
// Lagankhel, the Bhaktapur park at Bagbazar and the rest. Yards, the terminal and platform roofs are from
// OpenStreetMap; bays, counters, sheds and boards are set out by scripts/make-busparks.py and are
// estimates after press photographs (CREDITS.md). Everything is plain data; places.ts puts it up.
import { ShapeUtils, Vector2 } from 'three'
import { outside } from '../../shared/pads'
import type { Valley } from '../../shared/valley'
import data from './busparks.json'
import { platePlace, type Plate } from './cladding'
import { markGround } from './decals'
import { SCALE, type Part, type Surface } from './kit'
import { tint, type RGBA, type V } from './pen'
import { makeFrame, type Frame, type Made } from './places'
import { plate } from './stores'

type P2 = [number, number]
export interface Park {
  id: string; np: string; en: string; at: number[]; r: number; ring: number[][]; /** A row along a road, with no yard of its own */ strip: boolean
  halls: number[][][]; roofs: number[][][]; greens: number[][][]
  /** x, z, turn (inward), width */ gate: number[] | null
  /** x, z, turn, length */ counters: number[][]; sheds: number[][]
  /** x, z, turn, micro-bus or not, look */ bays: number[][]; /** Painted but nobody in them: x, z, turn, micro-bus or not */ empty: number[][]
  /** x, z, size */ trees: number[][]
  lamps: number[][]
}
export const PARKS = data as Park[]
/** Where people wait and trade in a park: beside Gongabu's platforms, anywhere in a small one. */
export const WAITING = PARKS.filter((p) => p.r > 24).map((p) => ({
  id: `park-${p.id}`, at: (p.id === 'gongabu' ? [-5622, -4822] : p.at) as [number, number], ring: (p.id === 'gongabu' ? [[-5690, -4880], [-5545, -4880], [-5545, -4775], [-5690, -4775]] : p.ring) as [number, number][],
  sellers: p.id === 'gongabu' ? 7 : p.r > 45 ? 4 : 2, talkers: p.id === 'gongabu' ? 7 : p.r > 45 ? 4 : 2, shrines: 0, flags: 0, blocked: (x: number, z: number) => taken(p, x, z, 0.5),
}))
/** Half the width and length of a bus and of a micro-bus */
export const HALF: P2[] = [[1.25, 4.25], [0.98, 2.75]]
/** How thick the paving lies: just under the tarmac, so that the yard's lanes show. */
const PAVED = -0.03

const rect = (x: number, z: number, turn: number, w: number, l: number): P2[] => { const c = Math.cos(turn), s = Math.sin(turn); return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [x + a * w * c + b * l * s, z - a * w * s + b * l * c]) }
/** Metres outside a turned rectangle; negative inside. */
const off = (x: number, z: number, q: number[], w: number, l: number) => { const c = Math.cos(q[2]), s = Math.sin(q[2]), dx = x - q[0], dz = z - q[1]; return Math.max(Math.abs(dx * c - dz * s) - w, Math.abs(dx * s + dz * c) - l) }

/** Ground a bus park takes, in metres from the valley's middle. `houses`: only where an ordinary house has to go. */
export function parkOn(x: number, z: number, margin = 0, houses = false) {
  for (const p of PARKS) {
    if (Math.hypot(x - p.at[0], z - p.at[1]) > p.r + 8) continue
    if (houses) { if ([...p.halls, ...p.roofs].some((h) => outside(h as P2[], x, z) < margin)) return true }
    else if (p.strip ? taken(p, x, z, 0.8 + margin) : outside(p.ring as P2[], x, z) < margin) return true
  }
  return false
}
/** A vehicle, counter, shed, building or lamp stands here. */
export function taken(p: Park, x: number, z: number, margin = 0) {
  return p.bays.some((b) => off(x, z, b, HALF[b[3]][0], HALF[b[3]][1]) < margin) || p.counters.some((b) => off(x, z, b, b[3] / 2 + 0.3, 1.9) < margin) || p.sheds.some((b) => off(x, z, b, b[3] / 2 + 0.3, 1.5) < margin)
    || [...p.lamps, ...p.trees].some((b) => Math.hypot(b[0] - x, b[1] - z) < 0.4 + margin) || [...p.halls, ...p.roofs, ...p.greens].some((h) => outside(h as P2[], x, z) < margin)
}

/** The small things of a busy yard, in the order they lie round it: kind, x, z, turn, a number to vary it by.
 *  They keep to the ends and fronts of counters and sheds and the heads of bays, where nobody drives. */
export type Clutter = ['luggage' | 'bin' | 'tyres' | 'times' | 'drums' | 'stop', number, number, number, number]
export function clutter(p: Park, free: (x: number, z: number) => boolean = () => true): Clutter[] {
  const out: Clutter[] = []
  const add = (kind: Clutter[0], q: number[], u: number, v: number, n: number, r: number) => {
    const c = Math.cos(q[2]), s = Math.sin(q[2]), x = q[0] + u * c - v * s, z = q[1] - u * s - v * c
    if (![[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => free(x + a, z + b))) return
    if (p.bays.some((b) => off(x, z, b, HALF[b[3]][0], HALF[b[3]][1]) < r) || out.some((o) => o[0] !== 'stop' && Math.hypot(o[1] - x, o[2] - z) < 1.3) || [...p.lamps, ...p.trees].some((b) => Math.hypot(b[0] - x, b[1] - z) < r + 0.4)) return
    out.push([kind, x, z, q[2], n])
  }
  p.counters.forEach((q, n) => { const e = q[3] / 2; add('times', q, e + 1.7, 0.4, n, 1.2); add('luggage', q, -e - 1.1, 0.2, n * 3, 0.7); add('bin', q, -e - 0.7, -1.2, n, 0.35); add('luggage', q, e * 0.4, 2.1, n * 5 + 1, 0.6) })
  p.sheds.forEach((q, n) => { const e = q[3] / 2; add('luggage', q, e * 0.45, 0.55, n * 7 + 2, 0); add('luggage', q, -e * 0.5, 0.6, n * 3 + 1, 0); add('bin', q, e + 0.6, 0.5, n + 1, 0.35); add(n % 2 ? 'tyres' : 'drums', q, -e - 1.0, -0.4, n, 0.7) })
  if (!p.strip) p.bays.forEach((q, n) => { const l = HALF[q[3]][1]; out.push(['stop', q[0] + Math.sin(q[2]) * (l + 0.32), q[1] + Math.cos(q[2]) * (l + 0.32), q[2], n + 1]) })
  return out.filter((o) => o[0] !== 'stop' || free(o[1], o[2]))
}
const BAGS = ['#a83232', '#2a5a9a', '#3a3d42', '#2f7a4c', '#c9862e', '#6a4a8a', '#8a5a3a', '#d8d2c2']
const vary = (a: number, b: number) => { const s = Math.sin(a * 91.7 + b * 47.3) * 43758.5; return s - Math.floor(s) }

const GREY = tint('#8f98a6', 1), KERB = tint('#d8d4c8', 1.1), WALL = tint('#e9e2cf', 1.2), PLINTH = tint('#b0aaa0'), BLUE = tint('#3f78b8', 1.15), GREEN = tint('#4d8a5c', 1.1), RUST = tint('#a9552f'), WHITE = tint('#f2f0ea', 1.15), DARK: RGBA = [0.03, 0.03, 0.034, 1]

/** The part of a polygon on one side of an upright line. */
function cut(p: P2[], axis: 0 | 1, at: number, keep: 1 | -1): P2[] {
  const out: P2[] = []
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], u = (a[axis] - at) * keep, v = (b[axis] - at) * keep
    if (u >= 0) out.push(a)
    if (u * v < 0) { const t = u / (u - v); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) }
  })
  return out
}

export function drawPark(p: Park, ground: (x: number, z: number) => number, valley: Valley, clear: (x: number, z: number) => boolean = () => true): Made {
  const main = makeFrame(ground, valley.x + p.at[0], valley.z + p.at[1], 0, 0), { pen } = main, { built } = pen
  pen.level = null
  const X = valley.x, Z = valley.z
  /** A plan laid over the ground in pieces small enough to follow it. */
  const drape = (surface: Surface, ring: P2[], y: number, color: RGBA, hard: boolean, size = 5) => {
    const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]), k = SCALE[surface], tile = (built.tile.surfaces[surface] ??= { pos: [], uv: [], col: [] })
    for (let i = Math.floor(Math.min(...xs) / size); i * size < Math.max(...xs); i++) {
      const strip = cut(cut(ring, 0, i * size, 1), 0, (i + 1) * size, -1)
      if (strip.length < 3) continue
      for (let j = Math.floor(Math.min(...zs) / size); j * size < Math.max(...zs); j++) {
        const cell = cut(cut(strip, 1, j * size, 1), 1, (j + 1) * size, -1)
        if (cell.length < 3) continue
        for (const t of ShapeUtils.triangulateShape(cell.map((q) => new Vector2(q[0], q[1])), [])) {
          const [a, b, c] = t.map((n) => cell[n]), area = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])
          if (Math.abs(area) < 1e-4) continue
          for (const [x, z] of area > 0 ? [a, b, c] : [a, c, b]) {
            const wx = X + x, wz = Z + z, h = ground(wx, wz) + y
            tile.pos.push(wx, h, wz); tile.uv.push(wx / k, wz / k); tile.col.push(...color)
            if (hard) built.solid.push(wx, h, wz)
          }
        }
      }
    }
  }
  /** Something built level: drawn in a frame of its own, `v` running out of its front. */
  const stand = (x: number, z: number, turn: number, level: number, draw: (f: Frame) => void) => {
    const f = makeFrame(ground, X + x, Z + z, Math.PI - turn, level)
    draw(f)
    const from = f.pen.built
    for (const s of Object.keys(from.tile.surfaces) as Surface[]) { const a = (built.tile.surfaces[s] ??= { pos: [], uv: [], col: [] }), b = from.tile.surfaces[s]!; for (const n of ['pos', 'uv', 'col'] as const) for (const q of b[n]) a[n].push(q) }
    for (const s of Object.keys(from.tile.parts) as Part[]) (built.tile.parts[s] ??= []).push(...from.tile.parts[s]!)
    for (const q of from.solid) built.solid.push(q)
  }
  const low = (q: P2[]) => q.map(([x, z]) => ground(X + x, Z + z)), top = (q: P2[]) => Math.max(...low(q))

  if (!p.strip) drape('concrete', p.ring as P2[], PAVED, GREY, true)
  for (const g of p.greens) drape('lawn', g as P2[], 0.05, tint('#ffffff'), false, 4)

  const parked: [number, number, number, number, number?][] = []
  for (const [x, z, turn, micro, look] of p.bays) {
    const [w, l] = HALF[micro]
    if (p.strip) drape('concrete', rect(x, z, turn, w + 0.5, l + 0.9), PAVED, GREY, true)
    parked.push([X + x, Z + z, turn, micro ? look % 4 : look, micro ? 3 : 2])
  }
  // Painted lines either side of every bay.
  if (!p.strip) for (const [x, z, turn, micro] of [...p.bays, ...p.empty]) {
    const [w, l] = HALF[micro]
    for (const s of [-1, 1]) { const c = Math.cos(turn), q = Math.sin(turn); drape('concrete', rect(x + s * (w + 0.28) * c, z - s * (w + 0.28) * q, turn, 0.06, l), PAVED + 0.012, WHITE, false, 9) }
  }

  // Wear and use: oil under every engine, cracks and patches over the yard.
  p.bays.forEach(([x, z, turn, micro], n) => {
    if (p.strip || vary(n, 1) < 0.35) return
    const l = HALF[micro][1] * (vary(n, 2) - 0.5), a = X + x + Math.sin(turn) * l, b = Z + z + Math.cos(turn) * l, w = 1.2 + vary(n, 3) * 1.4
    markGround(pen, 'oil', a, b, vary(n, 4) * 6, w, w * 1.3, ground(a, b) + PAVED + 0.03, 0.85)
  })
  for (const [kind, x, z, turn, n] of clutter(p, clear)) stand(x, z, turn, kind === 'stop' ? ground(X + x, Z + z) + PAVED : ground(X + x, Z + z) + (p.sheds.some((q) => off(x, z, q, q[3] / 2, 1.2) < 0) ? 0.14 : 0), (f) => {
    if (kind === 'stop') {
      // A kerb for the wheels, and the bay's number painted before it.
      for (const s of [-1, 1]) f.block('concrete', s * 0.62 - 0.36, s * 0.62 + 0.36, -0.08, 0.08, 0, 0.13, n % 2 ? tint('#e8c53a') : KERB)
      const text = String(n), [a, b, c, d] = platePlace('digits'), w = 0.34
      ;[...text].forEach((t, k) => { const u = (text.length / 2 - k) * w, i = Number(t), l = a + ((c - a) * (i + 0.12)) / 10, r = a + ((c - a) * (i + 0.88)) / 10; pen.quad('plate', [f.V3(u, 0.03, -0.85), f.V3(u - w, 0.03, -0.85), f.V3(u - w, 0.03, -0.35), f.V3(u, 0.03, -0.35)], [[l, b], [r, b], [r, d], [l, d]], Array(4).fill([1, 1, 1, 1])) })
    } else if (kind === 'luggage') for (let i = 0; i < 5 + (n % 4); i++) {
      // Cases, sacks and boxes for the roof racks.
      const u = (vary(n, i) - 0.5) * 1.1, v = (vary(i, n + 3) - 0.5) * 0.7, up = i > 3 ? 0.36 : 0, tone = BAGS[Math.floor(vary(n + 1, i * 3) * BAGS.length)]
      if (i % 3 === 2) f.put('sack', u, up, v, 0.8, 0.8, 0.8, i % 2 ? '#d9cfb4' : '#e6e2d6'); else { f.put('goods', u, up + 0.18, v, 0.52, 0.36, 0.3, tone); f.put('goods', u, up + 0.38, v, 0.16, 0.04, 0.03, '#26282b') }
    }
    else if (kind === 'bin') for (const [s, tone] of [[-0.3, '#2f8a4c'], [0.3, '#2a62b0']] as const) { f.put('drum', s, 0, 0, 0.44, 0.78, 0.44, tone); f.put('drum', s, 0.78, 0, 0.48, 0.07, 0.48, '#26282b') }
    else if (kind === 'tyres') for (const [u, v, h] of [[-0.45, 0, 4], [0.5, 0.15, 3], [0.05, -0.75, 2]]) for (let i = 0; i < h; i++) { f.put('drum', u + (vary(i, n) - 0.5) * 0.08, i * 0.25, v, 0.92, 0.23, 0.92, '#1d1f21'); if (i === h - 1) f.put('drum', u, i * 0.25 + 0.232, v, 0.5, 0.006, 0.5, '#55595c') }
    else if (kind === 'drums') for (let i = 0; i < 4; i++) { const u = (i % 2) * 0.72 - 0.36, v = (i >> 1) * 0.72 - 0.36; f.put('drum', u, 0, v, 0.6, 0.88, 0.6, ['#2f5f9a', '#a83a2a', '#3a5a44', '#2f5f9a'][(i + n) % 4]); f.put('drum', u, 0.88, v, 0.52, 0.02, 0.52, '#6b6f72') }
    else {
      // The timetable on two posts.
      for (const s of [-1, 1]) f.block('concrete', s * 1.14 - 0.05, s * 1.14 + 0.05, -0.05, 0.05, -0.4, 2.45, tint('#5d7f9c'))
      f.block('concrete', -1.2, 1.2, -0.03, 0.03, 0.88, 2.42, tint('#3d5a78'))
      ;(['times', 'line-0', 'line-1', 'line-2', 'line-3'] as const).forEach((id, i) => { plate(f, id, 0, 2.25 - i * 0.295, 0.04, 2.3, 0.29); plate(f, id, 0, 2.25 - i * 0.295, -0.04, 2.3, 0.29, true) })
    }
  })

  /** A sheet roof on a slope, from the back (v0, y0) to the front (v1, y1), seen from above and below. */
  const sheet = (f: Frame, u0: number, u1: number, v0: number, y0: number, v1: number, y1: number, color: RGBA) => {
    f.face('tin', [f.V3(u0, y1, v1), f.V3(u1, y1, v1), f.V3(u1, y0, v0), f.V3(u0, y0, v0)], color)
    f.block('concrete', u0, u1, v1 - 0.05, v1, y1 - 0.14, y1 + 0.01, tint('#8a8d90'))
  }
  p.counters.forEach(([x, z, turn, long], n) => {
    const q = rect(x, z, turn, long / 2 + 0.3, 1.7), level = top(q)
    stand(x, z, turn, level, (f) => {
      const h = long / 2, back = -1.6, front = 0.7, posts = Math.round(long / 2.2)
      f.block('concrete', -h - 0.2, h + 0.2, -1.7, 1.6, -1.2, 0.12, PLINTH, true)
      f.block('plaster', -h, h, back, back + 0.16, 0.12, 2.9, WALL, true)
      for (const s of [-1, 1]) f.block('plaster', s * h - (s > 0 ? 0.16 : 0), s * h + (s > 0 ? 0 : 0.16), back, front, 0.12, 2.9, WALL, true)
      f.block('plaster', -h, h, front - 0.14, front, 0.12, 1.05, tint(n % 2 ? '#6fa8a0' : '#7ea2c4', 1.1), true)
      f.block('concrete', -h, h, front - 0.4, front + 0.16, 1.05, 1.12, KERB, true)
      f.block('plaster', -h, h, front - 0.14, front, 2.25, 2.9, WALL, true)
      f.face('dark', [f.V3(-h, 1.1, front - 0.3), f.V3(h, 1.1, front - 0.3), f.V3(h, 2.3, front - 0.3), f.V3(-h, 2.3, front - 0.3)], DARK, true)
      for (let i = 0; i <= posts; i++) f.block('plaster', -h + (i * (long - 0.2)) / posts, -h + 0.2 + (i * (long - 0.2)) / posts, front - 0.15, front + 0.02, 1.1, 2.3, WALL)
      // Bars across every window, with a gap at the sill for tickets.
      for (let i = 0; i < Math.round(long / 0.16); i++) f.put('box', -h + 0.1 + i * 0.16, 1.82, front - 0.06, 0.018, 0.92, 0.018, '#3c4347')
      for (const y of [1.36, 1.82, 2.24]) f.put('box', 0, y, front - 0.06, long - 0.2, 0.025, 0.025, '#3c4347')
      sheet(f, -h - 0.35, h + 0.35, back - 0.3, 3.35, 1.75, 2.85, [BLUE, GREEN, RUST][n % 3])
      const wide = Math.min(long * 0.46, 4.4)
      plate(f, 'ticket', -long * 0.25, 2.6, front + 0.04, wide, wide / 8)
      plate(f, p.id === 'gongabu' ? (n % 2 ? 'west' : 'east') : p.id as Plate, long * 0.25, 2.6, front + 0.04, wide, wide / 8)
      for (const s of [-1, 1]) f.put('box', s * h * 0.5, 2.9, front + 0.5, 0.9, 0.05, 0.12, '#f4f2e8')
    })
  })
  p.sheds.forEach(([x, z, turn, long], n) => {
    const level = top(rect(x, z, turn, long / 2, 1.3))
    stand(x, z, turn, level, (f) => {
      const h = long / 2, bays = Math.max(2, Math.round(long / 3))
      f.block('concrete', -h, h, -1.25, 1.15, -1.2, 0.14, PLINTH, true)
      for (let i = 0; i <= bays; i++) for (const v of [-1.05, 0.95]) f.block('concrete', -h + 0.1 + (i * (long - 0.32)) / bays, -h + 0.22 + (i * (long - 0.32)) / bays, v - 0.06, v + 0.06, 0.14, v < 0 ? 3.0 : 2.72, tint('#5d7f9c'), true)
      f.block('plaster', -h + 0.1, h - 0.1, -1.12, -1.02, 0.14, 1.0, tint('#c9d3d6', 1.1), true)
      // Concrete benches along the back.
      for (let i = 0; i < bays; i++) { const u = -h + ((i + 0.5) * long) / bays; f.block('concrete', u - 1.05, u + 1.05, -0.92, -0.48, 0.48, 0.58, KERB, true); for (const s of [-0.8, 0.8]) f.block('concrete', u + s - 0.08, u + s + 0.08, -0.88, -0.52, 0.14, 0.48, PLINTH) }
      sheet(f, -h - 0.3, h + 0.3, -1.45, 3.15, 1.5, 2.72, n % 2 ? GREEN : BLUE)
      plate(f, 'waiting', 0, 2.46, 1.03, Math.min(4, long * 0.6), Math.min(4, long * 0.6) / 8)
    })
  })
  // Gongabu's roofed platforms, as long as the map draws them.
  for (const ring of p.roofs as P2[][]) {
    const n = ring.reduce((best, a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l > best.l ? { l, turn: Math.atan2(b[1] - a[1], b[0] - a[0]) } : best }, { l: 0, turn: 0 })
    const c = Math.cos(n.turn), s = Math.sin(n.turn), us = ring.map(([x, z]) => x * c + z * s), vs = ring.map(([x, z]) => z * c - x * s), u = (Math.min(...us) + Math.max(...us)) / 2, v = (Math.min(...vs) + Math.max(...vs)) / 2
    const h = (Math.max(...us) - Math.min(...us)) / 2, w = Math.max(1.4, (Math.max(...vs) - Math.min(...vs)) / 2), mid: P2 = [u * c - v * s, u * s + v * c]
    // In lengths, each level, so that a long roof steps down with the ground.
    const parts = Math.max(1, Math.round(h / 8)), each = (h * 2) / parts
    for (let k = 0; k < parts; k++) {
      const m = -h + (k + 0.5) * each, x = mid[0] + m * c, z = mid[1] + m * s
      const level = ground(X + x, Z + z)
      stand(x, z, Math.PI - n.turn, level, (f) => {
        const e = each / 2
        f.block('concrete', -e, e, -w + 0.4, w - 0.4, -1, 0.16, PLINTH, true)
        for (const a of [-e + 0.2, 0]) for (const b of [-w + 0.8, w - 0.8]) f.block('concrete', a - 0.11, a + 0.11, b - 0.11, b + 0.11, 0.16, 3.5, KERB, true)
        for (const side of [-1, 1]) { const q: V[] = [f.V3(-e, 3.4, side * (w + 0.25)), f.V3(e, 3.4, side * (w + 0.25)), f.V3(e, 3.95, 0), f.V3(-e, 3.95, 0)]; f.face('tin', (side > 0 ? q : [q[1], q[0], q[3], q[2]]) as [V, V, V, V], BLUE); f.block('concrete', -e, e, side * (w + 0.25) - 0.03, side * (w + 0.25) + 0.03, 3.26, 3.41, tint('#e8e6de')) }
        for (const a of [-e * 0.5, e * 0.5]) { f.block('concrete', a - 1.3, a + 1.3, -0.32, 0.32, 0.5, 0.6, KERB, true); for (const b of [-1, 1]) f.block('concrete', a + b - 0.1, a + b + 0.1, -0.26, 0.26, 0.16, 0.5, PLINTH) }
        for (const side of [false, true]) plate(f, k % 2 ? 'west' : 'east', 0, 3.02, side ? -w + 0.68 : w - 0.68, 3.6, 0.45, side)
      })
    }
  }
  // The terminal: two floors of concrete with a deep canopy round it and counters behind the arcade.
  p.halls.forEach((raw, n) => {
    const area = raw.reduce((s, a, i) => { const b = raw[(i + 1) % raw.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0), ring = (area > 0 ? raw : [...raw].reverse()) as P2[]
    const level = ring.reduce((s, q) => s + ground(X + q[0], Z + q[1]) / ring.length, 0), foot = Math.min(...low(ring)) - level - 0.5, high = n ? 4.4 : 8.2
    pen.level = level
    const world = ring.map(([x, z]) => [X + x, Z + z] as P2)
    pen.lid('concrete', world, high - 0.5, tint('#a5a199'))
    let bay = 0
    world.forEach((a, i) => {
      const b = world[(i + 1) % world.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (l < 0.3) return
      const nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, w = pen.wall(a, b, nx, nz), many = Math.max(1, Math.round(l / 4.4)), step = l / many
      w.face('concrete', 0, l, foot, 0.5, 0.02, PLINTH)
      w.face('plaster', 0, l, 0.5, high, 0, WALL)
      w.slab('concrete', 0, l, high - 0.15, high + 0.12, 0.14, KERB)
      w.slab('concrete', 0, l, 3.5, 3.72, step > 2.4 ? 2.3 : 0.4, KERB)
      const q = [w.at(0, foot), w.at(l, foot), w.at(l, high), w.at(0, high)]
      for (const k of [0, 1, 2, 0, 2, 3]) built.solid.push(q[k][0], q[k][1] + level, q[k][2])
      for (let k = 0; k < many; k++, bay++) {
        const m = (k + 0.5) * step, half = Math.min(1.7, step / 2 - 0.35)
        if (half < 0.4) continue
        if (bay % 5 === 2) { w.face('dark', m - half, m + half, 0.05, 2.9, 0.03, DARK); for (let g = 0; g < 9; g++) w.put('box', m - half + ((g + 0.5) * half * 2) / 9, 1.9, 0.06, 0.03, 1.8, 0.03, '#3c4347') }
        else w.face('tin', m - half, m + half, 0.05, 2.9, 0.03, tint(['#7d97a8', '#8a9a7c', '#a9a59a', '#7d97a8'][bay % 4]))
        if (step > 2.4) { w.put('box', k * step + 0.15, 1.75, 2.0, 0.24, 3.5, 0.24, '#cfcabd') }
        if (!n) { w.face('glazing', m - half, m + half, 4.7, 6.5, 0.03, tint('#8fa3ae')); w.slab('concrete', m - half - 0.1, m + half + 0.1, 4.55, 4.7, 0.14, KERB); w.slab('concrete', m - half - 0.1, m + half + 0.1, 6.5, 6.62, 0.3, KERB) }
      }
    })
    // Its name along the longest wall, high up, and over the canopy on the side of the platforms.
    const walls = world.map((a, i) => [a, world[(i + 1) % world.length]] as const).sort((a, b) => Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) - Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]))
    pen.level = null
    for (const [a, b] of walls.slice(0, n ? 1 : 2)) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), wide = Math.min(l * 0.7, n ? 9 : 15), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l
      stand((a[0] + b[0]) / 2 - X, (a[1] + b[1]) / 2 - Z, Math.atan2(-nx, -nz), level, (f) => { f.block('concrete', -wide / 2 - 0.1, wide / 2 + 0.1, 0, 0.12, high + 0.1, high + 0.2 + wide / 8, tint('#5b6167')); plate(f, 'gongabu', 0, high + 0.15 + wide / 16, 0.15, wide, wide / 8) })
    }
  })
  if (p.gate) {
    const [x, z, turn, wide] = p.gate, posts = [-1, 1].map((s) => [x + (s * Math.cos(turn) * wide) / 2, z - (s * Math.sin(turn) * wide) / 2] as P2), level = top(posts)
    // Its front looks out to the road.
    stand(x, z, turn + Math.PI, level, (f) => {
      for (const s of [-1, 1]) { f.block('concrete', (s * wide) / 2 - 0.2, (s * wide) / 2 + 0.2, -0.2, 0.2, -0.8, 0.5, tint('#d9a83c'), true); f.block('concrete', (s * wide) / 2 - 0.13, (s * wide) / 2 + 0.13, -0.13, 0.13, 0.5, 4.9, tint('#5d7f9c'), true) }
      const h = Math.min(1.15, wide / 8)
      f.block('concrete', -wide / 2 - 0.2, wide / 2 + 0.2, -0.1, 0.1, 4.75, 4.95 + h, tint('#3d5a78'))
      plate(f, p.id as Plate, 0, 4.85 + h / 2, 0.12, h * 8, h); plate(f, p.id as Plate, 0, 4.85 + h / 2, -0.12, h * 8, h, true)
    })
  } else if (p.sheds.length) {
    // A row by the road has its name on posts beside the first shed.
    const [x, z, turn, long] = p.sheds[0], c = Math.cos(turn), s = Math.sin(turn), at: P2 = [x + (long / 2 + 2.1) * c, z - (long / 2 + 2.1) * s]
    stand(at[0], at[1], turn, ground(X + at[0], Z + at[1]), (f) => {
      for (const u of [-1.3, 1.3]) f.block('concrete', u - 0.06, u + 0.06, -0.06, 0.06, -0.5, 3.1, tint('#5d7f9c'), true)
      f.block('concrete', -1.7, 1.7, -0.05, 0.05, 2.55, 3.05, tint('#3d5a78'))
      plate(f, p.id as Plate, 0, 2.8, 0.07, 3.3, 0.41); plate(f, p.id as Plate, 0, 2.8, -0.07, 3.3, 0.41, true)
    })
  }
  for (const [x, z] of p.lamps) {
    const near = p.bays.reduce((best, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? b : best), [p.at[0], p.at[1]])
    const a = Math.atan2(near[0] - x, near[1] - z)
    pen.place('light', X + x, 0, Z + z, a); pen.place('lens', X + x, 0, Z + z, a)
    built.poles.push([X + x, Z + z])
  }
  return { frame: main, trees: [...p.greens.map((g) => [g.reduce((s, q) => s + q[0] / g.length, 0), g.reduce((s, q) => s + q[1] / g.length, 0), 1.25]), ...p.trees].map(([x, z, s]) => [X + x, Z + z, s] as [number, number, number]), parked: parked as Made['parked'] }
}
