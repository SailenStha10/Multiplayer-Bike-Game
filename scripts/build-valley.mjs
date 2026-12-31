// Turns the downloads of download-valley.mjs into the game's Kathmandu valley, at life size:
//   the roads, added to public/world/nepal.json (the server and every player route on them),
//   the lie of the ground from Copernicus GLO-30, public/world/valley/t/*.json (buildings, a square
//   at a time), places.json (localities) and rivers.json.
//   node scripts/build-valley.mjs <folder of downloads>
// Map data © OpenStreetMap contributors, ODbL. Elevation: Copernicus DEM GLO-30, © DLR e.V. 2010-2014
// and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA.
import { pumps } from './make-pumps.mjs'
import { readFile, writeFile, readdir, mkdir, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { fromFile } from 'geotiff'
import { BOX } from './download-valley.mjs'

const LAT = (BOX.south + BOX.north) / 2, LON = (BOX.west + BOX.east) / 2
const EAST = 111320 * Math.cos((LAT * Math.PI) / 180), SOUTH = 110540
const xz = (lat, lon) => [(lon - LON) * EAST, -(lat - LAT) * SOUTH]
const HALF_X = ((BOX.east - BOX.west) / 2) * EAST, HALF_Z = ((BOX.north - BOX.south) / 2) * SOUTH
/** Side of one file of buildings, metres. src/shared/valley.ts reads the same number from the data. */
const FILE = 480

/** Half widths where the map gives neither width nor lanes */
const WIDTH = { motorway: 6, trunk: 5.5, primary: 5, secondary: 4.5, tertiary: 4, unclassified: 3, residential: 2.8, living_street: 2.5, road: 2.8, service: 2, pedestrian: 2.2 }

/** How important a road is: 2 and up are the major ones the maps show */
const CLASS = { motorway: 5, trunk: 5, primary: 4, secondary: 3, tertiary: 2, unclassified: 1, road: 1 }
const surfaceOf = (s = '') => (/^(asphalt|paved|concrete)/.test(s) ? 1 : /brick|sett|stone|paving|cobble/.test(s) ? 3 : /unpaved|dirt|gravel|ground|earth|sand|mud|compacted/.test(s) ? 2 : 0)

// ---------------------------------------------------------------- the lie of the ground
/** Real altitude the game treats as the valley floor */
const FLOOR = 1310
const GRID = 30
const DEM = 'data/raw/valley-dem.tif'
if (!existsSync(DEM)) {
  const tile = 'Copernicus_DSM_COG_10_N27_00_E085_00_DEM'
  const response = await fetch(`https://copernicus-dem-30m.s3.amazonaws.com/${tile}/${tile}.tif`)
  if (!response.ok) throw new Error(`no elevation tile: ${response.status}`)
  await mkdir('data/raw', { recursive: true })
  await writeFile(DEM, Buffer.from(await response.arrayBuffer()))
}
const image = await (await fromFile(DEM)).getImage()
const [west, south, east, north] = image.getBoundingBox()
const [band] = await image.readRasters()
const wide = image.getWidth(), tall = image.getHeight()
function altitude(x, z) {
  const lat = LAT - z / SOUTH, lon = LON + x / EAST
  const u = Math.max(0, Math.min(wide - 1.001, ((lon - west) / (east - west)) * wide - 0.5)), v = Math.max(0, Math.min(tall - 1.001, ((north - lat) / (north - south)) * tall - 0.5))
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h = (p, q) => band[q * wide + p]
  return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b
}
const cols = Math.ceil((HALF_X * 2) / GRID) + 1, rows = Math.ceil((HALF_Z * 2) / GRID) + 1
let grid2 = Float32Array.from({ length: cols * rows }, (_, k) => altitude((k % cols) * GRID - HALF_X, Math.floor(k / cols) * GRID - HALF_Z))
const pass = (from, reach, pick) => {
  const across = new Float32Array(from.length), out = new Float32Array(from.length)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) across[j * cols + i] = pick(Array.from({ length: reach * 2 + 1 }, (_, k) => from[j * cols + Math.max(0, Math.min(cols - 1, i + k - reach))]))
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out[j * cols + i] = pick(Array.from({ length: reach * 2 + 1 }, (_, k) => across[Math.max(0, Math.min(rows - 1, j + k - reach)) * cols + i]))
  return out
}
// The survey sees roofs and tree tops. Taking the lowest nearby and then the highest of those
// removes anything narrower than about 80 m and keeps hills; then the steps are smoothed out.
grid2 = pass(pass(grid2, 1, (v) => Math.min(...v)), 1, (v) => Math.max(...v))
for (let k = 0; k < 3; k++) grid2 = pass(grid2, 1, (v) => (v[0] + v[1] + v[2]) / 3)
const smooth = (t) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c) }
// Decimetres above the floor, fading to nothing at the edge, where the shrunk map takes over.
const heights = new Int16Array(cols * rows)
for (let k = 0; k < heights.length; k++) {
  const x = (k % cols) * GRID - HALF_X, z = Math.floor(k / cols) * GRID - HALF_Z
  const edge = Math.min(HALF_X - Math.abs(x), HALF_Z - Math.abs(z))
  heights[k] = Math.round((grid2[k] - FLOOR) * smooth(edge / 900) * 10)
}

