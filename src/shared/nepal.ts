// Builds open Nepal from the national road data. Pure and deterministic, so the server and every
// player get the same roads, towns and buildings.
import { DESTINATIONS } from './destinations'
import { LANDMARKS } from './landmarks'
import { LAKES, RIVERS } from './geography'
import { withPass } from './pass'
import { makeWorks, type Works } from './works'
import { addValleyRoads, groundOf, inValley, MARGIN, pushOut, type Valley, type ValleyData } from './valley'
import { Network, type RoadPoint } from './network'
import { beside, type Place, type Region, type River, type Stop, type StopKind } from './region'

export interface Town { id: string; district: string; name: string; lat: number; lon: number }
export interface National { towns: Town[]; edges: { a: number; b: number; real: boolean; km: number; points: [number, number, number][] }[]
  /** Kathmandu, Lalitpur and Bhaktapur at life size (scripts/build-valley.mjs) */
  valley?: ValleyData }

export type Style = 'city' | 'newar' | 'lake' | 'terai' | 'hill' | 'mountain' | 'mustang'
export type BuildingKind = 'house' | 'temple' | 'stupa' | 'tower' | 'monastery' | 'chorten' | 'flags' | 'palace' | 'janaki' | 'mayadevi' | 'elephant' | 'tea'
export interface Building { x: number; y: number; z: number; facing: number; style: Style; kind: BuildingKind; variant: number }

/** Height of the valley floor, real metres */
const VALLEY_ALT = 1310
/** The heart of each valley town: Ratna Park, and the two Durbar Squares */
const CENTRES: Record<string, [number, number]> = { 'd:kathmandu': [27.7052, 85.3138], 'd:lalitpur': [27.6727, 85.3251], 'd:bhaktapur': [27.6722, 85.4281] }
/** Where riders stop for food and petrol between the three cities */
const JUNCTIONS: [string, number, number][] = [['Koteshwor', 27.6787, 85.3495], ['Kalanki', 27.6933, 85.2816], ['Gongabu', 27.735, 85.3145], ['Chabahil', 27.7173, 85.3466], ['Satdobato', 27.659, 85.3245], ['Thimi', 27.674, 85.385], ['Balaju', 27.727, 85.301]]

export const ZONES = ['Terai plains', 'Middle hills', 'High hills', 'Mountain valleys', 'High desert']
/** Game metres per real kilometre. */
export const SCALE = 45
/** Game metres of height per real metre of altitude. */
export const RISE = 0.085
/** The ground beside a road or a plot lies this far under it: enough to hide, not enough to fall into. */
export const SUNK = 0.08
/** Deeper in the valley, where the ground folds under roads draped on it */
export const VALLEY_SUNK = 0.12
/** The banks reach this far out from the water's edge */
export const BANK = 14
/** How far water is drawn under its banks, so that no edge of it ever shows */
export const UNDER = 6
/** Snow lies on the ground above this real altitude, metres. */
export const SNOW_ALT = 3100
export const SNOW_Y = SNOW_ALT * RISE

export const project = (lat: number, lon: number): [number, number] => [(lon - 84.1) * 98 * SCALE, -(lat - 28.4) * 111 * SCALE]

const CITIES = new Set(['kathmandu', 'lalitpur', 'bhaktapur', 'kaski', 'morang', 'parsa', 'chitwan', 'rupandehi', 'banke', 'kailali'])
const TERAI = new Set(['jhapa', 'morang', 'sunsari', 'saptari', 'siraha', 'dhanusha', 'mahottari', 'sarlahi', 'rautahat', 'bara', 'parsa', 'chitwan', 'nawalparasi-east', 'nawalparasi-west', 'rupandehi', 'kapilvastu', 'dang', 'banke', 'bardiya', 'kailali', 'kanchanpur'])
export function styleOf(district: string, altitude: number): Style {
  if (district === 'kathmandu') return 'city'
  if (district === 'lalitpur' || district === 'bhaktapur' || district === 'kavrepalanchok') return 'newar'
  if (district === 'kaski') return 'lake'
  if (district === 'mustang' || district === 'manang' || district === 'dolpa') return 'mustang'
  if (TERAI.has(district)) return 'terai'
  return altitude > 2000 ? 'mountain' : 'hill'
}

const smooth = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c) }
const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s) }
export function noise(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = smooth(x - ix), fz = smooth(z - iz)
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1)
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz
}

/** Evenly spaced points along a polyline of [x, y, z]. */
function resample(line: number[][], step: number): number[][] {
  const at = [0]
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][2] - line[i - 1][2]))
  const length = at[at.length - 1]
  const count = Math.max(1, Math.round(length / step))
  const out: number[][] = []
  for (let k = 0, i = 1; k <= count; k++) {
    const s = (k / count) * length
    while (i < line.length - 1 && at[i] < s) i++
    const t = (s - at[i - 1]) / (at[i] - at[i - 1] || 1)
    out.push([0, 1, 2].map((n) => line[i - 1][n] + (line[i][n] - line[i - 1][n]) * t))
  }
  return out
}
function relax(line: number[][], passes: number) {
  for (let n = 0; n < passes; n++) for (let i = 1; i < line.length - 1; i++) for (const k of [0, 1, 2]) line[i][k] = (line[i - 1][k] + 2 * line[i][k] + line[i + 1][k]) / 4
  return line
}

export interface TownSite { town: Town; x: number; y: number; z: number; node: number; angle: number; radius: number; style: Style; city: boolean }

export interface Shore { d: number; y: number; fx: number; fz: number }
export interface Nepal extends Region {
  kind: 'open'
  towns: TownSite[]
  buildingSites: Building[]
  lakes: { name: string; x: number; y: number; z: number; radius: number }[]
  valley?: Valley
  /** Rivers, the underpass and the flyover of the valley */
  works?: Works
  /** Where a latitude and longitude falls on this map */
  place(lat: number, lon: number): [number, number]
  /** Latitude and longitude of the valley's middle */
  valleyOrigin?: { lat: number; lon: number }
  height(x: number, z: number): number
  /** Distance to the nearest water's edge (negative inside), its level, and which way it runs (0, 0 for a lake). */
  shore(x: number, z: number): Shore
  zone(x: number, z: number): number
  /** Town streets and forecourts are paved. */
  paved(x: number, z: number): boolean
  /** The look of the town here, if this is a town */
  styleAt(x: number, z: number): Style | undefined
}

