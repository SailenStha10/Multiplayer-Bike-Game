// Flights at Tribhuvan airport: who comes and goes when, by which way over the ground and through the
// air, and how each aircraft lies at any moment. All of it follows from the game clock alone, so that
// friends see the same aircraft in the same place. Plain working-out; Airport.tsx draws it.
//
// The timetable and the ways are in flights.json, made by scripts/make-flights.ts (never edit by hand).
// Times are seconds after midnight of the game's clock (one real second is one game minute); motion runs
// at real speeds. Metres from the valley's middle, x east, z south. An aircraft's own place is the spot
// on the ground midway between its main wheels.
import DATA from './flights.json'

export type P2 = [number, number]
export type Kind = 'atr' | 'twin' | 'narrow' | 'wide' | 'heli'
export type Ground = (x: number, z: number) => number
export const DAY = 1440
const G = 9.81, RAD = Math.PI / 180

export interface Spec {
  name: string; /** Nose to tail, wing tip to wing tip */ length: number; span: number
  /** Nose wheel to main wheels, between the main wheels, and the nose tip ahead of the main wheels */ base: number; track: number; nose: number
  /** Metres a second: over the threshold, at lift-off, and climbing away */ land: number; off: number; climb: number
  /** Take-off run, m/s²; slope of the climb; where it touches down past the threshold */ push: number; rise: number; touch: number
  /** Degrees nose-up: coming in, at touchdown, climbing out */ pitch: [number, number, number]
  /** How far out it is first seen */ reach: number; seats: number
}
/** Sizes from the makers' figures; speeds about right for an airfield 1,338 m up. */
export const SPECS: Record<Kind, Spec> = {
  atr: { name: 'ATR 72', length: 27.2, span: 27.05, base: 10.77, track: 4.1, nose: 12.6, land: 59, off: 58, climb: 78, push: 1.9, rise: 0.085, touch: 300, pitch: [0.5, 3.5, 9], reach: 8200, seats: 70 },
  twin: { name: 'Twin Otter', length: 15.8, span: 19.8, base: 4.53, track: 3.7, nose: 6.6, land: 41, off: 40, climb: 58, push: 2, rise: 0.1, touch: 220, pitch: [-1.5, 3, 9], reach: 6000, seats: 19 },
  narrow: { name: 'A320', length: 37.6, span: 35.8, base: 12.64, track: 7.59, nose: 17.7, land: 72, off: 76, climb: 105, push: 2, rise: 0.12, touch: 360, pitch: [2.5, 5.5, 14], reach: 9000, seats: 168 },
  wide: { name: 'A330-200', length: 58.8, span: 60.3, base: 22.2, track: 10.68, nose: 28.9, land: 71, off: 78, climb: 105, push: 1.75, rise: 0.1, touch: 400, pitch: [2.8, 5.5, 13], reach: 9000, seats: 270 },
  heli: { name: 'H125', length: 12.9, span: 10.7, base: 1.5, track: 2.1, nose: 3.2, land: 30, off: 30, climb: 50, push: 1, rise: 0.12, touch: 0, pitch: [0, 0, 0], reach: 5200, seats: 5 },
}

// ---------------------------------------------------------------- the ways
export interface Path { x: number[]; z: number[]; s: number[]; marks: Record<string, number> }
export type Spot = [number, number, number?, string?]
export type Way = Spot[]
export interface Stand { id: string; kind: Kind; /** The painted line, from the taxiway in */ line: P2[] }
export const STANDS = DATA.stands as unknown as Stand[]
const W = DATA.ways as unknown as Record<'F' | 'B' | 'BN' | 'Cin' | 'Cnorth' | 'Csouth' | 'Cback' | 'D' | 'H' | 'G', P2[]>
/** The runway's middle line from its south end, with the threshold of runway 02 */
export const RUNWAY = { a: [-1248.91, 931.5] as P2, b: [-3.82, -2134.72] as P2, half: 22.5, threshold: 284 }
/** Where nothing may grow: lines over the airfield, and how far to either side of them */
export const CLEARWAY: [P2[], number][] = [[[RUNWAY.a, RUNWAY.b], 105], ...Object.values(W).map((w): [P2[], number] => [w, 35]), ...STANDS.map((s): [P2[], number] => [s.line, 35])]
const LONG = Math.hypot(RUNWAY.b[0] - RUNWAY.a[0], RUNWAY.b[1] - RUNWAY.a[1])
/** Along the runway to the north, and to its right (east) */
export const NORTH: P2 = [(RUNWAY.b[0] - RUNWAY.a[0]) / LONG, (RUNWAY.b[1] - RUNWAY.a[1]) / LONG], EAST: P2 = [-NORTH[1], NORTH[0]]
export const onRunway = (along: number, right = 0): P2 => [RUNWAY.a[0] + NORTH[0] * along + EAST[0] * right, RUNWAY.a[1] + NORTH[1] * along + EAST[1] * right]
/** How far along the runway from its south end a spot is, and how far to the right of its middle. */
export const runwayAt = (x: number, z: number): P2 => { const u = x - RUNWAY.a[0], v = z - RUNWAY.a[1]; return [u * NORTH[0] + v * NORTH[1], u * EAST[0] + v * EAST[1]] }
const strip = (q: ArrayLike<number>) => runwayAt(q[0], q[1])[0]

