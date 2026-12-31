// Gives every valley building a height from Google's Open Buildings 2.5D (CC BY 4.0) and packs the
// whole city small, for drawing it to the horizon.
//   npm run city        (run again after npm run valley)
// Writes public/world/valley/h/<i>_<j>.json (floors, in the order of t/<i>_<j>.json) and city.bin.
import { storeClears } from './store-clears.mjs'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fromFile } from 'geotiff'

const BUCKET = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/39eb4_2023_06_30'
const TILES = ['sv1Toe2CTbo', '1AIrH1npLu0', 'piC2gEoX45s', '2x0inrfe_fQ', 'GcdvTb642Fo', 'EWqdcZWn5BA', 'poler2jE5S0', 'fFwSy6JwZqs', '4Apx6LSdQ34']
const RAW = 'data/raw/openbuildings'

const valley = JSON.parse(readFileSync('public/world/nepal.json', 'utf8')).valley
const EAST = 111320 * Math.cos((valley.lat * Math.PI) / 180), SOUTH = 110540

/** WGS84 to UTM zone 45 north, which the tiles are drawn in. */
function utm(lat, lon) {
  const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), ep = e2 / (1 - e2), k0 = 0.9996
  const p = (lat * Math.PI) / 180, l = ((lon - 87) * Math.PI) / 180
  const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = ep * Math.cos(p) ** 2, A = Math.cos(p) * l
  const M = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * p - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p)
    + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * p))
  return [
    k0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5) / 120) + 500000,
    k0 * (M + N * Math.tan(p) * ((A * A) / 2 + ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6) / 720)),
  ]
}

mkdirSync(RAW, { recursive: true })
const rasters = []
for (const name of TILES) {
  const file = `${RAW}/${name}.tif`
  if (!existsSync(file)) {
    const response = await fetch(`${BUCKET}/tile_${name}.tif`)
    if (!response.ok) throw new Error(`${response.status} ${name}`)
    writeFileSync(file, Buffer.from(await response.arrayBuffer()))
    console.log('got', name)
  }
  const tiff = await fromFile(file)
  const [left, top] = (await tiff.getImage(0)).getOrigin()
  // The half-metre picture is really only good to about four metres: read it at that.
  let image
  for (let i = 0; i < (await tiff.getImageCount()); i++) if ((await tiff.getImage(i)).getWidth() === 3125) image = await tiff.getImage(i)
  const [, height, presence] = await image.readRasters()
  rasters.push({ left, top, height, presence })
}
const SIDE = 3125, PIXEL = 4
/** Roof height at a spot of the map, or undefined where the survey saw no building. */
function roofAt(x, z) {
  const [e, n] = utm(valley.lat - z / SOUTH, valley.lon + x / EAST)
  for (const r of rasters) {
    const i = Math.floor((e - r.left) / PIXEL), j = Math.floor((r.top - n) / PIXEL)
    if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) continue
    const k = j * SIDE + i
    if (r.presence[k] >= 0 && r.height[k] >= 0) return r.presence[k] > 0.34 ? r.height[k] : undefined
  }
}

const within = (p, x, z) => p.reduce((odd, a, i) => {
  const b = p[(i + 1) % p.length]
  return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd
}, false)

/** The smallest box round an outline, lying along one of its walls: middle, half sides, angle. */
function box(p) {
  let best
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], angle = Math.atan2(b[1] - a[1], b[0] - a[0])
    const c = Math.cos(angle), s = Math.sin(angle)
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9
    for (const [x, z] of p) {
      const u = x * c + z * s, v = z * c - x * s
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v)
    }
    const area = (u1 - u0) * (v1 - v0)
    if (!best || area < best.area) {
      const u = (u0 + u1) / 2, v = (v0 + v1) / 2
      best = { area, x: u * c - v * s, z: u * s + v * c, hw: (u1 - u0) / 2, hd: (v1 - v0) / 2, angle }
    }
  }
  return best
}

// Where a modelled monument stands (npm run blender), the far city leaves its ground bare.
const landmarks = JSON.parse(readFileSync('public/models/valley/manifest.json', 'utf8')).landmarks.flatMap((l) => l.clears).concat(storeClears)
let cleared = 0

