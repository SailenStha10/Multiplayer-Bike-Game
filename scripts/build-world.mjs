// Turns Copernicus DEM + OpenStreetMap data into terrain chunks, roads and rivers.
// Run `npm run world` (fetches data first). Output: public/world/kagbeni and public/assets.
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { meshopt, simplify, textureCompress, weld } from '@gltf-transform/functions'
import { fromFile } from 'geotiff'
import { mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'

const OUT = 'public/world/kagbeni'
const ASSETS = 'public/assets'
const LAT0 = 28.8372, LON0 = 83.7845, BASE = 2800
const M_LAT = 111132, M_LON = 111320 * Math.cos((LAT0 * Math.PI) / 180)
const toXZ = (lat, lon) => [(lon - LON0) * M_LON, -(lat - LAT0) * M_LAT]

await MeshoptEncoder.ready
await MeshoptDecoder.ready
await MeshoptSimplifier.ready
rmSync(OUT, { recursive: true, force: true })
mkdirSync(`${OUT}/chunks`, { recursive: true })
mkdirSync(`${ASSETS}/tex`, { recursive: true })

// ---------- elevation ----------
const image = await (await fromFile('data/raw/dem.tif')).getImage()
const [west, south, east, north] = image.getBoundingBox()
const W = image.getWidth(), H = image.getHeight()
const DEM = (await image.readRasters())[0]
const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
function elevation(x, z) {
  const lon = LON0 + x / M_LON, lat = LAT0 - z / M_LAT
  const px = ((lon - west) / (east - west)) * W - 0.5, py = ((north - lat) / (north - south)) * H - 0.5
  const ix = Math.floor(px), iy = Math.floor(py)
  const at = (i, j) => DEM[Math.max(0, Math.min(H - 1, j)) * W + Math.max(0, Math.min(W - 1, i))]
  const row = (j) => cubic(at(ix - 1, j), at(ix, j), at(ix + 1, j), at(ix + 2, j), px - ix)
  return cubic(row(iy - 1), row(iy), row(iy + 1), row(iy + 2), py - iy) - BASE
}

// ---------- map data ----------
const osm = JSON.parse(readFileSync('data/raw/osm.json')).elements
const nodes = new Map(osm.filter((e) => e.type === 'node').map((e) => [e.id, e]))
const ways = new Map(osm.filter((e) => e.type === 'way').map((e) => [e.id, e]))
const line = (id) => ways.get(id).nodes.map((n) => toXZ(nodes.get(n).lat, nodes.get(n).lon))

const length = (p) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0)
function resample(points, step) {
  const out = [points[0]]
  let carry = 0
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    for (let s = step - carry; s <= d; s += step) out.push([a[0] + ((b[0] - a[0]) * s) / d, a[1] + ((b[1] - a[1]) * s) / d, b[2]])
    carry = (carry + d) % step
  }
  return out
}
const relax = (v, times) => {
  for (let n = 0; n < times; n++) for (let i = 1; i < v.length - 1; i++) v[i] = v[i] * 0.5 + (v[i - 1] + v[i + 1]) * 0.25
  return v
}

/** Shape a road on its own: smooth the plan, then the profile, then limit the gradient. */
function shapeRoad(raw) {
  const p = resample(raw, 2)
  const xs = relax(p.map((q) => q[0]), 60), zs = relax(p.map((q) => q[1]), 60)
  const ys = relax(xs.map((x, i) => elevation(x, zs[i])), 600)
  const step = 2 * 0.09
  for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i - 1] - step, Math.min(ys[i - 1] + step, ys[i]))
  for (let i = ys.length - 2; i >= 0; i--) ys[i] = Math.max(ys[i + 1] - step, Math.min(ys[i + 1] + step, ys[i]))
  return xs.map((x, i) => [x, ys[i], zs[i], p[i][2] ?? 0])
}

