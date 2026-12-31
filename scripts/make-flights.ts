// The timetable of Tribhuvan airport: sets each day's flights so that the runway is never shared and no
// two aircraft come near one another, on the ground or in the air, and writes src/world/valley/flights.json.
// The taxiways, stand lines and service roads are OpenStreetMap's (scripts/blender/data/airfield.json, ODbL).
// Which flight uses which stand, when, and by which side it leaves are the game's own; airlines are made up.
// Run: npx tsx scripts/make-flights.ts
import { readFileSync, writeFileSync } from 'node:fs'
import type { Kind, P2, Pose, Row, Visit } from '../src/world/valley/flights'

const OUT = 'src/world/valley/flights.json'
const osm = JSON.parse(readFileSync('scripts/blender/data/airfield.json', 'utf8')).ways as Record<string, P2[]>
const last = <T>(a: T[]) => a[a.length - 1]
const ways = {
  F: osm[340948566], B: osm[340948570].slice().reverse(), BN: [last(osm[340948566]), ...osm[1550068580].slice().reverse(), ...osm[340948570].slice(0, 6).reverse()],
  D: [...osm[340948567].slice().reverse().filter((q) => q[0] >= -731), ...osm[909580859].slice(1)],
  Cin: [...osm[340948569].slice().reverse(), last(osm[1550068578].slice().reverse())], Cnorth: osm[1550068577].slice().reverse(), Csouth: osm[909580861].slice().reverse(), Cback: osm[909580862],
  H: [...osm[32131930], ...osm[909580841].slice(1, 4)], G: [...osm[909580835], ...osm[1550068565].slice(0, 6).reverse(), last(osm[340948566])],
}
const north = osm[340948571].slice().reverse()
const stands: { id: string; kind: Kind; line: P2[] }[] = [
  ...([[3, 909580851, 'wide'], [4, 909580850, 'wide'], [5, 909580849, 'narrow'], [6, 909580848, 'narrow'], [7, 909580847, 'atr'], [8, 909580846, 'narrow'], [9, 909580845, 'atr'], [10, 909580844, 'atr']] as const).map(([id, way, kind]) => ({ id: String(id), kind: kind as Kind, line: [osm[way][0], last(osm[way])].map((q) => (id === 10 ? [q[0] + 1.9, q[1] - 4.6] : q)) as P2[] })),
  { id: 'D3', kind: 'twin', line: osm[909580837] },
  { id: 'D4', kind: 'twin', line: [...osm[909580838], ...north.filter((q) => q[1] > -1722 && q[1] < -1700)] },
  // The pad, the way the nose points on it, and the way out (estimated: the map has no pads here)
  { id: 'H1', kind: 'heli', line: [[-520, -1470], [-517.5, -1460.3], [-525, -1478.7]] },
  { id: 'H2', kind: 'heli', line: [[-490, -1440], [-487.5, -1430.3], [-495, -1448.7]] },
]
// In radians: how the approach is joined, and how far the climb turns away; west is positive.
const bound: Record<string, P2> = {
  Pokhara: [0.9, 1.7], Bharatpur: [0.5, 0.9], Nepalgunj: [1, 1.5], Bhairahawa: [0.7, 1.2], Biratnagar: [-0.6, -1.4], Bhadrapur: [-0.8, -1.6], Janakpur: [-0.3, -0.8], Lukla: [-0.9, -2], Phaplu: [-0.8, -1.8], Tumlingtar: [-0.9, -1.9],
  Delhi: [0, 1.5], Doha: [0, 1.2], Dubai: [0, 1.35], Bangkok: [0, -1.1], Guangzhou: [0, -1.7], Singapore: [0, -0.9], Mumbai: [0, 1],
  Langtang: [1.2, 0.7], 'Everest Base Camp': [0.9, 0.5], Gosaikunda: [1.3, 0.9],
}
// ---- what is wanted: kind, stand, livery, numbers, places, about when it is seen, least time on the stand
type Want = [Kind, string, string, string, string, string, string, number, number]
const wants: Want[] = [
  ['wide', '3', 'annapurna', 'ANP 416', 'Dubai', 'ANP 409', 'Bangkok', 1040, 180],
  // Asleep here overnight: in late, out with the first light
  ['atr', '10', 'gurans', 'GRN 672', 'Biratnagar', 'GRN 401', 'Pokhara', 1080, 440], ['atr', '9', 'himchuli', 'HMC 588', 'Bhairahawa', 'HMC 503', 'Bharatpur', 1100, 440],
  ['narrow', '5', 'annapurna', 'ANP 228', 'Delhi', 'ANP 205', 'Delhi', 1190, 380],
  ['narrow', '6', 'siam', 'SMO 319', 'Bangkok', 'SMO 320', 'Bangkok', 420, 130], ['narrow', '8', 'indus', 'IDW 21', 'Delhi', 'IDW 22', 'Delhi', 780, 130],
  ['narrow', '6', 'jade', 'JDC 803', 'Guangzhou', 'JDC 804', 'Guangzhou', 960, 130],
  ['atr', '7', 'himchuli', 'HMC 512', 'Pokhara', 'HMC 541', 'Nepalgunj', 330, 90], ['twin', 'D3', 'lekali', 'LKL 114', 'Lukla', 'LKL 115', 'Lukla', 300, 60],
  ['atr', '10', 'gurans', 'GRN 406', 'Pokhara', 'GRN 655', 'Bhadrapur', 520, 90], ['twin', 'D4', 'lekali', 'LKL 162', 'Phaplu', 'LKL 163', 'Tumlingtar', 640, 60],
  ['atr', '9', 'himchuli', 'HMC 522', 'Janakpur', 'HMC 517', 'Pokhara', 700, 90], ['atr', '7', 'gurans', 'GRN 424', 'Bharatpur', 'GRN 621', 'Biratnagar', 860, 90],
  ['heli', 'H1', 'heli', 'HK 7', 'Everest Base Camp', 'HK 8', 'Langtang', 400, 80], ['heli', 'H2', 'heli', 'HK 3', 'Langtang', 'HK 4', 'Gosaikunda', 700, 80], ['heli', 'H1', 'heli', 'HK 11', 'Gosaikunda', 'HK 12', 'Everest Base Camp', 930, 80],
]
/** No take-off or landing between these (the airport sleeps after midnight) */
const SHUT = [45, 340]

