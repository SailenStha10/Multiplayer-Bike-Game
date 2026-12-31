// Overhead pedestrian bridges, as round Ratna Park and Tundikhel and over the Ring Road: a deck on piers
// with railings, and stairs down to the footpath that people can really climb. Where they stand comes from
// the map (footbridges.json, by scripts/plan-footbridges.ts); no source gives their measures, so width,
// height, colours and the shape of each kind are estimates from press photographs (CREDITS.md).
import type { Valley } from '../../shared/valley'
import { hang, type Art } from './art'
import { hash } from './dwelling'
import type { Part } from './kit'
import { tint, type RGBA, type V } from './pen'
import { makeFrame, type Made } from './places'
import plans from './footbridges.json'
import { bars, drawRing, type Ring } from './skyring'
import skyring from './skyring.json'

type P2 = [number, number]
/** A way down: from its top step along `dir`, `long` metres seen from above; `fold` turns it back beside itself, to the right (1) or left (-1). */
export interface Stair { deck: number; from: P2; dir: P2; long: number; fold: 0 | 1 | -1 }
export interface Bridge { id: number; /** Tundikhel's yellow-railed concrete, the Ring Road's beams, Babarmahal's steel bow, Maitighar's steel frame */ kind: 'city' | 'ring' | 'truss' | 'frame' | 'loop'; /** The ring at Kusunti (skyring.ts) */ ring?: Ring; /** The deck's top above the valley's zero */ level: number; decks: P2[][]; stairs: Stair[]; piers: P2[] }

/** Room for traffic under the beams, the deck's depth, its width, the landing's length and the slope of the steps. */
export const CLEAR = 5.2, DECK = 0.75, WIDE = 2.4, FLIGHT = 1.4
const TREAD = 0.3, RISE = 0.165
/** How long a stair must be, seen from above, to come down so far: with a landing half way, which a folded one turns on. */
export const needs = (drop: number, fold: boolean) => { const run = (Math.max(1, drop) / RISE) * TREAD; return fold ? run / 2 : run + FLIGHT }
/** Where a stair meets the ground. */
export const footOf = (s: Stair): P2 => (s.fold ? [s.from[0] - s.dir[1] * s.fold * (WIDE + 0.2), s.from[1] + s.dir[0] * s.fold * (WIDE + 0.2)] : [s.from[0] + s.dir[0] * s.long, s.from[1] + s.dir[1] * s.long])

export const BRIDGES = [...plans, skyring] as unknown as Bridge[]
export const middleOf = (b: Bridge): P2 => { const all = b.decks.flat(); return [(Math.min(...all.map((p) => p[0])) + Math.max(...all.map((p) => p[0]))) / 2, (Math.min(...all.map((p) => p[1])) + Math.max(...all.map((p) => p[1]))) / 2] }
export const reachOf = (b: Bridge) => { const m = middleOf(b); return Math.max(...[...b.decks.flat(), ...b.stairs.flatMap((s): P2[] => [footOf(s), [s.from[0] + s.dir[0] * (s.long + 2), s.from[1] + s.dir[1] * (s.long + 2)]])].map((p) => Math.hypot(p[0] - m[0], p[1] - m[1]))) + 2 }

const near = (p: P2, a: P2, b: P2) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t) }
const boxes = BRIDGES.map((b) => ({ b, m: middleOf(b), r: reachOf(b) }))
/** Under or on one of the bridges: metres from the valley's middle. `low` counts only what comes down to the ground. */
export function bridged(x: number, z: number, margin = 0, low = false): boolean {
  for (const { b, m, r } of boxes) {
    if (Math.hypot(x - m[0], z - m[1]) > r + margin) continue
    for (const s of b.stairs) {
      const u = (x - s.from[0]) * s.dir[0] + (z - s.from[1]) * s.dir[1], w = -(x - s.from[0]) * s.dir[1] + (z - s.from[1]) * s.dir[0], h = WIDE / 2 + margin
      if (u > -margin && u < s.long + (s.fold ? FLIGHT : 0.6) + margin && w > -h - (s.fold < 0 ? WIDE + 0.2 : 0) && w < h + (s.fold > 0 ? WIDE + 0.2 : 0)) return true
    }
    // The whole of the ring's inside is kept free of trees and poles, and so are its landings with their lifts.
    if (b.ring && (b.ring.landings.some((q) => Math.hypot(q.middle[0] - x, q.middle[1] - z) < 6.5 + margin) || !low && Math.hypot(x - m[0], z - m[1]) < 24)) return true
    if (b.piers.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.6 + margin)) return true
    if (!low && b.decks.some((d) => d.some((p, i) => i > 0 && near([x, z], d[i - 1], p) < WIDE / 2 + margin))) return true
  }
  return false
}