// Main road: the Beni - Lo Manthang jeep road, 1 km of asphalt up to Kagbeni then ~1 km of gravel.
const asphalt = line(179321524).map((q) => [...q, 0])
const asphaltDense = resample(asphalt, 5)
const fromStart = asphaltDense.slice(Math.max(0, asphaltDense.length - 200))
const gravel = [710255124, 126812383, 126812380].flatMap((id) => line(id).map((q) => [...q, 1]))
const mainRaw = [...fromStart, ...gravel]
let total = 0
const clipped = mainRaw.filter((q, i) => (total += i ? Math.hypot(q[0] - mainRaw[i - 1][0], q[1] - mainRaw[i - 1][1]) : 0) <= 2050)
const main = shapeRoad(clipped)

// Lane into Kagbeni village.
const laneRaw = line(83675763).map((q) => [...q, 1])
const lane = shapeRoad(laneRaw)
// Join the lane's start to the main road smoothly.
let junction = 0
main.forEach((p, i) => { if (Math.hypot(p[0] - lane[0][0], p[2] - lane[0][2]) < Math.hypot(main[junction][0] - lane[0][0], main[junction][2] - lane[0][2])) junction = i })
const offset = main[junction][1] - lane[0][1]
lane.forEach((p, i) => (p[1] += offset * Math.max(0, 1 - i / 60)))
const roads = [
  { id: 'main', name: 'Beni - Lo Manthang road', halfWidth: 3.6, points: main },
  { id: 'lane', name: 'Kagbeni village lane', halfWidth: 2.4, points: lane },
]

const bounds = roads.flatMap((r) => r.points).reduce((b, [x, , z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e9, 1e9, -1e9, -1e9])
const CHUNK = 192, MARGIN = 380
const cx0 = Math.floor((bounds[0] - MARGIN) / CHUNK), cx1 = Math.floor((bounds[2] + MARGIN) / CHUNK)
const cz0 = Math.floor((bounds[1] - MARGIN) / CHUNK), cz1 = Math.floor((bounds[3] + MARGIN) / CHUNK)
const area = [cx0 * CHUNK, cz0 * CHUNK, (cx1 + 1) * CHUNK, (cz1 + 1) * CHUNK]
const inArea = (p, m = 0) => p[0] > area[0] - m && p[0] < area[2] + m && p[1] > area[1] - m && p[1] < area[3] + m

// Rivers flow in the direction of the OSM way, so the water level only falls.
const riverDef = [
  { ids: [345262458, 203125806, 26948477], halfWidth: 16 },
  { ids: [26948478], halfWidth: 5 },
]
const rivers = riverDef.map(({ ids, halfWidth }) => {
  const pts = resample(ids.flatMap(line), 6).filter((p) => inArea(p, 60))
  let level = Infinity
  const points = pts.map(([x, z]) => {
    level = Math.min(level, Math.min(elevation(x, z), elevation(x + 8, z), elevation(x - 8, z)) - 0.5)
    return [x, level, z]
  })
  return { halfWidth, points }
}).filter((r) => r.points.length > 2)

// ---------- nearest-segment lookup ----------
function index(lines) {
  const cell = 32, grid = new Map()
  for (const { points, halfWidth } of lines) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i]
      const k = `${Math.floor(a[0] / cell)},${Math.floor(a[2] / cell)}`
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k).push([a, b, halfWidth])
    }
  }
  return (x, z) => {
    const gx = Math.floor(x / cell), gz = Math.floor(z / cell)
    let best = { d: 99, y: 0, hw: 0 }
    for (let i = gx - 2; i <= gx + 2; i++) for (let j = gz - 2; j <= gz + 2; j++) {
      for (const [a, b, hw] of grid.get(`${i},${j}`) ?? []) {
        const dx = b[0] - a[0], dz = b[2] - a[2]
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)))
        const d = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t)
        if (d - hw < best.d - best.hw) best = { d, y: a[1] + (b[1] - a[1]) * t, hw }
      }
    }
    return best
  }
}
const nearRoad = index(roads), nearRiver = index(rivers)

