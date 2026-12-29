// Turns one square of OpenStreetMap outlines into streets close up: walls, fronts, roofs, temples,
// wires and clutter. Plain data only. The city has flat concrete roofs and shops; round the old
// squares there is brick, tiled eaves, carved wood and temples.
import { Color, ShapeUtils, Vector2 } from 'three'
import type { Network } from '../../shared/network'
import { SCALE, SIGN_COLS, SIGN_ROWS, type Part, type Surface } from './kit'

/** A building in game coordinates; kind 1 is a temple */
export interface House { p: [number, number][]; levels: number; kind: number }
/** Side of one square, metres: four to a file each way */
export const TILE = 120
type V = [number, number, number]
type RGBA = [number, number, number, number]
export interface Soup { pos: number[]; uv: number[]; col: number[] }
export interface Placed { x: number; y: number; z: number; turn: number; sx: number; sy: number; sz: number; color: string; tilt: number }
export interface Tile { surfaces: Partial<Record<Surface, Soup>>; parts: Partial<Record<Part, Placed[]>> }
export interface Spot { x: number; z: number; turn: number }
export interface Built { tile: Tile; solid: number[]; wires: number[]; poles: [number, number][]; shops: Spot[] }

const hash = (a: number, b: number, c = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s) }
const pick = <T,>(list: T[], r: number) => list[Math.floor(r * list.length) % list.length]
const tint = (hex: string, shade = 1): RGBA => { const c = new Color(hex); return [c.r * shade, c.g * shade, c.b * shade, 1] }

const PLASTER = ['#e9dcc0', '#d99a80', '#d8b46a', '#9fbab4', '#e6e2d8', '#b9c4a0', '#c9a3a0', '#a9b7c9']
const FRAMES = ['#4a2c1a', '#2f4858', '#e8e2d2', '#5d2f22', '#2d5a45', '#6d6a66']
const CLOTH = ['#b3262a', '#14407c', '#1d6a45', '#d18a12', '#6b2f6f', '#8a8478']
const GOODS = ['#8e4a42', '#3f627a', '#a8904a', '#6a4a70', '#4a7052', '#a86f42', '#b9b6ae', '#7a5a46', '#9a5a6e', '#3a3f48', '#8a8272']
const CARVED = ['#3a2416', '#4a2c18', '#5a3620']
const FLAGS = ['#2a62b8', '#e8e8e4', '#c4302b', '#2f8f4e', '#e8c22c']

/** What the Blender models change: ground a monument stands on, and New Road's fronts. */
export interface Replaced { covered(x: number, z: number): boolean; newRoad(x: number, z: number): boolean; paved(x: number, z: number): boolean; /** Grounds with no street poles, wires or drains */ grounds?(x: number, z: number): boolean; fronts?(x: number, z: number): boolean }
const NOTHING: Replaced = { covered: () => false, newRoad: () => false, paved: () => false }
/** New Road as photographed in 2026: cream fronts, dark green windows. */
const CREAM = ['#f3eee1', '#ece5d4', '#f7f3ea', '#e4dcc8']
/** Brick warmed toward red, for the few brick walls on the square. */
const WARM_BRICK = '#ffe0d0'
/** Painted fronts seen round Basantapur in the photos; which house wears which is not known. */
const SQUARE_PAINT = ['#efe6d2', '#f4f0e6', '#e0b4a2', '#b9cbb4', '#eed9a8', '#d8d2c6']

