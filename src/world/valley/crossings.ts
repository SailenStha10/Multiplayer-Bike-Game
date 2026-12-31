// The two great crossings of the ring road, drawn whole: the Kalanki underpass, a concrete trench
// with beams across and a covered middle, and the Gwarko flyover, on walled ramps with one open span.
// Built from photographs in the press (see CREDITS.md); widths and lengths as src/shared/works.ts says.
import { Group, InstancedMesh, type Object3D } from 'three'
import type { Network } from '../../shared/network'
import type { Valley } from '../../shared/valley'
import { GWARKO, KALANKI, LANE, spotAt, type Grade, type Works } from '../../shared/works'
import { still } from '../still'
import { assemble } from './assemble'
import { bridgesOf } from './bridges'
import type { Kit, Surface } from './kit'
import { SCALE } from './kit'
import { makePen, tint, type RGBA, type V } from './pen'

const WALL = tint('#d3cfc6', 1.25), DAMP = tint('#a49f94', 1), WHITE = tint('#f4f2ec', 1.35), TAR: RGBA = [0.42, 0.42, 0.43, 1], DARK = tint('#8e8a82', 0.75), PANEL = tint('#c4c0b6', 1.2)

type Collide = (vertices: Float32Array, indices: Uint32Array) => () => void

export function drawCrossing(g: Grade, net: Network, valley: Valley) {
  const pen = makePen(() => 0)
  const { solid } = pen.built
  const street = (s: number) => { const p = spotAt(g.line, s); return valley.ground(valley.x + p.x, valley.z + p.z) }
  const P = (s: number, o: number, y: number): V => { const p = spotAt(g.line, s, o); return [valley.x + p.x, y, valley.z + p.z] }
  /** The street's own height at a spot beside the line. */
  const kerb = (s: number, o: number) => { const p = spotAt(g.line, s, o); return valley.ground(valley.x + p.x, valley.z + p.z) }
  const road = (s: number) => street(s) + g.rise(s)
  const quad = (surface: Surface, p: [V, V, V, V], u: [number, number], v: [number, number], c: RGBA | RGBA[], hard = true) => {
    const k = SCALE[surface], tones = Array.isArray(c[0]) ? (c as RGBA[]) : [c, c, c, c] as RGBA[]
    pen.quad(surface, p, [[u[0] / k, v[0] / k], [u[1] / k, v[0] / k], [u[1] / k, v[1] / k], [u[0] / k, v[1] / k]], tones)
    if (hard) for (const i of [0, 1, 2, 0, 2, 3]) solid.push(...p[i])
  }
  /** Lying flat along the line from s to t, between offsets l and r, facing up. */
  const flat = (surface: Surface, s: number, t: number, l: number, r: number, y: (s: number) => number, c: RGBA, hard = true) => quad(surface, [P(s, l, y(s)), P(s, r, y(s)), P(t, r, y(t)), P(t, l, y(t))], [l, r], [s, t], c, hard)
  /** Upright along the line at offset o, facing left (-1) or right (1). */
  const upright = (surface: Surface, s: number, t: number, o: number, side: number, y0: (s: number) => number, y1: (s: number) => number, c: RGBA | RGBA[], hard = true) => {
    const [a, b] = side > 0 ? [s, t] : [t, s]
    quad(surface, [P(a, o, y0(a)), P(b, o, y0(b)), P(b, o, y1(b)), P(a, o, y1(a))], [a, b], [0, y1(a) - y0(a)], c, hard)
  }
  /** A bar running along the line. */
  const bar = (surface: Surface, s: number, t: number, o: number, w: number, y0: (s: number) => number, y1: (s: number) => number, c: RGBA, hard = false) => {
    upright(surface, s, t, o - w / 2, -1, y0, y1, c, hard)
    upright(surface, s, t, o + w / 2, 1, y0, y1, c, hard)
    flat(surface, s, t, o - w / 2, o + w / 2, y1, c, hard)
  }
  /** A block square to the line. */
  const across = (surface: Surface, s: number, long: number, l: number, r: number, y0: number, y1: number, c: RGBA) => {
    const a = s - long / 2, b = s + long / 2, dim: RGBA = [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55, 1]
    quad(surface, [P(a, l, y0), P(a, r, y0), P(a, r, y1), P(a, l, y1)], [l, r], [0, y1 - y0], c, false)
    quad(surface, [P(b, r, y0), P(b, l, y0), P(b, l, y1), P(b, r, y1)], [r, l], [0, y1 - y0], c, false)
    quad(surface, [P(a, l, y1), P(a, r, y1), P(b, r, y1), P(b, l, y1)], [l, r], [0, long], c, false)
    quad(surface, [P(a, r, y0), P(a, l, y0), P(b, l, y0), P(b, r, y0)], [l, r], [0, long], dim, false)
  }
  /** Solid but not seen: what stops a wheel at a railing. */
  const stop = (s: number, t: number, o: number, y0: (s: number) => number, y1: (s: number) => number) => {
    const q = [P(s, o, y0(s)), P(t, o, y0(t)), P(t, o, y1(t)), P(s, o, y1(s))]
    for (const i of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) solid.push(...q[i])
  }
  const W = g.half, STEP = 4
  const stops: number[] = []
  for (let s = g.from; s < g.to; s += STEP) stops.push(s)
  stops.push(g.to)
  const pieces = stops.slice(1).map((t, i) => [stops[i], t])
  const lines = (s: number, t: number, middle: boolean) => {
    const y = (q: number) => road(q) + 0.012, pale: RGBA = [0.82, 0.82, 0.78, 1]
    for (const o of [-W + 0.55, W - 0.55]) flat('dark', s, t, o - 0.06, o + 0.06, y, pale, false)
    if (middle) for (const o of [-0.16, 0.16]) flat('dark', s, t, o - 0.05, o + 0.05, y, [0.85, 0.6, 0.1, 1], false)
    if (Math.floor(s / STEP) % 2 === 0) for (const o of [-LANE, LANE]) flat('dark', s, s + (t - s) * 0.75, o - 0.05, o + 0.05, y, pale, false)
  }
  /** The road itself reaches a little past the slope at each end, under the ordinary road's edge. */
  for (const [s, t] of pieces) { flat('road', s, t, -W, 0, road, TAR); flat('road', s, t, 0, W, road, TAR) }

  if (g.name === 'kalanki') {
    const covered = (s: number) => s > g.open[0] && s < g.open[1]
    for (const [s, t] of pieces) {
      const deep = -Math.min(g.rise(s), g.rise(t))
      lines(s, t, true)
      for (const side of [-1, 1]) {
        const top = (q: number) => kerb(q, side * (W + 0.25)), o = side * W
        // The wall, darker where water stands at its foot, cast in lengths.
        upright('concrete', s, t, o, -side, (q) => road(q) - 0.1, top, [DAMP, DAMP, WALL, WALL])
        if (Math.round((s - g.from) / STEP) % 3 === 0 && deep > 0.6) upright('dark', s, s + 0.05, o - side * 0.012, -side, road, top, [0.16, 0.15, 0.14, 1], false)
        flat('concrete', s, t, side > 0 ? o - 0.7 : o, side > 0 ? o : o + 0.7, (q) => road(q) + 0.16, DARK)
        upright('concrete', s, t, o - side * 0.7, -side, road, (q) => road(q) + 0.16, WALL)
        // Level ground behind the wall, for the service roads.
        for (const [a, b] of [[0, 2.8], [2.8, 6]]) {
          const l = side > 0 ? W + a : -W - b, r = side > 0 ? W + b : -W - a
          const A = (q: number, f: number): V => P(q, f, kerb(q, f) - 0.015)
          quad('concrete', [A(s, l), A(s, r), A(t, r), A(t, l)], [l, r], [s, t], tint('#b3ada0', 0.9))
        }
        if (covered(s) && covered(t)) continue
        if (deep > 0.35) {
          // A kerb wall and railing along the brink.
          bar('concrete', s, t, side * (W + 0.18), 0.36, (q) => top(q) - 0.05, (q) => top(q) + 0.45, WHITE, true)
          for (const y of [0.75, 1.05]) bar('dark', s, t, side * (W + 0.18), 0.06, (q) => top(q) + y - 0.03, (q) => top(q) + y + 0.03, [0.5, 0.52, 0.53, 1])
          const post = P(s, side * (W + 0.18), top(s))
          pen.place('box', post[0], post[1] + 0.75, post[2], 0, 0.09, 0.7, 0.09, '#c9ccce')
          stop(s, t, side * (W + 0.18), top, (q) => top(q) + 1.05)
        }
        // Lamps on the walls.
        if (deep > 4 && Math.round((s - g.from) / STEP) % 4 === 1) { const p = P(s, o - side * 0.12, road(s) + 4.3); pen.place('lampglass', p[0], p[1] - 3.8, p[2], 0) }
      }
      // Beams from wall to wall, close together, where it is deep enough to pass under.
      if (!covered(s) && deep > 5.75) across('concrete', (s + t) / 2, 0.8, -W, W, street(s) - 0.95, street(s) - 0.12, WALL)
    }
    // The covered part: a slab under the junction, with its thick edges.
    const [a, b] = g.open
    for (let s = a; s < b - 0.1; s += (b - a) / 12) {
      const t = s + (b - a) / 12
      for (const [l, r] of [[-W - 0.3, 0], [0, W + 0.3]]) {
        const A = (q: number, o: number, up = 0): V => P(q, o, kerb(q, o) + up)
        quad('concrete', [A(s, l, -0.004), A(s, r, -0.004), A(t, r, -0.004), A(t, l, -0.004)], [l, r], [s, t], tint('#b3ada0', 0.9))
        quad('concrete', [A(t, l, -1), A(t, r, -1), A(s, r, -1), A(s, l, -1)], [l, r], [s, t], DARK)
      }
      if (Math.round((s - a) / ((b - a) / 12)) % 3 === 1) for (const o of [-LANE, LANE]) { const p = P(s, o, street(s) - 1.05); pen.place('lit', p[0], p[1], p[2], 0, 1.4, 1, 1, '#ffffff', Math.PI / 2) }
    }
    for (const [s, way] of [[a, -1], [b, 1]] as const) {
      across('concrete', s, 0.7, -W - 0.3, W + 0.3, street(s) - 1.25, street(s) + 0.5, WHITE)
      for (const y of [0.8, 1.1]) across('dark', s, 0.06, -W, W, street(s) + y - 0.03, street(s) + y + 0.03, [0.5, 0.52, 0.53, 1])
      const edge = [P(s, W, street(s)), P(s, -W, street(s)), P(s, -W, street(s) + 1.1), P(s, W, street(s) + 1.1)]
      for (const i of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) solid.push(...edge[i])
      // The height limit, yellow and black, hung across the way in.
      for (let k = 0; k < 14; k++) across('dark', s + way * 0.4, 0.08, -W + (k * W * 2) / 14, -W + ((k + 1) * W * 2) / 14, street(s) - 1.2, street(s) - 0.95, k % 2 ? [0.05, 0.05, 0.05, 1] : [0.85, 0.6, 0.05, 1])
    }
  } else {
    const [a, b] = g.open, open = (s: number) => s >= a - 0.1 && s <= b + 0.1, deep = 1.15
    const rail = (s: number, t: number, o: number) => {
      bar('concrete', s, t, o, 0.34, (q) => road(q) - 0.4, (q) => road(q) + 0.62, WHITE, true)
      for (const y of [0.85, 1.12]) bar('dark', s, t, o, 0.07, (q) => road(q) + y - 0.035, (q) => road(q) + y + 0.035, [0.75, 0.77, 0.78, 1])
      const p = P(s, o, road(s))
      pen.place('box', p[0], p[1] + 0.86, p[2], 0, 0.1, 0.56, 0.1, '#d8dadb')
      stop(s, t, o, road, (q) => road(q) + 1.1)
    }
    for (const [s, t] of pieces) {
      lines(s, t, false)
      const high = Math.max(g.rise(s), g.rise(t))
      if (high < 0.12) continue
      for (const side of [-1, 1]) rail(s, t, side * (W - 0.17))
      // White concrete between the two directions.
      bar('concrete', s, t, 0, 0.42, road, (q) => road(q) + 0.85, WHITE, true)
      if (open((s + t) / 2)) continue
      for (const side of [-1, 1]) {
        const o = side * W, foot = (q: number) => kerb(q, side * (W + 0.1)) - 0.3
        upright('concrete', s, t, o, side, foot, (q) => road(q) + 0.05, [DAMP, DAMP, PANEL, PANEL])
        // The joints between its facing panels.
        for (let y = 1.5; y < high; y += 1.5) upright('dark', s, t, o + side * 0.012, side, (q) => foot(q) + y, (q) => foot(q) + y + 0.035, [0.2, 0.19, 0.17, 1], false)
        for (const q of [s, (s + t) / 2]) upright('dark', q, q + 0.035, o + side * 0.012, side, foot, (r) => road(r) - 0.1, [0.2, 0.19, 0.17, 1], false)
      }
    }
    // The open span: girders on two end walls and a row of round piers.
    const soffit = (s: number) => road(s) - deep
    for (let s = a; s < b - 0.1; s += (b - a) / 8) {
      const t = s + (b - a) / 8
      quad('concrete', [P(t, -W, soffit(t)), P(t, W, soffit(t)), P(s, W, soffit(s)), P(s, -W, soffit(s))], [-W, W], [s, t], DARK, false)
      for (const side of [-1, 1]) upright('concrete', s, t, side * W, side, soffit, (q) => road(q) + 0.05, WHITE)
      for (let o = -W + 1.2; o < W; o += 2.8) bar('concrete', s, t, o, 0.5, (q) => soffit(q) - 0.55, soffit, WALL)
    }
    for (const [s, way] of [[a, 1], [b, -1]] as const) {
      const y = street(s) - 0.4
      const q: [V, V, V, V] = way < 0 ? [P(s, -W, y), P(s, W, y), P(s, W, road(s)), P(s, -W, road(s))] : [P(s, W, y), P(s, -W, y), P(s, -W, road(s)), P(s, W, road(s))]
      quad('concrete', q, [-W, W], [0, 8], [DAMP, DAMP, PANEL, PANEL])
      across('concrete', s + way * 0.7, 1.2, -W, W, soffit(s) - 1, soffit(s) - 0.5, WALL)
    }
    // Lamps down the middle.
    for (let s = g.from + 24; s < g.to - 20; s += 30) for (const side of [-1, 1]) {
      const p = P(s, 0, road(s) + 0.85), q = spotAt(g.line, s)
      pen.place('lamppost', p[0], p[1], p[2], Math.atan2(-q.uz * side, q.ux * side), 1, 1.35, 1.6, '#ffffff')
      pen.place('lampglass', p[0], p[1] + 1.3, p[2], Math.atan2(-q.uz * side, q.ux * side), 1, 1, 1.6)
    }
  }
  // Oleanders, pink and white, along the foot of the walls.
  if (g.name === 'gwarko') for (let s = g.from - 60; s < g.to + 60; s += 1.6) for (const side of [-1, 1]) {
    const p = spotAt(g.line, s, side * (W + 0.75)), x = valley.x + p.x, z = valley.z + p.z
    if (g.rise(s) > 5 || net.covered(x, z, -1, 0.35)) continue
    const k = 2.2 + ((Math.sin(s * 7.3) + 1) / 2) * 1.8
    pen.place('bush', x, valley.ground(x, z) - 0.5, z, s, k * 1.5, k, k * 1.5, Math.sin(s * 3.1) > 0.35 ? '#d98a9c' : Math.sin(s * 5.7) > 0.5 ? '#e8e2d8' : '#6f8f4c')
  }
  return pen.built
}

