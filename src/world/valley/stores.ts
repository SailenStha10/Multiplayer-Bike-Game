// Bhat-Bhateni's thirteen valley stores and five malls, each on its mapped outline with its compound
// (stores.json, made by scripts/make-stores.py). Fronts follow press and visitors' photographs
// (CREDITS.md); heights, sides and backs, the parking lots and three fronts nobody has pictured are estimates.
import type { Valley } from '../../shared/valley'
import { platePlace, type Plate, type Square } from './cladding'
import { hash, pick } from './dwelling'
import { makeFrame, type Frame, type Made } from './places'
import { tint, type RGBA, type V, type Wall } from './pen'
import { SIZE } from '../vehicles'
import { along, planShop } from './shopping'
import { ROOM_COLS, ROOM_ROWS, ROOMS } from './shopart'
import DATA from './stores.json'

type P2 = [number, number]
export interface Site {
  id: string; name: string; np: string; sign: string; style: string; floors: number; drawn: boolean
  /** Outline in metres from the valley's middle, and which two corners the front runs between */ ring: number[][]; front: number[]
  /** Middle of the front, its angle, its length */ at: number[]; angle: number; length: number
  /** The compound, along the front from, to, and how deep; how far out its aisle runs */ lot: number[]; aisle: number
  /** Which side of the compound the gate is on, and where along it */ gate: [string, number]; /** Where cars drive in under the building */ ramp: number | null
  /** Along, out, which way the nose points (-1 to the shop), 1 for a motorbike */ bays: number[][]; rail: number[][]; gone: number[][]
  /** The road customers come and go by, half its width, and how far left of its middle they keep */ into: number[][]; out: number[][]; lane: number; half: number
}
export const SITES = DATA as unknown as Site[]
/** Metres in the valley from a spot along (u) and out from (v) a site's front. */
export const fromFront = (s: Site, u: number, v: number): P2 => { const c = Math.cos(s.angle), q = Math.sin(s.angle); return [s.at[0] + u * c - v * q, s.at[1] + u * q + v * c] }
export const toFront = (s: Site, x: number, z: number): P2 => { const c = Math.cos(s.angle), q = Math.sin(s.angle), a = x - s.at[0], b = z - s.at[1]; return [a * c + b * q, -a * q + b * c] }
/** The gate, along and out from the front. */
export const gateOf = (s: Site): P2 => (s.gate[0] === 'out' ? [s.gate[1], s.lot[2]] : [s.gate[0] === 'left' ? s.lot[0] : s.lot[1], s.aisle])

const GROUND = 4.6, FLOOR = 3.7
export const heightOf = (s: Site) => GROUND + (s.floors - 1) * FLOOR + (s.style === 'kalanki' ? 2.2 : 0)

/** What a stretch of the front is made of, from one fraction of its width to another. */
type Kind = 'glass' | 'pilasters' | 'panel' | 'fins' | 'ribbon' | 'posters' | 'round' | 'lattice' | 'balconies'
interface Look {
  /** Wall, glass, frames and the odd bright colour */ wall: string; glass: string; trim: string; bright: string
  side: 'pilasters' | 'ribbon'; zones: [number, number, Kind][]; canopy: string; paving: string
  /** A gold badge high on the front: fraction along, size */ badge?: [number, number]; /** The big name: fraction along, height in floors, width */ name?: [number, number, number]
}
const LOOKS: Record<string, Look> = {
  boudha: { wall: '#eeeeea', glass: '#5b8fc4', trim: '#f6f6f3', bright: '#f0b51c', side: 'pilasters', zones: [[0, 0.16, 'glass'], [0.16, 0.36, 'fins'], [0.36, 0.64, 'panel'], [0.64, 0.84, 'fins'], [0.84, 1, 'glass']], canopy: '#e9eaea', paving: '#cfc9be', badge: [0.5, 6], name: [0.5, 1.15, 13] },
  maharajgunj: { wall: '#f0efe9', glass: '#6d9cc0', trim: '#f7f6f2', bright: '#b5171f', side: 'ribbon', zones: [[0, 0.3, 'ribbon'], [0.3, 0.62, 'panel'], [0.62, 0.88, 'round'], [0.88, 1, 'ribbon']], canopy: '#e9eaea', paving: '#c9c4ba', badge: [0.46, 4.4], name: [0.46, 2.1, 11] },
  koteshwor: { wall: '#edeeec', glass: '#4f86c0', trim: '#e4e7ea', bright: '#f2b81e', side: 'pilasters', zones: [[0, 0.56, 'glass'], [0.56, 1, 'panel']], canopy: '#e4e7ea', paving: '#c8c6c0', badge: [0.79, 5], name: [0.28, 4.55, 15] },
  tangal: { wall: '#f3f2ee', glass: '#4b7fb8', trim: '#f8f7f3', bright: '#f3bb1d', side: 'pilasters', zones: [[0, 0.22, 'glass'], [0.22, 0.36, 'fins'], [0.36, 0.66, 'panel'], [0.66, 0.8, 'fins'], [0.8, 1, 'glass']], canopy: '#9a6a3f', paving: '#cbb9a6', badge: [0.51, 6], name: [0.51, 1.15, 9] },
  bhaktapur: { wall: '#dfe3e6', glass: '#4e7fb4', trim: '#b9c6d2', bright: '#c4161c', side: 'pilasters', zones: [[0, 0.14, 'glass'], [0.14, 0.86, 'pilasters'], [0.86, 1, 'glass']], canopy: '#dfe3e6', paving: '#d8c6a6', badge: [0.5, 4.4], name: [0.5, 1.15, 15] },
  anamnagar: { wall: '#c3c9cc', glass: '#5fa39c', trim: '#d5dadc', bright: '#d64f86', side: 'ribbon', zones: [[0, 0.44, 'ribbon'], [0.44, 0.54, 'panel'], [0.54, 1, 'glass']], canopy: '#c3c9cc', paving: '#c6c2b8', name: [0.3, 1.12, 8] },
  kalanki: { wall: '#e7e5de', glass: '#4f86c0', trim: '#d9dcdd', bright: '#e87a1c', side: 'ribbon', zones: [[0, 0.36, 'ribbon'], [0.36, 0.64, 'panel'], [0.64, 1, 'ribbon']], canopy: '#e87a1c', paving: '#c4c0b6', badge: [0.4, 3.2], name: [0.5, 1.35, 11] },
  balaju: { wall: '#ccd1d4', glass: '#4f82b5', trim: '#d8dcde', bright: '#b5171f', side: 'pilasters', zones: [[0, 0.28, 'pilasters'], [0.28, 0.4, 'panel'], [0.4, 0.6, 'glass'], [0.6, 0.72, 'panel'], [0.72, 1, 'pilasters']], canopy: '#ccd1d4', paving: '#c8c6c0', name: [0.5, 1.12, 13] },
  uwtc: { wall: '#d9dcd6', glass: '#4f9a7e', trim: '#c9d0cc', bright: '#e8702a', side: 'pilasters', zones: [[0, 0.1, 'panel'], [0.1, 0.44, 'glass'], [0.44, 0.56, 'panel'], [0.56, 0.88, 'glass'], [0.88, 1, 'posters']], canopy: '#e8702a', paving: '#c6c2b8', badge: [0.5, 5], name: [0.5, 1.12, 11] },
  patan: { wall: '#e2e4e3', glass: '#5386b8', trim: '#c3ccd4', bright: '#1f4f8f', side: 'pilasters', zones: [[0, 0.36, 'pilasters'], [0.36, 0.64, 'glass'], [0.64, 1, 'pilasters']], canopy: '#dfe3e6', paving: '#c8c6c0', badge: [0.12, 3.6], name: [0.5, 1.12, 13] },
  sanagaun: { wall: '#e6e8e8', glass: '#4c80b8', trim: '#f4f5f5', bright: '#f2b81e', side: 'pilasters', zones: [[0, 0.3, 'pilasters'], [0.3, 0.7, 'glass'], [0.7, 1, 'pilasters']], canopy: '#e6e8e8', paving: '#cbc6ba', badge: [0.5, 4.4], name: [0.5, 1.12, 13] },
  labim: { wall: '#d8c3a0', glass: '#6b8ea2', trim: '#f2efe8', bright: '#5b2f1c', side: 'ribbon', zones: [[0, 0.3, 'posters'], [0.3, 0.74, 'lattice'], [0.74, 1, 'glass']], canopy: '#6a3c24', paving: '#b5654a', name: [0.52, 3.1, 10] },
  eyeplex: { wall: '#c9cdd0', glass: '#48718f', trim: '#b4bbc1', bright: '#c81e24', side: 'ribbon', zones: [[0, 0.62, 'glass'], [0.62, 1, 'posters']], canopy: '#2a2c31', paving: '#c2bfb7', name: [0.5, 7.45, 12] },
  civil: { wall: '#f1f0ec', glass: '#4a7eb6', trim: '#f7f6f3', bright: '#c4161c', side: 'pilasters', zones: [[0, 0.3, 'glass'], [0.3, 0.7, 'balconies'], [0.7, 1, 'glass']], canopy: '#c4161c', paving: '#b26048', name: [0.5, 8.35, 15] },
  citycentre: { wall: '#e9e4d8', glass: '#56809e', trim: '#d9d2c2', bright: '#12324f', side: 'ribbon', zones: [[0, 0.24, 'posters'], [0.24, 0.42, 'panel'], [0.42, 0.62, 'glass'], [0.62, 1, 'ribbon']], canopy: '#dcd6c8', paving: '#c9c0ae', name: [0.33, 3.6, 9.5] },
  citysquare: { wall: '#e3e4e2', glass: '#4f7fa8', trim: '#eceded', bright: '#a3182b', side: 'ribbon', zones: [[0, 0.7, 'glass'], [0.7, 1, 'posters']], canopy: '#a3182b', paving: '#c6c2b8', name: [0.5, 8.4, 14] },
}
/** Tinted glass: brighter than its paint-box colour, for the panes are drawn grey, and less pure. */
const glassOf = (hex: string): RGBA => { const c = tint(hex, 1.25), m = (c[0] + c[1] + c[2]) / 3; return [c[0] * 0.62 + m * 0.52, c[1] * 0.62 + m * 0.5, c[2] * 0.62 + m * 0.48, 1] }
const WHITE: RGBA = [1, 1, 1, 1], ROOF = tint('#a8a59c'), NIGHT: RGBA = [0.02, 0.02, 0.022, 1]
const inside = (ring: P2[], x: number, z: number) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[j], [bx, bz] = ring[i]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd } return odd }

