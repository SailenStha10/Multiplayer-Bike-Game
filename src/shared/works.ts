// Where the valley's ground is dug out or built over: river channels between their banks, the
// Kalanki underpass and the Gwarko flyover. `valley.ground` stays the level that streets lie on;
// this says how far the land goes down below it, and where a road leaves it. Pure and deterministic.
import { DOBI } from './lifts'
import type { Chain, Network, RoadPoint } from './network'
import type { Valley, ValleyData } from './valley'
import { outside, PADS, padsNear } from './pads'

type P2 = [number, number]
const smooth = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c) }

// ---------------------------------------------------------------- the two great crossings
/**
 * Middle lines from OpenStreetMap, in metres from the valley's middle. Kalanki: four lanes, 800 m
 * with its approaches, map height limit 5 m. Gwarko: 576 m, deck 16.4 m wide, a little over 6 m
 * clear beneath. Slopes, beams and the length of the covered part are estimates from photographs.
 */
export interface Grade {
  name: 'kalanki' | 'gwarko'
  line: P2[]
  /** Half the width between its walls */
  half: number
  /** Metres above (or below) the street at a distance along the line */
  rise(s: number): number
  /** Between these it is off the ground at all */
  from: number; to: number
  /** Covered over (Kalanki), or standing free on its piers (Gwarko) */
  open: P2
  length: number
}
const lengthOf = (line: P2[]) => line.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0)
export const LANE = 3.95
export const KALANKI: Grade = (() => {
  const line: P2[] = [[-8025, -7], [-8047.7, -45], [-8101.2, -131.5], [-8178.7, -258.6], [-8196.4, -296], [-8204.5, -320], [-8210.4, -349], [-8217.4, -427], [-8220, -468.6], [-8224.2, -562.5], [-8227.5, -659], [-8233.8, -765.4]]
  const length = lengthOf(line)
  // The covered part lies under the junction, 368 m north of the southern end as the road runs.
  const middle = 408, deep = 6.3
  return { name: 'kalanki', line, half: 8.4, length, from: 60, to: length - 45, open: [middle - 27, middle + 27],
    rise: (s) => (s < 60 || s > length - 45 ? 0 : -deep * Math.min(smooth((s - 60) / (middle - 75 - 60)), smooth((length - 45 - s) / (length - 45 - middle - 75)))) }
})()
export const GWARKO: Grade = (() => {
  const line: P2[] = [[-2694, 2213.3], [-3120.4, 2469], [-3148.2, 2488.5], [-3180.2, 2515.6], [-3215.4, 2553.6], [-3240, 2586], [-3439.6, 2858], [-3489, 2925.7]]
  const length = lengthOf(line), middle = lengthOf(line.slice(0, 6)), high = 7.4
  return { name: 'gwarko', line, half: 8.2, length, from: middle - 343, to: middle + 208, open: [middle - 18.1, middle + 18.1],
    rise: (s) => high * Math.min(smooth((s - middle + 343) / 320), smooth((middle + 208 - s) / 185)) }
})()
export const GRADES = [KALANKI, GWARKO]