// ---------- terrain ----------
const smooth = (t) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c) }
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = smooth(x - ix), fz = smooth(z - iz)
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1)
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz
}
const polygons = (test) => [...ways.values()].filter((w) => w.tags && test(w.tags)).map((w) => line(w.id))
const farms = polygons((t) => t.landuse === 'farmland')
const inside = (x, z, poly) => {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit
  }
  return hit
}
const farmAt = (x, z) => farms.some((p) => inside(x, z, p))

function height(x, z) {
  let h = elevation(x, z) + (noise(x / 14, z / 14) - 0.5) * 1.6 + (noise(x / 4, z / 4) - 0.5) * 0.35
  const road = nearRoad(x, z), river = nearRiver(x, z)
  const inRiver = river.d < river.hw + 1
  if (!inRiver) h += (road.y - 0.35 - h) * (1 - smooth((road.d - road.hw - 3.5) / 16))
  if (river.d < river.hw + 9) h += (Math.min(h, river.y - 1.3) - h) * (1 - smooth((river.d - river.hw) / 9))
  return h
}

// ---------- glTF helpers ----------
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
async function writeGlb(file, meshes) {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const scene = doc.createScene()
  for (const m of meshes) {
    if (!m.index.length) continue
    const prim = doc.createPrimitive().setIndices(doc.createAccessor().setArray(new Uint32Array(m.index)).setType('SCALAR').setBuffer(buffer))
    prim.setAttribute('POSITION', doc.createAccessor().setArray(new Float32Array(m.position)).setType('VEC3').setBuffer(buffer))
    prim.setAttribute('NORMAL', doc.createAccessor().setArray(new Float32Array(m.normal ?? normals(m))).setType('VEC3').setBuffer(buffer))
    if (m.color) prim.setAttribute('COLOR_0', doc.createAccessor().setArray(new Uint8Array(m.color.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255)))).setNormalized(true).setType('VEC3').setBuffer(buffer))
    scene.addChild(doc.createNode(m.name).setMesh(doc.createMesh(m.name).addPrimitive(prim)))
  }
  // 16-bit positions keep road and terrain accurate to a few millimetres.
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16 }))
  await io.write(file, doc)
}
function normals({ position: p, index }) {
  const n = new Array(p.length).fill(0)
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3]
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]]
    const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
    const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const k of [a, b, c]) for (let j = 0; j < 3; j++) n[k + j] += f[j]
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l }
  return n
}
const mesh = (name, color = false) => ({ name, position: [], index: [], color: color ? [] : undefined })
function quad(m, a, b, c, d, color) {
  const i = m.position.length / 3
  m.position.push(...a, ...b, ...c, ...d)
  m.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  if (m.color) for (let k = 0; k < 4; k++) m.color.push(...color)
}

/** Heightfield tile. Vertex colour is a splat map: r = farmland, g = rock, b = river shingle. */
function terrainTile(x0, z0, size, step) {
  const n = size / step + 1, m = mesh('terrain', true)
  m.normal = []
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + i * step, z = z0 + j * step
    const y = height(x, z)
    const dx = height(x + 2, z) - height(x - 2, z), dz = height(x, z + 2) - height(x, z - 2)
    const l = Math.hypot(dx, 4, dz)
    m.position.push(x, y, z)
    m.normal.push(-dx / l, 4 / l, -dz / l)
    const slope = 1 - 4 / l
    const river = nearRiver(x, z)
    m.color.push(farmAt(x, z) ? 1 : 0, smooth((slope - 0.14) / 0.18), 1 - smooth((river.d - river.hw - 4) / 14))
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i
    m.index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1)
  }
  // A skirt hides cracks between neighbouring levels of detail.
  const edge = [...Array(n).keys()]
  for (const [ids, flip] of [[edge.map((i) => i), false], [edge.map((i) => (n - 1) * n + i), true], [edge.map((j) => j * n), true], [edge.map((j) => j * n + n - 1), false]]) {
    const base = m.position.length / 3
    for (const id of ids) {
      m.position.push(m.position[id * 3], m.position[id * 3 + 1] - step, m.position[id * 3 + 2])
      m.normal.push(...m.normal.slice(id * 3, id * 3 + 3))
      m.color.push(...m.color.slice(id * 3, id * 3 + 3))
    }
    for (let k = 0; k < n - 1; k++) {
      const [a, b, c, d] = [ids[k], ids[k + 1], base + k, base + k + 1]
      if (flip) m.index.push(a, c, b, b, c, d)
      else m.index.push(a, b, c, b, d, c)
    }
  }
  return m
}

