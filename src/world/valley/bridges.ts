// Two real bridges, drawn whole. Bagmati Bridge (Thapathali to Kupondole): twin decks on riveted
// plate girders, X braced, on wall piers of concrete. Bijulibazar: Nepal's first network arches, two
// of them, over the Dhobi Khola and the road that dips beside it. Plans are OpenStreetMap's and the
// shape of the arches is as published (span 50.35 m, rise 9.68 m, ribs a metre wide); the rest is
// judged from photographs (see CREDITS.md). Where the roads lie is src/shared/lifts.ts.
import { along, type Arch, type Lift } from '../../shared/lifts'
import type { Network } from '../../shared/network'
import type { Valley } from '../../shared/valley'
import { along as beside, type Works } from '../../shared/works'
import { SCALE, type Surface } from './kit'
import { drawGate } from './thanksgate'
import { drawTinkune } from './tinkune'
import { makePen, tint, type RGBA, type V } from './pen'

export const PALE = tint('#d9d5cb', 1.2), CAST = tint('#bdb7ab', 1.1), DAMP = tint('#837d72', 0.8), SOFFIT = tint('#8e8a82', 0.7), TAR: RGBA = [0.42, 0.42, 0.43, 1], LINE: RGBA = [0.82, 0.82, 0.78, 1]
/** Painted concrete, a cool light grey */
const GREY: RGBA = [0.86, 0.98, 1.16, 1]
const ARCH: RGBA = [0.6, 0.75, 1.02, 1], CABLE = tint('#c9cdcd', 0.95)
/** Bagmati Bridge's walls and gate, after the user's photograph */
export const RED: RGBA = tint('#cf7350', 1.12), COPE: RGBA = tint('#b9603f', 1.08), NICHE: RGBA = tint('#4d211a', 0.75)
/** The older bridge's steel has gone brown; the newer one's is still grey green. */
const STEEL = { bagmati: tint('#7d7468', 0.9), bagmati2: tint('#8d9a94', 1) } as const
const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

