// The bridge between Tinkune and Shantinagar: two carriageways side by side on concrete beams and round
// columns, with a white openwork parapet and a black water main along its side, after a press photograph
// (CREDITS.md). Its line is OpenStreetMap's, and so are the roads that pass under both ends. The arches
// planned beside it since 2015 are not built, so they are not here. Heights, spans and widths of the
// footpaths are estimates.
import { along, type Lift } from '../../shared/lifts'
import type { Valley } from '../../shared/valley'
import type { Works } from '../../shared/works'
import { CAST, DAMP, kitFor, LINE, SOFFIT, steps, TAR } from './bridges'
import { tint, type RGBA, type V } from './pen'

/** Whitewashed concrete, grown grey */
const SLATE: RGBA = [0.95, 1.06, 1.24, 1]
const WHITE = tint('#f1f0ec', 1.35), PIPE = tint('#2f3234', 0.9), EARTH = tint('#a08f72')

export function drawTinkune(north: Lift, south: Lift, valley: Valley, works: Works) {
  const a = along(north.line), b = along(south.line), end = north.to, deck = Math.min(north.deck, south.deck)
  const way = (s: number) => { const p = a(s - 1.5), q = a(s + 1.5), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l] }
  const P = (s: number, o: number, y: number): V => { const p = a(s), q = b(s), [ux, uz] = way(s); return [valley.x + (p[0] + q[0]) / 2 - uz * o, y, valley.z + (p[1] + q[1]) / 2 + ux * o] }
  const { pen, quad, bar, flat, upright, beam, block, stop } = kitFor(P)
  const ground = (s: number, o = 0) => { const p = P(s, o, 0); return valley.ground(p[0], p[2]) }
  /** Half the way between the two middles, the edge of the tarmac, and the outer face of the footpath. */
  const apart = (s: number) => { const p = a(s), q = b(s); return Math.hypot(p[0] - q[0], p[1] - q[1]) / 2 }, edge = (s: number) => apart(s) + north.half(s), rim = (s: number) => edge(s) + 1.75
  /** The road's height: each carriageway at its own, level across to its kerb. */
  const Y = (s: number, o: number) => { const t = Math.max(0, Math.min(1, (o / apart(s) + 1) / 2)), y0 = north.level(s), y1 = south.level(s); return y0 + (y1 - y0) * t }
  const side = (e: number, k = 0) => (s: number) => Y(s, e * 9) + k
  const FIRST = 14.5, LAST = 97, SLAB = 0.24, DEEP = 0.86, soffit = (s: number) => Y(s, 0) - SLAB - DEEP
  const ease = (s: number) => Math.min(1, Math.max(0, s / 3), Math.max(0, (end - s) / 3))
  for (const [s, t] of steps(0, end, 2.6)) {
    const bridge = s > FIRST - 0.1 && t < LAST + 0.1
    for (const [l, r] of [[(q: number) => -edge(q), (q: number) => -apart(q)], [(q: number) => -apart(q), () => 0], [() => 0, apart], [apart, edge]] as ((q: number) => number)[][]) quad('road', [P(s, l(s), Y(s, l(s))), P(s, r(s), Y(s, r(s))), P(t, r(t), Y(t, r(t))), P(t, l(t), Y(t, l(t)))], r(s) - l(s), t - s, TAR, true)
    // A double white line down the middle, dashes between the lanes and yellow at the edges.
    for (const o of [-0.16, 0.16]) flat('dark', s, t, o - 0.05, o + 0.05, (q) => Y(q, 0) + 0.012, LINE)
    for (const e of [-1, 1]) {
      const y = side(e), step = (q: number) => y(q) + 0.17 * ease(q), out = (q: number) => e * rim(q), kerb = (q: number) => e * edge(q)
      if (Math.round(s / 2.6) % 2 === 0) flat('dark', s, t, (q) => e * apart(q) - 0.06, (q) => e * apart(q) + 0.06, (q) => y(q) + 0.012, LINE)
      flat('dark', s, t, (q) => e * (edge(q) - 0.3) - 0.05, (q) => e * (edge(q) - 0.3) + 0.05, (q) => y(q) + 0.012, [0.72, 0.5, 0.12, 1])
      for (let k = 0; k < 3; k++) { const u = s + ((t - s) * k) / 3, v = s + ((t - s) * (k + 1)) / 3, tone = Math.floor(u / 0.9) % 2 ? tint('#232326') : tint('#d8d7d2', 0.95); upright('dark', u, v, kerb, -e, y, step, tone); flat('dark', u, v, (q) => Math.min(kerb(q), kerb(q) + e * 0.18), (q) => Math.max(kerb(q), kerb(q) + e * 0.18), (q) => step(q) + 0.002, tone) }
      flat('paving', s, t, (q) => Math.min(kerb(q) + e * 0.15, out(q)), (q) => Math.max(kerb(q) + e * 0.15, out(q)), step, tint('#b9b2a6', 1.05), true)
      if (bridge) {
        // The edge of the slab, stained by rain, and the slab from below.
        upright('concrete', s, t, out, e, (q) => y(q) - SLAB - 0.12, step, [[0.5, 0.55, 0.62, 1], [0.5, 0.55, 0.62, 1], SLATE, SLATE], true)
        flat('concrete', s, t, (q) => Math.min(0, out(q)), (q) => Math.max(0, out(q)), (q) => Y(q, 0) - SLAB, SOFFIT, true, true)
      } else {
        const foot = (q: number) => Math.min(ground(q, out(q)) - 0.5, y(q) - 0.2)
        upright('oldbrick', s, t, out, e, foot, (q) => y(q) - 0.1, [DAMP, DAMP, tint('#a8604a'), tint('#a8604a')], true)
        beam('concrete', s, t, (q) => out(q) - e * 0.12, 0.34, (q) => y(q) - 0.12, (q) => step(q) + 0.01, CAST)
      }
    }
  }
  for (const [s, t] of steps(end, end + 1, 1)) for (const e of [-1, 1]) flat('road', s, t, (q) => Math.min(0, e * edge(q)), (q) => Math.max(0, e * edge(q)), (q) => ground(q, e * 3.5) - 0.012, TAR, true)
  // ---- the white parapet: posts, two rails, and a ring between crossed bars in every bay ----
  for (const e of [-1, 1]) {
    const o = (s: number) => e * (rim(s) - 0.12), foot = (s: number) => side(e)(s) + 0.17, from = 11.5, to = 112, bay = 1.26, H = 1.02
    for (const [s, t] of steps(from, to, bay)) {
      for (const [y0, y1, w] of [[-0.04, 0.16, 0.22], [H - 0.13, H, 0.24]]) beam('plaster', s, t, o, w, (q) => foot(q) + y0, (q) => foot(q) + y1, WHITE, false, y0 > 0)
      block('plaster', s, 0.16, o(s) - 0.09, o(s) + 0.09, foot(s), foot(s) + H - 0.1, WHITE)
      const m = (s + t) / 2, y = foot(m) + 0.525, r = 0.25, at = (u: number, v: number) => P(m + u, o(m), y + v)
      for (let k = 0; k < 8; k++) { const [p, q] = [k, k + 1].map((i) => (i * Math.PI) / 4 + Math.PI / 8); bar('plaster', at(Math.cos(p) * r, Math.sin(p) * r), at(Math.cos(q) * r, Math.sin(q) * r), 0.09, 0.07, WHITE, false) }
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar('plaster', at(u * 0.19, v * 0.19), at(u * 0.55, v * 0.365), 0.08, 0.07, WHITE, false)
      for (const u of [-1, 1]) bar('plaster', at(u * r, 0), at(u * 0.56, 0), 0.08, 0.06, WHITE, false)
      stop(s, t, o, foot, (q) => foot(q) + H)
    }
    for (const s of [from, to]) for (let k = 0; k < 5; k++) block('plaster', s, 0.34, o(s) - 0.17, o(s) + 0.17, foot(s) - 0.1 + k * 0.28, foot(s) - 0.1 + (k + 1) * 0.28, k % 2 ? tint('#e0b428', 1.15) : tint('#222224'), true)
    // On from there a low rail where the road is still above the ground.
    for (const [s, t] of steps(to + 0.4, end - 5, 2.2)) { block('dark', s, 0.09, o(s) - 0.05, o(s) + 0.05, foot(s), foot(s) + 0.95, tint('#aeb4b6')); for (const k of [0.5, 0.92]) beam('dark', s, t, o, 0.06, (q) => foot(q) + k - 0.03, (q) => foot(q) + k + 0.03, tint('#aeb4b6'), false, true); stop(s, t, o, foot, (q) => foot(q) + 0.95) }
    for (let s = 22; s < end - 12; s += 27) { const p = P(s, o(s) - e * 0.35, foot(s)), q = P(s, 0, 0), turn = Math.atan2(q[0] - p[0], q[2] - p[2]); pen.place('light', p[0], p[1], p[2], turn); pen.place('lens', p[0], p[1], p[2], turn) }
  }
  // ---- beams, caps and columns ----
  const bents = [FIRST, 29, 53, 64, 74.5, LAST], floor = (s: number, o: number) => { const p = P(s, o, 0); return Math.min(ground(s, o), works.floor(p[0], p[2])) }
  const lines = [-7.1, -5.05, -3, -1, 1, 3, 5.05, 7.1]
  for (let n = 1; n < bents.length; n++) for (const [s, t] of steps(bents[n - 1] + 0.05, bents[n] - 0.05, 6)) for (const o of lines) {
    beam('concrete', s, t, o, 0.24, (q) => soffit(q) + 0.2, (q) => Y(q, 0) - SLAB, CAST)
    beam('concrete', s, t, o, 0.5, soffit, (q) => soffit(q) + 0.22, CAST, false, true)
    if (o > 6) for (const w of [s, (s + t) / 2]) block('concrete', w, 0.18, -7, 7, soffit(w) + 0.25, Y(w, 0) - SLAB, SOFFIT)
  }
  bents.forEach((s, n) => {
    const head = soffit(s) - 0.06
    for (const o of lines) block('dark', s, 0.4, o - 0.22, o + 0.22, head, soffit(s), tint('#2e2c2a'))
    flat('dark', s - 0.07, s + 0.07, -edge(s), edge(s), (q) => Math.max(Y(q, -9), Y(q, 9)) + 0.014, [0.09, 0.09, 0.09, 1])
    if (n === 0 || n === bents.length - 1) {
      // The abutment, and its wings along the bank.
      const w = n ? 1 : -1, base = Math.min(...[-9, 0, 9].map((o) => floor(s - w * 1.5, o))) - 0.8
      block('concrete', s + w * 0.35, 1, -8.6, 8.6, base, head, [DAMP, CAST], true)
      block('concrete', s + w * 0.75, 0.3, -8.6, 8.6, head, Y(s, 0) - SLAB, CAST, true)
      return
    }
    block('concrete', s, 1.15, -8, 8, head - 0.75, head, CAST, true)
    for (const o of [-6.1, -2.1, 2.1, 6.1]) {
      const base = floor(s, o) - 1, r = 0.5, N = 12, ring = (k: number): [number, number] => [Math.cos((k * 2 * Math.PI) / N) * r, Math.sin((k * 2 * Math.PI) / N) * r], p = P(s, o, 0), w = works.shore(p[0], p[2]), tide = w && w.d < 4 ? w.y + 1.1 : base + 1.7
      for (let k = 0; k < N; k++) { const u = ring(k), v = ring(k + 1); for (const [y0, y1, c0, c1] of [[base, tide, DAMP, DAMP], [tide, head - 0.7, CAST, CAST]] as [number, number, RGBA, RGBA][]) if (y1 > y0) quad('concrete', [P(s + v[0], o + v[1], y0), P(s + u[0], o + u[1], y0), P(s + u[0], o + u[1], y1), P(s + v[0], o + v[1], y1)], 0.27, y1 - y0, [c0, c0, c1, c1], true, k * 0.27) }
    }
  })
  // The black main along the southern side, on brackets.
  for (const [s, t] of steps(FIRST + 0.3, LAST - 0.3, 6)) {
    const o = (q: number) => rim(q) + 0.24, y = (q: number) => Y(q, 9) - SLAB - 0.42, N = 8, at = (q: number, k: number) => P(q, o(q) + Math.cos((k * 2 * Math.PI) / N) * 0.19, y(q) + Math.sin((k * 2 * Math.PI) / N) * 0.19)
    for (let k = 0; k < N; k++) quad('dark', [at(t, k), at(s, k), at(s, k + 1), at(t, k + 1)], t - s, 0.15, PIPE)
    beam('dark', s, s + 0.16, o, 0.46, (q) => y(q) - 0.23, (q) => y(q) + 0.23, tint('#4a4d4f'), false, true)
    bar('dark', P(s, o(s), y(s) - 0.22), P(s, 7.2, y(s) - 0.05), 0.1, 0.1, tint('#6d5a49'))
  }
  // ---- the open ground under both ends ----
  for (const yard of valley.lifts!.yards) for (const [s, t] of steps(yard.from, yard.to, 2.4)) for (const [l, r] of steps(-yard.half - 2, yard.half + 2, 2.5)) {
    const p = P((s + t) / 2, (l + r) / 2, 0)
    if ((works.shore(p[0], p[2])?.d ?? 99) < 4.6) continue
    const tone = 0.88 + (((s * 7.3 + l * 3.1) % 1) + 1) % 1 * 0.2
    flat('soil', s, t, l, r, () => yard.y - 0.05, [EARTH[0] * tone, EARTH[1] * tone, EARTH[2] * tone, 1], true)
  }
  return pen.built
}
