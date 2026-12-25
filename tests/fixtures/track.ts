import type { Surface } from '../../src/config/surfaces'

export const ROAD_HALF = 3.6
export const WORLD_HALF = 220
const CELL = 2

/** Loop of [x, height, z] control points: straight, sweepers, a climb, hairpins, gravel and mud. */
const CONTROL: [number, number, number][] = [
  [0, 0, 120], [0, 0, 20], [0, 0, -80], [25, 0, -135], [85, 1, -150], [140, 4, -115],
  [150, 8, -60], [115, 11, -35], [65, 13, -45], [50, 14, -10], [80, 15, 15], [140, 14, 25],
  [155, 10, 75], [120, 6, 110], [95, 4, 80], [60, 3, 90], [65, 2, 145], [30, 0, 165],
]

export interface RoadPoint { x: number; y: number; z: number; surface: Surface }

function catmull(a: number, b: number, c: number, d: number, t: number) {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
}

function sampleRoad(): RoadPoint[] {
  const out: RoadPoint[] = []
  const n = CONTROL.length
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((o) => CONTROL[(i + o + n) % n])
    const steps = Math.ceil(Math.hypot(p2[0] - p1[0], p2[2] - p1[2]) / 1.5)
    for (let s = 0; s < steps; s++) {
      const [x, y, z] = [0, 1, 2].map((k) => catmull(p0[k], p1[k], p2[k], p3[k], s / steps))
      // Gravel over the top of the climb, mud on the way back down.
      const surface: Surface = i >= 7 && i <= 9 ? 'gravel' : i === 13 || i === 14 ? 'mud' : 'asphalt'
      out.push({ x, y: Math.max(0, y), z, surface })
    }
  }
  return out
}

export const ROAD = sampleRoad()

export function nearestRoad(x: number, z: number): { dist: number; point: RoadPoint } {
  let best = Infinity
  let point = ROAD[0]
  let height = 0
  for (let i = 0; i < ROAD.length; i++) {
    const a = ROAD[i]
    const b = ROAD[(i + 1) % ROAD.length]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)))
    const d = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2
    if (d < best) {
      best = d
      point = a
      height = a.y + (b.y - a.y) * t
    }
  }
  return { dist: Math.sqrt(best), point: { ...point, y: height } }
}

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

function groundHeight(x: number, z: number): { height: number; onRoad: boolean } {
  const { dist, point } = nearestRoad(x, z)
  const hills = Math.max(0, Math.sin(x * 0.031) * Math.cos(z * 0.027) * 7 + Math.sin((x + z) * 0.012) * 4)
  const blend = smooth((dist - ROAD_HALF - 4) / 30)
  return { height: point.y + (hills - point.y) * blend, onRoad: dist < ROAD_HALF + CELL }
}

export interface Terrain {
  vertices: Float32Array
  indices: Uint32Array
  /** True where the vertex lies under the road ribbon */
  underRoad: boolean[]
  heightAt(x: number, z: number): number
}

function buildTerrain(): Terrain {
  const side = (WORLD_HALF * 2) / CELL + 1
  const vertices = new Float32Array(side * side * 3)
  const underRoad: boolean[] = new Array(side * side)
  for (let iz = 0; iz < side; iz++) {
    for (let ix = 0; ix < side; ix++) {
      const x = -WORLD_HALF + ix * CELL
      const z = -WORLD_HALF + iz * CELL
      const g = groundHeight(x, z)
      const i = iz * side + ix
      vertices.set([x, g.height, z], i * 3)
      underRoad[i] = g.onRoad
    }
  }
  const indices = new Uint32Array((side - 1) * (side - 1) * 6)
  let k = 0
  for (let iz = 0; iz < side - 1; iz++) {
    for (let ix = 0; ix < side - 1; ix++) {
      const a = iz * side + ix
      indices.set([a, a + side, a + 1, a + 1, a + side, a + side + 1], k)
      k += 6
    }
  }
  return { vertices, indices, underRoad, heightAt: (x, z) => groundHeight(x, z).height }
}

export const TERRAIN = buildTerrain()

export function surfaceAt(x: number, z: number): Surface {
  const { dist, point } = nearestRoad(x, z)
  return dist <= ROAD_HALF ? point.surface : 'grass'
}

/** The nearest spot in the left lane (Nepal drives on the left), facing along the road. */
export function roadside(x: number, z: number) {
  let i = 0
  for (let j = 1; j < ROAD.length; j++) {
    if (Math.hypot(ROAD[j].x - x, ROAD[j].z - z) < Math.hypot(ROAD[i].x - x, ROAD[i].z - z)) i = j
  }
  const a = ROAD[i]
  const b = ROAD[(i + 1) % ROAD.length]
  const heading = Math.atan2(b.x - a.x, -(b.z - a.z))
  return { x: a.x - Math.cos(heading) * 1.8, y: a.y + 1, z: a.z - Math.sin(heading) * 1.8, heading }
}

export const SPAWN = roadside(0, 80)