/** How far along a line a spot is, and how far to its right (negative: left). */
export function along(line: P2[], x: number, z: number) {
  let best = Infinity, s = 0, o = 0, run = 0, end = false
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz)
    const t = ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l), c = Math.max(0, Math.min(1, t)), px = a[0] + dx * c, pz = a[1] + dz * c, d = Math.hypot(x - px, z - pz)
    if (d < best) { best = d; s = run + l * c; o = (x - a[0]) * (-dz / l) + (z - a[1]) * (dx / l) >= 0 ? d : -d; end = (i === 1 && t < 0) || (i === line.length - 1 && t > 1) }
    run += l
  }
  return { s, o, d: best, end }
}
/** The spot `o` metres right of the line, `s` along it, and which way it runs there. */
export function spotAt(line: P2[], s: number, o = 0) {
  let i = 1
  for (; i < line.length - 1; i++) { const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); if (s <= l) break; s -= l }
  const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l
  // Turned gradually at the corners, so that walls beside the line stay whole.
  let nx = -uz, nz = ux
  const blend = (c: P2, d: P2, w: number) => { const m = Math.hypot(d[0] - c[0], d[1] - c[1]); nx = nx * (1 - w) - ((d[1] - c[1]) / m) * w; nz = nz * (1 - w) + ((d[0] - c[0]) / m) * w }
  const REACH = Math.min(12, l / 2)
  if (s < REACH && i > 1) blend(line[i - 2], a, 0.5 * (1 - s / REACH))
  else if (l - s < REACH && i < line.length - 1) blend(b, line[i + 1], 0.5 * (1 - (l - s) / REACH))
  const n = Math.hypot(nx, nz)
  return { x: a[0] + ux * s + (nx / n) * o, z: a[1] + uz * s + (nz / n) * o, ux: nz / n, uz: -nx / n }
}

/** Lays the roads of the two crossings on their slopes, and draws the service roads clear of them. */
export function gradeRoads(net: Network, made: number[], valley: Valley) {
  for (const g of GRADES) {
    const xs = g.line.map((p) => p[0]), zs = g.line.map((p) => p[1])
    const box = [Math.min(...xs) - 60, Math.min(...zs) - 140, Math.max(...xs) + 60, Math.max(...zs) + 60]
    const shift = (c: Chain, move: (x: number, z: number) => RoadPoint | null) => {
      for (const p of c.points) { const q = move(p[0] - valley.x, p[2] - valley.z); if (q) [p[0], p[1], p[2]] = q }
      for (const [n, p] of [[c.a, c.points[0]], [c.b, c.points[c.points.length - 1]]] as const) Object.assign(net.nodes[n], { x: p[0], y: p[1], z: p[2] })
      c.length = c.points.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - c.points[i - 1][0], p[2] - c.points[i - 1][2]) : 0), 0)
    }
    const near = made.filter((id) => net.chains[id].points.some((p) => { const x = p[0] - valley.x, z = p[2] - valley.z; return x > box[0] && x < box[2] && z > box[1] && z < box[3] }))
    const main = near.filter((id) => {
      const c = net.chains[id]
      const on = c.points.map((p) => along(g.line, p[0] - valley.x, p[2] - valley.z))
      return c.cls === 5 && c.oneway && c.half < 6.1 && on.every((a) => a.d < 8.5 || a.end) && on.some((a) => !a.end && a.s > g.from && a.s < g.to)
    })
    for (const id of main) {
      const c = net.chains[id]
      c.half = Math.min(c.half, LANE)
      c.grade = g.name
      // Which side of the middle this carriageway keeps to, the whole way.
      const side = Math.sign(c.points.reduce((s, p) => s + along(g.line, p[0] - valley.x, p[2] - valley.z).o, 0)) || 1
      shift(c, (x, z) => {
        const a = along(g.line, x, z)
        if (a.end || a.s < 25 || a.s > g.length - 25) return null
        const p = spotAt(g.line, a.s, side * (LANE + 0.1)), mid = spotAt(g.line, a.s)
        const y = g.rise(a.s) ? valley.ground(valley.x + mid.x, valley.z + mid.z) + g.rise(a.s) : valley.ground(valley.x + p.x, valley.z + p.z)
        return [valley.x + p.x, y, valley.z + p.z, 0]
      })
    }
    // What runs beside it is moved out past its walls; what crosses it stays.
    for (const id of near) {
      const c = net.chains[id]
      if (main.includes(id)) continue
      const sides = c.points.map((p) => along(g.line, p[0] - valley.x, p[2] - valley.z)).filter((a) => !a.end && a.s > g.from && a.s < g.to)
      if (!sides.length || (sides.some((a) => a.o > 2) && sides.some((a) => a.o < -2))) continue
      const parallel = sides[sides.length - 1].s - sides[0].s
      if (Math.abs(parallel) < 12) continue
      shift(c, (x, z) => {
        const a = along(g.line, x, z), clear = g.half + 0.9 + c.half
        if (a.end || a.s < g.from || a.s > g.to || Math.abs(a.o) >= clear || Math.abs(g.rise(a.s)) < 0.15) return null
        const p = spotAt(g.line, a.s, Math.sign(a.o) * clear)
        return [valley.x + p.x, valley.ground(valley.x + p.x, valley.z + p.z), valley.z + p.z, 0]
      })
    }
  }
}

