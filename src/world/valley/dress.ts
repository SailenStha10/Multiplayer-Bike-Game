// What lies between the houses and the road, everywhere in the valley: footpaths and kerbs, strips
// between twin carriageways, street trees, railings and walls, lamps, stalls, bus stops, parked
// bikes, and whatever a park, school yard, field or back yard is filled with. Which goes where
// follows from the map (land.json, the roads and the houses); the exact spots are the game's own.
import type { Chain, Network } from '../../shared/network'
import type { Works } from '../../shared/works'
import { markGround, type Decal } from './decals'
import { noise } from '../../shared/nepal'
import { ADS, hang } from './art'
import { cornersOf, cutsOf, type Corner } from './corners'
import { besideRoad } from './zebras'
import { BOARDS, noParking, OPEN_GROUNDS } from './known'
import { standing } from './footing'
import { dwelling, hash, inside, pick, quarterAt } from './dwelling'
import { SCALE, type Surface } from './kit'
import type { Land, Use } from './land'
import { makePen, tint, type RGBA, type V } from './pen'
import type { House } from './build'

type P2 = [number, number]
export type Plant = 'tree' | 'poplar' | 'bamboo' | 'shrub' | 'grass' | 'meadow' | 'blossom' | 'jacaranda' | 'bougain'
/** Too low to walk into */
const LOW: Plant[] = ['shrub', 'grass', 'meadow', 'bougain']
export interface Dressed {
  built: ReturnType<typeof makePen>['built']
  plants: Record<Plant, [number, number, number, number][]>
  /** x, z, turn, look, height */
  bikes: [number, number, number, number, number][]
  cars: [number, number, number, number, number][]
  solid: number[]
  /** Where people walk: lines along the footpaths, clear of what stands on them; along the very edge of a lane without one */
  paths: { line: [number, number][]; up: number; /** Heights of its own, over a bridge */ ys?: number[] }[]
  /** Crash barriers, end to end */
  barriers: [[number, number], [number, number]][]
  /** Walls and railings: how long each runs without a break */
  walls: { from: [number, number]; to: [number, number]; long: number }[]
  /** Dividers between carriageways, a piece at a time: its middle and the road that drew it */
  dividers: [number, number, number][]
  /** Hoardings, on the ground and on roofs */
  boards: [number, number][]
}
export interface Setting {
  net: Network; land: Land; works: Works; houses: House[]
  ground(x: number, z: number): number
  /** Streets close by on most sides */
  town(x: number, z: number): boolean
  /** Where an overhead bridge's stairs or piers stand on the footpath */
  stairs?(x: number, z: number): boolean
  /** Ground with a design of its own: monuments, squares, modelled streets */
  own(x: number, z: number): boolean
  /** Inside a campus wall: lawns and trees, and nothing of the street */
  campus?(x: number, z: number): boolean
  /** Petrol pumps, hotels and the like */
  stops: { x: number; z: number }[]
  /** The middle of the valley */
  x: number; z: number
  /** Where along a road people cross (zebras.ts) */
  zebras?(chain: number): number[]
  /** Bumpy roads, 1 to 3 (rough.ts) */
  rough?: Map<number, number>
}

/** How high a footpath stands over the road, metres; the tyre meets a slope, not a step. */
export const KERB = 0.11
const EDGE = 0.24
const PAVING = ['#cfc8bc', '#bdbab3', '#d2ae9a', '#b4b2ac', '#d6cbb4']
const WALLS: [Surface, string][] = [['brick', '#ead6c8'], ['plaster', '#f0e4cc'], ['brick', '#e0c8b8'], ['concrete', '#c6c1b5'], ['plaster', '#bfd0d6'], ['tin', '#7d9ab4'], ['plaster', '#e8c9a8'], ['oldbrick', '#ffffff']]
const TARPS = ['#2a62a8', '#2f6fc0', '#c4562b', '#2d7a4a', '#d8d4c8', '#c9a02a']
const WARES = ['#c94a2a', '#e0a02a', '#5a8a3a', '#d8d0c0', '#7a3f6a', '#c43a3a', '#3d6a9a', '#e8c84a']

/**
 * Market streets with no trees along them, metres from the middle of the valley: Bagbazar, Putalisadak, Dillibazar, Asan, New Road, Thamel, Kamaladi, Kalimati, Mangal Bazar, Bhaktapur, Kirtipur, Chabahil, Boudha, Naya Bazar, Chhetrapati, Lagankhel, Thimi.
 * How far each reaches is judged by eye.
 */
const TREELESS: [number, number, number][] = [[-4584, -1713, 230], [-4189, -1492, 220], [-3696, -1713, 330], [-5274, -1824, 330], [-5274, -1548, 250], [-5274, -2763, 420], [-4485, -2100, 180], [-6506, -940, 220], [-3943, 1824, 330], [6259, 1990, 420], [-8625, 1271, 250], [-1824, -3040, 180], [-296, -3371, 170], [-5471, -3261, 200], [-5619, -2321, 250], [-4091, 2598, 180], [2169, 1050, 250]]

/** Where a chain runs, every `step` metres: the spot, the way to its right, and metres from its start. */
export interface Station { x: number; z: number; rx: number; rz: number; s: number }
export function stations(chain: Chain, step: number, /** Spots there must be a station at, metres from the start */ also: number[] = []): Station[] {
  const p = chain.points, out: Station[] = []
  const dirs = p.slice(1).map((b, i) => { const a = p[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l, l] })
  const at = p.map((_, i) => { const a = dirs[Math.max(0, i - 1)], b = dirs[Math.min(dirs.length - 1, i)], l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / l, (a[1] + b[1]) / l] })
  let run = 0
  dirs.forEach(([, , l], i) => {
    const n = Math.max(1, Math.round(l / step))
    const fs = Array.from({ length: n + 1 }, (_, k) => k / n)
    for (const s of also) { const f = (s - run) / l; if (f > 0.02 && f < 0.98) { const near = fs.findIndex((g, k) => k > 0 && k < n && Math.abs(g - f) * l < 0.5); if (near > 0) fs[near] = f; else fs.push(f) } }
    fs.sort((a, b) => a - b)
    for (const f of i ? fs.slice(1) : fs) {
      const dx = at[i][0] + (at[i + 1][0] - at[i][0]) * f, dz = at[i][1] + (at[i + 1][1] - at[i][1]) * f, d = Math.hypot(dx, dz) || 1
      out.push({ x: p[i][0] + (p[i + 1][0] - p[i][0]) * f, z: p[i][2] + (p[i + 1][2] - p[i][2]) * f, rx: -dz / d, rz: dx / d, s: run + l * f })
    }
    run += l
  })
  return out
}

/** Quick answers about the houses round one square. */
export function housesNear(houses: House[]) {
  const CELL = 12, cells = new Map<number, House[]>(), key = (a: number, b: number) => (a + 5000) * 20000 + b + 5000
  for (const h of houses) {
    const xs = h.p.map((q) => q[0]), zs = h.p.map((q) => q[1])
    for (let a = Math.floor((Math.min(...xs) - 6) / CELL); a <= Math.floor((Math.max(...xs) + 6) / CELL); a++) for (let b = Math.floor((Math.min(...zs) - 6) / CELL); b <= Math.floor((Math.max(...zs) + 6) / CELL); b++) {
      const k = key(a, b)
      ;(cells.get(k) ?? cells.set(k, []).get(k)!).push(h)
    }
  }
  /** Metres to the nearest wall, up to 6; 0 inside a house. */
  return (x: number, z: number) => {
    let best = 6
    for (const h of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      if (inside(x, z, h.p)) return 0
      for (let i = 0; i < h.p.length; i++) {
        const a = h.p[i], b = h.p[(i + 1) % h.p.length], dx = b[0] - a[0], dz = b[1] - a[1]
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
        best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t))
      }
    }
    return best
  }
}
/** Houses on most of the ground round a spot: the middle of town, or a village street. */
export function crowdedBy(houses: House[]) {
  const cells = new Map<string, number>()
  for (const h of houses) { const k = `${Math.floor(h.p[0][0] / 30)},${Math.floor(h.p[0][1] / 30)}`; cells.set(k, (cells.get(k) ?? 0) + 1) }
  /** `wide`: beside a main road, where plots are bigger, a few houses in a wider round will do. */
  return (x: number, z: number, wide = false, most = 4) => {
    let n = 0
    const r = wide ? 2 : 1
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) n += cells.get(`${Math.floor(x / 30) + a},${Math.floor(z / 30) + b}`) ?? 0
    return n > most
  }
}

/** Does this road have a footpath where it runs through town? */
export const walked = (c: Chain) => !!c.valley && !c.grade && !c.under && (c.half >= 3 ? (c.cls ?? 0) >= 1 : c.half >= 2.2 && (c.cls ?? 0) >= 3) && c.surface !== 2

