// Ganga Path, the paved street from the statue at the end of New Road to Basantapur: a design for
// each building along it, and the lamps, poles and flowers that line it. Outlines come from
// OpenStreetMap. The styles, and the heights given here, follow the user's reference clip and are
// not surveyed. Plain data only, the same on every computer.
import { oldRoof } from './dwelling'
import { drawFoot } from './footing'
import type { House } from './build'
import { tint, type Hole, type Pen, type RGBA, type V } from './pen'
import type { Surface } from './kit'
import { BOARD_COLS, BOARD_ROWS, BOARDS, HANGINGS, ROOM_COLS, ROOM_ROWS, ROOMS, type Hanging, type Room } from './shopart'

const hash = (a: number, b: number, c = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s) }
const pick = <T,>(list: readonly T[], r: number) => list[Math.floor(r * list.length) % list.length]
type P2 = [number, number]

export interface Design {
  /** A spot inside the outline, in game coordinates */ at: P2
  floors: number; first: number; storey: number
  surface: Surface; paint: RGBA; /** Width of a shop */ bay: number
  window: { kind: 'louvre' | 'sash' | 'grill' | 'carved'; w: number; h: number; frame: string; pane?: string; /** Beside an open window */ leaves?: string; over: 'pediment' | 'ledge' | 'none' }
  /** Courses, ledges and columns */ trim: RGBA
  columns?: boolean; /** Grooves across the wall, as in dressed stone */ grooves?: boolean
  top: 'balustrade' | 'parapet' | 'eaves'
  /** Craft shops: open arches with a brick counter, hung with malas and garlands */ craft?: number
  rooms: readonly Room[]
  /** Seen from far off */ far: string
}

const WHITE: RGBA = [2, 1.96, 1.87, 1], CREAM: RGBA = [1.62, 1.5, 1.24, 1], RED: RGBA = [2.35, 0.98, 0.62, 1], DARK: RGBA = [1.65, 0.92, 0.68, 1], STONE = tint('#e9e2d2', 1.35)
const ALL: readonly Room[] = ['clothes', 'shoes', 'jewellery', 'pharmacy', 'grocery', 'brass', 'books', 'clothes']
const CRAFTS: readonly Room[] = ['masks', 'brass', 'clothes', 'masks']

