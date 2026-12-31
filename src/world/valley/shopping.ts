// Who comes to shop, when, and by which way: every customer's car or motorbike follows from the game
// clock alone, so friends see the same one turn in at the gate. Plain working-out; Shoppers.tsx draws it.
import { hash } from './dwelling'
import { fromFront, gateOf, SITES, type Site } from './stores'

type P2 = [number, number]
/** Doors open and the last customers turn in, minutes after midnight (one real second each). */
export const OPEN = 7 * 60 + 15, SHUT = 20 * 60, LAST = 22 * 60 + 30
const DAY = 1440, ROAD = 6.4, LOT = 2.9, BACK = 1.3

/** A way driven or walked: a spot every half metre, when it is reached, and up to where it is driven backwards. */
export interface Track { points: P2[]; at: number[]; back: number; time: number; gate: number }
export interface Visit {
  kind: 'car' | 'motorbike'; look: number; /** Its bay, or null when it parks below the building */ bay: number[] | null
  into: Track; out: Track; /** Seconds: how often it comes, when it is first seen, when it sets off again after that */ every: number; from: number; leaves: number
  /** From the vehicle to the door */ walk: Track | null; who: number
}
/** Someone who comes on foot */
export interface Stroller { way: Track; every: number; from: number; inside: number; who: number }
export interface Shop { site: Site; visits: Visit[]; strollers: Stroller[]; /** Vehicles that stay all day: u, v, nose, 1 for a motorbike, look */ standing: number[][]; guard: P2 }

const gap = (a: P2, b: P2) => Math.hypot(b[0] - a[0], b[1] - a[1])
/** A line with its corners rounded, as spots half a metre apart. */
function smooth(line: P2[], radius: number): P2[] {
  const p = line.filter((q, i) => !i || gap(q, line[i - 1]) > 0.35), out: P2[] = [p[0]]
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = gap(a, b), lc = gap(b, c), cut = Math.min(radius, la * 0.5, lc * (i === p.length - 2 ? 0.7 : 0.5))
    const s: P2 = [b[0] + ((a[0] - b[0]) * cut) / la, b[1] + ((a[1] - b[1]) * cut) / la], e: P2 = [b[0] + ((c[0] - b[0]) * cut) / lc, b[1] + ((c[1] - b[1]) * cut) / lc]
    for (let k = 0; k <= 8; k++) { const t = k / 8, m = 1 - t; out.push([s[0] * m * m + 2 * b[0] * m * t + e[0] * t * t, s[1] * m * m + 2 * b[1] * m * t + e[1] * t * t]) }
  }
  out.push(p[p.length - 1])
  const even: P2[] = [out[0]]
  let left = 0.5
  for (let i = 1; i < out.length; i++) { let a = out[i - 1]; const b = out[i]; let l = gap(a, b); while (l >= left) { a = [a[0] + ((b[0] - a[0]) * left) / l, a[1] + ((b[1] - a[1]) * left) / l]; even.push(a); l -= left; left = 0.5 } left -= l }
  if (gap(even[even.length - 1], p[p.length - 1]) > 0.05) even.push(p[p.length - 1])
  return even
}
/** Puts times to a way: `pace` metres a second at each spot, easing off to a stop at the given ones. */
function timed(points: P2[], pace: (i: number) => number, stops: number[], back = 0, gate = 0): Track {
  const at = [0]
  for (let i = 1; i < points.length; i++) {
    const l = gap(points[i - 1], points[i]), near = Math.min(...stops.map((s) => Math.abs(s - i + 0.5) * 0.5), 99)
    at.push(at[i - 1] + l / Math.max(0.35, Math.min(pace(i), Math.sqrt(2 * 1.3 * near + 0.1))))
  }
  return { points, at, back, time: at[at.length - 1], gate: at[Math.min(gate, at.length - 1)] }
}
/** A road's middle line moved to the left of travel. */
function left(line: number[][], by: number): P2[] {
  return line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + ((b[1] - a[1]) / l) * by, p[1] - ((b[0] - a[0]) / l) * by] })
}
const nearest = (points: P2[], to: P2) => points.reduce((best, p, i) => (gap(p, to) < gap(points[best], to) ? i : best), 0)