/** Both crossings, Bagmati Bridge and Bijulibazar, built when first ridden near, and solid when close. */
export function makeCrossings(kit: Kit, net: Network, valley: Valley, works: Works, collide: Collide) {
  const root = new Group()
  const great = [KALANKI, GWARKO].map((g) => {
    const xs = g.line.map((p) => p[0]), zs = g.line.map((p) => p[1])
    return { make: () => drawCrossing(g, net, valley), box: [Math.min(...xs) + valley.x, Math.min(...zs) + valley.z, Math.max(...xs) + valley.x, Math.max(...zs) + valley.z] }
  })
  const all = [...great, ...bridgesOf(net, valley, works)].map((c) => ({ ...c, group: null as Object3D | null, solid: null as Float32Array | null, free: null as (() => void) | null }))
  return {
    root,
    /** False while the rider is near a crossing that is not yet solid. */
    solid: (x: number, z: number) => all.every((c) => c.free || Math.hypot(Math.max(0, c.box[0] - x, x - c.box[2]), Math.max(0, c.box[1] - z, z - c.box[3])) > 60),
    update(x: number, z: number, far: number) {
      for (const c of all) {
        const d = Math.hypot(Math.max(0, c.box[0] - x, x - c.box[2]), Math.max(0, c.box[1] - z, z - c.box[3]))
        if (!c.group && d < far) {
          const built = c.make()
          root.add((c.group = still(assemble(built.tile, kit))))
          c.solid = new Float32Array(built.solid)
        }
        if (c.group) c.group.visible = d < far + 100
        if (c.solid && !c.free && d < 200) c.free = collide(c.solid, Uint32Array.from({ length: c.solid.length / 3 }, (_, i) => i))
        else if (c.free && d > 280) { c.free(); c.free = null }
      }
    },
    dispose() {
      for (const c of all) { c.free?.(); c.group?.traverse((o) => { if (o instanceof InstancedMesh) o.dispose(); else if ('geometry' in o) (o.geometry as { dispose(): void }).dispose() }) }
      root.removeFromParent()
    },
  }
}
export type Crossings = ReturnType<typeof makeCrossings>