export const GANGA: Design[] = [
  // North side, from the statue to the square.
  { at: [54, 2012], floors: 3, first: 4.3, storey: 3.7, surface: 'plaster', paint: WHITE, bay: 4.1, window: { kind: 'sash', w: 1.3, h: 2, frame: '#f1eee6', leaves: '#16361f', over: 'ledge' }, trim: tint('#f6f3ea', 1.7), grooves: true, top: 'balustrade', rooms: ['clothes', 'jewellery', 'shoes', 'shoes'], far: '#e6e3da' },
  { at: [27, 2024.8], floors: 2, first: 3.9, storey: 3.7, surface: 'plaster', paint: WHITE, bay: 3.4, window: { kind: 'louvre', w: 1.25, h: 2.1, frame: '#4d2c20', over: 'ledge' }, trim: tint('#f6f3ea', 1.7), columns: true, top: 'balustrade', rooms: ALL, far: '#e2ded3' },
  { at: [-1, 2021.4], floors: 2, first: 3.3, storey: 3, surface: 'brick', paint: DARK, bay: 3, window: { kind: 'grill', w: 1.3, h: 1.35, frame: '#a98a5a', over: 'ledge' }, trim: tint('#c9bda4', 1), top: 'eaves', craft: 0.7, rooms: CRAFTS, far: '#7a4a38' },
  { at: [-3, 2016.8], floors: 2, first: 3.3, storey: 3, surface: 'brick', paint: DARK, bay: 3, window: { kind: 'grill', w: 1.2, h: 1.3, frame: '#d8d2c4', over: 'none' }, trim: tint('#c9bda4', 1), top: 'eaves', rooms: CRAFTS, far: '#7a4a38' },
  { at: [-34, 2017.5], floors: 3, first: 3.4, storey: 3, surface: 'plaster', paint: [1.5, 1.24, 0.78, 1], bay: 2.7, window: { kind: 'carved', w: 1.15, h: 1.5, frame: '#4a2c1a', leaves: '#124a30', over: 'ledge' }, trim: tint('#5a3826', 1), top: 'eaves', craft: 1, rooms: CRAFTS, far: '#c9ac68' },
  // South side, from the statue to the square.
  { at: [41, 2050], floors: 4, first: 3.9, storey: 3.45, surface: 'brick', paint: RED, bay: 3.6, window: { kind: 'sash', w: 1.2, h: 1.95, frame: '#efe8d8', pane: '#cfc9bb', over: 'pediment' }, trim: STONE, top: 'parapet', rooms: ALL, far: '#a3503a' },
  { at: [14, 2049], floors: 4, first: 3.5, storey: 3.1, surface: 'plaster', paint: CREAM, bay: 3.3, window: { kind: 'grill', w: 1.5, h: 1.5, frame: '#6a6f72', over: 'ledge' }, trim: tint('#cfc3a4', 1.3), top: 'parapet', rooms: ALL, far: '#c9bd9c' },
  { at: [1.5, 2046], floors: 3, first: 3.8, storey: 3.5, surface: 'plaster', paint: WHITE, bay: 3.4, window: { kind: 'louvre', w: 1.2, h: 2, frame: '#4d2c20', over: 'ledge' }, trim: tint('#f6f3ea', 1.7), columns: true, top: 'balustrade', rooms: ALL, far: '#e2ded3' },
  { at: [-10, 2048], floors: 2, first: 3.4, storey: 3.1, surface: 'brick', paint: DARK, bay: 3, window: { kind: 'sash', w: 1.2, h: 1.5, frame: '#ece8dd', leaves: '#124a30', over: 'none' }, trim: tint('#c9bda4', 1), top: 'eaves', craft: 0.8, rooms: CRAFTS, far: '#7a4a38' },
  { at: [-27.5, 2040], floors: 2, first: 3.3, storey: 3, surface: 'brick', paint: DARK, bay: 3, window: { kind: 'sash', w: 1.15, h: 1.4, frame: '#ece8dd', over: 'none' }, trim: tint('#c9bda4', 1), top: 'eaves', craft: 1, rooms: CRAFTS, far: '#7a4a38' },
  { at: [-42, 2045], floors: 4, first: 3.5, storey: 3.05, surface: 'concrete', paint: [1.35, 1.28, 1.12, 1], bay: 3.2, window: { kind: 'grill', w: 1.4, h: 1.5, frame: '#5c5148', over: 'ledge' }, trim: tint('#b6ad9a', 1.1), top: 'parapet', rooms: ALL, far: '#a8a08e' },
  { at: [-61, 2035.5], floors: 4, first: 3.5, storey: 3.05, surface: 'plaster', paint: [1.5, 0.98, 0.86, 1], bay: 3, window: { kind: 'sash', w: 1.15, h: 1.5, frame: '#ece6d8', leaves: '#1a4236', over: 'ledge' }, trim: tint('#d9a99a', 1.2), top: 'parapet', rooms: ALL, far: '#c08a7a' },
]

const within = (p: P2[], x: number, z: number) => p.reduce((odd, a, i) => {
  const b = p[(i + 1) % p.length]
  return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd
}, false)
/** The design for a building on Ganga Path; null anywhere else in the valley. */
export function gangaDesign(p: P2[]): Design | null {
  if (p[0][0] < -90 || p[0][0] > 90 || p[0][1] < 1980 || p[0][1] > 2075) return null
  return GANGA.find((d) => within(p, d.at[0], d.at[1])) ?? null
}
export const heightOfDesign = (d: Design) => d.first + (d.floors - 1) * d.storey

interface Round {
  /** Looks on a street or on paved ground */ street(x: number, z: number, nx: number, nz: number): boolean
  /** Inside another house */ blocked(x: number, z: number): boolean
  /** The height of the land */ land(x: number, z: number): number
  /** Free of roads */ room(x: number, z: number): boolean
}