// ---------- buildings (Mustang style: flat roofs, mud plaster, firewood on the parapet) ----------
const buildings = []
for (const w of ways.values()) {
  if (!w.tags?.building) continue
  let p = line(w.id).slice(0, -1)
  if (p.length < 3) continue
  const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0])
  if (!inArea(c)) continue
  if (p.some(([x, z]) => { const r = nearRoad(x, z); return r.d < r.hw + 1 })) continue
  // Wind every footprint the same way so walls face outwards.
  const signed = p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)
  if (signed > 0) p = p.reverse()
  buildings.push({ points: p, centre: c, id: w.id })
}
const WALLS = [[0.93, 0.89, 0.8], [0.88, 0.8, 0.68], [0.97, 0.95, 0.9], [0.78, 0.6, 0.45], [0.86, 0.72, 0.56]]
function addBuilding(walls, wood, b) {
  const ys = b.points.map(([x, z]) => height(x, z))
  const base = Math.min(...ys) - 0.3
  const rand = hash(b.id % 1000, 3)
  const top = Math.max(...ys) + 2.8 + (rand > 0.55 ? 2.6 : 0)
  const colour = WALLS[Math.floor(hash(b.id % 977, 9) * WALLS.length)]
  b.points.forEach((a, i) => {
    const c = b.points[(i + 1) % b.points.length]
    quad(walls, [a[0], base, a[1]], [c[0], base, c[1]], [c[0], top, c[1]], [a[0], top, a[1]], colour)
    const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz)
    if (len < 0.5) return
    const nx = -dz / len, nz = dx / len
    const flat = (t0, t1, y0, y1, out, col) => {
      const P = (t, y) => [a[0] + dx * t + nx * out, y, a[1] + dz * t + nz * out]
      quad(wood, P(t0, y0), P(t1, y0), P(t1, y1), P(t0, y1), col)
    }
    // Red-ochre band and stacked firewood along the roof edge.
    flat(0, 1, top - 0.35, top - 0.1, 0.03, [0.55, 0.2, 0.14])
    flat(0.02, 0.98, top, top + 0.28, 0.05, [0.33, 0.24, 0.16])
    for (let storey = Math.max(...ys) + 0.9; storey < top - 1.2; storey += 2.6) {
      for (let s = 1.4; s < len - 1; s += 2.6) {
        flat((s - 0.5) / len, (s + 0.5) / len, storey, storey + 1.15, 0.025, [0.2, 0.1, 0.07])
        flat((s - 0.38) / len, (s + 0.38) / len, storey + 0.12, storey + 0.98, 0.05, [0.09, 0.11, 0.14])
      }
    }
  })
  // Flat roof (ear clipping is unnecessary: a fan around the centre suits these footprints).
  b.points.forEach((a, i) => {
    const c = b.points[(i + 1) % b.points.length]
    quad(walls, [b.centre[0], top - 0.05, b.centre[1]], [a[0], top - 0.05, a[1]], [c[0], top - 0.05, c[1]], [b.centre[0], top - 0.05, b.centre[1]], [0.55, 0.47, 0.38])
  })
}
function addChorten(walls, wood, [x, z], s) {
  const y = height(x, z) - 0.2
  const box = (m, w, y0, y1, col) => {
    const c = [[x - w, z - w], [x - w, z + w], [x + w, z + w], [x + w, z - w]]
    c.forEach((a, i) => { const b = c[(i + 1) % 4]; quad(m, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col) })
    quad(m, [c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]], col)
  }
  box(walls, 1.4 * s, y, y + 1 * s, [0.95, 0.93, 0.88])
  box(walls, 1.0 * s, y + 1 * s, y + 1.9 * s, [0.95, 0.93, 0.88])
  box(wood, 1.15 * s, y + 1.9 * s, y + 2.15 * s, [0.6, 0.18, 0.12])
  box(walls, 0.7 * s, y + 2.15 * s, y + 3.1 * s, [0.97, 0.95, 0.9])
  box(wood, 0.35 * s, y + 3.1 * s, y + 3.9 * s, [0.7, 0.55, 0.15])
  box(wood, 0.12 * s, y + 3.9 * s, y + 4.8 * s, [0.75, 0.6, 0.2])
}
const chortens = [...nodes.values()].filter((n) => /chorten|stupa/i.test(n.tags?.name ?? '')).map((n) => toXZ(n.lat, n.lon))
  .filter((p) => { const r = nearRoad(...p); return r.d > r.hw + 2.5 })

