// The valley's rivers as they are seen: running water, stone or earth banks, the level strip beside
// them, and the bridges that carry the roads over. Shapes come from src/shared/works.ts; what is
// drawn here is also what is solid.
import { BufferGeometry, Float32BufferAttribute, Group, Mesh } from 'three'
import type { Network } from '../../shared/network'
import { APRON, type Span, type Works } from '../../shared/works'
import { flowing, muddy } from '../water'
import type { Kit, Surface } from './kit'
import { SCALE } from './kit'
import { pack } from './pack'

type P3 = [number, number, number]
type Ground = (x: number, z: number) => number
interface Piece { surface: Surface; pos: number[]; uv: number[]; col: number[] }

const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }
const STONE: P3 = [0.62, 0.6, 0.56], EARTH: P3 = [0.52, 0.47, 0.33], GRASSY: P3 = [0.4, 0.46, 0.24], DECK: P3 = [0.74, 0.72, 0.68], PALE: P3 = [0.92, 0.9, 0.85]

export interface Waterside { pieces: Piece[]; solid: number[]; water: { pos: number[]; uv: number[]; run: number[] } }

/** Everything about the water in one square. `built` says whether a spot is in town, where the banks are walled. */
export function waterside(works: Works, net: Network, ground: Ground, area: [number, number, number, number], built: (x: number, z: number) => boolean): Waterside {
  const [x0, z0, x1, z1] = area, here = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1
  const kinds = new Map<Surface, Piece>(), solid: number[] = [], wet = { pos: [] as number[], uv: [] as number[], run: [] as number[] }
  const piece = (surface: Surface) => kinds.get(surface) ?? kinds.set(surface, { surface, pos: [], uv: [], col: [] }).get(surface)!
  /** Corners anticlockwise from the front; coloured flat or corner by corner. */
  const quad = (surface: Surface, p: [P3, P3, P3, P3], c: P3 | P3[], hard = true) => {
    const out = piece(surface), k = SCALE[surface]
    const wide = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]) / k, tall = Math.hypot(p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]) / k
    // The pattern starts from the spot, so that one piece runs on into the next.
    const from = (p[0][0] + p[0][2]) / k, u = from - Math.floor(from), uv = [[u, 0], [u + wide, 0], [u + wide, tall], [u, tall]]
    for (const i of [0, 1, 2, 0, 2, 3]) {
      out.pos.push(...p[i])
      out.uv.push(uv[i][0], uv[i][1])
      const tone = Array.isArray(c[0]) ? (c as P3[])[i] : (c as P3)
      out.col.push(tone[0], tone[1], tone[2], 1)
      if (hard) solid.push(...p[i])
    }
  }
  /** A block between two spots: `w` wide, from y0 to y1 above each spot's own height. */
  const beam = (surface: Surface, a: P3, b: P3, w: number, y0: number, y1: number, c: P3, hard = false) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = (-(b[2] - a[2]) / l) * w / 2, nz = ((b[0] - a[0]) / l) * w / 2
    const P = (p: P3, s: number, y: number): P3 => [p[0] + nx * s, p[1] + y, p[2] + nz * s]
    const dim: P3 = [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6]
    quad(surface, [P(a, 1, y0), P(b, 1, y0), P(b, 1, y1), P(a, 1, y1)], c, hard)
    quad(surface, [P(b, -1, y0), P(a, -1, y0), P(a, -1, y1), P(b, -1, y1)], c, hard)
    quad(surface, [P(a, 1, y1), P(b, 1, y1), P(b, -1, y1), P(a, -1, y1)], c, false)
    quad(surface, [P(a, -1, y0), P(b, -1, y0), P(b, 1, y0), P(a, 1, y0)], dim, false)
    quad(surface, [P(a, -1, y0), P(a, 1, y0), P(a, 1, y1), P(a, -1, y1)], c, false)
    quad(surface, [P(b, 1, y0), P(b, -1, y0), P(b, -1, y1), P(b, 1, y1)], c, false)
  }
  const crossed = (x: number, z: number, margin: number) => net.covered(x, z, -1, margin)

  for (const river of works.rivers) for (let i = 1; i < river.at.length; i++) {
    const a = river.at[i - 1], b = river.at[i], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2
    if (!here(mx, mz) || !works.shore(mx, mz)) continue
    const P = (s: typeof a, o: number, y: number): P3 => [s.x - s.uz * o, y, s.z + s.ux * o]
    // ---- the water ----
    const slope = Math.max(0, (a.y - b.y) / 8), run = 8
    const wide = [a, b].map((s) => [-(s.wet[0] + 1.6), s.wet[1] + 1.6])
    for (let k = 0; k < 2; k++) {
      const lo = [0, 1].map((n) => wide[n][0] + ((wide[n][1] - wide[n][0]) * k) / 2), hi = [0, 1].map((n) => wide[n][0] + ((wide[n][1] - wide[n][0]) * (k + 1)) / 2)
      const q: [P3, number, number][] = [[P(a, hi[0], a.y), hi[0], i - 1], [P(b, hi[1], b.y), hi[1], i], [P(b, lo[1], b.y), lo[1], i], [P(a, lo[0], a.y), lo[0], i - 1]]
      for (const n of [0, 1, 2, 0, 2, 3]) {
        const [p, o, at] = q[n], s = at === i ? b : a
        wet.pos.push(...p)
        wet.uv.push((o + s.wet[0]) / (s.wet[0] + s.wet[1]), at * run)
        wet.run.push(o, at * run, slope)
      }
    }
    // ---- the banks ----
    const town = built(mx, mz)
    for (const side of [0, 1] as const) {
      if (a.mouth[side] || b.mouth[side]) continue
      const sign = side ? 1 : -1
      const at = (s: typeof a, o: number, y: number) => P(s, sign * o, y)
      const level = (s: typeof a, o: number) => { const p = at(s, o, 0); return at(s, o, ground(p[0], p[2])) }
      const foot = [a, b].map((s) => at(s, s.wet[side] - 0.5, s.y - 0.9)), top = [a, b].map((s) => { const p = level(s, s.top[side]); p[1] += 0.02; return p })
      const damp: P3 = town ? [0.33, 0.33, 0.27] : [0.3, 0.27, 0.19], dry = town ? STONE : hash(i >> 2, side) < 0.5 ? EARTH : GRASSY
      // Wound to face the water, whichever side it is.
      const face = (p: [P3, P3, P3, P3], c: P3[], s: Surface) => (!side ? quad(s, [p[0], p[1], p[2], p[3]], c) : quad(s, [p[1], p[0], p[3], p[2]], [c[1], c[0], c[3], c[2]]))
      face([foot[0], foot[1], top[1], top[0]], [damp, damp, dry, dry], town ? 'oldbrick' : 'concrete')
      // Level ground beside it: a paved walk in town, worn grass outside.
      const lawn = town ? ([0.62, 0.55, 0.48] as P3) : hash(i >> 3, side + 5) < 0.6 ? GRASSY : EARTH
      const rows = [0, 0.5, 1].map((f) => [a, b].map((s) => { const p = level(s, s.top[side] + APRON * f); p[1] -= f ? 0.02 : 0; return p }))
      for (let k = 1; k < 3; k++) face([rows[k - 1][0], rows[k - 1][1], rows[k][1], rows[k][0]], [lawn, lawn, lawn, lawn], town ? 'paving' : 'concrete')
      // A low wall along the top, broken where a road comes through.
      if (town && ![a, b].some((s) => { const p = at(s, s.top[side] + 0.2, 0); return crossed(p[0], p[2], 1.2) })) {
        const [p, q] = [a, b].map((s) => level(s, s.top[side] + 0.2))
        beam('concrete', p, q, 0.3, -0.1, 0.42, STONE, true)
        if (i % 2) for (const y of [0.72, 1.02]) beam('dark', p, q, 0.05, y - 0.025, y + 0.025, [0.1, 0.2, 0.16])
        else for (const y of [0.72, 1.02]) beam('dark', p, q, 0.05, y - 0.025, y + 0.025, [0.1, 0.2, 0.16])
        beam('dark', p, [p[0] + (q[0] - p[0]) * 0.01, p[1], p[2] + (q[2] - p[2]) * 0.01], 0.08, 0.4, 1.06, [0.1, 0.2, 0.16])
      }
    }
  }
  // Unseen floors under the roads beside the channels, just below their tarmac.
  for (const { line, half } of works.verges) for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    if (!here((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, on = (l < 1 ? 0.2 : 0.4) / l
    const S = (t: number, o: number): P3 => { const x = a[0] + (b[0] - a[0]) * t + nx * o, z = a[1] + (b[1] - a[1]) * t + nz * o; return [x, ground(x, z) - 0.01, z] }
    for (const [o, q] of [[-half, 0], [0, half]]) { const c = [S(-on, q), S(1 + on, q), S(1 + on, o), S(-on, o)]; for (const k of [0, 1, 2, 0, 2, 3]) solid.push(...c[k]) }
  }
  for (const span of works.spans) if (here((span.a[0] + span.b[0]) / 2, (span.a[1] + span.b[1]) / 2)) bridge(span)

  /** A concrete deck on piers, its edge beams, kerbs and railings. */
  function bridge(span: Span) {
    const chain = net.chains[span.chain], major = (chain.cls ?? 0) >= 2, edge = span.half + (major ? 1.1 : 0.45)
    const l = Math.hypot(span.b[0] - span.a[0], span.b[1] - span.a[1]), ux = (span.b[0] - span.a[0]) / (l || 1), uz = (span.b[1] - span.a[1]) / (l || 1)
    if (l < 1.5) return
    // The road's own way across, on to firm ground at both ends.
    const way = span.line, past = (p: [number, number], q: [number, number]): [number, number] => { const m = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return [p[0] + ((p[0] - q[0]) / m) * 0.8, p[1] + ((p[1] - q[1]) / m) * 0.8] }
    const fine: [number, number][] = [past(way[0], way[1]), ...way, past(way[way.length - 1], way[way.length - 2])]
    const deep = major ? 0.95 : 0.5
    let since = 4
    for (let i = 1; i < fine.length; i++) {
      const p = fine[i - 1], q = fine[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, rx = -(q[1] - p[1]) / d, rz = (q[0] - p[0]) / d
      const S = (c: [number, number], o: number, y: number): P3 => { const x = c[0] + rx * o, z = c[1] + rz * o; return [x, ground(x, z) + y, z] }
      quad('concrete', [S(p, edge, 0.004), S(q, edge, 0.004), S(q, 0, 0.004), S(p, 0, 0.004)], DECK)
      quad('concrete', [S(p, 0, 0.004), S(q, 0, 0.004), S(q, -edge, 0.004), S(p, -edge, 0.004)], DECK)
      quad('concrete', [S(p, -edge, -deep), S(q, -edge, -deep), S(q, edge, -deep), S(p, edge, -deep)], [0.3, 0.29, 0.27], false)
      for (const s of [-1, 1]) {
        const o = s * edge, x = (p[0] + q[0]) / 2 + rx * o, z = (p[1] + q[1]) / 2 + rz * o
        // The beam under the edge is always there; the railing only where no other road joins on.
        const a = S(p, o, 0), b = S(q, o, 0)
        beam('concrete', a, b, 0.3, -deep, 0.02, DECK)
        if (net.covered(x, z, span.chain, 0.3)) continue
        beam('concrete', a, b, 0.24, 0, 0.3, PALE, false)
        for (const y of [0.62, 0.98]) beam('concrete', a, b, 0.1, y - 0.06, y + 0.05, PALE)
        beam('concrete', a, [a[0] + ux * 0.2, a[1], a[2] + uz * 0.2], 0.2, 0, 1.08, PALE)
        // Solid to the bike as one plain wall.
        for (const [m, n] of [[a, b], [b, a]]) for (const v of [[m[0], m[1] - deep, m[2]], [n[0], n[1] - deep, n[2]], [n[0], n[1] + 1.05, n[2]], [m[0], m[1] - deep, m[2]], [n[0], n[1] + 1.05, n[2]], [m[0], m[1] + 1.05, m[2]]]) solid.push(...v)
      }
      since += d
      const shore = works.shore(p[0], p[1])
      if (since > 9 && shore && shore.d < 0.5 && l > 11) {
        since = 0
        // A pier: a cross head on a wall standing in the bed.
        const top = ground(p[0], p[1]) - deep, across = [S(p, -edge + 0.4, 0), S(p, edge - 0.4, 0)]
        for (const c of across) c[1] = 0
        beam('concrete', across[0], across[1], 1.1, top - 0.55, top + 0.02, DECK)
        const [m, n] = [S(p, -edge * 0.7, 0), S(p, edge * 0.7, 0)]
        m[1] = n[1] = 0
        beam('concrete', m, n, 0.7, shore.y - 1.6, top - 0.5, [0.6, 0.58, 0.53], true)
      }
    }
  }
  return { pieces: [...kinds.values()], solid, water: wet }
}

export function drawWaterside(made: Waterside, kit: Kit) {
  const group = new Group()
  for (const p of made.pieces) {
    const mesh = new Mesh(pack(p.pos, p.uv, p.col, 4), kit.houses[p.surface])
    mesh.receiveShadow = true
    mesh.castShadow = p.surface !== 'paving'
    group.add(mesh)
  }
  if (made.water.pos.length) {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(made.water.pos, 3))
    g.setAttribute('uv', new Float32BufferAttribute(made.water.uv, 2))
    flowing(g, made.water.run)
    g.computeVertexNormals()
    const mesh = new Mesh(g, muddy())
    mesh.receiveShadow = true
    group.add(mesh)
  }
  return group
}
