// Rebuilds one area of the valley: cuts its map data from the Geofabrik extract (once), runs Blender
// headless, compresses the .glb files and records them in public/models/valley/manifest.json.
//   npm run blender -- new-road-gate
// BLENDER=/path/to/blender if it is not in the usual place.
import { execFileSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { NodeIO, PropertyType } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

/** Kept in step with scripts/blender/common.py */
const TILE = 250, ORIGIN = [-9591, -7867]
const AREAS = { 'new-road-gate': { tile: [17, 25], landmark: 'new-road-gate' } }

const name = process.argv[2]
const area = AREAS[name]
if (!area) throw new Error(`give one of: ${Object.keys(AREAS).join(', ')}`)
const blender = process.env.BLENDER ?? (existsSync('/Applications/Blender.app/Contents/MacOS/Blender') ? '/Applications/Blender.app/Contents/MacOS/Blender' : 'blender')

if (!existsSync(`scripts/blender/data/${name}.json`) || process.argv.includes('--extract')) {
  execFileSync('uv', ['run', '--with', 'osmium', 'python3', 'scripts/extract-osm.py', name], { stdio: 'inherit' })
}
const raw = `node_modules/.cache/blender/${name}`
await rm(raw, { recursive: true, force: true })
const log = execFileSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', 'scripts/blender/build.py', '--', name, `${process.cwd()}/${raw}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
console.log(log.split('\n').filter((l) => l.startsWith('BUILT')).join('\n'))

/** Kept in step with src/world/valley/Models.tsx */
const TEXTURED = new Set(['brick', 'oldbrick', 'plaster', 'concrete', 'wood', 'tiles', 'paving', 'sign'])

await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
async function compress(from, to) {
  const doc = await io.read(from)
  // A level of detail or the collision shape under another name would be drawn as part of the model.
  const names = doc.getRoot().getDefaultScene().listChildren().map((n) => n.getName()).sort().join()
  if (names !== 'collision,lod0,lod1,lod2') throw new Error(`${from}: unexpected nodes ${names}`)
  // Texture coordinates run well past 0..1, so they stay as they are.
  const materials = doc.getRoot().listMaterials().map((m) => m.getName())
  // Only what a surface uses is carried: texture coordinates for the textured ones, and nothing but
  // the corners for collision.
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const material = prim.getMaterial()?.getName() ?? ''
    if (!TEXTURED.has(material)) prim.setAttribute('TEXCOORD_0', null)
    if (material === 'collision') { prim.setAttribute('NORMAL', null); prim.setAttribute('COLOR_0', null) }
  }
  // Never the materials: they look alike in the file and differ only by name, which the game reads.
  await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH] }), prune({ keepAttributes: true }), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL|COLOR)(_\d+)?$/, quantizePosition: 16, quantizeNormal: 8 }))
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  await mkdir(to.slice(0, to.lastIndexOf('/')), { recursive: true })
  await io.write(to, doc)
  const kept = new Set((await io.read(to)).getRoot().listMaterials().map((m) => m.getName()))
  for (const name of materials) if (!kept.has(name)) throw new Error(`${to}: lost the material ${name}`)
  return statSync(to).size
}

const OUT = 'public/models/valley'
const [i, j] = area.tile
const tileFile = `tiles/${i}_${j}.glb`, markFile = `landmarks/${area.landmark}.glb`
const tileBytes = await compress(`${raw}/${tileFile}`, `${OUT}/${tileFile}`)
const markBytes = await compress(`${raw}/${markFile}`, `${OUT}/${markFile}`)

const manifest = JSON.parse(await readFile(`${OUT}/manifest.json`, 'utf8').catch(() => '{"tiles":[],"landmarks":[]}'))
const x0 = ORIGIN[0] + i * TILE, z0 = ORIGIN[1] + j * TILE
manifest.tiles = [...manifest.tiles.filter((t) => t.file !== tileFile), { file: tileFile, rect: [x0, z0, x0 + TILE, z0 + TILE], bytes: tileBytes }]
manifest.landmarks = [...manifest.landmarks.filter((l) => l.file !== markFile), { file: markFile, tile: tileFile, bytes: markBytes }]
await writeFile(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 1))
console.log(tileFile, (tileBytes / 1e6).toFixed(2), 'MB;', markFile, (markBytes / 1e3).toFixed(0), 'KB')