export function drawGanga(pen: Pen, { p }: House, d: Design, { street, blocked, land, room }: Round) {
  const { solid } = pen.built, height = heightOfDesign(d), n = Math.abs(Math.round(d.at[0] * 7 + d.at[1] * 13))
  const W = d.window
  const dim = (c: RGBA, k: number): RGBA => [c[0] * k, c[1] * k, c[2] * k, 1]
  p.forEach((a, e) => {
    const b = p[(e + 1) % p.length], length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length < 0.3) return
    let nx = (b[1] - a[1]) / length, nz = -(b[0] - a[0]) / length
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
    if (within(p, mx + nx * 0.15, mz + nz * 0.15)) { nx = -nx; nz = -nz }
    const wall = pen.wall(a, b, nx, nz, (n * 0.37 + e * 0.21) % 1), { at, put, face, slab, pierced } = wall
    const toStatue = [72 - mx, 2037.2 - mz], facing = toStatue[0] * nx + toStatue[1] * nz
    const open = !blocked(mx + nx * 2, mz + nz * 2), front = open && (street(mx, mz, nx, nz) || (facing > 0.6 * Math.hypot(...toStatue) && Math.hypot(...toStatue) < 34)) && length > 2
    for (const q of [at(0, 0), at(length, 0), at(length, height), at(0, 0), at(length, height), at(0, height)]) solid.push(q[0], q[1] + pen.lift(q[0], q[2]), q[2])
    const foot = dim(d.paint, 0.6), low = dim(d.paint, 0.92), high = d.paint
    /** A picture out of a sheet of them, on the wall's own plane or before it. */
    const picture = (s: Surface, u0: number, u1: number, y0: number, y1: number, out: number, col: number, row: number, cols: number, rows: number, k = 1, high2 = 1) => {
      const [cu, cv, cw, ch] = [col / cols, 1 - (row + 1) / rows, 1 / cols, 1 / rows], c: RGBA = [k, k, k, 1]
      pen.quad(s, [at(u0, y0, out), at(u1, y0, out), at(u1, y1, out), at(u0, y1, out)], [[cu, cv + ch * (1 - high2)], [cu + cw, cv + ch * (1 - high2)], [cu + cw, cv + ch], [cu, cv + ch]], [c, c, c, c])
    }
    const hang = (kind: Hanging, u0: number, u1: number, y: number, drop: number, out: number) => {
      // As many repeats as keep the strings their own width.
      const wide = kind === 'garments' ? 2.2 : 1.7, runs = Math.max(1, Math.round((u1 - u0) / wide)), w = (u1 - u0) / runs
      for (let i = 0; i < runs; i++) picture('hang', u0 + i * w, u0 + (i + 1) * w, y - drop, y, out, HANGINGS.indexOf(kind), 0, 4, 1)
    }

    const bays = Math.max(1, Math.round(length / d.bay)), bay = length / bays
    // ---------------------------------------------------------------- ground floor
    const shops: { u0: number; u1: number; y0: number; y1: number; what: 'open' | 'glass' | 'roll' | 'door' | 'craft'; room: Room; i: number }[] = []
    if (front) for (let i = 0; i < bays; i++) {
      const r = hash(n + i * 3, e, 3), craft = d.craft !== undefined && hash(n + i, e, 9) < d.craft
      const what = craft ? 'craft' : length < 3 ? 'door' : r < 0.34 ? 'open' : r < 0.68 ? 'glass' : r < 0.93 ? 'roll' : 'door'
      const side = what === 'door' ? Math.max(0.3, bay / 2 - 0.65) : d.columns ? 0.42 : 0.24
      shops.push({ u0: i * bay + side, u1: (i + 1) * bay - side, y0: craft ? 0.78 : what === 'open' || what === 'door' ? 0.14 : 0.3, y1: craft ? 2.45 : what === 'door' ? 2.4 : 2.75, what, room: d.rooms[Math.floor(hash(n + i, e, 5) * d.rooms.length)], i })
    }
    const low1: Hole[] = shops
    if (front) pierced(d.surface, 0, d.first, low1, foot, low, 0.24)
    else { face(d.surface, 0, length, 0, 1.4, 0, foot, low); face(d.surface, 0, length, 1.4, d.first, 0, low, low) }
    drawFoot(pen, wall, land, n + e, { room, ledge: front ? 0.46 : open ? 0.2 : 0, doors: shops.map((s) => [(s.u0 + s.u1) / 2, Math.min(1.6, s.u1 - s.u0)]) })
    if (open) slab(d.surface === 'brick' ? 'concrete' : d.surface, 0, length, 0, 0.13, front ? 0.34 : 0.06, tint('#a89f90', 0.9))
    for (const s of shops) {
      const { u0, u1, y0, y1, what, room, i } = s, u = (u0 + u1) / 2, w = u1 - u0, k = ROOMS.indexOf(room), g = hash(n + i, e, 21)
      if (what === 'roll') {
        put('roll', u, (y0 + y1) / 2, -0.2, w, y1 - y0, 1, pick(['#5f7a6c', '#c9c4b8', '#8a7a66', '#6f8494'], g))
        put('box', u, y1 - 0.1, -0.1, w, 0.2, 0.2, '#6a655c')
      } else if (what === 'door') {
        put('box', u, (y0 + y1) / 2, -0.2, w, y1 - y0, 0.06, W.kind === 'louvre' || W.kind === 'sash' ? '#5b3524' : '#7a5a3a')
        for (const q of [-0.25, 0.25]) for (const y of [0.75, 1.75]) put('box', u + q * w, y, -0.16, w * 0.36, 0.72, 0.04, '#6e4630')
        put('box', u, (y0 + y1) / 2, -0.15, 0.04, y1 - y0, 0.05, '#2e1b10')
      } else {
        // The room: its picture on the back wall, and the floor, ceiling and sides of the way in.
        const deep = 0.95, side: RGBA = [0.17, 0.13, 0.09, 1], black: RGBA = [0.05, 0.04, 0.03, 1]
        picture('room', u0, u1, y0, y1, -deep, k % ROOM_COLS, Math.floor(k / ROOM_COLS), ROOM_COLS, ROOM_ROWS, 1, Math.min(1, (y1 - y0) / 2.6))
        pen.quad('dark', [at(u0, y0, -0.24), at(u0, y0, -deep), at(u0, y1, -deep), at(u0, y1, -0.24)], [[0, 0], [1, 0], [1, 1], [0, 1]], [side, black, black, side])
        pen.quad('dark', [at(u1, y0, -deep), at(u1, y0, -0.24), at(u1, y1, -0.24), at(u1, y1, -deep)], [[0, 0], [1, 0], [1, 1], [0, 1]], [black, side, side, black])
        pen.quad('dark', [at(u0, y0, -0.2), at(u1, y0, -0.2), at(u1, y0, -deep), at(u0, y0, -deep)], [[0, 0], [1, 0], [1, 1], [0, 1]], [side, side, side, side])
        pen.quad('dark', [at(u0, y1, -deep), at(u1, y1, -deep), at(u1, y1, -0.2), at(u0, y1, -0.2)], [[0, 0], [1, 0], [1, 1], [0, 1]], [black, black, side, side])
        put('lit', u, y1 - 0.12, -0.6, w * 0.6, 0.07, 1)
        if (what === 'glass') {
          const frame = pick(['#2a2522', '#5b3524', '#8b8f92'], hash(n, i, 22)), panes = Math.max(2, Math.round(w / 0.95))
          for (let q = 0; q <= panes; q++) put('box', u0 + 0.03 + ((w - 0.06) * q) / panes, (y0 + y1) / 2, -0.1, 0.055, y1 - y0, 0.08, frame)
          for (const y of [y0 + 0.03, y1 - 0.5, y1 - 0.03]) put('box', u, y, -0.1, w, 0.055, 0.08, frame)
          // On show behind the glass.
          for (let q = 0; q < Math.floor(w / 0.42); q++) put('goods', u0 + 0.28 + q * 0.42, y0 + 0.1 + hash(q, i) * 0.12, -0.42, 0.28, 0.2 + hash(q, i) * 0.24, 0.26, pick(['#a8483a', '#c9a24a', '#3d6a8a', '#d8d0c0', '#5a7a4a', '#6a3f5a'], hash(q, n, i)))
        } else if (what === 'open') {
          // A counter, and wares hung in the way in.
          put('box', u + w * 0.12, y0 + 0.45, -0.55, w * 0.6, 0.9, 0.36, '#6b4a30')
          put('box', u + w * 0.12, y0 + 0.92, -0.55, w * 0.64, 0.05, 0.44, '#8a6442')
          for (let q = 0; q < 4; q++) put('goods', u - w * 0.1 + q * w * 0.14, y0 + 1.02, -0.52, 0.2, 0.16, 0.2, pick(['#c9a24a', '#a8483a', '#3d6a8a', '#d8d0c0'], hash(q, i, n)))
          if (room === 'clothes' || room === 'masks') { hang('garments', u0, u0 + w * 0.34, y1, 1.5, -0.12); hang('garments', u1 - w * 0.26, u1, y1, 1.35, -0.12) }
          else if (g < 0.5) hang('cloths', u0, u0 + w * 0.22, y1, 1.1, -0.1)
          if (room === 'grocery') for (let q = 0; q < 3; q++) { put('crate', u - w * 0.3 + q * 0.62, 0.13, 0.12); for (let j = 0; j < 7; j++) put('goods', u - w * 0.3 + q * 0.62 + (hash(j, q) - 0.5) * 0.3, 0.6, 0.12 + (hash(q, j) - 0.5) * 0.16, 0.1, 0.1, 0.1, ['#c5382c', '#e08a2a', '#5f9440'][q]) }
        } else {
          // Craft shops: a low brick counter with pots along it, and strings of malas across the way in.
          slab('wood', u0 - 0.12, u1 + 0.12, y0 - 0.02, y0 + 0.08, 0.46, tint('#8a5f3e', 1.1))
          slab('brick', u0 - 0.05, u1 + 0.05, 0.1, y0 - 0.02, 0.36, dim(d.surface === 'brick' ? d.paint : DARK, 1.05))
          for (let q = 0; q < Math.floor(w / 0.3); q++) {
            const z = hash(q, i, n), c = pick(['#ffd0ac', '#e8b28c', '#ffe0c4', '#cf9a78'], z)
            if (z < 0.82) put('pot', u0 + 0.2 + q * 0.3, y0 + 0.08, 0.2 + hash(i, q) * 0.1, 0.55 + z * 0.35, 0.55 + z * 0.5, 0.55 + z * 0.35, c)
          }
          for (const q of [u0 + 0.05, u1 - 0.05]) { put('box', q, (y0 + y1) / 2, 0, 0.14, y1 - y0, 0.18, '#3d2416'); put('box', q, y1 - 0.14, 0.03, 0.26, 0.16, 0.22, '#4d2e1c') }
          put('box', u, y1 + 0.06, 0.03, w + 0.3, 0.16, 0.24, '#3d2416')
          hang('malas', u0 + 0.12, u1 - 0.12, y1, 0.75 + g * 0.4, -0.04)
        }
      }
      // Above the shop: a garland, an awning, and its board.
      if (what === 'craft' || (g < 0.3 && what !== 'door' && d.top === 'eaves')) hang('marigold', u0 - 0.06, u1 + 0.06, y1 + 0.24, 0.52, 0.2)
      else if (what !== 'door' && what !== 'roll' && g > 0.3 && g < 0.78) {
        const colour = pick(['#1f6a45', '#1f6a45', '#b3322a', '#1f6a45', '#1d5c3c', '#8a2a24'], hash(i, n, 7)), aw = w + 0.2
        put('stripe', u, y1 + 0.2, 0.04, aw, 1, 1, colour)
        put('stripe', u + aw / 14, y1 + 0.2, 0.04, aw, 1, 1, '#ece6d6')
      }
      if (what !== 'door' && (what !== 'craft' || g < 0.4)) {
        const b1 = pick(BOARDS[room], hash(i, e, n)), y = y1 + (what === 'craft' ? 0.3 : 0.24), top = Math.min(y + (what === 'craft' ? 0.4 : 0.66), d.first - 0.12), inset = d.columns ? 0.36 : 0.1
        const half = Math.min((bay - inset * 2) / 2, (top - y) * 3.1)
        slab('dark', u - half - 0.03, u + half + 0.03, y - 0.03, top + 0.03, 0.12, [0.03, 0.03, 0.03, 1])
        picture('board', u - half, u + half, y, top, 0.135, b1 % BOARD_COLS, Math.floor(b1 / BOARD_COLS), BOARD_COLS, BOARD_ROWS)
        pen.shade([at(u - half, y - 0.3, 0.012), at(u + half, y - 0.3, 0.012), at(u + half, y, 0.012), at(u - half, y, 0.012)], [0, 0, 0.4, 0.4])
      }
    }

    // ---------------------------------------------------------------- upper floors
    const count = open && length > 1.8 ? Math.max(1, Math.round(length / (d.columns || d.grooves ? bay : Math.max(2.1, W.w + 1.2)))) : 0, step = length / Math.max(1, count)
    for (let f = 1; f < d.floors; f++) {
      const y = d.first + (f - 1) * d.storey, sill = y + (d.storey - W.h) * 0.46
      const holes: Hole[] = Array.from({ length: count }, (_, i) => ({ u0: (i + 0.5) * step - W.w / 2, u1: (i + 0.5) * step + W.w / 2, y0: sill, y1: sill + W.h })).filter((h) => h.u0 > 0.12 && h.u1 < length - 0.12)
      pierced(d.surface, y, y + d.storey, holes, low, high, 0.2)
      if (open) slab(d.surface === 'brick' ? 'concrete' : d.surface, 0, length, y - 0.1, y + 0.08, 0.13, d.trim)
      for (const [i, h] of holes.entries()) {
        const u = (h.u0 + h.u1) / 2, my = sill + W.h / 2, r = hash(n + i, e, f + 30)
        if (W.kind === 'louvre') { put('louvre', u, my, -0.16, W.w, W.h, 1, W.frame); for (const s of [-1, 1]) slab(d.surface, u + s * (W.w / 2 + 0.08) - 0.08, u + s * (W.w / 2 + 0.08) + 0.08, sill, sill + W.h, 0.06, d.trim) }
        else {
          if (W.pane && r < 0.7) put('box', u, my, -0.2, W.w, W.h, 0.02, W.pane)
          else put(r > 0.8 ? 'lit' : 'glass', u, my, -0.21, W.w, W.h, 1)
          put(W.kind === 'sash' ? 'sash' : W.kind === 'carved' ? 'lattice' : 'slide', u, my, -0.15, W.w, W.h, 1, W.frame)
          if (W.kind === 'grill') put('grill', u, my, -0.12, W.w, W.h, 1, '#3a3632')
        }
        // Shutters folded back against the wall; one here and there half closed.
        if (W.leaves) for (const s of [-1, 1]) put('box', u + s * (W.w / 2 + W.w * 0.22), my, 0.04, W.w * 0.42, W.h, 0.05, W.leaves)
        if (W.kind === 'carved') { for (const s of [-1, 1]) put('box', u + s * (W.w / 2 + 0.05), my, 0.05, 0.12, W.h + 0.1, 0.16, W.frame); put('box', u, sill + W.h + 0.09, 0.09, W.w + 0.7, 0.16, 0.26, W.frame); put('box', u, sill - 0.09, 0.09, W.w + 0.5, 0.14, 0.26, W.frame) }
        else if (W.over === 'pediment') {
          put('pediment', u, sill + W.h + 0.1, 0, W.w + 0.2, 1, 1, '#e6dcc6')
          for (const s of [-1, 1]) slab('concrete', u + s * (W.w / 2 + 0.09) - 0.09, u + s * (W.w / 2 + 0.09) + 0.09, sill, sill + W.h, 0.08, d.trim)
          slab('concrete', u - W.w / 2 - 0.28, u + W.w / 2 + 0.28, sill - 0.14, sill, 0.18, d.trim)
          for (const s of [-1, 1]) put('box', u + s * W.w * 0.42, sill - 0.24, 0.07, 0.14, 0.2, 0.13, '#e6dcc6')
        } else {
          slab('concrete', u - W.w / 2 - 0.12, u + W.w / 2 + 0.12, sill - 0.1, sill, 0.14, d.trim)
          if (W.over === 'ledge') slab('concrete', u - W.w / 2 - 0.16, u + W.w / 2 + 0.16, sill + W.h + 0.04, sill + W.h + 0.16, d.surface === 'concrete' ? 0.3 : 0.18, d.trim)
        }
        // Air conditioners, and small boards for the offices upstairs.
        if (front && r < 0.07 && W.kind !== 'louvre') put('ac', u + W.w * 0.2, sill - 0.45, 0, 1, 1, 1)
        else if (front && r > 0.9) { const s = Math.floor(hash(i, f, n) * 24), y0 = sill - 0.62; picture('board', u - 0.95, u + 0.95, y0, y0 + 0.36, 0.16, s % BOARD_COLS, Math.floor(s / BOARD_COLS), BOARD_COLS, BOARD_ROWS); put('box', u, y0 + 0.18, 0.08, 1.94, 0.4, 0.14, '#2b2622') }
      }
    }
    if (d.floors < 2) return
    // Columns against the wall, on plinths, with leafy capitals simplified to three steps.
    if (d.columns && open && length > 3) for (let i = 0; i <= bays; i++) {
      const u = Math.max(0.24, Math.min(length - 0.24, i * bay)), c = d.trim, top = height - 0.35
      slab('plaster', u - 0.27, u + 0.27, 0, 0.55, 0.3, dim(c, 0.85))
      slab('plaster', u - 0.2, u + 0.2, 0.55, top - 0.5, 0.19, c)
      for (const s of [-0.11, 0, 0.11]) slab('plaster', u + s - 0.03, u + s + 0.03, 0.7, top - 0.6, 0.225, c, 0.19)
      for (const [k, wide] of [0.22, 0.27, 0.33].entries()) slab('plaster', u - wide, u + wide, top - 0.5 + k * 0.16, top - 0.36 + k * 0.16, 0.2 + k * 0.05, c)
      for (const s of [-1, 1]) for (const k of [0, 1]) put('box', u + s * (0.12 + k * 0.1), top - 0.34 + k * 0.16, 0.26 + k * 0.04, 0.12, 0.14, 0.07, '#e9e4d8', 0.35)
    }
    if (d.grooves && open) for (let y = 0.6; y < height - 0.4; y += 0.6) if (y > d.first || !front) {
      // Only between the windows, where the wall is bare.
      const f = Math.floor((y - d.first) / d.storey), sill = d.first + f * d.storey + (d.storey - W.h) * 0.46, cuts = y > sill - 0.2 && y < sill + W.h + 0.3 && count ? Array.from({ length: count }, (_, i) => [(i + 0.5) * step - W.w - 0.1, (i + 0.5) * step + W.w + 0.1]) : []
      let u = 0
      for (const [x0, x1] of [...cuts, [length, length]]) { if (x0 - u > 0.15) pen.shade([at(u, y, 0.012), at(x0, y, 0.012), at(x0, y + 0.045, 0.012), at(u, y + 0.045, 0.012)], [0.34, 0.34, 0.34, 0.34]); u = x1 }
    }
    if (front && hash(n, e, 40) < 0.7) put('pipe', length - 0.16, 0, 0.02, 1.2, height, 1.2)

    // ---------------------------------------------------------------- the top of the wall
    if (d.top === 'eaves') {
      const y = height
      slab('wood', 0, length, y - 0.2, y - 0.02, 0.16, tint('#6b4630', 1))
      if (open) for (let u = 0.45; u < length - 0.2; u += 1.25) { put('strut', u, y - 0.42, 0.34, 0.09, 1.05, 0.1, '#5a3826', 0.75); put('strut', u, y + 0.02, 0.42, 0.08, 0.1, 0.86, '#5a3826') }
    } else {
      slab(d.surface === 'brick' ? 'concrete' : d.surface, -0.04, length + 0.04, height - 0.34, height - 0.18, 0.16, d.trim)
      slab(d.surface === 'brick' ? 'concrete' : d.surface, -0.08, length + 0.08, height - 0.18, height + 0.04, 0.34, d.trim)
      // Small blocks under the cornice.
      if (open && d.surface !== 'concrete') for (let u = 0.2; u < length; u += 0.55) put('box', u, height - 0.25, 0.23, 0.16, 0.13, 0.13, d.surface === 'brick' ? '#d8cdb6' : '#e6e1d5')
      if (d.top === 'balustrade' && open) { const runs = Math.max(1, Math.round(length)); for (let i = 0; i < runs; i++) put('baluster', ((i + 0.5) * length) / runs, height + 0.04, 0.06, length / runs, 0.95, 1, '#ece8dc'); for (let i = 0; i <= bays; i++) put('box', Math.max(0.15, Math.min(length - 0.15, i * bay)), height + 0.5, 0.06, 0.3, 1, 0.3, '#ece8dc') }
      else { face(d.surface, 0, length, height + 0.04, height + 0.9, 0, high, high); slab('concrete', 0, length, height + 0.86, height + 0.98, 0.07, d.trim) }
      pen.shade([at(0, height - 1.1, 0.013), at(length, height - 1.1, 0.013), at(length, height - 0.34, 0.013), at(0, height - 0.34, 0.013)], [0, 0, 0.35, 0.35])
    }
  })

  // ------------------------------------------------------------------ roof
  const cx = p.reduce((s, q) => s + q[0] / p.length, 0), cz = p.reduce((s, q) => s + q[1] / p.length, 0)
  pen.lid('concrete', p, height + 0.02, tint('#a8a194', 0.8))
  const slopes = d.top === 'eaves' ? oldRoof(p, height + 0.05) : null, tone: RGBA = [0.95, 0.72, 0.6, 1]
  if (slopes) for (const [a, b, c, e] of slopes) {
    const wide = Math.hypot(b[0] - a[0], b[2] - a[2]) / 2, deep = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / 2
    pen.quad('tiles', [a, b, c, e], [[0, 0], [wide, 0], [c === e ? wide / 2 : wide, deep], [c === e ? wide / 2 : 0, deep]], [tone, tone, tone, tone])
  } else if (d.top === 'eaves') {
    // Too broad for one ridge: a skirt of tiles round the edge.
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], inn = (q: P2, k: number, y: number): V => [q[0] + (cx - q[0]) * k, y, q[1] + (cz - q[1]) * k], q: [V, V, V, V] = [inn(b, -0.07, height), inn(a, -0.07, height), inn(a, 0.35, height + 1.5), inn(b, 0.35, height + 1.5)], w = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2
      const area = p.reduce((s, r, k) => { const t = p[(k + 1) % p.length]; return s + r[0] * t[1] - t[0] * r[1] }, 0)
      pen.quad('tiles', area > 0 ? q : [q[1], q[0], q[3], q[2]], [[0, 0], [w, 0], [w * 0.7, 1.5], [w * 0.3, 1.5]], [tone, tone, tone, tone]) })
  } else if (within(p, cx, cz)) {
    pen.place('tank', cx + 1.5, height, cz + 1, 0.4, 1, 1, 1, '#1d1f23')
    pen.place('box', cx - 1.5, height + 1.2, cz, 0.13, 3.2, 2.4, 2.6, '#c9b9a0')
    pen.place('box', cx - 1.5, height + 2.46, cz, 0.13, 3.7, 0.14, 3.1, '#8a5a48')
    if (d.floors > 3) pen.place('solar', cx + 3.4, height, cz - 0.6, 0.13)
  }
}

