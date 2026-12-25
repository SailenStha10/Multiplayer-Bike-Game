// Everything along the road: its surface and markings, kerbs and footpaths, lamps and power lines,
// guard rails, bridges, flyovers and tunnels. It all differs with the place.
import { Builder, std, type V3 } from '../game/builder'
import type { Chain } from '../shared/network'
import type { Nepal, Style } from '../shared/nepal'
import { GLOW, lamp } from './architecture'

export const SURFACES = ['asphalt', 'gravel', 'shoulder', 'paint', 'yellow', 'brickroad', 'cobble', 'concrete', 'footpath', 'rock', 'lining'] as const
export type SurfaceName = (typeof SURFACES)[number]
/** Surfaces the wheels rest on. */
export const DRIVABLE: SurfaceName[] = ['asphalt', 'gravel', 'shoulder', 'brickroad', 'cobble', 'concrete', 'footpath']
export interface Block { at: V3; half: V3; yaw: number }

const concrete = std('#aba69c', 0, 0.9), pale = std('#d6d2c6', 0, 0.8), steel = std('#8b9096', 0.8, 0.4)
const red = std('#b81414', 0.3, 0.55), dark = std('#26282c', 0.2, 0.7), gold = std('#dfc01e', 0, 0.75)
const wood = std('#5c4632', 0, 0.95), wire = std('#1a1a1c', 0.3, 0.6), white = std('#e9e6dc', 0, 0.8)

type Line = ArrayLike<number>[]
/** A point `off` metres right of point i, raised by `lift`. */
export function edge(points: Line, i: number, off: number, lift: number): V3 {
  const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1
  return [points[i][0] - (dz / l) * off, points[i][1] + lift, points[i][2] + (dx / l) * off]
}
/** One stretch of ribbon. `then` is how much higher its far end is lifted than its near end. */
export function quad(out: number[], points: Line, i: number, left: number, right: number, liftL: number, liftR: number, thenL = 0, thenR = thenL) {
  const a = edge(points, i, left, liftL), b = edge(points, i, right, liftR), c = edge(points, i + 1, left, liftL + thenL), d = edge(points, i + 1, right, liftR + thenR)
  out.push(...a, ...b, ...c, ...b, ...d, ...c)
}

function surfaceOf(chain: Chain, gravel: boolean, style: Style | undefined): SurfaceName {
  if (gravel) return 'gravel'
  if (chain.kind === 'highway' || chain.raised) return 'asphalt'
  if (style === 'newar') return 'brickroad'
  if (style === 'mustang' || style === 'mountain') return 'cobble'
  if (style === 'hill') return 'concrete'
  return 'asphalt'
}

/** The outline of a tunnel across the road: inside lining and the hill over it. */
const bore = (h: number): [number, number][] => [[-h - 1, 0], [-h - 1, 2.8], [-(h + 1) * 0.72, 4.4], [0, 5.2], [(h + 1) * 0.72, 4.4], [h + 1, 2.8], [h + 1, 0]]
const hill = (h: number, i: number): [number, number][] => {
  const j = (k: number) => Math.sin(i * 1.7 + k * 2.3) * 0.7 + Math.sin(i * 0.53 + k) * 0.6
  return [[-h - 14, -1.5], [-h - 9 + j(1), 4.5 + j(2)], [-h - 4, 8 + j(3)], [j(4) * 2, 10 + j(5) * 1.4], [h + 4, 8 + j(6)], [h + 9 + j(7), 4.5 + j(8)], [h + 14, -1.5]]
}

let lampGroup: ReturnType<typeof lamp> | null = null