/** A picture from the board sheet, facing out from the front. */
export function plate(f: Frame, id: Plate | Square, u: number, y: number, v: number, w: number, h: number, back = false, light = 1) {
  const [a, b, c, d] = platePlace(id), k: RGBA = [light, light, light, 1], s = back ? -1 : 1
  f.pen.quad('plate', [f.V3(u - (s * w) / 2, y - h / 2, v), f.V3(u + (s * w) / 2, y - h / 2, v), f.V3(u + (s * w) / 2, y + h / 2, v), f.V3(u - (s * w) / 2, y + h / 2, v)], [[a, b], [c, b], [c, d], [a, d]], [k, k, k, k])
}
const wallPlate = (f: Frame, w: Wall, id: Plate | Square, m: number, y: number, out: number, wide: number, tall: number) => { const [a, b, c, d] = platePlace(id); f.pen.quad('plate', [w.at(m - wide / 2, y - tall / 2, out), w.at(m + wide / 2, y - tall / 2, out), w.at(m + wide / 2, y + tall / 2, out), w.at(m - wide / 2, y + tall / 2, out)], [[a, b], [c, b], [c, d], [a, d]], [WHITE, WHITE, WHITE, WHITE]) }

/** One stretch of wall above the ground floor, from s0 to s1 along it. */
function stretch(f: Frame, w: Wall, kind: Kind, s0: number, s1: number, top: number, floors: number, look: Look, seed: number) {
  const { face, slab, put, at } = w, wide = s1 - s0, wall = tint(look.wall), glass = glassOf(look.glass), trim = tint(look.trim), low = GROUND, floor = (top - GROUND) / Math.max(1, floors - 1)
  const pane = (a: number, b: number, y0: number, y1: number, out: number) => face('glazing', a, b, y0, y1, out, glass)
  if (wide < 0.5) return
  if (kind === 'glass') {
    pane(s0, s1, low, top - 0.5, 0.14)
    for (const a of [s0, s1 - 0.4]) slab('panel', a, a + 0.4, low, top, 0.5, trim)
    slab('panel', s0, s1, top - 0.6, top + 0.5, 0.5, trim)
    // A silver cap every third mullion, so that the glass is not one flat sheet.
    const n = Math.max(1, Math.round((wide - 0.8) / 4.5))
    for (let i = 1; i < n; i++) put('box', s0 + 0.4 + ((wide - 0.8) * i) / n, (low + top - 0.5) / 2, 0.2, 0.1, top - 0.5 - low, 0.16, look.trim)
    for (let k = 1; k < floors - 1; k++) put('box', (s0 + s1) / 2, low + k * floor, 0.19, wide - 0.8, 0.14, 0.12, look.trim)
  } else if (kind === 'pilasters') {
    pane(s0, s1, low, top - 0.4, 0.05)
    for (let k = 0; k < floors - 1; k++) slab('panel', s0, s1, low + k * floor - 0.35, low + k * floor + 0.6, 0.22, wall)
    slab('panel', s0, s1, top - 0.7, top + 0.6, 0.5, wall)
    const n = Math.max(1, Math.round(wide / 3.8))
    for (let i = 0; i <= n; i++) { const c = Math.min(s1 - 0.35, Math.max(s0 + 0.35, s0 + (wide * i) / n)); slab('panel', c - 0.35, c + 0.35, 0, top + 0.2, 0.48, trim) }
  } else if (kind === 'panel' || kind === 'posters') {
    slab('panel', s0, s1, low, top + 1.4, 0.6, wall)
    if (kind === 'posters') {
      const size = Math.min(wide - 0.8, 6.4, (top - low) * 0.42), n = Math.max(1, Math.floor((top - low) / (size + 0.7)))
      for (let k = 0; k < n; k++) { const y = low + ((k + 0.5) * (top - low)) / n; slab('panel', (s0 + s1 - size) / 2 - 0.15, (s0 + s1 + size) / 2 + 0.15, y - size / 2 - 0.15, y + size / 2 + 0.15, 0.7, tint('#2c2e33'), 0.6); wallPlate(f, w, (look.bright === '#c81e24' || look.bright === '#a3182b') && !k ? 'film' : (['groceries', 'fashion', 'kitchen', 'toys', 'dashain'] as const)[(seed * 2 + k) % 5], (s0 + s1) / 2, y, 0.72, size, size) }
    }
  } else if (kind === 'fins') {
    pane(s0, s1, low, top, 0.1)
    slab('panel', s0, s1, top - 0.3, top + 1, 0.7, trim); slab('panel', s0, s1, low - 0.1, low + 0.5, 0.7, trim)
    const n = Math.max(2, Math.round(wide / 1.15))
    for (let i = 0; i < n; i++) { const c = s0 + ((i + 0.5) * wide) / n; slab('dark', c - 0.13, c + 0.13, low + 0.5, top - 0.3, 0.95, tint(look.bright), 0.1) }
  } else if (kind === 'ribbon') {
    slab('panel', s0, s1, low, top + 0.6, 0.12, wall)
    for (let k = 0; k < floors - 1; k++) {
      const y = low + k * floor
      pane(s0 + 0.5, s1 - 0.5, y + 1.05, y + floor - 0.55, 0.16)
      slab('panel', s0 + 0.35, s1 - 0.35, y + 0.92, y + 1.05, 0.42, trim); slab('panel', s0 + 0.35, s1 - 0.35, y + floor - 0.55, y + floor - 0.42, 0.42, trim)
    }
  } else if (kind === 'round') {
    // A half cylinder of glass standing out from the wall, banded at every floor.
    const m = (s0 + s1) / 2, r = Math.min(wide / 2 - 0.2, 4.2), N = 14, k = 12
    const p = (i: number, q: number, y: number): V => { const a = Math.PI - (i / N) * Math.PI; return at(m + Math.cos(a) * q, y, Math.sin(a) * q * 0.8 + 0.05) }
    slab('panel', s0, s1, low, top + 0.6, 0.12, wall)
    for (let i = 0; i < N; i++) {
      const l = (Math.PI * r) / N, u = (i * l) / k
      f.pen.quad('glazing', [p(i, r, low - 0.4), p(i + 1, r, low - 0.4), p(i + 1, r, top + 0.2), p(i, r, top + 0.2)], [[u, 0], [u + l / k, 0], [u + l / k, (top - low) / k], [u, (top - low) / k]], [glass, glass, glass, glass])
      for (let e = 0; e < floors; e++) { const y = low + e * floor, h = e === floors - 1 ? 1 : 0.35, q = r + 0.16; f.pen.quad('panel', [p(i, q, y - h / 2), p(i + 1, q, y - h / 2), p(i + 1, q, y + h / 2), p(i, q, y + h / 2)], [[0, 0], [l / 6, 0], [l / 6, h / 6], [0, h / 6]], [trim, trim, trim, trim]) }
      f.pen.quad('concrete', [at(m, top + 0.5, 0), p(i, r + 0.16, top + 0.5), p(i + 1, r + 0.16, top + 0.5), at(m, top + 0.5, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]], [ROOF, ROOF, ROOF, ROOF])
      f.pen.quad('panel', [at(m, low - 0.4, 0), p(i + 1, r, low - 0.4), p(i, r, low - 0.4), at(m, low - 0.4, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]], [trim, trim, trim, trim])
    }
  } else if (kind === 'lattice') {
    // Pierced sheet, lit from behind, in diamonds.
    slab('panel', s0, s1, low, top + 0.8, 0.4, tint(look.trim, 0.9))
    const n = Math.round(wide / 1.5), m = Math.round((top - low) / 1.5), a = wide / n, b = (top - low) / m
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) put('lattice', s0 + (i + 0.5) * a, low + (k + 0.5) * b, 0.42, a, b, 1, (i + k) % 2 ? '#8a6a4c' : '#a98a66')
  } else {
    pane(s0, s1, low, top - 0.4, 0.1)
    slab('panel', s0, s1, top - 0.5, top + 0.8, 0.5, trim)
    const m = (s0 + s1) / 2, r = Math.min(wide / 2 - 0.3, 5.2), N = 12
    for (let k = 0; k < floors - 1; k += 1) {
      const y = low + k * floor, p = (i: number, h: number, q = r): V => { const a = Math.PI - (i / N) * Math.PI; return at(m + Math.cos(a) * q, h, Math.sin(a) * q * 0.55 + 0.1) }
      for (let i = 0; i < N; i++) {
        for (const [y0, y1, c] of [[y - 0.3, y + 0.25, k % 3 === 2 ? tint(look.bright) : trim], [y + 0.25, y + 1.2, tint('#9fb6c4')]] as [number, number, RGBA][]) f.pen.quad(y0 < y ? 'dark' : 'glazing', [p(i, y0), p(i + 1, y0), p(i + 1, y1), p(i, y1)], [[0, 0], [0.1, 0], [0.1, 0.08], [0, 0.08]], [c, c, c, c])
        f.pen.quad('concrete', [at(m, y + 0.25, 0), p(i, y + 0.25), p(i + 1, y + 0.25), at(m, y + 0.25, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]], [trim, trim, trim, trim])
        const dim = tint(look.trim, 0.6); f.pen.quad('concrete', [at(m, y - 0.3, 0), p(i + 1, y - 0.3), p(i, y - 0.3), at(m, y - 0.3, 0)], [[0, 0], [1, 0], [1, 1], [0, 1]], [dim, dim, dim, dim])
      }
    }
    for (const e of [-1, 1]) slab('panel', m + e * (r + 0.15) - 0.25, m + e * (r + 0.15) + 0.25, low, top + 1.6, 1.1, trim)
  }
}

