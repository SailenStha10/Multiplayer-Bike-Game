// Real streets from OpenStreetMap, at life size, beside three towns of the Kathmandu valley on the
// open map. The rest of Nepal is shrunk, so each sits next to its town and is joined to it by road.
import { Network, type RoadPoint } from './network'
import raw from './quarters.json'

export interface QuarterData {
  nodes: [number, number][]
  roads: { half: number; nodes: number[] }[]
  buildings: { p: [number, number][]; levels: number; kind?: 'temple' | 'palace' }[]
}
export const QUARTERS = [
  // `side`: north (-1) or south (1) of the town. Half sizes match scripts/fetch-quarters.mjs.
  { key: 'thamel', name: 'Thamel', town: 'd:kathmandu', side: -1, hx: 140, hz: 250, style: 'thamel' },
  { key: 'patan', name: 'Patan Durbar Square', town: 'd:lalitpur', side: 1, hx: 140, hz: 140, style: 'newar' },
  { key: 'bhaktapur', name: 'Bhaktapur Durbar Square', town: 'd:bhaktapur', side: 1, hx: 180, hz: 140, style: 'newar' },
] as const
export type QuarterStyle = (typeof QUARTERS)[number]['style']
/** Road from the town's edge to the quarter's */
const GAP = 135

export interface Quarter { key: string; name: string; town: string; style: QuarterStyle; hx: number; hz: number; x: number; y: number; z: number; data: QuarterData }

export const quarterData = (key: string) => (raw as unknown as Record<string, QuarterData>)[key]

export const placeQuarter = (def: (typeof QUARTERS)[number], town: { x: number; y: number; z: number }): Quarter => ({
  key: def.key, name: def.name, town: def.town, style: def.style, hx: def.hx, hz: def.hz,
  x: town.x, y: town.y, z: town.z + def.side * (def.hz + GAP), data: quarterData(def.key),
})

export const inQuarter = (q: Quarter, x: number, z: number, margin = 0) => Math.abs(x - q.x) < q.hx + margin && Math.abs(z - q.z) < q.hz + margin

/** Add a quarter's streets to a network, moved to `x, y, z`. Returns the network node of each data node. */
export function addStreets(net: Network, data: QuarterData, x = 0, y = 0, z = 0) {
  // Junctions are road ends and points shared by two roads.
  const uses = new Map<number, number>()
  for (const r of data.roads) r.nodes.forEach((n, i) => uses.set(n, (uses.get(n) ?? 0) + (i === 0 || i === r.nodes.length - 1 ? 2 : 1)))
  const ids = new Map<number, number>()
  const at = (n: number): [number, number] => [data.nodes[n][0] + x, data.nodes[n][1] + z]
  const node = (n: number) => {
    if (!ids.has(n)) ids.set(n, net.addNode(at(n)[0], y, at(n)[1]))
    return ids.get(n)!
  }
  for (const road of data.roads) {
    let run: RoadPoint[] = [], from = road.nodes[0]
    road.nodes.forEach((n, i) => {
      const [px, pz] = at(n)
      if (i) {
        // A point every few metres, for steering and the map.
        const [ax, az] = at(road.nodes[i - 1])
        const steps = Math.max(1, Math.ceil(Math.hypot(px - ax, pz - az) / 4))
        for (let k = 1; k <= steps; k++) run.push([ax + ((px - ax) * k) / steps, y, az + ((pz - az) * k) / steps, 0])
      } else run.push([px, y, pz, 0])
      if (i && uses.get(n)! > 1) {
        const id = net.addChain(node(from), node(n), run, road.half, road.half > 2 ? 'street' : 'lane')
        net.chains[id].quarter = true
        run = [[px, y, pz, 0]]
        from = n
      }
    })
  }
  return ids
}