/** The way people take over a bridge: from the foot of one stair, along the deck, down another. Spots from the
 *  valley's middle about 0.7 m apart, each with its height above the valley's zero. */
export function crossingOf(b: Bridge, from: Stair, to: Stair, land: (x: number, z: number) => number): { line: P2[]; ys: number[] } | null {
  const down = (s: Stair): [P2, number][] => {
    const f = footOf(s), low = land(f[0], f[1]), mid = (b.level + low) / 2, run = s.fold ? s.long : (s.long - FLIGHT) / 2, off = s.fold * (WIDE + 0.2), at = (u: number, w = 0): P2 => [s.from[0] + s.dir[0] * u - s.dir[1] * w, s.from[1] + s.dir[1] * u + s.dir[0] * w]
    return s.fold ? [[at(-0.6), b.level], [at(0), b.level], [at(run), mid], [at(run + 0.7), mid], [at(run + 0.7, off), mid], [at(run, off), mid], [at(0, off), low], [at(-0.8, off), low]] : [[at(-0.6), b.level], [at(0), b.level], [at(run), mid], [at(run + FLIGHT), mid], [at(s.long), low], [at(s.long + 0.8), low]]
  }
  // The deck between the two mouths, when both are on one line of it.
  const reach = (s: Stair, p: P2) => Math.hypot(s.from[0] - p[0], s.from[1] - p[1]) < WIDE * 1.4
  for (const d of b.decks) {
    const last = d.length - 1, on = reach(from, d[0]) && reach(to, d[last]) ? d : reach(from, d[last]) && reach(to, d[0]) ? [...d].reverse() : null
    if (!on) continue
    const inner = on.slice(1, -1).map((p): [P2, number] => [p, b.level]), all = [...down(from).reverse(), ...inner, ...down(to)], line: P2[] = [], ys: number[] = []
    all.forEach(([p, y], i) => {
      const [q, z] = all[Math.min(i + 1, all.length - 1)], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.7))
      for (let k = 0; k < (i === all.length - 1 ? 1 : n); k++) { line.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); ys.push(y + ((z - y) * k) / n) }
    })
    return { line, ys }
  }
  return null
}

interface Look { rail: string; dark: string; deck: RGBA; beam: RGBA; side: RGBA; step: RGBA; steel: boolean }
const LOOKS: Record<Bridge['kind'], Look> = {
  city: { rail: '#e2b32f', dark: '#b98a1e', deck: tint('#c9c3b6'), beam: tint('#d8d2c4'), side: tint('#d9a650', 1.05), step: tint('#c4bcac'), steel: false },
  ring: { rail: '#8fa0ab', dark: '#6b7a85', deck: tint('#c6c2b8'), beam: tint('#cfcbc1'), side: tint('#c9c5ba'), step: tint('#bdb8ab'), steel: false },
  truss: { rail: '#b9c0c5', dark: '#8d969c', deck: tint('#aeb2b3'), beam: tint('#a9b0b5'), side: tint('#a9b0b5'), step: tint('#9ea3a4'), steel: true },
  loop: { rail: '#b4bcc1', dark: '#98a1a7', deck: tint('#b3b7b8'), beam: tint('#a9b0b5'), side: tint('#a9b0b5'), step: tint('#cfd4d6', 1.8), steel: true },
  frame: { rail: '#7a5138', dark: '#5c3b29', deck: tint('#a89f92'), beam: tint('#8a5d42'), side: tint('#8a5d42'), step: tint('#93897b'), steel: true },
}