/** A lit shop window with its stock behind the glass. */
function shopWindow(f: Frame, w: Wall, s0: number, s1: number, seed: number, grocery: boolean, frame: string) {
  const k = grocery ? ROOMS.indexOf('grocery') : Math.floor(hash(seed, 7) * ROOMS.length), a = (k % ROOM_COLS) / ROOM_COLS, b = 1 - (Math.floor(k / ROOM_COLS) + 1) / ROOM_ROWS
  f.pen.quad('room', [w.at(s0, 0.35, 0.03), w.at(s1, 0.35, 0.03), w.at(s1, 3.05, 0.03), w.at(s0, 3.05, 0.03)], [[a, b], [a + 1 / ROOM_COLS, b], [a + 1 / ROOM_COLS, b + 1 / ROOM_ROWS], [a, b + 1 / ROOM_ROWS]], [WHITE, WHITE, WHITE, WHITE])
  const n = Math.max(1, Math.round((s1 - s0) / 1.6)), m = (s0 + s1) / 2
  for (let i = 0; i <= n; i++) w.put('box', s0 + ((s1 - s0) * i) / n, 1.7, 0.08, 0.07, 2.7, 0.1, frame)
  for (const y of [0.36, 3.05]) w.put('box', m, y, 0.08, s1 - s0, 0.08, 0.1, frame)
  w.put('pane', m, 0.35, 0.1, s1 - s0, 3.2, 1)
}

