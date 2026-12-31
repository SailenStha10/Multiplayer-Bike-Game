// The ring bridge at Kusunti Height, on the Ring Road by Ekantakuna: a galvanised steel truss bent into an
// ellipse on four concrete columns, a landing at either side with a stair along the footpath and an open
// lift tower on a red foot. After press photographs of October 2026 (CREDITS.md), when its steel stood but
// floor, railings and lifts were still to come: those are judged. Set out by scripts/plan-skyring.ts.
import type { Frame } from './places'
import { tint, type RGBA, type V } from './pen'

type P2 = [number, number]
/** How deep the truss hangs under the floor. */
export const TRUSS = 1.5
export interface Ring { line: P2[]; landings: { middle: P2; /** Away from the road */ out: P2; /** The way its stair runs */ way: P2; slab: P2[]; lift: P2 }[] }
interface Tools {
  f: Frame; x: number; z: number; land(x: number, z: number): number
  bar(p: V, q: V, t: number, color: string, tall?: number): void
  post(x: number, z: number, r: number, y0: number, y1: number): void
}

const ZINC = '#b4bcc1', DIM = '#98a1a7', DARK = '#7c858b', PLATE = tint('#a9aeb0'), CEMENT = tint('#bdb9b0'), PALE = '#c9c5bb', RED = tint('#b05a43', 1.05)

/** A railing of level bars, as on its stairs. */
export function bars({ f, x, z, bar }: Pick<Tools, 'f' | 'x' | 'z' | 'bar'>, a: V, c: V, high = 1.1) {
  const at = (p: V, y: number): V => [p[0], p[1] + y, p[2]], l = Math.hypot(c[0] - a[0], c[2] - a[2]), n = Math.max(1, Math.round(l / 1.9))
  for (const k of [0.16, 0.38, 0.6, 0.82]) bar(at(a, k), at(c, k), 0.034, DIM)
  bar(at(a, high), at(c, high), 0.07, ZINC, 0.055)
  for (let k = 0; k <= n; k++) { const t = k / n; f.put('box', a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + high / 2, a[2] + (c[2] - a[2]) * t, 0.055, high, 0.055, ZINC, Math.atan2(c[0] - a[0], c[2] - a[2])) }
  const q: V[] = [[x + a[0], a[1], z + a[2]], [x + c[0], c[1], z + c[2]], [x + c[0], c[1] + high, z + c[2]], [x + a[0], a[1] + high, z + a[2]]]
  f.hard(q); f.hard([q[3], q[2], q[1], q[0]])
}

