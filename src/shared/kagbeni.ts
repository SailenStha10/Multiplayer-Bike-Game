// Adds food and fuel stops to the detailed Kagbeni stretch.
import { beside, type Place, type Region, type Road, type Stop } from './region'

export interface Manifest {
  base: number
  area: number[]
  roads: Road[]
  rivers: Region['rivers']
  buildings: [number, number][][]
  places: Place[]
}

export function kagbeniRegion(m: Manifest): Region {
  const stops: Stop[] = []
  const blocked = (x: number, z: number) =>
    m.buildings.some((b) => b.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 7)) ||
    m.rivers.some((r) => r.points.some((p) => Math.hypot(p[0] - x, p[2] - z) < r.halfWidth + 6)) ||
    m.roads.some((r) => r.points.some((p) => Math.hypot(p[0] - x, p[2] - z) < r.halfWidth + 4)) ||
    stops.some((s) => Math.hypot(s.x - x, s.z - z) < 15)

  /** The closest clear plot to a place, trying both sides and then further along. */
  const add = (placeId: string, kind: Stop['kind'], name: string) => {
    const place = m.places.find((p) => p.id === placeId)
    if (!place) return
    let road = m.roads[0], index = 0, best = Infinity
    for (const r of m.roads) r.points.forEach((p, i) => {
      const d = Math.hypot(p[0] - place.x, p[2] - place.z)
      if (d < best) { best = d; road = r; index = i }
    })
    for (let step = 0; step < 90; step++) {
      const shift = (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 3
      for (const side of [-1, 1]) {
        const stop = beside(road, index + shift, side, road.halfWidth + 5.6, kind, `${kind}-${stops.length}`, name, stops.length % 3)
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
  return { kind: 'kagbeni', title: 'Kagbeni valley', roads: m.roads, rivers: m.rivers, buildings: m.buildings, places: m.places, stops, area: m.area, base: m.base }
}