const dir = process.argv[2]
const roadsById = new Map(), buildingsById = new Map(), rivers = new Map(), places = new Map(), refs = new Map(), shapes = new Map()
for (const file of await readdir(dir)) {
  if (!file.endsWith('.json')) continue
  for (const e of JSON.parse(await readFile(`${dir}/${file}`, 'utf8')).elements) {
    const t = e.tags ?? {}
    if (e.type === 'way' && e.nodes && t.highway) refs.set(e.id, e.nodes)
    if (e.type === 'way' && e.geometry) {
      if (t.highway) { shapes.set(e.id, e.geometry); roadsById.set(e.id, t) }
      else if (t.building) buildingsById.set(e.id, e)
      else if (t.waterway === 'river') rivers.set(e.id, e)
    }
    const at = e.center ?? (e.type === 'node' ? e : null)
    const name = t['name:en'] ?? t.name
    const kind = /^(suburb|neighbourhood|quarter|village)$/.test(t.place) ? t.place : null
    if (at && name && kind) places.set(`${e.type}${e.id}`, { name, at: xz(at.lat, at.lon) })
  }
}

// ---------------------------------------------------------------- roads
const inside = ([x, z]) => Math.abs(x) <= HALF_X && Math.abs(z) <= HALF_Z
const at = new Map()
// A point dragged 300 m out of place on the map, which drew a barracks lane to and fro across the
// stadium: [where the map has it, where its two lanes meet].
const SLIPS = [[-5148.4, -725.3, -4816, -684]]
const mended = (p) => { const s = SLIPS.find(([x, z]) => Math.hypot(p[0] - x, p[1] - z) < 0.3); return s ? [s[2], s[3]] : p }
let ways = []
for (const [id, tags] of roadsById) {
  const type = tags.highway.replace('_link', '')
  const usual = WIDTH[type]
  const nodes = refs.get(id), geometry = shapes.get(id)
  if (!usual || !nodes || tags.area === 'yes' || nodes.length !== geometry.length) continue
  // The surveyed width where there is one, else three metres a lane, kept believable.
  const lanes = Math.min(8, Number.parseInt(tags.lanes) || 0), width = Number.parseFloat(tags.width) || 0
  const half = Math.round(Math.max(usual * 0.7, Math.min(9, width >= 3 ? width / 2 : lanes ? lanes * 1.6 : usual)) * 10) / 10
  const info = [CLASS[type] ?? 0, (tags.oneway === 'yes' || tags.oneway === '-1' ? 1 : 0) | (tags.bridge ? 2 : 0) | (tags.tunnel ? 4 : 0), lanes, Math.max(-5, Math.min(5, Number.parseInt(tags.layer) || 0)), surfaceOf(tags.surface)]
  let run = []
  const end = () => { if (run.length > 1) ways.push({ half, info, nodes: tags.oneway === '-1' ? run.reverse() : run }); run = [] }
  nodes.forEach((n, i) => {
    if (!geometry[i]) return end()
    const p = mended(xz(geometry[i].lat, geometry[i].lon))
    if (!inside(p)) return end()
    at.set(n, p)
    run.push(n)
  })
  end()
}
// Only the joined-up network: stray pieces cannot be ridden to.
const users = new Map()
ways.forEach((w, i) => w.nodes.forEach((n) => (users.get(n) ?? users.set(n, []).get(n)).push(i)))
const done = new Uint8Array(ways.length)
let best = []
for (let start = 0; start < ways.length; start++) {
  if (done[start]) continue
  const part = [start]
  done[start] = 1
  for (let k = 0; k < part.length; k++) for (const n of ways[part[k]].nodes) for (const j of users.get(n)) if (!done[j]) { done[j] = 1; part.push(j) }
  if (part.length > best.length) best = part
}
ways = best.map((i) => ways[i])

