// Where two streets meet, the kerb goes round the corner in a curve. Each corner is worked out once
// from the road network, so the tarmac (far.ts), the footpath (dress.ts) and the drains (build.ts)
// all follow the same line.
import type { Network } from '../../shared/network'

type P2 = [number, number]
export interface Corner {
  node: number
  /** Where the two road edges would have met */ tip: P2
  /** The kerb from one road's edge to the other's */ arc: P2[]
  centre: P2; r: number
  /** Whether a main road's tarmac fills it */ main: boolean
  surface?: number
  /** The road each end of the arc lies on */ ends: [End, End]
}
/** `side` is 1 on the right of the way the road was drawn; `cut` is metres from the junction to the curve. */
export interface End { chain: number; first: boolean; side: 1 | -1; cut: number }

const found = new WeakMap<Network, { nodes: Map<number, Corner[]>; cuts: Map<number, number> }>()
const cache = (net: Network) => found.get(net) ?? found.set(net, { nodes: new Map(), cuts: new Map() }).get(net)!
const key = (chain: number, first: boolean, side: number) => chain * 4 + (first ? 2 : 0) + (side > 0 ? 1 : 0)

/** The rounded corners of one junction. */
export function cornersOf(net: Network, node: number): Corner[] {
  const { nodes, cuts } = cache(net), known = nodes.get(node)
  if (known) return known
  const out: Corner[] = [], n = net.nodes[node]
  nodes.set(node, out)
  if (n.links.length < 3 || n.links.length > 7) return out
  if (n.links.some((l) => { const c = net.chains[l]; return !c.valley || c.grade || c.over || c.under || c.layer })) return out
  // The way each road leaves, judged a few metres out.
  const arms = n.links.map((l) => {
    const c = net.chains[l], first = c.a === node, p = first ? c.points : c.points.slice().reverse()
    let i = 1, run = 0
    while (i < p.length - 1 && (run += Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])) < 7) i++
    const dx = p[i][0] - n.x, dz = p[i][2] - n.z, d = Math.hypot(dx, dz) || 1
    return { chain: l, c, first, x: dx / d, z: dz / d, angle: Math.atan2(dz, dx), p }
  }).sort((a, b) => a.angle - b.angle)
  arms.forEach((a, k) => {
    const b = arms[(k + 1) % arms.length]
    if (a.chain === b.chain) return
    const between = (b.angle - a.angle + Math.PI * 2) % (Math.PI * 2)
    if (between < 0.45 || between > 2.75) return
    // The edges that face each other, and where they cross.
    const ha = a.c.half, hb = b.c.half, sin = Math.sin(between), cos = Math.cos(between)
    const sa = (hb + ha * cos) / sin, sb = (ha + hb * cos) / sin
    const tip: P2 = [n.x + a.x * sa - a.z * ha, n.z + a.z * sa + a.x * ha]
    const room = Math.min(a.c.length * 0.42 - sa, b.c.length * 0.42 - sb, 9)
    let r = Math.max(1.6, Math.min(6.5, 0.6 + Math.min(ha, hb) * 1.15))
    r = Math.min(r, room * Math.tan(between / 2))
    if (r < 0.9) return
    const t = r / Math.tan(between / 2)
    if (sa + t < 0.3 || sb + t < 0.3) return
    const from: P2 = [tip[0] + a.x * t, tip[1] + a.z * t], to: P2 = [tip[0] + b.x * t, tip[1] + b.z * t]
    // Only where the roads really run straight enough for the curve to meet their edges.
    const off = (q: P2, arm: typeof a) => { let best = Infinity; for (let i = 1; i < Math.min(arm.p.length, 14); i++) { const u = arm.p[i - 1], v = arm.p[i], dx = v[0] - u[0], dz = v[2] - u[2], f = Math.max(0, Math.min(1, ((q[0] - u[0]) * dx + (q[1] - u[2]) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(q[0] - u[0] - dx * f, q[1] - u[2] - dz * f)) } return Math.abs(best - arm.c.half) }
    if (off(from, a) > 0.22 || off(to, b) > 0.22) return
    const centre: P2 = [from[0] - a.z * r, from[1] + a.x * r]
    const s0 = Math.atan2(from[1] - centre[1], from[0] - centre[0]), s1 = Math.atan2(to[1] - centre[1], to[0] - centre[0])
    const sweep = Math.atan2(Math.sin(s1 - s0), Math.cos(s1 - s0)), steps = Math.max(3, Math.ceil(Math.abs(sweep) / 0.22))
    const arc = Array.from({ length: steps + 1 }, (_, i): P2 => [centre[0] + Math.cos(s0 + (sweep * i) / steps) * r, centre[1] + Math.sin(s0 + (sweep * i) / steps) * r])
    // Looking out along a road, `a`'s edge is on its right and `b`'s on its left.
    const ends: [End, End] = [{ chain: a.chain, first: a.first, side: a.first ? 1 : -1, cut: sa + t }, { chain: b.chain, first: b.first, side: b.first ? -1 : 1, cut: sb + t }]
    for (const e of ends) cuts.set(key(e.chain, e.first, e.side), e.cut)
    const wider = ha >= hb ? a.c : b.c
    out.push({ node, tip, arc, centre, r, main: false, surface: wider.surface, ends })
  })
  return out
}

/** Metres from the start and from the end of a road, on one side, at which a rounded corner takes over; 0 for none. */
export function cutsOf(net: Network, chain: number, side: number): [number, number] {
  const c = net.chains[chain], { cuts } = cache(net)
  cornersOf(net, c.a)
  cornersOf(net, c.b)
  return [cuts.get(key(chain, true, side)) ?? 0, cuts.get(key(chain, false, side)) ?? 0]
}