/** The building itself: walls all round, its front in stretches, roof and what stands on it. */
function building(f: Frame, s: Site, ring: P2[], look: Look) {
  const top = heightOf(s), { pen } = f, wall = tint(look.wall), n = ring.length, trade = s.id.startsWith('bb')
  const area = ring.reduce((t, a, i) => { const b = ring[(i + 1) % n]; return t + a[0] * b[1] - b[0] * a[1] }, 0)
  const c = Math.cos(s.angle), q = Math.sin(s.angle), [ox, oz] = f.at(0, 0), along = (x: number, z: number) => (x - ox) * c + (z - oz) * q, outward = (x: number, z: number) => -(x - ox) * q + (z - oz) * c
  const half = s.length / 2, main: { w: Wall; from: number }[] = []
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 0.05) return
    const k = area > 0 ? 1 : -1, nx = ((b[1] - a[1]) / l) * k, nz = (-(b[0] - a[0]) / l) * k, w = pen.wall(a, b, nx, nz), v = (outward(a[0], a[1]) + outward(b[0], b[1])) / 2
    w.face(trade ? 'plaster' : 'panel', 0, l, -4, top, 0, tint(look.wall, 0.82), wall)
    // Parapet, seen from both sides.
    w.face('panel', 0, l, top, top + 1, 0, wall)
    pen.quad('plaster', [w.at(l, top, -0.02), w.at(0, top, -0.02), w.at(0, top + 1, -0.02), w.at(l, top + 1, -0.02)], [[0, 0], [l / 3, 0], [l / 3, 0.33], [0, 0.33]], [wall, wall, wall, wall])
    const base = f.pen.level!
    for (const e of [[w.at(0, -3, 0), w.at(l, -3, 0), w.at(l, 9, 0)], [w.at(0, -3, 0), w.at(l, 9, 0), w.at(0, 9, 0)]]) for (const p of e) pen.built.solid.push(p[0], p[1] + base, p[2])
    const facing = -nx * q + nz * c, left = w.at(0, 0), from = along(left[0], left[2])
    if (facing > 0.8 && v > -9 && from < half - 0.3 && from + l > -half + 0.3) {
      main.push({ w, from })
      for (const [z, [z0, z1, kind]] of look.zones.entries()) { const s0 = Math.max(0, -half + z0 * s.length - from), s1 = Math.min(l, -half + z1 * s.length - from); if (s1 - s0 > 0.5) stretch(f, w, kind, s0, s1, top, s.floors, look, z + s.id.length) }
      // Shop windows along the ground, leaving the door and the way down to the parking.
      const bays = Math.max(1, Math.round(l / 4.4))
      for (let k = 0; k < bays; k++) {
        const s0 = (k * l) / bays + 0.45, s1 = ((k + 1) * l) / bays - 0.45, u0 = from + s0, u1 = from + s1
        if (s1 - s0 < 1.4 || (u1 > -4.6 && u0 < 4.6) || (s.ramp !== null && u1 > s.ramp - 3 && u0 < s.ramp + 3)) continue
        shopWindow(f, w, s0, s1, k * 13 + i, trade, look.trim)
      }
      w.slab('panel', 0, l, 3.4, GROUND, 0.55, tint(look.bright, 0.95))
      w.slab('panel', 0, l, -2, 0.3, 0.12, tint('#8d8c88'))
    } else if (l > 3) {
      if (facing > -0.35) { stretch(f, w, look.side, 0, l, top, s.floors, look, i); w.slab('panel', 0, l, -2, 0.5, 0.1, tint('#8d8c88')) }
      else for (let k = 0; k < s.floors - 1; k++) for (let e = 0; e < Math.floor(l / 5); e++) {
        // The back: small windows, air conditioners, a pipe or two.
        const m = ((e + 0.5) * l) / Math.floor(l / 5), y = GROUND + k * FLOOR + 2
        w.put('glass', m, y, 0.02, 2.2, 1.3, 1); w.put('slide', m, y, 0.02, 2.2, 1.3, 1, '#c9ccce')
        if (hash(e, k, i) < 0.45) w.put('ac', m + 1.75, y - 0.5, 0.02, 1.2, 1.2, 1.2)
        if (!k && e % 3 === 1) w.put('pipe', m - 1.9, 0, 0.02, 1.3, top, 1.3)
      }
    }
  })
  // ---- roof ----
  if (s.style === 'kalanki') {
    // One wide curved sheet over the whole shed.
    const V = ring.map(([x, z]) => outward(x, z)), v0 = Math.min(...V), v1 = Math.max(...V), N = 18, L = ring.map(([x, z]) => [along(x, z), outward(x, z)] as P2), grey = tint('#a9b0b5')
    const span = (v: number): P2 | null => { const x: number[] = []; L.forEach((a, i) => { const b = L[(i + 1) % n]; if ((a[1] > v) !== (b[1] > v)) x.push(a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1])) }); return x.length > 1 ? [Math.min(...x), Math.max(...x)] : null }
    const rise = (t: number) => top + 0.8 + 5 * Math.sin(Math.PI * t)
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, a = span(v0 + (v1 - v0) * Math.max(0.004, t0)), b = span(v0 + (v1 - v0) * Math.min(0.996, t1))
      if (!a || !b) continue
      const y0 = rise(t0), y1 = rise(t1), V0 = v0 + (v1 - v0) * t0, V1 = v0 + (v1 - v0) * t1, long = (a[1] - a[0]) / 1.4, w = (V1 - V0) / 1.4
      pen.quad('tin', [f.V3(a[0], y0, V0), f.V3(b[0], y1, V1), f.V3(b[1], y1, V1), f.V3(a[1], y0, V0)], [[0, 0], [0, w], [long, w], [long, 0]], [grey, grey, grey, grey])
      for (const e of [0, 1]) pen.quad('tin', [f.V3(a[e], top, V0), f.V3(b[e], top, V1), f.V3(b[e], y1, V1), f.V3(a[e], y0, V0)], [[0, 0], [w, 0], [w, 2], [0, 2]], [wall, wall, wall, wall])
    }
  } else {
    pen.lid('concrete', ring, top, ROOF)
    // Lift house, tanks, solar panels, air conditioning: well inside the walls.
    const m = ring.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n] as P2, [0, 0] as P2), mu = along(m[0], m[1]), mv = outward(m[0], m[1]), clear = (u: number, v: number, r: number) => [[-r, -r], [r, -r], [r, r], [-r, r]].every(([a, b]) => inside(ring, ...f.at(u + a, v + b)))
    if (clear(mu, mv, 5)) { f.block('plaster', mu - 4.5, mu + 4.5, mv - 3, mv + 3, top, top + 3.6, wall, false, 'concrete', ROOF); f.put('box', mu, top + 1.1, mv + 3.02, 1.1, 2.2, 0.06, '#6f757a'); for (const e of [-3, -1.2, 1.2, 3]) f.put('tank', mu + e, top + 3.6, mv, 1.1, 1.2, 1.1, '#2a2c30') }
    for (let k = 0; k < 26; k++) { const u = (hash(k, 1, s.floors) - 0.5) * s.length * 1.1, v = mv + (hash(k, 2, s.floors) - 0.5) * Math.abs(mv) * 1.7; if (!clear(u, v, 1.8) || (Math.abs(u - mu) < 7 && Math.abs(v - mv) < 5.5)) continue; if (k % 3 === 0) f.put('pv', u, top, v, 1.5, 1.4, 1.4); else f.put('box', u, top + 0.75, v, 1.9, 1.5, 1.2, k % 2 ? '#c9ccce' : '#b9bdbf') }
  }
  // The badge and the name, on whichever piece of the front is there.
  const on = (part: number) => { const u = (part - 0.5) * s.length; return main.filter((m) => m.from <= u && m.from + m.w.length >= u).map((m) => ({ w: m.w, m: u - m.from }))[0] ?? { w: main[0].w, m: main[0].w.length / 2 } }
  const tall = (k: number) => GROUND + (k - 1) * FLOOR
  if (look.badge) { const [part, size] = look.badge, { w, m } = on(part), y = s.style === 'kalanki' ? top - 1.6 : tall(Math.min(s.floors - 1.1, 3.6)); w.slab('panel', m - size / 2 - 0.2, m + size / 2 + 0.2, y - size / 2 - 0.2, y + size / 2 + 0.2, 0.95, tint(look.trim), 0.3); wallPlate(f, w, 'badge', m, y, 0.97, size, size) }
  if (look.name) {
    const [part, floor, wide0] = look.name, { w, m } = on(part), wide = Math.min(wide0, w.length - 0.8), h = wide / 8, y = tall(floor) + h / 2 + 0.2, mid = Math.max(wide / 2 + 0.2, Math.min(w.length - wide / 2 - 0.2, m)), deep = s.style === 'kalanki' ? 1.1 : 1.25
    w.slab('panel', mid - wide / 2 - 0.12, mid + wide / 2 + 0.12, y - h / 2 - 0.12, y + h / 2 + 0.12, deep, tint(look.trim, 0.8), 0.1)
    wallPlate(f, w, (trade ? s.sign : s.sign) as Plate, mid, y, deep + 0.02, wide, h)
    if (trade && look.zones.length > 2 && s.style !== 'kalanki' && s.floors > 4) { const r = on(0.5), z = Math.min(8, r.w.length - 1); r.w.slab('panel', r.m - z / 2, r.m + z / 2, top + 0.2, top + 0.2 + z / 8 + 0.2, 1.1, tint('#2c2e33'), 0.4); wallPlate(f, r.w, 'bhatbhateni', r.m, top + 0.3 + z / 16, 1.12, z - 0.2, z / 8) }
  }
  return { top, main }
}