/** Douglas-Peucker: drop points within `slack` of the straight line, keeping those `keep` says. */
function simplify(points, slack, keep = () => false) {
  const out = new Set([0, points.length - 1])
  points.forEach((_, i) => keep(i) && out.add(i))
  const marks = [...out].sort((a, b) => a - b)
  const split = (a, b) => {
    let far = -1, worst = slack
    const [ax, az] = points[a], dx = points[b][0] - ax, dz = points[b][1] - az, l = dx * dx + dz * dz || 1
    for (let i = a + 1; i < b; i++) {
      const t = Math.max(0, Math.min(1, ((points[i][0] - ax) * dx + (points[i][1] - az) * dz) / l))
      const d = Math.hypot(points[i][0] - ax - dx * t, points[i][1] - az - dz * t)
      if (d > worst) { worst = d; far = i }
    }
    if (far >= 0) { out.add(far); split(a, far); split(far, b) }
  }
  for (let i = 1; i < marks.length; i++) split(marks[i - 1], marks[i])
  return [...out].sort((a, b) => a - b)
}

const shared = new Map()
for (const w of ways) w.nodes.forEach((n, i) => shared.set(n, (shared.get(n) ?? 0) + (i === 0 || i === w.nodes.length - 1 ? 2 : 1)))
const index = new Map(), nodes = [], roads = []
const dm = (v) => Math.round(v * 10)
for (const w of ways) {
  const points = w.nodes.map((n) => at.get(n))
  const kept = simplify(points, 1, (i) => shared.get(w.nodes[i]) > 1).map((i) => w.nodes[i])
  roads.push([dm(w.half), ...w.info, ...kept.map((n) => {
    if (!index.has(n)) { index.set(n, nodes.length / 2); nodes.push(dm(at.get(n)[0]), dm(at.get(n)[1])) }
    return index.get(n)
  })])
}

// ---------------------------------------------------------------- roads are graded into the hills
// The survey knows nothing of cuttings and embankments. The slope is capped where roads run (main
// roads gently, lanes less so, open hills hardly at all): the lowest and the highest surfaces that
// respect the caps are found, and the land is set half way between, which respects them too.
const allowed = new Float64Array(cols * rows).fill(0.5)
for (const w of ways) for (let n = 1; n < w.nodes.length; n++) {
  const a = at.get(w.nodes[n - 1]), b = at.get(w.nodes[n]), count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10))
  const limit = w.info[0] >= 2 ? 0.08 : 0.12
  for (let k = 0; k <= count; k++) {
    const u = (a[0] + ((b[0] - a[0]) * k) / count + HALF_X) / GRID, v = (a[1] + ((b[1] - a[1]) * k) / count + HALF_Z) / GRID
    for (const i of [Math.floor(u), Math.floor(u) + 1]) for (const j of [Math.floor(v), Math.floor(v) + 1]) {
      const c = Math.min(rows - 1, Math.max(0, j)) * cols + Math.min(cols - 1, Math.max(0, i))
      allowed[c] = Math.min(allowed[c], limit)
    }
  }
}
const NEXT = [[-1, 0], [0, -1], [-1, -1], [1, -1], [1, 0], [0, 1], [1, 1], [-1, 1]]
/** Lower every cell until none stands more than its cap above a neighbour; -1 raises instead. */
function envelope(start, sign) {
  const out = Float64Array.from(start, (h) => h * sign)
  for (let round = 0, changed = true; changed && round < 200; round++) {
    changed = false
    for (const back of [false, true]) for (let n = 0; n < out.length; n++) {
      const c = back ? out.length - 1 - n : n, i = c % cols, j = (c - i) / cols
      for (const [di, dj] of back ? NEXT.slice(4) : NEXT.slice(0, 4)) {
        if (i + di < 0 || i + di >= cols || j + dj < 0 || j + dj >= rows) continue
        const o = c + di + dj * cols, most = out[o] + Math.min(allowed[c], allowed[o]) * GRID * (di && dj ? Math.SQRT2 : 1)
        if (most < out[c] - 1e-6) { out[c] = most; changed = true }
      }
    }
  }
  return out.map((h) => h * sign)
}
const measured = Float64Array.from(heights, (h) => h / 10)
const low = envelope(measured, 1), high = envelope(measured, -1)
// The outermost cells stay level with the shrunk map outside, and the land rises from them no faster.
const rim = Float64Array.from(measured, (_, k) => (k % cols === 0 || k % cols === cols - 1 || k < cols || k >= cols * (rows - 1) ? 0 : 1e5))
const reach = envelope(rim, 1)
for (let k = 0; k < heights.length; k++) heights[k] = Math.round(Math.max(-reach[k], Math.min(reach[k], (low[k] + high[k]) / 2)) * 10)

