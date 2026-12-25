// The detailed Kagbeni stretch: its roads as a network, plus food and fuel stops.
import { Network, type RoadPoint } from './network'
import { beside, type Place, type Region, type River, type Stop, type StopKind } from './region'

export interface Manifest {
  base: number
  area: number[]
  roads: { id: string; name: string; halfWidth: number; points: RoadPoint[] }[]
  rivers: River[]
  buildings: [number, number][][]
  places: Place[]
}

function network(m: Manifest): Network {
  const net = new Network()
  const [main, ...sides] = m.roads
  // Break the main road where side roads and places meet it.
  const nearest = (x: number, z: number) => main.points.reduce((b, p, i) => (Math.hypot(p[0] - x, p[2] - z) < Math.hypot(main.points[b][0] - x, main.points[b][2] - z) ? i : b), 0)
  const cuts = new Set([0, main.points.length - 1])
  for (const s of sides) cuts.add(nearest(s.points[0][0], s.points[0][2]))
  for (const p of m.places) { const i = nearest(p.x, p.z); if (Math.hypot(main.points[i][0] - p.x, main.points[i][2] - p.z) < 12) cuts.add(i) }
  const order = [...cuts].sort((a, b) => a - b)
  const ids = new Map(order.map((i) => [i, net.addNode(main.points[i][0], main.points[i][1], main.points[i][2])]))
  for (let k = 1; k < order.length; k++) net.addChain(ids.get(order[k - 1])!, ids.get(order[k])!, main.points.slice(order[k - 1], order[k] + 1), main.halfWidth, 'highway')
  for (const s of sides) {
    const at = nearest(s.points[0][0], s.points[0][2])
    const end = s.points[s.points.length - 1]
    net.addChain(ids.get(at)!, net.addNode(end[0], end[1], end[2]), [main.points[at], ...s.points], s.halfWidth, 'lane')
  }
  net.index()
  return net
}

export function kagbeniRegion(m: Manifest): Region {
  const net = network(m)
  const stops: Stop[] = []
  const roads = m.roads
  const blocked = (x: number, z: number) =>
    m.buildings.some((b) => b.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 7)) ||
    m.rivers.some((r) => r.points.some((p) => Math.hypot(p[0] - x, p[2] - z) < r.halfWidth + 6)) ||
    roads.some((r) => r.points.some((p) => Math.hypot(p[0] - x, p[2] - z) < r.halfWidth + 4)) ||
    stops.some((s) => Math.hypot(s.x - x, s.z - z) < 15)

  /** The closest clear plot to a place, trying both sides and then further along. */
  const add = (placeId: string, kind: StopKind, name: string) => {
    const place = m.places.find((p) => p.id === placeId)
    if (!place) return
    let road = roads[0], index = 0, best = Infinity
    for (const r of roads) r.points.forEach((p, i) => {
      const d = Math.hypot(p[0] - place.x, p[2] - place.z)
      if (d < best) { best = d; road = r; index = i }
    })
    for (let step = 0; step < 90; step++) {
      const i = Math.max(1, Math.min(road.points.length - 2, index + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 3))
      const a = road.points[i - 1], b = road.points[i + 1]
      for (const side of [-1, 1]) {
        const stop = beside(road.points[i], Math.atan2(b[0] - a[0], -(b[2] - a[2])), side, road.halfWidth + 5.6, kind, `${kind}-${stops.length}`, name, stops.length % 3)
        if (!blocked(stop.x, stop.z)) { stops.push(stop); return }
      }
    }
  }
  add('south', 'restaurant', 'Jomsom Road Thakali Kitchen')
  add('south', 'petrol', 'Kali Gandaki Petrol Pump')
  add('bend', 'restaurant', 'Viewpoint Khaja Ghar')
  add('jeep', 'restaurant', 'Kagbeni Jeep Stop Bhojanalaya')
  add('jeep', 'petrol', 'Kagbeni Petrol Pump')
  add('bridge', 'stall', 'Chiya Pasal')
  add('village', 'restaurant', 'Applebee Orchard Café')
  add('village', 'stall', 'Chiya Pasal')
  add('north', 'restaurant', 'Lo Road Kitchen')
  return {
    kind: 'kagbeni', title: 'Kagbeni valley', net, rivers: m.rivers, buildings: m.buildings, places: m.places, stops, area: m.area,
    altitude: (x, z) => m.base + (net.nearest(x, z, 4)?.y ?? 0),
  }
}