const gap = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.hypot(b[0] - a[0], b[1] - a[1])
const unit = (a: ArrayLike<number>, b: ArrayLike<number>): P2 => { const l = gap(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
const angle = (u: P2, v: P2) => Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])
export const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }
export const mod = (a: number) => ((a % DAY) + DAY) % DAY

/** A way over the ground with its corners rounded to their own radius; the fourth entry of a point names it. */
export function round(line: Way): Path {
  const p = line.filter((q, i) => !i || gap(q as number[], line[i - 1] as number[]) > 0.4) as [number, number, number?, string?][]
  const out: P2[] = [[p[0][0], p[0][1]]], marks: Record<string, number> = {}
  let s = 0
  const go = (x: number, z: number) => { const l = out[out.length - 1], d = Math.hypot(x - l[0], z - l[1]); if (d > 0.02) { out.push([x, z]); s += d } }
  const at = (q: Spot): P2 => [q[0], q[1]]
  if (p[0][3]) marks[p[0][3]] = 0
  for (let i = 1; i < p.length - 1; i++) {
    const a = at(p[i - 1]), b = at(p[i]), c = at(p[i + 1]), name = p[i][3], u = unit(a, b), v = unit(b, c), turn = angle(u, v), half = Math.abs(turn) / 2
    if (half < 0.002) go(b[0], b[1])
    else {
      const room = Math.min(gap(a, b) * (i === 1 ? 0.98 : 0.499), gap(b, c) * (i === p.length - 2 ? 0.98 : 0.499)), cut = Math.min((p[i][2] ?? 30) * Math.tan(half), room), r = cut / Math.tan(half), side = Math.sign(turn)
      const sx = b[0] - u[0] * cut, sz = b[1] - u[1] * cut, cx = sx - u[1] * side * r, cz = sz + u[0] * side * r, n = Math.max(2, Math.ceil((Math.abs(turn) * r) / 1.2))
      for (let k = 0; k <= n; k++) {
        const f = (turn * k) / n, qx = sx - cx, qz = sz - cz
        go(cx + qx * Math.cos(f) - qz * Math.sin(f), cz + qx * Math.sin(f) + qz * Math.cos(f))
        if (name && k === n >> 1) marks[name] = s
      }
    }
    if (name && marks[name] === undefined) marks[name] = s
  }
  const e = p[p.length - 1]
  go(e[0], e[1])
  if (e[3]) marks[e[3]] = s
  return measured(out, marks)
}
function measured(points: P2[], marks: Record<string, number>): Path {
  const s = [0]
  for (let i = 1; i < points.length; i++) s.push(s[i - 1] + gap(points[i], points[i - 1]))
  return { x: points.map((q) => q[0]), z: points.map((q) => q[1]), s, marks }
}
const find = (list: number[], v: number) => { let lo = 0, hi = list.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (list[m] > v) hi = m; else lo = m } return lo }
/** The spot `s` metres along; straight on beyond either end. */
export function spotOn(p: Path, s: number, out: P2 = [0, 0]): P2 {
  const i = find(p.s, s), f = (s - p.s[i]) / (p.s[i + 1] - p.s[i] || 1)
  out[0] = p.x[i] + (p.x[i + 1] - p.x[i]) * f; out[1] = p.z[i] + (p.z[i + 1] - p.z[i]) * f
  return out
}
export const lengthOf = (p: Path) => p.s[p.s.length - 1]
/** A way flown outward from a spot: straight for a while, then round by `turn` radians, then straight on, easing in and out of the turn. */
function flown(from: P2, dir: P2, straight: number, turn: number, radius: number, total: number): P2[] {
  const out: P2[] = [], step = 20, blend = Math.min(320, Math.abs(turn) * radius * 0.45), arc = Math.abs(turn) * radius + blend
  let [x, z] = from, a = Math.atan2(dir[1], dir[0])
  for (let s = 0; s < total; s += step) {
    const d = s - straight, k = !turn || d < 0 || d > arc ? 0 : Math.min(1, d / blend, (arc - d) / blend)
    a += ((Math.sign(turn) * k) / radius) * step
    x += Math.cos(a) * step; z += Math.sin(a) * step
    out.push([x, z])
  }
  return out
}

