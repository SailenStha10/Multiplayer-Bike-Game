// What stands on and beside the roads: lights, police posts, signs, breakers, potholes, road works
// and strays. All of it follows from the map alone, so every rider finds the same things.
import { noise, type Nepal } from './nepal'

export type ItemKind = 'light' | 'police' | 'direction' | 'limit' | 'breaker' | 'pothole' | 'works' | 'warning' | 'cow' | 'dog'
export interface Item {
  id: number
  kind: ItemKind
  x: number; y: number; z: number
  /** Heading of the traffic it applies to (0 faces -z) */
  heading: number
  /** Half width of the road */
  half: number
  /** Speed limit on a sign */
  value: number
  /** Town named on a direction board */
  text: string
  /** Lights: which junction, and which pair of arms */
  junction: number
  axis: 0 | 1
}

export const TOWN_LIMIT = 50
export const OPEN_LIMIT = 80
export const limitAt = (world: Nepal, x: number, z: number) => (world.paved(x, z) ? TOWN_LIMIT : OPEN_LIMIT)

export const LIGHT_CYCLE = 24
export type Colour = 'green' | 'yellow' | 'red'
/** The two pairs of arms take turns. `seconds` is shared by everyone. */
export function lightColour(junction: number, axis: 0 | 1, seconds: number): Colour {
  const t = (((seconds + junction * 5 + axis * (LIGHT_CYCLE / 2)) % LIGHT_CYCLE) + LIGHT_CYCLE) % LIGHT_CYCLE
  return t < 9 ? 'green' : t < 12 ? 'yellow' : 'red'
}

const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }

export function buildStreet(world: Nepal): Item[] {
  const items: Item[] = []
  const add = (kind: ItemKind, x: number, y: number, z: number, heading: number, half: number, more: Partial<Item> = {}) =>
    items.push({ id: items.length, kind, x, y, z, heading, half, value: 0, text: '', junction: 0, axis: 0, ...more })
  const { chains, nodes } = world.net
  /** A spot `off` metres right of point i, and the heading there. */
  const at = (points: number[][], i: number, off = 0) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
    const heading = Math.atan2(b[0] - a[0], -(b[2] - a[2]))
    return { x: points[i][0] + Math.cos(heading) * off, y: points[i][1], z: points[i][2] + Math.sin(heading) * off, heading }
  }

  // Lights where town streets cross, a few to a town.
  const lit = new Map<string, number>()
  nodes.forEach((node, n) => {
    if (node.links.length < 4 || !world.paved(node.x, node.z)) return
    if (!['city', 'lake', 'terai'].includes(world.styleAt(node.x, node.z) ?? '')) return
    const town = `${Math.round(node.x / 600)},${Math.round(node.z / 600)}`
    if ((lit.get(town) ?? 0) >= 3 || hash(node.x, node.z) < 0.4) return
    lit.set(town, (lit.get(town) ?? 0) + 1)
    for (const l of node.links) {
      const chain = chains[l]
      const points = chain.a === n ? [...chain.points].reverse() : chain.points // running into the node
      if (points.length < 6) continue
      const s = at(points, points.length - 3)
      add('light', s.x, s.y, s.z, s.heading, chain.half, { junction: n, axis: Math.abs(Math.sin(s.heading)) > 0.707 ? 1 : 0 })
    }
  })

  let police = 900, works = 1700
  chains.forEach((chain, c) => {
    const p = chain.points
    const plain = (i: number) => i > 6 && i < p.length - 7 && !chain.raised && !(chain.tunnel && i >= chain.tunnel[0] - 8 && i <= chain.tunnel[1] + 8)
    for (let i = 2; i < p.length - 2; i++) {
      const town = world.paved(p[i][0], p[i][2])
      if (chain.kind === 'highway') {
        // Signs and a speed breaker where the open road meets a town, for each direction.
        if (town !== world.paved(p[i - 1][0], p[i - 1][2])) {
          for (const way of [1, -1]) {
            const entering = way === 1 ? town : !town
            const s = at(way === 1 ? p : [...p].reverse(), way === 1 ? i : p.length - 1 - i, -chain.half - 1.3)
            add('limit', s.x, s.y, s.z, s.heading, chain.half, { value: entering ? TOWN_LIMIT : OPEN_LIMIT })
          }
          const out = i + (town ? -5 : 5)
          // A green board before the town, saying which it is and how far.
          const ahead = town ? i - 25 : i + 25
          if (plain(ahead)) {
            const place = [...world.places].sort((a, b) => Math.hypot(a.x - p[i][0], a.z - p[i][2]) - Math.hypot(b.x - p[i][0], b.z - p[i][2]))[0]
            const s = at(town ? p : [...p].reverse(), town ? ahead : p.length - 1 - ahead, -chain.half - 1.8)
            add('direction', s.x, s.y, s.z, s.heading, chain.half, { text: place.name, value: 100 })
          }
          if (plain(out)) { const s = at(p, out); add('breaker', s.x, s.y, s.z, s.heading, chain.half) }
        }
        police += 4
        works += 4
        if (!town && police > 2600 && plain(i)) { police = 0; const s = at(p, i); add('police', s.x, s.y, s.z, s.heading, chain.half) }
        if (!town && works > 3800 && plain(i) && plain(i + 6)) {
          works = 0
          const s = at(p, i, -chain.half * 0.72)
          add('works', s.x, s.y, s.z, s.heading, chain.half)
          if (plain(i - 6)) { const w = at(p, i - 6, -chain.half - 1.3); add('warning', w.x, w.y, w.z, w.heading, chain.half) }
        }
      }
      // Broken tarmac away from town centres.
      if (!town && chain.kind !== 'street' && i % 23 === 0 && plain(i) && hash(c, i) < 0.45) {
        const s = at(p, i, (hash(i, c) - 0.5) * chain.half * 1.4)
        add('pothole', s.x, s.y, s.z, s.heading, chain.half)
      }
      // Strays wander town streets and village roadsides.
      if (i % 17 === 8 && plain(i) && (town || noise(p[i][0] / 90, p[i][2] / 90) > 0.62) && hash(i + 3, c) < 0.22) {
        const cow = hash(c + 1, i) < 0.45
        const side = hash(c, i + 1) < 0.5 ? -1 : 1
        const s = at(p, i, side * (chain.half - (hash(i, c + 2) < 0.2 ? 1.6 : 0.2)))
        add(cow ? 'cow' : 'dog', s.x, s.y, s.z, s.heading + (hash(c, i) - 0.5) * 3, chain.half)
      }
    }
  })
  return items
}