export function drawRing(ring: Ring, piers: P2[], t: Tools) {
  const { f, x: X, z: Z, land, bar, post } = t, N = ring.line.length, HALF = 1.2
  const centre: P2 = [ring.line.reduce((s, p) => s + p[0], 0) / N, ring.line.reduce((s, p) => s + p[1], 0) / N]
  const at = (i: number) => ring.line[((i % N) + N) % N]
  /** The spot `o` metres outside the ring's middle line at one of its joints. */
  const spot = (i: number, o: number, y: number): V => {
    const p = at(i), a = at(i - 1), b = at(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1])
    let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l
    if ((p[0] - centre[0]) * nx + (p[1] - centre[1]) * nz < 0) { nx = -nx; nz = -nz }
    return [p[0] + nx * o, y, p[1] + nz * o]
  }
  const W = (p: V): V => [X + p[0], p[1], Z + p[2]]
  /** On one of the landings, or where a rider steps on to it. */
  const landed = (p: V, m: number) => ring.landings.some((q) => { const o = (p[0] - q.middle[0]) * q.out[0] + (p[2] - q.middle[1]) * q.out[1], s = (p[0] - q.middle[0]) * q.way[0] + (p[2] - q.middle[1]) * q.way[1]; return Math.abs(s) < 2.2 + m && Math.abs(o) < 2.6 + m })
  const quad = (surface: 'panel' | 'concrete' | 'dark' | 'plaster', q: [V, V, V, V], c: RGBA, solid = false) => f.face(surface, q.map(W) as [V, V, V, V], c, solid)
  // Which way round the corners run, so that the floor faces up.
  const a0 = spot(0, HALF, 0), b0 = spot(1, HALF, 0), c0 = spot(0, -HALF, 0), up = (b0[2] - a0[2]) * (c0[0] - a0[0]) - (b0[0] - a0[0]) * (c0[2] - a0[2]) > 0
  for (let i = 0; i < N; i++) {
    const j = i + 1, q: [V, V, V, V] = [spot(i, HALF, 0), spot(j, HALF, 0), spot(j, -HALF, 0), spot(i, -HALF, 0)], turned = (r: [V, V, V, V]): [V, V, V, V] => [r[1], r[0], r[3], r[2]]
    quad('concrete', up ? q : turned(q), PLATE, true)
    const under = q.map((p): V => [p[0], -0.07, p[2]]) as [V, V, V, V]
    quad('concrete', up ? turned(under) : under, [0.3, 0.32, 0.33, 1])
    for (const e of [-1, 1]) {
      const o = e * HALF, y1 = -0.12, y0 = -TRUSS + 0.1, a = (y: number) => spot(i, o, y), b = (y: number) => spot(j, o, y)
      // Chords, an upright at every joint, and slanting members that meet at every other one.
      bar(a(y1), b(y1), 0.2, ZINC, 0.2); bar(a(y0), b(y0), 0.2, ZINC, 0.2)
      bar(a(y0), a(y1), 0.12, DIM)
      bar(i % 2 ? a(y1) : a(y0), i % 2 ? b(y0) : b(y1), 0.13, ZINC, 0.13)
      // Gusset plates.
      f.put('box', a(y0)[0], (i % 2 ? y1 : y0) + (i % 2 ? -0.12 : 0.12), a(y0)[2], 0.05, 0.3, 0.46, DIM, Math.atan2(b(0)[0] - a(0)[0], b(0)[2] - a(0)[2]))
      const r = (k: number): V => spot(k, e * (HALF - 0.08), 0), m: V = [(r(i)[0] + r(j)[0]) / 2, 0, (r(i)[2] + r(j)[2]) / 2]
      if (!(e > 0 && (landed(m, 0) || landed(r(i), -0.25) || landed(r(j), -0.25)))) bars(t, r(i), r(j))
      quad('dark', e > 0 === up ? [spot(j, o, -0.03), spot(i, o, -0.03), spot(i, o, 0.1), spot(j, o, 0.1)] : [spot(i, o, -0.03), spot(j, o, -0.03), spot(j, o, 0.1), spot(i, o, 0.1)], tint('#8d969b'))
    }
    // Beams across, top and bottom, and a crossed tie below.
    bar(spot(i, -HALF, -0.16), spot(i, HALF, -0.16), 0.12, DIM, 0.16); bar(spot(i, -HALF, -TRUSS + 0.1), spot(i, HALF, -TRUSS + 0.1), 0.1, DIM)
    bar(spot(i, i % 2 ? HALF : -HALF, -TRUSS + 0.1), spot(j, i % 2 ? -HALF : HALF, -TRUSS + 0.1), 0.07, DARK)
    for (const o of [-0.5, 0.5]) bar(spot(i, o, -0.14), spot(j, o, -0.14), 0.07, DARK)
    // A lamp on the inner rail now and then.
    if (i % 6 === 3) { const p = spot(i, -HALF + 0.08, 0), q = spot(i, -HALF + 0.75, 0); bar([p[0], 1, p[2]], [p[0], 3, p[2]], 0.06, DARK); bar([p[0], 2.97, p[2]], [q[0], 3.05, q[2]], 0.05, DARK); f.put('lens', q[0], 3, q[2], 1, 1, 1, '#ffffff', Math.atan2(p[0] - q[0], p[2] - q[2])) }
  }
  // Four stout round columns, each with a head that spreads under the truss.
  for (const [x, z] of piers) {
    const low = land(x, z) - 0.5, top = -TRUSS - 0.02
    f.put('drum', x, low, z, 1.12, top - low - 0.35, 1.12, PALE)
    for (const [k, d] of [[0, 1.24], [1, 1.4], [2, 1.56]]) f.put('drum', x, top - 0.62 + k * 0.16, z, d, 0.17, d, PALE)
    f.put('box', x, top - 0.09, z, 1.5, 0.14, 0.7, DARK)
    f.put('box', x, land(x, z) + 0.05, z, 1.5, 0.14, 2.6, '#c4c0b6', 0)
    post(x, z, 0.5, low, top)
  }
  for (const q of ring.landings) {
    const turn = Math.atan2(q.way[0], q.way[1]), P = (s: number, o: number, y: number): V => [q.middle[0] + q.way[0] * s + q.out[0] * o, y, q.middle[1] + q.way[1] * s + q.out[1] * o]
    const block = (surface: 'concrete' | 'plaster', s0: number, s1: number, o0: number, o1: number, y0: number, y1: number, c: RGBA, solid = true) => {
      const flip = q.way[0] * q.out[1] - q.way[1] * q.out[0] < 0, dim = c.map((k, i) => (i < 3 ? k * 0.72 : k)) as RGBA
      const side = (r: [V, V, V, V], tone = c) => quad(surface, flip ? [r[1], r[0], r[3], r[2]] : r, tone, solid)
      side([P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1)]); side([P(s1, o0, y0), P(s0, o0, y0), P(s0, o0, y1), P(s1, o0, y1)])
      side([P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1)]); side([P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1)])
      side([P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1)]); side([P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0)], dim)
    }
    const O0 = -2.35, O1 = 1.65, g = Math.min(land(P(0, O1, 0)[0], P(0, O1, 0)[2]), land(q.middle[0], q.middle[1])) - 0.6
    block('concrete', -2.2, 2.2, O0, O1, -0.26, -0.006, CEMENT)
    // It rests on a wall of concrete, clear of the ring.
    block('concrete', -1.5, 1.5, 0.5, 1.15, g, -0.26, CEMENT)
    // Railings: along the far side, and beside the openings for the stair and the lift.
    bars(t, P(-2.13, O1 - 0.07, 0), P(2.13, O1 - 0.07, 0))
    bars(t, P(2.13, 1.24, 0), P(2.13, O1 - 0.07, 0)); bars(t, P(2.13, O0 + 1.0, 0), P(2.13, -1.24, 0))
    bars(t, P(-2.13, O0 + 1.0, 0), P(-2.13, -0.1, 0)); bars(t, P(-2.13, 1.35, 0), P(-2.13, O1 - 0.07, 0))
    // ---- the lift: an open frame of steel on a red foot, with a concrete lid ----
    const L = (s: number, o: number, y: number): V => [q.lift[0] + q.way[0] * s + q.out[0] * o, y, q.lift[1] + q.way[1] * s + q.out[1] * o], H = 1.4, base = land(q.lift[0], q.lift[1]), foot = base + 2.5, top = 3.5
    const shift = (q.lift[0] - q.middle[0]) * q.way[0] + (q.lift[1] - q.middle[1]) * q.way[1], over = (q.lift[0] - q.middle[0]) * q.out[0] + (q.lift[1] - q.middle[1]) * q.out[1]
    block('plaster', shift - H, shift + H, over - H, over + H, base - 0.7, foot, RED)
    block('concrete', shift - H - 0.1, shift + H + 0.1, over - H - 0.1, over + H + 0.1, foot, foot + 0.14, CEMENT)
    block('concrete', shift - H - 0.35, shift + H + 0.35, over - H - 0.35, over + H + 0.35, top, top + 0.2, tint('#d2cec4'))
    for (const s of [-1, 1]) for (const o of [-1, 1]) bar(L(s * (H - 0.1), o * (H - 0.1), foot), L(s * (H - 0.1), o * (H - 0.1), top), 0.2, ZINC)
    const floors = Math.max(3, Math.round((top - foot) / 1.55)), rise = (top - foot) / floors
    for (let k = 1; k <= floors; k++) for (const side of [0, 1, 2, 3]) {
      const e = H - 0.1, [a, b] = ([[[-e, -e], [e, -e]], [[e, -e], [e, e]], [[e, e], [-e, e]], [[-e, e], [-e, -e]]] as P2[][])[side], y = foot + k * rise, gate = side === 1 && y - rise < 2.1 && y > 0.1
      if (!gate) bar(L(a[0], a[1], y), L(b[0], b[1], y), 0.11, ZINC, 0.14)
      if (!gate) bar(k % 2 ? L(a[0], a[1], y - rise) : L(b[0], b[1], y - rise), k % 2 ? L(b[0], b[1], y) : L(a[0], a[1], y), 0.08, DIM)
    }
    // The cage waits at the bottom; its doors below face the footpath, above the landing.
    const cage = L(0, 0, 0)
    f.put('box', cage[0], foot + 1.25, cage[2], 1.8, 2.1, 1.8, '#6f7c86', turn)
    for (const o of [-0.5, 0.5]) { const c = L(o * 1.4, 0, 0); bar([c[0], foot + 2.3, c[2]], [c[0], top, c[2]], 0.03, '#3a3d40') }
    const door = (p: V, across: P2, y: number) => { const face = Math.atan2(across[0], across[1]); f.put('box', p[0], y + 1.06, p[2], 1.34, 2.2, 0.06, '#59636b', face); for (const e of [-1, 1]) f.put('box', p[0] + across[1] * e * 0.31, y + 1.02, p[2] - across[0] * e * 0.31, 0.6, 2, 0.1, '#aeb6bb', face) }
    door(L(0, -H - 0.02, 0), q.out, base); door(L(H + 0.02, 0, 0), q.way, 0)
    post(q.lift[0], q.lift[1], H, foot, top)
    // A slab at its foot to wait on.
    block('concrete', shift - H, shift + H, over - H - 1.1, over - H, base - 0.3, base + 0.06, CEMENT)
  }
}
