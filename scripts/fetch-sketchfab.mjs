// Downloads the Sketchfab models listed in scripts/sketchfab-bikes.json, shrinks them and adds them to the game.
// Needs your own token from https://sketchfab.com/settings/password:  SKETCHFAB_TOKEN=... npm run fetch:bikes
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'

const token = process.env.SKETCHFAB_TOKEN
if (!token) {
  console.error('Set SKETCHFAB_TOKEN first (Sketchfab > Settings > Password & API).')
  process.exit(1)
}
const list = JSON.parse(readFileSync('scripts/sketchfab-bikes.json'))
const out = 'public/assets/bikes'
mkdirSync(out, { recursive: true })
const index = existsSync(`${out}/index.json`) ? JSON.parse(readFileSync(`${out}/index.json`)) : {}
await MeshoptEncoder.ready
await MeshoptDecoder.ready
await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })

for (const [bikeId, m] of Object.entries(list)) {
  try {
    const res = await fetch(`https://api.sketchfab.com/v3/models/${m.uid}/download`, { headers: { Authorization: `Token ${token}` } })
    if (!res.ok) throw new Error(`Sketchfab answered ${res.status}`)
    const zip = await fetch((await res.json()).gltf.url)
    const dir = `data/raw/sketchfab/${bikeId}`
    mkdirSync(dir, { recursive: true })
    writeFileSync(`${dir}.zip`, Buffer.from(await zip.arrayBuffer()))
    execFileSync('unzip', ['-oq', `${dir}.zip`, '-d', dir])
    const doc = await io.read(`${dir}/scene.gltf`)
    const triangles = doc.getRoot().listMeshes().flatMap((x) => x.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0)
    await doc.transform(dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, 40000 / triangles), error: 0.002 }), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024] }), meshopt({ encoder: MeshoptEncoder }))
    doc.createExtension(EXTTextureWebP).setRequired(true)
    await io.write(`${out}/${bikeId}.glb`, doc)
    // turn: set to 180 in index.json if a model drives backwards.
    index[bikeId] = { file: `${bikeId}.glb`, turn: index[bikeId]?.turn ?? m.turn ?? 0, name: m.name, author: m.author, license: m.license, url: m.url }
    console.log(bikeId, 'ok', Math.round(statSync(`${out}/${bikeId}.glb`).size / 1024), 'KB')
  } catch (e) {
    console.error(bikeId, 'skipped:', e.message)
  }
}
writeFileSync(`${out}/index.json`, JSON.stringify(index, null, 2))
const rows = Object.values(index).map((m) => `| ${m.name} | ${m.author} | ${m.license} | ${m.url} |`).join('\n')
const credits = readFileSync('CREDITS.md', 'utf8').split('\n## Sketchfab bike models')[0]
writeFileSync('CREDITS.md', `${credits.trimEnd()}\n\n## Sketchfab bike models\n\n| Model | Author | Licence | Link |\n|---|---|---|---|\n${rows}\n`)
