// The flights of Tribhuvan airport and what goes on round them: everything follows the clock, nothing
// meets anything else, wheels stay on the paving, and names read the right way round on both sides.
import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { hullOf } from '../src/world/valley/aircraft'
import { allLife, cartOf, CARTS, DOOR, placeOf, plan, CHOICE, ROOM, type Doer } from '../src/world/valley/airport-life'
import DATA from '../src/world/valley/flights.json'
import { allVisits, blank, board, DAY, onRunway, PAVED, poseOf, RESTING, runwayAt, RUNWAY, SPECS, spotOn, type Kind, type P2, type Pose } from '../src/world/valley/flights'

const slope = (x: number, z: number) => 100 + x * 0.004 - z * 0.003, flat = (_x: number, _z: number) => 0
const visits = allVisits(), at = (i: number, t: number, ground = flat): Pose => poseOf(visits[i], t, ground, blank())
const down = (p: Pose) => p.phase !== 'gone' && p.high < 0.02
const rect = (x: number, z: number, dx: number, dz: number, f0: number, f1: number, w: number): P2[] => [[f0, w], [f1, w], [f1, -w], [f0, -w]].map(([f, l]) => [x + dx * f + dz * l, z + dz * f - dx * l])
/** Whether two convex shapes overlap */
const meet = (a: P2[], b: P2[]) => {
  for (const s of [a, b]) for (let i = 0; i < s.length; i++) {
    const p = s[i], q = s[(i + 1) % s.length], nx = q[1] - p[1], nz = p[0] - q[0], span = (o: P2[]) => { const d = o.map((v) => v[0] * nx + v[1] * nz); return [Math.min(...d), Math.max(...d)] }, [a0, a1] = span(a), [b0, b1] = span(b)
    if (a1 < b0 || b1 < a0) return false
  }
  return true
}
const HALF: Record<Kind, number> = { atr: 1.4, twin: 0.85, narrow: 2, wide: 2.85, heli: 1 }
/** The body and the two wings, seen from above */
const outline = (k: Kind, { x, z, dx, dz }: { x: number; z: number; dx: number; dz: number }): P2[][] => {
  const s = SPECS[k], jet = k === 'narrow' || k === 'wide', w = (f: number, l: number): P2 => [x + dx * f + dz * l, z + dz * f - dx * l], h = s.span / 2
  const root = jet ? s.span * 0.15 : 1.8, tip = jet ? -s.span * 0.12 : 1.4, chord = jet ? 2 : 1.6, back = jet ? -s.span * 0.03 : -0.6
  return [rect(x, z, dx, dz, s.nose - s.length, s.nose, HALF[k]), ...(k === 'heli' ? [] : [1, -1].map((q): P2[] => [w(root, 0), w(tip, h * q), w(tip - chord, h * q), w(back, 0)]))]
}
const inside = (p: number[][], x: number, z: number) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k }
const near = (line: number[][], x: number, z: number) => Math.min(...line.slice(1).map((b, i) => { const a = line[i], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t) }))

