// Sets out the valley's overhead pedestrian bridges on the game's own roads: where each deck ends, which way
// its stairs come down, and where piers may stand. Decks and stairs start from the ones mapped in
// OpenStreetMap (scripts/blender/data/footbridges.json, from scripts/extract-campus.py) and are moved only as
// far as it takes to keep every post off the carriageways and out of the houses.
//   npx tsx scripts/plan-footbridges.ts      writes src/world/valley/footbridges.json
import { readFileSync, writeFileSync } from 'node:fs'
import { buildNepal } from '../src/shared/nepal'
import { setBack } from '../src/world/valley/setback'
import { CLEAR, DECK, FLIGHT, footOf, needs, WIDE, type Bridge, type Stair } from '../src/world/valley/footbridges'

type P = [number, number]
interface Mapped { id: number; p: P[]; steps: P[][]; tags: Record<string, string> }
const world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))), v = world.valley!, net = world.net, works = world.works!
const manifest = JSON.parse(readFileSync('public/models/valley/manifest.json', 'utf8')) as { landmarks: { clears?: P[][] }[] }
const ONLY = process.argv[2]?.split(',').map(Number)
const mapped = (JSON.parse(readFileSync('scripts/blender/data/footbridges.json', 'utf8')) as Mapped[])
  // A long narrow bridge over a lane and one over a country road, not city overpasses; and one near Koteshwor
  // whose far end comes down where the game's roads and houses leave no room at all.
  .filter((b) => b.id !== 204259216 && b.id !== 283070917 && b.id !== 1091006194 && b.id !== 1091006196 && (!ONLY || ONLY.includes(b.id)))
// Opened at Babarmahal by the District Court in 2026, after the map was made: the spot is from the news, the line an estimate.
{ const n = net.nearest(v.x - 3948, v.z - 246, 3)!, c = net.chains[n.chain], a = c.points[n.i], b = c.points[n.i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), q: P = [-(b[2] - a[2]) / l, (b[0] - a[0]) / l]
  mapped.push({ id: 1, p: [[n.x - v.x - q[0] * 13, n.z - v.z - q[1] * 13], [n.x - v.x + q[0] * 13, n.z - v.z + q[1] * 13]], steps: [], tags: {} }) }

