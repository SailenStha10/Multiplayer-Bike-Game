// Which of the valley's roads are bumpy: those the map grades as bad or unpaved, and a few the
// newspapers report as broken up (scripts/extract-streets.py). Felt by the bike and drawn on the road.
import type { Network } from '../../shared/network'

interface Raw { rough: number[][] }
let raw: Raw | null = null
export async function loadRough() {
  raw ??= await fetch('/world/valley/streets.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
}

/** 0 smooth, 1 uneven, 2 rough, 3 very rough, for each road that is not smooth. `x`, `z`: the valley's middle. */
export function roughRoads(net: Network, data: Raw | null, x: number, z: number): Map<number, number> {
  const run = new Map<number, [number, number]>(), out = new Map<number, number>()
  for (const [level, ...p] of data?.rough ?? []) for (let i = 2; i < p.length; i += 2) {
    const ax = x + p[i - 2] / 10, az = z + p[i - 1] / 10, bx = x + p[i] / 10, bz = z + p[i + 1] / 10, l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 6))
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n, at = net.nearest(ax + (bx - ax) * f, az + (bz - az) * f, 1)
      if (!at || at.dist > 2.5 || !net.chains[at.chain].valley) continue
      const r = run.get(at.chain) ?? run.set(at.chain, [0, 0]).get(at.chain)!
      r[0] += l / n
      r[1] += (level * l) / n
    }
  }
  // Only where most of a road is so graded: not a side street that merely starts there.
  for (const [c, [long, sum]] of run) if (long > net.chains[c].length * 0.45) out.set(c, Math.max(1, Math.min(3, Math.round(sum / long))))
  net.chains.forEach((c, i) => { if (c.valley && c.surface === 2 && !out.has(i)) out.set(i, 2) })
  return out
}

let known: Map<number, number> | null = null
export const roughOf = (net: Network, x: number, z: number) => (known ??= roughRoads(net, raw, x, z))