describe('flights', () => {
  it('is the same for everyone at the same minute, and the same every day', () => {
    for (const t of [12.5, 452, 571.3, 800, 1396]) for (let i = 0; i < visits.length; i++) { expect(at(i, t)).toEqual(at(i, t)); expect(at(i, t + DAY).x).toBeCloseTo(at(i, t).x, 5) }
    expect(board(700)).toEqual(board(700))
    expect(plan(CHOICE).people.length).toBe(allLife().people.length)
  })

  it('has domestic, international and helicopter flights of every kind', () => {
    expect(new Set(visits.map((v) => v.kind))).toEqual(new Set(['atr', 'twin', 'narrow', 'wide', 'heli']))
    const b = board(600)
    expect(b.arrivals).toHaveLength(8); expect(b.departures.some((l) => l.domestic) && b.departures.some((l) => !l.domestic)).toBe(true)
  })

  it('never has two aircraft on the runway, or on one stand', () => {
    for (let t = 0; t < DAY; t += 0.5) {
      const on: string[] = [], stands: string[] = []
      visits.forEach((v, i) => {
        const p = at(i, t)
        if (p.phase === 'gone' || v.kind === 'heli') return
        const [along, right] = runwayAt(p.x, p.z)
        if (p.high < 15 && Math.abs(right) < RUNWAY.half && along > -60 && along < 3330) on.push(v.in)
        if (p.phase === 'parked') stands.push(v.stand)
      })
      expect(on.length, `${t}: ${on}`).toBeLessThan(2); expect(new Set(stands).size).toBe(stands.length)
    }
  })

  it('keeps every aircraft clear of every other', () => {
    const rest = RESTING.map((r) => ({ kind: r.kind, p: r.pose(flat, blank()) }))
    for (let t = 0; t < DAY; t += 0.5) {
      const now = [...visits.map((v, i) => ({ kind: v.kind, p: at(i, t) })).filter((a) => a.p.phase !== 'gone'), ...rest]
      for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) {
        const a = now[i], b = now[j]
        if (Math.abs(a.p.high - b.p.high) > 25 || Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) > 75) continue
        expect(outline(a.kind, a.p).some((s) => outline(b.kind, b.p).some((q) => meet(s, q))), `${t}`).toBe(false)
      }
    }
  }, 120000)

  it('keeps wheels on the ground and on runway, taxiways and aprons', () => {
    const civic = JSON.parse(readFileSync('scripts/blender/data/civic.json', 'utf8')), aprons: number[][][] = [civic.apron, civic.apronNorth, civic.apronMaintenance], ways = [...Object.values(DATA.ways), ...DATA.stands.map((s) => s.line)] as number[][][]
    // F is paved 15.5 m to each side, the others 11.5 and more.
    visits.forEach((v, i) => {
      for (let t = 0; t < v.whole; t += 1) {
        const p = at(i, v.comes + t, slope)
        if (!down(p)) continue
        const hw = v.spec.track / 2, middle = (slope(p.x + p.dz * hw, p.z - p.dx * hw) + slope(p.x - p.dz * hw, p.z + p.dx * hw)) / 2 + PAVED
        expect(Math.abs(p.y - middle)).toBeLessThan(0.02)
        const [along, right] = runwayAt(p.x, p.z), strip = along > 0 && along < 3309 && (Math.abs(right) < RUNWAY.half || (along > 3000 && right > 0 && right < 60))
        expect(strip || aprons.some((a) => inside(a, p.x, p.z)) || ways.some((w) => near(w, p.x, p.z) < (w === (DATA.ways as unknown as Record<string, number[][]>).F ? 13 : 9)), `${v.in} ${t} ${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBe(true)
      }
    })
  })

  it('moves without jumps all day, across midnight too', () => {
    const step = 0.1
    visits.forEach((v, i) => {
      let was: Pose | null = null
      for (let t = 0; t < DAY + 1; t += step) {
        const p = at(i, t)
        if (was && was.phase !== 'gone' && p.phase !== 'gone' && p.tau > was.tau) {
          const d = Math.hypot(p.x - was.x, p.z - was.z), turn = Math.abs(Math.atan2(was.dx * p.dz - was.dz * p.dx, was.dx * p.dx + was.dz * p.dz))
          expect(d, `${v.in} ${t}`).toBeLessThan(Math.max(p.speed < 0 ? -p.speed : p.speed, Math.abs(was.speed)) * step + 0.12)
          expect(Math.abs(p.y - was.y)).toBeLessThan(1.6); expect(turn, `${v.in} ${t}`).toBeLessThan(0.09); expect(Math.abs(p.pitch - was.pitch)).toBeLessThan(0.03); expect(Math.abs(p.roll - was.roll)).toBeLessThan(0.06)
        }
        was = p
      }
    })
  }, 60000)

  it('lands at real speeds, nose up, and comes down the glide', () => {
    for (const v of visits) {
      if (v.kind === 'heli') continue
      const p = poseOf(v, v.comes + v.touches - 0.2, flat, blank())
      expect(p.speed).toBeGreaterThan(38); expect(p.speed).toBeLessThan(80); expect(p.pitch).toBeGreaterThan(0.03); expect(p.high).toBeLessThan(0.6)
      const [a] = runwayAt(...spotOn(v.away.path, v.lift)); expect(a).toBeGreaterThan(300); expect(onRunway(a)[0]).toBeDefined()
    }
  })

  it('writes names that read properly on both sides', () => {
    for (const kind of ['atr', 'twin', 'narrow', 'wide'] as const) for (const [k, g] of hullOf(kind).entries()) {
      const side = k ? 1 : -1, pos = g.getAttribute('position'), uv = g.getAttribute('uv'), index = g.getIndex()!, p = [0, 1, 2].map(() => new Vector3()), e = new Vector3(), f = new Vector3()
      let out = 0, all = 0, right = 0, lines = 0
      for (let i = 0; i < index.count; i += 3) {
        const q = [0, 1, 2].map((j) => index.getX(i + j)); q.forEach((c, j) => p[j].fromBufferAttribute(pos, c))
        e.subVectors(p[1], p[0]).cross(f.subVectors(p[2], p[0]))
        if (Math.abs(e.x) < e.length() * 0.5 || e.length() < 1e-6) continue
        all++; if (Math.sign(e.x) === side) out++
        // Seen from outside, the right of a picture lies aft on the left side and forward on the right side.
        for (const [a, b] of [[0, 1], [1, 2]]) { const along = (p[b].z - p[a].z) * -side, u = uv.getX(q[b]) - uv.getX(q[a]); if (Math.abs(along) > 0.01) { lines++; if (Math.sign(along) === Math.sign(u)) right++ } }
      }
      expect(out, `${kind} ${side}`).toBe(all); expect(right).toBe(lines); expect(all).toBeGreaterThan(20)
    }
  })
})

describe('the airport at work', () => {
  const { machines, people, doors } = allLife()
  it('keeps vehicles clear of aircraft and of one another', () => {
    const rest = RESTING.map((r) => ({ i: -1, kind: r.kind, p: r.pose(flat, blank()) })), hits: string[] = []
    for (let t = 0; t < DAY; t += 1) {
      const planes = [...visits.map((v, i) => ({ i, kind: v.kind, p: at(i, t) })).filter((a) => down(a.p)), ...rest].map((a) => ({ ...a, s: outline(a.kind, a.p) }))
      const cars = machines.flatMap((m) => { const q = placeOf(m, t, ROOM[m.gear][1]); if (!q) return []; const [w, l] = ROOM[m.gear], r = [rect(q.x, q.z, q.dx, q.dz, -l, l, w)]; if (m.tail) for (const c of CARTS) { const k = cartOf(q, c); r.push(rect(k.x, k.z, k.dx, k.dz, -1.4, 1.4, 0.75)) } return [{ m, q, r }] })
      // The tug reaches in under the nose of the one it pushes.
      for (const c of cars) for (const a of planes) if (Math.hypot(c.q.x - a.p.x, c.q.z - a.p.z) < 50 && !(c.m.gear === 'tug' && a.i >= 0 && c.m.id === `tug${visits[a.i].stand}`) && c.r.some((r) => a.s.some((s) => meet(r, s)))) hits.push(`${t} ${c.m.id} ${a.kind}`)
      for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { const a = cars[i], b = cars[j]; if (Math.hypot(a.q.x - b.q.x, a.q.z - b.q.z) < 24 && a.r.some((r) => b.r.some((s) => meet(r, s)))) hits.push(`${t} ${a.m.id} ${b.m.id}`) }
    }
    expect(hits).toEqual([])
  }, 120000)
  it('moves vehicles and people without jumps', () => {
    const jumps: string[] = []
    for (const d of [...machines, ...people] as (Doer & { from?: number })[]) { let was: P2 | null = null; for (let t = 0; t <= DAY; t += 0.25) { const q = placeOf(d, t, 1); if (q && was && Math.hypot(q.x - was[0], q.z - was[1]) > 3) jumps.push(`${d.id} ${t}`); was = q ? [q.x, q.z] : null } }
    expect(jumps).toEqual([])
  }, 120000)
  it('lets passengers on and off only while the door is open', () => {
    let on = 0
    for (const p of people) {
      const m = /^v(\d+)([ae])\d/.exec(p.id)
      if (!m) continue
      const i = +m[1], v = visits[i], leg = p.legs.find((l) => l.steps)!, first = (((leg.at - v.comes) % DAY) + DAY) % DAY, last = first + leg.motion.time
      expect(m[2] === 'a' ? first : last, p.id).toBeGreaterThan(doors[i][0] - 0.1); expect(m[2] === 'a' ? first : last, p.id).toBeLessThan(doors[i][1] + 0.1); on++
      expect(Math.max(leg.steps![2], leg.steps![3])).toBe(DOOR[v.kind as 'atr'].sill)
    }
    expect(on).toBeGreaterThan(150)
  })
  it('knows where everyone is at every moment', () => {
    const lost = new Set<string>()
    for (const d of [...machines, ...people]) for (let t = 0; t < DAY; t += 5) { const q = placeOf(d, t, 1); if (q && ![q.x, q.z, q.dx, q.dz, q.speed, q.up].every(Number.isFinite)) lost.add(d.id) }
    expect([...lost]).toEqual([])
  })
  it('never crowds the place', () => {
    let most = 0
    for (let t = 0; t < DAY; t += 3) most = Math.max(most, people.filter((p) => placeOf(p, t, 1)).length)
    expect(most).toBeGreaterThan(30); expect(most).toBeLessThan(130)
  })
})