/** Drawing along a line: `P(s, o, y)` is the spot s along it, o to its right, at height y. */
export function kitFor(P: (s: number, o: number, y: number) => V) {
  const pen = makePen(() => 0), { solid } = pen.built
  const push = (q: V[]) => { for (const i of [0, 1, 2, 0, 2, 3]) solid.push(...q[i]) }
  const quad = (surface: Surface, p: [V, V, V, V], w: number, h: number, c: RGBA | RGBA[], hard = false, u = 0) => {
    const k = SCALE[surface], tones = (Array.isArray(c[0]) ? c : [c, c, c, c]) as RGBA[]
    pen.quad(surface, p, [[u / k, 0], [(u + w) / k, 0], [(u + w) / k, h / k], [u / k, h / k]], tones)
    if (hard) push(p)
  }
  /** A straight bar between two points, `w` wide and `h` deep, its top kept upward. */
  const bar = (surface: Surface, a: V, b: V, w: number, h: number, c: RGBA, ends = true, hard = false) => {
    const d = unit(sub(b, a)), r = Math.abs(d[1]) > 0.99 ? ([1, 0, 0] as V) : unit(cross(d, [0, 1, 0])), n = cross(r, d), l = Math.hypot(...sub(b, a))
    const at = (p: V, x: number, y: number) => add(add(p, r, x * w / 2), n, y * h / 2), dim: RGBA = [c[0] * 0.62, c[1] * 0.62, c[2] * 0.62, 1]
    for (const [p, q, tone, wide] of [[[1, -1], [1, 1], c, h], [[1, 1], [-1, 1], c, w], [[-1, 1], [-1, -1], c, h], [[-1, -1], [1, -1], dim, w]] as [number[], number[], RGBA, number][]) quad(surface, [at(a, p[0], p[1]), at(b, p[0], p[1]), at(b, q[0], q[1]), at(a, q[0], q[1])], l, wide, tone, hard)
    if (ends) { quad(surface, [at(a, -1, -1), at(a, 1, -1), at(a, 1, 1), at(a, -1, 1)], w, h, c, hard); quad(surface, [at(b, 1, -1), at(b, -1, -1), at(b, -1, 1), at(b, 1, 1)], w, h, c, hard) }
  }
  type H = (s: number) => number
  /** Lying along the line between offsets, facing up (or down). */
  const flat = (surface: Surface, s: number, t: number, l: number | H, r: number | H, y: H, c: RGBA, hard = false, down = false) => {
    const f = (v: number | H, q: number) => (typeof v === 'number' ? v : v(q)), [a, b] = down ? [t, s] : [s, t]
    quad(surface, [P(a, f(l, a), y(a)), P(a, f(r, a), y(a)), P(b, f(r, b), y(b)), P(b, f(l, b), y(b))], f(r, a) - f(l, a), t - s, c, hard)
  }
  /** Upright along the line, facing left (-1) or right (1). */
  const upright = (surface: Surface, s: number, t: number, o: number | H, side: number, y0: H, y1: H, c: RGBA | RGBA[], hard = false) => {
    const f = (q: number) => (typeof o === 'number' ? o : o(q)), [a, b] = side > 0 ? [s, t] : [t, s]
    quad(surface, [P(a, f(a), y0(a)), P(b, f(b), y0(b)), P(b, f(b), y1(b)), P(a, f(a), y1(a))], t - s, y1(a) - y0(a), c, hard, a)
  }
  const beam = (surface: Surface, s: number, t: number, o: number | H, w: number, y0: H, y1: H, c: RGBA, hard = false, under = false) => {
    const f = (q: number) => (typeof o === 'number' ? o : o(q))
    upright(surface, s, t, (q) => f(q) - w / 2, -1, y0, y1, c, hard)
    upright(surface, s, t, (q) => f(q) + w / 2, 1, y0, y1, c, hard)
    flat(surface, s, t, (q) => f(q) - w / 2, (q) => f(q) + w / 2, y1, c, hard)
    if (under) flat(surface, s, t, (q) => f(q) - w / 2, (q) => f(q) + w / 2, y0, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6, 1], false, true)
  }
  /** Solid but not seen, from both sides. */
  const stop = (s: number, t: number, o: number | H, y0: H, y1: H) => { const f = (q: number) => (typeof o === 'number' ? o : o(q)), q = [P(s, f(s), y0(s)), P(t, f(t), y0(t)), P(t, f(t), y1(t)), P(s, f(s), y1(s))]; push(q); push([q[3], q[2], q[1], q[0]]) }
  /** A block square to the line, upright, between two offsets. */
  const block = (surface: Surface, s: number, long: number, l: number, r: number, y0: number, y1: number, c: RGBA | [RGBA, RGBA], hard = false) => {
    const [lo, hi] = (Array.isArray(c[0]) ? c : [c, c]) as [RGBA, RGBA], a = s - long / 2, b = s + long / 2, h = y1 - y0
    quad(surface, [P(a, l, y0), P(a, r, y0), P(a, r, y1), P(a, l, y1)], r - l, h, [lo, lo, hi, hi], hard)
    quad(surface, [P(b, r, y0), P(b, l, y0), P(b, l, y1), P(b, r, y1)], r - l, h, [lo, lo, hi, hi], hard)
    quad(surface, [P(a, r, y0), P(b, r, y0), P(b, r, y1), P(a, r, y1)], long, h, [lo, lo, hi, hi], hard)
    quad(surface, [P(b, l, y0), P(a, l, y0), P(a, l, y1), P(b, l, y1)], long, h, [lo, lo, hi, hi], hard)
    quad(surface, [P(a, l, y1), P(a, r, y1), P(b, r, y1), P(b, l, y1)], r - l, long, hi, hard)
    quad(surface, [P(b, l, y0), P(b, r, y0), P(a, r, y0), P(a, l, y0)], r - l, long, SOFFIT)
  }
  /** Concrete posts with rails between them; solid to a wheel as one plain wall. */
  const railing = (s: number, t: number, o: number | H, y: H, c: RGBA, rails: number[], posts: number, tall = 1.12) => {
    const f = (q: number) => (typeof o === 'number' ? o : o(q))
    beam('concrete', s, t, o, 0.26, (q) => y(q) - 0.05, (q) => y(q) + 0.2, c)
    for (const r of rails) beam('concrete', s, t, o, 0.1, (q) => y(q) + r - 0.055, (q) => y(q) + r + 0.055, c, false, true)
    for (let q = Math.ceil(s / posts) * posts; q < t - 0.01; q += posts) block('concrete', q, 0.22, f(q) - 0.12, f(q) + 0.12, y(q), y(q) + tall, c)
    stop(s, t, o, (q) => y(q) - 0.05, (q) => y(q) + 1.1)
  }
  /** Bagmati Bridge's red wall: small arched niches in both faces, a coping, and a stouter pillar now and then. */
  const parapet = (s: number, t: number, o: number | H, y: H) => {
    const f = (q: number) => (typeof o === 'number' ? o : o(q)), tall = 0.98
    beam('plaster', s, t, o, 0.26, (q) => y(q) - 0.05, (q) => y(q) + tall, RED)
    beam('plaster', s, t, o, 0.36, (q) => y(q) - 0.05, (q) => y(q) + 0.16, RED)
    beam('plaster', s, t, o, 0.4, (q) => y(q) + tall, (q) => y(q) + tall + 0.1, COPE, false, true)
    for (const [u, v] of steps(s, t, 0.87)) for (const e of [-1, 1]) {
      const m = (u + v) / 2, w = 0.17, face = (q: number) => f(q) + e * 0.142, spring = 0.6
      upright('dark', m - w, m + w, face, e, (q) => y(q) + 0.27, (q) => y(q) + spring, NICHE)
      upright('dark', m - w * 0.72, m + w * 0.72, face, e, (q) => y(q) + spring, (q) => y(q) + spring + 0.1, NICHE)
      upright('dark', m - w * 0.32, m + w * 0.32, face, e, (q) => y(q) + spring + 0.1, (q) => y(q) + spring + 0.17, NICHE)
    }
    if (Math.floor(s / 10.4) !== Math.floor(t / 10.4)) { block('plaster', t, 0.42, f(t) - 0.21, f(t) + 0.21, y(t) - 0.05, y(t) + 1.2, RED); block('plaster', t, 0.54, f(t) - 0.27, f(t) + 0.27, y(t) + 1.2, y(t) + 1.3, COPE) }
    stop(s, t, o, (q) => y(q) - 0.05, (q) => y(q) + 1.1)
  }
  const lamp = (s: number, o: number, y: number, side: number) => {
    const p = P(s, o, y), q = P(s, o - side, y), turn = Math.atan2(-(q[2] - p[2]), q[0] - p[0])
    pen.place('lamppost', p[0], p[1], p[2], turn, 1, 1.35, 1.6)
    pen.place('lampglass', p[0], p[1] + 1.3, p[2], turn, 1, 1, 1.6)
  }
  return { pen, solid, quad, bar, flat, upright, beam, stop, block, railing, parapet, lamp, push }
}

export const lineFrame = (line: [number, number][], valley: Valley) => {
  const at = along(line)
  const way = (s: number) => { const a = at(s - 1.2), b = at(s + 1.2), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
  const P = (s: number, o: number, y: number): V => { const [x, z] = at(s), [ux, uz] = way(s); return [valley.x + x - uz * o, y, valley.z + z + ux * o] }
  return { at, way, P, ground: (s: number, o = 0) => { const p = P(s, o, 0); return valley.ground(p[0], p[2]) } }
}
export const steps = (a: number, b: number, step: number) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n }, (_, i) => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n] as [number, number]) }

