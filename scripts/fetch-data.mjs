// Downloads the raw inputs for the world build into data/raw (not committed).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const RAW = 'data/raw'
const UA = { 'User-Agent': 'bike-game-build-script/0.1' }

async function get(url, file) {
  if (existsSync(file)) return
  const res = await fetch(url, { headers: UA })
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, Buffer.from(await res.arrayBuffer()))
  console.log('got', file)
}
const json = async (url) => (await fetch(url, { headers: UA })).json()

// Copernicus GLO-30 elevation tile covering Kagbeni (N28 E083)
const tile = 'Copernicus_DSM_COG_10_N28_00_E083_00_DEM'
await get(`https://copernicus-dem-30m.s3.amazonaws.com/${tile}/${tile}.tif`, join(RAW, 'dem.tif'))
await get('https://api.openstreetmap.org/api/0.6/map.json?bbox=83.770,28.820,83.800,28.848', join(RAW, 'osm.json'))

export const TEXTURES = { ground: 'rocky_terrain_02', cliff: 'rock_face_03', field: 'brown_mud_dry', grass: 'leafy_grass', asphalt: 'asphalt_02', gravel: 'gravelly_sand', wall: 'white_rough_plaster', brick: 'brick_wall_001', paving: 'cobblestone_floor_01', roof: 'clay_roof_tiles_02' }
for (const [name, id] of Object.entries(TEXTURES)) {
  const f = await json(`https://api.polyhaven.com/files/${id}`)
  await get(f.Diffuse['1k'].jpg.url, join(RAW, 'tex', `${name}_diff.jpg`))
  await get(f.nor_gl['1k'].jpg.url, join(RAW, 'tex', `${name}_nor.jpg`))
}

const sky = await json('https://api.polyhaven.com/files/kloofendal_43d_clear_puresky')
await get(sky.hdri['1k'].hdr.url, join(RAW, 'sky.hdr'))
await get(sky.tonemapped.url, join(RAW, 'sky_tonemapped.jpg'))

const rock = (await json('https://api.polyhaven.com/files/namaqualand_boulder_02')).gltf['1k'].gltf
await get(rock.url, join(RAW, 'rock', 'rock.gltf'))
for (const [path, info] of Object.entries(rock.include)) await get(info.url, join(RAW, 'rock', path))
console.log('raw data ready')
