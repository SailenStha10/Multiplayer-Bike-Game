// Shops along the foot of a house: open rooms with their goods, glass fronts and shutters, under boards
// and awnings, with wares set out before them. The pictures are painted in shopart.ts.
import { hash, pick } from './dwelling'
import { EVERYDAY, SIGN_COLS, SIGN_ROWS, type Surface } from './kit'
import { tint, type Hole, type Pen, type RGBA, type Wall } from './pen'
import { BOARD_COLS, BOARD_ROWS, BOARDS, HANGINGS, ROOM_COLS, ROOM_ROWS, ROOMS, type Hanging, type Room } from './shopart'

export interface Bay extends Hole { what: 'open' | 'glass' | 'roll' | 'door'; room: Room }
export interface Row {
  n: number; e: number; bays: number; frame: string; /** New Road's, brightly lit */ fresh: boolean; /** Wares set out in front */ market: boolean; tourist: boolean
  /** Where the first sign sticks out */ first: number
  /** Openings really cut in the wall; without them the shop is drawn on its face */ deep?: Bay[]
  /** How far the stone ledge before the shops stands out: wares are set out on it */ ledge?: number
}
const GOODS = ['#a8483a', '#c9a24a', '#3d6a8a', '#d8d0c0', '#5a7a4a', '#6a3f5a', '#d07a3a']
const AWNING = ['#1f6a45', '#b3322a', '#1d4f8a', '#8a2a24', '#c98a1a', '#5a3a7a']
const SHUTTER = ['#5f7a6c', '#c9c4b8', '#8a9aa4', '#5f82a0', '#a8a49a', '#7a8f7a']
/** What is sold where most people pass, and in the lanes tourists walk. */
const USUAL: Room[] = ['grocery', 'grocery', 'clothes', 'clothes', 'shoes', 'pharmacy', 'jewellery', 'books', 'grocery', 'brass']
const TOURIST: Room[] = ['masks', 'brass', 'clothes', 'jewellery', 'books', 'clothes', 'masks', 'shoes']

/** What stands in each bay, and the opening it needs. */
export function shopBays(length: number, n: number, e: number, bays: number, side = 0.16, tourist = false): Bay[] {
  const bay = length / bays
  return Array.from({ length: bays }, (_, i) => {
    const q = hash(n, e, i), what = bays > 1 && q > 0.92 ? 'door' : q < 0.26 ? 'roll' : q < 0.72 ? 'open' : 'glass', half = what === 'door' ? Math.min(0.5, bay / 2 - side) : bay / 2 - side
    return { u0: (i + 0.5) * bay - half, u1: (i + 0.5) * bay + half, y0: what === 'glass' ? 0.34 : 0.14, y1: what === 'door' ? 2.25 : 2.42, what, room: pick(tourist ? TOURIST : USUAL, hash(n + i, e, 5)) }
  })
}