/** One carriageway of Bagmati Bridge, with its walled approach on the Kupondole side. */
export function drawBagmati(lift: Lift, valley: Valley, works: Works) {
  const { P, ground } = lineFrame(lift.line, valley), { pen, quad, bar, flat, upright, beam, block, parapet } = kitFor(P)
  // The footpath is on the outer side of each deck.
  const out = lift.name === 'bagmati' ? 1 : -1, y = lift.level, half = lift.half, steel = STEEL[lift.name as 'bagmati']
  const WALK = 1.65, FIRST = 14, inner = (s: number) => -out * (half(s) + 0.45), outer = (s: number) => out * (half(s) + WALK + 0.15), SLAB = 0.3, DEEP = 1.35
  const up = (k: number) => (s: number) => y(s) + k, low = (a: number, b: number) => Math.min(a, b), high = Math.max
  const left = (s: number) => low(inner(s), outer(s)) - 0.2, right = (s: number) => high(inner(s), outer(s)) + 0.2
  for (const [s, t] of steps(lift.from, lift.to, 2.6)) {
    const bridge = s >= FIRST - 0.1 && t <= lift.deck + 0.1
    // Tarmac, cut along its middle so that it follows a curve.
    flat('road', s, t, (q) => -half(q), 0, y, TAR, true)
    flat('road', s, t, 0, half, y, TAR, true)
    // Kerbs in black and yellow, the paved walk, and railings; they rise from the street at each end.
    const ease = (q: number) => Math.min(1, high(0, (q - lift.from) / 3), high(0, (lift.to - q) / 3)), step = (q: number) => y(q) + 0.17 * ease(q)
    const edge = (q: number) => out * half(q), far = (q: number) => outer(q)
    for (let k = 0; k < 3; k++) { const a = s + ((t - s) * k) / 3, b = s + ((t - s) * (k + 1)) / 3, tone = Math.floor(a / 0.9) % 2 ? tint('#26262a') : tint('#d8b23a', 1.1); upright('dark', a, b, edge, -out, y, step, tone); flat('dark', a, b, (q) => low(edge(q), edge(q) + out * 0.18), (q) => high(edge(q), edge(q) + out * 0.18), up(0.172 * Math.min(ease(a), ease(b))), tone) }
    flat('paving', s, t, (q) => low(edge(q) + out * 0.15, far(q)), (q) => high(edge(q) + out * 0.15, far(q)), step, tint('#b7aea0', 1.05), true)
    flat('concrete', s, t, (q) => low(-edge(q), inner(q)), (q) => high(-edge(q), inner(q)), up(0.02), CAST, true)
    parapet(s, t, outer, step)
    // Toward Kupondole the inner wall ends at the island with the gate (thanksgate.ts).
    if (t < ISLAND + 0.6) parapet(s, t, inner, up(0.02))
    // Lines: yellow at the edges, dashes between lanes.
    for (const e of [-1, 1]) flat('dark', s, t, (q) => e * (half(q) - 0.3) - 0.05, (q) => e * (half(q) - 0.3) + 0.05, up(0.012), [0.72, 0.5, 0.12, 1])
    const lanes = lift.name === 'bagmati' && s < lift.deck ? [-1.5, 1.5] : [0]
    if (Math.round(s / 2.6) % 2 === 0) for (const o of lanes) flat('dark', s, t, o - 0.06, o + 0.06, up(0.012), LINE)
    if (bridge) {
      flat('concrete', s, t, left, right, up(-SLAB), SOFFIT, true, true)
      for (const e of [-1, 1]) upright('concrete', s, t, e < 0 ? left : right, e, up(-SLAB - 0.16), up(0.03), [DAMP, DAMP, PALE, PALE], true)
      // Rain has drawn dark streaks down the edge from its spouts.
      if (Math.round(s / 2.6) % 3 === 1) for (const [o, e] of [[left(s), -1], [right(s), 1]] as const) { bar('dark', P(s + 0.4, o - e * 0.5, y(s) - SLAB - 0.05), P(s + 0.4, o + e * 0.32, y(s) - SLAB - 0.2), 0.09, 0.09, tint('#5c5a55')); upright('dark', s + 0.3, s + 0.55, o + e * 0.012, e, up(-SLAB - 0.15), up(-0.08), [0.12, 0.115, 0.1, 1]) }
    } else {
      // Built up between walls of coursed stone.
      for (const e of [-1, 1]) {
        const o = e < 0 ? left : right, foot = (q: number) => Math.min(ground(q, o(q)) - 0.5, y(q) - 0.2)
        upright('oldbrick', s, t, o, e, foot, up(-0.12), [DAMP, DAMP, tint('#a79f92'), tint('#a79f92')], true)
        beam('concrete', s, t, (q) => o(q) - e * 0.1, 0.34, up(-0.14), up(0.03), PALE)
        flat('concrete', s, t, (q) => low(o(q), e < 0 ? low(inner(q), outer(q)) : high(inner(q), outer(q))), (q) => high(o(q), e < 0 ? low(inner(q), outer(q)) : high(inner(q), outer(q))), up(0.02), CAST, true)
      }
    }
  }
  for (const [s, t] of steps(lift.to, lift.to + 6, 2)) flat('road', s, t, (q) => -half(q), half, (q) => ground(q) - 0.012, TAR, true)
  // ---- girders ----
  const top = (s: number) => y(s) - SLAB, foot = (s: number) => top(s) - DEEP, spans = 6, piers = Array.from({ length: spans + 1 }, (_, i) => (i ? (lift.deck * i) / spans : FIRST))
  const lines = [0, 1, 2, 3].map((i) => (s: number) => { const a = left(s) + 1.15, b = right(s) - 1.15; return a + ((b - a) * i) / 3 })
  const pale: RGBA = [steel[0] * 1.15, steel[1] * 1.15, steel[2] * 1.15, 1], dark: RGBA = [steel[0] * 0.7, steel[1] * 0.7, steel[2] * 0.7, 1]
  for (let n = 0; n < spans; n++) {
    const a = piers[n] + 0.12, b = piers[n + 1] - 0.12
    for (const [s, t] of steps(a, b, 5.2)) for (const [g, o] of lines.entries()) {
      beam('dark', s, t, o, 0.03, foot, top, steel)
      for (const [w, u0, u1] of [[0.44, 0, 0.055], [0.3, DEEP - 0.05, DEEP]]) beam('dark', s, t, o, w, (q) => foot(q) + u0, (q) => foot(q) + u1, pale, false, true)
      // Angles riveted along the web, stiffeners down it, and a splice where two lengths meet.
      for (const u of [0.12, DEEP - 0.16]) beam('dark', s, t, o, 0.11, (q) => foot(q) + u - 0.05, (q) => foot(q) + u + 0.05, dark)
      for (const [q] of steps(s, t, 1.3)) block('dark', q, 0.07, o(q) - 0.17, o(q) + 0.17, foot(q) + 0.05, top(q) - 0.05, dark)
      if ((g + n) % 2 === 0) beam('dark', s + 0.35, Math.min(t, s + 1.05), o, 0.075, (q) => foot(q) + 0.2, (q) => top(q) - 0.2, pale)
      if (g === 3) continue
      // Frames between them, crossed, and flat bracing underneath.
      const p = o, q = lines[g + 1], hi = (v: number) => top(v) - 0.2, lo = (v: number) => foot(v) + 0.12
      for (const [u, v] of [[lo, hi], [hi, lo]]) bar('dark', P(s, p(s), u(s)), P(s, q(s), v(s)), 0.08, 0.08, dark, false)
      for (const u of [lo, hi]) bar('dark', P(s, p(s), u(s)), P(s, q(s), u(s)), 0.09, 0.09, dark, false)
      const flip = Math.round((s - a) / 5.2) % 2, [e, f] = flip ? [q, p] : [p, q]
      bar('dark', P(s, e(s), lo(s)), P(t, f(t), lo(t)), 0.09, 0.05, dark, false)
    }
    // The newer bridge carries the water mains, slung under its deck.
    if (lift.name === 'bagmati2') for (const [s, t] of steps(a, b, 8)) for (const k of [-0.42, 0, 0.42]) { const o = (v: number) => (lines[1](v) + lines[2](v)) / 2 + k; bar('dark', P(s, o(s), top(s) - 0.42), P(t, o(t), top(t) - 0.42), 0.26, 0.26, tint('#a9aca8', 0.9), false); block('dark', s, 0.09, o(s) - 0.17, o(s) + 0.17, top(s) - 0.6, top(s) - 0.24, dark) }
  }
  // ---- piers: a wall with rounded ends on a wide footing, a cap, and the bearings ----
  const floor = (s: number, o: number) => { const p = P(s, o, 0); return Math.min(ground(s, o), works.floor(p[0], p[2])) }
  piers.forEach((s, n) => {
    const l = left(s) + 0.35, r = right(s) - 0.35, cap = foot(s) - 0.1, end = n === 0 || n === spans, wide = end ? 0.9 : 1.25
    const base = Math.min(...[l, 0, r].map((o) => floor(s, o))) - 0.8
    for (const o of lines) block('dark', s, 0.5, o(s) - 0.24, o(s) + 0.24, cap, foot(s), tint('#3a3733'))
    // Where two spans meet: a joint across the road.
    flat('dark', s - 0.09, s + 0.09, (q) => -half(q), half, up(0.014), [0.09, 0.09, 0.09, 1])
    if (end) { block('concrete', s + (n ? 0.45 : -0.45), 1.3, l - 0.3, r + 0.3, base, cap, [DAMP, CAST], true); block('concrete', s + (n ? 0.85 : -0.85), 0.4, l - 0.3, r + 0.3, cap, top(s), CAST, true); return }
    block('concrete', s, wide + 0.5, l - 0.1, r + 0.1, cap - 0.65, cap, CAST, true)
    const ring: [number, number][] = [], w = wide / 2, a = l + 0.75, b = r - 0.75
    for (let k = 0; k <= 8; k++) ring.push([Math.cos((Math.PI * k) / 8) * w, b + Math.sin((Math.PI * k) / 8) * w])
    for (let k = 0; k <= 8; k++) ring.push([-Math.cos((Math.PI * k) / 8) * w, a - Math.sin((Math.PI * k) / 8) * w])
    const water = works.shore(P(s, 0, 0)[0], P(s, 0, 0)[2]), tide = Math.max(base + 1.6, water && water.d < 6 ? water.y + 1.2 : base + 1.9)
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], side = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (side < 0.01) return
      // Stained dark as high as the river comes in the rains.
      for (const [y0, y1, c0, c1] of [[base, tide, DAMP, DAMP], [tide, tide + 0.5, DAMP, CAST], [tide + 0.5, cap - 0.6, CAST, CAST]] as [number, number, RGBA, RGBA][]) if (y1 > y0) quad('concrete', [P(s + q[0], q[1], y0), P(s + p[0], p[1], y0), P(s + p[0], p[1], y1), P(s + q[0], q[1], y1)], side, y1 - y0, [c0, c0, c1, c1], true, i)
    })
    block('concrete', s, wide + 1.3, l + 0.1, r - 0.1, base, Math.max(base + 0.5, ground(s) - 0.05 < base + 1.4 ? ground(s) + 0.25 : base + 0.9), DAMP, true)
    // Grass and drift caught against it.
    for (const e of [-1, 1]) { const p = P(s + e * 1.5, (l + r) / 2 + (hash(s, e) - 0.5) * 5, 0), g = floor(s + e * 1.5, 0); if (!works.dug(p[0], p[2], 1)) pen.place('bush', p[0], g - 0.2, p[2], s * e, 1.5, 0.9, 1.4, '#7c8a4c') }
  })
  for (let s = FIRST + 8; s < lift.to - 6; s += 26) { const p = P(s, outer(s) - out * 0.4, y(s) + 0.17), q = P(s, 0, 0), turn = Math.atan2(q[0] - p[0], q[2] - p[2]); pen.place('light', p[0], p[1], p[2], turn); pen.place('lens', p[0], p[1], p[2], turn) }
  return pen.built
}