/** Everything beside the roads and on the open ground of one square, a little at a time. */
export function* dressSteps(set: Setting, chains: number[], area: [number, number, number, number]): Generator<void, Dressed> {
  const { net, land, works, ground, stops } = set, crowded = crowdedBy(set.houses), campus = (x: number, z: number) => !!set.campus?.(x, z)
  const own = (x: number, z: number) => set.own(x, z) || campus(x, z)
  /** Whether a landmark, or its grounds, lies `far` metres off on any side. */
  const beside = (x: number, z: number, far: number, what = own) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => what(x + Math.cos((k * Math.PI) / 4) * far, z + Math.sin((k * Math.PI) / 4) * far))
  const town = (x: number, z: number, wide = false) => crowded(x, z, wide) || set.town(x, z)
  /** The thick of a bazaar or an old quarter, where nothing grows but in pots. */
  const bazaar = (x: number, z: number) => TREELESS.some(([a, b, r]) => Math.hypot(x - set.x - a, z - set.z - b) < r) || crowded(x, z, false, 42) || quarterAt(x - set.x, z - set.z) === 'busy' && crowded(x, z, false, 26)
  const [x0, z0, x1, z1] = area, here = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1
  const pen = makePen(ground), { quad, place, built } = pen, solid = built.solid
  const plants: Dressed['plants'] = { tree: [], poplar: [], bamboo: [], shrub: [], grass: [], meadow: [], blossom: [], jacaranda: [], bougain: [] }
  const bikes: Dressed['bikes'] = [], cars: Dressed['cars'] = []
  const gap = housesNear(set.houses), paths: Dressed['paths'] = [], barriers: Dressed['barriers'] = [], walls: Dressed['walls'] = [], dividers: Dressed['dividers'] = [], boards: Dressed['boards'] = []
  /** Spots along a pavement, and how wide it is there: made into paths once everything is set down. */
  const strolls: { at: Station; side: number; half: number; w: number }[][] = []
  const wet = (x: number, z: number, m = 1) => (works.shore(x, z)?.d ?? 99) < m
  const nearStop = (x: number, z: number, r = 14) => stops.some((s) => Math.hypot(s.x - x, s.z - z) < r)
  /** What has been set down already, so that two things never share a spot. */
  const taken: [number, number, number][] = []
  const free = (x: number, z: number, r: number) => !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r)
  const claim = (x: number, z: number, r: number) => { taken.push([x, z, r]) }
  /** Open ground: no road, house, water or monument within `r`. */
  const open = (x: number, z: number, r: number) => !own(x, z) && gap(x, z) > r && !net.covered(x, z, -1, r) && !wet(x, z, r) && !works.dug(x, z, r) && !nearStop(x, z)
  /** Walls, hedges and fences of the map within reach of this square */
  const near = land.lines.filter(({ p }) => { let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, z] of p) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z) } return a < x1 && c > x0 && b < z1 && d > z0 })
  const mapped = (x: number, z: number) => near.some(({ p, kind }) => kind !== 3 && p.some((b, i) => { if (!i) return false; const a = p[i - 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < 5 }))
  const mark = (what: Decal, x: number, z: number, turn: number, wide: number, long: number, y: number, k = 1) => markGround(pen, what, x, z, turn, wide, long, y, k)
  const plant = (kind: Plant, x: number, z: number, y: number, size: number) => {
    plants[kind].push([x, y, z, size])
    if (LOW.includes(kind)) return
    built.poles.push([x, z])
    // What it has let fall lies round its foot.
    if (kind !== 'bamboo') { const what = kind === 'blossom' ? 'petals' : kind === 'jacaranda' ? 'violet' : 'leaves', r = size * (what === 'leaves' ? 2.6 : 3.4); mark(what, x, z, x + z, r, r, y > 0.05 ? y + 0.09 : y > 0 ? KERB + 0.025 : -0.06, what === 'leaves' ? 0.8 : 0.95) }
  }
  /** Is there a drop, or water, just past the road's edge? */
  const edgeOf = (at: (o: number) => P2, half: number, level: number) => { let low = 0; for (const o of [1.6, 3, 4.5]) { const [x, z] = at(half + o); low = Math.max(low, level - ground(x, z)) } const [x, z] = at(half + 4); return { low, wet: wet(x, z, 5.5) } }

  /** A strip along a road from `o0` to `o1` metres outward on one side, between two stations. */
  const ribbon = (surface: Surface, side: number, a: Station, b: Station, oa: [number, number], ob: [number, number], ya: [number, number], yb: [number, number], c: RGBA, hard = false) => {
    const at = (s: Station, o: number, y: number): V => [s.x + s.rx * o * side, y, s.z + s.rz * o * side], k = SCALE[surface]
    const q: [V, V, V, V] = side > 0 ? [at(a, oa[0], ya[0]), at(a, oa[1], ya[1]), at(b, ob[1], yb[1]), at(b, ob[0], yb[0])] : [at(a, oa[1], ya[1]), at(a, oa[0], ya[0]), at(b, ob[0], yb[0]), at(b, ob[1], yb[1])]
    const w = [oa[0], oa[1], ob[1], ob[0]], s = [a.s, a.s, b.s, b.s], from = Math.floor(a.s / k)
    const uv = (side > 0 ? [0, 1, 2, 3] : [1, 0, 3, 2]).map((i) => [w[i] / k, s[i] / k - from] as [number, number])
    quad(surface, q, uv, [c, c, c, c])
    if (hard) for (const i of [0, 1, 2, 0, 2, 3]) solid.push(q[i][0], q[i][1] + ground(q[i][0], q[i][2]), q[i][2])
  }
  /** A kerb: a sloped face and a narrow top, in painted lengths or plain stone. */
  const kerb = (side: number, a: Station, b: Station, oa: number, ob: number, ya: number, yb: number, paint: [string, string] | null) => {
    const n = paint ? Math.max(1, Math.round((b.s - a.s) / 0.9)) : 1, mix = (f: number): Station => ({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, rx: a.rx + (b.rx - a.rx) * f, rz: a.rz + (b.rz - a.rz) * f, s: a.s + (b.s - a.s) * f })
    for (let k = 0; k < n; k++) {
      const f = k / n, g = (k + 1) / n, p = mix(f), q = mix(g), o = oa + (ob - oa) * f, u = oa + (ob - oa) * g, h = ya + (yb - ya) * f, i = ya + (yb - ya) * g
      const c = tint(paint ? paint[(Math.floor(a.s / 0.9) + k) % 2] : '#b4afa6', paint ? 0.85 : 0.95)
      ribbon('concrete', side, p, q, [o - 0.02, o + 0.09], [u - 0.02, u + 0.09], [0.018, h], [0.018, i], c, true)
      ribbon('concrete', side, p, q, [o + 0.09, o + EDGE], [u + 0.09, u + EDGE], [h, h], [i, i], c)
    }
  }
  /** A wall standing free: brick, plaster or sheet, with its coping. */
  const freeWall = (a: P2, b: P2, tall: number, [surface, paint]: [Surface, string], shade = 1) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 0.3) return
    const nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, c = tint(paint, shade * (surface === 'plaster' ? 1.2 : 1)), low = tint(paint, shade * 0.62)
    for (const s of [1, -1]) { const w = pen.wall(a, b, nx * s, nz * s, (a[0] * 0.13) % 1); w.face(surface, 0, l, -0.3, 0.7, 0.09, low, c); w.face(surface, 0, l, 0.7, tall, 0.09, c) }
    if (surface !== 'tin') pen.wall(a, b, nx, nz).slab('concrete', -0.1, l + 0.1, tall, tall + 0.08, 0.14, tint('#bdb7ab'), -0.14)
    for (const [x, y, z] of [[a[0], -0.4, a[1]], [b[0], -0.4, b[1]], [b[0], tall, b[1]], [a[0], -0.4, a[1]], [b[0], tall, b[1]], [a[0], tall, a[1]]]) solid.push(x, y + ground(x, z), z)
  }
  /** Iron railing on a low brick foot. */
  const railing = (a: P2, b: P2, colour: string, foot = true) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l)), turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
    if (l < 0.5) return
    if (foot) freeWall(a, b, 0.42, ['brick', '#e2cfc2'])
    for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; place('fence', a[0] + (b[0] - a[0]) * f, foot ? 0.48 : 0, a[1] + (b[1] - a[1]) * f, turn, l / n, foot ? 0.9 : 1, 1, colour) }
    if (!foot) for (const [x, y, z] of [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 1.1, b[1]], [a[0], 0, a[1]], [b[0], 1.1, b[1]], [a[0], 1.1, a[1]]]) solid.push(x, y + ground(x, z), z)
  }
  /** A steel crash barrier: a folded beam on posts, with a reflector on each. */
  const barrier = (a: P2, b: P2, k: number) => {
    barriers.push([a, b])
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), turn = Math.atan2(-dz, dx), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
    if (l < 0.5) return
    const tilt = 0, steel = '#b9bdbd'
    for (const h of [0.5, 0.66]) place('box', mx, h, mz, turn, l + 0.05, 0.09, 0.075, steel, tilt)
    place('box', mx, 0.58, mz, turn, l + 0.05, 0.08, 0.035, '#8f9494', tilt)
    place('box', a[0], 0.32, a[1], turn, 0.1, 0.78, 0.13, '#7d8282')
    place('box', a[0], 0.75, a[1], turn, 0.09, 0.08, 0.14, k % 2 ? '#e2452f' : '#f2f0e8')
    for (const [x, y, z] of [[a[0], -0.3, a[1]], [b[0], -0.3, b[1]], [b[0], 0.75, b[1]], [a[0], -0.3, a[1]], [b[0], 0.75, b[1]], [a[0], 0.75, a[1]]]) solid.push(x, y + ground(x, z), z)
  }
  /** A tarpaulin on bamboo poles over a table of goods. */
  const stall = (x: number, z: number, turn: number, y: number, seed: number) => {
    const c = Math.cos(turn), s = Math.sin(turn), at = (u: number, v: number): P2 => [x + u * c + v * s, z - u * s + v * c], put = (part: Parameters<typeof place>[0], u: number, h: number, v: number, sx: number, sy: number, sz: number, colour: string, t = 0) => { const [a, b] = at(u, v); place(part, a, y + h, b, turn + t, sx, sy, sz, colour) }
    const tarp = pick(TARPS, hash(seed, 1)), kind = Math.floor(hash(seed, 2) * 4)
    for (const [u, v, h] of [[-1.2, 0.75, 2.05], [1.2, 0.75, 2.05], [-1.2, -0.75, 2.4], [1.2, -0.75, 2.4]]) put('drum', u, 0, v, 0.05, h, 0.05, '#a98a55')
    const q = [[-1.4, 0.95, 2.02], [1.4, 0.95, 2.02], [1.4, -0.95, 2.45], [-1.4, -0.95, 2.45]].map(([u, v, h]) => { const [a, b] = at(u, v); return [a, y + h, b] as V }) as [V, V, V, V], col = tint(tarp)
    quad('dark', q, [[0, 0], [1, 0], [1, 1], [0, 1]], [col, col, col, col])
    const under = tint(tarp, 0.55)
    quad('dark', [q[1], q[0], q[3], q[2]], [[0, 0], [1, 0], [1, 1], [0, 1]], [under, under, under, under])
    put('box', 0, 0.62, 0.15, 2.1, 0.06, 0.85, '#8a6a48')
    for (const u of [-0.95, 0.95]) put('box', u, 0.3, 0.15, 0.07, 0.6, 0.7, '#6b5138')
    for (let i = 0; i < 12; i++) {
      const u = -0.85 + (i % 6) * 0.34, v = i < 6 ? 0.38 : -0.02, g = hash(seed, i, 5)
      if (kind === 0) { put('drum', u, 0.65, v, 0.28, 0.06, 0.28, '#b89a68'); for (let k = 0; k < 4; k++) put('goods', u + (hash(k, i) - 0.5) * 0.18, 0.74 + (k % 2) * 0.05, v + (hash(i, k) - 0.5) * 0.18, 0.09, 0.09, 0.09, pick(WARES, g), k) }
      else if (kind === 1) put('drum', u, 0.65, v, 0.13, 0.2 + g * 0.14, 0.13, pick(['#d8dade', '#b8bcc2', '#c9a24a'], g))
      else if (kind === 2) for (let k = 0; k < 1 + g * 4; k++) put('goods', u, 0.68 + k * 0.06, v, 0.28, 0.055, 0.24, pick(WARES, hash(i, k, seed)), (g - 0.5) * 0.2)
      else put(g < 0.5 ? 'pot' : 'goods', u, g < 0.5 ? 0.65 : 0.74, v, g < 0.5 ? 0.7 : 0.2, g < 0.5 ? 0.7 : 0.18, g < 0.5 ? 0.7 : 0.16, pick(g < 0.5 ? ['#ffd0ac', '#e8b28c'] : WARES, g))
    }
    // A stool, a drum of water and a sack by the side.
    put('drum', 1.55, 0, 0.1, 0.36, 0.42, 0.36, pick(['#c43a3a', '#2a62a8', '#2d7a4a'], hash(seed, 3)))
    put('drum', -1.55, 0, -0.2, 0.5, 0.8, 0.5, pick(['#2f5f9a', '#3a3d42', '#8a4a32'], hash(seed, 4)))
    put('sack', 0.5, 0, -0.55, 1, 1, 1, '#cbbb98')
    built.poles.push(at(-1.1, 0.1), at(1.1, 0.1), at(0, 0.1))
    const [sx, sz] = at(-0.3, -0.62)
    built.sellers.push([sx, y + ground(sx, sz), sz, Math.atan2(-s, -c)])
  }
  /** A sign on its post, facing the traffic on its side of the road. */
  const parkingSign = (x: number, z: number, y: number, s: Station, side: number, what: 's:no' | 's:park') => {
    place('drum', x, y, z, 0, 0.06, 2.5, 0.06, '#8d9296')
    // Traffic on the left runs along the road, on the right back down it.
    const ux = s.rx * -side, uz = s.rz * -side, dx = s.rz * side, dz = -s.rx * side, r = 0.29, h = y + 2.28, o = 0.045
    const at = (u: number, v: number): V => [x + ux * u + dx * o, h + v, z + uz * u + dz * o]
    hang(pen, what, [at(-r, -r), at(r, -r), at(r, r), at(-r, r)])
    built.poles.push([x, z])
    claim(x, z, 0.35)
  }
  /** A hoarding: its picture, steel frame behind and lamps over it. `y` is its lower edge over the ground there. */
  const hoarding = (x: number, z: number, turn: number, y: number, wide: number, seed: number) => {
    const c = Math.cos(turn), s = Math.sin(turn), tall = wide / 2, at = (u: number, v: number, o: number): V => [x + u * c + o * s, y + v, z - u * s + o * c]
    hang(pen, `a:${pick(ADS, hash(seed, 81))}`, [at(-wide / 2, 0, 0.09), at(wide / 2, 0, 0.09), at(wide / 2, tall, 0.09), at(-wide / 2, tall, 0.09)])
    place('box', x, y + tall / 2, z, turn, wide + 0.12, tall + 0.12, 0.12, '#5b5f63')
    for (const u of [-0.42, -0.14, 0.14, 0.42]) { const p = at(u * wide, 0, -0.2); place('box', p[0], y + tall / 2, p[2], turn, 0.07, tall, 0.07, '#43474b') }
    for (const u of [-0.3, 0, 0.3]) { const p = at(u * wide, 0, 0.5); place('box', p[0], y + tall + 0.16, p[2], turn, 0.05, 0.05, 0.95, '#2c2f33'); const q = at(u * wide, 0, 0.95); place('box', q[0], y + tall + 0.1, q[2], turn, 0.24, 0.08, 0.14, '#d9dcde') }
    boards.push([x, z])
  }
  const bench = (x: number, z: number, turn: number, y: number) => { place('bench', x, y, z, turn); built.poles.push([x, z]) }
  const bin = (x: number, z: number, y: number, colour: string) => { place('drum', x, y, z, 0, 0.42, 0.75, 0.42, colour); place('drum', x, y + 0.75, z, 0, 0.47, 0.06, 0.47, '#2a2c2e') }
  const potted = (x: number, z: number, y: number, seed: number) => { const s = 1.4 + hash(seed, 1) * 0.6; place('pot', x, y, z, 0, s, s, s, pick(['#ffd9b8', '#e8e4da', '#f4c4a0'], hash(seed, 2))); place('leafy', x, y + 0.25 * s, z, seed, s, s, s, pick(['#4f8a35', '#3f7a30', '#639a3c'], hash(seed, 3))) }

  /** How wide the footpath can be on one side of a road at a spot; 0 for none. */
  const pathAt = (c: number, s: Station, side: number) => {
    const chain = net.chains[c], half = chain.half, big = (chain.cls ?? 0) >= 3 && half >= 3.5
    const spot = (o: number): P2 => [s.x + s.rx * o * side, s.z + s.rz * o * side]
    if (!walked(chain)) return 0
    const [mx, mz] = spot(half + 0.6)
    if (!town(s.x, s.z, (chain.cls ?? 0) >= 3) || own(s.x, s.z) || own(mx, mz) || wet(s.x, s.z, 3) || works.dug(mx, mz, 1.5) || nearStop(mx, mz, 13)) return 0
    let w = 0
    for (let o = 0.3; o <= (big ? 2.9 : 2.1); o += 0.4) {
      const [x, z] = spot(half + o)
      if (net.covered(x, z, c, 0.25) || wet(x, z, 0.6)) return o > 1.3 ? o - 0.5 : 0
      if (gap(x, z) < 0.12) { w = o + 0.05; break }
      w = o + 0.3
    }
    return w < 0.75 ? 0 : w
  }
  /** The footpath's width where a rounded corner takes over at each of its ends; null if it does not go round. */
  const turned = new Map<Corner, [number, number] | null>()
  const goesRound = (q: Corner) => {
    let w = turned.get(q)
    if (w !== undefined) return w
    const [a, b] = q.ends.map((e, i) => {
      const chain = net.chains[e.chain], p = q.arc[i ? q.arc.length - 1 : 0], ix = (q.centre[0] - p[0]) / q.r, iz = (q.centre[1] - p[1]) / q.r
      return pathAt(e.chain, { x: p[0] - ix * chain.half, z: p[1] - iz * chain.half, rx: ix * e.side, rz: iz * e.side, s: 0 }, e.side)
    })
    turned.set(q, (w = a && b ? [a, b] : null))
    return w
  }
  const roundAt = (c: number, first: boolean, side: number) => cornersOf(net, first ? net.chains[c].a : net.chains[c].b).find((q) => q.ends.some((e) => e.chain === c && e.first === first && e.side === side))
  const corners = new Set(chains.flatMap((c) => [net.chains[c].a, net.chains[c].b]).flatMap((n) => cornersOf(net, n)).filter((q) => here(...q.tip)))
  for (const q of corners) {
    const w = goesRound(q)
    if (!w) continue
    const n = q.arc.length - 1, big = q.ends.some((e) => (net.chains[e.chain].cls ?? 0) >= 3), tone = tint(pick(PAVING, hash(q.ends[0].chain, 2)), 0.96), look = hash(q.ends[0].chain, 1)
    const step = Math.hypot(q.arc[1][0] - q.arc[0][0], q.arc[1][1] - q.arc[0][1])
    const at = q.arc.map(([x, z], i): Station => ({ x, z, rx: -(q.centre[0] - x) / q.r, rz: -(q.centre[1] - z) / q.r, s: i * step }))
    const deep = (i: number) => Math.max(EDGE + 0.02, Math.min(q.r - 0.02, w[0] + ((w[1] - w[0]) * i) / n))
    for (let i = 1; i <= n; i++) {
      kerb(-1, at[i - 1], at[i], 0, 0, KERB, KERB, big && look < 0.62 ? ['#26262a', '#ece9e2'] : null)
      ribbon('paving', -1, at[i - 1], at[i], [EDGE, deep(i - 1)], [EDGE, deep(i)], [KERB, KERB], [KERB, KERB], tone, true)
    }
  }
  yield

  // ---------------------------------------------------------------- along the roads
  for (const c of chains) {
    const chain = net.chains[c], half = chain.half, cls = chain.cls ?? 0
    if (chain.grade || chain.under) continue
    const cuts = { 1: cutsOf(net, c, 1), [-1]: cutsOf(net, c, -1) } as Record<number, [number, number]>
    const at = stations(chain, 3, [cuts[1][0], chain.length - cuts[1][1], cuts[-1][0], chain.length - cuts[-1][1]].filter((s) => s > 0.5 && s < chain.length - 0.5)), major = cls >= 2, big = cls >= 3 && half >= 3.5
    const look = hash(c, 1), busy = (s: Station) => quarterAt(s.x - set.x, s.z - set.z) === 'busy'
    const spot = (s: Station, side: number, o: number): P2 => [s.x + s.rx * o * side, s.z + s.rz * o * side]
    const banned = (s: Station) => noParking(s.x - set.x, s.z - set.z)
    const paving = pick(PAVING, hash(c, 2)), paint: [string, string] | null = big && look < 0.62 ? ['#26262a', '#ece9e2'] : null
    const at0 = (i: number) => at[Math.max(0, Math.min(at.length - 1, i))]
    const shady = hash(c, 3) < (big ? 0.72 : 0.45)
    // The road's own wear: mended squares, cracks, oil where vehicles wait, and covers over the drains.
    if (chain.surface !== 2 && half > 1.5) for (let i = 1; i < at.length - 1; i++) {
      const s = at[i], n = at[i + 1], g = hash(i, c, 30), o = (hash(i, c, 31) - 0.5) * 2, turn = Math.atan2(n.x - s.x, n.z - s.z), x = s.x + s.rx * o * (half - 1.3), z = s.z + s.rz * o * (half - 1.3), ends = Math.min(s.s, chain.length - s.s), rutted = set.rough?.get(c) ?? 0
      if (g > (major ? 0.3 : 0.24) + rutted * 0.2 || !here(x, z) || own(x, z) || works.dug(x, z, 1)) continue
      const y = 0.034, k = 0.55 + hash(c, i, 32) * 0.35
      if (g < 0.045 && ends > half + 2) mark('manhole', x, z, turn, 0.95, 0.95, y, 0.9)
      else if (g < 0.1) mark('patch', x, z, turn, 1 + k * 1.6, 1.2 + k * 2.4, y, k)
      else if (g < 0.2) mark('cracks', x, z, turn + (g < 0.15 ? 0 : 1.57), 2.6, 2.6, y, k)
      else if (g < 0.25) mark('oil', x, z, turn, 1.3, 1.6, y, k)
      else if (g > 0.3) { mark(g < 0.42 ? 'patch' : 'cracks', x, z, turn + g * 9, 1.4 + k * 2, 1.6 + k * 2.6, y, k); if (g > 0.5) mark('damp', x + n.rx, z + n.rz, turn, 1.6, 2.2, y, 0.5) }
      else if (ends > 6 && ends < 26) mark('tyres', x, z, turn, 1.7, 4.5, y, k)
      else mark('leaves', s.x + s.rx * (o > 0 ? 1 : -1) * (half - 0.6), s.z + s.rz * (o > 0 ? 1 : -1) * (half - 0.6), turn, 1.1, 2.2, y, 0.8)
    }
    for (const side of [-1, 1]) {
      const [c0, c1] = cuts[side], round0 = c0 ? roundAt(c, true, side) : undefined, round1 = c1 ? roundAt(c, false, side) : undefined
      /** Within a rounded corner, which is drawn by itself. */
      const turning = (s: number) => (c0 > 0 && s < c0 - 0.3) || (c1 > 0 && s > chain.length - c1 + 0.3)
      // The other half of a twin carriageway lies to the right, for traffic keeps left.
      const mates: (P2 | null)[] = at.map(() => null)
      const twin = at.map((s, i) => {
        if (side < 0 || !chain.oneway || !major) return 0
        for (let d = 0.3; d < 8; d += 0.4) {
          const [x, z] = spot(s, 1, half + d)
          if (gap(x, z) < 0.3 || own(x, z)) return 0
          if (!net.covered(x, z, c)) continue
          const n = net.nearest(x, z, 1)
          if (!n || n.chain === c || !net.chains[n.chain].oneway || (net.chains[n.chain].cls ?? 0) < 2 || net.chains[n.chain].grade) return 0
          mates[i] = [n.chain, n.i]
          return d
        }
        return 0
      })
      // A divider stands only where the two halves run straight side by side, well away from junctions,
      // turnings and crossings, and for long enough to be worth building.
      const fits = at.map((s, i) => !!twin[i] && dividable(s, i, twin[i], mates[i]!))
      const onward = (first: boolean) => net.nodes[first ? chain.a : chain.b].links.length === 2
      const split = new Set<number>()
      for (let i = 0; i < at.length; i++) {
        if (!fits[i]) continue
        let j = i
        while (j + 1 < at.length && fits[j + 1]) j++
        const joined = (i === 0 && onward(true)) || (j === at.length - 1 && onward(false))
        if (at[j].s - at[i].s >= (joined ? 5 : 16)) for (let k = i; k <= j; k++) split.add(k)
        i = j
      }
      /** Low at its ends, unless the road goes on under another name. */
      const rise = (i: number) => ((split.has(i - 1) || (i === 0 && onward(true))) && (split.has(i + 1) || (i === at.length - 1 && onward(false))) ? 0.15 : 0.02)
      // How wide the footpath can be at each spot.
      const wide = at.map((s, i) => {
        if (!walked(chain) || twin[i] || turning(s.s)) return 0
        const [mx, mz] = spot(s, side, half + 0.6)
        if (!here(mx, mz) && !(Math.abs(mx - (x0 + x1) / 2) < 64 && Math.abs(mz - (z0 + z1) / 2) < 64)) return 0
        return pathAt(c, s, side)
      })
      /** At the start of a corner the footpath goes round, the kerb stays up. */
      const joins = (i: number) => (round0 && Math.abs(at[i].s - c0) < 0.35 && !!goesRound(round0)) || (round1 && Math.abs(at[i].s - chain.length + c1) < 0.35 && !!goesRound(round1))
      const height = (i: number) => (!wide[i] ? 0 : (wide[i - 1] || (joins(i) && wide[i + 1])) && (wide[i + 1] || (joins(i) && wide[i - 1])) ? KERB : 0.012)
      // Shopfronts close along the pavement leave no room for trees, as in Bagbazar.
      const front = at.map((s) => (gap(...spot(s, side, half + 2.4)) < 2 ? 1 : 0) as number)
      const closed = (i: number) => { let n = 0, of = 0; for (let k = Math.max(0, i - 5); k <= Math.min(at.length - 1, i + 5); k++) { n += front[k]; of++ } return n / of > 0.45 || bazaar(at[i].x, at[i].z) }
      let lamp = 8 + hash(c, side) * 14, tree = 5 + hash(c, side, 2) * 6, seat = 20 + hash(c, side, 3) * 30, trade = 12 + hash(c, side, 4) * 22, park = 30 + hash(c, side, 5) * 70, signs = 20 + hash(c, side, 6) * 30, drain = 3
      {
        let run: (typeof strolls)[number] = []
        const lane = cls <= 1 && half >= 1.6 && half < 2.9 && !wide.some(Boolean)
        at.forEach((s, i) => {
          const ok = here(...spot(s, side, half)) && (lane ? !turning(s.s) && s.s > half + 1 && s.s < chain.length - half - 1 && !own(s.x, s.z) && !works.dug(...spot(s, side, half), 1) : wide[i] >= 0.9 && height(i) === KERB && !set.stairs?.(...spot(s, side, half + wide[i] / 2)))
          if (ok) run.push({ at: s, side, half, w: lane ? 0 : wide[i] })
          else { if (run.length > 3) strolls.push(run); run = [] }
        })
        if (run.length > 3) strolls.push(run)
      }
      // Walls and railings are planned along the whole side first, so that each is one unbroken run.
      interface Fence { kind: 'yard' | 'grounds' | 'park'; long: number; first: boolean; last: boolean; gate: boolean }
      const fence: (Fence | null)[] = at.map(() => null)
      if (!chain.under && !chain.grade) {
        const reach = major ? 1.5 : 0.75, yards = hash(c, side, 61) < 0.42
        const wants = at.map((b, i): [Fence['kind'] | null, boolean] => {
          const a = at[i - 1]
          if (!i || wide[i - 1] || wide[i] || twin[i - 1] || twin[i] || turning((a.s + b.s) / 2) || Math.hypot(b.x - (x0 + x1) / 2, b.z - (z0 + z1) / 2) > 170) return [null, false]
          const [px, pz] = spot(a, side, half + reach), [qx, qz] = spot(b, side, half + reach), [mx, mz] = [(px + qx) / 2, (pz + qz) / 2]
          // The line itself is free: no house, road, stream, pump, monument or wall of its own there.
          if ([[px, pz], [mx, mz], [qx, qz]].some(([x, z]) => gap(x, z) < 0.3 || net.covered(x, z, c, 0.6) || net.covered(x, z, -1, 0.25) || wet(x, z, 4) || works.dug(x, z, 1.5) || own(x, z) || nearStop(x, z)) || own(...spot(b, side, half + 5)) || beside(mx, mz, 6) || beside(mx, mz, 22) || beside(mx, mz, 38) || mapped(mx, mz)) return [null, false]
          const roomy = [1, 2.6, 4.6].every((d) => [a, b].every((s) => gap(...spot(s, side, half + reach + d)) > 1.4)), use = land.at(...spot(b, side, half + reach + 3))
          if (!roomy) return [null, true]
          return [use === 'park' || use === 'pitch' ? 'park' : use === 'grounds' ? 'grounds' : !use && yards && town(b.x, b.z, cls >= 3) ? 'yard' : null, true]
        })
        // A house corner behind the wall does not break it.
        for (let i = 1; i < at.length; i++) if (!wants[i][0] && wants[i][1] && wants[i - 1][0]) { let j = i; while (j < at.length && j < i + 3 && !wants[j][0] && wants[j][1]) j++; if (wants[j]?.[0] === wants[i - 1][0]) for (let k = i; k < j; k++) wants[k][0] = wants[i - 1][0] }
        for (let i = 1; i < at.length; i++) {
          const kind = wants[i][0]
          if (!kind) continue
          let j = i
          while (j + 1 < at.length && wants[j + 1][0] === kind) j++
          const long = at[j].s - at[i - 1].s
          // Never a stub by itself.
          if (long >= 12) { const gate = long > 24 && kind !== 'park' ? Math.round((i + j) / 2) : -1; for (let k = i; k <= j; k++) fence[k] = { kind, long, first: k === i, last: k === j, gate: k === gate } }
          i = j
        }
      }
      for (let i = 1; i < at.length; i++) {
        const a = at[i - 1], b = at[i], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2
        if (!here(mx, mz)) continue
        if (turning((a.s + b.s) / 2)) continue
        const step = b.s - a.s, wa = wide[i - 1], wb = wide[i]
        lamp += step; tree += step; seat += step; trade += step; park += step; signs += step; drain += step
        if (twin[i - 1] && twin[i]) {
          if (split.has(i - 1) && split.has(i)) divider(a, b, twin[i - 1], twin[i], i, rise(i - 1), rise(i))
          // Where there is none, plain tarmac fills a narrow gap.
          else if (Math.max(twin[i - 1], twin[i]) < 4 && !works.dug(mx, mz, 1)) ribbon('road', 1, a, b, [half - 0.05, half + twin[i - 1] / 2 + 0.05], [half - 0.05, half + twin[i] / 2 + 0.05], [0.012, 0.012], [0.012, 0.012], tint('#9a9a9e'))
          continue
        }
        if (wa && wb) {
          const ya = height(i - 1), yb = height(i), w = Math.min(wa, wb), tone = tint(paving, 0.92 + 0.12 * hash(i, c))
          kerb(side, a, b, half, half, ya, yb, paint)
          ribbon('paving', side, a, b, [half + EDGE, half + wa], [half + EDGE, half + wb], [ya, ya], [yb, yb], tone, true)
          if (w > 1.5) ribbon('brick', side, a, b, [half + EDGE + 0.05, half + EDGE + 0.32], [half + EDGE + 0.05, half + EDGE + 0.32], [ya + 0.004, ya + 0.004], [yb + 0.004, yb + 0.004], tint('#e0b098', 0.85))
          ribbon('concrete', side, a, b, [half + wa, half + wa + 0.16], [half + wb, half + wb + 0.16], [ya, -0.1], [yb, -0.1], tint('#a9a498', 0.8))
          if (ya < KERB || yb < KERB) continue
          // Beside water or a drop, a railing along the back of the footpath.
          if ([a, b].every((s, k) => { const e = edgeOf((o) => spot(s, side, o - 1), half + (k ? wb : wa), ground(s.x, s.z)); return e.wet || e.low > 0.9 })) {
            const p = spot(a, side, half + wa + 0.06), q = spot(b, side, half + wb + 0.06)
            if (![p, q].some(([x, z]) => gap(x, z) < 0.5 || net.covered(x, z, -1, 0.3) || works.dug(x, z, 0.3))) railing(p, q, '#3c4a44', false)
          }
          const [ex, ez] = spot(b, side, half + 0.55), inward = Math.atan2(-b.rx * side, -b.rz * side), wall = Math.atan2(b.rx * side, b.rz * side)
          if (drain > 15) { drain = 0; const [x, z] = spot(b, side, half - 0.34); place('grate', x, 0.03, z, inward) }
          const place1 = (r: number) => free(ex, ez, r) && !built.poles.some(([x, z]) => Math.hypot(x - ex, z - ez) < 0.9)
          if (lamp > (big ? 27 : 38) && place1(0.4)) { lamp = 0; place('light', ex, KERB, ez, inward); place('lens', ex, KERB, ez, inward); built.poles.push([ex, ez]); claim(ex, ez, 0.5) }
          else if (tree > (shady ? 10 : 24) && w > 1.3 && !closed(i) && place1(1.2) && gap(ex, ez) > 1.5) {
            tree = 0
            const h = hash(i, c, 9)
            // An avenue is mostly of one kind.
            plant(h < 0.1 ? 'poplar' : look < 0.14 ? (h < 0.8 ? 'jacaranda' : 'tree') : look > 0.9 && h < 0.7 ? 'blossom' : h > 0.9 ? 'blossom' : 'tree', ex, ez, 0.02, 1 + h * 0.4)
            claim(ex, ez, 0.6)
            // A square of earth held in by a low curb of brick.
            const e = 0.5, [cx, cz] = [b.rx * e, b.rz * e], [dx, dz] = [-b.rz * e, b.rx * e], y = KERB + 0.01, soil = tint('#8a7458')
            quad('soil', [[ex - cx - dx, y, ez - cz - dz], [ex + cx - dx, y, ez + cz - dz], [ex + cx + dx, y, ez + cz + dz], [ex - cx + dx, y, ez - cz + dz]].reverse() as [V, V, V, V], [[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]], [soil, soil, soil, soil])
          } else if (busy(b) && trade > 30 && w > 2 && ![1, 5, 11].some((d) => campus(...spot(b, side, half + w + d))) && gap(...spot(b, side, half + 1.5)) > 0.9) {
            const [x, z] = spot(b, side, half + 1.55)
            if (free(x, z, 1.5)) { trade = 0; stall(x, z, inward, KERB, i * 7 + c); claim(x, z, 1.7) }
          } else if (seat > 44 && w > 1.7) {
            const [x, z] = spot(b, side, half + w - 0.45)
            if (free(x, z, 0.9) && gap(x, z) > 0.35) { seat = 0; bench(x, z, inward, KERB); claim(x, z, 1); const [px, pz] = spot(at[i - 1], side, half + w - 0.5); if (gap(px, pz) > 0.3) bin(px + (a.x - b.x) * 0.2, pz + (a.z - b.z) * 0.2, KERB, pick(['#2d6b3f', '#d0a02a', '#2a5f9a'], hash(c, i))) }
          } else if (signs > (banned(b) ? 42 : 100) && (banned(b) || big) && place1(0.35)) { signs = 0; parkingSign(ex, ez, KERB, b, side, 's:no') }
          else if (park > (busy(b) ? 70 : 130) && w > 2.1 && !banned(b)) {
            // A marked bay on a wide footpath, bikes in a row inside its lines: the only place they stand beside a road.
            const n = 5 + Math.floor(hash(i, c, 6) * 4), row = (k: number, o: number): P2 => { const f = k * 0.8 - (n * 0.8) / 2; return [b.x + b.rx * side * (half + o) + b.rz * f, b.z + b.rz * side * (half + o) - b.rx * f] }
            const along = (n * 0.8) / 2 + 1.2
            if (b.s > along && b.s < chain.length - along && Array.from({ length: n + 1 }, (_, k) => k).every((k) => [0.35, 1.2, 2.05].every((o) => { const [x, z] = row(k, o); return !net.covered(x, z, -1, 0.3) && gap(x, z) > 0.15 && free(x, z, 0.4) && !own(x, z) }))) {
              park = 0
              const white = tint('#e9e7df'), line = (p: P2, q: P2, wide: number) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = ((q[1] - p[1]) / l) * wide, v = (-(q[0] - p[0]) / l) * wide, y = KERB + 0.012; const four: [V, V, V, V] = [[p[0] - u, y, p[1] - v], [q[0] - u, y, q[1] - v], [q[0] + u, y, q[1] + v], [p[0] + u, y, p[1] + v]]; quad('dark', four, [[0, 0], [1, 0], [1, 1], [0, 1]], [white, white, white, white]); quad('dark', [four[3], four[2], four[1], four[0]], [[0, 0], [1, 0], [1, 1], [0, 1]], [white, white, white, white]) }
              for (let k = 0; k <= n; k++) line(row(k, 0.32), row(k, 2.1), 0.035)
              line(row(0, 2.1), row(n, 2.1), 0.035)
              for (let k = 0; k < n; k++) { const [x, z] = row(k + 0.5, 1.2); if (hash(k, i, c) < 0.82) bikes.push([x, z, wall + Math.PI + 0.12, Math.floor(hash(i, k, c) * 6), KERB]); claim(x, z, 0.5) }
              const [x, z] = row(n + 0.35, 0.45)
              if (!net.covered(x, z, -1, 0.2) && gap(x, z) > 0.2) parkingSign(x, z, KERB, b, side, 's:park')
            }
          } else if (hash(i, c, 7) < 0.1 && w > 1.2) { const [x, z] = spot(b, side, half + w - 0.3); if (free(x, z, 0.3) && gap(x, z) > 0.18) potted(x, z, KERB, i + c) }
          // Railing between footpath and traffic near the big crossings.
          if (big && w > 1.6 && look < 0.45 && Math.min(b.s, chain.length - b.s) > 9 && Math.min(b.s, chain.length - b.s) < 38 && free(...spot(b, side, half + 0.3), 0.2) && !(set.zebras?.(c) ?? []).some((q) => Math.abs(q - b.s) < 5)) railing(spot(a, side, half + 0.32), spot(b, side, half + 0.32), pick(['#1c1c1e', '#2f6b45', '#e8e6e0'], hash(c, 8)), false)
        } else if (guard(a, b, i, side)) continue
        else if (!own(mx, mz) && !works.dug(mx, mz, 2) && !wet(mx, mz, 7)) verge(a, b, i, side)
      }

      /** A barrier where the land falls away, a river runs beside the road, or outside a sharp bend in the country; nowhere else. */
      function guard(a: Station, b: Station, i: number, side: number) {
        if (cls < 1 && half < 2.2) return false
        const [px, pz] = spot(a, side, half + 0.5), [qx, qz] = spot(b, side, half + 0.5)
        if (own(px, pz) || works.dug(px, pz, 0.6) || works.dug(qx, qz, 0.6) || nearStop(qx, qz, 10) || Math.min(a.s, chain.length - b.s) < half + 3) return false
        const edge = [a, b].map((s) => edgeOf((o) => spot(s, side, o), half, ground(s.x, s.z)))
        const p = at0(i - 3), q = at0(i + 2), bend = cls >= 2 && !town(b.x, b.z, true) ? (p.rx * q.rz - p.rz * q.rx) * -side : 0
        if (bend < 0.3 && !edge.every((e) => e.low > (cls >= 2 ? 0.8 : 1.2) || (e.wet && e.low > -0.5))) return false
        if ([[px, pz], [qx, qz], [(px + qx) / 2, (pz + qz) / 2]].some(([x, z]) => gap(x, z) < 1.2 || net.covered(x, z, -1, 0.35))) return false
        barrier([px, pz], [qx, qz], i)
        return true
      }

      /** Where there is no footpath: weeds along the edge, a wall or a hedge round what lies behind, and trees. */
      function verge(a: Station, b: Station, i: number, side: number) {
        const run = Math.floor(b.s / 15), kind = hash(c * 1.7, run, side + 4), last = Math.floor(a.s / 15) !== run
        const reach = major ? 1.5 : 0.75
        const [px, pz] = spot(a, side, half + reach), [qx, qz] = spot(b, side, half + reach)
        if (!town(b.x, b.z, cls >= 3)) for (let k = 0; k < 2; k++) if (hash(i, k, c + side) < 0.55) { const [x, z] = spot(b, side, half + 0.35 + hash(k, i, c) * 0.8); if (gap(x, z) > 0.4 && !net.covered(x, z, -1, 0.2)) plants.grass.push([x, -0.06, z, 0.5 + hash(i, k) * 0.5]) }
        if (net.covered(px, pz, c, 0.6) || net.covered(qx, qz, c, 0.6)) return
        const deep = [1, 2.6, 4.6].every((d) => [a, b].every((s) => gap(...spot(s, side, half + reach + d)) > 1.4))
        const use = land.at(...spot(b, side, half + reach + 3))
        const what = fence[i]
        if (what) {
          const style = hash(c, side, 6), solidWall = what.kind === 'yard' || (what.kind === 'grounds' && style < 0.6), look = pick(solidWall && what.kind === 'grounds' ? WALLS.slice(0, 5) : WALLS, hash(c, side, 7)), tall = what.kind === 'yard' ? 1.35 + hash(c, side, 8) * 0.5 : 1.7
          const post = (x: number, z: number) => { place('post', x, -0.3, z, Math.atan2(-(qz - pz), qx - px), 0.34, (solidWall ? tall : 1.45) + 0.5, 0.34, '#d9d2c4'); place('box', x, (solidWall ? tall : 1.45) + 0.24, z, Math.atan2(-(qz - pz), qx - px), 0.44, 0.09, 0.44, '#b4aea2') }
          if (what.gate) {
            // A steel gate between two pillars, so a long wall is entered and not just broken.
            const t = Math.atan2(-(qz - pz), qx - px), l = Math.hypot(qx - px, qz - pz)
            post(px, pz); post(qx, qz)
            for (const f of [0.27, 0.73]) { const x = px + (qx - px) * f, z = pz + (qz - pz) * f; place('box', x, 0.85, z, t, l * 0.44, 1.5, 0.05, pick(['#2f5f8a', '#7a2f26', '#3a6b4a', '#4a4d52'], hash(c, side, 9))); for (const u of [-0.15, 0, 0.15]) place('box', x + (qx - px) * u, 0.85, z + (qz - pz) * u, t, 0.05, 1.56, 0.09, '#26282b') }
            for (const [x, y, z] of [[px, -0.3, pz], [qx, -0.3, qz], [qx, 1.6, qz], [px, -0.3, pz], [qx, 1.6, qz], [px, 1.6, pz]]) solid.push(x, y + ground(x, z), z)
          } else if (solidWall) freeWall([px, pz], [qx, qz], tall, look, 0.95)
          else railing([px, pz], [qx, qz], pick(['#1c1c1e', '#2f6b45', '#3a5f8a'], hash(c, side)))
          if (what.first) { post(px, pz); walls.push({ from: [px, pz], to: [qx, qz], long: what.long }) }
          if (what.last) post(qx, qz)
        }
        if (deep && gap(px, pz) > 0.5 && gap(qx, qz) > 0.5 && !nearStop(qx, qz) && !own(...spot(b, side, half + 5))) {
          if (use === 'field' && !last && kind < 0.3) { for (const f of [0, 0.5]) plants.shrub.push([px + (qx - px) * f, -0.1, pz + (qz - pz) * f, 1 + hash(i, f) * 0.6]) }
          if (tree > (major ? 13 : 21) + hash(i, c) * 8 && !bazaar(b.x, b.z)) {
            const [x, z] = spot(b, side, half + reach + 1.7)
            if (free(x, z, 2) && open(x, z, 1.3)) { tree = 0; plant(use === 'field' && kind < 0.4 ? 'poplar' : kind > 0.93 ? 'bamboo' : kind > 0.82 ? 'blossom' : kind > 0.72 ? 'jacaranda' : 'tree', x, z, -0.1, 1.1 + hash(i, c, 3) * 0.7); claim(x, z, 1.4) }
          }
        }
        if (major && lamp > 42 && town(b.x, b.z, cls >= 3)) { const [x, z] = spot(b, side, half + 0.6); if (gap(x, z) > 0.4 && !net.covered(x, z, -1, 0.3) && free(x, z, 0.4)) { lamp = 0; const t = Math.atan2(-b.rx * side, -b.rz * side); place('light', x, 0, z, t); place('lens', x, 0, z, t); built.poles.push([x, z]); claim(x, z, 0.5) } }
      }
    }

    function dividable(s: Station, i: number, d: number, [mate, seg]: P2) {
      const other = net.chains[mate], p = other.points, [x, z] = spot(s, 1, half + d / 2)
      if (d < 0.65 || wet(x, z, 2) || own(x, z) || works.dug(x, z, 1)) return false
      // Clear of the junctions at either end of both roads.
      const clear = (road: number, along: number) => [net.chains[road].a, net.chains[road].b].every((n, e) => net.nodes[n].links.length < 3 || (e ? net.chains[road].length - along : along) > Math.max(cutsOf(net, road, 1)[e], cutsOf(net, road, -1)[e], net.chains[road].half) + 7)
      let far = Math.hypot(p[seg][0] - x, p[seg][2] - z)
      for (let k = 1; k <= seg; k++) far += Math.hypot(p[k][0] - p[k - 1][0], p[k][2] - p[k - 1][2])
      if (!clear(c, s.s) || !clear(mate, far)) return false
      if ((set.zebras?.(c) ?? []).some((q) => Math.abs(q - s.s) < 5) || (set.zebras?.(mate) ?? []).some((q) => Math.abs(q - far) < 5)) return false
      // Straight here, and the other half coming the other way alongside.
      const before = at0(i - 2), after = at0(i + 2), dx = p[seg + 1][0] - p[seg][0], dz = p[seg + 1][2] - p[seg][2], l = Math.hypot(dx, dz) || 1
      if (before.rx * after.rx + before.rz * after.rz < 0.972 || (dx * s.rz - dz * s.rx) / l > -0.975) return false
      const beside = besideRoad(net, c), across = besideRoad(net, mate)
      return !net.covered(x, z, (o) => o === mate || beside(o) || across(o), d / 2 + 0.4)
    }

    /** Half of what lies between twin carriageways: the other road draws the other half. */
    function divider(a: Station, b: Station, da: number, db: number, i: number, ya: number, yb: number) {
      const y = Math.min(ya, yb), wa = da / 2, wb = db / 2, narrow = Math.min(da, db) < 1.3
      const [mx, mz] = spot(b, 1, half + wb)
      dividers.push([...spot(b, 1, half + wb), c])
      kerb(1, a, b, half, half, ya, yb, narrow ? ['#26262a', '#ece9e2'] : ['#e8b81c', '#26262a'])
      if (wa > EDGE) ribbon(narrow ? 'concrete' : 'lawn', 1, a, b, [half + EDGE, half + wa + 0.02], [half + EDGE, half + wb + 0.02], [ya, ya], [yb, yb], tint(narrow ? '#b9b4a9' : '#ffffff'), true)
      if (y < 0.1 || c > (net.nearest(...spot(b, 1, half + db + 0.6), 1)?.chain ?? -1)) return
      // Only one of the two sets out what stands on it, and nothing where the two tarmacs run together.
      if (net.covered(mx, mz, -1, -0.25) || net.covered(...spot(a, 1, half + wa), -1, -0.25)) return
      if (narrow) {
        for (const f of [0, 0.5]) {
          const x = a.x + (b.x - a.x) * f + a.rx * (half + wa), z = a.z + (b.z - a.z) * f + a.rz * (half + wa)
          for (let k = 0; k < 4; k++) place('drum', x, y + k * 0.2, z, 0, 0.17, 0.2, 0.17, k % 2 ? '#ece9e2' : '#26262a')
        }
        const [px, pz] = spot(a, 1, half + wa), l = Math.hypot(mx - px, mz - pz), t = Math.atan2(-(mz - pz), mx - px)
        for (const h of [0.34, 0.62]) place('box', (px + mx) / 2, y + h, (pz + mz) / 2, t, l, 0.045, 0.045, '#d8d6d0')
        if (i % 2) built.poles.push([mx, mz])
      } else {
        const g = hash(i, c, 12)
        if (i % 4 === 0 && db > 1.8) { plant(g < 0.3 ? 'poplar' : look < 0.5 ? 'jacaranda' : g < 0.5 ? 'blossom' : 'tree', mx, mz, 0.1, 0.95 + g * 0.4); claim(mx, mz, 0.6) }
        else if (i % 9 === 6) { const t = Math.atan2(b.rx, b.rz); for (const s of [0, Math.PI]) { place('light', mx, y, mz, t + s); place('lens', mx, y, mz, t + s) } built.poles.push([mx, mz]) }
        else if (g < 0.6) plants[g < 0.28 ? 'bougain' : 'shrub'].push([mx, 0.08, mz, 0.7 + g * 0.6])
        if (db > 1.9) for (let k = 0; k < 4; k++) { const f = hash(k, i, c), o = half + EDGE + 0.6 + hash(i, k, c) * Math.max(0, db - EDGE * 2 - 1.2); plants[k ? 'grass' : 'meadow'].push([a.x + (b.x - a.x) * f + a.rx * o, y - 0.06, a.z + (b.z - a.z) * f + a.rz * o, 0.6 + f * 0.3]) }
      }
    }
    yield
  }

  // ---------------------------------------------------------------- at the big crossings
  const umbrellas: P2[] = []
  for (const c of chains) for (const node of [net.chains[c].a, net.chains[c].b]) {
    const n = net.nodes[node], arms = n.links.filter((l) => (net.chains[l].cls ?? 0) >= 2 && net.chains[l].valley)
    if (!here(n.x, n.z) || arms.length < 3 || Math.min(...arms) !== c || own(n.x, n.z) || umbrellas.some(([x, z]) => Math.hypot(x - n.x, z - n.z) < 55)) continue
    // The nearest patch no road runs over, big enough for a policeman's umbrella.
    let at: P2 | null = null
    for (let r = 4; r < 18 && !at; r += 1.5) for (let k = 0; k < 12 && !at; k++) { const x = n.x + Math.cos(k * 0.524) * r, z = n.z + Math.sin(k * 0.524) * r; if (open(x, z, 1.7) && free(x, z, 1.6)) at = [x, z] }
    if (!at) continue
    const [x, z] = at
    umbrellas.push([x, z])
    for (let k = 0; k < 16; k++) { const s = (k * Math.PI) / 8; place('box', x + Math.sin(s) * 1.25, 0.1, z + Math.cos(s) * 1.25, s, 0.5, 0.22, 0.16, k % 2 ? '#e8b81c' : '#26262a') }
    place('drum', x, 0, z, 0, 2.5, 0.17, 2.5, '#b9b4a9')
    for (let k = 0; k < 3; k++) place('drum', x, 0.17 + k * 0.17, z, 0, 1.3, 0.17, 1.3, k % 2 ? '#c43a3a' : '#ece9e2')
    place('drum', x, 0.6, z, 0, 0.07, 2.3, 0.07, '#c9ccce')
    place('cone', x, 2.72, z, 0, 2.6, 0.6, 2.6, '#2a62a8')
    place('drum', x, 2.72, z, 0, 2.62, 0.05, 2.62, '#ece9e2')
    built.poles.push([x, z], [x + 0.6, z], [x - 0.6, z], [x, z + 0.6], [x, z - 0.6])
    claim(x, z, 2)
  }
  // ---------------------------------------------------------------- bus stops
  for (const [sx, sz] of land.stops) {
    if (!here(sx, sz)) continue
    const n = net.nearest(sx, sz, 1)
    if (!n || n.dist > 14) continue
    const p = net.chains[n.chain].points, a = p[n.i], b = p[n.i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
    let rx = -(b[2] - a[2]) / l, rz = (b[0] - a[0]) / l
    if ((sx - n.x) * rx + (sz - n.z) * rz < 0) { rx = -rx; rz = -rz }
    const back = [2.1, 1.5].find((o) => { const x = n.x + rx * (n.half + o), z = n.z + rz * (n.half + o); return !own(x, z) && [-1.8, 0, 1.8].every((u) => gap(x + rz * u, z - rx * u) > 0.55 && !net.covered(x + rz * u, z - rx * u, -1, 1)) && free(x, z, 1.7) })
    if (!back) continue
    const x = n.x + rx * (n.half + back), z = n.z + rz * (n.half + back), turn = Math.atan2(-rx, -rz), y = KERB
    const put = (part: Parameters<typeof place>[0], u: number, h: number, v: number, sx: number, sy: number, sz: number, colour: string) => place(part, x + u * Math.cos(turn) + v * Math.sin(turn), y + h, z - u * Math.sin(turn) + v * Math.cos(turn), turn, sx, sy, sz, colour)
    for (const u of [-1.7, 1.7]) for (const v of [-0.45, 0.5]) put('drum', u, 0, v, 0.08, 2.4, 0.08, '#8d9296')
    put('box', 0, 2.46, 0.1, 3.9, 0.09, 1.5, '#2a62a8')
    put('box', 0, 1.15, -0.48, 3.4, 1.5, 0.04, '#cfd6d8')
    put('box', 0, 2.62, 0.82, 2.2, 0.3, 0.05, '#e8b81c')
    put('bench', 0, 0, -0.15, 1.6, 1, 0.9, '#ffffff')
    built.poles.push([x, z], [x + rz * 1.6, z - rx * 1.6], [x - rz * 1.6, z + rx * 1.6])
    claim(x, z, 2)
  }
  yield

  // ---------------------------------------------------------------- hoardings, where the press has named them
  for (const [bx, bz, r] of BOARDS) {
    const wx = set.x + bx, wz = set.z + bz
    if (wx + r < x0 || wx - r > x1 || wz + r < z0 || wz - r > z1) continue
    // On roofs that face the main road.
    for (const h of set.houses) {
      const [px, pz] = h.p[0]
      if (!here(px, pz) || Math.hypot(px - wx, pz - wz) > r || h.p.length > 12 || own(px, pz) || quarterAt(bx, bz) === undefined && h.levels < 2) continue
      const d = dwelling(h, { net, houses: set.houses, x: set.x, z: set.z })
      if (d.cls < 2 || d.gap > 12 || d.levels.length < 3 || d.height > 24 || hash(d.seed, 83) > 0.22) continue
      const top = d.levels.filter((l) => l.role !== 'stair').at(-1)!, out = Math.max(...top.p.map(([x, z]) => x * d.nx + z * d.nz)), side = top.p.map(([x, z]) => x * d.nz - z * d.nx), mid = (Math.min(...side) + Math.max(...side)) / 2, wide = Math.min(8, Math.max(...side) - Math.min(...side) - 0.8)
      if (wide < 4) continue
      const x = d.nx * (out - 0.7) + d.nz * mid, z = d.nz * (out - 0.7) - d.nx * mid, turn = Math.atan2(d.nx, d.nz), y = d.levels.at(-1)!.role === 'stair' ? top.y1 : d.height
      pen.level = standing(h.p, ground)
      hoarding(x, z, turn, y + 1.25, wide, d.seed)
      for (const u of [-0.42, 0.42]) { const a = x + Math.cos(turn) * u * wide, b = z - Math.sin(turn) * u * wide; place('box', a, y + 0.7, b, turn, 0.1, 1.5, 0.1, '#43474b'); place('box', a - d.nx * 0.9, y + 1, b - d.nz * 0.9, turn, 0.07, 2.6, 0.07, '#43474b', 0.62) }
      pen.level = null
    }
    // And one on its own legs, on open ground beside the road.
    let stood = 0
    for (let k = 0; k < 60 && stood < 1; k++) {
      const a = k * 2.4, q = 14 + (k / 60) * (r - 14), x = wx + Math.cos(a) * q, z = wz + Math.sin(a) * q
      if (Math.abs(x - (x0 + x1) / 2) > 150 || Math.abs(z - (z0 + z1) / 2) > 150 || !open(x, z, 1.1)) continue
      const n = net.nearest(x, z, 1)
      if (!n || (net.chains[n.chain].cls ?? 0) < 2 || n.dist - n.half > 9) continue
      const p = net.chains[n.chain].points, u = [p[n.i + 1][0] - p[n.i][0], p[n.i + 1][2] - p[n.i][2]], turn = Math.atan2(n.x - x + u[0] * 0.35, n.z - z + u[1] * 0.35)
      stood++
      if (!here(x, z) || !free(x, z, 0.8)) continue
      pen.level = ground(x, z)
      hoarding(x, z, turn, 5.4, 7.5, Math.round(x * 3 + z))
      pen.level = null
      for (const o of [-1.9, 1.9]) { const [px, pz] = [x + Math.cos(turn) * o - Math.sin(turn) * 0.3, z - Math.sin(turn) * o - Math.cos(turn) * 0.3]; if (net.covered(px, pz, -1, 0.1) || gap(px, pz) < 0.2) continue; place('drum', px, -0.3, pz, 0, 0.26, 9.2, 0.26, '#5b5f63'); built.poles.push([px, pz]) }
      claim(x, z, 1)
    }
  }
  yield
  // ---------------------------------------------------------------- mapped walls, hedges, fences and trees
  const besideCampus = (x: number, z: number) => beside(x, z, 5.5, campus)
  for (const line of near) {
    // Piece by piece, then drawn as whole runs: short leftovers between houses are not built.
    const pieces: { p: [P2, P2]; ok: boolean }[] = []
    for (let i = 1; i < line.p.length; i++) {
      const a = line.p[i - 1], b = line.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 4))
      for (let k = 0; k < n; k++) {
        const p = [0, 1].map((e) => [a[0] + ((b[0] - a[0]) * (k + e)) / n, a[1] + ((b[1] - a[1]) * (k + e)) / n] as P2) as [P2, P2], mx = (p[0][0] + p[1][0]) / 2, mz = (p[0][1] + p[1][1]) / 2
        const tight = line.kind === 0 || line.kind === 2
        // A walled campus has its own wall drawn; the map's line of it would stand before it as a second one.
        pieces.push({ p, ok: !besideCampus(mx, mz) && [...p, [mx, mz] as P2].every(([x, z]) => (tight ? !own(x, z) && gap(x, z) > 0.14 && !net.covered(x, z, -1, 0.2) && !wet(x, z, 0.4) && !works.dug(x, z, 0.5) && !nearStop(x, z, 9) : open(x, z, 0.5))) })
      }
    }
    const size = (q: { p: [P2, P2] }) => Math.hypot(q.p[1][0] - q.p[0][0], q.p[1][1] - q.p[0][1])
    for (let i = 0; i < pieces.length; i++) {
      if (!pieces[i].ok) continue
      let j = i, long = size(pieces[i])
      while (j + 1 < pieces.length && pieces[j + 1].ok) long += size(pieces[++j])
      if (long >= (line.kind === 0 || line.kind === 2 ? 8 : 3)) for (let k = i; k <= j; k++) {
        const { p } = pieces[k], mx = (p[0][0] + p[1][0]) / 2, mz = (p[0][1] + p[1][1]) / 2
        if (!here(mx, mz)) continue
        if (line.kind === 0) {
          freeWall(p[0], p[1], 1.6, pick(WALLS.slice(0, 5), hash(line.p[0][0], line.p[0][1])))
          const t = Math.atan2(-(p[1][1] - p[0][1]), p[1][0] - p[0][0])
          for (const [x, z] of [...(k === i ? [p[0]] : []), ...(k === j ? [p[1]] : [])]) { place('post', x, -0.3, z, t, 0.34, 2.1, 0.34, '#d9d2c4'); place('box', x, 1.84, z, t, 0.44, 0.09, 0.44, '#b4aea2') }
          if (k === i) walls.push({ from: p[0], to: p[1], long })
        } else if (line.kind === 2) railing(p[0], p[1], '#4a5a52', false)
        else if (line.kind === 1) for (const f of [0.15, 0.5, 0.85]) plants.shrub.push([p[0][0] + (p[1][0] - p[0][0]) * f, -0.05, p[0][1] + (p[1][1] - p[0][1]) * f, 1.3])
        else if (k % 2 === 0 && free(mx, mz, 1.5)) { plant('tree', mx, mz, -0.1, 1.2 + hash(mx, mz) * 0.6); claim(mx, mz, 1.5) }
      }
      i = j
    }
  }
  const bare = (x: number, z: number) => OPEN_GROUNDS.some((ring) => inside(x - set.x, z - set.z, ring))
  for (const [x, z] of land.trees) if (here(x, z) && !bare(x, z) && open(x, z, 0.7) && free(x, z, 1)) { plant('tree', x, z, -0.1, 1.2 + hash(x, z) * 0.7); claim(x, z, 1.5) }
  yield

  // ---------------------------------------------------------------- open ground, by what it is used for
  const GRID = 7.5
  for (let gx = Math.floor(x0 / GRID); gx * GRID < x1; gx++) {
    for (let gz = Math.floor(z0 / GRID); gz * GRID < z1; gz++) {
      const h = (k: number) => hash(gx, gz, k), x = (gx + 0.2 + h(1) * 0.6) * GRID, z = (gz + 0.2 + h(2) * 0.6) * GRID
      if (!here(x, z) || set.own(x, z)) continue
      const g = gap(x, z)
      if (g < 0.9 || net.covered(x, z, -1, 1.1) || wet(x, z, 1.2) || works.dug(x, z, 1) || nearStop(x, z)) continue
      const flower = (n: number) => { for (let k = 0; k < n; k++) place('bush', x + Math.cos(k * 1.26) * 0.8, -0.12, z + Math.sin(k * 1.26) * 0.8, k, 1.1, 0.9, 1.1, pick(['#e58ab0', '#f2c24a', '#e8e2f0', '#d8506a', '#a98ae0'], h(60 + k))) }
      const roomy = open(x, z, 3.1) && free(x, z, 2.6), use: Use | 'yard' | 'country' = campus(x, z) || beside(x, z, 7, campus) || beside(x, z, 9) || beside(x, z, 20) ? 'grounds' : land.at(x, z) ?? (town(x, z) || g < 6 ? 'yard' : 'country')
      /** Grass over much of this cell, `n` patches of it; a few have flowers. */
      const tufts = (n: number, size: number) => { for (let k = 0; k < n; k++) { const u = x + (h(20 + k) - 0.5) * GRID * 1.1, v = z + (h(40 + k) - 0.5) * GRID * 1.1; if (gap(u, v) > 0.75 && [-2.5, 2.5].every((d) => land.at(u + d, v + d) === land.at(x, z) && land.at(u + d, v - d) === land.at(x, z)) && !net.covered(u, v, -1, 0.75) && !wet(u, v, 0.6)) plants[h(70 + k) < 0.13 ? 'meadow' : 'grass'].push([u, -0.09, v, size * (0.8 + h(80 + k) * 0.5)]) } }
      const tree = (chance: number, kind: Plant = 'tree', size = 1.2) => { if (h(3) < chance && g > 2 && free(x, z, 2.2) && !net.covered(x, z, -1, 2)) { plant(kind, x, z, -0.12, size + h(4) * 0.8); claim(x, z, 1.7); return true } return false }
      if (bare(x, z)) { if (h(3) < 0.4) tufts(5, 0.5) }
      else if (use === 'wood') { tree(0.75, h(5) < 0.12 ? 'bamboo' : h(5) > 0.93 ? 'jacaranda' : 'tree', 1.4); tufts(7, 1.15); if (h(6) < 0.4) plants.shrub.push([x + 2, -0.1, z + 1, 1 + h(7)]) }
      else if (use === 'park') {
        if (!tree(0.32, h(5) < 0.24 ? 'blossom' : h(5) < 0.42 ? 'jacaranda' : 'tree') && h(8) < 0.14) flower(5)
        else if (h(3) >= 0.32 && h(8) < 0.3) { for (let k = 0; k < 5; k++) plants.shrub.push([x + Math.cos(k * 1.26) * 0.7, -0.08, z + Math.sin(k * 1.26) * 0.7, 0.7 + h(k + 9) * 0.4]) }
        else if (roomy && h(8) > 0.88) { bench(x, z, h(9) * 6.28, 0); claim(x, z, 1.4) }
        tufts(14, 0.8)
      } else if (use === 'grass' || use === 'riverside') { tree(0.13, h(5) < 0.2 ? 'bamboo' : h(5) < 0.36 ? 'blossom' : 'tree'); tufts(14, 1.1); if (h(6) < 0.2) plants.shrub.push([x, -0.1, z, 0.9 + h(7)]) }
      else if (use === 'pond') { if (h(3) < 0.6) tufts(6, 1.3) }
      else if (use === 'field' || (use === 'country' && h(12) < 0.35)) {
        // Rows of vegetables, or young maize; the grown plots stand tall.
        const plot = hash(Math.floor((x + z * 0.3) / 17), Math.floor((z - x * 0.3) / 11))
        if (use === 'field' && plot < 0.75) { const tall = 0.7 + plot * 1.4, tone = pick(['#6f9a3a', '#86a944', '#4f7f34', '#a3a84a'], plot * 7); for (let k = 0; k < 24; k++) { const u = gx * GRID + ((k % 6) + 0.5) * 1.25, v = gz * GRID + (Math.floor(k / 6) + 0.5) * 1.87; if (gap(u, v) > 0.6 && !net.covered(u, v, -1, 0.7)) place('crop', u, -0.08, v, k, 1.2, tall * (0.8 + hash(k, gx) * 0.4), 1.2, tone) } }
        else tufts(12, 1)
        tree(0.03)
      } else if (use === 'pitch') { if (h(3) < 0.1 && roomy) for (const u of [-1.2, 1.2]) place('drum', x + u, 0, z, 0, 0.08, 1.9, 0.08, '#e8e6e0'); tufts(5, 0.6) }
      else if (use === 'parking') { if (roomy && h(3) < 0.62) { cars.push([x, z, Math.round(h(4)) * Math.PI + hash(Math.floor(x / 60), Math.floor(z / 60)) * 3, Math.floor(h(5) * 6), -0.03]); claim(x, z, 2.4); hardBox(x, z, 1.7) } else if (h(3) > 0.7) for (let k = 0; k < 5; k++) { const u = x + k * 0.75 - 1.5; if (open(u, z, 0.7) && free(u, z, 0.3)) { bikes.push([u, z, h(6) * 0.4, Math.floor(hash(k, gx, gz) * 6), -0.03]); claim(u, z, 0.35) } } }
      else if (use === 'grounds') { if (!tree(0.16, h(5) < 0.2 ? 'blossom' : h(5) < 0.34 ? 'jacaranda' : 'tree') && roomy && h(7) < 0.05) { bench(x, z, h(9) * 6.28, 0); claim(x, z, 1.4) } if (h(8) < 0.6) tufts(8, 0.75); if (h(8) > 0.93) flower(4) }
      else if (use === 'yard') yard(x, z, h, roomy, tufts, tree)
      else { tufts(12, 1.1); tree(0.1, h(5) < 0.25 ? 'bamboo' : 'tree'); if (h(6) < 0.25) plants.shrub.push([x, -0.1, z, 0.9 + h(7)]) }
    }
    if (gx % 2) yield
  }

  /** Metres from the edge of the nearest road */
  function offRoad(x: number, z: number) { const n = net.nearest(x, z, 1); return n ? n.dist - n.half : 99 }
  /** Solid as a low box, for a parked car. */
  function hardBox(x: number, z: number, r: number) { built.poles.push([x, z], [x + r * 0.5, z], [x - r * 0.5, z], [x, z + r * 0.5], [x, z - r * 0.5]) }

  /** The ground between houses: vegetables, building stuff, washing, a tree, a parked car, or weeds. */
  function yard(x: number, z: number, h: (k: number) => number, roomy: boolean, tufts: (n: number, size: number) => void, tree: (chance: number, kind?: Plant, size?: number) => boolean) {
    const k = h(10), turn = h(11) * 6.28, c = Math.cos(turn), s = Math.sin(turn)
    // Trodden earth in the bazaars; grass wherever people leave it be.
    const grass = (n: number, size: number) => { if (!bazaar(x, z) && noise(x / 17 + 3, z / 17) < 0.5) tufts(n, size) }
    if (!roomy) { if (k < 0.2) plants.shrub.push([x, -0.1, z, 0.7 + h(7) * 0.7]); else if (k < 0.27) plants.bougain.push([x, -0.1, z, 0.8 + h(7) * 0.5]); else if (k < 0.36 && gap(x, z) < 1.4) potted(x, z, -0.05, x); if (k > 0.45) grass(5, 0.7); return }
    if (k < 0.24) {
      // A kitchen garden behind a low edge of bricks.
      const w = 2.1, d = 1.9, at = (u: number, v: number): V => [x + u * c + v * s, 0.02, z - u * s + v * c], e = tint('#a98a68')
      quad('soil', [at(-w, d), at(w, d), at(w, -d), at(-w, -d)], [[0, 0], [w / 2.5, 0], [w / 2.5, d / 2.5], [0, d / 2.5]], [e, e, e, e])
      for (const [u, v, l, t] of [[0, d, w * 2, 0], [0, -d, w * 2, 0], [w, 0, d * 2, Math.PI / 2], [-w, 0, d * 2, Math.PI / 2]]) { const q = at(u, v); place('box', q[0], 0.06, q[2], turn + t, l, 0.16, 0.1, '#9a5a42') }
      const tone = pick(['#5f9a3a', '#86a944', '#3f7f3a', '#7fae52'], h(12))
      for (let i = 0; i < 30; i++) { const q = at(-w + 0.35 + (i % 6) * 0.7, -d + 0.35 + Math.floor(i / 6) * 0.8); place('crop', q[0], 0, q[2], i, 1.3, 0.7 + h(12) * 0.8, 1.3, tone) }
      claim(x, z, 2.6)
    } else if (k < 0.26 && offRoad(x, z) > 6) {
      // Bricks and sand where somebody is building, well back from the street and seldom.
      for (let i = 0; i < 4; i++) place('box', x, 0.14 + i * 0.28, z, turn, 2.2 - i * 0.08, 0.27, 0.95, i % 2 ? '#8e4b38' : '#9a5541')
      place('heap', x + 2.2 * c, -0.1, z - 2.2 * s, turn, 1.1, 1.1, 1, pick(['#d6c49a', '#a9a59c'], h(12)))
      for (let i = 0; i < 3; i++) place('sack', x - 1.7 * c + i * 0.4 * s, 0, z + 1.7 * s + i * 0.4 * c, i, 1, 1, 1, '#b5b2a8')
      hardBox(x, z, 1.4)
      claim(x, z, 2.7)
      grass(8, 0.8)
    } else if (k > 0.35 && k < 0.44) {
      const at = (u: number): P2 => [x + u * c, z - u * s]
      for (const u of [-1.7, 1.7]) { const [a, b] = at(u); place('drum', a, 0, b, 0, 0.07, 2, 0.07, '#a98a55'); built.poles.push([a, b]) }
      place('box', x, 1.95, z, turn, 3.4, 0.015, 0.015, '#d8d8d0')
      for (let i = 0; i < 6; i++) { const [a, b] = at(-1.4 + i * 0.55); place('flag', a, 1.95, b, turn, 1.6, 2.2 + hash(i, x) * 1.2, 1, pick(['#d8d4cc', '#8e4a42', '#3f627a', '#c9a24a', '#6a4a70', '#e8e6e0'], hash(i, z))) }
      claim(x, z, 2.2)
      grass(8, 0.75)
    } else if (k < 0.5 && offRoad(x, z) > 7) { cars.push([x, z, turn, Math.floor(h(12) * 6), -0.04]); hardBox(x, z, 1.7); claim(x, z, 2.5) }
    else if (k > 0.53 && k < 0.57 && offRoad(x, z) > 6) { for (let i = 0; i < 3; i++) { const a = x + i * 0.8 - 0.8; if (gap(a, z) > 0.7) bikes.push([a, z, h(13), Math.floor(hash(i, x) * 6), -0.04]) } claim(x, z, 1.7); grass(4, 0.7) }
    else if (k > 0.62 && k < 0.65 && offRoad(x, z) > 9 && gap(x, z) < 4) { place('tank', x, 0, z, 0, 1.2, 1.1, 1.2, pick(['#17181b', '#1f5a96'], h(12))); place('drum', x + 1.2, 0, z, 0, 0.45, 0.6, 0.45, '#c43a3a'); hardBox(x, z, 0.8); claim(x, z, 1.6); grass(8, 0.8) }
    else if (tree(bazaar(x, z) ? 0.05 : 0.5, h(5) < 0.08 ? 'bamboo' : h(5) < 0.24 ? 'blossom' : h(5) < 0.32 ? 'jacaranda' : 'tree', 1)) grass(10, 0.85)
    else if (bazaar(x, z)) { if (k > 0.8 && gap(x, z) < 1.4) potted(x, z, -0.05, x) }
    else { for (let i = 0; i < 3; i++) plants.shrub.push([x + Math.cos(i * 2.1) * 1.2, -0.1, z + Math.sin(i * 2.1) * 1.2, 0.8 + hash(i, x) * 0.8]); if (k > 0.85) plants.bougain.push([x, -0.1, z, 0.9 + h(7) * 0.5]); grass(12, 0.9) }
  }
  // ---------------------------------------------------------------- where people walk
  for (const run of strolls) {
    let line: P2[] = [], last = -1
    const end = () => { if (line.length > 3) paths.push({ line, up: run[0].w ? KERB : 0 }); line = []; last = -1 }
    for (const { at, side, half, w } of run) {
      // Down the middle of the pavement if it is clear, else to one side; a stretch blocked right across ends the path.
      const tries = w ? [0.55, 0.72, 0.4, 0.85, 0.28].map((f) => half + EDGE + (w - EDGE) * f) : [half - 0.4]
      if (last > 0) tries.unshift(last)
      const o = tries.find((o) => { const x = at.x + at.rx * o * side, z = at.z + at.rz * o * side; return gap(x, z) > 0.3 && !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < Math.min(q, 1.1) + 0.12) && !built.poles.some(([a, b]) => Math.hypot(a - x, b - z) < 0.42) })
      if (o === undefined) { end(); continue }
      last = o
      line.push([at.x + at.rx * o * side, at.z + at.rz * o * side])
    }
    end()
  }
  return { built, plants, bikes, cars, solid, paths, barriers, walls, dividers, boards }
}
