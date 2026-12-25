// Thamel, Patan and Bhaktapur: street and building outlines from OpenStreetMap (ODbL), and CC0
// textures from Poly Haven. Writes src/shared/quarters.json and public/assets/tex/th_*.webp.
//   node scripts/fetch-quarters.mjs [folder to keep the raw downloads in] [--map-only]
import { writeFile, mkdir, readFile } from 'node:fs/promises'
import sharp from 'sharp'

const AGENT = { 'User-Agent': 'chunari-game-build/1.0' }
/** Centre of each stretch, half its width and length in metres, and a street it must include */
const AREAS = {
  thamel: { lat: 27.7156, lon: 85.3118, halfX: 140, halfZ: 250 },
  patan: { lat: 27.673, lon: 85.325, halfX: 140, halfZ: 140 },
  bhaktapur: { lat: 27.672, lon: 85.429, halfX: 180, halfZ: 140 },
}

const TEXTURES = {
  brick: 'red_brick_03', oldbrick: 'brick_wall_001', plaster: 'painted_plaster_wall', concrete: 'concrete_wall_008',
  shutter: 'painted_metal_shutter', road: 'asphalt_04', paving: 'pavement_02', wood: 'weathered_brown_planks',
}

async function get(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { ...AGENT, ...options.headers } })
  if (!res.ok) throw new Error(`${res.status} from ${url}`)
  return res
}

async function textures() {
  await mkdir('public/assets/tex', { recursive: true })
  for (const [name, asset] of Object.entries(TEXTURES)) {
    const files = await (await get(`https://api.polyhaven.com/files/${asset}`)).json()
    for (const [suffix, key] of [['diff', 'Diffuse'], ['nor', 'nor_gl'], ['arm', 'arm']]) {
      const bytes = Buffer.from(await (await get(files[key]['1k'].jpg.url)).arrayBuffer())
      await sharp(bytes).resize(suffix === 'diff' ? 1024 : 512).webp({ quality: 78 }).toFile(`public/assets/tex/th_${name}_${suffix}.webp`)
    }
    console.log('texture', name, asset)
  }
}