/** The stretch of riverside road that dips under the decks, its wall on one side and the stream on the other. */
export function drawDip(lift: Lift, others: Lift[], net: Network, valley: Valley, works: Works) {
  const { P, ground } = lineFrame(lift.line, valley), { pen, quad, flat, upright, beam, block, stop } = kitFor(P), y = lift.level
  const inOther = (x: number, z: number, m: number) => others.some((l) => { const a = beside(l.line, x - valley.x, z - valley.z); return !a.end && a.s < l.to && a.s > l.from && a.d < l.half(a.s) + m })
  const deck = (x: number, z: number, m: number) => net.covered(x, z, (c) => !net.chains[c].over, m) || (valley.lifts?.arches ?? []).some((a) => net.covered(x, z, (c) => c !== a.chain, 3.4))
  const W = lift.half(0), WALL = tint('#b9b2a5', 1.15)
  // The river's own bank stops in lengths of eight metres, and further up the road's edge hangs over it:
  // the low wall and the stone are carried on past both ends of the dip.
  const bare = lift.bank ? works.rivers.flatMap((r) => r.at.filter((a, i) => (a.mouth[0] || r.at[i + 1]?.mouth[0] || r.at[i - 1]?.mouth[0]) && Math.hypot(a.x - P(lift.length / 2, 0, 0)[0], a.z - P(lift.length / 2, 0, 0)[2]) < 150)) : []
  const open = (s: number) => { const p = P(s, 0, 0); return bare.some((a) => Math.hypot(a.x - p[0], a.z - p[2]) < 16.5) || (works.shore(p[0], p[2])?.d ?? 99) < 8.4 }
  const yard = (x: number, z: number) => valley.lifts!.yards.some((q) => { const a = beside(q.line, x - valley.x, z - valley.z); return !a.end && a.s > q.from - 1 && a.s < q.to + 1 && a.d < q.half + 2 })
  const before = Math.max(0, lift.from - 13), after = Math.min(lift.length, lift.to + 13)
  for (const [s, t] of [...(bare.length ? [...steps(before, lift.from, 2.6), ...steps(lift.to, after, 2.6)] : []), ...steps(lift.from, lift.to, 2.6)]) {
    const m = (s + t) / 2, deep = ground(m) - y(m), beyond = t <= lift.from + 0.01 || s >= lift.to - 0.01
    if (beyond && !open(m)) continue
    if (beyond) { /* the street's own tarmac */ }
    else if (lift.bank) { flat('road', s, t, -W, 0, y, TAR, true); flat('road', s, t, 0, W, y, TAR, true) }
    else {
      // Only what lies beside the road it leaves, with a kerbed face where it has climbed above that.
      const edge = (q: number) => { for (let o = -W; o < W; o += 0.2) { const p = P(q, o, 0); if (!inOther(p[0], p[2], -0.02)) return o } return W }, a = edge(s), b = edge(t), l = (q: number) => a + ((b - a) * (q - s)) / (t - s)
      if (a < W || b < W) flat('road', s, t, l, W, y, TAR, true)
      if (a > -W + 0.1 && a < W) upright('concrete', s, t, l, -1, (q) => y(q) - 3, y, CAST, true)
    }
    if (Math.round(s / 2.6) % 2 === 0 && lift.name === 'dobi' && !beyond) flat('dark', s, t, -0.06, 0.06, (q) => y(q) + 0.012, LINE)
    const level = beyond || deep < 0.06
    if (level && !open(m)) continue
    for (const side of [-1, 1]) {
      if (level && side < 0) continue
      const o = side * (W + 0.02)
      if ([[m, 0.1], [s, 0.5], [t, 0.5]].some(([q, k]) => { const p = P(q, side * (W + 0.35), 0); return inOther(p[0], p[2], k) })) continue
      const middle = P(m, 0, 0), shore = works.shore(middle[0], middle[2])
      const stream = side > 0 && lift.bank && shore && shore.d < 12.8
      if (level && !stream) continue
      // Under the ends of Tinkune's bridge the ground is open on the road's level.
      const by = P(m, side * (W + 0.35), 0)
      if (!stream && yard(by[0], by[2])) continue
      // Nothing stands on another road where they meet.
      if (lift.name.startsWith('tin') && [s, m, t].some((q) => { const p = P(q, side * (W + 0.35), 0); return net.covered(p[0], p[2], (c) => net.chains[c].grade === lift.name || !!net.chains[c].over, 0.35) })) continue
      const kerb = (q: number) => y(q) + 0.16
      flat('concrete', s, t, side > 0 ? W - 0.45 : -W, side > 0 ? W : -W + 0.45, kerb, CAST, true)
      upright('concrete', s, t, side * (W - 0.45), -side, y, kerb, CAST, true)
      if (stream) {
        // A low wall, then stone down to the water.
        beam('concrete', s, t, side * (W + 0.2), 0.4, (q) => y(q) - 0.6, (q) => y(q) + 0.75, WALL, true)
        if (Math.floor(s / 2.6) % 3 === 0) upright('dark', s, s + 0.05, side * (W - 0.012), -side, kerb, (q) => y(q) + 0.75, [0.2, 0.19, 0.17, 1])
        const reach = (q: number) => { for (let d = 0.5; d < 13; d += 0.25) { const p = P(q, W + d, 0), w = works.shore(p[0], p[2]); if (!w || w.d < -0.4) return [W + d, (w?.y ?? y(q)) - 0.9] } return [W + 13, y(q) - 2] }
        const [a, b] = [reach(s), reach(t)], stone = tint('#8f877a')
        // Where it runs further off, a strip of trodden earth lies between.
        const lip = (q: number[], v: number): V => P(v, Math.max(W + 0.38, q[0] - Math.max(1.6, (y(v) - q[1]) * 1.1)), y(v) + 0.1), [c, d] = [lip(a, s), lip(b, t)]
        quad('soil', [P(s, W + 0.3, y(s) + 0.12), c, d, P(t, W + 0.3, y(t) + 0.12)], 3, t - s, tint('#9a917c'), true)
        quad('oldbrick', [P(s, a[0], a[1]), P(t, b[0], b[1]), d, c], t - s, 2.4, [DAMP, DAMP, stone, stone], true, s)
        if (hash(s, 3) < 0.6) { const p = P(m, W + 0.9 + hash(s, 4), 0); pen.place('bush', p[0], y(m) - 0.5, p[2], s, 0.9, 0.7, 0.9, hash(s, 5) < 0.5 ? '#6f8f4c' : '#8c8a4e') }
        continue
      }
      const top = (q: number) => ground(q, side * (W + 0.3))
      upright('concrete', s, t, o, -side, (q) => y(q) - 0.1, top, [DAMP, DAMP, WALL, WALL], true)
      if (Math.round(s / 2.6) % 2 === 0 && deep > 0.6) upright('dark', s, s + 0.045, o - side * 0.012, -side, kerb, top, [0.17, 0.16, 0.15, 1])
      if (deep > 2) upright('dark', s, t, o - side * 0.01, -side, (q) => y(q) + 1.02, (q) => y(q) + 1.06, [0.24, 0.22, 0.19, 1])
      // Level ground behind it, unless that is a road's or the other branch's.
      for (const [a, b] of [[0, 2], [2, 4], [4, 6.4]]) {
        const [l, r] = side > 0 ? [W + a, W + b] : [-W - b, -W - a], mid = P(m, (l + r) / 2, 0)
        if (inOther(mid[0], mid[2], 1.5)) continue
        const under = net.covered(mid[0], mid[2], -1, 0.4) ? 0.05 : 0.02, A = (q: number, f: number): V => P(q, f, ground(q, f) - under)
        quad('concrete', [A(s, l), A(s, r), A(t, r), A(t, l)], b - a, t - s, tint('#a59d8e', 0.9), true)
      }
      const brink = P(m, side * (W + 0.25), 0)
      if (deep > 0.35 && !deck(brink[0], brink[2], 0.7)) {
        beam('concrete', s, t, side * (W + 0.2), 0.36, (q) => top(q) - 0.05, (q) => top(q) + 0.4, PALE, true)
        for (const k of [0.72, 1.02]) beam('dark', s, t, side * (W + 0.2), 0.06, (q) => top(q) + k - 0.03, (q) => top(q) + k + 0.03, tint('#7f8a86'))
        block('dark', s, 0.08, side * (W + 0.2) - 0.04, side * (W + 0.2) + 0.04, top(s) + 0.4, top(s) + 1.05, tint('#7f8a86'))
        stop(s, t, side * (W + 0.2), top, (q) => top(q) + 1.05)
      }
    }
  }
  for (const [a, b] of [[lift.from - 6, lift.from], [lift.to, lift.to + 6]]) if (a >= 0 && b <= lift.length) for (const [s, t] of steps(a, b, 2)) flat('road', s, t, -W, W, (q) => ground(q) - 0.012, TAR, true)
  if (lift.name === 'dobi') {
    // Under the two older decks: columns between the road and the stream, with a beam across their heads.
    for (const c of net.chains) {
      if (!c.valley || !c.over || (c.cls ?? 0) < 5) continue
      for (let i = 1; i < c.points.length; i++) {
        const [p, q] = [c.points[i - 1], c.points[i]], a = beside(lift.line, (p[0] + q[0]) / 2 - valley.x, (p[2] + q[2]) / 2 - valley.z)
        if (a.end || a.d > 4.2 || a.s < lift.from + 40 || a.s > lift.to - 40) continue
        const s = a.s, head = ground(s, W + 0.8) - 0.98
        beam('concrete', s - 4.4, s + 4.4, W + 0.85, 0.7, () => head - 0.6, () => head, CAST, true, true)
        for (const k of [-3.3, 0, 3.3]) block('concrete', s + k, 0.62, W + 0.5, W + 1.15, y(s) - 2, head - 0.6, [DAMP, CAST], true)
        break
      }
    }
    // Shoals of gravel and what the river has left on its far side.
    for (let k = 0; k < 46; k++) {
      const s = lift.from + 34 + hash(k, 1) * 86, o = W + 9 + hash(k, 2) * 14, p = P(s, o, 0), w = works.shore(p[0], p[2])
      if (!w || w.d > -0.6) continue
      const r = 0.7 + hash(k, 3) * 1.9, n = 9, tone = tint(hash(k, 4) < 0.5 ? '#8a8171' : '#6f6a55')
      for (let i = 0; i < n; i++) { const [u, v] = [i, i + 1].map((j) => (j / n) * Math.PI * 2), at = (f: number): V => [p[0] + Math.cos(f) * r * 1.6, w.y - 0.12, p[2] + Math.sin(f) * r]; quad('soil', [[p[0], w.y + 0.12 + r * 0.05, p[2]], [p[0], w.y + 0.12 + r * 0.05, p[2]], at(v), at(u)], r, r, tone); }
      if (hash(k, 6) < 0.55) pen.place('bush', p[0], w.y, p[2], k, 0.5 + r * 0.35, 0.6, 0.5 + r * 0.3, hash(k, 7) < 0.5 ? '#6f8f4c' : '#93934f')
      else pen.place('sack', p[0], w.y + 0.08, p[2], k, 0.6, 0.4, 0.6, ['#c9c4b6', '#4f7fae', '#b8584a'][k % 3])
    }
  }
  return pen.built
}

