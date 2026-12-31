// The valley's real traffic signals: the junctions where OpenStreetMap marks them, one post to each
// road that comes in. Their colours follow from the game clock (lightColour), the same for everyone.
import type { Network } from '../../shared/network'
import type { Item } from '../../shared/street'
import { cutsOf } from './corners'
import { joinRadius } from './far'
import type { Nepal } from '../../shared/nepal'
import { landOf, type Land } from './land'
import { alongRoad, DEEP, makeZebras } from './zebras'

/** Where traffic waits: on this road, going forward along its points or back, `s` metres from its start. */
export interface Stop { chain: number; forward: boolean; s: number; junction: number; axis: 0 | 1; item: Item }

export function signalsOf(net: Network, land: Pick<Land, 'signals'>, zebras: (chain: number) => number[], own: (x: number, z: number) => boolean = () => false): Stop[] {
  // Several marks are one junction: a post for each arm or carriageway.
  const groups: { x: number; z: number; n: number }[] = []
  for (const [x, z] of land.signals) {
    const g = groups.find((q) => Math.hypot(q.x - x, q.z - z) < 45)
    if (g) { g.x += (x - g.x) / ++g.n; g.z += (z - g.z) / g.n } else groups.push({ x, z, n: 1 })
  }
  const out: Stop[] = []
  groups.forEach((g, junction) => {
    const big = (c: number) => (net.chains[c].cls ?? 0) >= 1 && net.chains[c].half >= 2.6 && !net.chains[c].grade && !net.chains[c].under
    // The junction's own nodes: where three or more streets meet, close to the marks.
    const inside = new Set<number>()
    net.nodes.forEach((n, i) => { if (Math.abs(n.x - g.x) < 40 && Math.hypot(n.x - g.x, n.z - g.z) < 34 && n.links.length > 2 && n.links.some(big)) inside.add(i) })
    let first: number | null = null
    for (const node of inside) for (const c of net.nodes[node].links) {
      const chain = net.chains[c], forward = chain.b === node
      if (!big(c) || (inside.has(chain.a) && inside.has(chain.b)) || (chain.oneway && !forward) || chain.length < 22) continue
      const end = forward ? 1 : 0, cut = Math.max(joinRadius(net, node) + 1.5, cutsOf(net, c, 1)[end], cutsOf(net, c, -1)[end])
      // Behind the crossing, if there is one.
      let back = cut + 1.2
      for (const z of zebras(c)) { const off = forward ? chain.length - z : z; if (off < cut + 14) back = Math.max(back, off + DEEP + 1) }
      if (back > chain.length - 6) continue
      const s = forward ? chain.length - back : back, p = alongRoad(chain, s), way = forward ? 1 : -1, dx = p.ux * way, dz = p.uz * way
      const heading = Math.atan2(dx, -dz)
      first ??= heading
      const axis = Math.abs(Math.cos(heading - first)) > 0.7 ? 0 : 1
      // The post stands on the left, clear of every road and monument.
      const px = p.x - Math.cos(heading) * (chain.half + 0.7), pz = p.z - Math.sin(heading) * (chain.half + 0.7)
      if (own(px, pz) || net.covered(px, pz, c, 0.15)) continue
      const y = chain.points.reduce((b, q) => (Math.hypot(q[0] - p.x, q[2] - p.z) < Math.hypot(b[0] - p.x, b[2] - p.z) ? q : b))[1]
      out.push({ chain: c, forward, s, junction: 500 + junction, axis, item: { id: 0, kind: 'light', x: p.x, y, z: p.z, heading, half: chain.half, value: chain.oneway ? 1 : 0, text: 'valley', junction: 500 + junction, axis } })
    }
  })
  return out
}

let made: Stop[] | null = null
/** The signals of the valley in play, worked out once. */
export function stopsOf(world: Nepal): Stop[] {
  const v = world.valley
  if (!v) return []
  if (!made) { const land = landOf(v.x, v.z); made = signalsOf(world.net, land, makeZebras(world.net, land)) }
  return made
}
