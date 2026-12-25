// The active area: roads, places, stops and routing, for Kagbeni or a generated journey.
import type { Surface } from '../config/surfaces'
import { buildJourney, type National } from '../shared/journey'
import { kagbeniRegion } from '../shared/kagbeni'
import type { Place, Region, Road } from '../shared/region'

export type { Place, Region, Road }
export type Scatter = [number, number, number, number, number]
export interface ChunkInfo { key: string; x: number; z: number; scatter: Record<'rock' | 'shrub' | 'tree' | 'poplar', Scatter[]> }
export interface Manifest extends Region { chunkSize: number; chunks: ChunkInfo[] }

export let MAP: Region
export let KAGBENI: Manifest
export let NATIONAL: National

export async function loadData() {
  ;[KAGBENI, NATIONAL] = await Promise.all(['/world/kagbeni/manifest.json', '/world/nepal.json'].map(async (url) => (await fetch(url)).json()))
}

export const isJourney = (from: string, to: string) => from.startsWith('d:') && to.startsWith('d:')
export const regionKey = (from: string, to: string) => (isJourney(from, to) ? `${from}>${to}` : 'kagbeni')

let active = ''
export function activateRegion(from: string, to: string): Region {
  const key = regionKey(from, to)
  if (key !== active) {
    MAP = isJourney(from, to) ? buildJourney(NATIONAL, from, to) : kagbeniRegion(KAGBENI)
    active = key
  }
  return MAP
}

export const placeById = (id: string): Place => MAP.places.find((p) => p.id === id) ?? MAP.places[0]

/** Real altitude at a map position, metres. */
export function altitudeAt(x: number, z: number): number {
  const n = nearestRoad(x, z)
  return MAP.altitude ? MAP.altitude[n.i] : MAP.base + n.y
}

interface Nearest { road: Road; i: number; dist: number; x: number; y: number; z: number }

export function nearestRoad(x: number, z: number): Nearest {
  let best: Nearest = { road: MAP.roads[0], i: 0, dist: Infinity, x: 0, y: 0, z: 0 }
  for (const road of MAP.roads) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i], b = road.points[i + 1]
      const dx = b[0] - a[0], dz = b[2] - a[2]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)))
      const px = a[0] + dx * t, pz = a[2] + dz * t
      const dist = Math.hypot(x - px, z - pz)
      if (dist < best.dist) best = { road, i, dist, x: px, y: a[1] + (b[1] - a[1]) * t, z: pz }
    }
  }
  return best
}

export function surfaceAt(x: number, z: number): Surface {
  const n = nearestRoad(x, z)
  if (n.dist <= n.road.halfWidth) return n.road.points[n.i][3] ? 'gravel' : 'asphalt'
  for (const river of MAP.rivers) {
    if (river.points.some((p) => Math.hypot(p[0] - x, p[2] - z) < river.halfWidth)) return 'mud'
  }
  return 'grass'
}

export interface Route {
  points: [number, number, number][]
  /** Distance along the route at each point */
  at: number[]
  checkpoints: { name: string; at: number }[]
  length: number
}

/** Shortest way along the road network between two places. */
export function findRoute(fromId: string, toId: string): Route {
  const nodes = MAP.roads.flatMap((r) => r.points.map((p) => [p[0], p[1], p[2]] as [number, number, number]))
  const links: number[][] = nodes.map(() => [])
  const link = (a: number, b: number) => { links[a].push(b); links[b].push(a) }
  const d = (a: number, b: number) => Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][2] - nodes[b][2])
  const nearestNode = (x: number, z: number, count = nodes.length) => {
    let best = 0
    for (let i = 1; i < count; i++) if (Math.hypot(nodes[i][0] - x, nodes[i][2] - z) < Math.hypot(nodes[best][0] - x, nodes[best][2] - z)) best = i
    return best
  }
  let start = 0
  MAP.roads.forEach((road, r) => {
    for (let i = 1; i < road.points.length; i++) link(start + i - 1, start + i)
    // Side roads join the main road where they begin.
    if (r > 0) link(start, nearestNode(road.points[0][0], road.points[0][2], MAP.roads[0].points.length))
    start += road.points.length
  })

  const from = placeById(fromId), to = placeById(toId)
  const source = nearestNode(from.x, from.z), target = nearestNode(to.x, to.z)
  const cost = nodes.map(() => Infinity), back = nodes.map(() => -1), done = nodes.map(() => false)
  cost[source] = 0
  for (;;) {
    let u = -1
    for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (u < 0 || cost[i] < cost[u])) u = i
    if (u < 0 || u === target) break
    done[u] = true
    for (const v of links[u]) if (cost[u] + d(u, v) < cost[v]) { cost[v] = cost[u] + d(u, v); back[v] = u }
  }
  const path = [target]
  while (back[path[0]] >= 0) path.unshift(back[path[0]])
  const points = path.map((i) => nodes[i])
  const at = [0]
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + d(path[i - 1], path[i]))
  const checkpoints = MAP.places
    .map((p) => {
      const i = points.reduce((b, q, j) => (Math.hypot(q[0] - p.x, q[2] - p.z) < Math.hypot(points[b][0] - p.x, points[b][2] - p.z) ? j : b), 0)
      return { name: p.name, at: at[i], off: Math.hypot(points[i][0] - p.x, points[i][2] - p.z) }
    })
    .filter((c) => c.off < 8 && c.at > 30)
    .sort((a, b) => a.at - b.at)
  return { points, at, checkpoints, length: at[at.length - 1] }
}

export function progressOn(route: Route, x: number, z: number): number {
  let best = 0
  route.points.forEach((p, i) => { if (Math.hypot(p[0] - x, p[2] - z) < Math.hypot(route.points[best][0] - x, route.points[best][2] - z)) best = i })
  return route.at[best]
}

/** A left-lane spot (Nepal drives on the left) a given distance along a route, facing forward. */
export function spotOnRoute(route: Route, along: number) {
  let i = route.at.findIndex((s) => s >= along)
  i = Math.max(1, Math.min(route.points.length - 2, i < 0 ? route.points.length - 2 : i))
  const a = route.points[i - 1], b = route.points[i + 1]
  const heading = Math.atan2(b[0] - a[0], -(b[2] - a[2]))
  const p = route.points[i]
  return { x: p[0] - Math.cos(heading) * 1.5, y: p[1] + 1, z: p[2] - Math.sin(heading) * 1.5, heading }
}

/** Back onto the nearest road, facing whichever way the rider was already going. */
export function roadside(x: number, z: number, facing: number) {
  const n = nearestRoad(x, z)
  const a = n.road.points[n.i], b = n.road.points[n.i + 1]
  let heading = Math.atan2(b[0] - a[0], -(b[2] - a[2]))
  if (Math.cos(heading - facing) < 0) heading += Math.PI
  return { x: n.x - Math.cos(heading) * 1.5, y: n.y + 1, z: n.z - Math.sin(heading) * 1.5, heading }
}
