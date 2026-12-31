// The rounds the valley's traffic drives: closed tours over the main roads, in the left lane and
// never against a one-way street, so that a vehicle goes on for ever without jumping. The same for
// everyone, since they follow from the road network alone.
import type { Network } from '../../shared/network'
import { joinRadius } from './far'
import type { Stop } from './signals'
import { alongRoad } from './zebras'

export interface Tour {
  points: [number, number, number][]
  at: number[]
  length: number
  /** Signals on the way: metres along the tour to the stop line */
  stops: { at: number; junction: number; axis: 0 | 1 }[]
  /** Wide enough all round for a bus */
  wide: boolean
}

/** Metres of road from one vehicle to the next on a tour */
export const HEADWAY = 230

export function toursOf(net: Network, signals: Stop[] = []): Tour[] {
  const used = (c: number) => { const q = net.chains[c]; return !!q.valley && (q.cls ?? 0) >= 2 && q.half >= 2.6 && q.surface !== 2 }
  // Every road is one arc for each way it may be driven.
  const arcs: { chain: number; forward: boolean; from: number; to: number }[] = [], out = new Map<number, number[]>()
  net.chains.forEach((c, chain) => {
    if (!used(chain) || c.a === c.b) return
    for (const forward of c.oneway ? [true] : [true, false]) {
      const [from, to] = forward ? [c.a, c.b] : [c.b, c.a]
      ;(out.get(from) ?? out.set(from, []).get(from)!).push(arcs.length)
      arcs.push({ chain, forward, from, to })
    }
  })
  const dir = (n: number, end: boolean) => {
    const { chain, forward } = arcs[n], p = net.chains[chain].points, last = end === forward, [a, b] = last ? [p[p.length - 2], p[p.length - 1]] : [p[0], p[1]], way = forward ? 1 : -1, l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
    return [((b[0] - a[0]) / l) * way, ((b[2] - a[2]) / l) * way]
  }
  /** Ways on from here, the straightest first; never back the way it came, nor round a hairpin. */
  const onward = arcs.map((arc, n) => {
    const d = dir(n, true)
    return (out.get(arc.to) ?? []).filter((m) => arcs[m].chain !== arc.chain).map((m) => { const e = dir(m, false); return [m, d[0] * e[0] + d[1] * e[1]] }).filter(([, turn]) => turn > -0.75).sort((a, b) => b[1] - a[1]).map(([m]) => m)
  })
  const done = new Uint8Array(arcs.length), tours: Tour[] = []
  /** The shortest way from one arc round to another. */
  const back = (from: number, to: number): number[] | null => {
    const came = new Int32Array(arcs.length).fill(-1), queue = [from]
    for (let h = 0; h < queue.length; h++) for (const m of onward[queue[h]]) {
      if (m === to) { const way: number[] = []; for (let k = queue[h]; k !== from; k = came[k]) way.push(k); return way.reverse() }
      if (came[m] < 0 && m !== from) { came[m] = queue[h]; queue.push(m) }
    }
    return null
  }
  // The bigger roads first, so that short side streets are met on the way.
  const long = (n: number) => net.chains[arcs[n].chain].length, order = arcs.map((_, n) => n).sort((a, b) => (net.chains[arcs[b].chain].cls ?? 0) - (net.chains[arcs[a].chain].cls ?? 0) || a - b)
  for (const first of order) {
    if (done[first] || (net.chains[arcs[first].chain].cls ?? 0) < 3) continue
    const way = [first]
    done[first] = 1
    for (;;) {
      const next = onward[way[way.length - 1]].find((m) => !done[m])
      if (next === undefined) break
      done[next] = 1
      way.push(next)
    }
    // Shed the end of the walk until it can be brought round again.
    let home: number[] | null = null
    while (way.length > 1 && !(home = back(way[way.length - 1], first))) done[way.pop()!] = 0
    home ??= back(first, first)
    if (!home) continue
    // Not worth it where most of the round would be over roads already driven.
    const sum = (list: number[]) => list.reduce((s, n) => s + long(n), 0)
    if (sum(way) < sum(home) * 0.5) { for (const n of way.slice(1)) done[n] = 0; continue }
    const tour = lay(net, [...way, ...home].map((n) => arcs[n]), signals)
    if (tour.length > 160) tours.push(tour)
  }
  return tours
}