function drive(s: Site, bay: number[] | null, bike: boolean): { into: Track; out: Track } {
  const W = (u: number, v: number) => fromFront(s, u, v), [g, gv] = gateOf(s), gate = W(g, gv), va = s.aisle
  // Coming and going keep to their own side of the gateway.
  const [du, dv] = s.gate[0] === 'out' ? [0.95, 0] : [0, 0.95], keep = s.gate[0] === 'out' ? -1 : s.gate[0] === 'left' ? -1 : 1
  const door = (k: number): P2 => W(g + du * keep * k, gv + dv * keep * k), here = (k: number, u: number): P2 => W(u, va + (dv ? dv * keep * k : 0))
  const inward = left(s.into, s.lane), outward = left(s.out, s.lane)
  const turnIn: P2[] = [], turnOut: P2[] = []
  if (!bay) {
    const r = s.ramp!, straight = Math.abs(r - g) < 3.2
    turnIn.push(...(straight ? [] : [W(g, va), W(r, va)]), W(r - 0.9, 0.5), W(r - 0.9, -6))
    turnOut.push(W(r + 0.9, -6), W(r + 0.9, 0.5), ...(straight ? [] : [W(r, va), W(g, va)]))
    const a = smooth([...inward, door(1), ...turnIn], 4), b = smooth([...turnOut, door(-1), ...outward], 4), ga = nearest(a, gate), gb = nearest(b, gate)
    return { into: timed(a, (i) => (i < ga - 8 ? ROAD : LOT), [], 0, ga), out: timed(b, (i) => (i > gb + 8 ? ROAD : LOT), [], 0, gb) }
  }
  const [u, v] = bay, lot = LOT + (bike ? 0.5 : 0), way = Math.abs(g - u) < 0.5 ? (u > 0 ? -1 : 1) : Math.sign(g - u)
  turnIn.push(...(s.gate[0] === 'out' ? [W(g + du * keep, va)] : []), here(1, u), W(u, v))
  const a = smooth([...inward, door(1), ...turnIn], bike ? 3 : 4.4), ga = nearest(a, gate)
  // Out backwards, tail away from the gate, then off forwards.
  const tail = Math.max(s.lot[0] + (bike ? 1 : 2), Math.min(s.lot[1] - (bike ? 1 : 2), u - way * (bike ? 2.2 : 4.6)))
  const back = smooth([W(u, v), here(-1, u), here(-1, tail)], bike ? 1.6 : 3.8), on = smooth([here(-1, tail), ...(s.gate[0] === 'out' ? [W(g - du * keep, va)] : []), door(-1), ...outward], bike ? 3 : 4.4)
  const b = [...back, ...on.slice(1)], gb = back.length + nearest(on, gate) - 1
  return { into: timed(a, (i) => (i < ga - 8 ? ROAD + (bike ? 1 : 0) : lot), [a.length - 1], 0, ga), out: timed(b, (i) => (i < back.length ? BACK : i > gb + 8 ? ROAD : lot), [0, back.length - 1], back.length - 1, gb) }
}

const STEP = 1.2
/** Where people cross the front of the shop, clear of the canopy's columns. */
const walkway = (s: Site) => Math.min(3.7, s.aisle - 0.9)
function walkTo(s: Site, [u, v, nose, bike]: number[]): Track {
  const side = u - nose * (bike ? 0.5 : 1.22), clear = nose < 0 ? walkway(s) : v - (bike ? 1.5 : 2.6), d = u < 0 ? -0.8 : 0.8
  return timed(smooth([[side, v], [side, clear], [d, clear], [d, 0.6]].map(([a, b]) => fromFront(s, a, b)), 0.6), () => STEP, [])
}