export function roadsideFor(world: Nepal, segments: [number, number][], detail: boolean) {
  const lists = Object.fromEntries(SURFACES.map((n) => [n, [] as number[]])) as Record<SurfaceName, number[]>
  const b = new Builder()
  const blocks: Block[] = [], owners: number[] = []
  const block = (chain: number, k: Block) => { blocks.push(k); owners.push(chain) }
  const lamps: { at: V3; yaw: number }[] = []
  /** Is this spot clear of every road but the one it belongs to? */
  const free = (x: number, z: number, own: number, gap: number) => {
    const n = world.net.nearest(x, z, 1)
    return !n || n.chain === own || n.dist > n.half + gap
  }

  /** Whether the verge beside stretch `i` of a road is free of other roads. */
  const clearSide = (n: number, i: number, s: number) => {
    const { points: p, half: h } = world.net.chains[n]
    if (i < 0 || i > p.length - 2) return false
    const e = edge(p, i, s * (h + 1), 0), f = edge(p, i + 1, s * (h + 1), 0)
    return free((e[0] + f[0]) / 2, (e[2] + f[2]) / 2, n, 1)
  }
  /** Tarmac under a junction, so no ground shows between the roads that meet there. */
  const apron = (node: number, n: number) => {
    const { links, x, z } = world.net.nodes[node]
    const roads = links.map((l) => world.net.chains[l]).filter((c) => !c.raised && !c.quarter)
    if (roads.length < 2 || roads[0] !== world.net.chains[n]) return
    const main = roads.reduce((a, c) => (c.half > a.half || (c.half === a.half && a.kind === 'lane') ? c : a))
    const at = main.points[main.a === node ? 0 : main.points.length - 1], r = main.half * 1.32, last: V3[] = []
    const out = lists[surfaceOf(main, !!at[3], world.paved(x, z) ? world.styleAt(x, z) : undefined)]
    for (let k = 0; k <= 20; k++) {
      const px = x + Math.cos(k * Math.PI / 10) * r, pz = z + Math.sin(k * Math.PI / 10) * r
      const rim: V3 = [px, world.net.lowest(px, pz, r) + 0.012, pz]
      if (k) out.push(x, at[1] + 0.012, z, ...rim, ...last[0])
      last[0] = rim
    }
  }

  for (const [n, i] of segments) {
    const chain = world.net.chains[n], p = chain.points, h = chain.half
    if (i === 0) apron(chain.a, n)
    if (i === p.length - 2) apron(chain.b, n)
    const a = p[i], z = p[i + 1]
    const length = Math.hypot(z[0] - a[0], z[2] - a[2]) || 0.01
    const yaw = -Math.atan2(z[0] - a[0], -(z[2] - a[2]))
    const rx = (-(z[2] - a[2])) / length, rz = (z[0] - a[0]) / length // unit vector to the right
    const mid = (off: number, lift: number): V3 => [(a[0] + z[0]) / 2 + rx * off, (a[1] + z[1]) / 2 + lift, (a[2] + z[2]) / 2 + rz * off]
    const pitch = Math.atan2(z[1] - a[1], length)
    const tunnel = chain.tunnel && i >= chain.tunnel[0] && i < chain.tunnel[1]
    const style = world.paved(a[0], a[2]) ? world.styleAt(a[0], a[2]) : undefined
    const surface = surfaceOf(chain, !!a[3], style)
    // Slightly different heights stop crossing roads flickering.
    const lift = { highway: 0.04, street: 0.028, lane: 0.018 }[chain.kind] + (n % 7) * 0.0009
    quad(lists[surface], p, i, -h, h, lift, lift)

    const urban = !!style && !a[3] && chain.kind !== 'lane'
    const kerbed = urban && !chain.raised && ['city', 'lake', 'newar', 'terai'].includes(style!)
    for (const s of [-1, 1]) {
      const open = clearSide(n, i, s)
      if (chain.raised) {
        // Parapet along the flyover deck.
        const deck = edge(p, i, s * (h + 0.3), 0), over = world.net.nearest(deck[0], deck[2], 1)
        const crossing = over && over.chain !== n && over.dist < over.half + 0.3 && Math.abs(over.y - a[1]) < 1.5
        if (!crossing && (a[1] - world.height(a[0], a[2])) > 0.6) {
          b.box(mid(s * (h + 0.25), 0.45), [0.3, 0.9, length + 0.15], concrete, [pitch, yaw, 0])
          b.box(mid(s * (h + 0.25), 1.05), [0.1, 0.1, length + 0.15], steel, [pitch, yaw, 0])
          block(n, { at: mid(s * (h + 0.3), 0.7), half: [0.18, 0.7, length / 2 + 0.1], yaw })
        }
        continue
      }
      if (!open || tunnel) continue
      if (kerbed) {
        // Raised footpath behind a painted kerb, ramped down to the ground wherever it ends.
        const near = clearSide(n, i - 1, s) ? 0.1 : -0.07, then = (clearSide(n, i + 1, s) ? 0.1 : -0.07) - near
        if (s < 0) quad(lists.footpath, p, i, -h - 1.8, -h - 0.2, near, near, then)
        else quad(lists.footpath, p, i, h + 0.2, h + 1.8, near, near, then)
        b.box(mid(s * (h + 0.11), near + then / 2 - 0.06), [0.22, 0.18, length + 0.05], style === 'city' || style === 'terai' ? (i % 2 ? gold : dark) : pale, [pitch + Math.atan2(then, length), yaw, 0])
        if (s < 0) quad(lists.footpath, p, i, -h - 2.3, -h - 1.8, -0.14, near, 0, then)
        else quad(lists.footpath, p, i, h + 1.8, h + 2.3, near, -0.14, then, 0)
      } else {
        if (s < 0) quad(lists.shoulder, p, i, -h - 1.6, -h, -0.16, 0.01)
        else quad(lists.shoulder, p, i, h, h + 1.6, 0.01, -0.16)
        // Where the hillside falls away: painted posts and a steel rail.
        if (chain.kind === 'highway' && !urban) {
          const out = edge(p, i, s * (h + 5), 0)
          if (a[1] - world.height(out[0], out[2]) > 1.6 && free(out[0], out[2], n, 1)) {
            b.box(edge(p, i, s * (h + 1.1), 0.35), [0.24, 0.8, 0.24], i % 2 ? white : red, [0, yaw, 0])
            b.box(mid(s * (h + 1.1), 0.62), [0.07, 0.22, length + 0.05], steel, [pitch, yaw, 0])
            block(n, { at: mid(s * (h + 1.15), 0.4), half: [0.12, 0.5, length / 2], yaw })
          }
        }
      }
    }

    // Markings
    if (surface === 'asphalt' && i > 1 && i < p.length - 3) {
      if (chain.kind === 'highway' || chain.raised) {
        for (const s of [-1, 1]) quad(lists.paint, p, i, s * (h - 0.3) - 0.06, s * (h - 0.3) + 0.06, lift + 0.012, lift + 0.012)
        if (urban || chain.raised || tunnel) for (const s of [-1, 1]) quad(lists.yellow, p, i, s * 0.14 - 0.055, s * 0.14 + 0.055, lift + 0.013, lift + 0.013)
        else if (i % 3 < 2) quad(lists.yellow, p, i, -0.075, 0.075, lift + 0.013, lift + 0.013)
      } else if (urban && i % 3 === 0 && i > 3 && i < p.length - 5) quad(lists.paint, p, i, -0.06, 0.06, lift + 0.012, lift + 0.012)
    }
    // Zebra crossings at the ends of city streets.
    if (chain.kind === 'street' && (style === 'city' || style === 'lake') && (i === 2 || i === p.length - 4)) {
      for (let x = -h + 0.45; x < h - 0.3; x += 0.95) quad(lists.paint, p, i, x, x + 0.5, lift + 0.015, lift + 0.015)
    }

    if (tunnel) {
      const [from, to] = chain.tunnel!
      const ring = (k: number, shape: [number, number][]) => shape.map(([x, y]) => edge(p, k, x, y))
      const skin = (out: number[], one: V3[], two: V3[]) => {
        for (let k = 0; k < one.length - 1; k++) out.push(...one[k], ...one[k + 1], ...two[k], ...one[k + 1], ...two[k + 1], ...two[k])
      }
      skin(lists.lining, ring(i, bore(h)), ring(i + 1, bore(h)))
      for (const s of [-1, 1]) quad(lists.concrete, p, i, s < 0 ? -h - 1 : h, s < 0 ? -h : h + 1, lift + 0.01, lift + 0.01)
      skin(lists.rock, ring(i, hill(h, i)), ring(i + 1, hill(h, i + 1)))
      for (const k of [i === from ? i : -1, i === to - 1 ? i + 1 : -1]) {
        if (k < 0) continue
        // The stone face of the portal, with its arch picked out.
        const inner = ring(k, bore(h)), outer = ring(k, hill(h, k))
        for (let j = 0; j < 6; j++) lists.rock.push(...inner[j], ...outer[j], ...inner[j + 1], ...outer[j], ...outer[j + 1], ...inner[j + 1])
        for (let j = 0; j < 6; j++) b.rod(inner[j], inner[j + 1], 0.28, pale)
      }
      if (i % 3 === 0) b.box(mid(0, 5.02), [0.35, 0.08, 1.6], GLOW, [0, yaw, 0])
      for (const s of [-1, 1]) {
        block(n, { at: mid(s * (h + 1.15), 1.8), half: [0.15, 1.8, length / 2 + 0.2], yaw })
        b.box(mid(s * (h + 0.85), 0.2), [0.3, 0.4, length + 0.05], i % 2 ? gold : dark, [pitch, yaw, 0])
      }
      block(n, { at: mid(0, 5.5), half: [h + 1, 0.2, length / 2 + 0.2], yaw })
      continue
    }

    if (!detail) continue
    // Lamps stand beside town roads, one side then the other.
    if (urban && !chain.raised && i % 6 === 3 && i < p.length - 3) {
      const s = i % 12 === 3 ? 1 : -1
      const at = edge(p, i, s * (h + (kerbed ? 1.55 : 1.2)), 0)
      const near = world.net.nearest(at[0], at[2], 1)
      if (!near || near.dist > near.half + 0.7) lamps.push({ at, yaw: yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2) })
    }
    // Power lines follow the roads out of town.
    if (chain.kind !== 'street' && !urban && i % 10 === 5 && i + 10 < p.length - 1) {
      const pole = (k: number) => edge(p, k, -(h + 3), 0)
      const one = pole(i), two = pole(i + 10)
      if (free(one[0], one[2], n, 1.5) && free(two[0], two[2], n, 1.5)) {
        const ground = world.height(one[0], one[2])
        const top = (v: V3) => v[1] + 6.4
        b.rod([one[0], ground - 0.3, one[2]], [one[0], top(one), one[2]], 0.13, wood, 0.09)
        b.box([one[0], top(one) - 0.15, one[2]], [1.3, 0.08, 0.08], wood, [0, yaw, 0])
        for (const off of [-0.55, 0.55]) {
          const wx = rx * off, wz = rz * off
          const sag: V3 = [(one[0] + two[0]) / 2 + wx, (top(one) + top(two)) / 2 - 0.55, (one[2] + two[2]) / 2 + wz]
          b.rod([one[0] + wx, top(one), one[2] + wz], sag, 0.012, wire)
          b.rod(sag, [two[0] + wx, top(two), two[2] + wz], 0.012, wire)
        }
      }
    }
  }

  // Bridges and flyovers: a deep deck, piers with caps, and rails or a truss over water.
  for (const [n, i] of segments) {
    const chain = world.net.chains[n]
    const p = chain.points[i], q = chain.points[i + 1]
    const drop = p[1] - world.height(p[0], p[2])
    if (drop < 1.8) continue
    const yaw = -Math.atan2(q[0] - p[0], -(q[2] - p[2])), length = Math.hypot(q[0] - p[0], q[2] - p[2])
    const rx = Math.cos(yaw), rz = -Math.sin(yaw), h = chain.half
    const pitch = Math.atan2(q[1] - p[1], length)
    const mx = (p[0] + q[0]) / 2, mz = (p[2] + q[2]) / 2, my = (p[1] + q[1]) / 2
    b.box([mx, my - 0.33, mz], [h * 2 + 0.9, 0.45, length + 0.1], concrete, [pitch, yaw, 0])
    for (const s of [-1, 1]) b.box([mx + rx * s * (h - 0.5), my - 0.75, mz + rz * s * (h - 0.5)], [0.45, 0.55, length + 0.1], dark, [pitch, yaw, 0])
    if (i % 5 === 0 && drop > 2.2) {
      const below = world.net.nearest(p[0], p[2], 1, true)
      if (!below || below.dist > below.half + 1) {
        b.cyl([p[0], p[1] - drop / 2 - 1, p[2]], 0.75, drop, concrete, [0, 0, 0], 14)
        b.box([p[0], p[1] - 1.2, p[2]], [h * 2 + 0.4, 0.5, 1.6], concrete, [0, yaw, 0])
      }
    }
    if (chain.raised) continue // the parapets are already there
    const over = drop > 3.5 && chain.kind === 'highway' && !world.paved(p[0], p[2])
    for (const s of [-1, 1]) {
      const off = s * (h + 0.4)
      // No rail across another road: check both ends and the middle.
      if (![[p[0], p[2]], [mx, mz], [q[0], q[2]]].every(([x, z]) => free(x + rx * off, z + rz * off, n, 0.6))) continue
      const at = (v: number[], y: number): V3 => [v[0] + rx * off, v[1] + y, v[2] + rz * off]
      b.box([mx + rx * off, my + 1.0, mz + rz * off], [0.12, 0.12, length + 0.2], red, [pitch, yaw, 0])
      b.box([mx + rx * off, my + 0.55, mz + rz * off], [0.06, 0.06, length + 0.2], steel, [pitch, yaw, 0])
      b.box(at(p, 0.45), [0.16, 1.15, 0.16], pale)
      block(n, { at: [mx + rx * off, my + 0.7, mz + rz * off], half: [0.15, 0.7, length / 2], yaw })
      if (over) {
        // A steel truss, as on the river bridges along the highways.
        b.rod(at(p, 3.4), at(q, 3.4), 0.11, red)
        b.rod(at(p, 0), at(p, 3.4), 0.09, red)
        b.rod(at(p, i % 2 ? 0 : 3.4), at(q, i % 2 ? 3.4 : 0), 0.06, red)
      }
    }
  }

  // A rail or tunnel wall from one road must never stand across another: it would be an unseen wall.
  const across = (k: Block, own: number) => [-1, -0.5, 0, 0.5, 1].some((u) => {
    const x = k.at[0] - Math.sin(k.yaw) * k.half[2] * u, z = k.at[2] - Math.cos(k.yaw) * k.half[2] * u
    const n = world.net.nearest(x, z, 1)
    return !!n && n.chain !== own && n.dist < n.half && Math.abs(n.y - k.at[1]) < 2.5
  })
  const group = b.build()
  if (lamps.length) {
    lampGroup ??= lamp()
    for (const l of lamps) {
      const post = lampGroup.clone()
      post.position.set(...l.at)
      post.rotation.y = l.yaw
      group.add(post)
    }
  }
  return { lists, group, blocks: blocks.filter((k, i) => k.half[0] > 1 || !across(k, owners[i])) }
}