const covered = (p: P, m: number) => net.covered(v.x + p[0], v.z + p[1], -1, m)
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]], add = (a: P, d: P, k: number): P => [a[0] + d[0] * k, a[1] + d[1] * k], len = (d: P) => Math.hypot(d[0], d[1]), unit = (d: P): P => { const l = len(d) || 1; return [d[0] / l, d[1] / l] }, dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1]
const inside = (r: P[], x: number, z: number) => r.reduce((odd, a, i) => { const b = r[(i + 1) % r.length]; return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd }, false)
const cells = new Map<string, P[][]>()
/** The houses of one map square, as the game stands them. */
function housesAt(x: number, z: number): P[][] {
  const i = Math.floor((x + v.halfX) / v.file), j = Math.floor((z + v.halfZ) / v.file), key = `${i}_${j}`
  if (cells.has(key)) return cells.get(key)!
  const out: P[][] = []
  try {
    for (const [, , ...q] of JSON.parse(readFileSync(`public/world/valley/t/${key}.json`, 'utf8')) as number[][]) {
      const p = setBack(net, Array.from({ length: q.length / 2 }, (_, s) => [v.x - v.halfX + i * v.file + q[s * 2] / 10, v.z - v.halfZ + j * v.file + q[s * 2 + 1] / 10] as P))
      if (p) out.push(p.map(([a, b]) => [a - v.x, b - v.z] as P))
    }
  } catch { /* no houses in this square */ }
  for (const l of manifest.landmarks) for (const r of l.clears ?? []) out.push(r)
  cells.set(key, out)
  return out
}
function housed(x: number, z: number, m: number) {
  for (const [a, b] of [[x, z], [x - 40, z], [x + 40, z], [x, z - 40], [x, z + 40]]) for (const r of housesAt(a, b)) {
    if (Math.abs(r[0][0] - x) > 90 || Math.abs(r[0][1] - z) > 90) continue
    if (inside(r, x, z) || r.some((p, i) => { const q = r[(i + 1) % r.length], d = sub(q, p), t = Math.max(0, Math.min(1, ((x - p[0]) * d[0] + (z - p[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1))); return Math.hypot(x - p[0] - d[0] * t, z - p[1] - d[1] * t) < m })) return true
  }
  return false
}
/** What stands in the way of a rectangle on the ground, by its corners: nothing may. */
let tight = 0
const why: Record<string, number> = {}
const blocked = (corners: P[]) => { const w = hinders(corners); if (w) why[w] = (why[w] ?? 0) + 1; return w }
const hinders = (corners: P[]) => {
  const [a, b, , d] = corners, n = Math.ceil(len(sub(b, a)) / 0.6), m = Math.ceil(len(sub(d, a)) / 0.6)
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const p: P = [a[0] + ((b[0] - a[0]) * i) / n + ((d[0] - a[0]) * j) / m, a[1] + ((b[1] - a[1]) * i) / n + ((d[1] - a[1]) * j) / m]; if (covered(p, tight ? 0.05 : 0.3)) return 'road'; if (works.dug(v.x + p[0], v.z + p[1], 0.5)) return 'water'; if (housed(p[0], p[1], tight ? 0 : 0.25)) return 'house' }
  return ''
}

// Bridges that share an end are one work, with one level.
const groups: Mapped[][] = []
for (const b of mapped) {
  const joined = groups.filter((g) => g.some((o) => o.p.some((p) => b.p.some((q) => len(sub(p, q)) < 2.5))))
  for (const g of joined) groups.splice(groups.indexOf(g), 1)
  groups.push([b, ...joined.flat()])
}
const out: Bridge[] = [], notes: string[] = []
for (const g of groups) {
  const [gx, gz] = g[0].p[0], core = (gx < -4700 && gx > -5140 && gz > -2100 && gz < -1000) || (gx < -4780 && gx > -4830 && gz > 1300 && gz < 1400) || gz < -3000 && gx < -5000 || gx < -6200 && gz < 0
  const kind: Bridge['kind'] = g.some((b) => b.id === 1) ? 'truss' : g.some((b) => b.id === 1268595057) ? 'frame' : core ? 'city' : 'ring'
  // The mouths of the deck: its free ends, moved out to clear the road.
  const ends: { at: P; dir: P; deck: number; end: 0 | 1; steps: P[] }[] = [], decks = g.map((b) => b.p.map((p) => [...p] as P))
  const shared = (p: P, but: number) => decks.some((d, i) => i !== but && d.some((q) => len(sub(p, q)) < 2.5))
  g.forEach((b, i) => { for (const end of [0, 1] as const) { const d = decks[i], k = end ? d.length - 1 : 0; if (!shared(b.p[k], i)) ends.push({ at: d[k], dir: unit(sub(d[k], d[end ? k - 1 : 1])), deck: i, end, steps: [] }) } })
  // Shared corners meet exactly.
  decks.forEach((d, i) => d.forEach((p, k) => decks.slice(0, i).forEach((o) => o.forEach((q) => { if (len(sub(p, q)) < 2.5) d[k] = q }))))
  for (const b of g) for (const s of b.steps) {
    // Which mouth a mapped flight belongs to, and which way it leads from there.
    const near = ends.map((e) => ({ e, d: Math.min(...[s[0], s[s.length - 1]].map((p) => len(sub(p, e.at)))) })).sort((a, c) => a.d - c.d)[0]
    if (!near || near.d > 3) continue
    const far = len(sub(s[0], near.e.at)) > len(sub(s[s.length - 1], near.e.at)) ? s[0] : s[s.length - 1]
    near.e.steps.push(unit(sub(far, near.e.at)))
  }
  // Every road under it decides the level.
  let top = -Infinity
  for (const d of decks) for (let k = 1; k < d.length; k++) for (let t = 0; t <= 1; t += 0.04) { const p = add(d[k - 1], sub(d[k], d[k - 1]), t), n = net.nearest(v.x + p[0], v.z + p[1], 1); if (n && n.dist < n.half + 1) top = Math.max(top, n.y); top = Math.max(top, v.ground(v.x + p[0], v.z + p[1]) - 0.3) }
  const level = top + CLEAR + DECK - v.y, stairs: Stair[] = []
  for (const e of ends) {
    const cross: P = [-e.dir[1], e.dir[0]]
    interface Try { stair: Stair; slide: number; cost: number }
    const all: Try[] = []
    for (const k of Object.keys(why)) delete why[k]
    // Where nothing fits, again with less to spare and from further along.
    for (tight = 0; tight < 3 && !all.length; tight++) for (let slide = tight ? -4 : -2.5; slide <= [9, 16, 34][tight]; slide += 0.5) {
      const mouth = add(e.at, e.dir, slide), step = add(mouth, e.dir, -WIDE / 2)
      // The platform's own piers stand here.
      const c4 = [add(add(mouth, e.dir, -1.1), cross, -1), add(add(mouth, e.dir, -1.1), cross, 1), add(mouth, cross, 1), add(mouth, cross, -1)]
      if (blocked([c4[0], c4[1], c4[2], c4[3]])) continue
      for (let k = 0; k < 24; k++) {
        const a = (k * Math.PI) / 12, d: P = [e.dir[0] * Math.cos(a) + cross[0] * Math.sin(a), e.dir[1] * Math.cos(a) + cross[1] * Math.sin(a)]
        if (dot(d, e.dir) < (tight ? -0.75 : -0.3)) continue
        const from: P = Math.abs(dot(d, e.dir)) > 0.8 ? mouth : add(step, unit([cross[0] * Math.sign(dot(d, cross)), cross[1] * Math.sign(dot(d, cross))]), WIDE / 2 + 0.1)
        for (const fold of [0, 1, -1] as const) {
          const side: P = [-d[1], d[0]]
          if (fold && (dot(side, e.dir) * fold < 0.3)) continue
          let stair: Stair = { deck: 0, from, dir: d, long: 10, fold }
          for (let q = 0; q < 3; q++) { const foot = footOf(stair); stair = { ...stair, long: needs(v.y + level - v.ground(v.x + foot[0], v.z + foot[1]), !!fold) } }
          const half = WIDE / 2 + 0.12, u0 = 0.2, wide0 = fold === -1 ? -half - WIDE - 0.2 : -half, wide1 = fold === 1 ? half + WIDE + 0.2 : half
          const at = (u: number, w: number): P => add(add(from, d, u), side, w), end = stair.long + (fold ? FLIGHT : 0.8)
          if (blocked([at(u0, wide0), at(end, wide0), at(end, wide1), at(u0, wide1)])) continue
          const like = e.steps.length ? Math.min(...e.steps.map((m) => 1 - dot(m, d))) : 0.4 * Math.abs(dot(d, e.dir))
          all.push({ stair, slide, cost: like * 6 + Math.abs(slide) * 0.55 + (fold ? 2.4 : 0) + (k % 6 ? 0.5 : 0) })
        }
      }
    }
    all.sort((a, b) => a.cost - b.cost)
    const best = all[0]
    if (!best) { notes.push(`${g[0].id}: no room for stairs at ${e.at.map(Math.round)} ${JSON.stringify(why)}`); continue }
    stairs.push(best.stair)
    // A second flight the other way, where the map has one and there is room.
    if (e.steps.length > 1) { const other = all.find((t) => t.slide === best.slide && dot(t.stair.dir, best.stair.dir) < -0.5 && !t.stair.fold); if (other) stairs.push(other.stair) }
    const d = decks[e.deck], k = e.end ? d.length - 1 : 0
    d[k] = add(e.at, e.dir, best.slide)
  }
  // Piers: at every corner clear of the road, and between two carriageways where there is room.
  const piers: P[] = [], pier = (p: P) => { if (!covered(p, 0.75) && !housed(p[0], p[1], 0.7) && !works.dug(v.x + p[0], v.z + p[1], 0.5) && piers.every((q) => len(sub(p, q)) > 4.5)) piers.push(p) }
  for (const d of decks) {
    d.forEach((p, k) => pier(k === 0 ? add(p, unit(sub(d[1], p)), 0.75) : k === d.length - 1 ? add(p, unit(sub(d[k - 1], p)), 0.75) : p))
    for (let k = 1; k < d.length; k++) { const l = len(sub(d[k], d[k - 1])), u = unit(sub(d[k], d[k - 1])); let from = -1
      for (let s = 0; s <= l; s += 0.25) { const p = add(d[k - 1], u, s), clear = !covered(p, 0.8); if (clear && from < 0) from = s; if ((!clear || s + 0.25 > l) && from >= 0) { if (from > 3 && s < l - 3) pier(add(d[k - 1], u, (from + s) / 2)); from = -1 } } }
  }
  const round = (p: P): P => [+p[0].toFixed(2), +p[1].toFixed(2)]
  out.push({ id: g.map((b) => b.id).sort()[0], kind, level: +level.toFixed(2), decks: decks.map((d) => d.map(round)), stairs: stairs.map((s) => ({ ...s, from: round(s.from), dir: [+s.dir[0].toFixed(4), +s.dir[1].toFixed(4)], long: +s.long.toFixed(2) })), piers: piers.map(round) })
}
if (!ONLY) writeFileSync('src/world/valley/footbridges.json', JSON.stringify(out))
console.log(out.length, 'bridges;', out.reduce((s, b) => s + b.stairs.length, 0), 'stairs')
for (const b of out) { const spans = b.decks.map((d) => d.slice(1).reduce((s, p, i) => s + len(sub(p, d[i])), 0).toFixed(0)); console.log(b.id, b.kind, 'at', b.decks[0][0].map(Math.round).join(), 'spans', spans.join('/'), 'rise', (b.level + v.y - v.ground(v.x + b.decks[0][0][0], v.z + b.decks[0][0][1])).toFixed(1), 'stairs', b.stairs.map((s) => `${s.long.toFixed(0)}${s.fold ? 'f' : ''}`).join(','), 'piers', b.piers.length) }
console.log(notes.join('\n'))