/** Seconds between one customer leaving by the gate and the next coming in. */
const BEHIND = 9
export function planShop(s: Site): Shop {
  const n = s.id.length * 7 + s.bays.length, mixed = s.bays.map((b, i) => [hash(i, n, 3), b] as const).sort((a, b) => a[0] - b[0]).map((e) => e[1])
  // At most fourteen come and go; where cars go below, three of the turns are theirs.
  const below = s.ramp === null ? 0 : 3, moving = mixed.slice(0, 14 - below), turns: (number[] | null)[] = [...moving]
  for (let i = 0; i < below; i++) turns.splice(Math.floor(((i + 0.5) * (moving.length + i + 1)) / below), 0, null)
  const ways = turns.map((bay) => drive(s, bay, !!bay?.[3])), count = turns.length, held = Math.max(1, Math.round(count * 0.56))
  // Turn by turn: one leaves by the gate, the next comes in behind them, and only once that one is nearly
  // parked does another start to back out. Whoever leaves came `held` turns before.
  const need = ways.map((w, k) => BEHIND + (w.into.time - w.into.gate) + ways[(k + 1 - held + count) % count].out.gate - 1), least = need.reduce((t, w) => t + w, 0)
  const every = [240, 360, 480, 720, 1440].find((p) => p >= least && p / count >= 26)!, spare = (every - least) / count, starts: number[] = [0]
  need.forEach((w, k) => starts.push(starts[k] + w + spare))
  const visits = turns.map((bay, k): Visit => {
    const bike = !!bay?.[3], { into, out } = ways[k], arrive = starts[k] + BEHIND, gone = k + held, leave = starts[gone % count] + (gone >= count ? every : 0)
    return { kind: bike ? 'motorbike' : 'car', look: Math.floor(hash(k, n, 9) * 6), bay, into, out, every, from: arrive - into.gate, leaves: leave - out.gate - (arrive - into.gate), walk: bay && walkTo(s, bay), who: Math.floor(hash(k, n, 4) * 40) }
  })
  const [g, gv] = gateOf(s), cross = Math.min(s.aisle + 1.4, s.lot[2] - 0.6), strollers = Array.from({ length: 5 }, (_, k): Stroller => {
    const d = k % 2 ? 0.5 : -0.5, o = s.gate[0] === 'out' ? [[g + 2.3, gv + 3], [g + 2.3, cross]] : [[g + (g < 0 ? -3 : 3), gv + 1.5], [g, cross]]
    const way = timed(smooth([...o, [d, cross], [d, 0.6]].map(([a, b]) => fromFront(s, a, b)), 0.8), () => STEP - 0.1 + k * 0.05, [])
    return { way, every: 180, from: k * 36 + 5, inside: Math.max(8, 170 - way.time * 2 - 30 * hash(k, n)), who: Math.floor(hash(k, n, 6) * 40) + 3 }
  })
  const standing = mixed.slice(14 - below).filter((_, i) => hash(i, n, 12) < 0.62).map((b, i) => [...b, Math.floor(hash(i, n, 13) * 6)])
  return { site: s, visits, strollers, standing, guard: [-3.1, 1.75] }
}
let shops: Shop[] | null = null
export const allShops = () => (shops ??= SITES.map(planShop))

export interface Spot { x: number; z: number; dx: number; dz: number; speed: number }
/** Where along a way someone is at this time. */
export function along(t: Track, time: number, to: Spot = { x: 0, z: 0, dx: 0, dz: 1, speed: 0 }): Spot {
  let lo = 0, hi = t.at.length - 1
  const at = Math.max(0, Math.min(t.time, time))
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t.at[m] > at) hi = m; else lo = m }
  const a = t.points[lo], b = t.points[hi], f = (at - t.at[lo]) / (t.at[hi] - t.at[lo] || 1), back = hi <= t.back
  // The nose follows the way a metre to either side of here, without looking past the turn.
  const from = back || !t.back ? 0 : t.back, end = back ? t.back : t.points.length - 1, p = t.points[Math.max(from, lo - 2)], q = t.points[Math.min(end, hi + 2)], l = gap(p, q) || 1, way = back && t.back ? -1 : 1
  to.x = a[0] + (b[0] - a[0]) * f; to.z = a[1] + (b[1] - a[1]) * f; to.dx = ((q[0] - p[0]) / l) * way; to.dz = ((q[1] - p[1]) / l) * way
  to.speed = time > 0 && time < t.time ? (gap(a, b) / (t.at[hi] - t.at[lo] || 1)) * way : 0
  return to
}

const round = (a: number, by: number) => ((a % by) + by) % by
/** How long a visit has been going on, or null when nobody comes this time round; `cycle` tells the rounds apart. */
export function since(v: { every: number; from: number; leaves?: number }, arrives: number, minutes: number): { tau: number; cycle: number } | null {
  const cycle = Math.floor((minutes - v.from) / v.every), time = round(cycle * v.every + v.from + arrives, DAY)
  return time < OPEN || time > Math.min(SHUT, LAST - (v.leaves ?? 0)) ? null : { tau: minutes - v.from - cycle * v.every, cycle: round(cycle, DAY / v.every) }
}
export type Phase = 'in' | 'parked' | 'out' | 'gone'
export const phaseOf = (v: Visit, tau: number): Phase => (tau < v.into.time ? 'in' : tau < v.leaves ? (v.bay ? 'parked' : 'gone') : tau < v.leaves + v.out.time ? 'out' : 'gone')
/** The driver on foot: how far along the walk to the door, and which way. Null while driving or shopping. */
export function onFoot(v: Visit, tau: number): { time: number; back: boolean } | null {
  if (!v.walk) return null
  const go = tau - v.into.time - 1.2, home = tau - (v.leaves - 1.4 - v.walk.time)
  if (home > 0 && home < v.walk.time) return { time: v.walk.time - home, back: true }
  return go > 0 && go < v.walk.time && home <= 0 ? { time: go, back: false } : null
}
export function strolling(w: Stroller, minutes: number): { time: number; back: boolean } | null {
  const now = since(w, w.way.time, minutes)
  if (!now) return null
  if (now.tau < w.way.time) return { time: now.tau, back: false }
  const home = now.tau - w.way.time - w.inside
  return home > 0 && home < w.way.time ? { time: w.way.time - home, back: true } : null
}
