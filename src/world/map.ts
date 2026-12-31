// The active area: roads, places, stops and routing, for Kagbeni or open Nepal.
import type { Surface } from '../config/surfaces'
import type { Water } from '../physics/bikeSim'
import { kagbeniRegion } from '../shared/kagbeni'
import { buildNepal, SNOW_Y, type National, type Nepal } from '../shared/nepal'
import { snowFree, snowLine } from './snow'
import { loadLand } from './valley/land'
import { loadRough, roughOf } from './valley/rough'
import type { Route } from '../shared/network'
import { placeOf, type Place, type Region } from '../shared/region'

export type { Place, Region, Route }
export type Scatter = [number, number, number, number, number]
export interface ChunkInfo { key: string; x: number; z: number; scatter: Record<'rock' | 'shrub' | 'tree' | 'poplar', Scatter[]> }
export type Manifest = Parameters<typeof kagbeniRegion>[0] & { chunkSize: number; chunks: ChunkInfo[] }

export let MAP: Region
export let KAGBENI: Manifest
export let NATIONAL: National
let nepal: Nepal | null = null
let kagbeni: Region | null = null

export async function loadData() {
  const land = Promise.all([loadLand(), loadRough()])
  ;[KAGBENI, NATIONAL] = await Promise.all(['/world/kagbeni/manifest.json', '/world/nepal.json'].map(async (url) => (await fetch(url)).json()))
  await land
}

export const isOpen = (from: string) => /^[dv]:/.test(from)
export const regionKey = (from: string) => (isOpen(from) ? 'nepal' : 'kagbeni')

export function activateRegion(from: string): Region {
  MAP = isOpen(from) ? (nepal ??= buildNepal(NATIONAL)) : (kagbeni ??= kagbeniRegion(KAGBENI))
  snowLine.value = MAP.kind === 'open' ? SNOW_Y : 1e9
  const v = MAP.kind === 'open' ? (MAP as Nepal).valley : undefined
  if (v) snowFree.value.set(v.x - v.halfX, v.z - v.halfZ, v.x + v.halfX, v.z + v.halfZ)
  return MAP
}

export const placeById = (id: string): Place => placeOf(MAP, id) ?? MAP.places[0]

export const nearestRoad = (x: number, z: number) => MAP.net.snap(x, z)

/** Water here, if any: the height of its surface and the way it flows (0, 0 where it lies still). */
export function waterAt(x: number, z: number): Water | null {
  if (MAP.kind === 'open') {
    const s = (MAP as Nepal).shore(x, z)
    return s.d < 1.5 ? s : null
  }
  for (const river of MAP.rivers) for (let i = 0; i < river.points.length - 1; i++) {
    const p = river.points[i], q = river.points[i + 1]
    if (Math.hypot(p[0] - x, p[2] - z) > river.halfWidth) continue
    const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1
    return { y: p[1] - 0.55, fx: (q[0] - p[0]) / l, fz: (q[2] - p[2]) / l }
  }
  return null
}

/** How bumpy the road is here: 0 smooth to 3 very rough. */
export function bumpsAt(x: number, z: number): number {
  const valley = MAP.kind === 'open' ? (MAP as Nepal).valley : undefined
  if (!valley) return 0
  const n = MAP.net.nearest(x, z, 1)
  return n && n.dist <= n.half ? roughOf(MAP.net, valley.x, valley.z).get(n.chain) ?? 0 : 0
}

export function surfaceAt(x: number, z: number): Surface {
  const n = MAP.net.nearest(x, z, 1)
  if (n && n.dist <= n.half) return MAP.kind === 'open' && n.y > SNOW_Y && !MAP.net.chains[n.chain].valley ? 'snow' : n.gravel ? 'gravel' : 'asphalt'
  if (waterAt(x, z)) return 'mud'
  return MAP.kind === 'open' && (MAP as Nepal).paved(x, z) ? 'asphalt' : 'grass'
}

/** The way from a position to a place. */
export function routeTo(x: number, z: number, place: string | { x: number; z: number }): Route {
  if (typeof place === 'string') place = placeById(place)
  const route = MAP.net.route(x, z, MAP.net.nodeAt(place.x, place.z))
  // Towns passed on the way.
  for (const p of [...MAP.places, ...(MAP.sights ?? [])]) {
    let best = Infinity, at = 0
    for (let i = 0; i < route.points.length; i += 3) {
      const d = Math.hypot(route.points[i][0] - p.x, route.points[i][2] - p.z)
      if (d < best) { best = d; at = route.at[i] }
    }
    if (best < 40) route.checkpoints.push({ name: p.name, at })
  }
  route.checkpoints.sort((a, b) => a.at - b.at)
  return route
}

export function findRoute(fromId: string, toId: string): Route {
  const from = placeById(fromId)
  return routeTo(from.x, from.z, toId)
}

/** A left-lane spot (Nepal drives on the left) a given distance along a route, facing forward. */
export function spotOnRoute(route: Route, along: number) {
  let i = route.at.findIndex((s) => s >= along)
  i = Math.max(1, Math.min(route.points.length - 2, i < 0 ? route.points.length - 2 : i))
  const a = route.points[i - 1], b = route.points[i + 1]
  const heading = Math.atan2(b[0] - a[0], -(b[2] - a[2]))
  // Between the two points: they lie up to 10 m apart, and riders line up closer than that.
  const from = route.points[i - 1], to = route.points[i], gap = route.at[i] - route.at[i - 1]
  const t = Math.max(0, Math.min(1, (along - route.at[i - 1]) / (gap || 1)))
  const p = from.map((v, k) => v + (to[k] - v) * t)
  return { x: p[0] - Math.cos(heading) * 1.5, y: p[1] + 1, z: p[2] - Math.sin(heading) * 1.5, heading }
}

/** Back onto the nearest road, facing whichever way the rider was already going. */
export function roadside(x: number, z: number, facing: number, y?: number) {
  const n = MAP.net.snap(x, z, y)
  const chain = MAP.net.chains[n.chain]
  const a = chain.points[n.i], b = chain.points[n.i + 1]
  let heading = Math.atan2(b[0] - a[0], -(b[2] - a[2]))
  if (Math.cos(heading - facing) < 0) heading += Math.PI
  // In the left lane; nearer the middle of a narrow one, clear of its walls.
  const aside = Math.min(1.5, chain.half * 0.4)
  return { x: n.x - Math.cos(heading) * aside, y: n.y + 1, z: n.z - Math.sin(heading) * aside, heading }
}
