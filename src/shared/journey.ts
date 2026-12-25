// Generates a compressed, rideable journey between any two district headquarters, following the
// real road's bearing and altitude profile. Pure and deterministic, so server and players agree.
import { beside, ZONES, type Region, type Road, type Stop } from './region'

export interface Town { id: string; district: string; name: string; lat: number; lon: number }
export interface National { towns: Town[]; edges: { a: number; b: number; real: boolean; km: number; points: [number, number, number][] }[] }

const DESERT = new Set(['Mustang', 'Manang', 'Dolpa'])
const STEP = 4

/** Shortest road path between two towns as [lat, lon, altitude, kmSoFar] samples. */
export function nationalPath(data: National, fromId: string, toId: string) {
  const from = data.towns.findIndex((t) => t.id === fromId), to = data.towns.findIndex((t) => t.id === toId)
  const cost = data.towns.map(() => Infinity), back = data.towns.map(() => -1), done = data.towns.map(() => false)
  cost[from] = 0
  for (;;) {
    let u = -1
    for (let i = 0; i < cost.length; i++) if (!done[i] && cost[i] < Infinity && (u < 0 || cost[i] < cost[u])) u = i
    if (u < 0 || u === to) break
    done[u] = true
    data.edges.forEach((e, k) => {
      const v = e.a === u ? e.b : e.b === u ? e.a : -1
      if (v >= 0 && cost[u] + e.km < cost[v]) { cost[v] = cost[u] + e.km; back[v] = k }
    })
  }
  const legs: { edge: National['edges'][number]; reverse: boolean; town: number }[] = []
  for (let at = to; at !== from && back[at] >= 0; ) {
    const edge = data.edges[back[at]]
    legs.unshift({ edge, reverse: edge.a === at, town: at })
    at = edge.a === at ? edge.b : edge.a
  }
  const points: [number, number, number, number][] = []
  const passing: { town: Town; km: number }[] = [{ town: data.towns[from], km: 0 }]
  let km = 0
  for (const { edge, reverse, town } of legs) {
    const list = reverse ? [...edge.points].reverse() : edge.points
    list.forEach((p, i) => (i || !points.length) && points.push([p[0], p[1], p[2], km + (edge.km * i) / (list.length - 1)]))
    km += edge.km
    passing.push({ town: data.towns[town], km })
  }
  return { points, passing, km }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export function buildJourney(data: National, fromId: string, toId: string): Region {
  const path = nationalPath(data, fromId, toId)
  const real = path.points
  const total = path.km
  const length = clamp(1500 + total * 12, 2200, 9500)
  const count = Math.round(length / STEP)
  let seed = [...(fromId + toId)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 100003, 7)
  const random = () => (seed = (seed * 9301 + 49297) % 233280) / 233280

  const sample = (km: number) => {
    const k = clamp(km, 0, total)
    let i = 1
    while (i < real.length - 1 && real[i][3] < k) i++
    const a = real[i - 1], b = real[i], t = clamp((k - a[3]) / (b[3] - a[3] || 1), 0, 1)
    return [0, 1, 2].map((n) => a[n] + (b[n] - a[n]) * t)
  }
  const east = (a: number[], b: number[]) => (b[1] - a[1]) * 98, north = (a: number[], b: number[]) => (b[0] - a[0]) * 111
  const overall = Math.atan2(east(real[0], real[real.length - 1]), north(real[0], real[real.length - 1]))
  const window = total * 0.015 + 2

  const alt: number[] = [], hill: number[] = []
  for (let i = 0; i <= count; i++) {
    const km = (i / count) * total
    alt.push(sample(km)[2])
    const near = [-1, -0.5, 0, 0.5, 1].map((f) => sample(km + f * window)[2])
    hill.push(clamp((Math.max(...near) - Math.min(...near)) / 500, 0, 1))
  }

  // The road always makes progress along the overall bearing, so it can never cross itself.
  const phase = [random() * 6.3, random() * 6.3]
  const xs = [0], zs = [0]
  let turn = 0
  for (let i = 0; i < count; i++) {
    const km = (i / count) * total
    const a = sample(km - window), b = sample(km + window)
    const bearing = wrap(Math.atan2(east(a, b), north(a, b)) - overall)
    const s = i * STEP
    const wiggle = (0.12 + hill[i] * 0.6) * (Math.sin(s / 62 + phase[0]) + 0.45 * Math.sin(s / 29 + phase[1])) * clamp((s - 60) / 120, 0, 1)
    turn += (clamp(bearing * 0.7, -0.9, 0.9) - turn) * 0.05
    const heading = overall + clamp(turn + wiggle, -1.25, 1.25)
    xs.push(xs[i] + Math.sin(heading) * STEP)
    zs.push(zs[i] - Math.cos(heading) * STEP)
  }

  const range = Math.max(...alt) - Math.min(...alt)
  const squash = Math.min(0.14, 420 / (range || 1))
  const ys = alt.map((a) => (a - alt[0]) * squash)
  for (let n = 0; n < 40; n++) for (let i = 1; i < ys.length - 1; i++) ys[i] = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4
  for (let i = 1; i < ys.length; i++) ys[i] = clamp(ys[i], ys[i - 1] - STEP * 0.08, ys[i - 1] + STEP * 0.08)

  const desertKm = path.passing.filter((p) => DESERT.has(p.town.district)).map((p) => p.km)
  const zone = alt.map((a, i) => {
    const km = (i / count) * total
    if (a > 3900 || (a > 2600 && desertKm.some((d) => Math.abs(d - km) < 30))) return 4
    return a < 450 ? 0 : a < 1800 ? 1 : a < 2700 ? 2 : 3
  })
  const points = xs.map((x, i) => [x, ys[i], zs[i], zone[i] >= 3 && hill[i] > 0.2 ? 1 : 0] as [number, number, number, number])
  const road: Road = { id: 'main', name: 'Highway', halfWidth: 3.6, points }

  const first = data.towns.find((t) => t.id === fromId)!, last = data.towns.find((t) => t.id === toId)!
  const indexAt = (metres: number) => clamp(Math.round(metres / STEP), 1, count - 1)
  const towns = path.passing.map((p) => ({ town: p.town, i: indexAt(clamp((p.km / total) * length, 24, length - 30)) }))
  const places = towns.map(({ town, i }, k) => ({
    id: town.id, name: town.name, x: points[i][0], z: points[i][2],
    info: `${town.district} · ${Math.round(alt[i]).toLocaleString('en-US')} m · ${k === 0 ? 'start' : k === towns.length - 1 ? 'destination' : 'on the way'}`,
  }))
  const mid = indexAt(length * 0.5)
  places.push({ id: 'view', name: 'Halfway viewpoint', x: points[mid][0], z: points[mid][2], info: ZONES[zone[mid]] })

  // Roadside life: food and fuel first, then every few hundred metres, with houses in the towns.
  const stops: Stop[] = []
  const foods = ['Thakali Kitchen', 'Highway Khaja Ghar', 'Himal Bhojanalaya', 'Namaste Restaurant', 'Didi ko Kitchen']
  const add = (metres: number, side: number, kind: Stop['kind'], name: string, offset = 9) =>
    stops.push(beside(road, indexAt(metres), side, offset, kind, `${kind}-${stops.length}`, name, Math.floor(random() * 3)))
  add(55, -1, 'restaurant', `${first.name} ${foods[0]}`)
  add(130, -1, 'petrol', `${first.name} Petrol Pump`)
  add(95, 1, 'stall', 'Chiya Pasal')
  add(length - 45, -1, 'restaurant', `${last.name} ${foods[3]}`)
  add(length - 120, 1, 'petrol', `${last.name} Petrol Pump`)
  for (const t of towns.slice(1, -1)) {
    add(t.i * STEP, -1, 'restaurant', `${t.town.name} ${foods[stops.length % foods.length]}`)
    add(t.i * STEP + 45, 1, 'stall', 'Chiya Pasal')
  }
  const busy = () => stops.map((s) => [s.x, s.z])
  const free = (metres: number) => !busy().some(([x, z]) => Math.hypot(x - points[indexAt(metres)][0], z - points[indexAt(metres)][2]) < 70)
  const cycle: Stop['kind'][] = ['stall', 'restaurant', 'petrol']
  for (let s = 650, n = 0; s < length - 300; s += 650, n++) {
    if (!free(s)) continue
    const kind = cycle[n % 3]
    add(s, -1, kind, kind === 'stall' ? 'Chiya Pasal' : kind === 'petrol' ? 'Highway Petrol Pump' : foods[n % foods.length])
  }
  const clearOfStops = (s: Stop) => stops.every((o) => Math.hypot(o.x - s.x, o.z - s.z) > (o.kind === 'house' ? 8.5 : 14))
  const house = (metres: number, side: number, offset: number) => {
    const h = beside(road, indexAt(metres), side, offset, 'house', `house-${stops.length}`, '', Math.floor(random() * 3))
    if (clearOfStops(h)) stops.push(h)
  }
  for (const t of towns) for (let k = -12; k <= 12; k++) {
    house(t.i * STEP + k * 11, k % 2 ? 1 : -1, 11 + random() * 6)
    if (random() > 0.6) house(t.i * STEP + k * 11, random() > 0.5 ? 1 : -1, 24 + random() * 8)
  }
  for (let s = 220; s < length - 150; s += 85) if (random() > (zone[indexAt(s)] >= 3 ? 0.75 : 0.45)) house(s, random() > 0.5 ? 1 : -1, 12 + random() * 12)

  const area = [Math.min(...xs) - 240, Math.min(...zs) - 240, Math.max(...xs) + 240, Math.max(...zs) + 240]
  return { kind: 'journey', title: `${first.name} → ${last.name}`, roads: [road], rivers: [], buildings: [], places, stops, area, base: 0, altitude: alt, zone }
}