export function drawShops(pen: Pen, wall: Wall, { n, e, bays, frame, fresh, market, tourist, first, deep, ledge = 0 }: Row) {
  const { length, turn, at, put, slab } = wall, bay = length / bays, back = deep ? -0.85 : 0.014, inn = deep ? -0.15 : 0.03
  const sheet = (s: Surface, u0: number, u1: number, y0: number, y1: number, out: number, col: number, row: number, cols: number, rows: number) => {
    const u = col / cols, v = 1 - (row + 1) / rows, c: RGBA = [1, 1, 1, 1]
    pen.quad(s, [at(u0, y0, out), at(u1, y0, out), at(u1, y1, out), at(u0, y1, out)], [[u, v], [u + 1 / cols, v], [u + 1 / cols, v + 1 / rows], [u, v + 1 / rows]], [c, c, c, c])
  }
  const hang = (kind: Hanging, u0: number, u1: number, y: number, drop: number, out: number) => { const runs = Math.max(1, Math.round((u1 - u0) / (kind === 'garments' ? 2.2 : 1.7))), w = (u1 - u0) / runs; for (let i = 0; i < runs; i++) sheet('hang', u0 + i * w, u0 + (i + 1) * w, y - drop, y, out, HANGINGS.indexOf(kind), 0, 4, 1) }
  const list = deep ?? shopBays(length, n, e, bays, 0.16, tourist)
  list.forEach(({ u0, u1, y0, y1, what, room }, i) => {
    const u = (u0 + u1) / 2, w = u1 - u0, g = hash(n + i, e, 21), k = ROOMS.indexOf(room), my = (y0 + y1) / 2
    if (what === 'roll') {
      put('roll', u, my, inn, w, y1 - y0, 1, pick(SHUTTER, g))
      if (deep) put('box', u, y1 - 0.09, -0.06, w, 0.18, 0.16, '#6a655c')
    } else if (what === 'door') {
      put('box', u, my, inn, w, y1 - y0, 0.06, '#6b4a34')
      for (const s of [-0.24, 0.24]) for (const y of [0.32, 0.72]) put('box', u + s * w, y0 + (y1 - y0) * y, inn + 0.035, w * 0.36, (y1 - y0) * 0.32, 0.03, '#80593f')
    } else {
      if (what === 'open' && pen.built.sellers.length < 240) {
        // Whoever keeps the shop: just inside, to one side of the doorway, or before it where it is only drawn.
        const s = at(u + (g < 0.5 ? -1 : 1) * Math.min(0.55, w * 0.27), deep ? y0 : 0, deep ? -0.48 : ledge + 0.3), o = at(u, 0, 0), f = at(u, 0, 1)
        pen.built.sellers.push([s[0], s[1] + pen.lift(s[0], s[2]), s[2], Math.atan2(o[0] - f[0], o[2] - f[2])])
      }
      sheet('room', u0, u1, y0, y1, back, k % ROOM_COLS, Math.floor(k / ROOM_COLS), ROOM_COLS, ROOM_ROWS)
      if (deep) {
        const lit: RGBA = [0.17, 0.13, 0.09, 1], dim: RGBA = [0.05, 0.04, 0.03, 1], flat: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]
        pen.quad('dark', [at(u0, y0, -0.16), at(u0, y0, back), at(u0, y1, back), at(u0, y1, -0.16)], flat, [lit, dim, dim, lit])
        pen.quad('dark', [at(u1, y0, back), at(u1, y0, -0.16), at(u1, y1, -0.16), at(u1, y1, back)], flat, [dim, lit, lit, dim])
        pen.quad('dark', [at(u0, y0, -0.16), at(u1, y0, -0.16), at(u1, y0, back), at(u0, y0, back)], flat, [lit, lit, lit, lit])
        pen.quad('dark', [at(u0, y1, back), at(u1, y1, back), at(u1, y1, -0.16), at(u0, y1, -0.16)], flat, [dim, dim, lit, lit])
        put('lit', u, y1 - 0.12, -0.55, w * 0.6, 0.07, 1)
      }
      if (what === 'glass') {
        const panes = Math.max(2, Math.round(w / 0.95)), c = frame === '#2c6a45' ? '#2a2522' : pick(['#2a2522', '#5b3524', '#8b8f92'], g)
        for (let q = 0; q <= panes; q++) put('box', u0 + 0.03 + ((w - 0.06) * q) / panes, my, inn + 0.05, 0.05, y1 - y0, 0.07, c)
        for (const y of [y0 + 0.03, y1 - 0.45, y1 - 0.03]) put('box', u, y, inn + 0.05, w, 0.05, 0.07, c)
      } else if (deep) {
        put('box', u + w * 0.14, y0 + 0.42, -0.5, w * 0.55, 0.84, 0.34, '#6b4a30')
        put('box', u + w * 0.14, y0 + 0.87, -0.5, w * 0.6, 0.05, 0.42, '#8a6442')
        for (let q = 0; q < 3; q++) put('goods', u - w * 0.04 + q * w * 0.17, y0 + 0.97, -0.48, 0.2, 0.16, 0.2, pick(GOODS, hash(q, i, n)))
      }
      if (what === 'open') {
        if (room === 'clothes' || room === 'masks') { hang('garments', u0, u0 + w * 0.34, y1, 1.45, deep ? -0.06 : 0.1); hang('garments', u1 - w * 0.26, u1, y1, 1.3, deep ? -0.06 : 0.1) }
        else if (g < 0.4) hang('cloths', u0, u0 + w * 0.24, y1, 1.05, 0.08)
      }
      if (pen.built.shops.length < 400) { const [x, , z] = at(u, 0, 0.32 + ledge); pen.built.shops.push({ x, z, turn }) }
    }
    if (fresh) put('lit', u, 2.34, 0.05, w, 0.14, 1)
    // The board over the bay: some from the sheet of everyday signs, some in the big painted style.
    const top = 2.5, tall = 0.6
    if (what !== 'door') {
      const half = Math.min(bay - 0.14, 3.4) / 2
      slab('dark', u - half - 0.03, u + half + 0.03, top - 0.03, top + tall + 0.03, 0.14, [0.03, 0.03, 0.03, 1])
      if (hash(i, n, 61) < 0.62) { const b = pick(BOARDS[room], hash(i, e, n)); sheet('board', u - half, u + half, top, top + tall, 0.155, b % BOARD_COLS, Math.floor(b / BOARD_COLS), BOARD_COLS, BOARD_ROWS) }
      else { const b = tourist ? Math.floor(hash(n, i, e) * SIGN_COLS * SIGN_ROWS) : pick(EVERYDAY, hash(n, i, e)); sheet('sign', u - half, u + half, top, top + tall, 0.155, b % SIGN_COLS, Math.floor(b / SIGN_COLS), SIGN_COLS, 10) }
      pen.shade([at(u - half, top - 0.45, 0.022), at(u + half, top - 0.45, 0.022), at(u + half, top, 0.022), at(u - half, top, 0.022)], [0, 0, 0.42, 0.42])
    }
    // An awning, striped or a sheet of tin on brackets, and goods strung up under it.
    if (what === 'open' || what === 'glass') {
      const a = hash(n, e, i + 41)
      if (a < 0.4) { const c = pick(AWNING, hash(i, n, 7)), aw = w + 0.16; put('stripe', u, top, 0.05, aw, 0.95, 1, c); put('stripe', u + aw / 14, top, 0.05, aw, 0.95, 1, '#ece6d6') }
      else if (a < 0.62) { const c = tint(pick(['#8f9698', '#6f7f88', '#8a5a48'], g), 1.1), y = top - 0.02, q = [at(u0 - 0.1, y - 0.3, 1.05), at(u1 + 0.1, y - 0.3, 1.05), at(u1 + 0.1, y, 0.05), at(u0 - 0.1, y, 0.05)] as Parameters<Pen['quad']>[1], d = tint('#5a5e60', 0.6); pen.quad('tin', q, [[0, 0], [w / 1.4, 0], [w / 1.4, 0.75], [0, 0.75]], [c, c, c, c]); pen.quad('tin', [q[1], q[0], q[3], q[2]], [[0, 0], [w / 1.4, 0], [w / 1.4, 0.75], [0, 0.75]], [d, d, d, d]); if (g < 0.6) hang('cloths', u - w * 0.36, u + w * 0.36, y - 0.26, 0.42, 0.85) }
    }
    if (ledge > 0.4 && (market || hash(n, e, i + 33) < 0.35) && (what === 'open' || what === 'glass')) for (let q = 0; q < 3; q++) {
      const c = hash(n + q, e + 5, i), x = u - w * 0.36 + q * 0.4
      if (c < 0.2) { put('crate', x, 0, ledge - 0.26); for (let j = 0; j < 4; j++) put('goods', x + (hash(j, q) - 0.5) * 0.28, 0.46, ledge - 0.26 + (hash(q, j) - 0.5) * 0.24, 0.13, 0.12, 0.13, pick(room === 'grocery' ? ['#d06a2a', '#c8302a', '#5a9a3a', '#e0b030'] : GOODS, c * 5)) }
      else if (c < 0.36) put('sack', x, 0, ledge - 0.26, 1, 1, 1, pick(['#b7a27c', '#d8d0bc', '#8d7b5c'], c * 40))
      else if (c < 0.48) { put('pot', x, 0, ledge - 0.26, 1.2, 1.2, 1.2); put('bush', x, 0, ledge - 0.26, 1.2, 1.3, 1.2) }
      else if (c < 0.56) { put('drum', x, 0, ledge - 0.26, 0.34, 0.44, 0.34, pick(['#c43a3a', '#2a62a8', '#2d7a4a'], c * 30)) }
    }
    // Clutter against the wall between doorways.
    const c = ledge > 0.3 ? hash(n, e, i + 80) : 1, cu = i * bay + 0.18
    if (c < 0.09) { put('gas', cu, 0, 0.2); if (c < 0.04) put('gas', cu + 0.36, 0, 0.2) }
    else if (c < 0.17) { put('crate', cu, 0, 0.22); if (c < 0.13) put('crate', cu + 0.03, 0.42, 0.22) }
    else if (c < 0.33) { put('pot', cu, 0, 0.22); put('bush', cu, 0, 0.22) }
  })
  // Signs that stick out over the street: long ones hung upright, and small flat ones.
  for (let u = first; u < length - 0.5; u += 3.4) {
    const g = hash(n, e, u)
    if (g > 0.62) continue
    const b = pick(BOARDS[pick(tourist ? TOURIST : USUAL, hash(u, n))], g * 1.6), col = b % BOARD_COLS, row = Math.floor(b / BOARD_COLS), y = 3.45 + hash(u, e) * 0.7, c: RGBA = [1, 1, 1, 1]
    const [cu, cv, cw, ch] = [col / BOARD_COLS, 1 - (row + 1) / BOARD_ROWS, 1 / BOARD_COLS, 1 / BOARD_ROWS]
    const tall = g < 0.36, wide = tall ? 0.42 : 1.15, high = tall ? 2.1 : 0.3
    // Read upward along the board when it hangs upright.
    const l = cu + 0.004, r = cu + cw - 0.004, d = cv + 0.003, t = cv + ch - 0.003, uv: [number, number][] = tall ? [[l, t], [l, d], [r, d], [r, t]] : [[l, d], [r, d], [r, t], [l, t]], near = 0.12, far = near + wide
    pen.quad('board', [at(u + 0.03, y, far), at(u + 0.03, y, near), at(u + 0.03, y + high, near), at(u + 0.03, y + high, far)], uv, [c, c, c, c])
    pen.quad('board', [at(u - 0.03, y, near), at(u - 0.03, y, far), at(u - 0.03, y + high, far), at(u - 0.03, y + high, near)], uv, [c, c, c, c])
    put('box', u, y + high / 2, 0.12 + wide / 2, 0.05, high + 0.05, wide + 0.05, '#2b2622')
    put('box', u, y + high + 0.08, 0.35, 0.04, 0.04, 0.7, '#2b2622')
  }
}
