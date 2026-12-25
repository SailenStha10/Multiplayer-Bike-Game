// Heightfield and scatter for generated journeys, created chunk by chunk around the rider.
import { BufferAttribute, BufferGeometry } from 'three'
import type { Region } from '../shared/region'
import type { Scatter } from './map'

export const CHUNK = 128
const CELL = 4
const smooth = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c) }
const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = smooth(x - ix), fz = smooth(z - iz)
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1)
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz
}
/** Height of the hills either side, per landscape type. */
const RELIEF = [1.5, 30, 46, 60, 42]
const TINT: [number, number, number][] = [[0.72, 1.02, 0.55], [0.68, 0.98, 0.52], [0.7, 0.9, 0.56], [0.92, 0.94, 0.8], [1.18, 1.0, 0.8]]

export function terrainField(region: Region) {
  const road = region.roads[0].points
  const zone = region.zone!
  const grid = new Map<string, number[]>()
  road.forEach((p, i) => {
    const k = `${Math.floor(p[0] / 64)},${Math.floor(p[2] / 64)}`
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k)!.push(i)
  })

  function nearest(x: number, z: number) {
    const gx = Math.floor(x / 64), gz = Math.floor(z / 64)
    let best = -1, d2 = Infinity
    for (let ring = 1; ring <= 5 && (best < 0 || ring <= 2); ring++) {
      for (let i = gx - ring; i <= gx + ring; i++) for (let j = gz - ring; j <= gz + ring; j++) {
        for (const n of grid.get(`${i},${j}`) ?? []) {
          const d = (road[n][0] - x) ** 2 + (road[n][2] - z) ** 2
          if (d < d2) { d2 = d; best = n }
        }
      }
    }
    return { i: Math.max(0, best), d: best < 0 ? 400 : Math.sqrt(d2) }
  }

  // Level plots under every building, wider where there is a forecourt.
  const plots = new Map<string, typeof region.stops>()
  for (const s of region.stops) {
    const gx = Math.floor(s.x / 64), gz = Math.floor(s.z / 64)
    for (let i = gx - 1; i <= gx + 1; i++) for (let j = gz - 1; j <= gz + 1; j++) {
      if (!plots.has(`${i},${j}`)) plots.set(`${i},${j}`, [])
      plots.get(`${i},${j}`)!.push(s)
    }
  }

  function height(x: number, z: number) {
    const { i, d } = nearest(x, z)
    const p = road[i]
    const a = road[Math.max(0, i - 1)], b = road[Math.min(road.length - 1, i + 1)]
    const rightSide = (x - p[0]) * -(b[2] - a[2]) + (z - p[2]) * (b[0] - a[0]) > 0
    const relief = RELIEF[zone[i]]
    const rise = smooth((d - 14) / 90)
    const shape = 0.45 + noise(x / 70, z / 70) * 0.8 + noise(x / 23, z / 23) * 0.25
    // Hills climb on one side of the road and fall away toward a valley on the other.
    let h = p[1] - 0.4 + rise * relief * shape * (rightSide ? 1 : -0.55) + (noise(x / 9, z / 9) - 0.5) * 1.6 * smooth((d - 7) / 14)
    for (const s of plots.get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) ?? []) {
      const gap = Math.hypot(x - s.x, z - s.z)
      const flat = s.kind === 'house' ? 5 : 9, fade = s.kind === 'house' ? 9 : 13
      if (gap < flat + fade) h += (s.y - 0.5 - h) * (1 - smooth((gap - flat) / fade))
    }
    if (d < 7) h = Math.min(h, p[1] - 0.4)
    return { h, d, i }
  }
  return { height, nearest }
}

export type Field = ReturnType<typeof terrainField>

export function journeyChunk(field: Field, region: Region, cx: number, cz: number) {
  const n = CHUNK / CELL + 1
  const position = new Float32Array(n * n * 3), normal = new Float32Array(n * n * 3), color = new Float32Array(n * n * 3), tint = new Float32Array(n * n * 3)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = cx * CHUNK + i * CELL, z = cz * CHUNK + j * CELL
    const here = field.height(x, z)
    const dx = field.height(x + 2, z).h - field.height(x - 2, z).h, dz = field.height(x, z + 2).h - field.height(x, z - 2).h
    const l = Math.hypot(dx, 4, dz)
    const k = (j * n + i) * 3
    const zone = region.zone![here.i]
    position.set([x, here.h, z], k)
    normal.set([-dx / l, 4 / l, -dz / l], k)
    const farm = zone < 3 && noise(x / 45 + 9, z / 45) > 0.62 && here.d > 12 && here.d < 90 ? 1 : 0
    color.set([farm, smooth((1 - 4 / l - 0.16) / 0.2), 0], k)
    tint.set(TINT[zone], k)
  }
  const index: number[] = []
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i
    index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('normal', new BufferAttribute(normal, 3))
  geometry.setAttribute('color', new BufferAttribute(color, 3))
  geometry.setAttribute('tint', new BufferAttribute(tint, 3))
  geometry.setIndex(index)
  geometry.computeBoundingSphere()

  const scatter: Record<'rock' | 'shrub' | 'tree' | 'poplar', Scatter[]> = { rock: [], shrub: [], tree: [], poplar: [] }
  for (let j = 0; j < CHUNK; j += 7) for (let i = 0; i < CHUNK; i += 7) {
    const x = cx * CHUNK + i + hash(cx * CHUNK + i, cz * CHUNK + j) * 6, z = cz * CHUNK + j + hash(cz * CHUNK + j, cx * CHUNK + i) * 6
    const here = field.height(x, z)
    if (here.d < 7 || here.d > 180) continue
    if (region.stops.some((s) => Math.hypot(s.x - x, s.z - z) < (s.kind === 'house' ? 6 : 11))) continue
    const zone = region.zone![here.i], r = hash(x, z), patch = noise(x / 55, z / 55)
    const item: Scatter = [x, here.h, z, 0.7 + hash(z, x) * 0.9, r * 6.28]
    const trees = [0.16, 0.55, 0.45, 0.2, 0.02][zone] * (patch > 0.45 ? 1 : 0.15)
    if (r < trees) scatter[zone === 3 || (zone === 0 && r < trees / 3) ? 'poplar' : 'tree'].push(item)
    else if (r > 0.86) scatter[zone >= 3 && r > 0.93 ? 'rock' : 'shrub'].push(item)
  }
  return { geometry, scatter }
}
