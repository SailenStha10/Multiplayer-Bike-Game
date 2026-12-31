// A road network: junction nodes joined by chains of points. Used for surfaces, routing and directions.
import type { Lift } from './lifts'

/** x, height, z, surface (0 tarmac, 1 gravel) */
export type RoadPoint = [number, number, number, number]
export interface Chain { a: number; b: number; points: RoadPoint[]; half: number; kind: 'highway' | 'street' | 'lane'; length: number
  /** Carried above the ground on pillars */
  raised?: boolean
  /** Points between these two indices run through a tunnel */
  tunnel?: [number, number]
  /** A real street of the Kathmandu valley, drawn by src/world/valley */
  valley?: boolean
  /** Valley roads only, as OpenStreetMap has them: class 2 and up are major */
  cls?: number
  oneway?: boolean
  over?: boolean
  under?: boolean
  lanes?: number
  layer?: number
  surface?: number
  /** One of the two roads that leave the ground (works.ts): its points carry their own heights */
  grade?: 'kalanki' | 'gwarko' | Lift['name']
}
export interface Node { x: number; y: number; z: number; links: number[] }
export interface Nearest { chain: number; i: number; dist: number; x: number; y: number; z: number; gravel: boolean; half: number }

export interface Turn { at: number; type: 'left' | 'right' | 'straight' | 'arrive' | 'back' }
export interface Route {
  points: [number, number, number][]
  /** Distance along the route at each point */
  at: number[]
  turns: Turn[]
  checkpoints: { name: string; at: number }[]
  length: number
}

const CELL = 32
const key = (i: number, j: number) => (i + 4096) * 8192 + (j + 4096)
const STRIDE = 100000

const lengthOf = (points: RoadPoint[]) => points.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - points[i - 1][0], p[2] - points[i - 1][2]) : 0), 0)

export class Network {
  nodes: Node[] = []
  chains: Chain[] = []
  private hash = new Map<number, number[]>()
  private fields = new Map<number, { cost: Float64Array; via: Int32Array }>()

  addNode(x: number, y: number, z: number): number {
    return this.nodes.push({ x, y, z, links: [] }) - 1
  }

  addChain(a: number, b: number, points: RoadPoint[], half: number, kind: Chain['kind']): number {
    const length = lengthOf(points)
    const id = this.chains.push({ a, b, points, half, kind, length }) - 1
    this.nodes[a].links.push(id)
    this.nodes[b].links.push(id)
    return id
  }

  /** Cut a chain at one of its points, adding a junction there. Returns the node and the new far half. */
  split(id: number, i: number): { node: number; rest: number } {
    const chain = this.chains[id]
    const p = chain.points[i], end = chain.b
    const node = this.addNode(p[0], p[1], p[2])
    const far = chain.points.slice(i).map((q) => [...q] as RoadPoint)
    this.nodes[end].links.splice(this.nodes[end].links.indexOf(id), 1)
    chain.points = chain.points.slice(0, i + 1)
    chain.b = node
    chain.length = lengthOf(chain.points)
    this.nodes[node].links.push(id)
    return { node, rest: this.addChain(node, end, far, chain.half, chain.kind) }
  }

  /** Call once all chains and their heights are final. */
  index() {
    this.hash.clear()
    this.chains.forEach((chain, c) => {
      for (let i = 0; i < chain.points.length - 1; i++) {
        const p = chain.points[i], q = chain.points[i + 1]
        const k = key(Math.floor((p[0] + q[0]) / 2 / CELL), Math.floor((p[2] + q[2]) / 2 / CELL))
        const list = this.hash.get(k)
        if (list) list.push(c * STRIDE + i)
        else this.hash.set(k, [c * STRIDE + i])
      }
    })
  }