/** Does a customer's vehicle ever pass within r of this spot, on its way in or out? No post may stand there. */
function driving(s: Site) {
  const swept = new Map<string, number[]>(), far = Math.max(-s.lot[0], s.lot[1]) + 12
  for (const v of planShop(s).visits) for (const way of [v.into, v.out]) for (let t = 0; t < way.time; t += 0.2) {
    const at = along(way, t), [u, w] = toFront(s, at.x, at.z)
    if (Math.abs(u) > far || w > s.lot[2] + 10) continue
    const [a, b] = toFront(s, at.x + at.dx, at.z + at.dz)
    // Places hardly apart count once.
    swept.set([u * 4, w * 4, (a - u) * 8, (b - w) * 8, +(v.kind === 'car')].map(Math.round).join(), [u, w, a - u, b - w, ...SIZE[v.kind]])
  }
  const list = [...swept.values()]
  return (u: number, v: number, r: number) => list.some(([x, z, dx, dz, hw, , hl]) => Math.abs((u - x) * dx + (v - z) * dz) < hl + r && Math.abs((u - x) * dz - (v - z) * dx) < hw + r + 0.2)
}
type Driven = ReturnType<typeof driving>

/** Half the width of the way down to the parking: one lane where the front is too short for two beside the door. */
const mouthHalf = (ramp: number) => Math.min(2.6, Math.abs(ramp) - 3.1)

