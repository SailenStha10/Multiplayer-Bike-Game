// Where Bagmati Bridge comes down at Kupondole: the island between the two carriageways, with red posts,
// white rails and shrubs, and the brick-red pavilion that says THANKS to whoever leaves Lalitpur. After a
// photograph from the user; its measures are judged from it, and it was not found on the map.
import type { Lift } from '../../shared/lifts'
import type { Valley } from '../../shared/valley'
import { COPE, ISLAND, kitFor, lineFrame, NICHE, RED, steps } from './bridges'
import { tint, type RGBA, type V } from './pen'

const TILE = tint('#b9664c', 1.05), WHITE = tint('#efeae0', 1.15), GILT = tint('#c98a3c', 1.15), WOOD = tint('#8a5230'), MESH: RGBA = [0.035, 0.045, 0.04, 1]
/** THANKS in strokes, each letter one wide and two high. */
const LETTERS: number[][][] = [[[0, 2, 1, 2], [0.5, 2, 0.5, 0]], [[0, 0, 0, 2], [1, 0, 1, 2], [0, 1, 1, 1]], [[0, 0, 0.5, 2], [0.5, 2, 1, 0], [0.22, 0.8, 0.78, 0.8]], [[0, 0, 0, 2], [0, 2, 1, 0], [1, 0, 1, 2]], [[0, 0, 0, 2], [0, 0.9, 1, 2], [0.3, 1.2, 1, 0]], [[1, 2, 0, 2], [0, 2, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0]]]

