// The skyline all round Kathmandu, worked out once from real elevation (Copernicus GLO-90): the
// valley's rim, the hills behind it and the Himalaya. The game draws it in the sky.
//   npm run horizon
// The picture is twice its own height: the top half holds each spot's slope (east, south) and its
// altitude; the bottom half its distance and how much of the pixel is land at all.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fromFile } from 'geotiff'
import sharp from 'sharp'

/** Seen from over the middle of the city, from a little above Swayambhu's hilltop. */
const EYE = { lat: 27.705, lon: 85.315, alt: 1600 }
/**
 * Not true to life: the snow peaks are drawn this much taller (fading in between the two distances),
 * or the valley's rim hides all but a sliver of them from a screen's height.
 */
const STRETCH = 1.4, STRETCH_FROM = 30000, STRETCH_FULL = 55000
const W = 4096, H = 256, OVER = 2
/** Degrees above level at the picture's bottom and top edges; the game must use the same. */
const LOW = -3, HIGH = 12
const NEAR = 2500, FAR = 160000
const EAST = 111320 * Math.cos((EYE.lat * Math.PI) / 180), NORTH = 110540

const tiles = new Map()
for (const lat of [27, 28]) for (const lon of [83, 84, 85, 86]) {
  const name = `Copernicus_DSM_COG_30_N${lat}_00_E0${lon}_00_DEM`, file = `data/raw/dem90/${name}.tif`
  if (!existsSync(file)) {
    const response = await fetch(`https://copernicus-dem-90m.s3.amazonaws.com/${name}/${name}.tif`)
    if (!response.ok) throw new Error(`${response.status} ${name}`)
    mkdirSync('data/raw/dem90', { recursive: true })
    writeFileSync(file, Buffer.from(await response.arrayBuffer()))
    console.log('got', name)
  }
  const image = await (await fromFile(file)).getImage()
  const [data] = await image.readRasters()
  tiles.set(`${lat},${lon}`, { data, w: image.getWidth(), h: image.getHeight() })
}

function altitude(lat, lon) {
  const tile = tiles.get(`${Math.floor(lat)},${Math.floor(lon)}`)
  if (!tile) return 0
  const { data, w, h } = tile
  const u = Math.min(w - 1.001, (lon - Math.floor(lon)) * w), v = Math.min(h - 1.001, (Math.ceil(lat) - lat) * h)
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * w + i
  return (data[k] * (1 - a) + data[k + 1] * a) * (1 - b) + (data[k + w] * (1 - a) + data[k + w + 1] * a) * b
}
/** Metres east and north of the eye. */
const at = (x, z) => altitude(EYE.lat + z / NORTH, EYE.lon + x / EAST)

const cols = W * OVER, rows = H * OVER
const fine = new Float32Array(cols * rows * 4) // slope east, slope south, altitude, distance
const perRow = (HIGH - LOW) / rows
for (let c = 0; c < cols; c++) {
  const azimuth = ((c + 0.5) / cols) * Math.PI * 2 // clockwise from north
  const dx = Math.sin(azimuth), dz = Math.cos(azimuth)
  let filled = 0
  for (let d = NEAR; d < FAR && filled < rows; d += Math.max(45, d * 0.0025)) {
    const x = dx * d, z = dz * d, height = at(x, z)
    // The earth curves away, less what the air bends the light back down.
    let angle = (Math.atan2(height - EYE.alt - ((d * d) / (2 * 6371000)) * 0.87, d) * 180) / Math.PI
    if (angle > 0) angle *= 1 + (STRETCH - 1) * Math.max(0, Math.min(1, (d - STRETCH_FROM) / (STRETCH_FULL - STRETCH_FROM)))
    const reaches = Math.min(rows, Math.floor((angle - LOW) / perRow))
    if (reaches <= filled) continue
    const e = Math.max(90, d * 0.003)
    let nx = -(at(x + e, z) - at(x - e, z)) / (2 * e), ny = 1, nz = -(at(x, z + e) - at(x, z - e)) / (2 * e)
    const l = Math.hypot(nx, ny, nz)
    nx /= l; nz /= l
    // The game's z runs south.
    for (; filled < reaches; filled++) fine.set([nx, -nz, height, d], (filled * cols + c) * 4)
  }
}

const out = Buffer.alloc(W * H * 2 * 3)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let nx = 0, nz = 0, alt = 0, dist = 0, n = 0
  for (let j = 0; j < OVER; j++) for (let i = 0; i < OVER; i++) {
    const k = ((y * OVER + j) * cols + x * OVER + i) * 4
    if (!fine[k + 3]) continue
    nx += fine[k]; nz += fine[k + 1]; alt += fine[k + 2]; dist += fine[k + 3]; n++
  }
  // Rows run down the picture from the sky.
  const top = ((H - 1 - y) * W + x) * 3, bottom = top + W * H * 3
  if (!n) {
    // Sky keeps the slope and height of the land under it, so a soft edge does not turn odd colours.
    const below = top + W * 3
    for (let k = 0; k < 3; k++) { out[top + k] = y ? out[below + k] : 128; out[bottom + k] = 0 }
    if (y) out[bottom] = out[bottom + W * 3]
    continue
  }
  out[top] = Math.round((nx / n) * 127 + 128)
  out[top + 1] = Math.round((nz / n) * 127 + 128)
  out[top + 2] = Math.round(Math.max(0, Math.min(255, (alt / n / 9000) * 255)))
  out[bottom] = Math.round(Math.sqrt(dist / n / FAR) * 255)
  out[bottom + 1] = Math.round((n / (OVER * OVER)) * 255)
  out[bottom + 2] = 0
}
await sharp(out, { raw: { width: W, height: H * 2, channels: 3 } }).png({ compressionLevel: 9 }).toFile('public/world/valley/horizon.png')

// What can be seen, for the record.
const peaks = { 'Shivapuri (N)': [27.8167, 85.3833, 2732], 'Phulchowki (SE)': [27.5722, 85.4056, 2782], 'Langtang Lirung': [28.2563, 85.5192, 7227], 'Ganesh I': [28.3919, 85.1281, 7422], 'Dorje Lakpa': [28.1739, 85.7794, 6966], 'Manaslu': [28.5497, 84.5597, 8163] }
for (const [name, [lat, lon, alt]] of Object.entries(peaks)) {
  const x = (lon - EYE.lon) * EAST, z = (lat - EYE.lat) * NORTH, d = Math.hypot(x, z)
  const angle = (Math.atan2(alt - EYE.alt - ((d * d) / (2 * 6371000)) * 0.87, d) * 180) / Math.PI
  const c = Math.round((((Math.atan2(x, z) / (Math.PI * 2)) + 1) % 1) * cols)
  let top = 0
  for (let r = rows - 1; r >= 0 && !top; r--) if (fine[(r * cols + c) * 4 + 3]) top = r
  console.log(name, (d / 1000).toFixed(0), 'km, summit at', angle.toFixed(1), 'deg; skyline there', (LOW + (top + 1) * perRow).toFixed(1), 'deg')
}