// ---------- chunks ----------
const chunks = []
for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
  const x0 = cx * CHUNK, z0 = cz * CHUNK, key = `${cx}_${cz}`
  const here = (p) => p[0] >= x0 && p[0] < x0 + CHUNK && p[1] >= z0 && p[1] < z0 + CHUNK
  const walls = mesh('walls', true), wood = mesh('trim', true)
  buildings.filter((b) => here(b.centre)).forEach((b) => addBuilding(walls, wood, b))
  chortens.filter(here).forEach((p, i) => addChorten(walls, wood, p, i % 3 === 0 ? 1.2 : 0.75))
  await writeGlb(`${OUT}/chunks/${key}_0.glb`, [terrainTile(x0, z0, CHUNK, 3), walls, wood])
  await writeGlb(`${OUT}/chunks/${key}_1.glb`, [terrainTile(x0, z0, CHUNK, 8), walls])
  await writeGlb(`${OUT}/chunks/${key}_2.glb`, [terrainTile(x0, z0, CHUNK, 24), walls])

  // Scatter: [x, y, z, scale, turn]
  const scatter = { rock: [], shrub: [], tree: [], poplar: [] }
  for (let j = 0; j < CHUNK; j += 6) for (let i = 0; i < CHUNK; i += 6) {
    const x = x0 + i + hash(x0 + i, z0 + j) * 5, z = z0 + j + hash(z0 + j, x0 + i) * 5
    const road = nearRoad(x, z), river = nearRiver(x, z), r = hash(x, z)
    if (road.d < road.hw + 2.2 || river.d < river.hw) continue
    if (buildings.some((b) => Math.hypot(b.centre[0] - x, b.centre[1] - z) < 7)) continue
    const item = [x, height(x, z), z, 0.6 + hash(z, x) * 0.8, r * 6.28].map((v) => Math.round(v * 100) / 100)
    const nearVillage = buildings.some((b) => Math.hypot(b.centre[0] - x, b.centre[1] - z) < 30)
    if (farmAt(x, z)) { if (r < 0.16) scatter.tree.push(item); else if (r < 0.19) scatter.poplar.push(item) }
    else if (nearVillage && r < 0.07) scatter.poplar.push(item)
    else if (river.d < river.hw + 14) { if (r < 0.22) scatter.rock.push(item) }
    else if (r < 0.05) scatter.rock.push(item)
    else if (r < 0.2) scatter.shrub.push(item)
  }
  chunks.push({ key, x: x0 + CHUNK / 2, z: z0 + CHUNK / 2, scatter })
}

