// Kathmandu, Lalitpur and Bhaktapur at life size, from OpenStreetMap, set into the open map. The
// rest of Nepal is drawn far smaller, so everything outside the valley is moved outward to make
// room for it. Pure and deterministic, like the rest of the shared map code.
import { Network, type RoadPoint } from './network'
import { layLifts, type Lifts } from './lifts'
import { gradeRoads } from './works'
import { outside, PADS, padsNear } from './pads'

export interface ValleyData {
  lat: number; lon: number
  /** Half the width and depth, metres */
  halfX: number; halfZ: number
  /** Real petrol pumps: x, z from the middle, name (scripts/make-pumps.mjs) */
  pumps?: [number, number, string][]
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
  /** Rivers, the biggest first, each running downstream: half width, then x, z after x, z, all in decimetres (scripts/extract-land.py) */
  water?: number[][]
}

export interface Valley {
  x: number
  /** Height of the valley floor */
  y: number
  z: number; halfX: number; halfZ: number; file: number; files: string[]
  /** Height of the ground, real shape at life size */
  ground(x: number, z: number): number
  /** Bagmati Bridge, and the dipped road and arches at Bijulibazar (lifts.ts) */
  lifts?: Lifts
}

/** Ground levelled by people, easing out to the land over `blend` metres. */
function levelled(x: number, z: number, y: number) {
  const near = padsNear(x, z)
  // Inside one, its neighbours have no say.
  for (const n of near) if (outside(PADS[n].ring, x, z) <= 0) return PADS[n].level
  for (const n of near) {
    const { ring, level, blend } = PADS[n], w = Math.max(0, Math.min(1, 1 - outside(ring, x, z) / blend))
    y += (level - y) * w * w * (3 - 2 * w)
  }
  return y
}

export function groundOf(data: ValleyData['ground'], x0: number, z0: number, floor: number, /** Half the valley's width and depth */ midX = 0, midZ = 0) {
  const bytes = atob(data.data)
  const heights = new Int16Array(data.cols * data.rows)
  for (let i = 0; i < heights.length; i++) heights[i] = bytes.charCodeAt(i * 2) | (bytes.charCodeAt(i * 2 + 1) << 8)
  return (x: number, z: number) => {
    const u = Math.max(0, Math.min(data.cols - 1.001, (x - x0) / data.step)), v = Math.max(0, Math.min(data.rows - 1.001, (z - z0) / data.step))
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * data.cols + i
    return floor + levelled(x - x0 - midX, z - z0 - midZ, ((heights[k] * (1 - a) + heights[k + 1] * a) * (1 - b) + (heights[k + data.cols] * (1 - a) + heights[k + data.cols + 1] * a) * b) / 10)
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
/**
 * A mapped line with its corners rounded. The map gives a bend as a few straight pieces; a road is a
 * curve. Junctions stay where they are, and no curve cuts a corner by more than `slack` metres.
 */
export function rounded(p: [number, number][], slack: number): [number, number][] {
  const out: [number, number][] = [p[0]]
  for (let i = 1; i < p.length - 1; i++) {
    const [a, q, b] = [p[i - 1], p[i], p[i + 1]]
    const la = Math.hypot(a[0] - q[0], a[1] - q[1]), lb = Math.hypot(b[0] - q[0], b[1] - q[1])
    if (la < 0.05 || lb < 0.05) continue
    const ux = (a[0] - q[0]) / la, uz = (a[1] - q[1]) / la, vx = (b[0] - q[0]) / lb, vz = (b[1] - q[1]) / lb
    const turn = Math.PI - Math.acos(Math.max(-1, Math.min(1, ux * vx + uz * vz)))
    if (turn < 0.1) { out.push(q); continue }
    // The middle of the curve lies this far from the corner for each metre it starts before it.
    const cut = Math.hypot(ux + vx, uz + vz) / 4
    const t = Math.min(la * 0.48, lb * 0.48, slack / Math.max(cut, 1e-3), 30), n = Math.max(2, Math.min(9, Math.ceil(turn / 0.22)))
    if (t < 0.4) { out.push(q); continue }
    for (let k = 0; k <= n; k++) {
      const f = k / n, g = 1 - f
      out.push([q[0] + ux * t * g * g + vx * t * f * f, q[1] + uz * t * g * g + vz * t * f * f])
    }
  }
  out.push(p[p.length - 1])
  return out
}

/** Where one road runs on as another, with a new name or width, the bend between them is rounded too. */
function ease(net: Network, made: number[], valley: Valley) {
  const seen = new Set<number>()
  for (const id of made) for (const node of [net.chains[id].a, net.chains[id].b]) {
    const n = net.nodes[node]
    if (seen.has(node) || n.links.length !== 2 || n.links[0] === n.links[1]) continue
    seen.add(node)
    const two = n.links.map((l) => net.chains[l])
    if (two.some((c) => !c.valley || c.over || c.under || c.layer)) continue
    const lists = two.map((c) => (c.a === node ? c.points : c.points.slice().reverse()))
    const near = lists.map((p) => p[1]), half = Math.min(two[0].half, two[1].half)
    const line = rounded([[near[0][0], near[0][2]], [n.x, n.z], [near[1][0], near[1][2]]], Math.max(1, Math.min(2.4, half * 0.5)))
    if (line.length < 4) continue
    // The junction moves on to the middle of the curve; each road takes its own half.
    const middle = line.length >> 1
    n.x = line[middle][0]
    n.z = line[middle][1]
    n.y = valley.ground(n.x, n.z)
    two.forEach((c, i) => {
      const part = i ? line.slice(middle, -1) : line.slice(1, middle + 1).reverse()
      const points = [...part.map(([x, z]): RoadPoint => [x, valley.ground(x, z), z, 0]), ...lists[i].slice(1)]
      c.points = c.a === node ? points : points.reverse()
      c.length = c.points.reduce((s, p, k) => (k ? s + Math.hypot(p[0] - c.points[k - 1][0], p[2] - c.points[k - 1][2]) : 0), 0)
    })
  }
}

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
    // Bridges and tunnels keep the line their own shapes were made for.
    const slack = layer || flags & 6 ? 0 : Math.max(1, Math.min(2.4, half * 0.5))
    let line: [number, number][] = [], from = road[HEAD]
    for (let i = HEAD; i < road.length; i++) {
      const n = road[i], [x, z] = at(n)
      line.push([x, z])
      if (i > HEAD && uses[n] > 1) {
        const run: RoadPoint[] = [point(...line[0])], soft = slack ? rounded(line, slack) : line
        for (let j = 1; j < soft.length; j++) {
          // A point every few metres, for steering, the map and following the ground.
          const [ax, az] = soft[j - 1], [bx, bz] = soft[j], steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 10))
          for (let k = 1; k <= steps; k++) run.push(point(ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps))
        }
        const id = net.addChain(node(from), node(n), run, half, cls >= 2 || half >= 2.5 ? 'street' : 'lane')
        Object.assign(net.chains[id], { valley: true, cls, oneway: !!(flags & 1), over: !!(flags & 2), under: !!(flags & 4), lanes, layer, surface })
        made.push(id)
        line = [[x, z]]
        from = n
      }
    }
  }
  ease(net, made, valley)
  part(net, made)
  gradeRoads(net, made, valley)
  valley.lifts = layLifts(net, made, valley)
  return made
}