/** The road graph: sample every route onto a grid so shared highways merge into one. */
function skeleton(edges: { a: number; b: number; line: number[][] }[], sites: { x: number; z: number; alt: number }[]) {
  const CELL = 70
  interface V { x: number; z: number; alt: number; n: number; next: Set<number> }
  const verts: V[] = sites.map((s) => ({ x: s.x, z: s.z, alt: s.alt, n: 1e6, next: new Set() }))
  const cells = new Map<string, number>()
  const near = (x: number, z: number) => sites.findIndex((s) => Math.hypot(s.x - x, s.z - z) < 90)
  const vertex = (x: number, z: number, alt: number) => {
    const town = near(x, z)
    if (town >= 0) return town
    const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`
    let id = cells.get(k)
    if (id === undefined) {
      id = verts.push({ x, z, alt, n: 1, next: new Set() }) - 1
      cells.set(k, id)
    } else {
      const v = verts[id]
      v.x += (x - v.x) / (v.n + 1)
      v.z += (z - v.z) / (v.n + 1)
      v.alt += (alt - v.alt) / (v.n + 1)
      v.n++
    }
    return id
  }
  for (const edge of edges) {
    const line = edge.line
    let last = edge.a
    for (const [x, alt, z] of resample(line, 20)) {
      const id = vertex(x, z, alt)
      if (id !== last) { verts[last].next.add(id); verts[id].next.add(last) }
      last = id
    }
    verts[last].next.add(edge.b)
    verts[edge.b].next.add(last)
    verts[edge.b].next.delete(edge.b)
  }
  // Cut the long side of tiny triangles left where two routes nearly coincide.
  const length = (a: number, b: number) => Math.hypot(verts[a].x - verts[b].x, verts[a].z - verts[b].z)
  verts.forEach((v, a) => {
    for (const c of [...v.next]) {
      for (const b of v.next) {
        if (b !== c && verts[c].next.has(b) && length(a, c) >= length(a, b) && length(a, c) >= length(b, c)) {
          v.next.delete(c)
          verts[c].next.delete(a)
          break
        }
      }
    }
  })
  return verts
}

/** Is every point of a stretch this far from every other road? */
function alone(net: Network, chain: number, points: number[][], gap: number) {
  for (let i = 0; i < points.length; i += 3) {
    const p = points[i]
    for (let dx = -gap; dx <= gap; dx += gap) for (let dz = -gap; dz <= gap; dz += gap) {
      const n = net.nearest(p[0] + dx, p[2] + dz, 1)
      if (n && n.chain !== chain && Math.hypot(n.x - p[0], n.z - p[2]) < gap) return false
    }
  }
  return true
}

/** Offset of the service road beside a flyover, `t` 0..1 along it. */
const RAMP = 17 // points of 4 m
const DECK = 6.2

/**
 * In the big cities a stretch of highway flies over: the through road climbs on pillars while
 * service roads run beside it at ground level and cross underneath.
 */
function flyovers(net: Network, towns: TownSite[]) {
  for (const t of towns.filter((x) => x.city)) {
    let made = false
    const count = net.chains.length
    for (let id = 0; id < count && !made; id++) {
      const chain = net.chains[id]
      if (chain.kind !== 'highway' || chain.raised) continue
      const far = (i: number) => Math.hypot(chain.points[i][0] - t.x, chain.points[i][2] - t.z)
      const LONG = 56
      for (let i = 6; i + LONG < chain.points.length - 6 && !made; i += 4) {
        if (far(i) < 185 || far(i) > 520 || far(i + LONG) < 185 || far(i + LONG) > 520) continue
        const span = chain.points.slice(i, i + LONG + 1)
        if (span.some((p) => p[3]) || !alone(net, id, span.slice(2, -2), 17)) continue
        const bent = Math.hypot(span[LONG][0] - span[0][0], span[LONG][2] - span[0][2]) / (LONG * 4)
        if (bent < 0.9) continue
        const over = net.split(id, i)
        const after = net.split(over.rest, LONG)
        const deck = net.chains[over.rest]
        const ground = deck.points.map((p) => [...p] as RoadPoint)
        deck.raised = true
        deck.points.forEach((p, k) => (p[1] += DECK * smooth(Math.min(k, LONG - k) / RAMP)))
        const mid = LONG / 2
        const sides = [-1, 1].map((side) => {
          const line = ground.map((p, k) => {
            const a = ground[Math.max(0, k - 1)], b = ground[Math.min(LONG, k + 1)]
            const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
            const off = side * (chain.half + 5.6) * smooth(Math.min(k, LONG - k) / 9)
            return [p[0] - ((b[2] - a[2]) / l) * off, p[1], p[2] + ((b[0] - a[0]) / l) * off, 0] as RoadPoint
          })
          const node = net.addNode(line[mid][0], line[mid][1], line[mid][2])
          net.addChain(over.node, node, line.slice(0, mid + 1), 3, 'street')
          net.addChain(node, after.node, line.slice(mid), 3, 'street')
          return { node, at: line[mid] }
        })
        const [l, r] = sides.map((s) => s.at)
        const cross = Array.from({ length: 7 }, (_, k) => [l[0] + ((r[0] - l[0]) * k) / 6, l[1] + ((r[1] - l[1]) * k) / 6, l[2] + ((r[2] - l[2]) * k) / 6, 0] as RoadPoint)
        net.addChain(sides[0].node, sides[1].node, cross, 3, 'street')
        net.index()
        made = true
      }
    }
  }
}

/** Highways in the hills go through a spur now and then. */
function tunnels(net: Network, towns: TownSite[]) {
  let since = 1
  net.chains.forEach((chain, id) => {
    if (chain.kind !== 'highway' || chain.raised) return
    const LONG = 30
    for (let i = 14; i + LONG < chain.points.length - 14; i += 8) {
      const span = chain.points.slice(i, i + LONG + 1)
      if (span[0][1] / RISE < 700 || towns.some((t) => Math.hypot(t.x - span[0][0], t.z - span[0][2]) < t.radius + 170)) continue
      const straight = Math.hypot(span[LONG][0] - span[0][0], span[LONG][2] - span[0][2]) / (LONG * 4)
      if (straight < 0.95 || !alone(net, id, span, 19)) continue
      if (since++ % 3 === 0) chain.tunnel = [i, i + LONG]
      return
    }
  })
}

/** Half width and half depth of what is solid in each kind of building; the others can be ridden through. */
const SPAN: Partial<Record<BuildingKind, [number, number]>> = {
  house: [3.5, 2.4], temple: [3.6, 3.6], stupa: [7, 7], tower: [2.1, 2.1], palace: [8.5, 3], monastery: [6, 4.5],
  chorten: [1.6, 1.6], janaki: [9, 5], mayadevi: [6, 5], elephant: [1.1, 2],
}

export function buildNepal(data: National): Nepal {
  let seed = 11
  const random = () => (seed = (seed * 9301 + 49297) % 233280) / 233280

  const vd = data.valley
  const valley: Valley | undefined = vd && (() => {
    const [x, z] = project(vd.lat, vd.lon)
    const y = VALLEY_ALT * RISE
    return { x, z, y, halfX: vd.halfX, halfZ: vd.halfZ, file: vd.file, files: vd.files, ground: groundOf(vd.ground, x - vd.halfX, z - vd.halfZ, y, vd.halfX, vd.halfZ) }
  })()
  /** A point of the valley in life-size metres */
  const real = (lat: number, lon: number): [number, number] => {
    const metres = (la: number, lo: number): [number, number] => [(lo - vd!.lon) * 111320 * Math.cos((vd!.lat * Math.PI) / 180), -(la - vd!.lat) * 110540]
    const [x, z] = metres(lat, lon)
    return [valley!.x + x, valley!.z + z]
  }

  // Towns, nudged apart where compression would pile them up. The three of the valley stand in
  // their real places, and the rest move out round it.
  const whole = withPass(data)
  const inside = data.towns.map((t) => !!valley && t.id in CENTRES)
  const flat = data.towns.map((t) => project(t.lat, t.lon))
  const sites = data.towns.map((t, i) => {
    const [x, z] = inside[i] ? real(...CENTRES[t.id]) : flat[i]
    const ends = whole.edges.flatMap((e) => (data.towns[e.a].id === t.id ? [e.points[0][2]] : data.towns[e.b].id === t.id ? [e.points[e.points.length - 1][2]] : []))
    return { x, z, alt: inside[i] ? VALLEY_ALT : ends[0] ?? 1000, id: t.id.slice(2) }
  })
  for (let pass = 0; pass < 20; pass++) sites.forEach((a, i) => sites.forEach((b, j) => {
    const d = Math.hypot(b.x - a.x, b.z - a.z)
    if (i === j || inside[i] || inside[j] || d >= 330) return
    const push = (330 - d) / 2 / (d || 1)
    const dx = (b.x - a.x) * push, dz = (b.z - a.z) * push
    a.x -= dx; a.z -= dz; b.x += dx; b.z += dz
  }))
  if (valley) sites.forEach((s, i) => { if (!inside[i]) [s.x, s.z] = pushOut(valley, s.x, s.z) })
  const moved = sites.map((s, i) => [s.x - flat[i][0], s.z - flat[i][1]])

  /** A route's points shifted by `from` at one end and `to` at the other, keeping its bends. */
  const shift = (line: number[][], from: number[], to: number[]) => {
    const at = [0]
    for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][2] - line[i - 1][2]))
    return line.map((p, i) => {
      const f = at[i] / (at[at.length - 1] || 1)
      let x = p[0] + from[0] + (to[0] - from[0]) * f, z = p[2] + from[1] + (to[1] - from[1]) * f
      if (valley && inValley(valley, x, z, MARGIN - 1)) [x, z] = pushOut(valley, x, z)
      return [x, p[1], z]
    })
  }
  const flatLine = (e: National['edges'][number]) => e.points.map(([lat, lon, alt]) => { const [x, z] = project(lat, lon); return [x, alt, z] })
  const routes = whole.edges.filter((e) => !inside[e.a] && !inside[e.b]).map((e) => ({ a: e.a, b: e.b, line: valley ? shift(flatLine(e), moved[e.a], moved[e.b]) : flatLine(e) }))
  /** Roads that leave the valley: the valley town, the far one, and the way between. */
  const exits = whole.edges.filter((e) => inside[e.a] !== inside[e.b]).map((e) => {
    const far = inside[e.a] ? e.b : e.a
    const line = inside[e.a] ? flatLine(e) : flatLine(e).reverse()
    // The stretch inside the valley is given by its own streets.
    let first = line.findIndex((p) => Math.hypot(p[0] - valley!.x, p[2] - valley!.z) > 420)
    first = first < 0 || first > line.length - 2 ? line.length - 2 : first
    const rest = line.slice(first)
    const gate = pushOut(valley!, rest[0][0], rest[0][2])
    return { far, gate, line: shift(rest, [gate[0] - rest[0][0], gate[1] - rest[0][2]], moved[far]) }
  })

  const verts = skeleton(routes, sites)
  // Smooth the altitudes between towns so merged routes do not leave sudden steps.
  for (let pass = 0; pass < 60; pass++) for (let i = sites.length; i < verts.length; i++) {
    let sum = verts[i].alt, n = 1
    for (const j of verts[i].next) { sum += verts[j].alt; n++ }
    verts[i].alt = sum / n
  }
  const net = new Network()
  const nodeOf = new Map<number, number>()
  const node = (v: number) => {
    let id = nodeOf.get(v)
    if (id === undefined) nodeOf.set(v, (id = net.addNode(verts[v].x, verts[v].alt * RISE, verts[v].z)))
    return id
  }
  sites.forEach((_, i) => node(i))

  const valleyChains = valley ? addValleyRoads(net, vd!, valley) : []
  const works = valley && makeWorks(vd!, net, valley, valleyChains)
  const major = [...new Set(valleyChains.filter((c) => net.chains[c].half >= 4).flatMap((c) => [net.chains[c].a, net.chains[c].b]))]
  const joints = [...new Set(valleyChains.flatMap((c) => [net.chains[c].a, net.chains[c].b]))]
  const closest = (list: number[], x: number, z: number) => list.reduce((best, id) => (Math.hypot(net.nodes[id].x - x, net.nodes[id].z - z) < Math.hypot(net.nodes[best].x - x, net.nodes[best].z - z) ? id : best), list[0])
  sites.forEach((s, i) => { if (inside[i] && joints.length) nodeOf.set(i, closest(joints, s.x, s.z)) })
  const special = (v: number) => v < sites.length || verts[v].next.size !== 2

  // Highways: walk from junction to junction, then round the corners and add a little wander.
  const done = new Set<string>()
  const mark = (a: number, b: number) => done.add(a < b ? `${a},${b}` : `${b},${a}`)
  const seen = (a: number, b: number) => done.has(a < b ? `${a},${b}` : `${b},${a}`)
  const highways: { a: number; b: number; line: number[][] }[] = []
  verts.forEach((v, start) => {
    if (!special(start)) return
    for (const first of v.next) {
      if (seen(start, first)) continue
      const path = [start]
      let prev = start, at = first
      for (;;) {
        mark(prev, at)
        path.push(at)
        if (special(at)) break
        const next = [...verts[at].next].find((n) => n !== prev)!
        prev = at
        at = next
      }
      if (at === start && path.length < 4) continue
      let line = path.map((p) => [verts[p].x, verts[p].alt * RISE, verts[p].z])
      line = relax(resample(line, 14), 10)
      line = relax(resample(line, 4), 6)
      const n = line.length - 1
      const phase = random() * 6.3
      line.forEach((p, i) => {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(n, i + 1)]
        const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
        const s = i * 4
        const ends = Math.min(1, Math.min(s, (n - i) * 4) / 70)
        // The plains run nearly straight; in the hills the road winds round spurs and gullies.
        const hilly = smooth((p[1] / RISE - 450) / 700)
        const off = ends * (Math.min(1, p[1] / RISE / 900) * 7 * Math.sin(s / 38 + phase) + hilly * (13 * Math.sin(s / 43 + phase) + 4 * Math.sin(s / 19 + phase * 2)))
        p[0] -= ((b[2] - a[2]) / l) * off
        p[2] += ((b[0] - a[0]) / l) * off
      })
      // Keep the climb rideable: no steeper than 1 in 10 unless the ends demand it.
      const total = n * 4, ya = verts[start].alt * RISE, yb = verts[at].alt * RISE
      // Mountain passes are allowed to be steeper, so they can reach the heights.
      const pass = path.some((p) => verts[p].alt > 3300)
      const grade = Math.max(pass ? 0.16 : 0.1, (Math.abs(yb - ya) / total) * 1.05)
      const clamped = line.map((p, i) => {
        const s = i * 4
        return Math.max(ya - grade * s, yb - grade * (total - s), Math.min(p[1], ya + grade * s, yb + grade * (total - s)))
      })
      line.forEach((p, i) => {
        const s = i * 4
        p[1] = clamped[i]
        // Climbs and descents between the towns, as hill roads have.
        // Less of it where the road is already climbing hard.
        const slope = Math.abs(clamped[Math.min(n, i + 6)] - clamped[Math.max(0, i - 6)]) / 48
        const hilly = smooth((p[1] / RISE - 220) / 500) * smooth((Math.min(s, total - s) - 40) / 120) * Math.max(0, 1 - slope / 0.13)
        p[1] += hilly * (9 * Math.sin(s / 80 + phase) + 1.2 * Math.sin(s / 30 + phase * 3))
      })
      highways.push({ a: node(start), b: node(at), line })
    }
  })

  // Out of the valley: from the main road nearest the edge, over the low ground, to the far town.
  for (const exit of exits) {
    if (!major.length) break
    const a = closest(major, exit.gate[0], exit.gate[1])
    const from = net.nodes[a], to = net.nodes[node(exit.far)]
    let line = [[from.x, from.y, from.z], ...exit.line.map((p) => [p[0], p[1] * RISE, p[2]])]
    line = relax(resample(line, 14), 6)
    line = resample(line, 4)
    const total = (line.length - 1) * 4, grade = Math.max(0.1, (Math.abs(to.y - from.y) / total) * 1.05)
    line.forEach((p, i) => (p[1] = Math.max(from.y - grade * i * 4, to.y - grade * (total - i * 4), Math.min(p[1], from.y + grade * i * 4, to.y + grade * (total - i * 4)))))
    line[line.length - 1] = [to.x, to.y, to.z]
    highways.push({ a, b: node(exit.far), line })
  }

  const towns: TownSite[] = data.towns.map((town, i) => {
    const n = nodeOf.get(i)!
    const p = net.nodes[n]
    const out = highways.find((h) => h.a === n || h.b === n)
    const q = out ? out.line[out.a === n ? Math.min(20, out.line.length - 1) : Math.max(0, out.line.length - 21)] : [p.x, 0, p.z - 1]
    const city = CITIES.has(sites[i].id) && !inside[i]
    return { town, x: p.x, y: p.y, z: p.z, node: n, angle: Math.atan2(q[0] - p.x, -(q[2] - p.z)), radius: city || inside[i] ? 130 : 75, style: styleOf(sites[i].id, sites[i].alt), city }
  })

  // Towns sit level: ease every highway onto the town's height as it arrives.
  const level = (p: number[]) => {
    let best: TownSite | null = null, weight = 0
    for (const t of towns) {
      if (inside[data.towns.indexOf(t.town)]) continue
      if (Math.abs(t.x - p[0]) > 320 || Math.abs(t.z - p[2]) > 320) continue
      const w = 1 - smooth((Math.hypot(t.x - p[0], t.z - p[2]) - t.radius) / 110)
      if (w > weight) { weight = w; best = t }
    }
    if (best) p[1] += (best.y - p[1]) * weight
  }
  highways.forEach((h) => h.line.forEach(level))

  // Where two roads pass close without a junction, bring them to the same height.
  for (let pass = 0; pass < 4; pass++) {
    const grid = new Map<string, { h: number; p: number[] }[]>()
    highways.forEach((h, k) => h.line.forEach((p) => {
      const g = `${Math.floor(p[0] / 12)},${Math.floor(p[2] / 12)}`
      if (!grid.has(g)) grid.set(g, [])
      grid.get(g)!.push({ h: k, p })
    }))
    highways.forEach((h, k) => h.line.forEach((p, i) => {
      if (i === 0 || i === h.line.length - 1) return
      const gx = Math.floor(p[0] / 12), gz = Math.floor(p[2] / 12)
      for (let x = gx - 1; x <= gx + 1; x++) for (let z = gz - 1; z <= gz + 1; z++) {
        for (const o of grid.get(`${x},${z}`) ?? []) {
          if (o.h !== k && Math.hypot(o.p[0] - p[0], o.p[2] - p[2]) < 11) p[1] += (o.p[1] - p[1]) * 0.45
        }
      }
    }))
    highways.forEach((h) => relax(h.line, 3))
  }

  // Side lanes branch off the highways; some loop back, giving another way round.
  const gravel = (y: number) => (y / RISE > 2500 ? 1 : 0)
  const road = (line: number[][], g?: number) => line.map((p) => [p[0], p[1], p[2], g ?? gravel(p[1])] as RoadPoint)
  const isValley = (t: TownSite) => inside[data.towns.indexOf(t.town)]
  const inTown = (p: number[], extra: number) => towns.some((t) => Math.hypot(t.x - p[0], t.z - p[2]) < t.radius + extra)
  const lanes: { a: number; line: number[][]; b: number }[] = []
  const hamlets: { line: number[][]; style: Style }[] = []
  for (const h of highways) {
    let from = h.a, cut = 0
    const styleAt = (p: number[]) => {
      let best = towns[0], d = Infinity
      for (const t of towns) { const e = (t.x - p[0]) ** 2 + (t.z - p[2]) ** 2; if (e < d) { d = e; best = t } }
      return best.style === 'city' || best.style === 'newar' || best.style === 'lake' ? 'hill' : best.style
    }
    for (let i = 70; i < h.line.length - 90; i += 110 + Math.floor(random() * 50)) {
      const p = h.line[i]
      if (i <= cut + 20 || inTown(p, 90) || (valley && inValley(valley, p[0], p[2], 500))) continue
      const heading = Math.atan2(h.line[i + 1][0] - h.line[i - 1][0], -(h.line[i + 1][2] - h.line[i - 1][2]))
      const side = random() > 0.5 ? 1 : -1
      const rx = Math.cos(heading) * side, rz = Math.sin(heading) * side
      const loop = random() > 0.5
      const j = loop ? i + 45 : i
      const q = h.line[j]
      const mid = [(p[0] + q[0]) / 2 + rx * 100, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 + rz * 100]
      const end = loop ? q : [p[0] + rx * 130 + Math.sin(heading) * 45, p[1], p[2] + rz * 130 - Math.cos(heading) * 45]
      const ctrl = loop ? mid : [p[0] + rx * 70, p[1], p[2] + rz * 70]
      const curve = Array.from({ length: 24 }, (_, k) => {
        const t = k / 23
        return [0, 1, 2].map((n) => (1 - t) ** 2 * p[n] + 2 * (1 - t) * t * (n === 1 ? (p[1] + end[1]) / 2 : ctrl[n]) + t * t * end[n])
      })
      const a = net.addNode(p[0], p[1], p[2])
      net.addChain(from, a, road(h.line.slice(cut, i + 1)), 3.6, 'highway')
      from = a
      cut = i
      let b: number
      if (loop) {
        b = net.addNode(q[0], q[1], q[2])
        net.addChain(from, b, road(h.line.slice(i, j + 1)), 3.6, 'highway')
        from = b
        cut = j
      } else b = net.addNode(end[0], end[1], end[2])
      lanes.push({ a, b, line: resample(curve, 4) })
      hamlets.push({ line: resample(curve, 4), style: styleAt(p) })
      if (loop) i = j
    }
    net.addChain(from, h.b, road(h.line.slice(cut)), 3.6, 'highway')
  }
  for (const lane of lanes) net.addChain(lane.a, lane.b, road(lane.line, 1), 2.4, 'lane')

  // Town streets: a grid with a junction at every corner.
  const BLOCK = 55
  for (const t of towns) {
    if (isValley(t)) continue
    const half = t.city ? 2 : 1
    const c = Math.cos(t.angle), s = Math.sin(t.angle)
    const corner = (i: number, j: number): [number, number] => [t.x + (i * c - j * s) * BLOCK, t.z + (i * s + j * c) * BLOCK]
    const ids = new Map<string, number>()
    const id = (i: number, j: number) => {
      if (!i && !j) return t.node
      const k = `${i},${j}`
      if (!ids.has(k)) ids.set(k, net.addNode(corner(i, j)[0], t.y, corner(i, j)[1]))
      return ids.get(k)!
    }
    const street = (a: [number, number], b: [number, number]) => {
      const from = net.nodes[id(...a)], to = net.nodes[id(...b)]
      const line = resample([[from.x, t.y, from.z], [to.x, t.y, to.z]], 4)
      net.addChain(id(...a), id(...b), road(line, 0), 3, 'street')
    }
    for (let i = -half; i <= half; i++) for (let j = -half; j < half; j++) {
      street([i, j], [i, j + 1])
      street([j, i], [j + 1, i])
    }
  }
  net.index()
  flyovers(net, towns)
  tunnels(net, towns)
  net.index()
  // Highways that run into the valley lie on its ground, and ease down to it on the way in.
  if (valley) {
    const settle = (x: number, y: number, z: number) => {
      const away = Math.max(Math.abs(x - valley.x) - valley.halfX, Math.abs(z - valley.z) - valley.halfZ)
      return away <= 0 ? valley.ground(x, z) : valley.y + (y - valley.y) * smooth(away / 600)
    }
    for (const chain of net.chains) if (!chain.valley) for (const p of chain.points) p[1] = settle(p[0], p[1], p[2])
    for (const n of net.nodes) if (n.links.some((c) => !net.chains[c].valley)) n.y = settle(n.x, n.y, n.z)
  }

  // A coarse height field for the land between roads.
  const xs = net.nodes.map((n) => n.x), zs = net.nodes.map((n) => n.z)
  const area = [Math.min(...xs) - 500, Math.min(...zs) - 500, Math.max(...xs) + 500, Math.max(...zs) + 500]
  const G = 128, W = Math.ceil((area[2] - area[0]) / G) + 2, H = Math.ceil((area[3] - area[1]) / G) + 2
  const grid = new Float32Array(W * H), count = new Uint16Array(W * H)
  for (const chain of net.chains) for (const p of chain.points) {
    const k = Math.floor((p[2] - area[1]) / G) * W + Math.floor((p[0] - area[0]) / G)
    grid[k] += p[1]
    count[k]++
  }
  let frontier: number[] = []
  for (let k = 0; k < W * H; k++) if (count[k]) { grid[k] /= count[k]; frontier.push(k) }
  const fixed = Uint8Array.from(count, (c) => (c ? 1 : 0))
  const around = (k: number) => [k % W ? k - 1 : -1, k % W < W - 1 ? k + 1 : -1, k - W, k + W].filter((n) => n >= 0 && n < W * H)
  while (frontier.length) {
    const next: number[] = []
    for (const k of frontier) for (const n of around(k)) if (!count[n]) { grid[n] = grid[k]; count[n] = 1; next.push(n) }
    frontier = next
  }
  for (let pass = 0; pass < 30; pass++) for (let k = 0; k < W * H; k++) {
    if (fixed[k]) continue
    const n = around(k)
    grid[k] = n.reduce((sum, i) => sum + grid[i], 0) / n.length
  }
  const base = (x: number, z: number) => {
    const fx = Math.max(0, Math.min(W - 1.001, (x - area[0]) / G - 0.5)), fz = Math.max(0, Math.min(H - 1.001, (z - area[1]) / G - 0.5))
    const i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * W + i
    return grid[k] * (1 - a) * (1 - b) + grid[k + 1] * a * (1 - b) + grid[k + W] * (1 - a) * b + grid[k + W + 1] * a * b
  }

  const deserts = towns.filter((t) => t.style === 'mustang')
  const zone = (x: number, z: number) => {
    const alt = base(x, z) / RISE
    if (alt > 3800 || (alt > 2400 && deserts.some((t) => Math.hypot(t.x - x, t.z - z) < 1600))) return 4
    return alt < 450 ? 0 : alt < 1800 ? 1 : alt < 2700 ? 2 : 3
  }

  // Lakes and rivers. Water runs downhill and steps aside where it would run along a road.
  const lakes = LAKES.map((l) => {
    let [x, z] = valley ? pushOut(valley, ...project(l.lat, l.lon)) : project(l.lat, l.lon)
    for (let pass = 0; pass < 10; pass++) for (const t of towns) {
      const d = Math.hypot(x - t.x, z - t.z), min = t.radius + l.radius + 25
      if (d < min) { x = t.x + ((x - t.x) / (d || 1)) * min; z = t.z + ((z - t.z) / (d || 1)) * min }
    }
    // Lower than every road around it.
    let y = base(x, z) - 2.5
    for (const chain of net.chains) for (const p of chain.points) if (Math.hypot(p[0] - x, p[2] - z) < l.radius + 45) y = Math.min(y, p[1] - 2)
    return { name: l.name, x, z, y, radius: l.radius }
  })
  const rivers: River[] = RIVERS.map((r) => {
    let course = r.line.map(([lat, lon]) => project(lat, lon))
    if (valley) {
      // The valley has its own rivers: keep the longest stretch clear of it, then walk it closely,
      // so the pushed course goes round the city instead of cutting across.
      const runs: [number, number][][] = [[]]
      for (const p of course) Math.hypot(p[0] - valley.x, p[1] - valley.z) > 700 ? runs[runs.length - 1].push(p) : runs.push([])
      const long = runs.reduce((a, b) => (b.length > a.length ? b : a))
      course = resample(long.map(([x, z]) => [x, 0, z]), 20).map((p) => pushOut(valley, p[0], p[2]))
    }
    const line = relax(resample(course.map(([x, z]) => [x, 0, z]), 60), 3)
    const fine = resample(line, 8)
    fine.forEach((p, i) => { p[0] += Math.sin(i * 0.11) * 14; p[2] += Math.cos(i * 0.083) * 14 })
    for (let pass = 0; pass < 3; pass++) {
      for (const p of fine) {
        const n = net.nearest(p[0], p[2], 2)
        const keep = r.half + 16
        if (!n || n.dist > keep) continue
        const chain = net.chains[n.chain].points
        const rx = chain[n.i + 1][0] - chain[n.i][0], rz = chain[n.i + 1][2] - chain[n.i][2]
        const i = fine.indexOf(p)
        const a = fine[Math.max(0, i - 2)], b = fine[Math.min(fine.length - 1, i + 2)]
        const parallel = Math.abs(((b[0] - a[0]) * rx + (b[2] - a[2]) * rz) / (Math.hypot(b[0] - a[0], b[2] - a[2]) * Math.hypot(rx, rz) || 1))
        if (parallel < 0.6) continue
        const l = Math.hypot(rx, rz) || 1
        const side = (p[0] - n.x) * (-rz / l) + (p[2] - n.z) * (rx / l) >= 0 ? 1 : -1
        p[0] = n.x + (-rz / l) * side * keep
        p[2] = n.z + (rx / l) * side * keep
      }
      relax(fine, 3)
    }
    // Below the land and well under every bridge, and never uphill.
    let surface = Infinity
    for (const p of fine) {
      const n = net.nearest(p[0], p[2], 2)
      surface = Math.min(surface, base(p[0], p[2]) - 3.5, n && n.dist < n.half + r.half + 20 ? n.y - 2.8 : Infinity)
      p[1] = surface
    }
    return { name: r.name, halfWidth: r.half, points: fine as [number, number, number][] }
  })
  // Where rivers meet they meet at one level; and water comes down in rapids, not over ledges.
  for (let pass = 0; pass < 4; pass++) {
    for (const r of rivers) for (const o of rivers) {
      if (o === r) continue
      // The last stretch, where their banks already touch.
      for (const q of r.points.slice(-24)) for (const p of o.points) {
        if (Math.hypot(p[0] - q[0], p[2] - q[2]) < r.halfWidth + o.halfWidth + BANK) p[1] = q[1] = Math.min(p[1], q[1])
      }
    }
    for (const r of rivers) {
      const p = r.points
      for (let i = 1; i < p.length; i++) p[i][1] = Math.min(p[i][1], p[i - 1][1])
      for (let i = p.length - 2; i >= 0; i--) p[i][1] = Math.min(p[i][1], p[i + 1][1] + 0.09 * Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][2] - p[i][2]))
    }
  }
  const WET = 128
  const water = new Map<string, { a: number[]; b: number[]; half: number }[]>()
  for (const r of rivers) for (let i = 0; i < r.points.length - 1; i++) {
    const a = r.points[i], b = r.points[i + 1]
    const k = `${Math.floor((a[0] + b[0]) / 2 / WET)},${Math.floor((a[2] + b[2]) / 2 / WET)}`
    if (!water.has(k)) water.set(k, [])
    water.get(k)!.push({ a, b, half: r.halfWidth })
  }
  const shore = (x: number, z: number): Shore => {
    if (valley && works && inValley(valley, x, z)) return works.shore(x, z) ?? { d: Infinity, y: 0, fx: 0, fz: 0 }
    const out = { d: Infinity, y: 0, fx: 0, fz: 0 }
    const gx = Math.floor(x / WET), gz = Math.floor(z / WET)
    for (let i = gx - 1; i <= gx + 1; i++) for (let j = gz - 1; j <= gz + 1; j++) {
      for (const { a, b, half } of water.get(`${i},${j}`) ?? []) {
        const dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz || 1
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / l))
        const e = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) - half
        if (e < out.d) { out.d = e; out.y = a[1] + (b[1] - a[1]) * t; out.fx = dx / Math.sqrt(l); out.fz = dz / Math.sqrt(l) }
      }
    }
    for (const l of lakes) {
      const e = Math.hypot(l.x - x, l.z - z) - l.radius
      if (e < out.d) { out.d = e; out.y = l.y; out.fx = out.fz = 0 }
    }
    return out
  }

  // Buildings, landmarks and roadside stops.
  const stops: Stop[] = []
  const buildingSites: Building[] = []
  const occupied = new Map<string, { x: number; z: number; r: number }[]>()
  const clear = (x: number, z: number, r: number, roadGap: number) => {
    const n = net.nearest(x, z, 1)
    if (n && n.dist < n.half + roadGap) return false
    if (shore(x, z).d < 14) return false // the bank slopes away this far; a house here would hang over it
    const gx = Math.floor(x / 48), gz = Math.floor(z / 48)
    for (let i = gx - 1; i <= gx + 1; i++) for (let j = gz - 1; j <= gz + 1; j++) {
      if ((occupied.get(`${i},${j}`) ?? []).some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r)) return false
    }
    return true
  }
  const claim = (x: number, z: number, r: number) => {
    const k = `${Math.floor(x / 48)},${Math.floor(z / 48)}`
    if (!occupied.has(k)) occupied.set(k, [])
    occupied.get(k)!.push({ x, z, r })
  }
  const headingAt = (line: number[][], i: number) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]
    return Math.atan2(b[0] - a[0], -(b[2] - a[2]))
  }

  /** Try places along the chains near a spot until the plot is clear. */
  /** Would walls centred `cx, cz` in front of this site stand on any road? */
  const blocksRoad = (site: { x: number; y: number; z: number; facing: number }, cx: number, cz: number, hx: number, hz: number) => {
    const c = Math.cos(site.facing), s = Math.sin(site.facing)
    for (let i = -Math.ceil(hx / 1.5); i <= Math.ceil(hx / 1.5); i++) for (let k = -Math.ceil(hz / 1.5); k <= Math.ceil(hz / 1.5); k++) {
      const lx = cx + (i / Math.ceil(hx / 1.5)) * hx, lz = cz + (k / Math.ceil(hz / 1.5)) * hz
      const n = net.nearest(site.x + c * lx - s * lz, site.z + s * lx + c * lz, 1)
      if (n && n.dist < n.half + 0.3 && Math.abs(n.y - site.y) < 4) return true
    }
    return false
  }
  const plant = (chains: number[], start: number, kind: StopKind, name: string, variant: number) => {
    for (let k = 0; k < chains.length * 12; k++) {
      const chain = net.chains[chains[(start + Math.floor(k / 12)) % chains.length]]
      const i = Math.max(1, Math.min(chain.points.length - 2, Math.floor(chain.points.length * (0.2 + 0.05 * (k % 12)))))
      const side = (k % 2 ? 1 : -1) as number
      const wide = kind === 'stall' ? 3.5 : kind === 'hotel' ? 11 : kind === 'home' ? 4.6 : 6
      const stop = beside(chain.points[i], headingAt(chain.points, i), side, chain.half + (kind === 'stall' ? 5 : kind === 'hotel' ? 10.5 : kind === 'home' ? 7 : 5.8), kind, `${kind}-${stops.length}`, name, variant)
      if (!clear(stop.x, stop.z, wide, 2.6)) continue
      // The big buildings are wide: check that no other road runs through their walls.
      if (kind === 'hotel' && blocksRoad(stop, 0, 4.6, 8, 3)) continue
      if (kind === 'restaurant' && blocksRoad(stop, 0, 2, 4.5, 2)) continue
      stops.push(stop)
      claim(stop.x, stop.z, wide + 1)
      return true
    }
    return false
  }

  // Nothing is built against a tunnel or a flyover.
  for (const chain of net.chains) {
    if (chain.tunnel) for (let i = chain.tunnel[0]; i <= chain.tunnel[1]; i += 4) claim(chain.points[i][0], chain.points[i][2], 15)
    if (chain.raised) for (let i = 0; i < chain.points.length; i += 4) claim(chain.points[i][0], chain.points[i][2], 12)
  }

  // No restaurant, pump or hotel in the middle of Patan's old square or before the palace: circles from the valley's middle.
  if (valley) for (const [x, z, r] of [[-3935, 1788, 24], [-3935, 1825, 30], [-3935, 1865, 32], [-3925, 1902, 28], [-3972, 1870, 22], [-3942, 1934, 22]]) claim(valley.x + x, valley.z + z, r)

  const foods = ['Thakali Kitchen', 'Khaja Ghar', 'Himal Bhojanalaya', 'Namaste Restaurant', 'Didi ko Kitchen', 'Newa Lahana']
  /** Valley streets near a spot, wide enough to pull in on, nearest first. */
  const streetsNear = (x: number, z: number, half: number) => {
    const away = (c: number) => { const p = net.chains[c].points, m = p[p.length >> 1]; return Math.hypot(m[0] - x, m[2] - z) }
    return valleyChains.filter((c) => net.chains[c].half >= half && net.chains[c].length > 24 && away(c) < 320).sort((a, b) => away(a) - away(b))
  }
  towns.forEach((t, n) => {
    const chains = isValley(t) ? streetsNear(t.x, t.z, 2.5) : net.nodes[t.node].links.filter((c) => net.chains[c].kind === 'street')
    // The big hotel goes up first, while there is still room for it.
    const stay = DESTINATIONS.find((d) => d.id === t.town.id)
    if (stay && !plant(chains, 3, 'hotel', stay.hotel, n % 3)) plant(net.nodes[t.node].links, 0, 'hotel', stay.hotel, n % 3)
    plant(chains, 0, 'restaurant', `${t.town.name} ${foods[t.style === 'newar' ? 5 : n % 5]}`, n % 3)
    if (!isValley(t)) plant(chains, 1, 'petrol', `${t.town.name} Petrol Pump`, 0)
    plant(chains, 2, 'stall', 'Chiya Pasal', n % 3)
  })
  // The valley's petrol pumps stand where the real ones do: on their own side of the road they face.
  const pumps: Stop[] = []
  if (valley) for (const [px, pz, name] of data.valley!.pumps ?? []) {
    const x = valley.x + px, z = valley.z + pz
    const roads = valleyChains.filter((c) => net.chains[c].half >= 2.4 && !net.chains[c].tunnel && !net.chains[c].raised && !net.chains[c].grade).flatMap((c) => {
      const p = net.chains[c].points
      let best = { d: 55, c, at: 0, side: 1 }, along = 0
      for (let i = 1; i < p.length; i++) {
        const dx = p[i][0] - p[i - 1][0], dz = p[i][2] - p[i - 1][2], l = Math.hypot(dx, dz) || 1
        const t = Math.max(0, Math.min(1, ((x - p[i - 1][0]) * dx + (z - p[i - 1][2]) * dz) / l / l))
        const d = Math.hypot(x - p[i - 1][0] - dx * t, z - p[i - 1][2] - dz * t)
        // To the right of the way the road runs is side 1, as in `beside`.
        if (d < best.d) best = { d, c, at: along + l * t, side: (x - p[i - 1][0]) * -dz + (z - p[i - 1][2]) * dx >= 0 ? 1 : -1 }
        along += l
      }
      return best.d < 55 ? [best] : []
    // A wide road is what a pump faces, a lane only when nothing else is near.
    }).sort((a, b) => a.d - net.chains[a.c].half * 4 - (b.d - net.chains[b.c].half * 4))
    settle: for (const slip of [0, 6, -6, 12, -12, 20, -20, 30, -30, 42, -42, 56, -56, 72, -72]) for (const r of roads.slice(0, 4)) {
      const chain = net.chains[r.c], p = chain.points
      let left = r.at + slip, i = 1
      if (left < 6 || left > chain.length - 6) continue
      while (i < p.length - 1) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]); if (left <= l) break; left -= l; i++ }
      const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, t = Math.min(1, left / l)
      const at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
      const stop = beside(at, Math.atan2(b[0] - a[0], -(b[2] - a[2])), r.side, chain.half + 6.4, 'petrol', `petrol-${stops.length}`, name, pumps.length % 4)
      if (!clear(stop.x, stop.z, 6.5, 2.6) || blocksRoad(stop, 0, 0.4, 6, 5)) continue
      stops.push(stop)
      pumps.push(stop)
      claim(stop.x, stop.z, 8)
      break settle
    }
  }
  // Somewhere to eat at the big junctions between the three cities, by a pump where there is one.
  if (valley) JUNCTIONS.forEach(([name, lat, lon], n) => {
    const [jx, jz] = real(lat, lon), away = (s: Stop) => Math.hypot(s.x - jx, s.z - jz)
    const pump = pumps.filter((s) => away(s) < 700).sort((a, b) => away(a) - away(b))[0]
    const chains = pump ? streetsNear(pump.x, pump.z, 2.5).slice(0, 8) : streetsNear(jx, jz, 3.5)
    plant(chains, 0, 'restaurant', `${name} ${foods[n % 6]}`, n % 3)
    plant(chains, 2, 'stall', 'Chiya Pasal', n % 3)
  })
  // Service areas along the highways: somewhere to eat, fill up and have chiya, side by side.
  let since = 0, along = 0
  net.chains.forEach((chain, c) => {
    if (chain.kind !== 'highway') return
    since += chain.length
    if (since < 600 || chain.length < 80) return
    if (!plant([c], 0, 'restaurant', `Highway ${foods[along % 5]}`, along % 3)) return
    if (!chain.valley && !(valley && inValley(valley, chain.points[0][0], chain.points[0][2]))) plant([c], 6, 'petrol', 'Highway Petrol Pump', 0)
    plant([c], 3, 'stall', 'Chiya Pasal', along % 3)
    since = 0
    along++
  })

  const build = (x: number, z: number, y: number, facing: number, style: Style, kind: BuildingKind, r: number, gap: number) => {
    if (!clear(x, z, r, gap)) return false
    buildingSites.push({ x, y, z, facing, style, kind, variant: Math.floor(random() * 4) })
    claim(x, z, r)
    return true
  }
  for (const t of towns) {
    if (isValley(t)) continue
    const c = Math.cos(t.angle), s = Math.sin(t.angle)
    const at = (i: number, j: number): [number, number] => [t.x + (i * c - j * s) * 55, t.z + (i * s + j * c) * 55]
    const landmark = (i: number, j: number, kind: BuildingKind, r: number) => {
      // Look around the block for room.
      for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [2, 0], [0, 2]]) {
        const [x, z] = at(i + di, j + dj)
        if (build(x, z, t.y, t.angle, t.style, kind, r, 3)) return
      }
    }
    if (t.style === 'newar') {
      landmark(0.5, 0.5, 'temple', 12); landmark(-0.5, 0.5, 'temple', 9); landmark(0.5, -0.5, 'palace', 13); landmark(-0.5, -0.5, 'temple', 8); landmark(1.5, 0.5, 'temple', 8)
    }
    if (t.style === 'city') { landmark(0.5, 0.5, 'stupa', 16); landmark(-0.5, -0.5, 'tower', 9); landmark(-1.5, 0.5, 'temple', 9) }
    if (t.style === 'lake') landmark(0.5, 0.5, 'stupa', 14)
    if (t.style === 'terai') landmark(0.5, 0.5, 'temple', 11)
    if (t.style === 'mustang') { landmark(0.5, 0.5, 'monastery', 12); landmark(-0.5, -0.5, 'chorten', 4); landmark(0.5, -0.5, 'chorten', 4) }
    if (t.style === 'mountain') { landmark(0.5, 0.5, 'monastery', 12); landmark(-0.5, -0.5, 'chorten', 4) }
    if (t.style === 'mountain' || t.style === 'mustang') for (let k = 0; k < 6; k++) build(t.x + Math.cos(k * 1.05) * (t.radius + 14), t.z + Math.sin(k * 1.05) * (t.radius + 14), t.y, k, t.style, 'flags', 3, 2)
    if (t.style === 'hill') landmark(0.5, 0.5, 'temple', 8)
    // What each place is known for.
    const place = t.town.id
    if (place === 'd:dhanusha') landmark(-0.5, -0.5, 'janaki', 15)
    if (place === 'd:rupandehi') { landmark(-0.5, -0.5, 'mayadevi', 13); landmark(1.5, -0.5, 'stupa', 16) }
    if (place === 'd:chitwan') for (let k = 0; k < 5; k++) build(t.x + Math.cos(k * 1.3) * (t.radius + 10), t.z + Math.sin(k * 1.3) * (t.radius + 10), t.y, k * 2.2, t.style, 'elephant', 3.5, 4)
    if (place === 'd:solukhumbu') { landmark(-0.5, 0.5, 'stupa', 16); landmark(0.5, -0.5, 'chorten', 4) }
    if (place === 'd:ilam') for (let k = 0; k < 60; k++) {
      const x = t.x + ((k % 10) - 4.5) * 11, z = t.z + t.radius + 14 + Math.floor(k / 10) * 9
      build(x, z, t.y, 0, t.style, 'tea', 5, 4)
    }

    // Houses along every street, shoulder to shoulder in the old cities.
    const nodes = net.nodes
    const reach = t.radius + 40
    const gap = t.style === 'newar' || t.style === 'city' ? 7 : t.style === 'lake' || t.style === 'terai' ? 10 : 11
    const keep = t.city ? 0.95 : 0.7
    for (const chain of net.chains) {
      if (Math.hypot(nodes[chain.a].x - t.x, nodes[chain.a].z - t.z) > reach && Math.hypot(nodes[chain.b].x - t.x, nodes[chain.b].z - t.z) > reach) continue
      let next = 3
      for (let i = 1; i < chain.points.length - 1; i++) {
        if (i * 4 < next) continue
        next = i * 4 + gap
        const p = chain.points[i]
        if (Math.hypot(p[0] - t.x, p[2] - t.z) > reach) continue
        for (const side of [-1, 1]) {
          if (random() > keep) continue
          const h = beside(p, headingAt(chain.points, i), side, chain.half + 6, 'house', '', '')
          build(h.x, h.z, p[1], h.facing, t.style, 'house', t.style === 'newar' || t.style === 'city' ? 3.3 : 3.8, 2.2)
        }
      }
    }
  }
  for (const h of hamlets) {
    for (let i = 8; i < h.line.length; i += 3) {
      if (random() > 0.55) continue
      const p = h.line[i]
      const side = random() > 0.5 ? 1 : -1
      const site = beside(p, headingAt(h.line, i), side, 8.5 + random() * 5, 'house', '', '')
      build(site.x, site.z, p[1], site.facing, h.style, 'house', 4, 2.2)
    }
    const end = h.line[h.line.length - 1]
    build(end[0] + 9, end[2] + 9, end[1], random() * 6, h.style, h.style === 'mountain' || h.style === 'mustang' ? 'chorten' : 'temple', 6, 2)
  }

  // Nothing solid may stand on a road: riders would hit it as if it were an unseen wall.
  for (let i = buildingSites.length - 1; i >= 0; i--) {
    const b = buildingSites[i], span = SPAN[b.kind]
    if (span && blocksRoad(b, 0, 0, span[0], span[1])) buildingSites.splice(i, 1)
  }

  // Level plots under every building.
  const plots = new Map<string, { x: number; y: number; z: number; r: number }[]>()
  const plot = (x: number, y: number, z: number, r: number) => {
    const gx = Math.floor(x / 64), gz = Math.floor(z / 64)
    for (let i = gx - 1; i <= gx + 1; i++) for (let j = gz - 1; j <= gz + 1; j++) {
      if (!plots.has(`${i},${j}`)) plots.set(`${i},${j}`, [])
      plots.get(`${i},${j}`)!.push({ x, y, z, r })
    }
  }
  stops.forEach((s) => plot(s.x, s.y, s.z, 9))
  buildingSites.forEach((b) => plot(b.x, b.y, b.z, b.kind === 'house' ? 5 : 11))
  const townAt = new Map<string, TownSite[]>()
  for (const t of towns) {
    for (let i = Math.floor((t.x - 260) / 256); i <= Math.floor((t.x + 260) / 256); i++) for (let j = Math.floor((t.z - 260) / 256); j <= Math.floor((t.z + 260) / 256); j++) {
      if (!townAt.has(`${i},${j}`)) townAt.set(`${i},${j}`, [])
      townAt.get(`${i},${j}`)!.push(t)
    }
  }

  const RELIEF = [1.5, 34, 60, 125, 95]
  const height = (x: number, z: number) => {
    // The valley has its real shape; only the plots under stops and houses are levelled.
    if (valley && inValley(valley, x, z)) {
      const lie = valley.ground(x, z) - VALLEY_SUNK
      let h = lie
      for (const p of plots.get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) ?? []) {
        const gap = Math.hypot(x - p.x, z - p.z)
        if (gap < p.r + 10) h += (p.y - SUNK - h) * (1 - smooth((gap - p.r) / 10))
      }
      const n = net.nearest(x, z, 1)
      if (n) {
        // Streets are draped on the land, so no plot may lift or cut the ground beside one.
        if (net.chains[n.chain].valley) h = lie + (h - lie) * smooth((n.dist - n.half - 4) / 4)
        // The highways in from outside are flat across, so the land is levelled beside them.
        else if (n.dist < n.half + 10) h += (n.y - VALLEY_SUNK - h) * (1 - smooth((n.dist - n.half - 6) / 4))
        // Where it meets a street at another tilt, the land goes under the lower of the two.
        if (!net.chains[n.chain].valley && n.dist < n.half + 10) h = Math.min(h, net.lowest(x, z, 1.5) - VALLEY_SUNK)
      }
      // Down into the rivers and the underpass.
      return Math.min(h, works!.floor(x, z) - VALLEY_SUNK)
    }
    const n = net.nearest(x, z, 4, true)
    const d = n ? n.dist : 170
    let h = base(x, z)
    if (n) h += (n.y - h) * (1 - smooth((d - 8) / 110))
    const z0 = zone(x, z)
    // Ridges above the road and, in the hills, valleys falling away below it.
    const shape = z0 ? (noise(x / 150, z / 150) - 0.34) * 2.1 + noise(x / 37, z / 37) * 0.3 : 0.25 + noise(x / 110, z / 110) * 1.1
    h += -SUNK + smooth((d - 13) / (z0 ? 80 : 120)) * RELIEF[z0] * shape + (noise(x / 9, z / 9) - 0.5) * 1.4 * smooth((d - 7) / 14)
    // Water lies in a valley of its own: high land is cut down to it and low land comes up to meet it.
    const w = shore(x, z)
    if (w.d < 90) h += (w.y + 0.5 + Math.max(0, w.d) * 0.12 - h) * (1 - smooth((w.d - 8) / 80)) * smooth((d - 7) / 30)
    for (const t of townAt.get(`${Math.floor(x / 256)},${Math.floor(z / 256)}`) ?? []) {
      const k = 1 - smooth((Math.hypot(x - t.x, z - t.z) - t.radius - 15) / 90)
      if (k > 0) h += (t.y - SUNK - h) * k
    }
    for (const p of plots.get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) ?? []) {
      const gap = Math.hypot(x - p.x, z - p.z)
      if (gap < p.r + 10) h += (p.y - SUNK - h) * (1 - smooth((gap - p.r) / 10))
    }
    // The valley floor eases into the hills round it.
    if (valley) {
      const away = Math.max(Math.abs(x - valley.x) - valley.halfX, Math.abs(z - valley.z) - valley.halfZ)
      if (away < MARGIN) h += (valley.y - SUNK - h) * (1 - smooth((away - 40) / (MARGIN - 40)))
    }
    // The verge follows the road, whatever is built on it.
    if (n && d < n.half + 6) h += (n.y - SUNK - h) * (1 - smooth((d - n.half - 3) / 3))
    if (d < 11) h = Math.min(h, net.lowest(x, z, 4.5) - SUNK)
    // A valley street running out over the valley's rim is draped on the valley's own ground there.
    if (n && valley && d < n.half + 6 && net.chains[n.chain].valley) h = Math.min(h, valley.ground(x, z) - SUNK)
    if (w.d < BANK) {
      // The bed, the waterline a step inside the bank, and the bank itself.
      const up = (w.d - 1) / (BANK - 1)
      h = up < 0 ? w.y - 0.8 * smooth((1 - w.d) / 5) : w.y + 0.25 * Math.min(1, (w.d - 1) / 2) * (1 - up) + up * up * Math.max(0, h - w.y)
    }
    return h
  }

  const places: Place[] = towns.map((t) => ({
    id: t.town.id, name: t.town.name, x: t.x, z: t.z,
    info: `${t.town.district} · ${Math.round(t.y / RISE).toLocaleString('en-US')} m`,
  }))

  const sights: Place[] = !valley || !vd ? [] : LANDMARKS.map((l) => {
    const x = valley.x + (l.lon - vd.lon) * 111320 * Math.cos((vd.lat * Math.PI) / 180), z = valley.z - (l.lat - vd.lat) * 110540
    let road: { x: number; z: number } = net.snap(x, z), chain = net.chains[net.snap(x, z).chain]
    // A landmark set back behind an alley is reached by the nearest proper road, if there is one by it.
    if (chain.half < 3 && Math.hypot(road.x - x, road.z - z) > 5) {
      let best = 75
      for (chain of net.chains) if (chain.half >= 3) for (const p of chain.points) {
        if (Math.abs(p[0] - x) > best || Math.abs(p[2] - z) > best) continue
        const d = Math.hypot(p[0] - x, p[2] - z)
        if (d < best) { best = d; road = { x: p[0], z: p[2] } }
      }
    }
    return { id: l.id, name: l.name, info: l.about, x: road.x, z: road.z, toward: [x, z] as [number, number] }
  })

  return {
    styleAt: (x, z) => (valley && inValley(valley, x, z) ? undefined : towns.find((t) => Math.abs(t.x - x) < t.radius && Math.abs(t.z - z) < t.radius)?.style),
    kind: 'open', title: 'Nepal', net, rivers, lakes, valley, works, place: (lat, lon) => (valley ? pushOut(valley, ...project(lat, lon)) : project(lat, lon)), valleyOrigin: vd && { lat: vd.lat, lon: vd.lon }, buildings: [], places, sights, stops, area, towns, buildingSites, height, shore, zone,
    altitude: (x, z) => (valley && inValley(valley, x, z) ? VALLEY_ALT + valley.ground(x, z) - valley.y : (net.nearest(x, z, 2)?.y ?? base(x, z)) / RISE),
    paved: (x, z) => !!(valley && inValley(valley, x, z)) || towns.some((t) => Math.abs(t.x - x) < t.radius && Math.abs(t.z - z) < t.radius),
  }
}