/** The way in: a portal, sliding doors, a canopy on columns, a red carpet, trolleys and palms. */
function entrance(f: Frame, s: Site, look: Look, v0: number, onRoad: (x: number, z: number, margin: number) => boolean, driven: Driven) {
  let deep = Math.max(1.1, Math.min(3.6, s.aisle - 1.5))
  while (deep > 1.1 && [-5, 5].some((u) => onRoad(...f.at(u, v0 + deep), 0))) deep -= 0.2
  const { block, put } = f, trade = s.id.startsWith('bb'), trim = tint(look.trim), k = trade ? ROOMS.indexOf('grocery') : ROOMS.indexOf('clothes')
  const a = (k % ROOM_COLS) / ROOM_COLS, b = 1 - (Math.floor(k / ROOM_COLS) + 1) / ROOM_ROWS, z = v0 + 0.62
  /** Is this spot clear of where cars drive in? */
  const free = (u: number, room: number) => s.ramp === null || Math.abs(u - s.ramp) > mouthHalf(s.ramp) + 0.5 + room
  /** The portal stops where the way down begins. */
  const end = s.ramp === null ? 4.3 : Math.min(4.3, Math.abs(s.ramp) - mouthHalf(s.ramp) - 0.5), [left, right] = s.ramp !== null && s.ramp < 0 ? [-end, 4.3] : [-4.3, end]
  block('panel', left, right, v0 - 0.5, v0 + 0.6, -1.5, GROUND + 0.5, trim, true)
  f.pen.quad('room', [f.V3(-2.6, 0.12, z), f.V3(2.6, 0.12, z), f.V3(2.6, 3, z), f.V3(-2.6, 3, z)], [[a, b], [a + 1 / ROOM_COLS, b], [a + 1 / ROOM_COLS, b + 1 / ROOM_ROWS], [a, b + 1 / ROOM_ROWS]], [WHITE, WHITE, WHITE, WHITE])
  // Two glass leaves slid back, and fixed glass beside them.
  for (const e of [-1, 1]) { put('pane', e * 2, 0.12, z + 0.1, 1.25, 3.4, 1); for (const u of [1.36, 2.6]) put('box', e * u, 1.55, z + 0.08, 0.07, 2.9, 0.1, '#c9ccce') ; if (free(e * 3.45, 0)) put('box', e * 3.45, 1.7, z + 0.02, 1.3, 2.7, 0.06, trade ? '#b5171f' : look.bright) }
  put('box', 0, 3.04, z + 0.1, 5.4, 0.16, 0.24, '#c9ccce')
  plate(f, 'entrance', 0, 3.38, z + 0.14, 3.4, 0.42)
  block('panel', -5, 5, v0 + 0.3, v0 + deep, 3.75, 4.15, tint(look.canopy), false)
  if (trade) plate(f, 'bbsm', 0, 4.62, v0 + deep - 0.02, 7.2, 0.9); else plate(f, 'welcome', 0, 4.5, v0 + deep - 0.02, 5.2, 0.65)
  put('box', 0, trade ? 4.62 : 4.5, v0 + deep - 0.1, trade ? 7.4 : 5.4, trade ? 1.02 : 0.76, 0.12, '#2c2e33')
  for (const u of [-3, -1, 1, 3]) put('lit', u, 3.74, v0 + deep / 2, 0.5, 0.5, 1, '#ffffff', 0, Math.PI / 2)
  if (deep > 1.8) for (const e of [-1, 1]) {
    if (!free(e * 4.55, 0.3) || driven(e * 4.55, v0 + deep - 0.35, 0.28)) continue // the canopy hangs from the wall there
    put('drum', e * 4.55, -1, v0 + deep - 0.35, 0.42, 4.9, 0.42, look.canopy === '#9a6a3f' ? '#8a5c36' : '#e9eaea'); put('drum', e * 4.55, 0, v0 + deep - 0.35, 0.56, 0.5, 0.56, '#8d8c88'); const p = f.at(e * 4.55, v0 + deep - 0.35); f.pen.built.poles.push(p) }
  put('box', 0, 0.05, v0 + 0.6 + (deep - 0.6) / 2, 2.6, 0.04, deep - 0.4, '#a01c20')
  for (const e of [-1, 1]) {
    if (free(e * 3.7, 0.5) && !driven(e * 3.7, v0 + 1.05, 0.4)) put('pot', e * 3.7, 0, v0 + 1.05, 1.6, 1.6, 1.6, '#e4e0d6'), put('leafy', e * 3.7, 0.45, v0 + 1.05, 2, 2.2, 2, '#4d7a3c')
    // Posts of the security gate.
    put('box', e * 1.25, 1.05, v0 + 1.1, 0.12, 2.1, 0.5, '#5b6066')
  }
  if (!trade) return
  // Shopping trolleys pushed together beside the door, and a cash machine.
  for (let i = 0; i < 5; i++) { const u = 5.6 + i * 0.32; if (s.ramp !== null && Math.abs(u - s.ramp) < 3.4) break; for (const y of [0.45, 0.62, 0.79, 0.96]) put('box', u, y, v0 + 0.95, 0.03, 0.025, 0.85, '#c9ccce'); for (const e of [-0.42, 0.42]) put('box', u, 0.7, v0 + 0.95 + e, 0.05, 0.55, 0.03, '#c9ccce'); put('box', u, 0.2, v0 + 0.95, 0.3, 0.05, 0.8, '#8b9196'); put('box', u + 0.05, 1.05, v0 + 0.5, 0.06, 0.05, 0.5, '#b5171f') }
  if (s.ramp === null || Math.abs(s.ramp + 6) > 4) { put('box', -6, 1.15, v0 + 0.75, 1.3, 2.3, 1, '#1f56a8'); put('lit', -6, 1.45, v0 + 1.26, 0.8, 0.6, 1); put('box', -6, 2.1, v0 + 1.27, 1.1, 0.3, 0.04, '#f2f2ee') }
}

/** Where cars drive in under the building: a dark mouth with its frame, height bar and sign. */
function mouth(f: Frame, u: number, v: number) {
  const z = v + 0.72, w = mouthHalf(u), k = w / 2.6
  f.block('concrete', u - w - 0.5, u - w, v - 0.4, z, -1.5, 3.6, tint('#b9b6ae'), true); f.block('concrete', u + w, u + w + 0.5, v - 0.4, z, -1.5, 3.6, tint('#b9b6ae'), true)
  f.block('concrete', u - w - 0.5, u + w + 0.5, v - 0.4, z, 3.1, 3.9, tint('#b9b6ae'))
  f.pen.quad('dark', [f.V3(u - w, -1, v + 0.6), f.V3(u + w, -1, v + 0.6), f.V3(u + w, 3.1, v + 0.6), f.V3(u - w, 3.1, v + 0.6)], [[0, 0], [1, 0], [1, 1], [0, 1]], [NIGHT, NIGHT, [0.05, 0.05, 0.055, 1], [0.05, 0.05, 0.055, 1]])
  plate(f, 'height', u, 2.92, z + 0.05, 5.1 * k, 0.24 * k); plate(f, 'parking', u, 3.5, z + 0.03, 4.6 * k, 0.575 * k)
  for (const e of [-1.5, 0, 1.5]) f.put('lit', u + e * k, 2.55, v + 0.63, 0.7, 0.08, 1)
}