const CELL = 1000
const cols = Math.ceil((valley.halfX * 2) / CELL), rows = Math.ceil((valley.halfZ * 2) / CELL)
const cells = Array.from({ length: cols * rows }, () => [])
rmSync('public/world/valley/h', { recursive: true, force: true })
mkdirSync('public/world/valley/h')
let buildings = 0, measured = 0
const check = []
for (const name of valley.files) {
  const [i, j] = name.split('_').map(Number)
  const x0 = -valley.halfX + i * valley.file, z0 = -valley.halfZ + j * valley.file
  const floorsOfFile = []
  for (const [levels, kind, ...xz] of JSON.parse(readFileSync(`public/world/valley/t/${name}.json`, 'utf8'))) {
    const p = []
    for (let k = 0; k < xz.length; k += 2) p.push([x0 + xz[k] / 10, z0 + xz[k + 1] / 10])
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1])
    const heights = []
    for (let x = Math.min(...xs) + 2; x < Math.max(...xs); x += PIXEL) for (let z = Math.min(...zs) + 2; z < Math.max(...zs); z += PIXEL) {
      if (!within(p, x, z)) continue
      const h = roofAt(x, z)
      if (h !== undefined) heights.push(h)
    }
    if (!heights.length) {
      const h = roofAt(xs.reduce((s, v) => s + v, 0) / xs.length, zs.reduce((s, v) => s + v, 0) / zs.length)
      if (h !== undefined) heights.push(h)
    }
    heights.sort((a, b) => a - b)
    // The upper part of the roof: its edges read low, being smeared with the ground beside. Half
    // a floor is added, which brings it level with the floors people have mapped.
    const h = heights[Math.floor(heights.length * 0.75)]
    const seen = h === undefined || h < 2 ? 0 : Math.max(1, Math.min(16, Math.round((h - 3.3) / 2.9 + 1.5)))
    if (levels && seen) check.push([levels, seen])
    const floors = levels || seen
    if (floors) measured++
    floorsOfFile.push(floors)
    buildings++
    const b = box(p)
    if (landmarks.some((ring) => within(ring, b.x, b.z))) { cleared++; continue }
    const seed = buildings * 2654435761 % 256
    const cell = cells[Math.min(rows - 1, Math.max(0, Math.floor((b.z + valley.halfZ) / CELL))) * cols + Math.min(cols - 1, Math.max(0, Math.floor((b.x + valley.halfX) / CELL)))]
    cell.push({ ...b, floors, kind, seed })
  }
  writeFileSync(`public/world/valley/h/${name}.json`, JSON.stringify(floorsOfFile))
}

// city.bin: cols, rows, cell size, count; where each cell starts; then ten bytes a building.
const head = 16 + (cols * rows + 1) * 4
const out = new DataView(new ArrayBuffer(head + (buildings - cleared) * 10))
for (const [k, v] of [cols, rows, CELL, buildings - cleared].entries()) out.setUint32(k * 4, v, true)
let n = 0
cells.forEach((cell, c) => {
  out.setUint32(16 + c * 4, n, true)
  // Biggest first, so that far off the small ones can be left out.
  for (const b of cell.sort((p, q) => q.area - p.area)) {
    const at = head + n++ * 10
    out.setInt16(at, Math.round(b.x * 2), true)
    out.setInt16(at + 2, Math.round(b.z * 2), true)
    out.setUint8(at + 4, Math.min(255, Math.round(b.hw * 4)))
    out.setUint8(at + 5, Math.min(255, Math.round(b.hd * 4)))
    out.setUint8(at + 6, Math.round(((((b.angle / Math.PI) % 1) + 1) % 1) * 256) % 256)
    out.setUint8(at + 7, b.floors)
    out.setUint8(at + 8, b.kind)
    out.setUint8(at + 9, b.seed)
  }
})
out.setUint32(16 + cols * rows * 4, n, true)
writeFileSync('public/world/valley/city.bin', Buffer.from(out.buffer))

console.log(buildings, 'buildings,', cleared, 'under monuments;', ((measured / buildings) * 100).toFixed(1), '% with a height; city.bin', (out.byteLength / 1e6).toFixed(1), 'MB')
// How the survey agrees with the floors people have mapped by hand.
const off = check.map(([map, seen]) => seen - map)
console.log('against', check.length, 'mapped:', ((off.filter((d) => Math.abs(d) <= 1).length / off.length) * 100).toFixed(0), '% within a floor, average', (off.reduce((s, d) => s + d, 0) / off.length).toFixed(2), 'floors')
