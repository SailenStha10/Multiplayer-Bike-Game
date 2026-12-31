// Real bridges that need more than a deck at street level. Bagmati Bridge, from Thapathali to
// Kupondole, stands clear of the river's bed on its piers, with the riverside tracks passing under
// it. At Bijulibazar the riverside road dips under all four decks beside the Dhobi Khola, and the
// outer two hang from arches. At Tinkune (toward Shantinagar) a riverside road passes under each end of
// the bridge, as mapped. At Kusunti the service road makes room for the ring bridge's columns. Lines are OpenStreetMap's; heights are estimates from photographs.
// Pure and deterministic.
import type { Chain, Network, RoadPoint } from './network'
import type { Valley } from './valley'

type P2 = [number, number]
const smooth = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c) }

export interface Lift {
  name: 'bagmati' | 'bagmati2' | 'dobi' | 'dobi2' | 'tinkune' | 'tinkune2' | 'tinwest' | 'tineast'
  /** Middle line, metres from the valley's middle */
  line: P2[]
  length: number
  half(s: number): number
  /** Height of the road above the sea of the game */
  level(s: number): number
  /** Between these it is off the ground at all */
  from: number; to: number
  /** Where the bridge itself ends and its walled approach begins (0: not a bridge) */
  deck: number
  dig: boolean
  /** A dipped road with a river on its right, where stone runs down to the water in place of a bank */
  bank?: boolean
}

/** Open ground under the ends of Tinkune's bridge: along its middle line, how far out to each side, and how high. */
export interface Yard { line: P2[]; from: number; to: number; half: number; y: number }

/** The arch bridges: which road runs over each, and how far along it the arch stands. */
export interface Arch { chain: number; from: number; to: number }
export interface Lifts { all: Lift[]; arches: Arch[]; yards: Yard[] }

/** Metres the riverside road dips at Bijulibazar, and the level of the stream beside it below the streets */
const DIP = 4.3
export const DOBI = { x: -3613, z: -40, water: 84.45 }

/** Ends of the roads concerned, as the map has them. */
const find = (net: Network, made: number[], valley: Valley, a: P2, b: P2) => {
  const off = (n: number, p: P2) => Math.hypot(net.nodes[n].x - valley.x - p[0], net.nodes[n].z - valley.z - p[1])
  return made.find((id) => { const c = net.chains[id]; return (off(c.a, a) < 4 && off(c.b, b) < 4) || (off(c.a, b) < 4 && off(c.b, a) < 4) })
}