export function drawBridge(b: Bridge, ground: (x: number, z: number) => number, valley: Valley, onRoad: (x: number, z: number, margin: number) => boolean): Made {
  const f = makeFrame(ground, valley.x, valley.z, 0, valley.y + b.level), look = LOOKS[b.kind], { pen } = f
  /** The land's height under a spot, from the deck. */
  const land = (x: number, z: number) => ground(valley.x + x, valley.z + z) - valley.y - b.level
  /** A bar of any slope between two points, thick each way. */
  const bar = (p: V, q: V, t: number, color: string, tall = t, part: Part = 'box') => {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], flat = Math.hypot(dx, dz), l = Math.hypot(flat, dy)
    if (flat < 0.01) { f.put('box', p[0], (p[1] + q[1]) / 2, p[2], t, l, tall, color, 0); return }
    f.put(part, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, t, tall, l, color, Math.atan2(dx, dz), -Math.atan2(dy, flat))
  }
  /** A slab that may slope: `a` and `b` its middle line, half as wide each side, its top at their heights. */
  const slab = (a: V, c: V, half: number, thick: number, top: RGBA, edge: RGBA, solid = true) => {
    const dx = c[0] - a[0], dz = c[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, P = (p: V, w: number, y: number): V => [valley.x + p[0] + nx * w, p[1] + y, valley.z + p[2] + nz * w]
    f.face('concrete', [P(a, half, 0), P(c, half, 0), P(c, -half, 0), P(a, -half, 0)], top, solid)
    f.face('concrete', [P(a, -half, -thick), P(c, -half, -thick), P(c, half, -thick), P(a, half, -thick)], edge.map((k, i) => (i < 3 ? k * 0.55 : k)) as RGBA)
    f.face('concrete', [P(a, half, -thick), P(c, half, -thick), P(c, half, 0), P(a, half, 0)], edge)
    f.face('concrete', [P(c, -half, -thick), P(a, -half, -thick), P(a, -half, 0), P(c, -half, 0)], edge)
    f.face('concrete', [P(c, half, -thick), P(c, -half, -thick), P(c, -half, 0), P(c, half, 0)], edge)
    f.face('concrete', [P(a, -half, -thick), P(a, half, -thick), P(a, half, 0), P(a, -half, 0)], edge)
  }
  /** Railing between two points at its foot, with upright bars, a handrail and posts. */
  const railing = (a: V, c: V, high = 1.12) => {
    if (b.ring) { bars({ f, x: valley.x, z: valley.z, bar }, a, c, high); return }
    const l = Math.hypot(c[0] - a[0], c[2] - a[2]), n = Math.max(1, Math.round(l / 0.14)), at = (t: number, y: number): V => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + y, a[2] + (c[2] - a[2]) * t]
    bar(at(0, high), at(1, high), 0.075, look.rail, 0.06); bar(at(0, 0.13), at(1, 0.13), 0.04, look.dark, 0.04); bar(at(0, high - 0.17), at(1, high - 0.17), 0.035, look.dark, 0.035)
    if (b.kind === 'frame') {
      // Steel mesh: bars that cross.
      const m = Math.max(1, Math.round(l / 0.45))
      for (let k = 0; k < m; k++) { bar(at(k / m, 0.15), at((k + 1) / m, high - 0.2), 0.018, look.dark); bar(at(k / m, high - 0.2), at((k + 1) / m, 0.15), 0.018, look.dark) }
    } else for (let k = 0; k < n; k++) f.put('goods', at((k + 0.5) / n, 0)[0], at((k + 0.5) / n, high / 2)[1], at((k + 0.5) / n, 0)[2], 0.02, high - 0.24, 0.02, look.rail, Math.atan2(c[0] - a[0], c[2] - a[2]))
    const posts = Math.max(1, Math.round(l / 1.7))
    for (let k = 0; k <= posts; k++) { const p = at(k / posts, high / 2); f.put('box', p[0], p[1], p[2], 0.07, high, 0.07, look.dark, Math.atan2(c[0] - a[0], c[2] - a[2])) }
    f.hard([[valley.x + a[0], a[1], valley.z + a[2]], [valley.x + c[0], c[1], valley.z + c[2]], [valley.x + c[0], c[1] + high, valley.z + c[2]], [valley.x + a[0], a[1] + high, valley.z + a[2]]])
  }
  const half = WIDE / 2, turnOf = (d: P2) => Math.atan2(d[0], d[1])
  if (b.ring) drawRing(b.ring, b.piers, { f, x: valley.x, z: valley.z, land, bar, post: solidPost })
  const spans = b.ring ? [] : b.decks.flatMap((d) => d.slice(1).map((q, i) => ({ a: d[i], c: q, first: i === 0, last: i === d.length - 2 })))
  // ---- the deck ----
  spans.forEach(({ a, c }, si) => {
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l, at = (s: number, w: number, y = 0): V => [a[0] + ux * s - uz * w, y, a[1] + uz * s + ux * w]
    slab(at(0, 0), at(l, 0), half, 0.2, look.deck, look.beam)
    // Two beams under it, or steel girders with their ribs.
    for (const w of [-1, 1]) {
      const p = at(0.1, w * (half - 0.32), -0.2), q = at(l - 0.1, w * (half - 0.32), -0.2)
      if (look.steel) { bar(at(0.1, w * (half - 0.1), -0.26), at(l - 0.1, w * (half - 0.1), -0.26), 0.2, look.dark, 0.06); bar(at(0.1, w * (half - 0.1), -0.66), at(l - 0.1, w * (half - 0.1), -0.66), 0.2, look.dark, 0.06); bar(at(0.1, w * (half - 0.1), -0.46), at(l - 0.1, w * (half - 0.1), -0.46), 0.05, look.rail, 0.4); for (let s = 0.6; s < l; s += 1.5) bar(at(s, w * (half - 0.03), -0.28), at(s, w * (half - 0.03), -0.64), 0.12, look.dark, 0.05) }
      else slab(p, q, 0.17, DECK - 0.2, look.beam, look.beam, false)
    }
    // A kerb along each edge, the railing on it, open where another deck or a stair joins.
    for (const w of [-1, 1]) {
      let from = -1
      const n = Math.ceil(l / 0.3), open = (s: number) => { const p = at(s, w * (half - 0.05)), q: P2 = [p[0], p[2]]; return spans.some((o, k) => k !== si && near(q, o.a, o.c) < half - 0.02 && !(Math.min(Math.hypot(o.a[0] - q[0], o.a[1] - q[1]), Math.hypot(o.c[0] - q[0], o.c[1] - q[1])) > 99)) || b.stairs.some((t) => { const du = (q[0] - t.from[0]) * t.dir[0] + (q[1] - t.from[1]) * t.dir[1], dw = -(q[0] - t.from[0]) * t.dir[1] + (q[1] - t.from[1]) * t.dir[0]; return Math.abs(du) < 0.9 && Math.abs(dw) < half - 0.03 }) }
      for (let k = 0; k <= n; k++) {
        const s = (k / n) * l, shut = !open(s)
        if (shut && from < 0) from = s
        if ((!shut || k === n) && from >= 0) { const to = shut ? s : s - l / n; if (to - from > 0.25) { bar(at(from, w * (half - 0.07), 0.05), at(to, w * (half - 0.07), 0.05), 0.12, b.kind === 'city' ? '#cfc7b6' : look.dark, 0.1); railing(at(from, w * (half - 0.07), 0.08), at(to, w * (half - 0.07), 0.08)) } from = -1 }
      }
    }
    // Closed off at a free end where no stair goes straight on.
    for (const [end, s, dir] of [[a, 0.06, -1], [c, l - 0.06, 1]] as [P2, number, number][]) {
      if (spans.some((o, k) => k !== si && Math.min(Math.hypot(o.a[0] - end[0], o.a[1] - end[1]), Math.hypot(o.c[0] - end[0], o.c[1] - end[1])) < 0.6)) continue
      if (b.stairs.some((t) => Math.hypot(t.from[0] - end[0], t.from[1] - end[1]) < 0.4 && (t.dir[0] * ux + t.dir[1] * uz) * dir > 0.5)) continue
      railing(at(s, -(half - 0.07), 0.08), at(s, half - 0.07, 0.08))
    }
    // The steel bow over Babarmahal: an arch each side, hangers, crossed ties and bars overhead.
    if (b.kind === 'truss') {
      const n = 10, rise = (t: number) => 0.4 + 2.5 * Math.sin(Math.PI * t) ** 0.8
      for (const w of [-1, 1]) for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, o = w * (half + 0.12)
        bar(at(l * t0, o, rise(t0)), at(l * t1, o, rise(t1)), 0.2, look.rail, 0.2)
        if (k) { bar(at(l * t0, o, -0.3), at(l * t0, o, rise(t0)), 0.12, look.rail, 0.12); f.put('box', at(l * t0, o)[0], rise(t0) - 0.02, at(l * t0, o)[2], 0.05, 0.42, 0.5, look.dark, Math.atan2(ux, uz)) }
        bar(at(l * t0, o, k % 2 ? rise(t0) : 0), at(l * t1, o, k % 2 ? 0 : rise(t1)), 0.09, look.rail, 0.09)
        if (w > 0 && k > 2 && k < n - 1) bar(at(l * t0, -half - 0.12, rise(t0)), at(l * t0, half + 0.12, rise(t0)), 0.1, look.rail, 0.1)
      }
    }
    // Advertisements hung on the sides over the road, on the city's bridges and some of the others.
    if (b.kind === 'city' || (b.kind === 'ring' && hash(b.id % 9973, si) < 0.45)) for (const w of [-1, 1]) {
      const over = Array.from({ length: Math.floor(l) }, (_, s) => s).filter((s) => { const p = at(s + 0.5, 0); return onRoad(valley.x + p[0], valley.z + p[2], -0.4) })
      if (over.length < 5) continue
      const mid = (over[0] + over[over.length - 1] + 1) / 2, wide = Math.min(4.4, (over.length - 0.5) / 2), kinds = ['tea', 'noodles', 'bank', 'trek', 'phone', 'cement', 'college', 'bike'] as const
      for (const [m, i] of [[mid - wide / 2 - 0.12, 0], [mid + wide / 2 + 0.12, 1]] as const) {
        if (over.length < 9 && i) continue
        const s0 = (over.length < 9 ? mid : m) - wide / 2, y0 = -0.52, y1 = y0 + wide / 2, out = w * (half + 0.14), P = (s: number, y: number, o = out): V => { const p = at(s, o, y); return [valley.x + p[0], p[1], valley.z + p[2]] }
        const what = `a:${kinds[(Math.floor(hash(b.id % 9973, si, w + 7) * kinds.length) + i * 3) % kinds.length]}` as Art, q: [V, V, V, V] = w > 0 ? [P(s0, y0), P(s0 + wide, y0), P(s0 + wide, y1), P(s0, y1)] : [P(s0 + wide, y0), P(s0, y0), P(s0, y1), P(s0 + wide, y1)]
        hang(pen, what, q, 0.95)
        for (const y of [y0 - 0.03, y1 + 0.03]) bar(at(s0 - 0.04, w * (half + 0.09), y), at(s0 + wide + 0.04, w * (half + 0.09), y), 0.06, '#4c5257', 0.06)
        for (const s of [s0, s0 + wide / 2, s0 + wide]) bar(at(s, w * (half + 0.08), y0), at(s, w * (half + 0.08), y1), 0.05, '#4c5257', 0.05)
      }
    }
    // Lamps on the railing posts.
    for (let s = 2.5; s < l - 1; s += 9) { const w = half - 0.07, p = at(s, w); bar(at(s, w, 1), at(s, w, 3), 0.06, look.dark, 0.06); bar(at(s, w, 2.97), at(s, w - 0.7, 3.05), 0.05, look.dark, 0.05); f.put('lens', p[0] + uz * 0.62, 3.0, p[2] - ux * 0.62, 1, 1, 1, '#ffffff', turnOf([ux, uz])) }
  })
  // ---- the piers ----
  for (const p of b.ring ? [] : b.piers) {
    const span = spans.reduce((m, o) => (near(p, o.a, o.c) < near(p, m.a, m.c) ? o : m)), t = Math.atan2(span.c[0] - span.a[0], span.c[1] - span.a[1]), low = land(p[0], p[1]) - 0.5, top = -DECK
    if (look.steel) {
      for (const w of [-0.85, 0.85]) { const x = p[0] + Math.cos(t) * w, z = p[1] - Math.sin(t) * w; f.put('box', x, (low + top) / 2, z, 0.26, top - low, 0.3, look.dark, t); f.put('box', x, low + 0.62, z, 0.55, 0.3, 0.55, '#b5b0a4', t); solidPost(x, z, 0.16, low, top) }
      for (const [y0, y1] of [[low + 1, top - 0.3], [top - 0.3, low + 1]]) bar([p[0] - Math.cos(t) * 0.85, y0, p[1] + Math.sin(t) * 0.85], [p[0] + Math.cos(t) * 0.85, y1, p[1] - Math.sin(t) * 0.85], 0.08, look.rail)
      f.put('box', p[0], top - 0.12, p[1], 2.2, 0.24, 0.3, look.dark, t)
    } else {
      // A round column under a hammer head; black and yellow at the height of a bumper.
      const c = b.kind === 'city' ? '#d8d0be' : '#c4bfb3'
      f.put('drum', p[0], low, p[1], 0.75, top - low - 0.4, 0.75, c)
      f.put('box', p[0], top - 0.2, p[1], 2.1, 0.4, 0.8, c, t); f.put('box', p[0], top - 0.5, p[1], 1.3, 0.3, 0.76, c, t)
      for (let k = 0; k < 4; k++) f.put('drum', p[0], low + 0.72 + k * 0.24, p[1], 0.77, 0.24, 0.77, k % 2 ? '#1f1f21' : '#e3b41f')
      solidPost(p[0], p[1], 0.36, low, top)
    }
  }
  function solidPost(x: number, z: number, r: number, y0: number, y1: number) {
    const q = [[-r, -r], [r, -r], [r, r], [-r, r]]
    q.forEach((a, i) => { const c = q[(i + 1) % 4]; f.hard([[valley.x + x + a[0], y0, valley.z + z + a[1]], [valley.x + x + c[0], y0, valley.z + z + c[1]], [valley.x + x + c[0], y1, valley.z + z + c[1]], [valley.x + x + a[0], y1, valley.z + z + a[1]]]) })
  }
  // ---- the stairs ----
  for (const s of b.stairs) {
    const [dx, dz] = s.dir, foot = footOf(s), drop = -land(foot[0], foot[1]), off = s.fold * (WIDE + 0.2), at = (u: number, w: number, y: number): V => [s.from[0] + dx * u - dz * w, y, s.from[1] + dz * u + dx * w]
    /** Two flights: where each begins and ends, across which line, and the heights at both. */
    const run = s.fold ? s.long : (s.long - FLIGHT) / 2, mid = -drop / 2, flights = s.fold ? [[0, run, 0, 0, mid], [run, 0, off, mid, -drop]] : [[0, run, 0, 0, mid], [run + FLIGHT, s.long, 0, mid, -drop]]
    for (const [u0, u1, w, y0, y1] of flights) {
      const n = Math.max(2, Math.round((y0 - y1) / RISE)), way = Math.sign(u1 - u0), h = half - 0.08
      const P = (u: number, o: number, y: number): V => { const p = at(u, w + o, y); return [valley.x + p[0], p[1], valley.z + p[2]] }
      for (let k = 0; k < n; k++) {
        const a = u0 + ((u1 - u0) * k) / n, c = u0 + ((u1 - u0) * (k + 1)) / n, y = y0 - ((y0 - y1) * (k + 1)) / n, up = y0 - ((y0 - y1) * k) / n
        const flat: [V, V, V, V] = [P(a, h, y), P(c, h, y), P(c, -h, y), P(a, -h, y)], face: [V, V, V, V] = [P(a, h, y), P(a, -h, y), P(a, -h, up), P(a, h, up)]
        f.face('concrete', way > 0 ? flat : [flat[1], flat[0], flat[3], flat[2]], look.step); f.face('concrete', way > 0 ? face : [face[1], face[0], face[3], face[2]], look.step.map((q, i) => (i < 3 ? q * 0.8 : q)) as RGBA)
        // The steel edge of each step.
        if (k < n - 1) f.put('goods', at(c - way * 0.03, w, 0)[0], y - 0.005, at(c - way * 0.03, w, 0)[2], h * 2, 0.03, 0.05, b.kind === 'city' ? '#4a4f55' : look.dark, turnOf(s.dir))
      }
      // A slope to walk on, under the drawn steps.
      const ramp: [V, V, V, V] = [P(u0, h, y0), P(u1, h, y1), P(u1, -h, y1), P(u0, -h, y0)]
      f.hard(way > 0 ? ramp : [ramp[1], ramp[0], ramp[3], ramp[2]])
      const under: [V, V, V, V] = [P(u0, -h, y0 - 0.42), P(u1, -h, y1 - 0.42), P(u1, h, y1 - 0.42), P(u0, h, y0 - 0.42)]
      f.face('concrete', way > 0 ? under : [under[1], under[0], under[3], under[2]], look.side.map((q, i) => (i < 3 ? q * 0.5 : q)) as RGBA)
      for (const e of [-1, 1]) {
        const o = e * (half - 0.04), edge = (u: number, y: number): V => at(u, w + o, y)
        if (look.steel) bar(edge(u0, y0 - 0.16), edge(u1, y1 - 0.16), 0.07, look.dark, 0.42)
        else {
          // A side wall that follows the steps, closed to the ground where they are low.
          const low = (u: number, y: number) => Math.max(y - 0.5, y1 < mid - 0.1 && y - land(at(u, w, 0)[0], at(u, w, 0)[2]) < 1.9 ? land(at(u, w, 0)[0], at(u, w, 0)[2]) - 0.3 : y - 0.5) === y - 0.5 && !(y - land(at(u, w, 0)[0], at(u, w, 0)[2]) < 1.9) ? y - 0.5 : land(at(u, w, 0)[0], at(u, w, 0)[2]) - 0.3
          for (let k = 0; k < 6; k++) {
            const a = u0 + ((u1 - u0) * k) / 6, c = u0 + ((u1 - u0) * (k + 1)) / 6, ya = y0 + ((y1 - y0) * k) / 6 + 0.12, yc = y0 + ((y1 - y0) * (k + 1)) / 6 + 0.12
            for (const t of [e * half, e * (half - 0.12)]) { const q: [V, V, V, V] = [P(a, t, low(a, ya)), P(c, t, low(c, yc)), P(c, t, yc), P(a, t, ya)], front = (e > 0) === (way > 0) === (Math.abs(t) > half - 0.06); f.face('plaster', front ? q : [q[1], q[0], q[3], q[2]], look.side, Math.abs(t) > half - 0.06) }
            const cap: [V, V, V, V] = [P(a, half * e, ya), P(c, half * e, yc), P(c, (half - 0.12) * e, yc), P(a, (half - 0.12) * e, ya)]
            f.face('plaster', (e > 0) === (way > 0) ? cap : [cap[1], cap[0], cap[3], cap[2]], look.beam)
          }
        }
        railing(edge(u0, y0 + 0.1), edge(u1, y1 + 0.1), 1.0)
      }
    }
    // The top step runs on under the deck's edge, so that a slanting stair leaves no gap.
    slab(at(-0.95, 0, -0.012), at(0.02, 0, -0.012), half - 0.02, 0.2, look.deck, look.side)
    // The landing half way, on two posts.
    const w0 = Math.min(0, off) - half, w1 = Math.max(0, off) + half, c = (w0 + w1) / 2
    slab(at(run, c, mid), at(run + FLIGHT, c, mid), (w1 - w0) / 2, 0.24, look.deck, look.side)
    for (const w of [w0 + 0.3, w1 - 0.3]) { const p = at(run + FLIGHT / 2, w, 0), low = land(p[0], p[2]) - 0.4; f.put('box', p[0], (low + mid - 0.24) / 2, p[2], 0.3, mid - 0.24 - low, 0.3, look.steel ? look.dark : '#d2cab9', turnOf(s.dir)); solidPost(p[0], p[2], 0.16, low, mid - 0.24) }
    if (s.fold) { railing(at(run + FLIGHT - 0.07, w0 + 0.07, mid), at(run + FLIGHT - 0.07, w1 - 0.07, mid)); for (const w of [w0 + 0.07, w1 - 0.07]) railing(at(run, w, mid), at(run + FLIGHT - 0.07, w, mid)) }
    else for (const w of [w0 + 0.07, w1 - 0.07]) railing(at(run, w, mid), at(run + FLIGHT, w, mid))
    // Paving at the foot, and two posts that keep motorbikes off.
    const end = s.fold ? 0 : s.long, back = s.fold ? -1 : 1, lay = (u: number, w: number): V => { const p = at(u, w, 0); return [valley.x + p[0], land(p[0], p[2]) + 0.05, valley.z + p[2]] }
    const pad: [V, V, V, V] = [lay(end - 0.1 * back, off + half), lay(end + 1.5 * back, off + half), lay(end + 1.5 * back, off - half), lay(end - 0.1 * back, off - half)]
    if (!onRoad(pad[1][0], pad[1][2], 0) && !onRoad(pad[2][0], pad[2][2], 0)) f.face('paving', back > 0 ? pad : [pad[1], pad[0], pad[3], pad[2]], tint('#d8d0c2'))
    for (const w of [-0.4, 0.4]) { const p = at(end + 0.35 * back, off + w, 0); f.put('drum', p[0], land(p[0], p[2]), p[2], 0.12, 0.85, 0.12, look.rail); solidPost(p[0], p[2], 0.05, land(p[0], p[2]), land(p[0], p[2]) + 0.85) }
  }
  // Sellers' goods laid out on a cloth by the railing, under an umbrella.
  if (b.kind === 'city') spans.forEach(({ a, c }, si) => {
    const l = Math.hypot(c[0] - a[0], c[1] - a[1])
    if (l < 12) return
    const ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l
    for (let k = 0; k < 2; k++) {
      const s = l * (k ? 0.68 : 0.3) + hash(b.id % 9973, si, k) * 1.5, w = -(half - 0.5), t = Math.atan2(ux, uz), at = (u: number, o: number): P2 => [a[0] + ux * (s + u) - uz * (w + o), a[1] + uz * (s + u) + ux * (w + o)], colours = ['#c0392b', '#2f6fa8', '#e0a82c', '#3f8a4c', '#7a4a8a', '#e8e2d4']
      const [x, z] = at(0, 0)
      f.put('box', x, 0.02, z, 0.72, 0.02, 1.7, k ? '#2f5f8c' : '#7a3b34', t)
      for (let q = 0; q < 14; q++) { const [gx, gz] = at((q % 7) * 0.23 - 0.69, q < 7 ? -0.17 : 0.15); f.put('box', gx, 0.07, gz, 0.17, 0.05 + hash(q, k, si) * 0.12, 0.14, colours[Math.floor(hash(q, k, si + 9) * 6)], t + hash(q, 5) * 0.6) }
      const [px, pz] = at(1.05, -0.1)
      f.put('drum', px, 0, pz, 0.04, 2.15, 0.04, '#5b5f63'); f.put('cone', px, 1.85, pz, 2.0, 0.42, 2.0, colours[(k * 3 + si) % 4])
      f.put('stand', ...((): [number, number, number] => { const [a0, a1] = at(1.05, 0.35); return [a0, 0, a1] })(), 0.5, 0.5, 0.5, '#b0563c', t)
    }
  })
  return { frame: f, trees: [] }
}