/** The compound: paving, painted bays, wall and railing, gate with its guard's cabin, lamps, planting. */
function compound(f: Frame, s: Site, look: Look, onRoad: (x: number, z: number, margin: number) => boolean, ring: P2[], valley: Valley, trees: Made['trees'], driven: Driven) {
  const { pen, at, put } = f, [u0, u1, depth] = s.lot, brick = ['labim', 'civil'].includes(s.style), stone = brick ? tint(look.paving, 1.4) : tint('#c4cada', 1.12), trade = s.id.startsWith('bb'), surface = brick ? 'paving' : 'concrete'
  pen.level = null
  const flat = (surf: 'paving' | 'concrete' | 'dark', q: P2[], y: number, c: RGBA) => { const v = q.map(([u, w]) => f.V3(u, y, w)) as [V, V, V, V]; pen.quad(surf, v, v.map((p) => [p[0] / 2.6, p[2] / 2.6] as P2), [c, c, c, c]) }
  const nu = Math.ceil((u1 - u0) / 2.2), nv = Math.ceil((depth + 0.4) / 2.2)
  // Just under the level of the mapped roads, which run on over it.
  for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { const a = u0 + ((u1 - u0) * i) / nu, b = u0 + ((u1 - u0) * (i + 1)) / nu, c = -0.4 + ((depth + 0.4) * k) / nv, d = -0.4 + ((depth + 0.4) * (k + 1)) / nv, dim = 0.96 + hash(i, k, 5) * 0.07; flat(surface, [[a, d], [b, d], [b, c], [a, c]], 0.004, stone.map((e, n) => (n < 3 ? e * dim : e)) as RGBA) }
  const paint = (a: number, b: number, c: number, d: number, tone = tint('#f2f1ea', 0.85)) => { if ([[a, c], [b, d]].every(([u, v]) => !onRoad(...at(u, v), 0))) flat('dark', [[a, d], [b, d], [b, c], [a, c]], 0.012, tone) }
  // The drive from the gate to the road.
  const g = gateOf(s), foot = toFront(s, s.into[s.into.length - 1][0], s.into[s.into.length - 1][1]), l = Math.hypot(foot[0] - g[0], foot[1] - g[1]), du = (foot[0] - g[0]) / (l || 1), dv = (foot[1] - g[1]) / (l || 1), drive = Math.max(0, l - s.half * 0.4), n = Math.ceil(drive / 2)
  for (let i = 0; i < n; i++) { const p = (t: number, e: number): P2 => [g[0] + du * t - dv * e, g[1] + dv * t + du * e], a = (drive * i) / n - 0.1, b = (drive * (i + 1)) / n; flat('concrete', [p(a, 3.2), p(a, -3.2), p(b, -3.2), p(b, 3.2)], 0.003, tint('#b4bac9')) }
  for (const [u, v, , bike] of s.bays) { const hw = bike ? 0.475 : 1.3, hl = bike ? 1.1 : 2.35; for (const e of [-1, 1]) for (let k = 0; k < 2; k++) paint(u + e * hw - 0.045, u + e * hw + 0.045, v - hl + k * hl, v + k * hl) }
  // Arrows along the aisle.
  if (s.lot[2] > 12) for (let u = u0 + 5; u < u1 - 4; u += 9) { paint(u - 1, u + 0.6, s.aisle - 0.08, s.aisle + 0.08); paint(u + 0.6, u + 0.8, s.aisle - 0.3, s.aisle + 0.3) }
  const wallSolid = (a: P2, b: P2, h: number) => { const p = at(...a), q = at(...b), y0 = valley.ground(p[0], p[1]), y1 = valley.ground(q[0], q[1]); pen.built.solid.push(p[0], y0 - 0.4, p[1], q[0], y1 - 0.4, q[1], q[0], y1 + h, q[1], p[0], y0 - 0.4, p[1], q[0], y1 + h, q[1], p[0], y0 + h, p[1]) }
  // Bikes lean toward the front in rows; elsewhere a wall with a railing on it.
  for (const [a0, b0, a1, b1] of s.rail) {
    const long = Math.hypot(a1 - a0, b1 - b0), m = Math.max(1, Math.round(long / 1.1)), t = Math.atan2(-(b1 - b0), a1 - a0)
    for (let i = 0; i < m; i++) { const u = a0 + ((a1 - a0) * (i + 0.5)) / m, v = b0 + ((b1 - b0) * (i + 0.5)) / m; put('box', u, 0.12, v, long / m + 0.02, 0.9, 0.2, trade ? '#e6e3da' : '#cfcac0', t); put('fence', u, 0.55, v, long / m, 0.75, 1, trade ? '#3a4a5c' : '#26282b', t); if (i % 5 === 0) put('box', u, 0.65, v, 0.32, 1.95, 0.32, look.trim, t) }
    wallSolid([a0, b0], [a1, b1], 1.4)
  }
  // Gate pillars, name pillar and the guard's cabin, wherever they stand clear of road and cars.
  const free = (u: number, v: number, r: number) => !driven(u, v, r) && !onRoad(...at(u, v), r) && !inside(ring, ...at(u, v)) && Math.abs(-dv * (u - g[0]) + du * (v - g[1])) > 3 + r * 0.6 && !s.bays.some((b) => Math.abs(b[0] - u) < 1 + r && Math.abs(b[1] - v) < 2 + r)
  const px = -dv, pv = du, beside = (side: number, out: number, along: number): P2 => [g[0] + px * side * out + du * along, g[1] + pv * side * out + dv * along]
  if (depth > 6.9) for (const e of [-1, 1]) for (const out of [3.7, 4.2, 4.7, 5.2]) { const [u, v] = beside(e, out, 0); if (!free(u, v, 0.35)) continue; put('box', u, 1.2, v, 0.6, 2.8, 0.6, look.trim); put('box', u, 2.68, v, 0.76, 0.16, 0.76, look.bright); pen.built.poles.push(at(u, v)); break }
  const facing = Math.atan2(du, dv)
  for (const e of [1, -1]) { const [u, v] = beside(e, 5.4, 0.2); if (!free(u, v, 0.9)) continue
    put('box', u, 3, v, 2.2, 6.6, 0.5, '#e9eaea', facing); put('box', u, 6.4, v, 2.4, 0.3, 0.6, look.bright, facing)
    const c = Math.cos(facing), q = Math.sin(facing), [p0, p1, p2, p3] = platePlace(trade ? 'badge' : 'p'), show = (w: number, h: number, y: number, r: number[]) => { for (const z of [0.27, -0.27]) { const d = z > 0 ? 1 : -1, P = (a: number, b: number): V => f.V3(u + a * d * c + z * q, y + b, v - a * d * q + z * c); pen.quad('plate', [P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2)], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], [WHITE, WHITE, WHITE, WHITE]) } }
    show(2, 2, 5.1, [p0, p1, p2, p3]); show(2.1, 0.42, 3.75, trade ? platePlace('bhatbhateni') : platePlace(s.sign as Plate)); show(2.1, 0.4, 3.2, platePlace('parking')); show(1.5, 1.5, 2, platePlace(pick(['groceries', 'dashain', 'toys'] as const, hash(s.floors, s.bays.length))))
    pen.built.poles.push(at(u, v)); break }
  for (const e of [-1, 1]) { const [u, v] = beside(e, 4.9, -1.9); if (depth < 6.9 || !free(u, v, 1.1) || v > depth - 0.9 || u < u0 + 0.9 || u > u1 - 0.9) continue
    put('box', u, 1.15, v, 1.5, 2.5, 1.5, '#eceae2'); put('box', u, 2.45, v, 1.9, 0.14, 1.9, '#1f56a8'); for (const t of [0, 1, 2, 3]) put('glass', u + Math.sin((t * Math.PI) / 2) * 0.76, 1.6, v + Math.cos((t * Math.PI) / 2) * 0.76, 1, 0.8, 1, '#ffffff', (t * Math.PI) / 2)
    // Its barrier, up.
    const [bu, bv] = beside(e, 3.5, -1.2)
    pen.built.poles.push(at(u, v))
    if (driven(bu, bv, 0.15)) break
    put('box', bu, 0.55, bv, 0.3, 1.1, 0.3, '#f2c21a'); for (let k = 0; k < 6; k++) put('box', bu, 1.1 + k * 0.75, bv, 0.09, 0.76, 0.09, k % 2 ? '#c4161c' : '#f4f3ee')
    pen.built.poles.push(at(bu, bv)); break }
  for (const [u, v] of [[u0 + 0.5, depth - 0.5], [u1 - 0.5, depth - 0.5], [u0 + 0.5, 3.4], [u1 - 0.5, 3.4]]) if (free(u, v, 0.4) && depth > 6.9) { const t = Math.atan2(-u, s.aisle - v); put('light', u, 0, v, 1, 1, 1, '#ffffff', t); put('lens', u, 0, v, 1, 1, 1, '#ffffff', t); pen.built.poles.push(at(u, v)) }
  // Trees and shrubs where the compound leaves a corner.
  if (depth > 12) for (const [a0, b0, a1, b1] of s.rail) for (let t = 3; t < Math.hypot(a1 - a0, b1 - b0) - 2; t += 7.5) { const d = Math.hypot(a1 - a0, b1 - b0), u = a0 + ((a1 - a0) * t) / d, v = b0 + ((b1 - b0) * t) / d, out = Math.abs(a1 - a0) > Math.abs(b1 - b0) ? [0, 1.2] : [Math.sign(u) * 1.2, 0], p = at(u + out[0], v + out[1]); if (!onRoad(p[0], p[1], 1.4) && !inside(ring, p[0], p[1])) trees.push([p[0], p[1], 0.75 + hash(t, a0) * 0.3]) }
  if (s.style === 'civil') for (const [u, v] of [[-8, 15], [-3.5, 16.5], [1, 15], [12.4, 11]]) if (free(u, v, 1.3)) { put('drum', u, 0, v, 0.08, 2.5, 0.08, '#8b9196'); put('cone', u, 2.2, v, 3, 0.8, 3, '#c4161c'); put('drum', u, 0.7, v, 0.9, 0.05, 0.9, '#f2f2ee'); for (let k = 0; k < 3; k++) put('box', u + Math.cos(k * 2.1) * 0.9, 0.25, v + Math.sin(k * 2.1) * 0.9, 0.4, 0.5, 0.4, '#f2f2ee', k) }
  // Bikes are chocked by a low bar; cones mark the way at the bigger ones.
  if (trade && depth > 12) for (const e of [-1, 1]) for (const v of [s.aisle - 2.1, s.aisle + 1.9]) { const u = e * 4.3; if (!onRoad(...at(u, v), 0.3) && !driven(u, v, 0.17)) { put('cone', u, 0, v, 0.34, 0.7, 0.34, '#e8551c'); put('cone', u, 0.3, v, 0.24, 0.16, 0.24, '#f4f3ee') } }
}