/** An arch bridge: two ribs tied by the deck, crossing hangers, bracing overhead and a footpath each side. */
export function drawArch(arch: Arch, net: Network, valley: Valley, works: Works) {
  const chain = net.chains[arch.chain], p0 = chain.points[0], p1 = chain.points[chain.points.length - 1], total = Math.hypot(p1[0] - p0[0], p1[2] - p0[2])
  const u = [(p1[0] - p0[0]) / total, (p1[2] - p0[2]) / total]
  const P = (s: number, o: number, y: number): V => [p0[0] + u[0] * s - u[1] * o, y, p0[2] + u[1] * s + u[0] * o]
  const { pen, quad, bar, flat, upright, beam, block, railing, lamp, stop } = kitFor(P)
  const g = (s: number, o = 0) => { const p = P(s, o, 0); return valley.ground(p[0], p[2]) }, { from, to } = arch, half = chain.half
  // Inside is toward the older bridge; the wider footpath is on the outside.
  const RIB = half + 0.82, IN = half + 2.15, OUT = -(half + 3.35), span = to - from, mid = (from + to) / 2, RISE = 9.68
  /** One plane from end to end, a hair over the street's own surface. */
  const y0 = g(from), y1 = g(to), sag = Math.max(0, ...[0.2, 0.35, 0.5, 0.65, 0.8].map((f) => Math.max(...[-half, 0, half].map((o) => g(from + span * f, o))) - (y0 + (y1 - y0) * f)))
  const plane = (s: number) => y0 + (y1 - y0) * ((s - from) / span) + sag
  const crown = (s: number) => { const t = (s - mid) / (span / 2); return RISE * Math.max(0, 1 - t * t) }
  for (const [s, t] of steps(from, to, 2.52)) {
    // The deck lies as the street does; its edges and all that stands on it follow the plane.
    for (const [a, b] of [[-half - 0.3, 0], [0, half + 0.3]]) quad('concrete', [P(s, a, g(s, a) + 0.004), P(s, b, g(s, b) + 0.004), P(t, b, g(t, b) + 0.004), P(t, a, g(t, a) + 0.004)], b - a, t - s, CAST, true)
    flat('concrete', s, t, OUT, IN, (q) => plane(q) - 0.42, SOFFIT, true, true)
    for (const side of [-1, 1]) {
      const rim = side > 0 ? IN : OUT, step = (q: number) => plane(q) + 0.17
      // Kerb, the strip the rib stands on, and the footpath behind it.
      upright('concrete', s, t, side * (half + 0.12), -side, (q) => g(q, side * half) - 0.05, step, GREY, true)
      const [a, b] = side > 0 ? [half + 0.12, IN] : [OUT, -half - 0.12]
      flat('paving', s, t, a, b, step, tint('#b7b0a4', 1.05), true)
      upright('concrete', s, t, rim, side, (q) => plane(q) - 0.62, step, [SOFFIT, SOFFIT, GREY, GREY], true)
      railing(s, t, rim - side * 0.16, step, GREY, [0.48, 0.76, 1.04], 2.1, 1.2)
      // The tie: a deep beam under each rib.
      beam('concrete', s, t, side * RIB, 1, (q) => plane(q) - 1.12, (q) => plane(q) - 0.42, CAST, true, true)
      // What stops a wheel between the hangers.
      stop(s, t, side * (RIB - 0.5), step, (q) => plane(q) + 1.2)
      stop(s, t, side * (RIB + 0.5), step, (q) => plane(q) + 1.2)
      // Brackets under the footpath, tapering to its edge.
      const root = side * (RIB + 0.5), y = plane(s)
      for (const w of [-0.14, 0.14]) { const q = [P(s + w, root, y - 1.1), P(s + w, rim, y - 0.66), P(s + w, rim, y - 0.42), P(s + w, root, y - 0.42)] as [V, V, V, V]; quad('concrete', side * w > 0 ? [q[1], q[0], q[3], q[2]] : q, 1.6, 0.6, CAST) }
      quad('concrete', side > 0 ? [P(s + 0.14, root, y - 1.1), P(s + 0.14, rim, y - 0.66), P(s - 0.14, rim, y - 0.66), P(s - 0.14, root, y - 1.1)] : [P(s - 0.14, root, y - 1.1), P(s - 0.14, rim, y - 0.66), P(s + 0.14, rim, y - 0.66), P(s + 0.14, root, y - 1.1)], 1.6, 0.3, SOFFIT)
    }
    block('concrete', s, 0.4, -RIB + 0.5, RIB - 0.5, plane(s) - 1, plane(s) - 0.4, CAST)
  }
  // Ends of the raised paths, so that nobody trips up a wall.
  for (const [s, way] of [[from, -1], [to, 1]] as const) for (const [a, b] of [[half + 0.12, IN], [OUT, -half - 0.12]]) {
    const e = s + way * 1.6, q: [V, V, V, V] = [P(s, a, plane(s) + 0.17), P(s, b, plane(s) + 0.17), P(e, b, g(e, b) + 0.01), P(e, a, g(e, a) + 0.01)]
    quad('paving', way > 0 ? q : [q[3], q[2], q[1], q[0]], b - a, 1.6, tint('#b7b0a4', 1.05), true)
  }
  // Abutments, down to firm ground.
  for (const [s, way] of [[from, 1], [to, -1]] as const) { const base = Math.min(...[OUT, 0, IN].flatMap((o) => [s, s + way * 2].map((q) => { const p = P(q, o, 0); return Math.min(g(q, o), works.floor(p[0], p[2])) }))) - 0.6; // The road that dips beside the stream passes its corner.
    const open = (o: number) => [0, 0.7, 1.4].every((q) => { const p = P(s + way * q, o, 0); return !valley.lifts!.all.some((l) => { const a = beside(l.line, p[0] - valley.x, p[2] - valley.z); return l.dig && !a.end && a.d < l.half(a.s) + 0.7 }) })
    for (const [l, r] of steps(OUT, IN, 0.9)) if (open(l) && open(r)) block('concrete', s + way * 0.7, 1.4, l, r, base, plane(s) - 0.43, [DAMP, CAST], true) }
  // ---- ribs ----
  const N = 40, slope = (s: number) => (-8 * RISE * (s - mid)) / (span * span)
  const ring = (i: number, side: number) => {
    const s = from + (span * i) / N, m = slope(s), l = Math.hypot(1, m), deep = 0.55 + 0.3 * Math.abs((i / N) * 2 - 1) ** 6, y = plane(s) + crown(s) - 0.1
    return [[0.5, -1], [0.5, 1], [-0.5, 1], [-0.5, -1]].map(([w, d]) => P(s - (m / l) * d * deep, side * RIB + w, y + (d * deep) / l))
  }
  for (const side of [-1, 1]) for (let i = 0; i < N; i++) {
    const a = ring(i, side), b = ring(i + 1, side), long = span / N
    for (const [j, k] of [[0, 1], [1, 2], [2, 3], [3, 0]]) quad('concrete', [a[j], b[j], b[k], a[k]], long, 1.1, j === 3 ? [ARCH[0] * 0.7, ARCH[1] * 0.7, ARCH[2] * 0.7, 1] : ARCH, crown(from + i * long) < 3.4, i * long)
  }
  // ---- hangers: two families of rods leaning either way, so that they cross like netting ----
  const lean = Math.tan((60 * Math.PI) / 180)
  for (const side of [-1, 1]) for (const way of [-1, 1]) for (let s = from + 3; s < to - 2; s += 2.1) {
    let run = 0
    while (run * lean < crown(s + way * run) - 0.35 && s + way * run > from && s + way * run < to) run += 0.05
    if (run * lean < 1.1) continue
    const a = P(s, side * RIB + way * 0.09, plane(s) + 0.17), b = P(s + way * run, side * RIB + way * 0.09, plane(s + way * run) + run * lean)
    bar('dark', a, b, 0.06, 0.06, CABLE, false)
    const turn = unit(sub(b, a))
    for (const [p, k] of [[a, 1], [b, -1]] as const) bar('dark', p, add(p, turn, k * 0.42), 0.12, 0.12, tint('#8d9394'), false)
  }
  // ---- bracing between the ribs, where there is room for a bus beneath ----
  const high = (s: number) => plane(s) + crown(s) - 0.12, low = mid - (span / 2) * Math.sqrt(1 - 6.1 / RISE), bays = 6, bay = (2 * (mid - low)) / bays
  for (let i = 0; i <= bays; i++) {
    const s = low + bay * i
    bar('concrete', P(s, -RIB + 0.5, high(s)), P(s, RIB - 0.5, high(s)), 0.42, 0.5, ARCH, false)
    if (i === bays) break
    // Each bay has a K: from the middle of one beam out to both ribs at the next.
    const t = s + bay, [a, b] = i < bays / 2 ? [t, s] : [s, t]
    for (const side of [-1, 1]) bar('concrete', P(a, 0, high(a)), P(b, side * (RIB - 0.5), high(b)), 0.34, 0.4, ARCH, false)
  }
  for (const f of [0.12, 0.5, 0.88]) lamp(from + span * f, OUT + 0.45, plane(from + span * f) + 0.17, -1)
  // Hazard stripes on the kerb where each rib springs.
  for (const s of [from - 0.02, to + 0.02]) for (const side of [-1, 1]) for (let k = 0; k < 5; k++) block('dark', s, 0.04, side * RIB - 0.5 + k * 0.2, side * RIB - 0.3 + k * 0.2, plane(s) + 0.17, plane(s) + 0.5, k % 2 ? tint('#d8b23a', 1.1) : tint('#26262a'))
  return pen.built
}