  /** Closest point on any road within `rings` cells of 32 m; null if there is none that near. */
  nearest(x: number, z: number, rings = 1, groundOnly = false, /** Of two roads one above the other, the one at this height */ y?: number): Nearest | null {
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL)
    let best = Infinity, at = -1, bt = 0
    for (let r = 0; r <= rings; r++) {
      for (let i = gx - r; i <= gx + r; i++) for (let j = gz - r; j <= gz + r; j++) {
        if (r && Math.max(Math.abs(i - gx), Math.abs(j - gz)) !== r) continue
        for (const ref of this.hash.get(key(i, j)) ?? []) {
          const chain = this.chains[Math.floor(ref / STRIDE)], n = ref % STRIDE
          if (groundOnly && chain.raised) continue
          const points = chain.points
          const a = points[n], b = points[n + 1]
          const dx = b[0] - a[0], dz = b[2] - a[2]
          const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)))
          const up = y === undefined ? 0 : a[1] + (b[1] - a[1]) * t - y
          const d = (x - a[0] - dx * t) ** 2 + (z - a[2] - dz * t) ** 2 + (Math.abs(up) > 2.5 ? up * up * 9 : 0)
          if (d < best) { best = d; at = ref; bt = t }
        }
      }
      // Anything in a further ring is at least r cells away.
      if (at >= 0 && Math.sqrt(best) <= r * CELL) break
    }
    if (at < 0) return null
    const c = Math.floor(at / STRIDE), i = at % STRIDE
    const chain = this.chains[c], a = chain.points[i], b = chain.points[i + 1]
    return {
      chain: c, i, dist: Math.sqrt(best), half: chain.half, gravel: !!a[3],
      x: a[0] + (b[0] - a[0]) * bt, y: a[1] + (b[1] - a[1]) * bt, z: a[2] + (b[2] - a[2]) * bt,
    }
  }

  /** The lowest road surface within `margin` metres of a road's edge here: the ground must stay under all of them. */
  lowest(x: number, z: number, margin: number): number {
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL)
    let low = Infinity
    for (let i = gx - 1; i <= gx + 1; i++) for (let j = gz - 1; j <= gz + 1; j++) for (const ref of this.hash.get(key(i, j)) ?? []) {
      const chain = this.chains[Math.floor(ref / STRIDE)], n = ref % STRIDE
      if (chain.raised) continue
      const a = chain.points[n], b = chain.points[n + 1], dx = b[0] - a[0], dz = b[2] - a[2]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) < chain.half + margin) low = Math.min(low, a[1] + (b[1] - a[1]) * t)
    }
    return low
  }

  /** Does any road but one, or but those named, lie over this spot, or within `margin` of its edge? */
  covered(x: number, z: number, but: number | ((chain: number) => boolean) = -1, margin = 0): boolean {
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL)
    for (let i = gx - 1; i <= gx + 1; i++) for (let j = gz - 1; j <= gz + 1; j++) for (const ref of this.hash.get(key(i, j)) ?? []) {
      const c = Math.floor(ref / STRIDE)
      if (c === but || (typeof but === 'function' && but(c))) continue
      const chain = this.chains[c], n = ref % STRIDE, a = chain.points[n], b = chain.points[n + 1], dx = b[0] - a[0], dz = b[2] - a[2]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) < chain.half + margin) return true
    }
    return false
  }

  /** Like nearest, but searches the whole network if nothing is close. */
  snap(x: number, z: number, y?: number): Nearest {
    const near = this.nearest(x, z, 8, false, y)
    if (near) return near
    let best = 0, d = Infinity
    this.nodes.forEach((n, i) => { const e = (n.x - x) ** 2 + (n.z - z) ** 2; if (n.links.length && e < d) { d = e; best = i } })
    const n = this.nodes[best]
    return this.nearest(n.x, n.z, 1)!
  }

  nodeAt(x: number, z: number): number {
    const n = this.snap(x, z)
    const chain = this.chains[n.chain]
    const d = (i: number) => (this.nodes[i].x - x) ** 2 + (this.nodes[i].z - z) ** 2
    return d(chain.a) < d(chain.b) ? chain.a : chain.b
  }

  /** Distance from every node to `target`, and the chain to leave each node by. */
  private field(target: number) {
    let field = this.fields.get(target)
    if (field) return field
    const cost = new Float64Array(this.nodes.length).fill(Infinity)
    const via = new Int32Array(this.nodes.length).fill(-1)
    cost[target] = 0
    const heap: [number, number][] = [[0, target]]
    const push = (item: [number, number]) => {
      heap.push(item)
      let i = heap.length - 1
      while (i && heap[(i - 1) >> 1][0] > item[0]) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1 }
      heap[i] = item
    }
    const pop = () => {
      const top = heap[0], last = heap.pop()!
      if (heap.length) {
        let i = 0
        for (;;) {
          let child = 2 * i + 1
          if (child >= heap.length) break
          if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++
          if (heap[child][0] >= last[0]) break
          heap[i] = heap[child]
          i = child
        }
        heap[i] = last
      }
      return top
    }
    while (heap.length) {
      const [c, u] = pop()
      if (c > cost[u]) continue
      for (const id of this.nodes[u].links) {
        const chain = this.chains[id]
        const v = chain.a === u ? chain.b : chain.a
        if (c + chain.length < cost[v]) { cost[v] = c + chain.length; via[v] = id; push([cost[v], v]) }
      }
    }
    if (this.fields.size > 16) this.fields.clear()
    field = { cost, via }
    this.fields.set(target, field)
    return field
  }

  /** Shortest way along the roads from a position to a destination node. */
  route(x: number, z: number, target: number): Route {
    const start = this.snap(x, z)
    const { cost, via } = this.field(target)
    const first = this.chains[start.chain]
    const along = (chain: Chain, from: number, to: number) => {
      let d = 0
      for (let i = from; i < to; i++) d += Math.hypot(chain.points[i + 1][0] - chain.points[i][0], chain.points[i + 1][2] - chain.points[i][2])
      return d
    }
    const toA = along(first, 0, start.i) + cost[first.a], toB = along(first, start.i, first.points.length - 1) + cost[first.b]
    const points: [number, number, number][] = [[start.x, start.y, start.z]]
    const junctions: number[] = []
    const add = (p: RoadPoint) => points.push([p[0], p[1], p[2]])
    let node: number
    if (toA <= toB) {
      for (let i = start.i; i >= 0; i--) add(first.points[i])
      node = first.a
    } else {
      for (let i = start.i + 1; i < first.points.length; i++) add(first.points[i])
      node = first.b
    }
    while (node !== target && via[node] >= 0) {
      if (this.nodes[node].links.length > 2) junctions.push(points.length - 1)
      const chain = this.chains[via[node]]
      const forward = chain.a === node
      for (let k = 1; k < chain.points.length; k++) add(chain.points[forward ? k : chain.points.length - 1 - k])
      node = forward ? chain.b : chain.a
    }
    const at = [0]
    for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]))
    const length = at[at.length - 1]
    const turns = junctions.map((i) => turnAt(points, at, i))
    turns.push({ at: length, type: 'arrive' })
    return { points, at, turns, checkpoints: [], length }
  }
}

const heading = (a: number[], b: number[]) => Math.atan2(b[0] - a[0], -(b[2] - a[2]))

function turnAt(points: [number, number, number][], at: number[], i: number): Turn {
  let before = i, after = i
  while (before > 0 && at[i] - at[before] < 18) before--
  while (after < points.length - 1 && at[after] - at[i] < 18) after++
  let d = heading(points[i], points[after]) - heading(points[before], points[i])
  d = Math.atan2(Math.sin(d), Math.cos(d))
  return { at: at[i], type: Math.abs(d) > 2.6 ? 'back' : d > 0.55 ? 'right' : d < -0.55 ? 'left' : 'straight' }
}