// ---------------------------------------------------------------- how fast
/** When it is how far along, and how fast; between two entries its pace changes evenly. */
export interface Motion { t: number[]; s: number[]; v: number[]; time: number }
interface Rule { cap(s: number): number; /** Most it may gain, and lose */ up(s: number, v: number): number; down(s: number): number; /** Pace at either end */ first?: number; last?: number; /** Where it stands still, and how long */ stops?: [number, number][] }
export function motion(from: number, to: number, rule: Rule): Motion {
  const way = to < from ? -1 : 1, long = Math.abs(to - from), at: number[] = [], stops = (rule.stops ?? []).map(([s, w]) => [Math.abs(s - from), w])
  // Fine steps on the ground, coarse ones where it is fast and straight.
  for (let d = 0; d < long;) { at.push(d); d += rule.cap(from + d * way) > 40 ? 12 : 2 }
  at.push(long)
  for (const [s] of stops) at.push(s)
  at.sort((a, b) => a - b)
  const grid = at.filter((d, i) => !i || d - at[i - 1] > 1e-6), n = grid.length, halt = new Map(stops.map(([s, w]) => [grid.findIndex((d) => Math.abs(d - s) < 1e-5), w]))
  const spot = (i: number) => from + grid[i] * way, v = grid.map((_, i) => (halt.has(i) ? 0 : rule.cap(spot(i))))
  v[0] = Math.min(v[0], rule.first ?? 0)
  v[n - 1] = Math.min(v[n - 1], rule.last ?? 0)
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * rule.up(spot(i - 1), v[i - 1]) * (grid[i] - grid[i - 1])))
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * rule.down(spot(i)) * (grid[i + 1] - grid[i])))
  const out: Motion = { t: [0], s: [from], v: [v[0] * way], time: 0 }
  let t = 0
  for (let i = 0; i < n; i++) {
    if (i) { t += (2 * (grid[i] - grid[i - 1])) / (v[i] + v[i - 1] || 1e-3); out.t.push(t); out.s.push(spot(i)); out.v.push(v[i] * way) }
    const wait = halt.get(i)
    if (wait) { t += wait; out.t.push(t); out.s.push(spot(i)); out.v.push(0) }
  }
  out.time = t
  return out
}
/** Metres along, and the pace, at a time. */
export function pace(m: Motion, time: number): [number, number] {
  const last = m.t.length - 1
  if (time <= 0) return [m.s[0], m.v[0]]
  if (time >= m.time) return [m.s[last], m.v[last]]
  const i = find(m.t, time), T = m.t[i + 1] - m.t[i], d = time - m.t[i], a = T > 1e-9 ? (m.v[i + 1] - m.v[i]) / T : 0
  return [m.s[i] + m.v[i] * d + (a * d * d) / 2, m.v[i] + a * d]
}
/** When it is first `s` metres along. */
export function timeAt(m: Motion, s: number) {
  let lo = 0, hi = m.time
  const on = m.s[m.s.length - 1] > m.s[0]
  for (let k = 0; k < 44; k++) { const mid = (lo + hi) / 2, q = pace(m, mid)[0]; if (on ? q < s : q > s) lo = mid; else hi = mid }
  return hi
}
/** As fast as the bends allow. */
export function bends(path: Path, most: number, side = 1.45, quick = 0.27) {
  const a: P2 = [0, 0], b: P2 = [0, 0], c: P2 = [0, 0]
  return (s: number) => {
    let sharp = 0
    for (const d of [-6, 0, 6]) { spotOn(path, s + d - 4, a); spotOn(path, s + d, b); spotOn(path, s + d + 4, c); sharp = Math.max(sharp, Math.abs(angle(unit(a, b), unit(b, c))) / 4) }
    sharp = Math.max(sharp, 1e-6)
    // No more sideways than is comfortable, nor quicker round than an aircraft is steered.
    return Math.min(most, Math.sqrt(side / sharp), quick / sharp)
  }
}

// ---------------------------------------------------------------- one aircraft's visit
export interface Row {
  kind: Kind; stand: string; livery: string; /** Flight numbers and places, in and out */ in: string; from: string; out: string; to: string
  /** Seconds after midnight: first seen, and off its stand */ comes: number; goes: number
  /** Waiting before the runway, seconds; and does it go up the runway to its far end first? */ hold: number; far?: boolean
}
export interface Leg { path: Path; motion: Motion }
export interface Visit extends Row {
  i: number; spec: Spec
  /** Coming in to the stand, backed off it by a tug (jets), and away */ into: Leg; back: Leg | null; away: Leg
  /** Seconds after it was first seen: standing still on its stand, leaving it, moving off by its own engines, out of sight */ stands: number; stay: number; free: number; whole: number
  /** Metres along, and seconds after it was first seen, where the wheels touch and leave the ground */ touch: number; touches: number; lift: number; lifts: number; rotates: number
}