// ---------- roads and water ----------
function ribbon(m, points, left, right, liftL, liftR) {
  const edge = (i, off, lift) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1
    return [points[i][0] - (dz / l) * off, points[i][1] + lift, points[i][2] + (dx / l) * off]
  }
  for (let i = 0; i < points.length - 1; i++) quad(m, edge(i, left, liftL), edge(i, right, liftR), edge(i + 1, right, liftR), edge(i + 1, left, liftL), [1, 1, 1])
}
const asphaltMesh = mesh('asphalt'), gravelMesh = mesh('gravel'), shoulder = mesh('shoulder'), paint = mesh('paint'), rails = mesh('rails', true)
for (const road of roads) {
  const hw = road.halfWidth, lift = road.id === 'main' ? 0.02 : 0
  for (const code of [0, 1]) {
    for (let i = 0; i < road.points.length - 1; i++) {
      if (road.points[i][3] !== code) continue
      ribbon(code ? gravelMesh : asphaltMesh, road.points.slice(i, i + 2), -hw, hw, lift, lift)
      if (code === 0 && i % 5 < 2) ribbon(paint, road.points.slice(i, i + 2), -0.07, 0.07, lift + 0.012, lift + 0.012)
    }
  }
}
// Rebuild as continuous strips so neighbouring segments share their edges.
for (const m of [asphaltMesh, gravelMesh]) { m.position.length = 0; m.index.length = 0 }
for (const road of roads) {
  const hw = road.halfWidth, lift = road.id === 'main' ? 0.02 : 0
  let start = 0
  for (let i = 1; i <= road.points.length; i++) {
    if (i < road.points.length && road.points[i][3] === road.points[start][3]) continue
    ribbon(road.points[start][3] ? gravelMesh : asphaltMesh, road.points.slice(start, i + 1), -hw, hw, lift, lift)
    start = i
  }
  ribbon(shoulder, road.points, -hw - 1.6, -hw, -0.75, lift)
  ribbon(shoulder, road.points, hw, hw + 1.6, lift, -0.75)
  // Guard stones and rails where the road crosses water.
  road.points.forEach((p, i) => {
    const river = nearRiver(p[0], p[2])
    if (river.d > river.hw + 3 || i + 1 >= road.points.length) return
    const q = road.points[i + 1]
    const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1
    for (const side of [-1, 1]) {
      const ox = (-(q[2] - p[2]) / l) * (hw + 0.2) * side, oz = ((q[0] - p[0]) / l) * (hw + 0.2) * side
      quad(rails, [p[0] + ox, p[1] + 0.55, p[2] + oz], [q[0] + ox, q[1] + 0.55, q[2] + oz], [q[0] + ox, q[1] + 0.95, q[2] + oz], [p[0] + ox, p[1] + 0.95, p[2] + oz], [0.75, 0.2, 0.15])
      if (i % 2 === 0) quad(rails, [p[0] + ox - 0.08, p[1] - 0.6, p[2] + oz], [p[0] + ox + 0.08, p[1] - 0.6, p[2] + oz], [p[0] + ox + 0.08, p[1] + 0.95, p[2] + oz], [p[0] + ox - 0.08, p[1] + 0.95, p[2] + oz], [0.6, 0.6, 0.6])
    }
  })
}
const water = mesh('water')
for (const r of rivers) ribbon(water, r.points, -r.halfWidth, r.halfWidth, -0.55, -0.55)
await writeGlb(`${OUT}/roads.glb`, [asphaltMesh, gravelMesh, shoulder, paint, rails, water])

// ---------- distant mountains (24 km square) ----------
{
  const R = 12000, step = 100, n = (R * 2) / step + 1, m = mesh('far', true)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -R + i * step, z = -R + j * step
    const inner = x > area[0] && x < area[2] && z > area[1] && z < area[3]
    const y = elevation(x, z)
    m.position.push(x, inner ? y - 25 : y - 3, z)
    const slope = Math.hypot(elevation(x + 60, z) - elevation(x - 60, z), elevation(x, z + 60) - elevation(x, z - 60)) / 120
    const altitude = y + BASE + (noise(x / 300, z / 300) - 0.5) * 500
    const snow = smooth((altitude - 4500) / 600) * (1 - smooth((slope - 1.1) / 0.7))
    const v = noise(x / 700, z / 700) * 0.1
    const rock = [0.34 + v, 0.27 + v * 0.8, 0.2 + v * 0.6]
    const dark = smooth((slope - 0.7) / 0.6) * 0.1
    m.color.push(...rock.map((c, k) => (c - dark) * (1 - snow) + [0.93, 0.95, 0.99][k] * snow))
  }
  const hole = (i, j) => { const x = -R + i * step, z = -R + j * step; return x > area[0] && x < area[2] - step && z > area[1] && z < area[3] - step }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    if (hole(i, j)) continue
    const a = j * n + i
    m.index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1)
  }
  await writeGlb(`${OUT}/far.glb`, [m])
}