/**
 * The two sides of a divided road are mapped as two one-way lines, often closer than the widths we
 * give them, so their tarmac and lines ran across each other. Each is narrowed to meet the other.
 */
function part(net: Network, made: number[]) {
  const CELL = 32
  const cells = new Map<string, { chain: number; a: RoadPoint; b: RoadPoint }[]>()
  const one = made.filter((id) => net.chains[id].oneway && !net.chains[id].over && !net.chains[id].under)
  for (const chain of one) {
    const p = net.chains[chain].points
    for (let i = 1; i < p.length; i++) {
      const key = `${Math.floor((p[i - 1][0] + p[i][0]) / 2 / CELL)},${Math.floor((p[i - 1][2] + p[i][2]) / 2 / CELL)}`
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key)!.push({ chain, a: p[i - 1], b: p[i] })
    }
  }
  const narrowed: [number, number][] = []
  for (const id of one) {
    const c = net.chains[id], gaps: number[] = []
    let pieces = 0
    for (let i = 1; i < c.points.length; i++) {
      const p = c.points[i - 1], q = c.points[i], x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2, dx = q[0] - p[0], dz = q[2] - p[2]
      pieces++
      let gap = Infinity
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of cells.get(`${Math.floor(x / CELL) + a},${Math.floor(z / CELL) + b}`) ?? []) {
        if (o.chain === id) continue
        const ex = o.b[0] - o.a[0], ez = o.b[2] - o.a[2]
        if (Math.abs(dx * ex + dz * ez) < 0.9 * Math.hypot(dx, dz) * Math.hypot(ex, ez)) continue
        const t = ((x - o.a[0]) * ex + (z - o.a[2]) * ez) / (ex * ex + ez * ez || 1)
        // Alongside, not the next length of the same road.
        if (t < 0 || t > 1) continue
        const d = Math.hypot(x - o.a[0] - ex * t, z - o.a[2] - ez * t)
        if (d > 1 && d < c.half + net.chains[o.chain].half) gap = Math.min(gap, d)
      }
      if (gap < Infinity) gaps.push(gap)
    }
    if (gaps.length * 2 < pieces) continue
    gaps.sort((a, b) => a - b)
    narrowed.push([id, Math.max(2.4, Math.min(c.half, gaps[gaps.length >> 1] / 2))])
  }
  // Only now, so that each is measured against the others as mapped.
  for (const [id, half] of narrowed) net.chains[id].half = half
}