const TAXI = 10.5, UNHOOK = 16, FW = W.F
/** The part of taxiway F between two points, given by how far south they lie (z), in that order. */
function alongF(z0: number, z1: number): Way {
  const at = (z: number): P2 => { for (let i = 7; i < FW.length; i++) { const a = FW[i - 1], b = FW[i]; if ((z - a[1]) * (z - b[1]) <= 0 && a[1] !== b[1]) return [a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]), z] } return FW[FW.length - 1] }
  const mid = FW.filter((q, i) => i > 6 && (q[1] - z0) * (q[1] - z1) < 0 && Math.abs(q[1] - z0) > 25 && Math.abs(q[1] - z1) > 25).map((q): Spot => [q[0], q[1], 200])
  if (z1 > z0) mid.reverse()
  return [[...at(z0), 30], ...mid, [...at(z1), 30]]
}
const curve = (list: P2[], r = 40): Way => list.map((q) => [q[0], q[1], r])

/** Over the ground from the runway to the stand, off it backwards, and from there back to the runway. */
function ways(kind: Kind, stand: Stand, whole: boolean): { into: Way; push: Way | null; out: Way } {
  const spec = SPECS[kind], line = stand.line, [mx, mz] = line[0], end = line[line.length - 1], u = unit(line[0], end), south = [-NORTH[0], -NORTH[1]]
  const lineUp = (from: P2[]): Way => [...curve(from.slice(0, -1), 40), [...onRunway(strip(from[from.length - 1]) - 45), 60, 'line'], [...onRunway(0), 0]]
  const viaD: Way = [[...onRunway(strip(W.D[0]) - 70), 160], ...curve(W.D.slice(1), 45)], viaC: Way = [[...onRunway(strip(W.Cin[0]) - 40), 160], ...curve(W.Cin.slice(1), 60)]
  // Through the north apron: in by H, across the stand, and out by G.
  if (kind === 'twin') return { into: [...viaD, ...alongF(-640, -1360).slice(1), [...FW[FW.length - 1], 60], ...curve(W.H.slice(1), 40), ...curve(line, 14)], push: null, out: [...curve(W.G, 24), ...lineUp(W.BN)] }
  if (kind === 'atr') {
    // In along one side of the stand, round on the spot, and it stands facing the taxiway.
    const n: P2 = [-u[1], u[0]], off = n[0] * south[0] + n[1] * south[1] > 0 ? 10 : -10, at = (d: number, side: number, r: number, tag?: string): Spot => [mx + u[0] * d + n[0] * side, mz + u[1] * d + n[1] * side, r, tag]
    return { into: [...viaD, ...alongF(-640, mz + 60).slice(1), at(0, off, 24), at(98, off, 9.9), at(98, -off, 9.9), at(78, -off, 9, 'park'), at(40, -off, 9)], push: null, out: [at(0, -off, 22), ...alongF(mz - 45, -1262).slice(1), ...lineUp(W.B)] }
  }
  // Jets: nose in to the terminal, pushed back on to F with the nose to the north.
  const far = (spec.base + 36) * -NORTH[1], stop: Spot = [end[0], end[1], 0], push: Way = [...alongF(mz + far, mz).slice(0, -1), [mx, mz, 27], stop], c = W.Cin[W.Cin.length - 1]
  const into: Way = mz > -990 ? [...viaC.slice(0, -1), ...curve(W.Csouth, 40), ...alongF(-990, mz).slice(1, -1), [mx, mz, 30], stop]
    : mz > -1010 ? [...viaC, [c[0] + u[0] * 10, c[1] + u[1] * 10, 60], [mx + u[0] * 34, mz + u[1] * 34, 60], stop]
      : [...viaC.slice(0, -1), ...curve(W.Cnorth, 34), ...alongF(-1062, mz).slice(1, -1), [mx, mz, 30], stop]
  if (!whole) return { into, push, out: [...alongF(mz + far, -1262), ...lineUp(W.B)] }
  // A heavy one goes up the runway to its north end and turns round there.
  const O = strip([-48.3, -2025.3])
  return { into, push, out: [...alongF(mz + far, -975), ...curve([...W.Csouth].reverse().slice(1), 40), ...curve(W.Cback, 50), [...onRunway(strip(W.Cback[W.Cback.length - 1]) + 60), 60], [...onRunway(O - 30), 60], [...onRunway(O + 20, 44), 40], [...onRunway(O + 55, 44), 21.9], [...onRunway(O + 55), 21.9], [...onRunway(O - 40), 40, 'line'], [...onRunway(0), 0]] }
}

/** For each place, in radians: how far round the approach to it was joined, and how far it turns after take-off (positive is to the west). */
const BOUND = DATA.bound as unknown as Record<string, P2>