/** `area` is the square, `ground` the height of the land at any spot, `chains` the roads that cross it. */
export function buildBlock(net: Network, houses: House[], chains: number[], area: [number, number, number, number], ground: (x: number, z: number) => number, newarAt: (x: number, z: number) => boolean, models: Replaced = NOTHING): Built {
  const tile: Tile = { surfaces: {}, parts: {} }
  const solid: number[] = [], wires: number[] = [], poles: [number, number][] = [], shops: Spot[] = []
  const tileAt = (_x: number, _z: number) => tile
  const soup = (t: Tile, s: Surface) => (t.surfaces[s] ??= { pos: [], uv: [], col: [] })
  /** Corners anticlockwise as seen from the front. */
  // A house stands level on one height; what lies on the ground follows it point by point.
  let level: number | null = null
  const lift = (x: number, z: number) => level ?? ground(x, z)
  const quad = (t: Tile, s: Surface, p: [V, V, V, V], uv: [number, number][], col: RGBA[]) => {
    const out = soup(t, s)
    for (const i of [0, 1, 2, 0, 2, 3]) { out.pos.push(p[i][0], p[i][1] + lift(p[i][0], p[i][2]), p[i][2]); out.uv.push(...uv[i]); out.col.push(...col[i]) }
  }
  const place = (part: Part, x: number, y: number, z: number, turn: number, sx = 1, sy = 1, sz = 1, color = '#ffffff', tilt = 0) =>
    (tileAt(x, z).parts[part] ??= []).push({ x, y: y + lift(x, z), z, turn, sx, sy, sz, color, tilt })
  const shade = (t: Tile, p: [V, V, V, V], a: [number, number, number, number]) => quad(t, 'shade', p, [[0, 0], [1, 0], [1, 1], [0, 1]], a.map((k) => [0.02, 0.015, 0.01, k]) as RGBA[])

  const roadDistance = (x: number, z: number) => net.nearest(x, z, 1)?.dist ?? 99
  const inPolygon = (x: number, z: number, p: [number, number][]) => p.reduce((odd, a, i) => {
    const b = p[(i + 1) % p.length]
    return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd
  }, false)

  // ---------------------------------------------------------------- buildings
  houses.forEach((building) => {
    const p = building.p
    // The same house looks the same whoever builds it.
    const n = Math.abs(Math.round(p[0][0] * 7 + p[0][1] * 13))
    const newar = newarAt(p[0][0], p[0][1])
    const centre = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0])
    const t = tileAt(centre[0], centre[1])
    const r = (k: number) => hash(n, k)
    // Its lowest corner: on a slope the uphill side sits a little into the bank.
    level = Math.min(...p.map(([x, z]) => ground(x, z)))
    if (building.kind === 1) return temple(p, building.levels, r)
    const fresh = models.newRoad(centre[0], centre[1])
    /** Does the wall from a to b look out on the square? */
    const onSquare = (a: number[], b: number[]) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (length < 2.5 || !models.fronts) return false
      let nx = (b[1] - a[1]) / length, nz = -(b[0] - a[0]) / length
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
      if (inPolygon(mx + nx * 0.15, mz + nz * 0.15, p)) { nx = -nx; nz = -nz }
      return [2, 5, 9, 14].some((d) => models.fronts!(mx + nx * d, mz + nz * d))
    }
    const facing = p.map((a, e) => onSquare(a, p[(e + 1) % p.length]))
    const fronted = facing.some(Boolean)
    // The rows just behind show over the roofs and down the gaps, so they are coloured the same way.
    const around = fronted || (!!models.fronts && [18, 36].some((d) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => models.fronts!(centre[0] + Math.cos((k * Math.PI) / 4) * d, centre[1] + Math.sin((k * Math.PI) / 4) * d))))
    // Fresh orange tiles and red terraces shout from above: every roof is weathered, no two alike.
    const aged = 0.5 + r(19) * 0.2
    const roofShade: RGBA = [aged, aged * (0.98 + r(20) * 0.12), aged * (0.95 + r(21) * 0.15), 1]
    // Round the square the houses are mostly painted; brick is the odd one among them.
    const [brick, old, concrete] = around ? [0.2, 0.2, 0.2] : newar ? [0.5, 0.88, 0.9] : [0.3, 0.4, 0.55]
    const houseStyle: Surface = fresh ? 'plaster' : r(1) < brick ? 'brick' : r(1) < old ? 'oldbrick' : r(1) < concrete ? 'concrete' : 'plaster'
    const housePaint = fresh ? pick(CREAM, r(2)) : houseStyle === 'plaster' ? pick(around ? SQUARE_PAINT : PLASTER, r(2)) : houseStyle === 'concrete' ? '#d8d4cc' : around ? WARM_BRICK : '#ffffff'
    // Newar windows are dark carved wood.
    const houseFrame = fresh ? '#1f4d38' : newar ? pick(CARVED, r(3)) : pick(FRAMES, r(3))
    const floors = Math.min(newar ? 5 : 9, building.levels || (newar ? 2 + Math.floor(r(4) * 2.4) : fresh ? 4 + Math.floor(r(4) * 2) : 3 + Math.floor(r(4) * 3)))
    // The old houses round the square are not all of one floor height.
    const storey = fronted ? 2.6 + r(17) * 0.5 : 2.9
    const height = 3.3 + (floors - 1) * storey
    const shutters = newar || r(5) < 0.3
    const balconies = !fresh && r(6) < (newar ? 0.2 : 0.55)

    // A long front on the square is drawn as several narrow houses, each with its own face.
    const walls = p.flatMap((a, side) => {
      const b = p[(side + 1) % p.length]
      const pieces = facing[side] ? Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6.5)) : 1
      const at = (k: number) => [a[0] + ((b[0] - a[0]) * k) / pieces, a[1] + ((b[1] - a[1]) * k) / pieces]
      return Array.from({ length: pieces }, (_, k) => ({ a: at(k), b: at(k + 1), side, k }))
    })

    walls.forEach(({ a, b, side, k }) => {
      const front = facing[side]
      /** Tells this wall's details from the next one's. */
      const e = front ? side * 31 + k * 7 : side
      const pickStyle = hash(n, e, 61)
      const style: Surface = !front ? houseStyle : pickStyle < 0.2 ? 'brick' : 'plaster'
      const paint = !front ? housePaint : style === 'plaster' ? pick(SQUARE_PAINT, hash(n, e, 62)) : WARM_BRICK
      // Dark carved wood on the square; here and there painted green.
      const frame = !front ? houseFrame : style === 'plaster' && hash(n, e, 63) < 0.2 ? '#2d5a45' : pick(CARVED, hash(n, e, 64))
      /** Tiles on struts, or a flat terrace: the skyline goes up and down. */
      const terrace = front && hash(n, e, 90) < 0.4
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (length < 0.4) return
      let nx = (b[1] - a[1]) / length, nz = -(b[0] - a[0]) / length
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
      if (inPolygon(mx + nx * 0.15, mz + nz * 0.15, p)) { nx = -nx; nz = -nz }
      // Along the wall from its left end, as seen from outside.
      const ux = nz, uz = -nx
      const left = (a[0] - mx) * ux + (a[1] - mz) * uz < 0 ? a : b
      const turn = Math.atan2(nx, nz)
      const at = (u: number, y: number, out = 0): V => [left[0] + ux * u + nx * out, y, left[1] + uz * u + nz * out]
      const put = (part: Part, u: number, y: number, out: number, sx = 1, sy = 1, sz = 1, color = '#ffffff', tilt = 0) => {
        const [x, , z] = at(u, y, out)
        place(part, x, y, z, turn, sx, sy, sz, color, tilt)
      }
      /** A wall rectangle, textured by the metre. */
      const face = (s: Surface, u0: number, u1: number, y0: number, y1: number, out: number, low: RGBA, high = low) => {
        const k = SCALE[s], o = (n * 0.37) % 1
        quad(t, s, [at(u0, y0, out), at(u1, y0, out), at(u1, y1, out), at(u0, y1, out)], [[u0 / k + o, y0 / k], [u1 / k + o, y0 / k], [u1 / k + o, y1 / k], [u0 / k + o, y1 / k]], [low, low, high, high])
      }
      /** A block standing out from the wall: front, top, underside and ends. */
      const slab = (s: Surface, u0: number, u1: number, y0: number, y1: number, d: number, color: RGBA) => {
        const k = SCALE[s], uv = (w: number, h: number): [number, number][] => [[0, 0], [w / k, 0], [w / k, h / k], [0, h / k]]
        const dim: RGBA = [color[0] * 0.55, color[1] * 0.55, color[2] * 0.55, 1]
        face(s, u0, u1, y0, y1, d, color)
        quad(t, s, [at(u0, y1, d), at(u1, y1, d), at(u1, y1, 0), at(u0, y1, 0)], uv(u1 - u0, d), [color, color, color, color])
        quad(t, s, [at(u0, y0, 0), at(u1, y0, 0), at(u1, y0, d), at(u0, y0, d)], uv(u1 - u0, d), [dim, dim, dim, dim])
        quad(t, s, [at(u0, y0, 0), at(u0, y0, d), at(u0, y1, d), at(u0, y1, 0)], uv(d, y1 - y0), [color, color, color, color])
        quad(t, s, [at(u1, y0, d), at(u1, y0, 0), at(u1, y1, 0), at(u1, y1, d)], uv(d, y1 - y0), [color, color, color, color])
      }

      // The wall: grimy and shaded near the ground, cleaner higher up.
      // The plaster picture is grey: the square's pale paints are turned up, or they look like mud.
      // Brick too is lifted: in shade it was close to black.
      const bright = !around ? 1 : style === 'plaster' ? 1.45 : style === 'brick' ? 1.5 : 1
      face(style, 0, length, 0, 1.3, 0, tint(paint, 0.5 * bright), tint(paint, 0.88 * bright))
      face(style, 0, length, 1.3, height, 0, tint(paint, 0.88 * bright), tint(paint, 1.04 * bright))
      for (const q of [at(0, 0), at(length, 0), at(length, height), at(0, 0), at(length, height), at(0, height)]) solid.push(q[0], q[1] + lift(q[0], q[2]), q[2])
      // Old town brick has a moulded course at each floor, as the palace does.
      if (newar && (style === 'brick' || style === 'oldbrick')) for (let y = 3.2; y < height - 1; y += storey) {
        slab(style, 0, length, y - 0.06, y + 0.02, 0.07, tint(paint, 1.1 * bright))
        slab(style, 0, length, y + 0.02, y + 0.09, 0.12, tint(paint, 1.22 * bright))
      }
      // Parapet, and a dirty line where the rain runs off it.
      slab('concrete', 0, length, height, height + 0.16, 0.18, tint('#c9c2b4'))
      face(style, 0, length, height + 0.16, height + 0.85, 0, tint(paint, 0.95 * bright))
      shade(t, [at(0, height - 0.9, 0.012), at(length, height - 0.9, 0.012), at(length, height, 0.012), at(0, height, 0.012)], [0, 0, 0.28, 0.28])
      // Contact shade on the ground.
      shade(t, [at(-0.15, 0.04, 0.75), at(length + 0.15, 0.04, 0.75), at(length + 0.15, 0.04, 0), at(-0.15, 0.04, 0)], [0, 0, 0.5, 0.5])

      const street = front || roadDistance(mx + nx * 1.2, mz + nz * 1.2) < 7.5
      // Fewer shops in the old squares, but most ground floors on Basantapur's trade.
      const trading = street && (!newar || front || hash(n, e, 5) < 0.55)
      if (length < 1.7) return
      const bays = Math.max(1, Math.floor(length / (street ? 2.3 : 2.9)))
      const bay = length / bays

      // ---- ground floor ----
      if (trading) {
        for (let i = 0; i < bays; i++) {
          const u = (i + 0.5) * bay, w = Math.min(bay - 0.28, 2.6), q = hash(n, e, i)
          // New Road's shops are brightly lit after dark, shuttered or not.
          if (fresh) put('lit', u, 2.34, 0.05, w, 0.14, 1)
          if (q < 0.34) {
            put('roll', u, 1.2, 0.035, w, 2.3, 1, '#ffffff')
          } else if (q < 0.84) {
            // An open shop: a dark room with goods on shelves and a step.
            face('dark', u - w / 2, u + w / 2, 0.05, 2.4, 0.012, [0.018, 0.013, 0.009, 1], [0.05, 0.036, 0.022, 1])
            for (const [row, y] of [0.55, 1.15, 1.75].entries()) {
              put('box', u, y - 0.16, 0.09, w - 0.2, 0.04, 0.16, '#5a3d28')
              // Folded cloth and boxes, in uneven stacks.
              for (let k = 0; k < Math.floor(w / 0.42); k++) {
                const g = hash(n * 31 + i, e * 17 + k, row)
                const stack = g < 0.85 ? 1 + Math.floor(g * 5) : 0
                for (let s = 0; s < stack; s++) put('goods', u - w / 2 + 0.3 + k * 0.42 + (hash(k, s) - 0.5) * 0.05, y - 0.105 + s * 0.072, 0.09, 0.34 - hash(s, k) * 0.1, 0.066, 0.15, pick(GOODS, hash(n + k, s, row)))
              }
            }
            // Shawls and bags hung up round the doorway.
            for (let k = 0; k < 6; k++) {
              const g = hash(n + k, e, i)
              if (g < 0.6) put('cloth', u - w / 2 + 0.1 + k * ((w - 0.2) / 5), 2.36, 0.05, 0.24 + g * 0.12, 1, 0.9 + g * 0.6, pick(GOODS, g * 11.1), 1.19)
            }
            if (shops.length < 400) { const [x, , z] = at(u, 0, 0.32); shops.push({ x, z, turn }) }
          } else {
            face('wood', u - 0.55, u + 0.55, 0.05, 2.25, 0.02, tint('#8a6a52', 0.8), tint('#a88468'))
            put('frame', u, 1.15, 0.01, 0.98, 2.2, 1, frame)
          }
          // Signboard over the bay.
          if (q < 0.92) {
            const k = Math.floor(hash(n, i, e) * SIGN_COLS * SIGN_ROWS)
            const cu = (k % SIGN_COLS) / SIGN_COLS, cv = 1 - (Math.floor(k / SIGN_COLS) + 1) * (96 / 960)
            const half = Math.min(bay - 0.1, 2.5) / 2, y = 2.5 + hash(i, n) * 0.08
            quad(t, 'sign', [at(u - half, y, 0.16), at(u + half, y, 0.16), at(u + half, y + 0.62, 0.16), at(u - half, y + 0.62, 0.16)],
              [[cu, cv], [cu + 0.25, cv], [cu + 0.25, cv + 0.1], [cu, cv + 0.1]], [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]])
            put('box', u, y + 0.31, 0.08, half * 2 + 0.05, 0.66, 0.14, '#2b2622')
            shade(t, [at(u - half, y - 0.45, 0.022), at(u + half, y - 0.45, 0.022), at(u + half, y, 0.022), at(u - half, y, 0.022)], [0, 0, 0.42, 0.42])
          }
          // Awnings out over the shop, and wares set down before it.
          if (front && q < 0.84) {
            if (hash(n, e, i + 41) < 0.65) put('cloth', u, 2.44, 0.16, Math.min(bay - 0.12, 2.5), 1, 1.35, pick(CLOTH, hash(i, e, n + 3)))
            for (let k = 0; k < 3; k++) {
              const g = hash(n + k, e + 5, i), x = u - 0.7 + k * 0.62
              if (g < 0.22) put('crate', x, 0, 0.55 + g)
              else if (g < 0.4) put('sack', x, 0, 0.5 + (g - 0.2), 1, 1, 1, pick(['#b7a27c', '#d8d0bc', '#8d7b5c'], g * 40))
              else if (g < 0.55) { put('pot', x, 0, 0.55); put('bush', x, 0, 0.55) }
            }
          }
          if (!front && hash(n, e, i + 40) < 0.2) put('cloth', u, 2.45, 0.14, Math.min(bay - 0.15, 2.4), 1, 1, pick(CLOTH, hash(i, e, n)))
          // Clutter against the wall between doorways.
          const c = hash(n, e, i + 80), cu = i * bay + 0.18
          if (c < 0.09) { put('gas', cu, 0, 0.2); if (c < 0.04) put('gas', cu + 0.36, 0, 0.2) }
          else if (c < 0.17) { put('crate', cu, 0, 0.22); if (c < 0.13) put('crate', cu + 0.03, 0.42, 0.22) }
          else if (c < 0.25) put('sack', cu, 0, 0.22, 1, 1, 1, pick(['#b7a27c', '#d8d0bc', '#8d7b5c'], c * 40))
          else if (c < 0.33) { put('pot', cu, 0, 0.22); put('bush', cu, 0, 0.22) }
        }
        // Signs that stick out over the street.
        for (let u = 1.2 + r(8) * 2; u < length - 0.5; u += 4.2) {
          if (hash(n, e, u) > 0.55) continue
          const k = Math.floor(hash(u, n) * SIGN_COLS * SIGN_ROWS)
          const cu = (k % SIGN_COLS) / SIGN_COLS, cv = 1 - (Math.floor(k / SIGN_COLS) + 1) * (96 / 960)
          const y = 3.5 + hash(u, e) * 1.1
          quad(t, 'sign', [at(u, y, 0.08), at(u, y, 0.98), at(u, y + 0.42, 0.98), at(u, y + 0.42, 0.08)],
            [[cu, cv], [cu + 0.25, cv], [cu + 0.25, cv + 0.1], [cu, cv + 0.1]], [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]])
          put('box', u, y + 0.46, 0.5, 0.04, 0.05, 1, '#2b2622')
        }
      }

      // ---- upper floors ----
      for (let f = 1; f < floors; f++) {
        const y = 3.3 + (f - 1) * storey
        if (front) slab('wood', 0, length, y - 0.11, y + 0.09, 0.14, tint(frame, 1.1))
        else slab(style === 'plaster' ? 'plaster' : 'concrete', 0, length, y - 0.08, y + 0.08, 0.1, tint(style === 'plaster' ? frame : '#cfc8ba'))
        // Strings of bulbs along the fronts, lit after dark.
        if (fresh && street) put('lit', length / 2, y - 0.14, 0.13, length - 0.2, 0.08, 1)
        const balcony = street && (balconies || (front && r(6) < 0.75)) && f < 4 && hash(n, e, f + 20) < (front ? 0.45 : 0.6) && length > 2.6
        if (balcony) {
          slab('concrete', 0.15, length - 0.15, y - 0.06, y + 0.1, 0.62, tint('#c4bdb0'))
          shade(t, [at(0.15, y - 0.8, 0.014), at(length - 0.15, y - 0.8, 0.014), at(length - 0.15, y - 0.08, 0.014), at(0.15, y - 0.08, 0.014)], [0, 0, 0.4, 0.4])
          const metal = pick(['#2a2a2c', '#3e5a62', '#7a2f26', '#cfc9bb'], r(9))
          const runs = Math.max(1, Math.round(length - 0.4))
          for (let i = 0; i < runs; i++) put('rail', 0.2 + ((i + 0.5) * (length - 0.4)) / runs, y + 0.1, 0.58, (length - 0.4) / runs, 0.9, 1, metal)
          // Washing and pots out on the rail.
          for (let i = 0; i < runs; i++) {
            const g = hash(n + i, f, e)
            if (g < 0.07) put('cloth', 0.5 + i, y + 1.0, 0.6, 0.42, 1, 0.75, pick(GOODS, g * 60), 1.1)
            else if (g < 0.22) { put('pot', 0.5 + i, y + 0.1, 0.4); put('bush', 0.5 + i, y + 0.1, 0.4) }
          }
        }
        // One floor carries a long carved window across the middle, as Newar fronts do.
        const long = front && !balcony && f === (floors > 2 ? 2 : 1) && length > 4.5 && hash(n, e, 55) < 0.75 ? Math.min(3.4, length * 0.55) : 0
        if (long) {
          const wy = y + 1.4, h = 1.45, middle = length / 2
          put('glass', middle, wy, 0, long, h, 1)
          for (let i = 0; i < 3; i++) put('frame', middle + (i - 1) * (long / 3), wy, 0.02, long / 3, h, 1, frame)
          put('box', middle, wy + h / 2 + 0.13, 0.17, long + 0.8, 0.17, 0.34, '#3a2416')
          put('box', middle, wy - h / 2 - 0.1, 0.19, long + 0.6, 0.14, 0.38, '#3a2416')
          for (const s of [-1, 1]) put('box', middle + s * (long / 2 + 0.16), wy, 0.12, 0.22, h + 0.1, 0.24, '#3a2416')
          for (let i = 0; i <= 3; i++) put('strut', middle - long / 2 + (long * i) / 3, wy - h / 2 - 0.34, 0.14, 0.08, 0.42, 0.08, '#3a2416', 0.7)
        }
        const tall = front ? pick([1.05, 1.25, 1.45], hash(n, e, f + 70)) : 1.3
        const broad = front ? 0.8 + hash(n, e, f + 80) * 0.3 : 1
        for (let i = 0; i < bays; i++) {
          const u = (i + 0.5) * bay, g = hash(n, e * 13 + i, f)
          if (long && Math.abs(u - length / 2) < long / 2 + 0.75) continue
          if (g > (street ? 0.93 : 0.66)) continue
          const door = balcony && i % 2 === 0
          const h = door ? 2.05 : tall, wy = door ? y + 1.13 : y + 1.42
          const w = Math.min(bay - 0.6, street ? 1.35 : 1.05) * broad
          put(g < 0.3 ? 'lit' : 'glass', u, wy, 0, w, h, 1)
          put('frame', u, wy, 0, w, h, 1, frame)
          if ((shutters || (front && hash(n, i, f) < 0.45)) && street && !door) put('leaves', u, wy, 0, w, h / 1.05, 1)
          if (front) {
            // A surround standing out from the wall, so that the pane sits back in shadow.
            const stone = '#4a2f20'
            const top = wy + h / 2, foot = wy - h / 2
            put('box', u, top + 0.11, 0.13, w + 0.62, 0.14, 0.26, stone)
            put('box', u, foot - 0.08, 0.13, w + 0.3, 0.1, 0.26, stone)
            for (const side of [-1, 1]) put('box', u + side * (w / 2 + 0.09), wy, 0.09, 0.12, h + 0.08, 0.18, stone)
            shade(t, [at(u - w / 2, top - 0.32, 0.028), at(u + w / 2, top - 0.32, 0.028), at(u + w / 2, top, 0.028), at(u - w / 2, top, 0.028)], [0, 0, 0.55, 0.55])
          }
          if (street && g > 0.8 && !door) put('ac', u + 0.1, y + 0.45, 0, 1, 1, 1)
        }
      }
      if (street && r(10 + e) < 0.5) put('pipe', 0.12, 0, 0, 1, height, 1)
      // Carved windows downstairs where there is no shop, and a tiled eave all round the top.
      if (newar) {
        if (!trading) for (let i = 0; i < bays; i++) {
          const u = (i + 0.5) * bay
          if (hash(n, e, i + 3) < 0.6) { put('glass', u, 1.6, 0, 0.8, 0.9, 1); put('frame', u, 1.6, 0, 0.8, 0.9, 1, frame) }
          else { face('wood', u - 0.5, u + 0.5, 0.05, 2.1, 0.02, tint('#6a4a36', 0.8), tint('#8a6248')); put('frame', u, 1.08, 0.01, 0.9, 2.1, 1, frame) }
        }
        if (terrace) {
          // A railing round the roof, and behind it a room or a water tank.
          const runs = Math.max(1, Math.round(length))
          for (let i = 0; i < runs; i++) put('rail', ((i + 0.5) * length) / runs, height + 0.85, -0.05, length / runs, 0.75, 1, '#2a2a2c')
          if (hash(n, e, 91) < 0.6) {
            const wide = Math.min(3.6, length * 0.6), mid = length / 2 + (hash(n, e, 92) - 0.5) * (length - wide)
            put('box', mid, height + 1.25, -1.9, wide, 2.3, 2.4, pick(SQUARE_PAINT, hash(n, e, 93)))
            put('box', mid, height + 2.47, -1.8, wide + 0.4, 0.14, 2.8, '#5e453a')
            for (const s of [-1, 1]) put('glass', mid + s * wide * 0.22, height + 1.35, -0.68, 0.7, 0.9, 1)
          } else put('tank', length * 0.3, height, -1.4, 1, 1, 1, '#1d1f23')
          return
        }
        const eave = height + 0.8, top = height + 1.7
        const roof: [V, V, V, V] = [at(-0.3, eave, 0.6), at(length + 0.3, eave, 0.6), at(length, top, -0.7), at(0, top, -0.7)]
        quad(t, 'tiles', roof, [[0, 0], [length / 2, 0], [length / 2, 0.8], [0, 0.8]], [roofShade, roofShade, roofShade, roofShade])
        quad(t, 'dark', [at(-0.3, eave, 0), at(length + 0.3, eave, 0), at(length + 0.3, eave, 0.6), at(-0.3, eave, 0.6)], [[0, 0], [1, 0], [1, 1], [0, 1]], [[0.05, 0.03, 0.02, 1], [0.05, 0.03, 0.02, 1], [0.05, 0.03, 0.02, 1], [0.05, 0.03, 0.02, 1]])
        slab('wood', 0, length, eave - 0.14, eave, 0.14, tint('#7a5640'))
        for (let u = 0.5; u < length - 0.3; u += 1.1) put('strut', u, height + 0.48, 0.26, 0.09, 0.75, 0.09, '#4a2f1e', 0.7)
      }
    })

    // ---- roof ----
    const contour = p.map(([x, z]) => new Vector2(x, z))
    for (const tri of ShapeUtils.triangulateShape(contour, [])) {
      const [i, j, k] = tri
      // Facing up, whichever way round the outline was drawn.
      const up = (p[j][1] - p[i][1]) * (p[k][0] - p[i][0]) - (p[j][0] - p[i][0]) * (p[k][1] - p[i][1]) > 0
      const out = soup(t, 'concrete')
      for (const v of up ? [i, j, k] : [i, k, j]) { out.pos.push(p[v][0], height + lift(p[v][0], p[v][1]), p[v][1]); out.uv.push(p[v][0] / 3.5, p[v][1] / 3.5); out.col.push(...tint('#b9b2a4', 0.85)) }
    }
    if (inPolygon(centre[0], centre[1], p)) {
      if (!newar && r(11) < 0.75) place('tank', centre[0], height, centre[1], r(12) * 6, 1, 1, 1, pick(['#1d1f23', '#e8e6df', '#1d1f23'], r(13)))
      // A stair room, and rods left for the next floor.
      if (newar) return
      if (r(14) < 0.6) place('box', centre[0] + 1.4, height + 1.1, centre[1] + 0.9, r(15), 2, 2.2, 1.7, pick(PLASTER, r(16)))
      else for (let k = 0; k < 6; k++) place('pipe', centre[0] - 1 + (k % 3), height, centre[1] - 0.6 + Math.floor(k / 3) * 1.2, 0, 0.6, 1.1, 0.6)
    }
  })

  // ---------------------------------------------------------------- temples
  /** A pagoda on a stepped plinth, filling the outline OpenStreetMap gives. */
  function temple(p: [number, number][], levels: number, r: (k: number) => number) {
    // Square it to its longest wall.
    let angle = 0, longest = 0
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], d = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (d > longest) { longest = d; angle = Math.atan2(b[1] - a[1], b[0] - a[0]) }
    })
    const c = Math.cos(angle), s = Math.sin(angle)
    const us = p.map(([x, z]) => x * c + z * s), vs = p.map(([x, z]) => -x * s + z * c)
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2
    const x = cu * c - cv * s, z = cu * s + cv * c
    const W = Math.min(u1 - u0, 20), D = Math.min(v1 - v0, 20)
    if (W < 1.5 || D < 1.5) return
    const t = tileAt(x, z)
    const corner = (hu: number, hv: number, y: number): V => [x + hu * c - hv * s, y, z + hu * s + hv * c]
    const white = (k: number): RGBA => [k, k, k, 1]
    /** Four sloping or upright sides between two rectangles. */
    const ring = (surface: Surface, low: [number, number, number], high: [number, number, number], shade: number, bump = false) => {
      const signs: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
      signs.forEach((a, i) => {
        const b = signs[(i + 1) % 4]
        const q: [V, V, V, V] = [corner(b[0] * low[0], b[1] * low[1], low[2]), corner(a[0] * low[0], a[1] * low[1], low[2]), corner(a[0] * high[0], a[1] * high[1], high[2]), corner(b[0] * high[0], b[1] * high[1], high[2])]
        const k = SCALE[surface], run = Math.hypot(q[1][0] - q[0][0], q[1][2] - q[0][2]) / k, rise = Math.max(Math.hypot(q[3][1] - q[0][1], low[0] - high[0]), 0.1) / k
        quad(t, surface, q, [[0, 0], [run, 0], [run, rise], [0, rise]], [white(shade * 0.85), white(shade * 0.85), white(shade), white(shade)])
        if (bump) for (const v of [q[0], q[1], q[2], q[0], q[2], q[3]]) solid.push(v[0], v[1] + lift(v[0], v[2]), v[2])
      })
    }
    const lid = (surface: Surface, hu: number, hv: number, y: number, shade: number) =>
      quad(t, surface, [corner(-hu, hv, y), corner(hu, hv, y), corner(hu, -hv, y), corner(-hu, -hv, y)], [[0, 0], [hu, 0], [hu, hv], [0, hv]], [white(shade), white(shade), white(shade), white(shade)])

    const tiers = levels >= 4 ? Math.min(5, levels) : Math.max(W, D) > 7 ? 3 : 2
    // Plinth steps.
    const steps = tiers >= 4 ? 5 : Math.max(W, D) > 7 ? 3 : 1
    let y = 0
    for (let k = 0; k < steps; k++) {
      const grow = 0.45 * (steps - k) / steps
      const hu = (W / 2) * (0.85 + grow * 0.5), hv = (D / 2) * (0.85 + grow * 0.5)
      ring('oldbrick', [hu, hv, y], [hu, hv, y + 0.6], 0.85, true)
      lid('paving', hu, hv, y + 0.6, 0.8)
      y += 0.6
    }
    let hu = (W / 2) * 0.62, hv = (D / 2) * 0.62
    const yaw = -angle
    for (let k = 0; k < tiers; k++) {
      const tall = k ? 1.5 : 3
      ring('brick', [hu, hv, y], [hu, hv, y + tall], 1, !k)
      // Carved door and windows on the sides.
      for (const side of [0, 1, 2, 3]) {
        const out = side % 2 ? hu + 0.02 : hv + 0.02, along = side % 2 ? hv : hu
        const a = yaw + (side * Math.PI) / 2
        const count = k ? Math.max(1, Math.floor(along / 0.8)) : 1
        for (let i = 0; i < count; i++) {
          const off = ((i + 0.5) / count - 0.5) * along * 1.5
          const wx = x + Math.sin(a) * out + Math.cos(a) * off, wz = z + Math.cos(a) * out - Math.sin(a) * off
          const w = k ? 0.6 : Math.min(1.4, along), h = k ? 0.7 : 2.1
          place(k ? 'glass' : 'box', wx, y + h / 2 + (k ? 0.4 : 0), wz, a, w, h, k ? 1 : 0.08, k ? '#ffffff' : '#3a2416')
          place('frame', wx, y + h / 2 + (k ? 0.4 : 0), wz, a, w, h, 1, '#4a2c18')
        }
      }
      y += tall
      // A deep tiled roof with struts holding it, rising to the next storey.
      const eu = hu + 1.3 - k * 0.12, ev = hv + 1.3 - k * 0.12
      const nu = k === tiers - 1 ? 0.15 : hu * 0.72, nv = k === tiers - 1 ? 0.15 : hv * 0.72
      ring('dark', [hu, hv, y + 0.02], [eu, ev, y - 0.12], 0.06)
      ring('wood', [eu, ev, y - 0.12], [eu, ev, y + 0.04], 0.7)
      ring('tiles', [eu, ev, y + 0.04], [nu, nv, y + (k === tiers - 1 ? 2.1 : 1.05)], 1)
      for (const side of [0, 1, 2, 3]) {
        const out = side % 2 ? hu + 0.45 : hv + 0.45, along = side % 2 ? hv : hu
        const a = yaw + (side * Math.PI) / 2
        for (let off = -along + 0.25; off <= along - 0.2; off += 0.9) place('strut', x + Math.sin(a) * out + Math.cos(a) * off, y - 0.45, z + Math.cos(a) * out - Math.sin(a) * off, a, 0.11, 1.15, 0.11, r(3) < 0.5 ? '#4a2c18' : '#6e2a1e', 0.75)
        // Little hanging cloth along the lowest eave.
        if (!k) for (let off = -along - 1; off <= along + 1; off += 0.5) place('flag', x + Math.sin(a) * (out + 0.82) + Math.cos(a) * off, y - 0.1, z + Math.cos(a) * (out + 0.82) - Math.sin(a) * off, a, 1, 0.7, 1, Math.round(off * 2) % 2 ? '#b3262a' : '#e8c22c')
      }
      y += k === tiers - 1 ? 2.1 : 1.05
      hu *= 0.72
      hv *= 0.72
    }
    place('finial', x, y - 0.1, z, 0, 1 + tiers * 0.12, 1 + tiers * 0.12, 1 + tiers * 0.12)
  }

  // ---------------------------------------------------------------- ground
  level = null
  const [x0, z0, x1, z1] = area
  const STEP = 4
  for (let x = x0; x < x1 - 1; x += STEP) for (let z = z0; z < z1 - 1; z += STEP) {
    // Old brick underfoot round the squares, clear of the roads.
    if (!newarAt(x + 2, z + 2) || roadDistance(x + 2, z + 2) < 5 || [[0, 0], [STEP, 0], [0, STEP], [STEP, STEP]].every(([a, b]) => models.paved(x + a, z + b))) continue
    const k = 0.72 + 0.24 * hash(Math.floor(x / STEP), Math.floor(z / STEP))
    const corner: [number, number][] = [[x, z + STEP], [x + STEP, z + STEP], [x + STEP, z], [x, z]]
    quad(tile, 'brick', corner.map(([a, b]) => [a, -0.02, b]) as [V, V, V, V], corner.map(([a, b]) => [a / SCALE.brick, -b / SCALE.brick]), corner.map(() => [k, k * 0.95, k * 0.9, 1]))
  }
  // No drains, poles or wires where a monument stands, in the grounds of public buildings or along New Road.
  const bare = (x: number, z: number) => models.covered(x, z) || models.newRoad(x, z) || models.paved(x, z) || !!models.grounds?.(x, z)
  /** On the carriageway of any road, this one or one that joins it. */
  const onRoad = (x: number, z: number) => net.lowest(x, z, 0) < Infinity
  // Open drains down both sides of every road.
  for (const c of chains) {
    const { points, half } = net.chains[c]
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i]
      if ((a[0] + b[0]) / 2 < x0 || (a[0] + b[0]) / 2 >= x1 || (a[2] + b[2]) / 2 < z0 || (a[2] + b[2]) / 2 >= z1 || bare((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)) continue
      const d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, rx = -(b[2] - a[2]) / d, rz = (b[0] - a[0]) / d
      for (const s of [-1, 1]) {
        const e = (f: number, o: number): V => [a[0] + (b[0] - a[0]) * f + rx * o, 0.022, a[2] + (b[2] - a[2]) * f + rz * o]
        const [l, r] = s > 0 ? [s * (half - 0.02), s * (half + 0.18)] : [s * (half + 0.18), s * (half - 0.02)]
        // In short lengths, so a drain stops at the edge of a road that joins and not across it.
        const pieces = Math.max(1, Math.ceil(d / 1.5))
        for (let k = 0; k < pieces; k++) {
          const f = k / pieces, g = (k + 1) / pieces
          const clear = [f, (f + g) / 2, g].every((t) => { const [x, , z] = e(t, s * (half + 0.18)); return !onRoad(x, z) })
          if (clear) shade(tile, [e(f, l), e(f, r), e(g, r), e(g, l)], [0.65, 0.65, 0.65, 0.65])
        }
      }
    }
  }

  // ---------------------------------------------------------------- poles, wires and prayer flags
  const inside = (x: number, z: number) => houses.some((b) => inPolygon(x, z, b.p))
  const here = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1 && !bare(x, z)
  const wire = (a: V, b: V, sag: number) => {
    let last = a
    for (let k = 1; k <= 8; k++) {
      const f = k / 8
      const q: V = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(Math.PI * f) * sag, a[2] + (b[2] - a[2]) * f]
      wires.push(last[0], last[1] + lift(last[0], last[2]), last[2], q[0], q[1] + lift(q[0], q[2]), q[2])
      last = q
    }
  }
  chains.forEach((c) => {
    const chain = net.chains[c]
    if (chain.half < 2) return
    const pts = chain.points
    // Main roads carry their wires down one side, the left of travel; lanes are strung to and fro.
    const major = (chain.cls ?? 0) >= 2
    let since = 14, flags = 30, before: V | null = null, side = major ? -1 : c % 2 ? 1 : -1
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]
      const d = Math.hypot(b[0] - a[0], b[2] - a[2])
      if (!d) continue
      const rx = -(b[2] - a[2]) / d, rz = (b[0] - a[0]) / d
      since += d
      flags += d
      if (since > 17) {
        const x = b[0] + rx * side * (chain.half + 0.14), z = b[2] + rz * side * (chain.half + 0.14)
        if (!here(x, z)) since = 0
        else if (!inside(x, z) && !onRoad(x, z)) {
          since = 0
          place('pole', x, 0, z, 0)
          poles.push([x, z])
          if (hash(i, c) < 0.3) place('box', x, 5, z, Math.atan2(rx, rz), 0.55, 0.7, 0.35, '#66706a')
          for (let k = 0; k < 3; k++) if (hash(i, c, k) < 0.6) place('coil', x + rx * 0.04, 4.6 + k * 0.45, z + rz * 0.04, hash(k, i) * 3, 1, 0.8, 1)
          const top: V = [x, 6.8, z]
          if (before) for (let k = 0; k < 9; k++) {
            const h = hash(i, k, c)
            wire([before[0] + (h - 0.5) * 0.25, 4.7 + k * 0.24, before[2]], [x + (hash(k, c) - 0.5) * 0.25, 4.7 + ((k + Math.floor(h * 3)) % 9) * 0.24, z], 0.12 + h * 0.5)
          }
          // Drops across the street and into the houses.
          for (let k = 0; k < 5; k++) {
            const h = hash(c, i, k + 5), reach = chain.half + 0.3
            const over = k % 2 && !major ? -side : side
            wire(top, [b[0] + rx * over * reach + (h - 0.5) * 9 * rz, 3.4 + h * 3, b[2] + rz * over * reach - (h - 0.5) * 9 * rx], 0.2 + h * 0.4)
          }
          before = top
          if (!major) side = -side
        }
      }
      if (flags > 46 && chain.half > 2.4 && !major) {
        flags = 0
        if (!here(b[0], b[2])) continue
        const reach = chain.half + 0.25, turn = Math.atan2(b[0] - a[0], b[2] - a[2])
        const from: V = [b[0] - rx * reach, 5.8, b[2] - rz * reach], to: V = [b[0] + rx * reach, 6.3, b[2] + rz * reach]
        wire(from, to, 0.45)
        for (let k = 1; k < 16; k++) {
          const f = k / 16
          place('flag', from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f - Math.sin(Math.PI * f) * 0.45, from[2] + (to[2] - from[2]) * f, turn, 1, 1, 1, FLAGS[k % 5])
        }
      }
    }
  })

  return { tile, solid, wires, poles, shops }
}
