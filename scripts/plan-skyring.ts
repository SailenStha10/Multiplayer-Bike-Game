// Sets out the ring bridge at Kusunti Height, on the Ring Road by Ekantakuna, on the game's own roads: an
// ellipse lying askew over all four carriageways, a landing with a stair and a lift tower at each side, and
// four columns on the two dividers. Shape and place are read off press photographs (CREDITS.md): it stands
// just west of the bend, 38 m from the lane that joins on the north.
//   npx tsx scripts/plan-skyring.ts      writes src/world/valley/skyring.json
import { readFileSync, writeFileSync } from 'node:fs'
import { buildNepal } from '../src/shared/nepal'
import { needs, type Bridge, type Stair } from '../src/world/valley/footbridges'
import { TRUSS, type Ring } from '../src/world/valley/skyring'

type P = [number, number]
const world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))), v = world.valley!, net = world.net
const covered = (p: P, m: number) => net.covered(v.x + p[0], v.z + p[1], -1, m), land = (p: P) => v.ground(v.x + p[0], v.z + p[1]) - v.y
const n = net.nearest(v.x - 5156, v.z + 2719, 20)!, c = net.chains[n.chain], a0 = c.points[n.i], b0 = c.points[n.i + 1], l0 = Math.hypot(b0[0] - a0[0], b0[2] - a0[2]), s0 = Math.sign(b0[0] - a0[0])
/** Along the road to the east, and across it to the south. */
const u: P = [((b0[0] - a0[0]) / l0) * s0, ((b0[2] - a0[2]) / l0) * s0], w: P = [-u[1], u[0]], origin: P = [n.x - v.x, n.z - v.z]
const at = (x: number, y: number): P => [origin[0] + u[0] * x + w[0] * y, origin[1] + u[1] * x + w[1] * y]
// The kerbs at either side, and the middles of the two dividers.
const edges: number[] = []
for (let y = -24, on = false; y < 26; y += 0.05) { const k = covered(at(0, y), 0); if (k !== on) { edges.push(+y.toFixed(2)); on = k } }
// Lanes further off, behind the footpath on the north, do not count.
while (edges[1] < -14) edges.shift()
if (edges[0] < -18) edges.shift()
console.log('road edges across', edges.join(' '))
const north = edges[0], gapN: P = [edges[1], edges[2]], south = edges[edges.length - 1] < 21 ? edges[edges.length - 1] : edges.filter((y) => y < 21).at(-1)!, gapS: P = [edges.at(-3)!, edges.at(-2)!]
const A = 21.5, B = 10, dir: P = [0.58, 0.815], reach = Math.hypot(A * dir[1], B * dir[0]), slip = (dir[0] * dir[1] * (A * A - B * B)) / reach
const mid = (north + south) / 2 + 0.1, N = 48
const point = (t: number): P => { const p = Math.cos(t) * A, q = Math.sin(t) * B; return [p * dir[0] - q * dir[1], mid + p * dir[1] + q * dir[0]] }
/** Where the ring reaches furthest south: the southern landing joins it there. */
const tip = Math.atan2(B * dir[0], A * dir[1])
const ring = Array.from({ length: N }, (_, i) => at(...point(tip + (i / N) * Math.PI * 2)))
let top = -Infinity
for (const p of ring) for (const d of [0, 1.3]) { const q = net.nearest(v.x + p[0] + d, v.z + p[1], 1); if (q && q.dist < q.half + 1) top = Math.max(top, q.y - v.y) }
const level = +(top + 5.25 + TRUSS).toFixed(2)
const DEEP = 4, HALF = 2.2
const landings = [1, -1].map((e): Ring['landings'][number] => {
  const x = slip * e, y = mid + reach * e, corner = (i: number, j: number) => at(x + i * HALF * e, y + j * e)
  // Seen from above it is the same from either side: the stair goes one way along the road, the lift stands on the other.
  const out: P = [w[0] * e, w[1] * e], way: P = [u[0] * e, u[1] * e], middle = at(x, y + (DEEP - 0.35) / 2 * e + 0.55 * e)
  return { middle, out, way, slab: [corner(-1, 0), corner(1, 0), corner(1, DEEP), corner(-1, DEEP)], lift: at(x - (HALF + 1.55) * e, y + (DEEP / 2 + 0.55) * e) }
})
const stairs = landings.map((q): Stair => {
  const from: P = [q.middle[0] + q.way[0] * HALF, q.middle[1] + q.way[1] * HALF]
  let long = 14
  for (let k = 0; k < 6; k++) long = needs(level - land([from[0] + q.way[0] * long, from[1] + q.way[1] * long]), false)
  return { deck: 0, from, dir: q.way, long, fold: 0 }
})
// Columns where the ring crosses the dividers.
const piers: P[] = []
for (const g of [gapN, gapS]) { const y = (g[0] + g[1]) / 2; for (let i = 0, was = 0; i <= 2000; i++) { const p = point((i / 2000) * Math.PI * 2), d = p[1] - y; if (i && Math.sign(d) !== Math.sign(was)) piers.push(at(p[0], y)); was = d } }
for (const p of piers) if (covered(p, 0.6)) console.log('a column too near the road', p.map((k) => k.toFixed(1)))
for (const q of landings) for (const p of [...q.slab.slice(2), q.lift]) if (covered(p, 0.3)) console.log('a landing on a road', p)
stairs.forEach((s) => { for (let k = 0; k <= s.long + 1; k += 0.5) for (const o of [-1.3, 1.3]) { const p: P = [s.from[0] + s.dir[0] * k - s.dir[1] * o, s.from[1] + s.dir[1] * k + s.dir[0] * o]; if (covered(p, 0.1)) console.log('a stair on a road', k, o) } })
const half = N / 2, one = ring.slice(0, half + 1), two = [ring[0], ...ring.slice(half).reverse()], round = (p: P): P => [+p[0].toFixed(3), +p[1].toFixed(3)]
const [ls, ln] = landings.map((q) => q.middle)
const out: Bridge & { ring: Ring } = {
  id: 2, kind: 'loop', level, decks: [[ls, ...one, ln], [ls, ...two, ln]].map((d) => d.map(round)), piers: piers.map(round),
  stairs: stairs.map((s) => ({ ...s, from: round(s.from), dir: [+s.dir[0].toFixed(5), +s.dir[1].toFixed(5)] as P, long: +s.long.toFixed(2) })),
  ring: { line: ring.map(round), landings: landings.map((q) => ({ middle: round(q.middle), out: q.out.map((k) => +k.toFixed(5)) as P, way: q.way.map((k) => +k.toFixed(5)) as P, slab: q.slab.map(round), lift: round(q.lift) })) },
}
writeFileSync('src/world/valley/skyring.json', JSON.stringify(out))
console.log('level', level, 'stairs', stairs.map((s) => s.long.toFixed(1)).join(), 'columns', piers.length, 'at', piers.map((p) => p.map((k) => k.toFixed(1)).join()).join(' | '))