export function visit(row: Row, i: number): Visit {
  const { kind } = row, spec = SPECS[kind], stand = STANDS.find((s) => s.id === row.stand)!
  if (kind === 'heli') return hop(row, i, stand)
  const small = kind === 'atr' || kind === 'twin', w = ways(kind, stand, !!row.far), touchAt = RUNWAY.threshold + spec.touch, outward: P2 = [-NORTH[0], -NORTH[1]]
  const [join] = BOUND[row.from] ?? [0, 0], [, leave] = BOUND[row.to] ?? [0, 0]

  // Down the approach, along the runway, off it and to the stand.
  const air = flown(onRunway(touchAt), outward, spec.reach * 0.45, join, 1500, spec.reach).reverse(), ground = round([[...onRunway(touchAt), 0], ...w.into])
  const whole = measured([...air, ...ground.x.map((x, k): P2 => [x, ground.z[k]])], {}), touch = whole.s[air.length], end = lengthOf(whole)
  const parkAt = ground.marks.park !== undefined ? touch + ground.marks.park : kind === 'twin' ? end - (stand.id === 'D4' ? 54 : 34) : end - 3 - spec.nose
  const slow = bends(whole, TAXI), leaves = touch + strip(small ? W.D[0] : W.Cin[0]) - touchAt - 60
  let turn = 10
  for (let s = leaves; s < leaves + 130; s += 5) turn = Math.min(turn, slow(s))
  // Braking begins 90 m after the wheels touch, and is as hard as it must be to turn off.
  const brake = (spec.land ** 2 - turn ** 2) / (2 * (leaves - touch - 90))
  const into: Leg = { path: whole, motion: motion(0, parkAt, { cap: (s) => (s < leaves ? spec.land : s > parkAt - 45 ? Math.min(4, slow(s)) : slow(s)), up: () => 0.55, down: (s) => (s < leaves ? brake : 0.6), first: spec.land }) }

  // Jets are backed off the stand; the others drive off the way they face.
  let back: Leg | null = null, lead: Way
  if (w.push) {
    const p = round(w.push), most = bends(p, 2.2, 0.2)
    back = { path: p, motion: motion(lengthOf(p) - 3 - spec.nose, 4, { cap: most, up: () => 0.22, down: () => 0.22 }) }
    lead = [[...spotOn(p, 4), 0], ...w.out.slice(1)]
  } else lead = [[...spotOn(whole, parkAt), 0], ...(kind === 'twin' ? [14, 24, 34, 44].filter((d) => parkAt + d < end - 12).map((d): Spot => [...spotOn(whole, parkAt + d), 20]) : []), ...w.out]
  const run = round(lead), lineUp = run.marks.line
  const climb = flown(onRunway(0), outward, kind === 'wide' ? 1500 : kind === 'narrow' ? 900 : 200, leave, spec.climb > 90 ? 2100 : spec.climb > 60 ? 1250 : 800, spec.reach + 1500)
  const off = measured([...run.x.map((x, k): P2 => [x, run.z[k]]), ...climb], { line: lineUp }), over = lengthOf(off)
  // It holds short of the runway, its nose well outside the strip.
  let hold = 0
  const side = (s: number) => runwayAt(...spotOn(off, s))
  while (hold < lineUp && Math.abs(side(hold)[1]) > 46 + spec.nose) hold++
  const slowOut = bends(off, TAXI), fast = bends(off, 18), entry = row.far ? strip(W.Cback[W.Cback.length - 1]) : Infinity, rollFrom = lineUp + 22
  const backtrack = (s: number) => { if (s < hold) return false; const [a, r] = side(s); return Math.abs(r) < 3 && a > entry + 40 }
  const stops: [number, number][] = [[hold, row.hold], ...(kind === 'twin' ? [] : [[rollFrom, row.far ? 3 : 0] as [number, number]])]
  const away: Leg = {
    path: off, motion: motion(0, over - 30, {
      cap: (s) => (s > rollFrom ? spec.climb : backtrack(s) ? fast(s) : slowOut(s)),
      up: (s, v) => (s < rollFrom ? (backtrack(s) ? 0.8 : 0.6) : v < spec.off + 3 ? spec.push * (0.45 + 0.55 * Math.min(1, v / 14)) : 0.6),
      down: () => 0.7, last: spec.climb, stops: stops.filter(([, w]) => w > 0),
    }),
  }
  const m = away.motion, k = m.s.findIndex((s, j) => s > rollFrom && m.v[j] >= spec.off - 1.5), rotates = m.t[k], lift = pace(m, rotates + 2.2)[0]
  const stay = mod(row.goes - row.comes), free = stay + (back ? back.motion.time + UNHOOK : 0)
  return { ...row, i, spec, into, back, away, stands: into.motion.time, stay, free, whole: free + m.time, touch, touches: timeAt(into.motion, touch), lift, lifts: free + rotates + 2.2, rotates: free + rotates }
}

