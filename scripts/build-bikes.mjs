// Packs a bike modelled in Blender for the game, into public/bikes.
// `node scripts/build-bikes.mjs lahure350|baap150 [file.blend]`; set BLENDER if it is not in /Applications.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, textureCompress } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'

/** The bike's folder, file and collection in Blender all share one name. */
const MODELS = { lahure350: 'Classic350', baap150: 'Baap150' }
const bike = process.argv[2], model = MODELS[bike]
if (!model) throw new Error(`Which bike? ${Object.keys(MODELS).join(' or ')}`)
const source = process.argv[3] ?? join(homedir(), `Documents/BikeModels/${model}/${model}.blend`)
const BLENDER = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender'
const room = mkdtempSync(join(tmpdir(), 'ghumante-bike-')), raw = join(room, 'raw.glb')
execFileSync(BLENDER, ['-b', source, '--python-exit-code', '1', '-P', 'scripts/bikes.py', '--', raw, room, model], { stdio: ['ignore', 'ignore', 'inherit'] })

await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(raw)
// The palette is a few flat cells, which lossy compression would smear into each other.
const palette = (t) => t.getName().startsWith('palette')
for (const t of doc.getRoot().listTextures()) if (palette(t)) t.setImage(await sharp(t.getImage()).webp({ lossless: true }).toBuffer()).setMimeType('image/webp')
await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 86, pattern: /^(?!palette)/ }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 14 }))
mkdirSync('public/bikes', { recursive: true })
await io.write(`public/bikes/${bike}.glb`, doc)

const count = { '': 0, _far: 0, _tiny: 0 }, draws = { ...count }
for (const n of doc.getRoot().listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) {
  const level = /_(far|tiny)$/.exec(n.getName())?.[0] ?? ''
  count[level] += p.getIndices().getCount() / 3
  draws[level]++
}
console.log('triangles', count, 'draw calls', draws)