/** Strings of prayer flags or bunting from the front out to the compound's corners. */
function bunting(f: Frame, s: Site, top: number, valley: Valley) {
  const colours = s.style === 'anamnagar' ? ['#d64f86', '#f2a8c4'] : s.style === 'bhaktapur' ? ['#c4161c', '#f4f3ee'] : ['#2f5fae', '#f4f3ee', '#c4262a', '#2f8a48', '#f0b51c'], [u0, u1, depth] = s.lot, y0 = Math.min(top - 1, 15)
  for (const [a, b] of [[-s.length * 0.3, u0 + 0.6], [s.length * 0.3, u1 - 0.6]]) for (let i = 0; i < 34; i++) { const t = (i + 0.5) / 34, u = a + (b - a) * t, v = 0.9 + (depth - 1.4) * t, [x, z] = f.at(u, v), low = valley.ground(x, z) - f.pen.lift(...f.at(0, 1)) + 5.4; f.put('flag', u, y0 + (low - y0) * t - Math.sin(Math.PI * t) * 1.6, v, 1.1, 1.1, 1, colours[i % colours.length], Math.atan2(-(depth - 1.4), b - a)) }
}

export function drawStore(s: Site, ground: (x: number, z: number) => number, valley: Valley, onRoad: (x: number, z: number, margin: number) => boolean): Made {
  const look = LOOKS[s.style], ox = valley.x + s.at[0], oz = valley.z + s.at[1], [dx, dz] = fromFront(s, 0, 1), level = ground(valley.x + dx, valley.z + dz)
  const f = makeFrame(ground, ox, oz, s.angle, level), ring = s.ring.map(([x, z]) => [valley.x + x, valley.z + z] as P2), trees: Made['trees'] = []
  const driven = driving(s), { top } = building(f, s, ring, look)
  /** How far out the wall stands at this spot along the front. */
  const reach = (u: number) => { let best = -9; for (let v = 1; v > -9; v -= 0.1) if (inside(ring, ...f.at(u, v))) { best = v; break } return Math.max(best, -8) }
  entrance(f, s, look, Math.max(...[-2, 0, 2].map(reach)), onRoad, driven)
  if (s.ramp !== null) mouth(f, s.ramp, Math.max(reach(s.ramp), reach(s.ramp - 2.5), reach(s.ramp + 2.5)))
  if (['boudha', 'anamnagar', 'bhaktapur'].includes(s.style)) bunting(f, s, top, valley)
  if (s.style === 'labim') {
    // The white canopy of slats over the roof terrace.
    for (let i = 0; i < 14; i++) f.put('box', -s.length / 2 + 1 + (i * (s.length - 2)) / 13, top + 3.6, -4.5, 0.12, 0.3, 9.5, '#f2efe8')
    for (const e of [-1, 0, 1]) for (const v of [-0.6, -8.4]) f.put('drum', e * (s.length / 2 - 1.2), top, v, 0.24, 3.5, 0.24, '#f2efe8')
    for (const v of [-0.6, -8.4]) f.put('box', 0, top + 3.42, v, s.length - 1, 0.26, 0.2, '#f2efe8')
  }
  if (['eyeplex', 'civil', 'citysquare'].includes(s.style)) plate(f, 'cinema', 0, GROUND + 0.95, reach(0) + 1.2, 5.2, 0.65)
  compound(f, s, look, onRoad, ring, valley, trees, driven)
  // Vehicles that stay all day; the rest come and go (Shoppers.tsx).
  const parked = planShop(s).standing.map(([u, v, nose, bike, sort]) => [...f.at(u, v), Math.atan2(nose * Math.sin(s.angle), -nose * Math.cos(s.angle)), sort, bike])
  return { frame: f, trees, parked }
}