export function drawGate(old: Lift, young: Lift, valley: Valley) {
  const A = lineFrame(old.line, valley), B = lineFrame(young.line, valley), end = 196
  /** Across the island at a distance along the older bridge: 0 at its kerb, 1 at the newer one's. */
  const kerbs = (s: number): [V, V] => {
    const p = A.P(s, -old.half(s) - 0.02, old.level(s) + 0.16)
    let best = s, d = Infinity
    for (let q = s - 6; q < s + 6; q += 0.25) { const r = B.P(q, 0, 0), e = Math.hypot(r[0] - p[0], r[2] - p[2]); if (e < d) { d = e; best = q } }
    return [p, B.P(best, young.half(best) + 0.02, young.level(best) + 0.16)]
  }
  const { quad, bar, pen, push } = kitFor(A.P)
  const mix = ([p, q]: [V, V], t: number, up = 0): V => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + up, p[2] + (q[2] - p[2]) * t], wide = ([p, q]: [V, V]) => Math.hypot(q[0] - p[0], q[2] - p[2])
  for (const [s, t] of steps(ISLAND, end, 1.85)) {
    const a = kerbs(s), b = kerbs(t), l = t - s, w = wide(a), rim = 0.55 / w, grass = s > 171 && s < 194
    quad(grass ? 'lawn' : 'paving', [mix(a, 1 - rim), mix(a, rim), mix(b, rim), mix(b, 1 - rim)], w, l, grass ? tint('#8fae5c') : tint('#b9b0a2'), true)
    for (const k of [0, 1]) {
      const [u, v] = k ? [1, 1 - rim] : [rim, 0], low = (p: V): V => [p[0], p[1] - 0.2, p[2]], tone = Math.floor(s / 1.85) % 2 ? tint('#232326') : tint('#d8d7d2', 0.95)
      quad('dark', [mix(a, u), mix(a, v), mix(b, v), mix(b, u)], 0.55, l, tone, true)
      const f: [V, V, V, V] = [low(mix(a, k)), low(mix(b, k)), mix(b, k), mix(a, k)]
      quad('dark', k ? f : [f[1], f[0], f[3], f[2]], l, 0.2, tone, true)
      if (!grass) continue
      // Red posts with two white rails, and clipped shrubs behind them.
      const at = k ? 1 - 0.85 / w : 0.85 / w, p = mix(a, at), q = mix(b, at)
      if (wide(a) < 2.4) continue
      bar('plaster', p, [p[0], p[1] + 0.95, p[2]], 0.34, 0.34, RED); bar('plaster', [p[0], p[1] + 0.95, p[2]], [p[0], p[1] + 1.04, p[2]], 0.44, 0.44, COPE)
      for (const y of [0.42, 0.78]) bar('dark', [p[0], p[1] + y, p[2]], [q[0], q[1] + y, q[2]], 0.06, 0.09, WHITE, false)
      push([p, q, [q[0], q[1] + 0.95, q[2]], [p[0], p[1] + 0.95, p[2]]]); push([[p[0], p[1] + 0.95, p[2]], [q[0], q[1] + 0.95, q[2]], q, p])
      if (w > 3.4) { const c = mix(a, k ? 1 - 1.45 / w : 1.45 / w); pen.place('bush', c[0], c[1] - 0.12, c[2], s, 0.95, 0.75, 0.95, Math.floor(s) % 3 ? '#8da447' : '#b9b04a') }
    }
  }
  // The island stands on a wall across its upper end, over the gap between the two bridges.
  { const [p, q] = kerbs(ISLAND), foot = Math.min(valley.ground(p[0], p[2]), valley.ground(q[0], q[2])) - 0.6
    quad('oldbrick', [[p[0], foot, p[2]], [q[0], foot, q[2]], q, p], wide([p, q]), p[1] - foot, tint('#a79f92'), true)
    const r = mix([p, q], 0.02), t = mix([p, q], 0.98)
    bar('plaster', [r[0], r[1] + 0.48, r[2]], [t[0], t[1] + 0.48, t[2]], 0.28, 1, RED, true, true); bar('plaster', [r[0], r[1] + 1.03, r[2]], [t[0], t[1] + 1.03, t[2]], 0.42, 0.1, COPE)
  }

  // ---- the pavilion ----
  const S = 166, k = kerbs(S), O = mix(k, 0.5), h = [B.way(S)[0], B.way(S)[1]]
  /** `u` toward Kupondole, `v` to the right of that, `y` above the island. */
  const F = (u: number, v: number, y: number): V => [O[0] + h[0] * u - h[1] * v, O[1] + y, O[2] + h[1] * u + h[0] * v]
  /** A side of a square: 0 faces Kupondole, then on round. `a` runs along it, `out` away from its middle. */
  const on = (n: number, a: number, out: number, y: number): V => (n === 0 ? F(out, -a, y) : n === 1 ? F(a, out, y) : n === 2 ? F(-out, a, y) : F(-a, -out, y))
  const wall = (n: number, a0: number, a1: number, out: number, y0: number, y1: number, c: RGBA, surface: 'plaster' | 'dark' | 'wood' | 'tiles' = 'plaster', hard = false, lean = out, close = a0 + 0) => quad(surface, [on(n, a0, out, y0), on(n, a1, out, y0), on(n, a1 + (close - a0), lean, y1), on(n, a0 - (close - a0), lean, y1)], a1 - a0, y1 - y0, c, hard)
  /** A square slab, half as wide as `r`. */
  const slab = (r: number, y0: number, y1: number, c: RGBA, hard = false) => { for (let n = 0; n < 4; n++) wall(n, -r, r, r, y0, y1, c, 'plaster', hard); quad('plaster', [F(-r, r, y1), F(r, r, y1), F(r, -r, y1), F(-r, -r, y1)], r * 2, r * 2, c, hard); quad('plaster', [F(-r, -r, y0), F(r, -r, y0), F(r, r, y0), F(-r, r, y0)], r * 2, r * 2, [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5, 1]) }
  // A stepped foot.
  for (const [r, y0, y1, c] of [[2.32, -0.1, 0.34, RED], [2.42, 0.34, 0.42, COPE], [2.2, 0.42, 0.78, RED], [2.3, 0.78, 0.86, COPE], [2.02, 0.86, 1.04, RED]] as [number, number, number, RGBA][]) slab(r, y0, y1, c, r > 2.1)
  const R = 1.62, FOOT = 1.04, TOP = 4.72, ARCH = 0.72, SPRING = 3.05
  for (const n of [0, 2]) {
    // The arched way through, its inside dark, under the lettering.
    for (const e of [-1, 1]) wall(n, e < 0 ? -R : ARCH, e < 0 ? -ARCH : R, R, FOOT, TOP, RED, 'plaster', true)
    const N = 10, y = (a: number) => SPRING + Math.sqrt(Math.max(0, 1 - (a / ARCH) ** 2)) * 0.62 + (Math.abs(a) > ARCH * 0.55 ? -0.05 : 0)
    for (const [a, b] of steps(-ARCH, ARCH, (ARCH * 2) / N)) quad('plaster', [on(n, a, R, y(a)), on(n, b, R, y(b)), on(n, b, R, TOP), on(n, a, R, TOP)], b - a, 1, RED, true)
    for (const e of [-1, 1]) quad('plaster', e < 0 ? [on(n, -ARCH, R, FOOT), on(n, -ARCH, R - 0.5, FOOT), on(n, -ARCH, R - 0.5, SPRING), on(n, -ARCH, R, SPRING)] : [on(n, ARCH, R - 0.5, FOOT), on(n, ARCH, R, FOOT), on(n, ARCH, R, SPRING), on(n, ARCH, R - 0.5, SPRING)], 0.5, 2, COPE)
    wall(n, -ARCH, ARCH, R - 0.5, FOOT, SPRING + 0.7, NICHE, 'dark', true)
    // Turned half columns: rings of different girth, one on another.
    for (const e of [-1, 1]) for (const a of [e * 0.92, e * 1.3]) for (const [r, y0, y1, c] of [[0.2, FOOT, 1.5, RED], [0.15, 1.5, 2.2, COPE], [0.2, 2.2, 2.34, RED], [0.13, 2.34, 2.62, COPE], [0.19, 2.62, 2.74, RED], [0.14, 2.74, 2.92, COPE], [0.24, 2.92, 3.08, RED]] as [number, number, number, RGBA][]) {
      const p = on(n, a, R + 0.08, y0), q = on(n, a, R + 0.08, y1)
      bar('plaster', p, q, r * 2, r * 2, c)
    }
    for (const e of [-1, 1]) { wall(n, e * 1.12 - 0.42, e * 1.12 + 0.42, R + 0.2, 3.08, 3.2, COPE); const p = on(n, e * 1.12, R + 0.1, 3.2), q = on(n, e * 1.12, R + 0.1, 3.62); bar('plaster', p, q, 0.24, 0.24, COPE); bar('plaster', q, [q[0], q[1] + 0.12, q[2]], 0.14, 0.14, RED) }
    if (n === 0) LETTERS.forEach((l, i) => { const sx = 0.17, sy = 0.15, a0 = (i - 3) * 0.27 + 0.05; for (const [x0, y0, x1, y1] of l) bar('dark', on(n, a0 + x0 * sx, R + 0.02, 4.02 + y0 * sy), on(n, a0 + x1 * sx, R + 0.02, 4.02 + y1 * sy), 0.045, 0.045, tint('#2a1a16')) })
  }
  for (const n of [1, 3]) {
    // A tall window of mesh in a stepped frame, and a vent low down.
    wall(n, -R, R, R, FOOT, TOP, RED, 'plaster', true)
    for (const [a, y0, y1, g, c] of [[0.86, 1.98, 4.06, 0.05, COPE], [0.72, 2.1, 3.94, 0.07, NICHE], [0.86, 1.18, 1.74, 0.05, COPE], [0.76, 1.24, 1.68, 0.07, NICHE]] as [number, number, number, number, RGBA][]) wall(n, -a, a, R + g, y0, y1, c, c === NICHE ? 'dark' : 'plaster')
    for (let i = -3; i <= 3; i++) bar('dark', on(n, i * 0.2, R + 0.08, 2.1), on(n, i * 0.2, R + 0.08, 3.94), 0.025, 0.025, tint('#5c5a50'), false)
    for (let i = 0; i < 9; i++) bar('dark', on(n, -0.72, R + 0.08, 2.2 + i * 0.2), on(n, 0.72, R + 0.08, 2.2 + i * 0.2), 0.025, 0.025, tint('#5c5a50'), false)
    for (let i = 0; i < 4; i++) bar('plaster', on(n, -0.76, R + 0.08, 1.32 + i * 0.1), on(n, 0.76, R + 0.08, 1.32 + i * 0.1), 0.04, 0.03, RED, false)
    for (const e of [-1, 1]) wall(n, e * 1.32 - 0.12, e * 1.32 + 0.12, R + 0.06, 1.3, 4.2, COPE)
  }
  // Cornices with a row of brick teeth.
  for (const [r, y0, y1, c] of [[1.74, 4.6, 4.72, RED], [1.84, 4.88, 4.98, COPE], [1.96, 4.98, 5.08, RED]] as [number, number, number, RGBA][]) slab(r, y0, y1, c)
  slab(1.68, 4.7, 4.9, COPE)
  for (let n = 0; n < 4; n++) for (let i = -8; i <= 8; i++) bar('plaster', on(n, i * 0.205, 1.78, 4.73), on(n, i * 0.205, 1.78, 4.88), 0.1, 0.14, RED, false)
  // The eaves lean far out on slanting struts with lattice between them; tiles, a painted fringe and the ridges.
  const E = 2.92, Y0 = 5.08, Y1 = 6.02, RISE = 7.5, NECK = 0.78
  for (let n = 0; n < 4; n++) {
    quad('wood', [on(n, -1.7, 1.7, Y0), on(n, 1.7, 1.7, Y0), on(n, E - 0.12, E - 0.12, Y1), on(n, -E + 0.12, E - 0.12, Y1)], 4, 1.4, tint('#b0703c'))
    for (let i = 0; i <= 14; i++) { const t = i / 7 - 1; for (const lean of [-0.22, 0.22]) bar('wood', on(n, Math.max(-1, Math.min(1, t)) * 1.68, 1.74, Y0 + 0.05), on(n, Math.max(-1, Math.min(1, t + lean)) * (E - 0.2), E - 0.14, Y1 - 0.03), 0.035, 0.03, WOOD, false) }
    for (const t of [-1, -0.5, 0, 0.5, 1]) bar('wood', on(n, t * 1.62, 1.72, Y0 - 0.02), on(n, t * (E - 0.25), E - 0.2, Y1 - 0.08), 0.11, 0.13, tint('#6d3b22'), false)
    for (let i = 0; i < 30; i++) { const a = -E + (i * E * 2) / 30; wall(n, a, a + (E * 2) / 30, E, Y1 - 0.16 - (i % 2) * 0.03, Y1 + 0.06, i % 2 ? WHITE : tint('#c23a30', 1.1), 'dark') }
    const rows = 6
    for (let i = 0; i < rows; i++) { const [f, g] = [i / rows, (i + 1) / rows], r = (q: number) => E + 0.08 + (NECK - E - 0.08) * q, y = (q: number) => Y1 + 0.05 + (RISE - Y1) * (q * 0.8 + q * q * 0.2)
      quad('tiles', [on(n, -r(f), r(f), y(f) + 0.04), on(n, r(f), r(f), y(f) + 0.04), on(n, r(g), r(g), y(g)), on(n, -r(g), r(g), y(g))], r(f) * 2, 0.45, TILE)
      bar('tiles', on(n, r(f), r(f), y(f) + 0.08), on(n, r(g), r(g), y(g) + 0.06), 0.16, 0.12, COPE, false) }
    // A little bird at each corner, and grass that has seeded itself on the slope.
    const c = on(n, E, E, Y1 + 0.1); bar('dark', c, [c[0], c[1] + 0.26, c[2]], 0.07, 0.07, tint('#3b2a22')); bar('dark', [c[0] - 0.09, c[1] + 0.28, c[2]], [c[0] + 0.09, c[1] + 0.32, c[2]], 0.07, 0.08, tint('#3b2a22'))
    for (let i = 0; i < 4; i++) { const g = on(n, -1.2 + i * 0.7, 2.1 - (i % 2) * 0.5, Y1 + 0.42 + (i % 2) * 0.26); pen.place('bush', g[0], g[1] - 0.12, g[2], i + n, 0.5, 0.3, 0.5, '#8a9a48') }
  }
  // The white dome on its lotus petals, and the gilded pinnacle.
  const turned = (rows: [number, number][], c: RGBA, sides = 20) => { for (let i = 1; i < rows.length; i++) for (let q = 0; q < sides; q++) { const p = (j: number, [r, y]: [number, number]) => F(Math.cos((j * 2 * Math.PI) / sides) * r, Math.sin((j * 2 * Math.PI) / sides) * r, y); quad('plaster', [p(q + 1, rows[i - 1]), p(q, rows[i - 1]), p(q, rows[i]), p(q + 1, rows[i])], rows[i - 1][0] * 0.32, 0.2, c) } }
  turned([[0.98, 7.36], [1.06, 7.5], [1.0, 7.6]], WHITE)
  for (let i = 0; i < 22; i++) { const t = (i * 2 * Math.PI) / 22, p = F(Math.cos(t) * 1.03, Math.sin(t) * 1.03, 7.56), q = F(Math.cos(t) * 0.97, Math.sin(t) * 0.97, 7.84); bar('plaster', p, q, 0.13, 0.1, i % 2 ? GILT : WHITE) }
  turned([[0.96, 7.58], [0.99, 7.82], [0.93, 8.06], [0.78, 8.28], [0.52, 8.45], [0.3, 8.52]], WHITE)
  turned([[0.36, 8.5], [0.36, 8.66], [0.26, 8.7], [0.3, 8.84], [0.2, 8.9], [0.24, 9.05], [0.14, 9.14], [0.16, 9.3], [0.07, 9.45], [0.02, 9.95]], GILT, 12)
  return pen.built
}