export function layLifts(net: Network, made: number[], valley: Valley): Lifts {
  const none: Lifts = { all: [], arches: [], yards: [] }
  const get = (a: P2, b: P2) => find(net, made, valley, a, b)
  const measure = (c: Chain) => { c.length = c.points.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - c.points[i - 1][0], p[2] - c.points[i - 1][2]) : 0), 0) }
  const street = (x: number, z: number) => valley.ground(valley.x + x, valley.z + z)
  const point = ([x, z]: P2): RoadPoint => [valley.x + x, street(x, z), valley.z + z, 0]
  /** A line with a point every three metres. */
  const fine = (line: P2[]) => {
    const out = [line[0]]
    for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]) }
    return out
  }
  /** Curved through its points, so that a track bends as a track does. */
  const curve = (p: P2[]) => {
    const out: P2[] = [p[0]]
    for (let i = 1; i < p.length; i++) {
      const [a, b, c, d] = [p[Math.max(0, i - 2)], p[i - 1], p[i], p[Math.min(p.length - 1, i + 1)]]
      for (let k = 1; k <= 6; k++) { const t = k / 6; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)) as P2) }
    }
    return out
  }
  const lineOf = (c: Chain, back: boolean): P2[] => { const p = c.points.map((q): P2 => [q[0] - valley.x, q[2] - valley.z]); return back ? p.reverse() : p }
  /** Several roads end to end as one line, and how far along each of them starts. */
  const joined = (ids: number[], start: P2) => {
    let line: P2[] = [], end = start
    const spans: [number, boolean, number][] = []
    let run = 0
    for (const id of ids) {
      const c = net.chains[id], n = net.nodes[c.a], back = Math.hypot(n.x - valley.x - end[0], n.z - valley.z - end[1]) > 4
      const part = fine(lineOf(c, back))
      spans.push([id, back, run])
      line = line.length ? [...line, ...part.slice(1)] : part
      run = lengthOf(line)
      end = line[line.length - 1]
    }
    return { line, spans, length: run }
  }
  const lengthOf = (line: P2[]) => line.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0)
  /** Puts the roads of a lift at its heights, closely enough to follow its curves. */
  const settle = (lift: Lift, spans: [number, boolean, number][]) => {
    for (const [id, back, start] of spans) {
      const c = net.chains[id], line = fine(lineOf(c, back))
      let s = start
      const points = line.map((p, i): RoadPoint => { if (i) s += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]); return [valley.x + p[0], s >= lift.from && s < lift.to ? lift.level(s) : street(...p), valley.z + p[1], 0] })
      c.points = back ? points.reverse() : points
      c.grade = lift.name
      net.nodes[c.a].y = c.points[0][1]
      net.nodes[c.b].y = c.points[c.points.length - 1][1]
      measure(c)
    }
  }
  const far = (p: P2, q: P2) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 4
  const all: Lift[] = [], arches: Arch[] = [], yards: Yard[] = []

  // ---- Bagmati Bridge ----
  const old = get([-4802, 117], [-4705, -6]), oldUp = get([-4825, 160], [-4802, 117]), young = get([-4692, 3], [-4792, 131]), youngUp = get([-4792, 131], [-4813, 213])
  const north = get([-4701, 25], [-4882, -153]), east = get([-4701, 25], [-4487, 227]), south = get([-4814, 102], [-4745, 154])
  if ([old, oldUp, young, youngUp, north, east, south].every((c) => c !== undefined)) {
    // The tracks along the river go under the deck where the bed lies low, not over it at its ends.
    const meet: P2 = [-4713, 60]
    const a = net.chains[north!], b = net.chains[east!], c = net.chains[south!]
    const keep = (q: Chain, back: boolean, from: P2) => { const l = lineOf(q, back), i = l.reduce((m, p, k) => (Math.hypot(p[0] - from[0], p[1] - from[1]) < Math.hypot(l[m][0] - from[0], l[m][1] - from[1]) ? k : m), 0); return l.slice(i) }
    const put = (q: Chain, line: P2[], back: boolean) => { q.points = (back ? line.slice().reverse() : line).map(point); measure(q) }
    const [aBack, bBack, cBack] = [a, b, c].map((q, i) => far([q.points[0][0] - valley.x, q.points[0][2] - valley.z], i < 2 ? [-4701, 25] : [-4814, 102]))
    put(a, [...curve([meet, [-4727, 55], [-4741, 44], [-4750, 27], [-4757, 5], keep(a, aBack, [-4775, -35])[0]]), ...keep(a, aBack, [-4775, -35]).slice(1)], aBack)
    put(b, [...curve([meet, [-4705, 73], keep(b, bBack, [-4697, 88])[0]]), ...keep(b, bBack, [-4697, 88]).slice(1)], bBack)
    const node = net.nodes[aBack ? a.b : a.a]
    Object.assign(node, { x: valley.x + meet[0], z: valley.z + meet[1], y: street(...meet) })
    const [first, last] = [[net.nodes[cBack ? c.b : c.a]], [net.nodes[cBack ? c.a : c.b]]].map(([n]): P2 => [n.x - valley.x, n.z - valley.z])
    put(c, curve([first, [-4803, 93], [-4791, 88], [-4779, 88], [-4766, 96], [-4755, 111], [-4748, 132], last]), cBack)

    for (const [name, ids, start, w0, w1] of [['bagmati', [old!, oldUp!], [-4705, -6], 4.5, 4.5], ['bagmati2', [young!, youngUp!], [-4692, 3], 3.5, 4.5]] as [Lift['name'], number[], P2, number, number][]) {
      const { line, spans, length } = joined(ids, start), deck = spans[1][2]
      const at = along(line), ground = (s: number) => street(...at(s)), base = ground(0)
      // Up from Thapathali, level over the river, and a little down to meet the rise of Kupondole.
      const deckAt = (s: number) => base + 1.45 * smooth(s / 58) - 0.45 * smooth((s - 105) / 52)
      let to = deck
      while (to < length - 1 && ground(to) < deckAt(to) + 0.7) to += 0.5
      const level = (s: number) => {
        const g = ground(s), d = deckAt(s)
        if (s < deck - 12) return d
        // Eased over the last few metres on to the street that climbs past it.
        const soft = (g + d + Math.sqrt((g - d) ** 2 + 0.16)) / 2, k = smooth((s - deck + 12) / 12) * (1 - smooth((s - to + 8) / 8))
        return s > to - 8 ? g + (soft - g) * (1 - smooth((s - to + 8) / 8)) : d + (soft - d) * k
      }
      const lift: Lift = { name, line, length, half: (s) => w0 + (w1 - w0) * smooth((s - deck - 2) / 14), level, from: 0, to, deck, dig: false }
      all.push(lift)
      settle(lift, spans)
    }
  }

  // ---- Bijulibazar ----
  const up = get([-3602, -123], [-3600, -65]), under = get([-3600, -65], [-3607, -5]), on = get([-3607, -5], [-3603, 12]), down = get([-3603, 12], [-3627, 143]), slip = get([-3603, 12], [-3593, -12])
  const south2 = get([-3593, -12], [-3646, -42]), north2 = get([-3628, -67], [-3579, -41])
  if ([up, under, on, down, slip, south2, north2].every((c) => c !== undefined)) {
    const { line, spans, length } = joined([up!, under!, on!, down!], [-3602, -123])
    const at = along(line), ground = (s: number) => street(...at(s)), a = spans[1][2] + 1, b = spans[1][2] + 54.5
    const rise = (s: number) => -DIP * Math.min(smooth((s - a + 50) / 50), smooth((b + 43 - s) / 43))
    const lift: Lift = { name: 'dobi', line, length, half: () => net.chains[under!].half, level: (s) => ground(s) + rise(s), from: a - 50, to: b + 43, deck: 0, dig: true, bank: true }
    all.push(lift)
    settle(lift, spans)
    // The slip road up to the bridge leaves the dip level with it, then climbs by itself.
    const j = joined([slip!], [-3603, 12]), at2 = along(j.line), foot = spans[3][2]
    const own = (s: number) => { const [x, z] = at2(s); let q = foot, best = Infinity; for (let k = foot - 30; k <= foot; k += 0.5) { const [u, w] = at(k), d = Math.hypot(u - x, w - z); if (d < best) { best = d; q = k } } return { d: best, q } }
    let apart = 0
    while (apart < j.length && own(apart).d < 3) apart += 0.5
    const start = rise(own(apart).q), climb = (s: number) => { const t = Math.max(0, Math.min(1, (s - apart) / (j.length - 1.5 - apart))); return t * 0.75 + smooth(t) * 0.25 }
    const second: Lift = { name: 'dobi2', line: j.line, length: j.length, half: () => net.chains[slip!].half, level: (s) => (s < apart ? lift.level(own(s).q) : street(...at2(s)) + start * (1 - climb(s))), from: 0, to: j.length - 1, deck: 0, dig: true }
    all.push(second)
    settle(second, j.spans)
    // Where they meet, at the lower of the two.
    net.nodes[net.chains[slip!].a === net.chains[on!].b || net.chains[slip!].a === net.chains[on!].a ? net.chains[slip!].a : net.chains[slip!].b].y = lift.level(spans[3][2])
    const long = 50.4
    arches.push({ chain: south2!, from: 7.6, to: 7.6 + long }, { chain: north2!, from: 0.4, to: 0.4 + long })
    // The road down the western bank keeps clear of the arch's foot.
    const west = get([-3652, -46], [-3636, 39])
    if (west !== undefined) {
      const c = net.chains[west], back = far([c.points[0][0] - valley.x, c.points[0][2] - valley.z], [-3652, -46]), l = lineOf(c, back), i = l.findIndex((p) => p[1] > -8)
      c.points = curve([l[0], [-3654, -38], [-3652.5, -28], [-3647, -15], l[i]]).concat(l.slice(i + 1)).map(point)
      if (back) c.points.reverse()
      measure(c)
    }
  }

  // ---- Tinkune, to Shantinagar ----
  const n1 = get([-2140, 380], [-2035, 407]), n2 = get([-2035, 407], [-2004, 413]), s1 = get([-2142, 387], [-2037, 414]), s2 = get([-2037, 414], [-2006, 420])
  const westRoad = get([-2137, 419], [-2113, 360]), eastRoad = get([-2037, 380], [-2063, 423]), bankRoad = get([-2063, 423], [-2119, 499]), link = get([-2063, 423], [-2010, 433])
  if ([n1, n2, s1, s2, westRoad, eastRoad, bankRoad, link].every((c) => c !== undefined)) {
    const north3 = joined([n1!, n2!], [-2140, 380]), south3 = joined([s1!, s2!], [-2142, 387]), end = Math.min(north3.length, south3.length) - 1, deck = north3.spans[1][2]
    for (const c of [n1!, s1!]) net.chains[c].half = 3.3
    const [nat, sat] = [along(north3.line), along(south3.line)], middle = Array.from({ length: Math.floor(end / 3) + 1 }, (_, i): P2 => { const [a, b] = [nat(i * 3), sat(i * 3)]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] })
    const at = along(middle), g0 = street(...at(0)), g1 = street(...at(end))
    /** A little downhill to the river, then down to the street at Shantinagar's end. */
    const plane = (s: number) => { const d = g0 - 0.8 * smooth(s / 90); return s < 88 ? d : g0 - 0.8 - (g0 - 0.8 - g1) * smooth((s - 88) / (end - 88)) }
    for (const [name, j] of [['tinkune', north3], ['tinkune2', south3]] as const) {
      const own = along(j.line), level = (s: number) => { const k = smooth(s / 15) * smooth((end - s) / 20), g = street(...own(s)); return g + (plane(s) - g) * k }
      const c = net.chains[j.spans[0][0]], d = net.chains[j.spans[1][0]]
      const lift: Lift = { name, line: j.line, length: j.length, half: (s) => c.half + (d.half - c.half) * smooth((s - deck) / 6), level, from: 0, to: end, deck, dig: false }
      all.push(lift)
      settle(lift, j.spans)
    }
    // The two roads along the river, drawn in to its banks and down under the decks. The eastern one meets the
    // road beside the river a little further on, for the sake of its slope.
    const meet: P2 = [-2071, 434], put = (id: number, line: P2[], start: P2) => { const c = net.chains[id], back = far([net.nodes[c.a].x - valley.x, net.nodes[c.a].z - valley.z], start); c.points = (back ? line.slice().reverse() : line).map(point); measure(c) }
    const own = (n: number): P2 => [net.nodes[n].x - valley.x, net.nodes[n].z - valley.z]
    const [w, e, b, l] = [westRoad!, eastRoad!, bankRoad!, link!].map((id) => net.chains[id]), nodeAt = (c: Chain, p: P2) => (far(own(c.a), p) ? c.b : c.a)
    const joint = nodeAt(e, [-2063, 423]), bank = lineOf(b, nodeAt(b, [-2063, 423]) === b.b), linkLine = lineOf(l, nodeAt(l, [-2063, 423]) === l.b)
    put(link!, [...curve([meet, [-2061, 429.5], [-2051, 426.6], linkLine.find((p) => p[0] > -2044)!]), ...linkLine.filter((p) => p[0] > -2044).slice(1)], [-2063, 423])
    put(bankRoad!, [meet, ...bank.filter((p) => p[1] > 438)], [-2063, 423])
    const wLine = curve([own(nodeAt(w, [-2137, 419])), [-2124, 412.5], [-2113, 403], [-2101.5, 389.5], [-2099, 376], [-2105, 365], own(nodeAt(w, [-2113, 360]))])
    const eLine = curve([own(nodeAt(e, [-2037, 380])), [-2043.5, 387.5], [-2053, 395.5], [-2062, 405.5], [-2068, 418], meet])
    put(westRoad!, wLine, [-2137, 419])
    put(eastRoad!, eLine, [-2037, 380])
    Object.assign(net.nodes[joint], { x: valley.x + meet[0], z: valley.z + meet[1], y: street(...meet) })
    for (const [name, id, line, flat, y0, y1] of [['tinwest', westRoad!, wLine, 10.5, 15, 52], ['tineast', eastRoad!, eLine, 10.5, 74, 96.5]] as [Lift['name'], number, P2[], number, number, number][]) {
      const j = joined([id], line[0]), own2 = along(j.line)
      let mid = 0, under = 0, best = Infinity
      for (let s = 0; s < j.length; s += 0.5) for (let k = 10; k < 100; k += 0.5) { const [p, q] = [own2(s), at(k)], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best) { best = d; mid = s; under = k } }
      // Room for a van, the girders' depth and the slab.
      const low = plane(under) - 4.02, ease = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * 0.55 + smooth(c) * 0.45 }
      const lift: Lift = { name, line: j.line, length: j.length, half: () => net.chains[id].half, from: 0.5, to: j.length - 0.5, deck: 0, dig: true, bank: true,
        level: (s) => { const g = street(...own2(s)); return g + (low - g) * Math.min(ease(s / (mid - flat)), ease((j.length - s) / (j.length - mid - flat))) } }
      all.push(lift)
      settle(lift, j.spans)
      yards.push({ line: middle, from: y0, to: y1, half: flat, y: low })
    }
  }

  // ---- Kusunti: the service road gives way a little, so that the ring bridge's columns have a divider to stand in ----
  const serviceA = get([-5101, 2755], [-5185, 2724]), serviceB = get([-5185, 2724], [-5370, 2664]), lane = get([-5185, 2724], [-5192, 2741])
  if (serviceA !== undefined && serviceB !== undefined && lane !== undefined) {
    const move = ([x, z]: P2): P2 => { const k = 1.7 * Math.min(smooth((x + 5262) / 72), smooth((-5106 - x) / 30)); return [x - 0.31 * k, z + 0.95 * k] }
    for (const id of [serviceA, serviceB]) { const c = net.chains[id]; c.points = fine(lineOf(c, false)).map(move).map(point); measure(c) }
    const node = far([net.nodes[net.chains[lane].a].x - valley.x, net.nodes[net.chains[lane].a].z - valley.z], [-5185, 2724]) ? net.chains[lane].b : net.chains[lane].a, p = move([net.nodes[node].x - valley.x, net.nodes[node].z - valley.z]), c = net.chains[lane]
    Object.assign(net.nodes[node], { x: valley.x + p[0], y: street(...p), z: valley.z + p[1] })
    c.points[node === c.a ? 0 : c.points.length - 1] = point(p)
    measure(c)
  }
  return all.length ? { all, arches, yards } : none
}

/** The spot so far along a line. */
export function along(line: P2[]) {
  const run = [0]
  for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  return (s: number): P2 => {
    let i = 1
    while (i < line.length - 1 && run[i] < s) i++
    const t = Math.max(0, Math.min(1, (s - run[i - 1]) / (run[i] - run[i - 1] || 1))), a = line[i - 1], b = line[i]
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  }
}