/** A helicopter: down on to its pad and up again, with no runway. Its line is the pad, the way its nose points there, and the way it leaves. */
function hop(row: Row, i: number, pad: Stand): Visit {
  const spec = SPECS.heli, [at, ahead, exit] = pad.line, nose = unit(at, ahead), go = unit(at, exit)
  const out = measured([at, ...flown(at, go, 260, BOUND[row.to]?.[1] ?? 0, 420, spec.reach)], {})
  const inn = measured([at, ...flown(at, [-nose[0], -nose[1]], 260, BOUND[row.from]?.[0] ?? 0, 420, spec.reach)].reverse(), {}), end = lengthOf(inn)
  const cap = (far: number) => Math.min(48, 0.5 + Math.sqrt(1.5 * Math.max(0, far)))
  const into: Leg = { path: inn, motion: motion(0, end, { cap: (s) => cap(end - s), up: () => 1, down: () => 0.9, first: 48 }) }
  const away: Leg = { path: out, motion: motion(0, lengthOf(out), { cap: () => 48, up: (_, v) => 0.35 + Math.min(0.9, v * 0.12), down: () => 1, last: 48 }) }
  const stay = mod(row.goes - row.comes)
  return { ...row, i, spec, into, back: null, away, stands: into.motion.time + 9, stay, free: stay, whole: stay + HOVER + away.motion.time, touch: end, touches: into.motion.time + 9, lift: 0, lifts: stay, rotates: stay }
}

// ---------------------------------------------------------------- where it is now
export type Phase = 'gone' | 'air' | 'landing' | 'taxi-in' | 'parked' | 'push' | 'taxi-out' | 'hold' | 'runway' | 'takeoff' | 'climb'
export interface Pose {
  phase: Phase; /** Seconds since it was first seen this time */ tau: number
  /** Between the main wheels */ x: number; y: number; z: number; /** The way the nose points, seen from above */ dx: number; dz: number
  /** Radians: nose up, right wing down */ pitch: number; roll: number; speed: number; /** Metres of air under the wheels */ high: number
  /** 0..1 */ gear: number; flaps: number; /** How fast propellers or fans turn */ spin: number; /** How hard the engines work */ power: number
  /** Seconds since the wheels touched the runway, or -1 */ smoke: number; /** The nose wheel's turn */ steer: number
}
/** The top of the paving over the valley's ground */
export const PAVED = 0.06
export const blank = (): Pose => ({ phase: 'gone', tau: 0, x: 0, y: 0, z: 0, dx: 0, dz: -1, pitch: 0, roll: 0, speed: 0, high: 0, gear: 1, flaps: 0, spin: 0, power: 0, smoke: -1, steer: 0 })
const here: P2 = [0, 0], fore: P2 = [0, 0], aft: P2 = [0, 0]

export const sinceSeen = (v: Visit, minutes: number) => mod(minutes - v.comes)

