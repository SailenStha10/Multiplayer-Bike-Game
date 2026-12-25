// npm run models: turn whatever is in models-inbox/ into light models the game can draw.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'

const BLENDER = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender'
const KINDS = { modern: [7000, 5.8, 'width'], mini: [6000, 5, 'width'], cabin: [8000, 5.6, 'width'], ruin: [8000, 6, 'width'], tree: [3000, 6, 'height'] }
const found = (folder) => (existsSync(folder) ? readdirSync(folder, { recursive: true }).map(String).filter((f) => /\.(glb|gltf|fbx|obj|blend)$/i.test(f)) : [])

await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
mkdirSync('public/models', { recursive: true })
const manifest = {}
for (const [kind, [triangles, size, by]] of Object.entries(KINDS)) {
  const folder = join('models-inbox', kind)
  for (const [n, file] of found(folder).entries()) {
    const name = `${kind}-${n}.glb`
    const out = resolve('public/models', name)
    try {
      execFileSync(BLENDER, ['--background', '--python-exit-code', '1', '--python', 'scripts/import-models.py', '--', resolve(folder, file), out, String(triangles), String(size), by], { stdio: 'pipe' })
      const document = await io.read(out)
      await document.transform(dedup(), weld(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512] }), meshopt({ encoder: MeshoptEncoder }))
      await io.write(out, document)
      ;(manifest[kind] ??= []).push(name)
      console.log(`${file} -> public/models/${name}`)
    } catch (error) {
      console.error(`Could not import ${file}:`, String(error.stdout ?? error.message).slice(-600))
    }
  }
}
writeFileSync('public/models/manifest.json', JSON.stringify(manifest))
console.log('Done. Reload the game to see them.')
