// Turns some of the downloaded models (npm run fetch:models) into light props for the game: fewer
// triangles, small WebP textures, standing on the ground at a real size, facing as they were made.
//   npm run props
// Heights are estimates of life size. Each author is credited in CREDITS.md.
import { mkdirSync, statSync } from 'node:fs'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, flatten, join, meshopt, metalRough, prune, simplify, textureCompress, unpartition, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'

/** name: [Sketchfab id, height in metres, most triangles, texture size] */
export const PROPS = {
  lion: ['e16e5d', 1.25, 6000, 512],
  bhairav: ['397583', 3.4, 7500, 1024],
  ganesh: ['b3c5a0', 0.9, 5000, 512],
  dingo: ['35bd9d', 0.62, 3000, 256],
  goat: ['2624ac', 0.75, 3000, 256],
  produce: ['9846be', 0.45, 8000, 512],
  scooter: ['5e9b50', 1.1, 3500, 512],
  shrine: ['1f5bf7', 2.4, 1900, 512],
  chaitya: ['69d45b', 2.2, 4600, 512],
}

await MeshoptEncoder.ready
await MeshoptDecoder.ready
await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })

const { readdirSync } = await import('node:fs')
const folders = readdirSync('data/raw/models').filter((f) => !f.endsWith('.zip'))
mkdirSync('public/models/props', { recursive: true })

/** Triangles in the version drawn from further off (<name>.far.glb): shape only, the picture comes from the full one. */
const FAR = 1400

const triangles = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0)

for (const [name, [id, height, most, size]] of Object.entries(PROPS)) {
  const doc = await io.read(`data/raw/models/${folders.find((f) => f.startsWith(id))}/scene.gltf`)
  // Still props: an animated one is taken as it stands.
  for (const a of doc.getRoot().listAnimations()) a.dispose()
  for (const node of doc.getRoot().listNodes()) node.setSkin(null)
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) for (const key of p.listSemantics()) if (/^(JOINTS|WEIGHTS|TANGENT|TEXCOORD_[1-9]|COLOR_[1-9])/.test(key)) p.setAttribute(key, null)
  // Some carry their colour in the older glTF way.
  await doc.transform(metalRough())
  // Colour and shape only: the other maps are not worth their weight at these sizes.
  for (const material of doc.getRoot().listMaterials()) material.setNormalTexture(null).setOcclusionTexture(null).setMetallicRoughnessTexture(null).setEmissiveTexture(null).setRoughnessFactor(0.75).setMetallicFactor(0)
  await doc.transform(dedup(), flatten(), join(), weld())
  const before = triangles(doc)
  if (before > most) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: most / before, error: 0.03, lockBorder: false }))
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size] }))
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]
  const { min, max } = getBounds(scene)
  const k = height / (max[1] - min[1])
  const holder = doc.createNode(name).setScale([k, k, k]).setTranslation([-((min[0] + max[0]) / 2) * k, -min[1] * k, -((min[2] + max[2]) / 2) * k])
  for (const child of scene.listChildren()) holder.addChild(child)
  scene.addChild(holder)
  await doc.transform(unpartition(), meshopt({ encoder: MeshoptEncoder }))
  const out = `public/models/props/${name}.glb`
  await io.write(out, doc)
  console.log(name, Math.round(before), '->', Math.round(triangles(doc)), 'triangles', (statSync(out).size / 1e3).toFixed(0), 'KB', 'size m', [0, 2].map((i) => ((max[i] - min[i]) * k).toFixed(1)).join(' x '))
  if (triangles(doc) <= FAR * 1.5) continue
  const far = await io.read(out)
  await far.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: FAR / triangles(far), error: 0.08, lockBorder: false }))
  // A scan with many seams will not go lower that way: let shapes merge across them.
  if (triangles(far) > FAR * 1.6) for (const mesh of far.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const index = new Uint32Array(p.getIndices().getArray()), at = p.getAttribute('POSITION'), points = new Float32Array(at.getCount() * 3), v = []
    for (let k = 0; k < at.getCount(); k++) points.set(at.getElement(k, v), k * 3)
    const [less] = MeshoptSimplifier.simplifySloppy(index, points, 3, null, Math.floor((index.length * FAR) / triangles(far) / 3) * 3, 0.1)
    p.setIndices(far.createAccessor().setType('SCALAR').setArray(less))
  }
  for (const material of far.getRoot().listMaterials()) material.setBaseColorTexture(null)
  await far.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder }))
  await io.write(out.replace('.glb', '.far.glb'), far)
  console.log('  from afar', Math.round(triangles(far)), 'triangles', (statSync(out.replace('.glb', '.far.glb')).size / 1e3).toFixed(0), 'KB')
}