// ------------------------------------------------------------------------ what lines the street
/** The two building lines, east to west; `side` is 1 where the street lies to the south of the line. */
const LINES: { line: P2[]; side: 1 | -1 }[] = [
  { line: [[50, 2029.2], [40.9, 2028.3], [13.3, 2025.3], [-16, 2022], [-23.2, 2022.8], [-46.5, 2020.5]], side: 1 },
  { line: [[54, 2047.4], [23.8, 2043.6], [7.5, 2041.7], [-16.7, 2038.6]], side: -1 },
  { line: [[-33, 2034.3], [-52.4, 2033.8], [-57.4, 2032], [-66, 2031.6]], side: -1 },
]
export interface Item { kind: 'lamp' | 'mast' | 'planter'; x: number; z: number; /** Facing the street */ turn: number; /** Room it takes */ r: number }
export const GANGA_ITEMS: Item[] = LINES.flatMap(({ line, side }, l) => {
  const out: Item[] = []
  let gone = 0
  const next = { lamp: 9 + l * 5, mast: side > 0 ? 14 : 999, planter: 3 + l * 2 }, every = { lamp: 19, mast: 26, planter: 7.5 }
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uz = (b[1] - a[1]) / d
    // Going west the street is on the left hand from the north side, on the right from the south.
    const nx = side > 0 ? uz : -uz, nz = side > 0 ? -ux : ux
    for (const kind of ['lamp', 'mast', 'planter'] as const) while (next[kind] <= gone + d) {
      const t = next[kind] - gone, off = kind === 'planter' ? 0.75 : kind === 'lamp' ? 2.3 : 2.7
      out.push({ kind, x: a[0] + ux * t + nx * off, z: a[1] + uz * t + nz * off, turn: Math.atan2(nx, nz), r: kind === 'planter' ? 0.95 : 0.4 })
      next[kind] += every[kind]
    }
    gone += d
  }
  return out.filter((o, i) => !out.some((q, j) => j < i && Math.hypot(q.x - o.x, q.z - o.z) < q.r + o.r))
})
export const gangaBusy = (x: number, z: number) => x > -80 && x < 60 && z > 2015 && z < 2050 && GANGA_ITEMS.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.35)