export function poseOf(v: Visit, minutes: number, ground: Ground, to: Pose = blank()): Pose {
  const tau = sinceSeen(v, minutes), { spec } = v
  to.tau = tau; to.smoke = -1; to.steer = 0
  if (tau >= v.whole) { to.phase = 'gone'; return to }
  if (v.kind === 'heli') return hover(v, tau, ground, to)
  const coming = tau < v.stay, leg = coming ? v.into : tau < v.free && v.back ? v.back : v.away
  const time = coming ? tau : leg === v.back ? tau - v.stay : tau - v.free, [s, speed] = pace(leg.motion, time)
  spotOn(leg.path, s, here)
  const flying = coming ? tau < v.touches : tau > v.lifts
  // The nose wheel keeps to the same line as the main wheels; in the air the nose follows the way flown.
  if (flying) { spotOn(leg.path, s + 40, fore); spotOn(leg.path, s - 40, aft) } else { spotOn(leg.path, s + spec.base, fore); aft[0] = here[0]; aft[1] = here[1] }
  const l = gap(aft, fore) || 1
  to.x = here[0]; to.z = here[1]; to.dx = (fore[0] - aft[0]) / l; to.dz = (fore[1] - aft[1]) / l; to.speed = speed
  // Standing on its wheels: the slope of the ground under them.
  const g = (x: number, z: number) => ground(x, z) + PAVED, hw = spec.track / 2, gl = g(to.x + to.dz * hw, to.z - to.dx * hw), gr = g(to.x - to.dz * hw, to.z + to.dx * hw), level = (gl + gr) / 2
  const slope = Math.atan2(g(to.x + to.dx * spec.base, to.z + to.dz * spec.base) - level, spec.base), tilt = Math.atan2(gl - gr, spec.track), [pIn, pTouch, pOut] = spec.pitch
  to.y = level; to.pitch = slope; to.roll = tilt; to.high = 0; to.gear = 1; to.flaps = 0; to.spin = 1; to.power = 0.12
  if (coming) {
    const since = tau - v.touches
    if (since < 0) {
      const d = v.touch - s, [y0, rise] = runwayY(v.into.path, v.touch, v, ground), near = Math.exp(-d / 60)
      to.y = y0 - rise * d * Math.exp(-d / 160) + glide(d)
      to.high = to.y - level; to.roll = bank(leg.path, s, speed) + tilt * near
      to.pitch = (pIn + (pTouch - pIn) * ease((since + 4.5) / 4)) * RAD
      to.power = 0.35; to.gear = v.kind === 'twin' ? 1 : ease((4200 - d) / 600); to.flaps = ease((5200 - d) / 900); to.phase = 'air'
    } else {
      to.pitch = slope + (pTouch * RAD - Math.atan(runwayY(v.into.path, v.touch, v, ground)[1])) * (1 - ease((since - 0.8) / 3.2))
      to.smoke = since; to.flaps = 1 - ease((since - 22) / 12); to.power = 0.12 + 0.45 * ease((since - 1) / 2) * ease((16 - since) / 4)
      to.phase = tau >= v.stands ? 'parked' : Math.abs(runwayAt(to.x, to.z)[1]) < 30 ? 'landing' : 'taxi-in'
      if (to.phase === 'parked') {
        // Engines run down once it stands; propellers start again before it leaves, jets while it is pushed.
        to.spin = Math.max(1 - ease((tau - v.stands - 3) / 9), v.back ? 0 : ease((tau - v.stay + 14) / 10)); to.power = 0.1 * to.spin
      }
    }
  } else if (leg === v.back) {
    to.phase = 'push'; to.spin = ease((time - 25) / 25); to.power = 0.08 * to.spin
  } else {
    const since = tau - v.lifts, b = ease((tau - v.rotates) / 5.5), line = leg.path.marks.line
    to.pitch = slope * (1 - b) + pOut * RAD * b
    to.power = s > line + 21 && speed > 1 ? 0.4 + 0.6 * ease(speed / 15) : 0.14
    to.flaps = 0.4
    if (since > 0) {
      const d = s - v.lift, [y0, rise] = runwayY(v.away.path, v.lift, v, ground)
      to.y = y0 + rise * d * Math.exp(-d / 160) + spec.rise * (Math.sqrt(d * d + 260 * 260) - 260)
      to.high = to.y - level; to.roll = bank(leg.path, s, speed) + tilt * Math.exp(-d / 60)
      to.pitch = Math.atan(rise) * (1 - b) + pOut * RAD * (b - 0.35 * ease((d - 1200) / 2500))
      to.gear = v.kind === 'twin' ? 1 : 1 - ease((since - 4) / 8); to.flaps = 0.4 * (1 - ease((d - 1600) / 900)); to.phase = 'climb'
    } else to.phase = s > line + 21 && speed > 0.01 ? 'takeoff' : Math.abs(runwayAt(to.x, to.z)[1]) < 45 ? 'runway' : speed < 0.01 ? 'hold' : 'taxi-out'
  }
  // How far the nose wheel is turned.
  if (!flying && speed) { const q = spotOn(leg.path, s + spec.base + 1.5), ax = q[0] - fore[0], az = q[1] - fore[1]; to.steer = Math.atan2(to.dx * az - to.dz * ax, to.dx * ax + to.dz * az) }
  return to
}
/** Height on the way down: 3 degrees over the last 3 nautical miles, 5.3 degrees beyond, and a flare at the end. */
export function glide(d: number) {
  const f = 130, low = Math.tan(3 * RAD), steep = Math.tan(5.3 * RAD), k = 500, knee = (q: number) => (q - 5556 + Math.sqrt((q - 5556) ** 2 + k * k)) / 2
  return low * (Math.sqrt(d * d + f * f) - f) + (steep - low) * (knee(d) - knee(0))
}
/** Height, and slope along the way, of the runway where the wheels touch or leave it. */
function runwayY(p: Path, s: number, v: Visit, ground: Ground): P2 {
  const a = spotOn(p, s), b = spotOn(p, s + 12), c = spotOn(p, s - 12), hw = v.spec.track / 2, u = unit(c, b)
  return [(ground(a[0] + u[1] * hw, a[1] - u[0] * hw) + ground(a[0] - u[1] * hw, a[1] + u[0] * hw)) / 2 + PAVED, (ground(b[0], b[1]) - ground(c[0], c[1])) / 24]
}
/** Leaning into a turn just as much as its pace asks. */
function bank(p: Path, s: number, speed: number) {
  const a = spotOn(p, s - 160), b = spotOn(p, s), c = spotOn(p, s + 160)
  return Math.atan((speed * speed * angle(unit(a, b), unit(b, c))) / 160 / G)
}
/** Rising to three metres and turning to the way out, seconds */
const HOVER = 11
function hover(v: Visit, tau: number, ground: Ground, to: Pose): Pose {
  const coming = tau < v.stay, leg = coming ? v.into : v.away, time = coming ? tau : tau - v.stay - HOVER, [s, speed] = pace(leg.motion, time), end = lengthOf(leg.path)
  spotOn(leg.path, s, here); spotOn(leg.path, s + 30, fore); spotOn(leg.path, s - 30, aft)
  const pad = spotOn(leg.path, coming ? end : 0), base = ground(pad[0], pad[1]) + PAVED, far = coming ? end - s : s
  let [dx, dz] = unit(aft, fore)
  if (time < 0) {
    const stood = unit(spotOn(v.into.path, v.touch - 5), spotOn(v.into.path, v.touch)), a = Math.atan2(stood[1], stood[0]) + angle(stood, [dx, dz]) * ease((time + 7) / 7)
    dx = Math.cos(a); dz = Math.sin(a)
  }
  to.x = here[0]; to.z = here[1]; to.dx = dx; to.dz = dz; to.speed = time < 0 ? 0 : speed; to.gear = 1; to.flaps = 0
  // The last three metres straight down, the first straight up.
  to.high = (coming ? 1 - ease((tau - v.into.motion.time) / 9) : ease((tau - v.stay) / 5)) * 3 + 0.13 * (Math.sqrt(far * far + 90 * 90) - 90); to.y = base + to.high
  to.roll = bank(leg.path, s, speed) * ease((far - 160) / 200); to.pitch = (coming ? 0.09 : -0.12) * ease(speed / 20) * (1 - 0.6 * ease((far - 500) / 600))
  to.phase = coming ? (tau >= v.touches ? 'parked' : 'air') : 'climb'
  const parked = to.phase === 'parked'
  to.spin = parked ? Math.max(1 - ease((tau - v.touches - 6) / 14), ease((tau - v.stay + 16) / 14)) : 1; to.power = parked ? 0.15 * to.spin : 0.6
  return to
}

