// Where zebra crossings are painted: those on the map, and one across each arm of the busier
// junctions in town (the map marks only some of them).
import type { Network } from '../../shared/network'
import type { Land } from './land'
import { joinRadius } from './far'

export function makeZebras(net: Network, land: Land, town: (x: number, z: number) => boolean) {
  const mapped = new Map<number, number[]>(), done = new Map<number, number[]>()
  for (const [x, z] of land.zebras) {
    const n = net.nearest(x, z, 1)
    if (!n || n.dist > 6) continue
    const p = net.chains[n.chain].points
    let s = Math.hypot(n.x - p[n.i][0], n.z - p[n.i][2])
    for (let i = 1; i <= n.i; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])
    ;(mapped.get(n.chain) ?? mapped.set(n.chain, []).get(n.chain)!).push(s)
  }
  return (c: number) => {
    let list = done.get(c)
    if (list) return list
    const chain = net.chains[c]
    list = (mapped.get(c) ?? []).filter((s) => s > 3 && s < chain.length - 3)
    if ((chain.cls ?? 0) >= 2 && chain.half >= 3 && chain.length > 24 && !chain.grade) for (const node of [chain.a, chain.b]) {
      const n = net.nodes[node]
      if (n.links.filter((l) => (net.chains[l].cls ?? 0) >= 1 && net.chains[l].half >= 3).length < 3 || !town(n.x, n.z)) continue
      const off = joinRadius(net, node) + 3.4, s = node === chain.a ? off : chain.length - off
      if (list.every((o) => Math.abs(o - s) > 14)) list.push(s)
    }
    done.set(c, list)
    return list
  }
}