/** Sets out the lamps, poles, wires and flowers that stand in one square of the map. */
export function lineGanga(pen: Pen, [x0, z0, x1, z1]: [number, number, number, number], wire: (a: V, b: V, sag: number) => void) {
  const here = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1, { place, built } = pen
  const masts = GANGA_ITEMS.filter((o) => o.kind === 'mast')
  GANGA_ITEMS.forEach((o, i) => {
    if (!here(o.x, o.z)) return
    if (o.kind === 'lamp') { place('lamppost', o.x, 0.05, o.z, o.turn); place('lampglass', o.x, 0.05, o.z, o.turn); built.poles.push([o.x, o.z]) }
    else if (o.kind === 'planter') {
      place('stand', o.x, 0.06, o.z, o.turn)
      for (let k = -1; k <= 1; k++) {
        const x = o.x + Math.cos(o.turn) * k * 0.52, z = o.z - Math.sin(o.turn) * k * 0.52, s = 1.15 + hash(i, k) * 0.2
        place('pot', x, 0.44, z, 0, s, s * 0.95, s, pick(['#ffd9b8', '#f4c4a0', '#ffe6cc'], hash(k, i)))
        place('leafy', x, 0.44 + 0.26 * s, z, hash(i, k + 5) * 6.28, s, s, s, pick(['#4f8a35', '#3f7a30', '#639a3c'], hash(i, k + 9)))
      }
      built.poles.push([o.x, o.z])
    } else {
      place('mast', o.x, 0, o.z, o.turn + Math.PI / 2)
      for (let k = 0; k < 11; k++) place('coil', o.x + (hash(i, k) - 0.5) * 0.34, 4.9 + k * 0.15, o.z + (hash(k, i) - 0.5) * 0.34, hash(k, i, 2) * 3, 0.55 + hash(i, k, 3) * 0.6, 0.5 + hash(i, k, 4) * 0.55, 1, '#ffffff', hash(k, i, 6) * 0.8 - 0.4)
      place('box', o.x, 3.9, o.z, o.turn, 0.42, 0.55, 0.3, '#8d9490')
      built.poles.push([o.x, o.z])
      const later = masts[masts.indexOf(o) + 1]
      if (later) for (let k = 0; k < 8; k++) { const s = (hash(k, 1) - 0.5) * 1.1, y = k < 4 ? 7.45 + (k % 2) * 0.5 : 5 + k * 0.22; wire([o.x, y, o.z + s], [later.x, y + (hash(k, i) - 0.5) * 0.2, later.z + s], 0.3 + hash(i, k) * 0.45) }
      // Drops across the street to the other side.
      for (let k = 0; k < 4; k++) wire([o.x, 6.6, o.z], [o.x + (hash(i, k, 8) - 0.5) * 16, 5.2 + hash(k, i, 8) * 1.6, o.z + Math.cos(o.turn) * 11.6], 0.35 + hash(k, i) * 0.4)
    }
  })
}