let all: Visit[] | null = null
/** Every aircraft's visit of the day, worked out once. */
export const allVisits = () => (all ??= (DATA.flights as unknown as Row[]).map(visit))

/** Aircraft that stand there all day */
export const RESTING = (DATA.resting as unknown as { kind: Kind; livery: string; x: number; z: number; dx: number; dz: number }[]).map((r) => ({
  ...r,
  pose(ground: Ground, to: Pose): Pose {
    const { base, track } = SPECS[r.kind], hw = track / 2, g = (x: number, z: number) => ground(x, z) + PAVED, gl = g(r.x + r.dz * hw, r.z - r.dx * hw), gr = g(r.x - r.dz * hw, r.z + r.dx * hw)
    return Object.assign(to, blank(), { phase: 'parked' as Phase, x: r.x, z: r.z, dx: r.dx, dz: r.dz, y: (gl + gr) / 2, roll: Math.atan2(gl - gr, track), pitch: Math.atan2(g(r.x + r.dx * base, r.z + r.dz * base) - (gl + gr) / 2, base) })
  },
}))

// ---------------------------------------------------------------- the boards
export interface Line { no: string; place: string; /** hh:mm */ time: string; status: string; gate: string; domestic: boolean; livery: string }
const clock = (m: number) => `${String(Math.floor(mod(m) / 60)).padStart(2, '0')}:${String(Math.floor(mod(m) % 60)).padStart(2, '0')}`
/** The next flights in and out, soonest first, as the boards in the terminal show them. */
export function board(minutes: number, rows = 8): { arrivals: Line[]; departures: Line[] } {
  const list = allVisits().filter((v) => v.kind !== 'heli')
  const row = (v: Visit, out: boolean): [number, Line] => {
    // Flights stay on the board a while after they have come or gone.
    const past = out ? v.lifts - v.stay + 30 : 60, at = v.comes + (out ? v.stay : v.stands), left = mod(at - minutes + past) - past, tau = sinceSeen(v, minutes)
    const status = out
      ? left < v.stay - v.lifts ? 'Departed' : left < 0 ? 'Gate closed' : left < 22 ? 'Final call' : left < 60 ? 'Boarding' : left < 130 ? 'Go to gate' : 'On time'
      : left < 0 ? 'Arrived' : tau >= v.touches && tau < v.stands ? 'Landed' : left < 210 ? 'Approaching' : 'On time'
    return [left, { no: out ? v.out : v.in, place: out ? v.to : v.from, time: clock(Math.round(at / 5) * 5), status, gate: v.stand, domestic: v.kind === 'atr' || v.kind === 'twin', livery: v.livery }]
  }
  const sorted = (out: boolean) => list.map((v) => row(v, out)).sort((a, b) => a[0] - b[0]).slice(0, rows).map((r) => r[1])
  return { arrivals: sorted(false), departures: sorted(true) }
}
