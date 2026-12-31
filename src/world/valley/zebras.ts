// Where zebra crossings are painted: those on the map, and one across each arm of the busier
// junctions in town (the map marks only some of them). All are settled at once, so that no two ever
// lie over each other, over another road, or round a street corner.
import type { Chain, Network } from '../../shared/network'
import type { Land } from './land'
import { cutsOf } from './corners'
import { joinRadius } from './far'

/** Half as deep as the bars are long, metres */
export const DEEP = 1.5
interface Crossing { chain: number; s: number; x: number; z: number; /** Along the road */ ux: number; uz: number; half: number }

/** The spot `s` metres along a road, and the way it runs there. */
export function alongRoad(chain: Chain, s: number) {
  const p = chain.points
  let i = 1, run = 0
  for (; i < p.length; i++) {
    const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])
    if (run + l >= s || i === p.length - 1) { const f = l ? Math.min(1, (s - run) / l) : 0; return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, z: p[i - 1][2] + (p[i][2] - p[i - 1][2]) * f, ux: (p[i][0] - p[i - 1][0]) / (l || 1), uz: (p[i][2] - p[i - 1][2]) / (l || 1) } }
    run += l
  }
  return { x: p[0][0], z: p[0][2], ux: 1, uz: 0 }
}

const besides = new WeakMap<Network, Map<number, (c: number) => boolean>>()
/** Which roads do not count as crossing road `c`: itself, what it runs on as, and those on another level. */
export function besideRoad(net: Network, c: number) {
  const cache = besides.get(net) ?? besides.set(net, new Map()).get(net)!
  let skip = cache.get(c)
  if (!skip) {
    const chain = net.chains[c], on = new Set([c]), level = (q: Chain) => (q.over || q.under || q.grade ? q.layer || (q.under ? -1 : 1) : q.layer ?? 0)
    for (const node of [chain.a, chain.b]) if (net.nodes[node].links.length === 2) for (const l of net.nodes[node].links) on.add(l)
    const own = level(chain)
    cache.set(c, (skip = (o) => on.has(o) || level(net.chains[o]) !== own))
  }
  return skip
}

/** Two crossings as rectangles on the ground: is there `room` between them? */
function apart(a: Crossing, b: Crossing, room: number) {
  const dx = b.x - a.x, dz = b.z - a.z
  for (const [x, z] of [[a.ux, a.uz], [-a.uz, a.ux], [b.ux, b.uz], [-b.uz, b.ux]]) {
    const reach = (q: Crossing) => DEEP * Math.abs(q.ux * x + q.uz * z) + q.half * Math.abs(-q.uz * x + q.ux * z)
    if (Math.abs(dx * x + dz * z) > reach(a) + reach(b) + room) return true
  }
  return false
}

export function settleZebras(net: Network, land: Pick<Land, 'zebras'>, town: (x: number, z: number) => boolean) {
  const kept = new Map<number, number[]>(), cells = new Map<string, Crossing[]>(), CELL = 40
  const add = (chain: number, s: number) => {
    const c = net.chains[chain], q: Crossing = { chain, s, half: c.half, ...alongRoad(c, s) }
    if ((kept.get(chain) ?? []).some((o) => Math.abs(o - s) < 45)) return
    // Its whole length on this road alone, on a straight piece, clear of the rounded corners.
    const cuts = [1, -1].map((side) => cutsOf(net, chain, side))
    if (s < Math.max(cuts[0][0], cuts[1][0]) + DEEP + 0.4 || s > c.length - Math.max(cuts[0][1], cuts[1][1]) - DEEP - 0.4) return
    const [p, r] = [alongRoad(c, Math.max(0, s - 4)), alongRoad(c, Math.min(c.length, s + 4))]
    if (p.ux * r.ux + p.uz * r.uz < 0.965) return
    const skip = besideRoad(net, chain)
    for (const u of [-DEEP, 0, DEEP]) for (const v of [-1, -0.5, 0, 0.5, 1]) { const o = v * (c.half - 0.3); if (net.covered(q.x + q.ux * u - q.uz * o, q.z + q.uz * u + q.ux * o, skip, -0.25)) return }
    const gx = Math.floor(q.x / CELL), gz = Math.floor(q.z / CELL)
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(`${gx + i},${gz + j}`) ?? []) {
      // Side by side over the two halves of a divided road they may touch; anywhere else there is room between.
      const twins = Math.abs(o.ux * q.ux + o.uz * q.uz) > 0.95 && Math.abs((o.x - q.x) * q.ux + (o.z - q.z) * q.uz) < 1.2
      if (!apart(q, o, twins ? -0.1 : 1.6)) return
    }
    ;(cells.get(`${gx},${gz}`) ?? cells.set(`${gx},${gz}`, []).get(`${gx},${gz}`)!).push(q)
    ;(kept.get(chain) ?? kept.set(chain, []).get(chain)!).push(s)
  }
  for (const [x, z] of land.zebras) {
    const n = net.nearest(x, z, 1)
    if (!n || n.dist > 6) continue
    const c = net.chains[n.chain], p = c.points
    if ((c.cls ?? 0) < 1 || c.half < 2.6 || c.grade) continue
    let s = Math.hypot(n.x - p[n.i][0], n.z - p[n.i][2])
    for (let i = 1; i <= n.i; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])
    // Marked on the junction itself on the map: painted where the arm begins.
    const least = (node: number) => (net.nodes[node].links.length > 2 ? joinRadius(net, node) + 3.4 : 3)
    add(n.chain, Math.max(least(c.a), Math.min(c.length - least(c.b), s)))
  }
  net.chains.forEach((chain, c) => {
    if (!chain.valley || (chain.cls ?? 0) < 2 || chain.half < 3 || chain.length < 24 || chain.grade) return
    for (const node of [chain.a, chain.b]) {
      const n = net.nodes[node]
      if (n.links.filter((l) => (net.chains[l].cls ?? 0) >= 2 && net.chains[l].half >= 3).length < 3 || !town(n.x, n.z)) continue
      const off = Math.max(joinRadius(net, node) + 3.4, ...[1, -1].map((side) => cutsOf(net, c, side)[node === chain.a ? 0 : 1] + DEEP + 0.6))
      add(c, node === chain.a ? off : chain.length - off)
    }
  })
  return kept
}

/** Streets close by on most sides. */
export const townBy = (net: Network) => (x: number, z: number) => [[-60, -60], [60, -60], [-60, 60], [60, 60]].filter(([a, b]) => (net.nearest(x + a, z + b, 1)?.dist ?? 99) < 22).length > 2

const settled = new WeakMap<Network, Map<number, number[]>>()
/** How far along each road its crossings are: settled once, on first asking. */
export const makeZebras = (net: Network, land: Pick<Land, 'zebras'>) => (c: number) => {
  let kept = settled.get(net)
  if (!kept) settled.set(net, (kept = settleZebras(net, land, townBy(net))))
  return kept.get(c) ?? []
}
