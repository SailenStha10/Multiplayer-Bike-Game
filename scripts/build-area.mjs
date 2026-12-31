// Rebuilds the parts of the valley made in Blender: cuts their map data from the Geofabrik extract
// (once), runs Blender headless, compresses the .glb files and writes public/models/valley/manifest.json.
//   npm run blender            (add -- --extract to cut the map data again)
//   npm run blender -- --only parliament,airport   (just these landmarks; the rest stay as they are)
//   npm run blender -- --only tiles   (just the ground of New Road and Basantapur)
// BLENDER=/path/to/blender if it is not in the usual place, or BLENDER_PYTHON=/path/to/python with
// the `bpy` package, which needs no Blender installed.
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { NodeIO, PropertyType } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { groundLevel, settle } from './settle.mjs'

const blender = process.env.BLENDER ?? (existsSync('/Applications/Blender.app/Contents/MacOS/Blender') ? '/Applications/Blender.app/Contents/MacOS/Blender' : 'blender')
if (!existsSync('scripts/blender/data/central.json') || process.argv.includes('--extract')) {
  execFileSync('uv', ['run', '--with', 'osmium', 'python3', 'scripts/extract-osm.py'], { stdio: 'inherit' })
}
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : ''
const raw = `node_modules/.cache/blender${only && `-${only.replaceAll(',', '-')}`}`
await rm(raw, { recursive: true, force: true })
const python = process.env.BLENDER_PYTHON
/** Builds into a folder; with names, only those landmarks. */
const build = async (folder, names) => {
  const args = ['scripts/blender/build.py', '--', folder, ...(names ? [names] : [])]
  const { stdout } = await promisify(execFile)(python ?? blender, python ? args : ['-b', '--factory-startup', '--python-exit-code', '1', '-P', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 })
  console.log(stdout.split('\n').filter((l) => l.startsWith('BUILT')).join('\n'))
}
if (!only) await build(`${process.cwd()}/${raw}`)
else {
  // One Blender to a landmark, three at a time; then their lists are put together.
  const names = only.split(','), merged = { tiles: [], landmarks: [], paved: [] }
  for (const n of names) await mkdir(`${raw}/${n}`, { recursive: true })
  const queue = [...names]
  await Promise.all([1, 2, 3].map(async () => { for (let n; (n = queue.shift()); ) await build(`${process.cwd()}/${raw}/${n}`, n) }))
  await mkdir(`${raw}/landmarks`, { recursive: true })
  for (const n of names) {
    if (n === 'tiles') {
      const made = JSON.parse(await readFile(`${raw}/tiles/meta.json`, 'utf8'))
      merged.tiles = made.tiles
      merged.paved.push(...made.paved)
      for (const t of made.tiles) await rename(`${raw}/tiles/${t.file}`, `${raw}/${t.file}`)
      continue
    }
    const made = JSON.parse(await readFile(`${raw}/${n}/meta.json`, 'utf8'))
    merged.landmarks.push(...made.landmarks)
    merged.paved.push(...made.paved)
    await rename(`${raw}/${n}/landmarks/${n}.glb`, `${raw}/landmarks/${n}.glb`)
  }
  await writeFile(`${raw}/meta.json`, JSON.stringify(merged))
}

/** Surfaces with a texture, which need their coordinates. Kept in step with src/world/valley/models.ts */
const TEXTURED = new Set(['brick', 'oldbrick', 'plaster', 'concrete', 'wood', 'tiles', 'paving', 'sign', 'road', 'render', 'stone', 'lattice', 'tarmac', 'slabs', 'herring', 'stonefloor', 'chain', 'boudhaart'])

await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const ground = await groundLevel()
async function compress(from, to) {
  const doc = await io.read(from)
  // A level of detail or the collision shape under another name would be drawn as part of the model.
  const names = doc.getRoot().getDefaultScene().listChildren().map((n) => n.getName()).sort().join()
  if (names !== 'collision,lod0,lod1,lod2') throw new Error(`${from}: unexpected nodes ${names}`)
  const materials = doc.getRoot().listMaterials().map((m) => m.getName())
  // Nothing hangs in the air where the ground falls away.
  if (from.includes('landmarks/')) settle(doc, ground)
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
if (!only) await rm(OUT, { recursive: true, force: true })
const meta = JSON.parse(await readFile(`${raw}/meta.json`, 'utf8'))
for (const entry of [...meta.tiles, ...meta.landmarks]) {
  entry.bytes = await compress(`${raw}/${entry.file}`, `${OUT}/${entry.file}`)
  console.log(entry.file, (entry.bytes / 1e6).toFixed(2), 'MB')
}
if (!only) {
  await writeFile(`${OUT}/manifest.json`, JSON.stringify(meta))
  // The far city leaves the monuments' ground bare.
  execFileSync('node', ['scripts/build-city.mjs'], { stdio: 'inherit' })
} else {
  // Each landmark remembers the trees and flocks it brought, so that it can be put in again.
  const manifest = JSON.parse(await readFile(`${OUT}/manifest.json`, 'utf8'))
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  for (const ring of meta.paved ?? []) if (!manifest.paved.some((r) => same(r, ring))) manifest.paved.push(ring)
  for (const t of meta.tiles) Object.assign(manifest.tiles.find((m) => m.file === t.file), t)
  for (const entry of meta.landmarks) {
    const old = manifest.landmarks.find((l) => l.file === entry.file)
    for (const key of ['trees', 'shrubs', 'flocks']) {
      const [x0, z0, x1, z1] = entry.sweep ?? [1, 1, 0, 0]
      const gone = old?.brings?.[key] ?? (key === 'shrubs' ? [] : manifest[key].filter(([x, z]) => x >= x0 && x <= x1 && z >= z0 && z <= z1))
      manifest[key] = manifest[key].filter((t) => !gone.some((g) => same(g, t))).concat(entry.brings?.[key] ?? [])
    }
    if (old) Object.assign(old, entry)
    else manifest.landmarks.push(entry)
  }
  await writeFile(`${OUT}/manifest.json`, JSON.stringify(manifest))
  // Takes the buildings under them out of the far city, without the 4.4 GB of height data.
  execFileSync('node', ['scripts/clear-city.mjs'], { stdio: 'inherit' })
}