// ---------- places and manifest ----------
const along = (s) => main[Math.min(main.length - 1, Math.round(s / 2))]
const place = (id, name, p, info) => ({ id, name, info, x: Math.round(p[0] * 10) / 10, z: Math.round(p[2] * 10) / 10 })
const crossing = main.find((p) => { const r = nearRiver(p[0], p[2]); return r.d < r.hw })
const places = [
  place('south', 'Jomsom road (south end)', along(20), 'Open valley road below Kagbeni'),
  place('bend', 'Kali Gandaki viewpoint', along(480), 'Look across the river to the cliffs'),
  place('jeep', 'Kagbeni jeep stop', main[junction], 'Where the village lane begins'),
  place('village', 'Kagbeni village', lane[lane.length - 1], 'Old lanes, chortens and the gompa'),
  ...(crossing ? [place('bridge', 'Jhong Khola crossing', crossing, 'Over the river from Muktinath valley')] : []),
  place('north', 'Lo Manthang road lookout', main[main.length - 8], 'Where the high desert road begins'),
]
const round = (pts) => pts.map((p) => p.map((v) => Math.round(v * 100) / 100))
writeFileSync(`${OUT}/manifest.json`, JSON.stringify({
  base: BASE, chunkSize: CHUNK, area,
  roads: roads.map((r) => ({ ...r, points: round(r.points) })),
  rivers: rivers.map((r) => ({ ...r, points: round(r.points) })),
  buildings: buildings.map((b) => round(b.points)),
  places, chunks,
}))

// ---------- textures, sky and boulder ----------
for (const name of ['ground', 'cliff', 'field', 'asphalt', 'gravel', 'wall', 'brick', 'paving', 'roof', 'grass']) {
  let diffuse = sharp(`data/raw/tex/${name}_diff.jpg`)
  // Plaster keeps only its light and shade, so each house supplies its own mud or whitewash colour.
  if (name === 'wall') diffuse = diffuse.greyscale().linear(0.3, 175).toColourspace('srgb')
  // Fallen leaves turned green, keeping every blade's light and shade.
  if (name === 'grass') { await diffuse.recomb([[0.36, 0.26, 0.06], [0.34, 0.68, 0.1], [0.12, 0.14, 0.16]]).webp({ quality: 72 }).toFile(`${ASSETS}/tex/grass_diff.webp`); continue }
  await diffuse.webp({ quality: 78 }).toFile(`${ASSETS}/tex/${name}_diff.webp`)
  await sharp(`data/raw/tex/${name}_nor.jpg`).webp({ quality: 82 }).toFile(`${ASSETS}/tex/${name}_nor.webp`)
}
copyFileSync('data/raw/sky.hdr', `${ASSETS}/sky.hdr`)
await sharp('data/raw/sky_tonemapped.jpg', { limitInputPixels: false }).resize(4096, 2048).webp({ quality: 82 }).toFile(`${ASSETS}/sky.webp`)
const rock = await io.read('data/raw/rock/rock.gltf')
await rock.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.02, error: 0.05 }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512] }), meshopt({ encoder: MeshoptEncoder }))
rock.createExtension(EXTTextureWebP).setRequired(true)
await io.write(`${ASSETS}/rock.glb`, rock)

console.log(`main road ${Math.round(length(main.map((p) => [p[0], p[2]])))} m, ${chunks.length} chunks, ${buildings.length} buildings, ${rivers.length} rivers`)
console.log('places:', places.map((p) => p.name).join(' | '))