async function osm(key, { lat: LAT, lon: LON, halfX: HALF_X, halfZ: HALF_Z }, cache) {
  const east = (lon) => (lon - LON) * 111320 * Math.cos((LAT * Math.PI) / 180)
  const south = (lat) => -(lat - LAT) * 110540
  const dy = (HALF_Z + 40) / 110540, dx = (HALF_X + 40) / (111320 * Math.cos((LAT * Math.PI) / 180))
  const box = `(${LAT - dy},${LON - dx},${LAT + dy},${LON + dx})`
  const query = `[out:json][timeout:90];(way["highway"]${box};way["building"]${box};way["historic"]${box};way["amenity"="place_of_worship"]${box};);out body;>;out skel qt;`
  const file = cache && `${cache}/${key}.json`
  let data = file && (await readFile(file, 'utf8').then(JSON.parse, () => null))
  if (!data) {
    data = await (await get('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: query }) })).json()
    if (file) await writeFile(file, JSON.stringify(data))
  }
  const nodes = new Map(data.elements.filter((e) => e.type === 'node').map((n) => [n.id, [east(n.lon), south(n.lat)]]))
  const ways = data.elements.filter((e) => e.type === 'way')
  const inside = ([x, z]) => Math.abs(x) <= HALF_X && Math.abs(z) <= HALF_Z
  const round = ([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]

  // Roads, cut where they leave the area, keeping node ids so that junctions stay joined.
  let roads = []
  for (const way of ways) {
    const tags = way.tags ?? {}
    if (!tags.highway || tags.highway === 'steps' || tags.indoor) continue
    const half = /primary|secondary/.test(tags.highway) ? 3.6 : /footway|path|pedestrian|corridor/.test(tags.highway) ? 1.4 : tags.highway === 'service' ? 2 : 2.7
    let run = []
    const end = () => { if (run.length > 1) roads.push({ name: tags['name:en'] ?? tags.name ?? '', half, nodes: run }); run = [] }
    for (const id of way.nodes) {
      if (nodes.has(id) && inside(nodes.get(id))) run.push(id)
      else end()
    }
    end()
  }
  // Only the largest joined-up set of streets.
  const at = new Map()
  roads.forEach((r, i) => r.nodes.forEach((n) => at.set(n, [...(at.get(n) ?? []), i])))
  let seen = new Set()
  const done = new Set()
  roads.forEach((_, start) => {
    if (done.has(start)) return
    const part = new Set([start])
    for (const i of part) { done.add(i); for (const n of roads[i].nodes) for (const j of at.get(n)) part.add(j) }
    if (part.size > seen.size) seen = part
  })
  roads = roads.filter((_, i) => seen.has(i))

  // Points every metre or so, to test buildings against.
  const samples = roads.flatMap((r) => r.nodes.slice(1).flatMap((id, i) => {
    const a = nodes.get(r.nodes[i]), b = nodes.get(id), n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
    return Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / (n || 1), a[1] + ((b[1] - a[1]) * k) / (n || 1), r.half])
  }))
  const within = (p, poly) => poly.reduce((odd, a, i) => {
    const b = poly[(i + 1) % poly.length]
    return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd
  }, false)

  const buildings = []
  let dropped = 0
  for (const way of ways) {
    const tags = way.tags ?? {}
    const worship = tags.amenity === 'place_of_worship' || /temple|shrine|stupa/.test(`${tags.building} ${tags.historic}`)
    const palace = /palace/.test(`${tags.building} ${tags.historic}`) || tags.tourism === 'museum'
    if (!(tags.building || worship || palace) || tags.highway || way.nodes.length < 4 || way.nodes[0] !== way.nodes[way.nodes.length - 1]) continue
    let poly = way.nodes.slice(0, -1).map((id) => nodes.get(id)).filter(Boolean)
    if (poly.length < 3 || !poly.every(inside)) continue
    // A temple or palace courtyard marked as ground, not as a building.
    const area = Math.abs(poly.reduce((s, a, i) => { const b = poly[(i + 1) % poly.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
    if (!tags.building && area > 700) continue
    const kind = worship ? 'temple' : palace ? 'palace' : undefined
    if (samples.some((p) => (!kind || p[2] > 1.5) && within(p, poly))) { dropped++; continue } // a road runs through it
    // Stand walls back from the carriageway.
    poly = poly.map(([x, z]) => {
      for (const [sx, sz, half] of samples) {
        const d = Math.hypot(x - sx, z - sz), clear = half + 0.25
        if (d < clear && d > 0.01) { x = sx + ((x - sx) / d) * clear; z = sz + ((z - sz) / d) * clear }
      }
      return [x, z]
    })
    const levels = /nyatapola|nyatpol/i.test(`${tags.name} ${tags['name:en']}`) ? 5 : Number(tags['building:levels']) || 0
    buildings.push({ p: poly.map(round), levels, ...(kind && { kind }) })
  }

  const used = [...new Set(roads.flatMap((r) => r.nodes))]
  const index = new Map(used.map((id, i) => [id, i]))
  console.log(key, 'roads', roads.length, 'buildings', buildings.length, 'temples', buildings.filter((b) => b.kind === 'temple').length, 'palaces', buildings.filter((b) => b.kind === 'palace').length, 'dropped', dropped)
  return {
    nodes: used.map((id) => round(nodes.get(id))),
    roads: roads.map((r) => ({ half: r.half, nodes: r.nodes.map((id) => index.get(id)) })),
    buildings,
  }
}

const cache = process.argv[2]?.startsWith('--') ? undefined : process.argv[2]
const out = { attribution: '© OpenStreetMap contributors, ODbL' }
for (const [key, area] of Object.entries(AREAS)) out[key] = await osm(key, area, cache)
await writeFile('src/shared/quarters.json', JSON.stringify(out))
if (!process.argv.includes('--map-only')) await textures()