// ---------------------------------------------------------------- buildings, clear of the roads
const CELL = 24
const grid = new Map()
for (const w of ways) for (let i = 1; i < w.nodes.length; i++) {
  const a = at.get(w.nodes[i - 1]), b = at.get(w.nodes[i]), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2))
  for (let k = 0; k <= n; k++) {
    const s = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, w.half]
    const key = `${Math.floor(s[0] / CELL)},${Math.floor(s[1] / CELL)}`
    ;(grid.get(key) ?? grid.set(key, []).get(key)).push(s)
  }
}
const near = (x0, z0, x1, z1) => {
  const out = []
  for (let i = Math.floor((x0 - 8) / CELL); i <= Math.floor((x1 + 8) / CELL); i++) for (let j = Math.floor((z0 - 8) / CELL); j <= Math.floor((z1 + 8) / CELL); j++) out.push(...(grid.get(`${i},${j}`) ?? []))
  return out
}
const within = (p, poly) => poly.reduce((odd, a, i) => {
  const b = poly[(i + 1) % poly.length]
  return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd
}, false)

const files = new Map()
let count = 0, dropped = 0, temples = 0
for (const e of buildingsById.values()) {
  const tags = e.tags
  let poly = e.geometry.slice(0, -1).filter(Boolean).map((g) => xz(g.lat, g.lon))
  if (poly.length < 3 || !poly.every(inside)) continue
  poly.push(poly[0])
  poly = simplify(poly, 0.7).map((i) => poly[i]).slice(0, -1)
  if (poly.length < 3) continue
  const area = Math.abs(poly.reduce((s, a, i) => { const b = poly[(i + 1) % poly.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
  if (area < 14) continue
  const kind = /temple|shrine|stupa|pagoda/.test(`${tags.building} ${tags.historic}`) || tags.amenity === 'place_of_worship' ? 1 : /palace/.test(`${tags.building} ${tags.historic}`) ? 2 : 0
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1])
  const road = near(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs))
  if (road.some((s) => (!kind || s[2] > 2.2) && within(s, poly))) { dropped++; continue }
  // Stand walls back from the carriageway.
  poly = poly.map(([x, z]) => {
    for (const [sx, sz, half] of road) {
      const d = Math.hypot(x - sx, z - sz), clear = half + 0.3
      if (d < clear && d > 0.01) { x = sx + ((x - sx) / d) * clear; z = sz + ((z - sz) / d) * clear }
    }
    return [x, z]
  })
  const levels = /nyatapola|nyatpol/i.test(`${tags.name} ${tags['name:en']}`) ? 5 : Math.min(20, Number(tags['building:levels']) || 0)
  const i = Math.floor((poly[0][0] + HALF_X) / FILE), j = Math.floor((poly[0][1] + HALF_Z) / FILE)
  const key = `${i}_${j}`
  const ox = i * FILE - HALF_X, oz = j * FILE - HALF_Z
  ;(files.get(key) ?? files.set(key, []).get(key)).push([levels, kind, ...poly.flatMap(([x, z]) => [dm(x - ox), dm(z - oz)])])
  count++
  if (kind === 1) temples++
}

await rm('public/world/valley', { recursive: true, force: true })
await mkdir('public/world/valley/t', { recursive: true })
for (const [key, list] of files) await writeFile(`public/world/valley/t/${key}.json`, JSON.stringify(list))

// Rivers, and the named places for the map: the nearest of each name wins.
await writeFile('public/world/valley/rivers.json', JSON.stringify([...rivers.values()].map((r) => {
  const line = r.geometry.filter(Boolean).map((g) => xz(g.lat, g.lon)).filter(inside)
  return line.length > 1 ? simplify(line, 3).flatMap((i) => [Math.round(line[i][0]), Math.round(line[i][1])]) : null
}).filter(Boolean)))
const list = []
for (const p of [...places.values()].filter((p) => inside(p.at)).sort((a, b) => a.name.localeCompare(b.name))) {
  if (list.some(([name, x, z]) => name === p.name && Math.hypot(x - p.at[0], z - p.at[1]) < 300)) continue
  list.push([p.name, Math.round(p.at[0]), Math.round(p.at[1])])
}
await writeFile('public/world/valley/places.json', JSON.stringify(list))

const national = JSON.parse(await readFile('public/world/nepal.json', 'utf8'))
national.valley = { lat: LAT, lon: LON, halfX: Math.round(HALF_X), halfZ: Math.round(HALF_Z), pumps: pumps(HALF_X, HALF_Z), file: FILE, files: [...files.keys()].sort(), nodes, roads, ground: { step: GRID, cols, rows, data: Buffer.from(heights.buffer).toString('base64') } }
await writeFile('public/world/nepal.json', JSON.stringify(national))
console.log('roads', roads.length, 'road points', nodes.length / 2, 'buildings', count, 'temples', temples, 'dropped', dropped, 'places', list.length, 'files', files.size)