// Aircraft that stay all day: a night-stopper with a fault, and small ones resting on the north apron.
const nosed = (line: P2[], back: number) => { const e = last(line), a = line[line.length - 2], l = Math.hypot(e[0] - a[0], e[1] - a[1]), u = [(e[0] - a[0]) / l, (e[1] - a[1]) / l]; return { x: +(e[0] - u[0] * back).toFixed(1), z: +(e[1] - u[1] * back).toFixed(1), dx: +u[0].toFixed(4), dz: +u[1].toFixed(4) } }
const resting = [
  { kind: 'wide', livery: 'dhow', ...nosed(stands.find((s) => s.id === '4')!.line, 32) },
  { kind: 'atr', livery: 'himchuli', ...nosed(osm[1550068566].slice(0, 7), 14) }, { kind: 'atr', livery: 'gurans', ...nosed(osm[909580839].slice(0, 6), 14) },
  { kind: 'twin', livery: 'lekali', ...nosed(osm[220704665].slice().reverse(), 9) },
]
writeFileSync(OUT, JSON.stringify({ stands, ways, bound, resting, flights: [] }))
const F = await import('../src/world/valley/flights')
const { DAY, SPECS, visit, poseOf, runwayAt, blank } = F
interface At { x: number; z: number; dx: number; dz: number; high: number; kind: Kind; strip: boolean; still: boolean }
const flat = () => 0, mod = (a: number) => ((a % DAY) + DAY) % DAY
const place = (v: Visit, tau: number): At | null => {
  const p: Pose = poseOf(v, v.comes + tau, flat, blank())
  if (p.phase === 'gone') return null
  const [a, r] = runwayAt(p.x, p.z), s = SPECS[v.kind]
  return { x: p.x, z: p.z, dx: p.dx, dz: p.dz, high: p.high, kind: v.kind, still: p.phase === 'parked', strip: v.kind !== 'heli' && p.high < (p.phase === 'climb' ? 12 : 22) && a > -150 && a < 3400 && Math.abs(r) < 23 + s.nose * 0.9 }
}
/** Seen from above, the least gap between two aircraft, each a body and a pair of wings. */
function clear(a: At, b: At) {
  const d = Math.hypot(a.x - b.x, a.z - b.z)
  if (d > 75) return d - 62
  const bars = (p: At) => { const s = SPECS[p.kind], tail = s.length - s.nose; return [[p.x + p.dx * s.nose, p.z + p.dz * s.nose, p.x - p.dx * tail, p.z - p.dz * tail, s.length * 0.055], [p.x - p.dz * s.span * 0.5, p.z + p.dx * s.span * 0.5, p.x + p.dz * s.span * 0.5, p.z - p.dx * s.span * 0.5, s.span * 0.045]] }
  let least = Infinity
  for (const p of bars(a)) for (const q of bars(b)) for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const f = i / 12, g = j / 12; least = Math.min(least, Math.hypot(p[0] + (p[2] - p[0]) * f - q[0] - (q[2] - q[0]) * g, p[1] + (p[3] - p[1]) * f - q[1] - (q[3] - q[1]) * g) - p[4] - q[4]) }
  return least
}
/** Too near one another, or both at the runway? */
function clash(a: At, b: At) {
  if (a.strip && b.strip) return true
  const d = Math.hypot(a.x - b.x, a.z - b.z)
  if (a.high > 20 && b.high > 20) return d < 650 && Math.abs(a.high - b.high) < 130
  return d < 75 && Math.abs(a.high - b.high) < 18 && clear(a, b) < 4
}
// Every way in and every way out is worked out once, second by second; for each two of them, which
// starts (one so many seconds after the other) would bring the aircraft together. The rest is a puzzle.
const LEAD = 700
const base = (w: Want): Row => ({ ...(w[3] === 'ANP 416' ? { far: true } : {}), kind: w[0], stand: w[1], livery: w[2], in: w[3], from: w[4], out: w[5], to: w[6], comes: 0, goes: LEAD, hold: 3 })
interface Part { at: At[]; mark: number }
const parts = wants.map((w): { into: Part; away: Part; stood: At } => {
  const v = visit(base(w), 0), into = Array.from({ length: Math.ceil(v.stands) + 1 }, (_, t) => place(v, t)!), away = Array.from({ length: Math.floor(v.whole - LEAD) }, (_, t) => place(v, LEAD + t)!)
  return { into: { at: into, mark: Math.round(v.touches) }, away: { at: away, mark: Math.round(v.lifts - LEAD) }, stood: place(v, LEAD - 1)! }
})
const list = parts.flatMap((p) => [p.into, p.away]), n = list.length, near: Uint8Array[] = []
console.log('ways', n)
for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
  const no = new Uint8Array(DAY)
  if (j < i) { const o = near[j * n + i]; for (let d = 0; d < DAY; d++) no[mod(-d)] = o[d] }
  else if (i >> 1 !== j >> 1) list[i].at.forEach((a, ta) => list[j].at.forEach((b, tb) => { const d = mod(ta - tb); if (!no[d] && clash(a, b)) for (const w of a.strip && b.strip ? [-4, -3, -2, -1, 0, 1, 2, 3, 4] : [-1, 0, 1]) no[mod(d + w)] = 1 }))
  near.push(no)
}
// Who, standing, is in whose way?
const blocks = list.map((p, i) => parts.map((q, k) => (i >> 1 === k ? [] : p.at.map((a, t) => (clash(a, q.stood) ? t : -1)).filter((t) => t >= 0))))
let seed = 7
const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
const still: At[] = resting.map((r) => ({ ...r, kind: r.kind as Kind, high: 0, strip: false, still: true }))
list.forEach((p, i) => { const t = p.at.findIndex((a) => still.some((b) => clash(a, b))); if (t >= 0) console.log('RESTING IN THE WAY of', wants[i >> 1][3], i % 2 ? 'out' : 'in', Math.round(p.at[t].x), Math.round(p.at[t].z)) })
const quiet = (t: number) => mod(t) > SHUT[0] && mod(t) < SHUT[1]
const worth = { wide: 2.6, narrow: 2, atr: 1.3, twin: 1.6, heli: 1 }
let best: { score: number; set: Map<number, [number, number]> } = { score: 0, set: new Map() }
for (let round = 0; round < 90000; round++) {
  // Start again from part of the best so far.
  const set = new Map([...best.set].filter(() => random() < (round % 50 ? 0.72 : 0.1)))
  const order = wants.map((_, i) => i).filter((i) => !set.has(i)).map((i) => [random() - worth[wants[i][0]] * 0.12, i]).sort((a, b) => a[0] - b[0]).map((q) => q[1])
  const free = (part: number, at: number) => { for (const [k, [c, g]] of set) { if (near[k * 2 * n + part][mod(at - c)] || near[(k * 2 + 1) * n + part][mod(at - g)]) return false } return true }
  const inTheWay = (part: number, at: number) => { for (const [k, [c, g]] of set) for (const t of blocks[part][k]) if (mod(at + t - c - parts[k].into.at.length) < mod(g - c - parts[k].into.at.length)) return true; return false }
  for (const i of order) {
    const { into, away } = parts[i], rest = wants[i][8], first = Math.floor(random() * 60), helicopter = wants[i][0] === 'heli', night = rest > 300
    let set2: [number, number] | null = null
    for (let k = 0; k < 170 && !set2; k++) {
      const comes = mod(wants[i][7] - 100 + (k * (night ? 2 : 3) + first)), end = comes + into.at.length
      if ((helicopter ? quiet(comes + into.mark) || mod(comes) > 1080 : quiet(comes + into.mark)) || !free(i * 2, comes) || inTheWay(i * 2, comes)) continue
      for (let w = rest; w < rest + (night ? 260 : 200); w++) {
        const goes = mod(end + w)
        if (into.at.length + w + away.at.length > 1410 || quiet(goes + away.mark) || !free(i * 2 + 1, goes) || inTheWay(i * 2 + 1, goes)) continue
        // Its stand is its own, and it is in nobody's way while it stands there.
        let bad = false
        for (const [k2, [c, g]] of set) {
          if (wants[k2][1] === wants[i][1] && (mod(c - comes) < mod(goes - comes) + 90 || mod(comes - c) < mod(g - c) + 90)) bad = true
          for (const [p, at] of [[k2 * 2, c], [k2 * 2 + 1, g]]) for (const t of blocks[p][i]) if (mod(at + t - end) < w) bad = true
          if (bad) break
        }
        if (bad) continue
        set2 = [comes, goes]
        break
      }
    }
    if (set2) set.set(i, set2)
  }
  const score = [...set.keys()].reduce((s, i) => s + worth[wants[i][0]], 0)
  if (score >= best.score) { if (score > best.score) console.log(round, set.size, score.toFixed(1)); best = { score, set } }
}
const flights: Row[] = [...best.set].map(([i, [comes, goes]]) => ({ ...base(wants[i]), comes, goes }))
const table = flights.map((f) => { const v = visit(f, 0); return Array.from({ length: DAY }, (_, t) => place(v, mod(t - f.comes))) })
for (const f of [...flights].sort((a, b) => a.comes - b.comes)) { const v = visit(f, 0); console.log(f.kind.padEnd(7), f.stand.padEnd(3), f.in, '->', f.out, 'seen', f.comes, 'lands', Math.round(mod(f.comes + v.touches)), 'stands', Math.round(v.stands - v.touches), 's later; off stand', f.goes, 'in the air', Math.round(mod(f.comes + v.lifts)), Math.round(v.lifts - v.stay), 's later') }
let busy = 0
for (let t = 0; t < DAY; t++) if (table.some((o) => o[t]?.strip)) busy++
console.log(flights.length, 'visits of', wants.length, '; runway in use', busy, 's of', DAY)
flights.sort((a, b) => a.comes - b.comes)
writeFileSync(OUT, JSON.stringify({ stands, ways, bound, resting, flights }))