// ---------------------------------------------------------------- rivers
/** One place along a river: its middle, which way it runs, the water's level, its edges and the tops of its banks. */
export interface Station {
  x: number; z: number; ux: number; uz: number; y: number
  /** Metres from the middle to the water's edge and to the top of the bank: left, right */
  wet: P2; top: P2
  /** The bank is open here, where another river comes in */
  mouth: [boolean, boolean]
}
export interface River { half: number; at: Station[] }
/** Banks climb over this distance; the water lies about this far below the streets. */
export const BANK_RUN = 4.2, BELOW = 2.7
/** Ground beside the bank that is built up level again, for the coarse land falls away under it */
export const APRON = 5.8
/** The Bagmati at Pashupatinath has its own modelled banks, ghats and bridges. */
const MODELLED: [number, number, number, number][] = [[-1960, -2580, -1480, -1990]]

/** Where a road goes over a river. */
export interface Span { chain: number; /** Points of the chain between which the deck runs */ a: P2; b: P2; half: number; river: number; /** The road's own way across, every few metres */ line: P2[] }
/** A road beside dug ground, where the land's four-metre steps sag under it: it needs a floor of its own. */
export interface Verge { line: P2[]; half: number }

export function layRivers(data: ValleyData, net: Network, valley: Valley): River[] {
  const out: River[] = []
  for (const row of data.water ?? []) {
    const half = row[0] / 10
    let line: P2[] = []
    for (let i = 1; i < row.length; i += 2) line.push([valley.x + row[i] / 10, valley.z + row[i + 1] / 10])
    const STEP = 8, fine: P2[] = [line[0]]
    let need = STEP
    for (let i = 1; i < line.length; i++) {
      let [ax, az] = line[i - 1]
      const [bx, bz] = line[i]
      for (let l = Math.hypot(bx - ax, bz - az); l >= need; l = Math.hypot(bx - ax, bz - az)) { ax += ((bx - ax) * need) / l; az += ((bz - az) * need) / l; fine.push([ax, az]); need = STEP }
      need -= Math.hypot(bx - ax, bz - az)
    }
    if (fine.length < 4) continue
    // Corners of the map's line are rounded, or the inner bank would fold over itself.
    for (let pass = 0; pass < 5; pass++) for (let i = 1; i < fine.length - 1; i++) for (const k of [0, 1] as const) fine[i][k] = fine[i][k] * 0.5 + (fine[i - 1][k] + fine[i + 1][k]) * 0.25
    line = fine
    /** How far the water may reach to one side before a road that runs along it. */
    const roomAt = (x: number, z: number, ux: number, uz: number, sign: number, most: number) => {
      let room = most
      for (const o of [0.12, 0.4, 0.7, 1]) {
        const n = net.nearest(x - uz * sign * o * most, z + ux * sign * o * most, 1)
        if (!n) continue
        const c = net.chains[n.chain], p = c.points[n.i], q = c.points[n.i + 1], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1
        if (c.over || Math.abs((q[0] - p[0]) * ux + (q[2] - p[2]) * uz) / l < 0.7) continue
        const across = (n.x - x) * -uz * sign + (n.z - z) * ux * sign
        if (across > -1.5) room = Math.min(room, across - c.half - 0.9)
      }
      return room
    }
    const way = (i: number) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    }
    const full = half + BANK_RUN
    // The map draws roads and rivers thinner than they are. Where a road runs along the bank it
    // keeps its ground, and the river is moved over from it if the other side is free.
    for (let pass = 0; pass < 2; pass++) {
      const move = line.map(([x, z], i) => {
        const [ux, uz] = way(i), left = roomAt(x, z, ux, uz, -1, full * 1.8), right = roomAt(x, z, ux, uz, 1, full * 1.8)
        return left < full && right > left ? Math.min(full - left, (right - left) / 2) : right < full && left > right ? -Math.min(full - right, (left - right) / 2) : 0
      })
      for (let k = 0; k < 3; k++) for (let i = 1; i < move.length - 1; i++) move[i] = (move[i - 1] + move[i] * 2 + move[i + 1]) / 4
      line = line.map(([x, z], i) => { const [ux, uz] = way(i); return i && i < line.length - 1 ? [x - uz * move[i], z + ux * move[i]] : [x, z] })
    }
    let level = Infinity
    const at = line.map(([x, z], i): Station => {
      const [ux, uz] = way(i), here = valley.ground(x, z)
      const low = Math.max(here - 2, Math.min(...[-half - 3, 0, half + 3].map((o) => valley.ground(x - uz * o, z + ux * o))))
      // Never uphill, but for where the survey would leave the water at the bottom of a pit.
      level = Math.max(Math.min(level, low - BELOW), low - 5.2)
      const top = [-1, 1].map((sign) => Math.max(3, roomAt(x, z, ux, uz, sign, full))) as P2
      return { x, z, ux, uz, y: level, wet: [half, half], top, mouth: [false, false] }
    })
    for (const side of [0, 1] as const) {
      const low = at.map((_, i) => Math.min(...at.slice(Math.max(0, i - 2), i + 3).map((s) => s.top[side])))
      at.forEach((s, i) => {
        s.top[side] = (low[Math.max(0, i - 1)] + low[i] + low[Math.min(low.length - 1, i + 1)]) / 3
        s.wet[side] = Math.max(1, s.top[side] - Math.min(BANK_RUN, s.top[side] * 0.55))
      })
    }
    out.push({ half, at })
  }
  // A river ends level with the one it runs into, and the bank there is left open.
  out.forEach((r) => out.forEach((o) => {
    if (o === r) return
    const last = r.at[r.at.length - 1]
    for (const s of o.at) {
      const d = Math.hypot(s.x - last.x, s.z - last.z)
      if (d > o.half + 14) continue
      for (let i = r.at.length - 1, y = s.y; i >= 0 && r.at[i].y > y; i--, y += 0.35) r.at[i].y = Math.max(y, valley.ground(r.at[i].x, r.at[i].z) - 6)
      break
    }
  }))
  // Every station by the 40 m square it lies in: a mouth is only looked for close by.
  const grid = new Map<number, { q: Station; r: River }[]>(), cell = (x: number, z: number) => Math.floor(x / 40) * 100003 + Math.floor(z / 40)
  for (const r of out) for (const q of r.at) { const k = cell(q.x, q.z); (grid.get(k) ?? grid.set(k, []).get(k)!).push({ q, r }) }
  out.forEach((r) => r.at.forEach((s) => ([0, 1] as const).forEach((side) => {
    const o = (side ? 1 : -1) * (s.wet[side] + s.top[side]) / 2, x = s.x - s.uz * o, z = s.z + s.ux * o
    s.mouth[side] = [-40, 0, 40].some((i) => [-40, 0, 40].some((j) => grid.get(cell(x + i, z + j))?.some(({ q, r: other }) => {
      if (other === r) return false
      if (Math.abs(q.x - x) > 40 || Math.abs(q.z - z) > 40) return false
      const a = (x - q.x) * q.ux + (z - q.z) * q.uz, b = (x - q.x) * -q.uz + (z - q.z) * q.ux
      return Math.abs(a) < 5 && (b > 0 ? b < q.top[1] - 0.8 : -b < q.top[0] - 0.8)
    }) ?? false))
  })))
  return out
}