function lay(net: Network, way: { chain: number; forward: boolean; to: number }[], signals: Stop[]): Tour {
  const points: Tour['points'] = [], marks: { i: number; stop: Stop }[] = []
  let wide = true
  const lanes = way.map(({ chain, forward }) => {
    const c = net.chains[chain], p = forward ? c.points : [...c.points].reverse(), off = c.oneway ? c.half * 0.4 : Math.max(1.1, Math.min(2.3, c.half * 0.5))
    if (c.half < 3.2) wide = false
    // Stop short of each junction, so the turn can be rounded.
    const cut = [forward ? c.a : c.b, forward ? c.b : c.a].map((n) => Math.min(c.length * 0.4, net.nodes[n].links.length > 2 ? joinRadius(net, n) + 2 : 0.5))
    const spots: number[] = [cut[0], c.length - cut[1]]
    let run = 0
    for (let i = 1; i < p.length; i++) { run += Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]); if (run > cut[0] + 1 && run < c.length - cut[1] - 1) spots.push(run) }
    spots.sort((a, b) => a - b)
    run = 0
    let i = 1
    return spots.map((s): [number, number, number] => {
      let l = Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])
      while (run + l < s && i < p.length - 1) { run += l; i++; l = Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]) }
      const f = l ? Math.min(1, (s - run) / l) : 0, a = p[i - 1], b = p[i], q = p[Math.min(p.length - 1, f > 0.99 ? i + 1 : i)], dx = q[0] - a[0], dz = q[2] - a[2], d = Math.hypot(dx, dz) || 1
      return [a[0] + (b[0] - a[0]) * f + (dz / d) * off, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f - (dx / d) * off]
    })
  })
  way.forEach((arc, k) => {
    const start = points.length, lane = lanes[k], next = lanes[(k + 1) % lanes.length]
    points.push(...lane)
    for (const stop of signals) if (stop.chain === arc.chain && stop.forward === arc.forward) {
      const p = alongRoad(net.chains[arc.chain], stop.s)
      let best = start
      for (let i = start; i < points.length; i++) if (Math.hypot(points[i][0] - p.x, points[i][2] - p.z) < Math.hypot(points[best][0] - p.x, points[best][2] - p.z)) best = i
      marks.push({ i: best, stop })
    }
    // Round the junction on a curve that leaves one lane and joins the next.
    const a = lane[lane.length - 1], b = next[0], before = lane[lane.length - 2] ?? a, after = next[1] ?? b, gap = Math.hypot(b[0] - a[0], b[2] - a[2])
    if (gap < 1.5) return
    const u = Math.hypot(a[0] - before[0], a[2] - before[2]) || 1, v = Math.hypot(after[0] - b[0], after[2] - b[2]) || 1, r = gap * 0.42
    const p = [a[0] + ((a[0] - before[0]) / u) * r, a[2] + ((a[2] - before[2]) / u) * r], q = [b[0] - ((after[0] - b[0]) / v) * r, b[2] - ((after[2] - b[2]) / v) * r]
    const n = Math.max(3, Math.min(10, Math.ceil(gap / 2)))
    for (let i = 1; i < n; i++) { const t = i / n, w = 1 - t; points.push([w * w * w * a[0] + 3 * w * w * t * p[0] + 3 * w * t * t * q[0] + t * t * t * b[0], a[1] + (b[1] - a[1]) * t, w * w * w * a[2] + 3 * w * w * t * p[1] + 3 * w * t * t * q[1] + t * t * t * b[2]]) }
  })
  points.push(points[0])
  const at = [0]
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]))
  const stops = marks.map(({ i, stop }) => {
    // From the nearest point of the lane to the line itself.
    const p = alongRoad(net.chains[stop.chain], stop.s), way = stop.forward ? 1 : -1
    return { at: at[i] + ((p.x - points[i][0]) * p.ux + (p.z - points[i][2]) * p.uz) * way, junction: stop.junction, axis: stop.axis }
  }).sort((a, b) => a.at - b.at)
  return { points, at, length: at[at.length - 1], stops, wide }
}