/** How far along Bagmati Bridge the island between its two ends begins */
export const ISLAND = 159
export interface Drawn { box: [number, number, number, number]; make(): ReturnType<typeof makePen>['built'] }

/** All of it, each piece with the ground it covers, to be built when first ridden near. */
export function bridgesOf(net: Network, valley: Valley, works: Works): Drawn[] {
  const { all, arches } = valley.lifts ?? { all: [], arches: [] }, named = (n: Lift['name']) => all.find((l) => l.name === n)
  const [old, young, north, south] = [named('bagmati'), named('bagmati2'), named('tinkune'), named('tinkune2')]
  const boxOf = (p: number[][], x = 0, z = 0): Drawn['box'] => [Math.min(...p.map((q) => q[0])) + x, Math.min(...p.map((q) => q[1])) + z, Math.max(...p.map((q) => q[0])) + x, Math.max(...p.map((q) => q[1])) + z]
  return [
    ...all.filter((l) => l !== north && l !== south).map((l): Drawn => {
      const at = along(l.line), p = Array.from({ length: 12 }, (_, i) => at(l.from + ((l.to - l.from) * i) / 11))
      return { box: boxOf(p, valley.x, valley.z), make: () => (l.dig ? drawDip(l, all.filter((o) => o.dig && o !== l), net, valley, works) : drawBagmati(l, valley, works)) }
    }),
    ...(north && south ? [{ box: boxOf(north.line, valley.x, valley.z), make: () => drawTinkune(north, south, valley, works) }] : []),
    ...(old && young ? [{ box: boxOf([150, 200].map(along(old.line)), valley.x, valley.z), make: () => drawGate(old, young, valley) }] : []),
    ...arches.map((a): Drawn => ({ box: boxOf(net.chains[a.chain].points.map((p) => [p[0], p[2]])), make: () => drawArch(a, net, valley, works) })),
  ]
}