/**
 * At Bijulibazar the Dhobi Khola lies deeper than the streets' own survey says, and is wide enough
 * for the arches: the real ones span 50 m, over the stream and the road beside it.
 */
function lowerStream(rivers: River[], valley: Valley, dip: (x: number, z: number) => number) {
  const river = rivers.find((r) => r.at.some((s) => Math.hypot(s.x - valley.x - DOBI.x, s.z - valley.z - DOBI.z) < 8))
  if (!river) return
  const at = river.at, mid = at.reduce((m, s, i) => (Math.hypot(s.x - valley.x - DOBI.x, s.z - valley.z - DOBI.z) < Math.hypot(at[m].x - valley.x - DOBI.x, at[m].z - valley.z - DOBI.z) ? i : m), 0)
  const head = Math.max(0, mid - 7), start = Math.max(0, head - 22), from = at[start].y
  at.forEach((s, i) => {
    if (i < start) return
    s.y = Math.min(s.y, i < head ? from + (DOBI.water - from) * smooth((i - start) / (head - start)) : DOBI.water - (i - head) * 0.004)
    const wide = smooth((8.5 - Math.abs(i - mid)) / 5)
    if (wide > 0) { s.top[1] = Math.max(s.top[1], s.top[1] + (16.5 - s.top[1]) * wide); s.wet[1] = s.top[1] - 4 - 3.4 * wide }
    // The road runs along its eastern side in place of a bank.
    if ([6, 9, 12, 15].some((o) => dip(s.x + s.uz * o, s.z - s.ux * o) > 0.12)) s.mouth[0] = true
  })
}

