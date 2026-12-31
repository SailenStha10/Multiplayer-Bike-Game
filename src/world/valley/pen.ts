// What a street square is drawn with: walls by the metre, blocks standing out from them, repeated
// parts and soft shade. Plain data only.
import { Color, ShapeUtils, Vector2 } from 'three'
import type { Built, Soup, Tile } from './build'
import { SCALE, type Part, type Surface } from './kit'

export type V = [number, number, number]
export type RGBA = [number, number, number, number]
export const tint = (hex: string, shade = 1): RGBA => { const c = new Color(hex); return [c.r * shade, c.g * shade, c.b * shade, 1] }
/** A window or door let into a wall: from u0 to u1 along it and y0 to y1 up it */
export interface Hole { u0: number; u1: number; y0: number; y1: number }

export function makePen(ground: (x: number, z: number) => number) {
  const tile: Tile = { surfaces: {}, parts: {} }
  const built: Built = { tile, solid: [], wires: [], poles: [], shops: [], sellers: [] }
  const soup = (s: Surface): Soup => (tile.surfaces[s] ??= { pos: [], uv: [], col: [] })
  const pen = {
    built,
    // A house stands level on one height; what lies on the ground follows it point by point.
    level: null as number | null,
    lift: (x: number, z: number) => pen.level ?? ground(x, z),
    /** Corners anticlockwise as seen from the front. */
    quad(s: Surface, p: [V, V, V, V], uv: [number, number][], col: RGBA[]) {
      const out = soup(s)
      for (const i of [0, 1, 2, 0, 2, 3]) {
        out.pos.push(p[i][0], p[i][1] + pen.lift(p[i][0], p[i][2]), p[i][2])
        out.uv.push(uv[i][0], uv[i][1])
        out.col.push(col[i][0], col[i][1], col[i][2], col[i][3])
      }
    },
    place(part: Part, x: number, y: number, z: number, turn: number, sx = 1, sy = 1, sz = 1, color = '#ffffff', tilt = 0) {
      (tile.parts[part] ??= []).push({ x, y: y + pen.lift(x, z), z, turn, sx, sy, sz, color, tilt })
    },
    shade: (p: [V, V, V, V], a: [number, number, number, number]) => pen.quad('shade', p, [[0, 0], [1, 0], [1, 1], [0, 1]], a.map((k) => [0.02, 0.015, 0.01, k]) as RGBA[]),
    /** A flat floor, roof or ceiling over an outline. */
    lid(s: Surface, p: [number, number][], y: number, color: RGBA, down = false) {
      const out = soup(s), k = SCALE[s]
      for (const [i, j, l] of ShapeUtils.triangulateShape(p.map(([x, z]) => new Vector2(x, z)), [])) {
        const up = (p[j][1] - p[i][1]) * (p[l][0] - p[i][0]) - (p[j][0] - p[i][0]) * (p[l][1] - p[i][1]) > 0
        for (const v of up !== down ? [i, j, l] : [i, l, j]) { out.pos.push(p[v][0], y + pen.lift(p[v][0], p[v][1]), p[v][1]); out.uv.push(p[v][0] / k, p[v][1] / k); out.col.push(...color) }
      }
    },
    /** A wall between two corners, whose outside is toward (nx, nz). */
    wall(a: number[], b: number[], nx: number, nz: number, offset = 0) {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
      // Along the wall from its left end, as seen from outside.
      const ux = nz, uz = -nx
      const left = (a[0] - mx) * ux + (a[1] - mz) * uz < 0 ? a : b
      const turn = Math.atan2(nx, nz)
      const at = (u: number, y: number, out = 0): V => [left[0] + ux * u + nx * out, y, left[1] + uz * u + nz * out]
      const put = (part: Part, u: number, y: number, out: number, sx = 1, sy = 1, sz = 1, color = '#ffffff', tilt = 0) => {
        const [x, , z] = at(u, y, out)
        pen.place(part, x, y, z, turn, sx, sy, sz, color, tilt)
      }
      /** A wall rectangle, textured by the metre. */
      const face = (s: Surface, u0: number, u1: number, y0: number, y1: number, out: number, low: RGBA, high = low) => {
        const k = SCALE[s], o = offset
        pen.quad(s, [at(u0, y0, out), at(u1, y0, out), at(u1, y1, out), at(u0, y1, out)], [[u0 / k + o, y0 / k], [u1 / k + o, y0 / k], [u1 / k + o, y1 / k], [u0 / k + o, y1 / k]], [low, low, high, high])
      }
      /** A block standing out from the wall: front, top, underside and ends. */
      const slab = (s: Surface, u0: number, u1: number, y0: number, y1: number, d: number, color: RGBA, from = 0) => {
        const k = SCALE[s], uv = (w: number, h: number): [number, number][] => [[0, 0], [w / k, 0], [w / k, h / k], [0, h / k]]
        const dim: RGBA = [color[0] * 0.55, color[1] * 0.55, color[2] * 0.55, 1], deep = d - from
        face(s, u0, u1, y0, y1, d, color)
        pen.quad(s, [at(u0, y1, d), at(u1, y1, d), at(u1, y1, from), at(u0, y1, from)], uv(u1 - u0, deep), [color, color, color, color])
        pen.quad(s, [at(u0, y0, from), at(u1, y0, from), at(u1, y0, d), at(u0, y0, d)], uv(u1 - u0, deep), [dim, dim, dim, dim])
        pen.quad(s, [at(u0, y0, from), at(u0, y0, d), at(u0, y1, d), at(u0, y1, from)], uv(deep, y1 - y0), [color, color, color, color])
        pen.quad(s, [at(u1, y0, d), at(u1, y0, from), at(u1, y1, from), at(u1, y1, d)], uv(deep, y1 - y0), [color, color, color, color])
      }
      /** A wall with openings through it, whose sides show how thick it is. */
      const pierced = (s: Surface, y0: number, y1: number, holes: Hole[], low: RGBA, high: RGBA, thick = 0.17) => {
        const k = SCALE[s], mix = (y: number): RGBA => { const f = (y - y0) / (y1 - y0); return [0, 1, 2, 3].map((i) => low[i] + (high[i] - low[i]) * f) as RGBA }
        const part = (u0: number, u1: number, a: number, b: number) => { if (u1 - u0 > 0.01 && b - a > 0.01) face(s, u0, u1, a, b, 0, mix(a), mix(b)) }
        let u = 0
        for (const h of holes) {
          part(u, h.u0, y0, y1)
          part(h.u0, h.u1, y0, h.y0)
          part(h.u0, h.u1, h.y1, y1)
          const c = mix((h.y0 + h.y1) / 2), dim: RGBA = [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5, 1], t = thick / k, tall = (h.y1 - h.y0) / k, wide = (h.u1 - h.u0) / k
          pen.quad(s, [at(h.u0, h.y0, 0), at(h.u0, h.y0, -thick), at(h.u0, h.y1, -thick), at(h.u0, h.y1, 0)], [[0, 0], [t, 0], [t, tall], [0, tall]], [c, dim, dim, c])
          pen.quad(s, [at(h.u1, h.y0, -thick), at(h.u1, h.y0, 0), at(h.u1, h.y1, 0), at(h.u1, h.y1, -thick)], [[0, 0], [t, 0], [t, tall], [0, tall]], [dim, c, c, dim])
          pen.quad(s, [at(h.u0, h.y1, -thick), at(h.u1, h.y1, -thick), at(h.u1, h.y1, 0), at(h.u0, h.y1, 0)], [[0, 0], [wide, 0], [wide, t], [0, t]], [dim, dim, dim, dim])
          pen.quad(s, [at(h.u0, h.y0, 0), at(h.u1, h.y0, 0), at(h.u1, h.y0, -thick), at(h.u0, h.y0, -thick)], [[0, 0], [wide, 0], [wide, t], [0, t]], [c, c, dim, dim])
          u = h.u1
        }
        part(u, length, y0, y1)
      }
      return { length, mx, mz, nx, nz, turn, at, put, face, slab, pierced }
    },
  }
  return pen
}
export type Pen = ReturnType<typeof makePen>
export type Wall = ReturnType<Pen['wall']>
