// Kathmandu, Lalitpur and Bhaktapur at life size, from OpenStreetMap, set into the open map. The
// rest of Nepal is drawn far smaller, so everything outside the valley is moved outward to make
// room for it. Pure and deterministic, like the rest of the shared map code.
import { Network, type RoadPoint } from './network'

export interface ValleyData {
  lat: number; lon: number
  /** Half the width and depth, metres */
  halfX: number; halfZ: number
  /** Side of one square file of buildings, and which squares have any */
  file: number; files: string[]
  /** x, z in decimetres from the middle, one pair after another */
  nodes: number[]
  /**
   * Each road: half width in decimetres, class (2 and up are major), flags (1 one way, 2 bridge,
   * 4 tunnel), lanes, layer, surface (1 paved, 2 unpaved, 3 brick or stone), then its node numbers
   */
  roads: number[][]
  /** Heights above the floor in decimetres, every `step` metres, row by row, as base64 of 16-bit numbers */
  ground: { step: number; cols: number; rows: number; data: string }
}

export interface Valley {
  x: number
  /** Height of the valley floor */
  y: number
  z: number; halfX: number; halfZ: number; file: number; files: string[]
  /** Height of the ground, real shape at life size */
  ground(x: number, z: number): number
}

export function groundOf(data: ValleyData['ground'], x0: number, z0: number, floor: number) {
  const bytes = atob(data.data)
  const heights = new Int16Array(data.cols * data.rows)
  for (let i = 0; i < heights.length; i++) heights[i] = bytes.charCodeAt(i * 2) | (bytes.charCodeAt(i * 2 + 1) << 8)
  return (x: number, z: number) => {
    const u = Math.max(0, Math.min(data.cols - 1.001, (x - x0) / data.step)), v = Math.max(0, Math.min(data.rows - 1.001, (z - z0) / data.step))
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * data.cols + i
    return floor + ((heights[k] * (1 - a) + heights[k + 1] * a) * (1 - b) + (heights[k + data.cols] * (1 - a) + heights[k + data.cols + 1] * a) * b) / 10
  }
}

/** Land left flat and empty round the valley before the hills of the shrunk map begin */
export const MARGIN = 250

export const inValley = (v: Valley, x: number, z: number, margin = 0) => Math.abs(x - v.x) < v.halfX + margin && Math.abs(z - v.z) < v.halfZ + margin

/** Where a place of the shrunk map stands once the valley has pushed it outward. */
export function pushOut(v: Valley, x: number, z: number): [number, number] {
  const dx = x - v.x, dz = z - v.z
  if (!dx && !dz) return [x, z]
  const t = Math.min((v.halfX + MARGIN) / Math.abs(dx), (v.halfZ + MARGIN) / Math.abs(dz))
  return [x + dx * t, z + dz * t]
}

/** Add the valley's streets to the network. Returns the new chain numbers. */
export function addValleyRoads(net: Network, data: ValleyData, valley: Valley): number[] {
  const at = (n: number): [number, number] => [valley.x + data.nodes[n * 2] / 10, valley.z + data.nodes[n * 2 + 1] / 10]
  const HEAD = 6
  // Junctions are road ends and points shared by two roads.
  const uses = new Uint8Array(data.nodes.length / 2)
  for (const road of data.roads) for (let i = HEAD; i < road.length; i++) uses[road[i]] = Math.min(9, uses[road[i]] + (i === HEAD || i === road.length - 1 ? 2 : 1))
  const ids = new Map<number, number>()
  const node = (n: number) => {
    let id = ids.get(n)
    if (id === undefined) ids.set(n, (id = net.addNode(at(n)[0], valley.ground(...at(n)), at(n)[1])))
    return id
  }
  const point = (x: number, z: number): RoadPoint => [x, valley.ground(x, z), z, 0]
  const made: number[] = []
  for (const road of data.roads) {
    const [width, cls, flags, lanes, layer, surface] = road
    const half = width / 10
    let run: RoadPoint[] = [], from = road[HEAD]
    for (let i = HEAD; i < road.length; i++) {
      const n = road[i], [x, z] = at(n)
      if (i > HEAD) {
        // A point every few metres, for steering, the map and following the ground.
        const [ax, az] = at(road[i - 1])
        const steps = Math.max(1, Math.ceil(Math.hypot(x - ax, z - az) / 10))
        for (let k = 1; k <= steps; k++) run.push(point(ax + ((x - ax) * k) / steps, az + ((z - az) * k) / steps))
      } else run.push(point(x, z))
      if (i > HEAD && uses[n] > 1) {
        const id = net.addChain(node(from), node(n), run, half, cls >= 2 || half >= 2.5 ? 'street' : 'lane')
        Object.assign(net.chains[id], { valley: true, cls, oneway: !!(flags & 1), over: !!(flags & 2), under: !!(flags & 4), lanes, layer, surface })
        made.push(id)
        run = [point(x, z)]
        from = n
      }
    }
  }
  return made
}