export interface Works {
  rivers: River[]
  spans: Span[]
  /** Metres from the water's edge (negative: in it), its level and which way it runs; null away from rivers */
  shore(x: number, z: number): { d: number; y: number; fx: number; fz: number } | null
  /** The highest the land may stand here, below the level of the streets; Infinity where nothing is dug */
  floor(x: number, z: number): number
  verges: Verge[]
  /** Between the tops of a river's banks, or inside the walls of the underpass */
  dug(x: number, z: number, margin?: number): boolean
}

export function makeWorks(data: ValleyData, net: Network, valley: Valley, chains: number[]): Works {
  const modelled = (x: number, z: number) => MODELLED.some(([x0, z0, x1, z1]) => x - valley.x > x0 && x - valley.x < x1 && z - valley.z > z0 && z - valley.z < z1)
  const rivers = layRivers(data, net, valley)
  const lifts = valley.lifts?.all ?? [], digs = lifts.filter((l) => l.dig), arched = new Set(valley.lifts?.arches.map((a) => a.chain))
  const boxes = new Map(lifts.map((l) => { const xs = l.line.map((p) => p[0]), zs = l.line.map((p) => p[1]); return [l, [Math.min(...xs) - 20, Math.min(...zs) - 20, Math.max(...xs) + 20, Math.max(...zs) + 20]] as const }))
  /** A lifted or dipped road at a spot, within `margin` of its edge. */
  const onLift = (l: (typeof lifts)[number], x: number, z: number, margin: number) => {
    const u = x - valley.x, v = z - valley.z, b = boxes.get(l)!
    if (u < b[0] || u > b[2] || v < b[1] || v > b[3]) return null
    const a = along(l.line, u, v)
    return a.end || a.s < l.from || a.s > l.to || a.d > l.half(a.s) + margin ? null : a
  }
  // Where a road dips beside a river, the bank on its side is left open: the road's own stone runs down to the water.
  for (const l of digs) if (l.bank && l !== digs[0]) for (const r of rivers) for (const s of r.at) for (const side of [0, 1] as const) {
    const sign = side ? 1 : -1
    if ([2, 4, 6, 8, 10].some((d) => { const o = sign * (s.wet[side] + d), x = s.x - s.uz * o, z = s.z + s.ux * o, a = onLift(l, x, z, 0); return !!a && valley.ground(x, z) - l.level(a.s) > 0.25 })) s.mouth[side] = true
  }
  /** Under the ends of Tinkune's bridge: how far a spot is outside the open ground there. */
  const yard = (x: number, z: number, margin: number) => {
    for (const q of valley.lifts?.yards ?? []) {
      const [m, n] = q.line[Math.floor(q.line.length / 3)]
      if (Math.abs(x - valley.x - m) > 130 || Math.abs(z - valley.z - n) > 130) continue
      const a = along(q.line, x - valley.x, z - valley.z)
      if (!a.end && a.s > q.from && a.s < q.to && a.d < q.half + margin) return { y: q.y, out: Math.max(0, a.d - q.half) }
    }
    return null
  }
  if (digs.length) lowerStream(rivers, valley, (x, z) => { const a = onLift(digs[0], x, z, 0); return a ? valley.ground(x, z) - digs[0].level(a.s) : 0 })
  const CELL = 64
  const cells = new Map<number, number[]>(), key = (i: number, j: number) => i * 4096 + j
  rivers.forEach((r, n) => r.at.forEach((s, i) => {
    if (!i || modelled(s.x, s.z)) return
    const k = key(Math.floor((s.x - valley.x) / CELL) + 2048, Math.floor((s.z - valley.z) / CELL) + 2048)
    ;(cells.get(k) ?? cells.set(k, []).get(k)!).push(n * 10000 + i)
  }))
  /** For each river near a spot: the station pair it lies between, and how far out it is. */
  const near = (x: number, z: number) => {
    const gi = Math.floor((x - valley.x) / CELL) + 2048, gj = Math.floor((z - valley.z) / CELL) + 2048
    const best = new Map<number, { e: number; wet: number; top: number; y: number; s: Station; d: number }>()
    for (let i = gi - 1; i <= gi + 1; i++) for (let j = gj - 1; j <= gj + 1; j++) for (const ref of cells.get(key(i, j)) ?? []) {
      const n = Math.floor(ref / 10000), a = rivers[n].at[(ref % 10000) - 1], b = rivers[n].at[ref % 10000]
      const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l))
      const px = x - a.x - dx * t, pz = z - a.z - dz * t, e = Math.hypot(px, pz), was = best.get(n)
      if (was && was.e <= e) continue
      const side = px * -dz + pz * dx >= 0 ? 1 : 0, wet = a.wet[side] + (b.wet[side] - a.wet[side]) * t
      best.set(n, { e, wet, top: a.top[side] + (b.top[side] - a.top[side]) * t, y: a.y + (b.y - a.y) * t, s: a, d: e - wet })
    }
    return best.values()
  }
  /** The nearest pond, how far off its edge is, and the level of its water above the valley's floor. */
  const pool = (x: number, z: number) => {
    let best: { d: number; y: number } | null = null
    for (const n of padsNear(x - valley.x, z - valley.z)) {
      const p = PADS[n]
      if (!p.pool) continue
      const d = outside(p.water ?? p.ring, x - valley.x, z - valley.z)
      if (d < 40 && (!best || d < best.d)) best = { d, y: p.level - p.pool }
    }
    return best
  }
  const shore = (x: number, z: number) => {
    let out: ReturnType<Works['shore']> = null
    for (const n of near(x, z)) if (!out || n.d < out.d) out = { d: n.d, y: n.y, fx: n.s.ux, fz: n.s.uz }
    const p = pool(x, z)
    if (p && (!out || p.d < out.d)) out = { d: p.d, y: valley.y + p.y, fx: 0, fz: 0 }
    return out
  }
  const box = (() => { const xs = KALANKI.line.map((p) => p[0]), zs = KALANKI.line.map((p) => p[1]); return [Math.min(...xs) - 20, Math.min(...zs) - 20, Math.max(...xs) + 20, Math.max(...zs) + 20] })()
  const ramp = (() => { const xs = GWARKO.line.map((p) => p[0]), zs = GWARKO.line.map((p) => p[1]); return [Math.min(...xs) - 12, Math.min(...zs) - 12, Math.max(...xs) + 12, Math.max(...zs) + 12] })()
  const pit = (x: number, z: number, margin: number) => {
    const u = x - valley.x, v = z - valley.z
    if (u < box[0] || u > box[2] || v < box[1] || v > box[3]) return null
    const a = along(KALANKI.line, u, v)
    return a.end || a.s < KALANKI.from || a.s > KALANKI.to || Math.abs(a.o) > KALANKI.half + margin ? null : a
  }
  const floor = (x: number, z: number) => {
    let y = Infinity
    for (const n of near(x, z)) {
      // Behind a deep bank the land is cut further back, for its four-metre steps would show through the stone.
      const top = n.top + Math.max(0, Math.min(3.2, (valley.ground(x, z) - n.y - 3.3) * 2))
      if (n.e >= top) continue
      // The bed, then a bank that lies just behind its facing of stone.
      const up = (n.e - n.wet) / Math.max(0.1, top - n.wet)
      y = Math.min(y, up <= 0 ? n.y - 1.2 : n.y - 1.2 + (valley.ground(x, z) - n.y + 0.5) * up)
    }
    const p = pool(x, z)
    if (p && p.d < 0) y = Math.min(y, valley.y + p.y - 1.4)
    const a = pit(x, z, 5.8)
    if (a) { const mid = spotAt(KALANKI.line, a.s); y = Math.min(y, valley.ground(valley.x + mid.x, valley.z + mid.z) + KALANKI.rise(a.s) - 0.35) }
    for (const l of lifts) {
      const a = onLift(l, x, z, l.dig ? 6.2 : 3)
      if (!a) continue
      const level = l.level(a.s)
      if (l.dig) { if (valley.ground(x, z) - level > 0.03) y = Math.min(y, level - 0.35) }
      else if (level < valley.ground(x, z) + 0.9) y = Math.min(y, level - 0.3)
    }
    const open = yard(x, z, 5)
    if (open) y = Math.min(y, open.y - 0.3 + open.out * 0.75)
    // The foot of the flyover's ramps: where the street leans, its higher side would show through the deck.
    const u = x - valley.x, v = z - valley.z
    if (u > ramp[0] && u < ramp[2] && v > ramp[1] && v < ramp[3]) {
      const a = along(GWARKO.line, u, v)
      if (!a.end && a.s > GWARKO.from - 6 && a.s < GWARKO.to + 6 && Math.abs(a.o) < GWARKO.half + 3 && GWARKO.rise(a.s) < 2) { const mid = spotAt(GWARKO.line, a.s); y = Math.min(y, valley.ground(valley.x + mid.x, valley.z + mid.z) + GWARKO.rise(a.s) - 0.25) }
    }
    return y
  }
  /** The decks of the two arch bridges, with their footpaths: nothing of the street stands there. */
  const decks = (valley.lifts?.arches ?? []).map((a) => { const p = net.chains[a.chain].points, q = p[p.length - 1], l = Math.hypot(q[0] - p[0][0], q[2] - p[0][2]); return { x: p[0][0], z: p[0][2], ux: (q[0] - p[0][0]) / l, uz: (q[2] - p[0][2]) / l, from: a.from - 1.6, to: a.to + 1.6, half: net.chains[a.chain].half + 3.5 } })
  const dug = (x: number, z: number, margin = 0) => {
    for (const d of decks) { const s = (x - d.x) * d.ux + (z - d.z) * d.uz, o = (z - d.z) * d.ux - (x - d.x) * d.uz; if (s > d.from - margin && s < d.to + margin && Math.abs(o) < d.half + margin) return true }
    for (const n of near(x, z)) if (n.e < n.top + margin) return true
    if ((pool(x, z)?.d ?? 99) < margin) return true
    if (yard(x, z, 3 + margin)) return true
    for (const l of digs) { const a = onLift(l, x, z, margin); if (a && valley.ground(x, z) - l.level(a.s) > 0.1) return true }
    const a = pit(x, z, margin)
    return !!a && KALANKI.rise(a.s) < -0.1
  }

  // ---- bridges: the stretch of every road that has a river under it ----
  /** Beside the flyover's ramps, where the ground is lowered a little */
  const beneath = (x: number, z: number) => { const u = x - valley.x, v = z - valley.z; if (u < ramp[0] || u > ramp[2] || v < ramp[1] || v > ramp[3]) return false; const a = along(GWARKO.line, u, v); return !a.end && Math.abs(a.o) < GWARKO.half + 9 }
  const AROUND = [[5.7, 0], [-5.7, 0], [0, 5.7], [0, -5.7], [4, 4], [-4, 4], [4, -4], [-4, -4]]
  const spans: Span[] = [], verges: Verge[] = []
  /** Every point of a line that is a few metres on from the last. */
  const spaced = (line: P2[]) => { const out = [line[0]]; line.forEach((p, i) => { const l = out[out.length - 1]; if (i === line.length - 1 ? p !== l : Math.hypot(p[0] - l[0], p[1] - l[1]) > 2.4) out.push(p) }); return out }
  /** Over or beside the dipped road at Bijulibazar */
  const dip = (x: number, z: number, margin: number) => digs.some((l) => { const a = onLift(l, x, z, margin); return !!a && valley.ground(x, z) - l.level(a.s) > 0.1 })
  for (const id of chains) {
    const c = net.chains[id]
    if (lifts.some((l) => l.name === c.grade) || arched.has(id)) continue
    let run: P2[] = [], river = -1, beside: P2[] = []
    const leave = () => { if (beside.length > 1) verges.push({ line: spaced(beside), half: c.half + 0.6 }); beside = [] }
    const end = () => {
      if (run.length > 1) spans.push({ chain: id, a: run[0], b: run[run.length - 1], half: c.half, river, line: spaced(run) })
      run = []
    }
    for (let i = 1; i < c.points.length; i++) {
      const p = c.points[i - 1], q = c.points[i], l = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.max(1, Math.ceil(l / 1.5))
      // Nothing near: most of the valley.
      if (l < 30 && !shore((p[0] + q[0]) / 2, (p[2] + q[2]) / 2) && !lifts.some((l) => onLift(l, p[0], p[2], 45)) && !pit(p[0], p[2], 45) && !beneath(p[0], p[2])) { end(); leave(); continue }
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const x = p[0] + ((q[0] - p[0]) * k) / n, z = p[2] + ((q[2] - p[2]) * k) / n
        let over = false, sags = !c.grade && (!!pit(x, z, 13) || beneath(x, z) || (pool(x, z)?.d ?? 99) < 7 || dip(x, z, 14) || lifts.some((l) => !!onLift(l, x, z, 9)))
        const by = [...near(x, z)]
        for (const e of by) if (e.e < e.top + 7 || (e.e < e.top + 24 && AROUND.some(([u, w]) => floor(x + u, z + w) < valley.ground(x + u, z + w) - 0.2))) sags = true
        if (sags) beside.push([x, z])
        else leave()
        for (const e of by) if (e.e < e.top + 0.6) { over = true; river = rivers.findIndex((r) => r.at.includes(e.s)) }
        if (c.over && dip(x, z, 0.6)) { over = true; if (river < 0) river = 0 }
        if (over && !modelled(x, z)) run.push([x, z])
        else end()
      }
    }
    end()
    leave()
  }
  return { rivers, spans, verges, shore, floor, dug }
}
